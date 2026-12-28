/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file.
 *
 * This program is distributed WITHOUT ANY WARRANTY; without even the implied
 * warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. For
 * details, see the GNU AGPL at: https://www.gnu.org/licenses/agpl-3.0.html
 *
 * You can contact Ascensio System SIA by email at info@onlyoffice.com
 * or by postal mail at 20A-6 Ernesta Birznieka-Upisha Street, Riga,
 * LV-1050, Latvia, European Union.
 *
 * The interactive user interfaces in modified versions of the Program
 * are required to display Appropriate Legal Notices in accordance with
 * Section 5 of the GNU AGPL version 3.
 *
 * No trademark rights are granted under this License.
 *
 * All non-code elements of the Product, including illustrations,
 * icon sets, and technical writing content, are licensed under the
 * Creative Commons Attribution-ShareAlike 4.0 International License:
 * https://creativecommons.org/licenses/by-sa/4.0/legalcode
 *
 * This license applies only to such non-code elements and does not
 * modify or replace the licensing terms applicable to the Program's
 * source code, which remains licensed under the GNU Affero General
 * Public License v3.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { TFunction } from "i18next";

import { RoomsType } from "../../enums";
import {
  abortUploadSession,
  deleteFile,
  finalizeUploadSession,
  getFileEncryptionAccess,
  getProgress,
  setFileEncryptionKeys,
  startUploadSession,
  uploadChunkParallel,
  uploadChunkSequential,
} from "../../api/files";
import type { TFile, TOperation } from "../../api/files/types";
import { getUserById } from "../../api/people";
import { getRoomEncryptionKeys } from "../../api/privacy";
import { requestDeviceSetupHint } from "../encryption/device-setup-hint-notifier";
import {
  forgetEncryptedFilename,
  rememberEncryptedFilename,
} from "../encryption/filename-cache";
import { decryptFileFromBlob, wipeDek } from "../encryption/file-keys";
import { wrapDekForRecipients } from "../encryption/room-file-access";
import { wrapDekForRecoveryKey } from "../encryption/hpke";
import {
  getTrustedRecoveryKey,
  noteRecoveryKeySkipped,
  sameKey,
  waitForRecoveryKeyTrust,
} from "../encryption/recovery-key-trust";
import { selectUnlockedKey } from "../encryption/select-user-key";
import { keysEqual } from "../encryption/tofu-store";
import { arrayBufferToBase64, base64ToArrayBuffer } from "../encryption/utils";
import { answerOf } from "../encryption/recovery-key-errors";
import { getEncryptionErrorMessage } from "../encryption/error-i18n";
import { CryptoError } from "../encryption/errors";
import type { DSE3Header, IdentityKeyPair } from "../encryption/types";
import { selectLinkKeys, selectMemberKeys } from "./room-member-keys";
import { pendingAccessStore } from "./pending-access";
import {
  verifyMemberKeys,
  type SkippedMemberKey,
} from "./member-key-verification";
import {
  countActiveUploadsForRoom as countActiveUploadsForRoomBase,
  isQuotaError,
  type UploadQueueItem,
} from "../../utils/uploadErrors";
import {
  assertEncryptedUploadName,
  EncryptedReimportError,
  prepareEncryptedUpload,
  recoverDekForReimport,
  sniffDse3Upload,
  type PreparedUpload,
  type UploadRefusalReason,
} from "./encrypted-upload";
import {
  listDecryptedFileNames,
  nameUploadsForComparison,
  resolveNameClashes,
  type TNameClash,
} from "./encrypted-name-clash";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface OrchestratorUploadStore {
  /** Current in-flight queue, used for per-room active-uploads counting. */
  readonly files: ReadonlyArray<UploadQueueItem>;
  /** Mark a single file's progress for UI. Optional — orchestrator is UI-agnostic. */
  reportProgress?: (uploadId: string, percent: number) => void;
  /** Mark a single file's quota-error state for UI / retry. Optional. */
  markQuotaError?: (uploadId: string, error: unknown) => void;
  /**
   * Set (or clear) a transient phase label on the upload-panel row.
   * Pass `undefined` to clear. Example: "Encrypting".
   * Optional — callers that do not need labels may omit this.
   */
  setItemLabel?: (uploadId: string, label: string | undefined) => void;
  /** How far the encryption of a file has got, from 0 to 1. Optional. */
  reportEncryptionProgress?: (uploadId: string, fraction: number) => void;
  /** Fail a row the batch gate refused; nothing of it was sent. Optional. */
  markRefused?: (uploadId: string, refusal: EncryptedUploadRefusal) => void;
}

/**
 * Why the gate refuses a batch before any byte is sent: `no-key` when the
 * uploader has no key, `locked` when they decline to unlock.
 */
export type EncryptedUploadRefusal = Extract<
  UploadRefusalReason,
  "no-key" | "locked"
>;

/** One file of an encrypted upload, for callers that run their own queue. */
export interface EncryptedFileUploadArgs {
  /** Target folder id — for top-level uploads, equals the private room id. */
  folderId: number | string;
  /**
   * Encryption room id used for ACL fanout. For top-level files in a private
   * room this is the same as `folderId`. For nested folders the caller must
   * pass the enclosing room id so DEKs get wrapped for room members.
   */
  roomId: number | string;
  /** Unlocked identity of the current user (from EncryptionContext). */
  identity: IdentityKeyPair;
  /** Current user id — overlays `encryptionKeys[].userId` which can be blank. */
  userId: string;
  /** Id of the current user's key (selectUserKey). */
  publicKeyId: string;
  /** Public key (base64) of the active envelope, used for self-wrap. */
  publicKey: string;
  /**
   * Upload-store-like surface for progress reporting + active-uploads counting.
   * Pass `undefined` to run headless (no progress emitted).
   */
  uploadStore?: OrchestratorUploadStore;
  signal?: AbortSignal;
  /**
   * Chunk size in bytes. Files smaller than this are uploaded in a single
   * request. Defaults to 5 MiB to mirror UploadDataStore's default.
   */
  chunkSize?: number;
  /**
   * Member key changes refused so far (`userId:publicKey`). Defaults to a set
   * kept for this call, so one batch asks once per changed key.
   */
  memberKeyRefusals?: Set<string>;
  /**
   * Parts sent at once. Above 1 the parts go as numbered chunks and the
   * session is finalised afterwards; 1, the default, sends them in order.
   */
  uploadThreads?: number;
  /**
   * Runs the room fan-out of a file. A caller uploading several files at once
   * queues the fan-outs, so a changed member key is asked about once.
   */
  serializeFanOut?: <T>(fanOut: () => Promise<T>) => Promise<T>;
  /**
   * The name the file is stored under instead of its own ("keep both" of a
   * name clash). A container keeps its own name, which the key recovery reads.
   */
  name?: string;
}

export interface OrchestrateEncryptedUploadArgs
  extends Omit<
    EncryptedFileUploadArgs,
    "identity" | "userId" | "publicKeyId" | "publicKey" | "name"
  > {
  files: File[];
  /** The upload-panel ids of `files`, in order; generated when left out. */
  uploadIds?: string[];
  userId?: string | null;
  publicKeyId?: string | null;
  publicKey?: string | null;
  /** The user's key list: the pair that is unlocked is taken from it. */
  ownKeys?: readonly { id: string; publicKey: string }[] | null;
  /**
   * The unlocked identity; when left out, the batch asks for it through
   * `requireIdentity` once the key check has passed.
   */
  identity?: IdentityKeyPair;
  requireIdentity?: () => Promise<IdentityKeyPair | null>;
  /** Cancels one file of the batch; the batch `signal` still cancels all. */
  fileSignal?: (uploadId: string) => AbortSignal | undefined;
  onQuotaError?: (error: unknown) => void;
  onFileError?: (file: File, error: unknown, uploadId: string) => void;
  onFileComplete?: (file: File, result: UploadFileResult) => void;
  /**
   * Asked once, before any byte is sent, when files of the batch clash with
   * decrypted names in their folder: true keeps both, the new file taking the
   * first free copy suffix; false cancels the batch. Without it no names are
   * compared.
   */
  onNameClash?: (clashes: EncryptedUploadNameClash[]) => Promise<boolean>;
}

export type EncryptedUploadBatchOptions = Omit<
  OrchestrateEncryptedUploadArgs,
  "files" | "uploadIds" | "folderId" | "roomId"
>;

/** A file of a batch and the folder it was queued for. */
export type EncryptedUploadRetryItem = {
  file: File;
  uploadId: string;
  folderId: number | string;
  roomId: number | string;
};

export type EncryptedUploadNameClash = {
  uploadId: string;
  file: File;
  /** The name compared: for a re-imported container, the recovered one. */
  name: string;
  renamed: string;
};

export interface UploadFileResult {
  ok: boolean;
  fileId?: number | string;
  uploadId: string;
  originalName: string;
  error?: unknown;
  aborted?: boolean;
  /** Room members whose key failed the pin check and got no wrap. */
  skippedMembers?: SkippedMemberKey[];
  /** Stored with the uploader's entry, but the other members' wraps could not be written. */
  shareFailed?: boolean;
  /** Set when the batch gate refused the file before any byte was sent. */
  refused?: EncryptedUploadRefusal;
  /** The stored file as the server answered it, once the upload went through. */
  file?: TFile;
  /** The folder ids from the section root down to the target, as the session answered them. */
  path?: (number | string)[];
  /**
   * Where a failed upload stopped: preparing the ciphertext, sending it, or
   * writing the access list of the stored file.
   */
  failedAt?: "prepare" | "upload" | "wrap";
}

/** What sharing a stored file with the room members came to. */
type TRoomShare = {
  skipped: SkippedMemberKey[];
  /** Set when the members' wraps could not be written: the members whose keys were read. */
  failedFor?: string[];
  /** The members the server stored no entry for: they can no longer read the file. */
  unreadableFor?: string[];
};

/** The file was stored but its access list could not be written. */
export class EncryptedWrapError extends Error {
  constructor(cause: unknown) {
    super("The uploaded file's access list could not be written");
    this.name = "EncryptedWrapError";
    this.cause = cause;
  }
}

/** The destination folder could not be listed, so its names were not compared. */
export class EncryptedNameCheckError extends Error {
  constructor(cause: unknown) {
    super("The names of the destination folder could not be compared");
    this.name = "EncryptedNameCheckError";
    this.cause = cause;
  }
}

/**
 * The file was stored, its uploader's entry could not be written, and the
 * stored file was removed again.
 */
export class EncryptedUploadNotKeptError extends Error {
  constructor(cause: unknown) {
    super("The uploaded file could not be sealed and was removed");
    this.name = "EncryptedUploadNotKeptError";
    this.cause = cause;
  }
}

const OWN_ENTRY_WRITE_ATTEMPTS = 3;
const OWN_ENTRY_RETRY_DELAY_MS = 250;
const REMOVAL_CHECKS = 20;
const REMOVAL_CHECK_DELAY_MS = 300;

export interface OrchestrateResult {
  results: UploadFileResult[];
  quotaErrorRaised: boolean;
  aborted: boolean;
  /** Set when the gate refused the batch; no file of it was sent. */
  refused?: EncryptedUploadRefusal;
  /** Members left out of the access list of any file of the batch, once each. */
  skippedMembers: SkippedMemberKey[];
}

export type EncryptedUploadGate =
  | {
      identity: IdentityKeyPair;
      userId: string;
      publicKeyId: string;
      publicKey: string;
    }
  | { refused: EncryptedUploadRefusal };

const DEFAULT_CHUNK_SIZE = 5 * 1024 * 1024;

// ---------------------------------------------------------------------------
// Public helpers
// ---------------------------------------------------------------------------

export function countActiveEncryptedUploadsForRoom(
  uploadStore: OrchestratorUploadStore | null | undefined,
  roomId: string | number | null | undefined,
): number {
  if (!uploadStore) return 0;
  return countActiveUploadsForRoomBase(uploadStore.files, roomId);
}

/**
 * The gate of a batch into a private room: an uploader without a key is
 * refused without an unlock prompt and the device-setup hint is requested;
 * one who declines to unlock is refused as locked.
 * Spec: private-rooms/file-operations, "Uploads into a private room are encrypted on the client".
 */
export async function openEncryptedUploadBatch(params: {
  userId?: string | null;
  publicKeyId?: string | null;
  publicKey?: string | null;
  ownKeys?: OrchestrateEncryptedUploadArgs["ownKeys"];
  requireIdentity: () => Promise<IdentityKeyPair | null>;
}): Promise<EncryptedUploadGate> {
  const { userId, publicKeyId, publicKey, ownKeys, requireIdentity } = params;
  if (!userId || !publicKeyId || !publicKey) {
    requestDeviceSetupHint();
    return { refused: "no-key" };
  }
  const identity = await requireIdentity();
  if (!identity) return { refused: "locked" };
  // Spec: private-rooms/encryption-core, "The user's own entry is wrapped for the unlocked personal key"
  const own = selectUnlockedKey(ownKeys, identity.publicKey);
  return own
    ? { identity, userId, publicKeyId: own.id, publicKey: own.publicKey }
    : { identity, userId, publicKeyId, publicKey };
}

/** The message a row refused by the batch gate fails with. */
export const getEncryptedUploadRefusalMessage = (
  t: TFunction,
  refusal: EncryptedUploadRefusal,
) =>
  refusal === "locked"
    ? t("Common:EncryptionLockedUpload")
    : t("Common:EncryptionKeysRequiredForUpload");

/** The members left out, each with a display name to show. */
export async function nameSkippedMembers(
  skipped: SkippedMemberKey[],
): Promise<SkippedMemberKey[]> {
  return Promise.all(
    skipped.map(async (member) => {
      if (member.displayName) return member;
      try {
        const user = await getUserById(member.userId);
        return { ...member, displayName: user?.displayName || member.userId };
      } catch {
        return { ...member, displayName: member.userId };
      }
    }),
  );
}

/** The message a row whose upload failed is marked with. */
export const getEncryptedUploadErrorMessage = (t: TFunction, error: unknown) => {
  if (error instanceof EncryptedReimportError) {
    return t("Common:EncryptionReimportFailed");
  }
  if (error instanceof EncryptedUploadNotKeptError) {
    return t("Common:EncryptionUploadNotKept");
  }
  if (error instanceof EncryptedNameCheckError) {
    return t("Common:EncryptedNameCheckFailed");
  }
  if (error instanceof EncryptedWrapError) {
    return t("Common:EncryptionUploadWrapFailed");
  }
  if (error instanceof CryptoError) return getEncryptionErrorMessage(t, error);
  return t("Common:EncryptionPrepareFailed");
};

/** The notice a refused batch shows besides its failed rows, if any. */
export const getEncryptedUploadRefusalNotice = (
  t: TFunction,
  refusal: EncryptedUploadRefusal,
) => (refusal === "locked" ? t("Common:EncryptionUploadCancelled") : null);

// ---------------------------------------------------------------------------
// Internal
// ---------------------------------------------------------------------------

class AbortedError extends Error {
  constructor() {
    super("Aborted");
    this.name = "AbortError";
  }
}

/** A signal that aborts when either of the two does. */
function eitherSignal(
  a: AbortSignal | undefined,
  b: AbortSignal | undefined,
): AbortSignal | undefined {
  if (!a || !b) return a ?? b;
  if (a.aborted) return a;
  if (b.aborted) return b;
  const controller = new AbortController();
  const abort = () => controller.abort();
  a.addEventListener("abort", abort, { once: true });
  b.addEventListener("abort", abort, { once: true });
  return controller.signal;
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new AbortedError();
}

function generateUploadId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `upload-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function uploadInChunks(
  folderId: number | string,
  sessionId: string,
  encryptedBlob: Blob,
  uploadFileName: string,
  chunkSize: number,
  threads: number,
  signal: AbortSignal | undefined,
  onProgress: (percent: number) => void,
): Promise<{ fileId: number | string; file?: TFile }> {
  const total = encryptedBlob.size;
  const parts: Blob[] = [];
  for (let offset = 0; offset < total; offset += chunkSize) {
    parts.push(encryptedBlob.slice(offset, Math.min(offset + chunkSize, total)));
  }
  const formOf = (part: Blob) => {
    const formData = new FormData();
    formData.append("file", part, uploadFileName);
    formData.append("encrypted", "true");
    return formData;
  };
  let sent = 0;
  const reportSent = (part: Blob) => {
    sent += part.size;
    onProgress(Math.min(100, Math.floor((sent / total) * 100)));
  };

  let lastResponse: unknown = null;
  if (threads > 1) {
    let next = 0;
    await Promise.all(
      Array.from({ length: Math.min(threads, parts.length) }, async () => {
        while (next < parts.length) {
          const index = next++;
          throwIfAborted(signal);
          await uploadChunkParallel(
            folderId,
            sessionId,
            index + 1,
            formOf(parts[index]),
            signal,
          );
          reportSent(parts[index]);
        }
      }),
    );
    // Every chunk is on the server: the file is completed whatever a cancel
    // says from here on.
    // Spec: file-operations, "Cancelling an encrypted upload"
    lastResponse = await finalizeUploadSession(folderId, sessionId);
  } else {
    for (const part of parts) {
      throwIfAborted(signal);
      lastResponse = await uploadChunkSequential(
        folderId,
        sessionId,
        formOf(part),
      );
      reportSent(part);
    }
    try {
      await finalizeUploadSession(folderId, sessionId);
    } catch {
      // Finalize is idempotent on the server; some deployments auto-finalize
      // on the last chunk and return 404 here. Ignore — the file was written.
    }
  }

  // Server returns the created file descriptor in the final chunk's response.
  // Different deployments vary in shape — accept either {data:{id}} or {id}.
  const fileId = extractFileIdFromUploadResponse(lastResponse);
  if (fileId === null) {
    throw new Error(
      "Upload session completed but server response had no file id",
    );
  }
  return { fileId, file: extractFileFromUploadResponse(lastResponse) };
}

function extractFileIdFromUploadResponse(res: unknown): number | string | null {
  if (!res || typeof res !== "object") return null;
  const candidate = res as {
    data?: { id?: unknown };
    id?: unknown;
    response?: { id?: unknown };
  };
  const id = candidate.data?.id ?? candidate.id ?? candidate.response?.id;
  if (typeof id === "number" || typeof id === "string") return id;
  return null;
}

function extractFileFromUploadResponse(res: unknown): TFile | undefined {
  if (!res || typeof res !== "object") return undefined;
  const candidate = res as {
    data?: { file?: TFile };
    file?: TFile;
    response?: { file?: TFile };
  };
  return candidate.data?.file ?? candidate.file ?? candidate.response?.file;
}

const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Writes the uploader's own entry, trying the request again when it fails.
 * A write whose answer was lost may still have landed, so the last word is
 * the entry the server holds for the caller.
 */
async function writeOwnEntry(
  fileId: number | string,
  ownWraps: Awaited<ReturnType<typeof wrapDekForRecipients>>,
): Promise<boolean> {
  for (let attempt = 1; attempt <= OWN_ENTRY_WRITE_ATTEMPTS; attempt += 1) {
    try {
      await setFileEncryptionKeys(fileId, ownWraps);
      return true;
    } catch {
      if (attempt < OWN_ENTRY_WRITE_ATTEMPTS) {
        await pause(OWN_ENTRY_RETRY_DELAY_MS);
      }
    }
  }
  try {
    const access = await getFileEncryptionAccess(fileId);
    return (access?.fileKeys ?? []).length > 0;
  } catch {
    return false;
  }
}

/**
 * Deletes a stored upload nobody can decrypt. The request only queues the
 * deletion, so the file counts as removed once its operation has finished
 * without an error.
 */
async function removeStoredUpload(fileId: number | string): Promise<boolean> {
  try {
    const queued = await deleteFile(Number(fileId), false, true);
    let operation: TOperation | undefined = queued?.[0];
    for (
      let check = 0;
      operation && !operation.finished && check < REMOVAL_CHECKS;
      check += 1
    ) {
      await pause(REMOVAL_CHECK_DELAY_MS);
      const operationId: string = operation.id;
      const progress: TOperation[] | undefined = await getProgress(operationId);
      operation = progress?.find((candidate) => candidate.id === operationId);
    }
    return !!operation?.finished && !operation.error;
  } catch {
    return false;
  }
}

const RECOVERY_ENTRY_RETRY_MS = 1000;

/**
 * Writes the entry of the trusted recovery key in a request of its own, so
 * that its refusal cannot refuse the uploader's entry. A failure that may pass
 * is tried once more, since the pass covers no file of a user who did not allow
 * existing ones; the last failure is silent, as the file stays in the report.
 * Spec: private-rooms/encryption-core, "Upload, creation and copy write an entry for the trusted recovery key"
 */
async function writeRecoveryKeyEntry(
  fileId: number | string,
  dek: Uint8Array,
  userId: string,
): Promise<void> {
  await waitForRecoveryKeyTrust();
  const recoveryKey = getTrustedRecoveryKey();
  if (!recoveryKey) return;
  try {
    const privateKeyEnc = await wrapDekForRecoveryKey({
      dek,
      makerUserId: userId,
      recoveryPublicKey: new Uint8Array(base64ToArrayBuffer(recoveryKey.publicKey)),
      recoveryKeyId: recoveryKey.id,
      fileId: Number(fileId),
    });
    const send = () =>
      setFileEncryptionKeys(fileId, [
        { userId: recoveryKey.id, publicKeyId: recoveryKey.id, privateKeyEnc },
      ]);
    let written: Awaited<ReturnType<typeof send>>;
    try {
      written = await send();
    } catch (error) {
      const status = answerOf(error)?.status;
      if (status !== undefined && status < 500 && status !== 429) return;
      await new Promise((resolve) => setTimeout(resolve, RECOVERY_ENTRY_RETRY_MS));
      if (!sameKey(getTrustedRecoveryKey(), recoveryKey)) return;
      written = await send();
    }
    noteRecoveryKeySkipped(written?.skippedUserIds, recoveryKey.id);
  } catch {
    // The file stays in the server's report.
  }
}

async function wrapDekForSelfAndRoom(args: {
  fileId: number | string;
  dek: Uint8Array;
  identity: IdentityKeyPair;
  userId: string;
  publicKey: string;
  publicKeyId: string;
  roomId: number | string;
  refusals: Set<string> | undefined;
  serializeFanOut: EncryptedFileUploadArgs["serializeFanOut"];
}): Promise<TRoomShare> {
  const {
    fileId,
    dek,
    identity,
    userId,
    publicKey,
    publicKeyId,
    roomId,
    refusals,
    serializeFanOut,
  } = args;

  const fileIdNumeric = typeof fileId === "number" ? fileId : Number(fileId);

  // 1. Self-wrap first — guarantees the uploader can decrypt even if the room
  // member fanout fails mid-flight.
  // Spec: file-operations, "A stored upload without the uploader's entry is not kept"
  let ownEntryWritten = false;
  let ownEntryError: unknown;
  try {
    // Spec: private-rooms/encryption-core, "The user's own entry is wrapped for the unlocked personal key"
    const unlocked = arrayBufferToBase64(identity.publicKey);
    if (!publicKeyId || !keysEqual(publicKey, unlocked)) {
      throw new Error("the key list names no pair with the unlocked key");
    }
    const ownWraps = await wrapDekForRecipients({
      dek,
      senderIdentity: identity,
      senderUserId: userId,
      recipients: [{ userId, publicKey: unlocked, publicKeyId }],
      fileId: fileIdNumeric,
    });
    if (ownWraps.length === 0) {
      throw new Error("the file key could not be wrapped for the uploader");
    }
    ownEntryWritten = await writeOwnEntry(fileId, ownWraps);
  } catch (error) {
    ownEntryError = error;
  }
  if (!ownEntryWritten) {
    const removed = await removeStoredUpload(fileId);
    throw removed
      ? new EncryptedUploadNotKeptError(ownEntryError)
      : new EncryptedWrapError(ownEntryError);
  }

  // Beside the shares of the members, who do not wait for it; it never rejects.
  const recoveryEntry = writeRecoveryKeyEntry(fileId, dek, userId);

  const fanOutToRoom = async (): Promise<TRoomShare> => {
    let readMembers: string[] = [];
    try {
      const [publicKeys, encryptionInfo] = await Promise.all([
        getRoomEncryptionKeys(roomId),
        getFileEncryptionAccess(fileId),
      ]);

      const existingFileKeys = encryptionInfo?.fileKeys ?? [];

      // Spec: private-rooms/encryption-core, "One access-list entry per user".
      const recipients: Array<{
        userId: string;
        publicKey: string;
        publicKeyId: string;
      }> = [];
      for (const [uid, key] of selectMemberKeys(publicKeys)) {
        if (uid === userId) continue;
        recipients.push({
          userId: uid,
          publicKey: key.publicKey,
          publicKeyId: key.publicKeyId || "",
        });
      }

      // Spec: private-rooms/encryption-core, "An external link has a key pair of its own"
      const links = selectLinkKeys(publicKeys);

      readMembers = recipients.map((recipient) => recipient.userId);
      if (recipients.length === 0 && links.length === 0) return { skipped: [] };

      const { verified, skipped: unverified } = await verifyMemberKeys(
        recipients,
        { scopeUserId: userId, refusals },
      );
      // A key that could not be checked or used is not a refused key change:
      // the member is one the upload could not share with, and waits.
      // Spec: private-rooms/encryption-core, "A peer key that could not be checked is reported per operation"
      const skipped = unverified.filter(
        (s) => s.reason === "key-mismatch-refused",
      );
      const notShared = unverified
        .filter((s) => s.reason !== "key-mismatch-refused")
        .map((s) => s.userId);
      if (verified.length === 0 && links.length === 0) {
        return notShared.length > 0 ? { skipped, failedFor: notShared } : { skipped };
      }

      const newKeys = await wrapDekForRecipients({
        dek,
        senderIdentity: identity,
        senderUserId: userId,
        // The server stores the wrap of a link that covers the file and
        // names any other link among the skipped.
        recipients: [...verified, ...links],
        fileId: fileIdNumeric,
      });

      // A member whose key could not be wrapped for waits for access.
      const leftOut = [
        ...notShared,
        ...verified
          .filter((r) => !newKeys.some((k) => k.userId === r.userId))
          .map((r) => r.userId),
      ];
      const notWrapped = leftOut.length > 0 ? { failedFor: leftOut } : {};
      if (newKeys.length === 0) return { skipped, ...notWrapped };

      const allKeys = [
        ...existingFileKeys.map((k) => ({
          userId: k.userId,
          publicKeyId: k.publicKeyId || "",
          privateKeyEnc: k.privateKeyEnc,
        })),
        ...newKeys,
      ];
      const written = await setFileEncryptionKeys(fileId, allKeys);
      // Only a member this write named can be one the server skipped.
      const unreadableFor = (written?.skippedUserIds ?? [])
        .map(String)
        .filter((id) => verified.some((member) => member.userId === id));
      return {
        skipped,
        ...notWrapped,
        ...(unreadableFor.length > 0 ? { unreadableFor } : {}),
      };
    } catch {
      // Spec: file-operations, "Uploads into a private room are encrypted on the client"
      return { skipped: [], failedFor: readMembers };
    }
  };

  try {
    return await (serializeFanOut ? serializeFanOut(fanOutToRoom) : fanOutToRoom());
  } finally {
    // The caller erases the file key once this returns.
    await recoveryEntry;
  }
}

/** A file downloaded without decryption is decrypted and uploaded again under a new key. */
// Spec: private-rooms/file-operations, "Re-import of a file downloaded without decryption"
export async function prepareReimport(
  file: File,
  header: DSE3Header,
  { roomId, userId, identity, name }: EncryptedFileUploadArgs,
  encrypt: (clearFile: File) => Promise<PreparedUpload>,
): Promise<PreparedUpload> {
  const { dek, realName } = await recoverDekForReimport({
    file,
    header,
    roomId,
    userId,
    identity,
  });
  let clear: Blob;
  try {
    ({ data: clear } = await decryptFileFromBlob(file, dek));
  } catch (error) {
    throw new EncryptedReimportError(
      `re-imported container does not decrypt: ${(error as Error)?.message}`,
    );
  } finally {
    wipeDek(dek);
  }
  return encrypt(
    new File([clear], name ?? realName, {
      type: file.type,
      lastModified: file.lastModified,
    }),
  );
}

/**
 * Encrypts and uploads one file into a private room: prepare, encrypted
 * session, chunks, then the self-then-room wrap. The batch gate is the
 * caller's (see openEncryptedUploadBatch).
 */
export async function uploadEncryptedFile(
  file: File,
  args: EncryptedFileUploadArgs,
  uploadId: string,
): Promise<UploadFileResult> {
  const {
    folderId,
    roomId,
    identity,
    userId,
    publicKey,
    publicKeyId,
    uploadStore,
    signal,
    chunkSize = DEFAULT_CHUNK_SIZE,
    memberKeyRefusals,
    uploadThreads = 1,
    serializeFanOut,
    name,
  } = args;

  let prepared: PreparedUpload | null = null;
  let stored: Pick<UploadFileResult, "fileId" | "file" | "path"> = {};
  let stage: NonNullable<UploadFileResult["failedAt"]> = "prepare";

  try {
    throwIfAborted(signal);

    // Signal the encryption phase so the upload-panel row can show a label.
    uploadStore?.setItemLabel?.(uploadId, "encrypting");
    try {
      const encrypt = (clearFile: File) =>
        prepareEncryptedUpload({
          file: clearFile,
          folderId: typeof folderId === "number" ? folderId : Number(folderId),
          roomType: RoomsType.CustomRoom,
          isPrivate: true,
          onProgress: (fraction) =>
            uploadStore?.reportEncryptionProgress?.(uploadId, fraction),
        });
      const reimportHeader = await sniffDse3Upload(file);
      prepared = reimportHeader
        ? await prepareReimport(file, reimportHeader, args, encrypt)
        : await encrypt(
            name
              ? new File([file], name, {
                  type: file.type,
                  lastModified: file.lastModified,
                })
              : file,
          );
    } finally {
      // Always clear the label whether encryption succeeded or failed.
      uploadStore?.setItemLabel?.(uploadId, undefined);
    }

    if (!prepared.encrypted || !prepared.dek) {
      throw new Error(
        "prepareEncryptedUpload did not produce a DEK; refusing to upload in plaintext to a private room",
      );
    }

    // BL-5 — second-layer defense against pipeline regressions. prepareEncryptedUpload
    // already asserts the UUID rename happened; we re-check here in case a future
    // refactor bypasses it (e.g. caller passes a pre-encrypted blob with the
    // original name).
    assertEncryptedUploadName(prepared.uploadFileName);

    throwIfAborted(signal);

    stage = "upload";
    const session = await startUploadSession(
      folderId,
      prepared.uploadFileName,
      prepared.data.size,
      "",
      true, // encrypted
      undefined,
      true, // CreateNewIfExist
    );

    const sessionId = session?.id;
    if (!sessionId) {
      throw new Error("startUploadSession did not return a session id");
    }

    let uploaded: Awaited<ReturnType<typeof uploadInChunks>>;
    try {
      uploaded = await uploadInChunks(
        folderId,
        sessionId,
        prepared.data as Blob,
        prepared.uploadFileName,
        chunkSize,
        uploadThreads,
        signal,
        (percent) => uploadStore?.reportProgress?.(uploadId, percent),
      );
    } catch (error) {
      if (signal?.aborted) {
        await abortUploadSession(folderId, sessionId).catch(() => {});
      }
      throw error;
    }
    const { fileId, file: storedFile } = uploaded;
    stored = { fileId, file: storedFile, path: session?.path };
    rememberEncryptedFilename(fileId, prepared.originalFileName);
    stage = "wrap";

    // Spec: file-operations, "Cancelling an encrypted upload"
    let share: TRoomShare;
    try {
      share = await wrapDekForSelfAndRoom({
        fileId,
        dek: prepared.dek,
        identity,
        userId,
        publicKey,
        publicKeyId,
        roomId,
        refusals: memberKeyRefusals,
        serializeFanOut,
      });
    } catch (error) {
      if (error instanceof EncryptedUploadNotKeptError) {
        forgetEncryptedFilename(fileId);
        stored = {};
        throw error;
      }
      throw error instanceof EncryptedWrapError
        ? error
        : new EncryptedWrapError(error);
    }
    const skippedMembers = share.skipped;
    // Spec: private-rooms/room-membership, "Trusting a changed key wraps what the member missed"
    const pendingMembers = [
      ...skippedMembers.map((member) => member.userId),
      ...(share.failedFor ?? []),
      ...(share.unreadableFor ?? []),
    ];
    for (const memberId of pendingMembers) {
      pendingAccessStore.addMissingFiles(Number(roomId), memberId, [
        Number(fileId),
      ]);
    }

    return {
      ok: true,
      ...stored,
      uploadId,
      originalName: prepared.originalFileName,
      ...(skippedMembers.length > 0 ? { skippedMembers } : {}),
      ...(share.failedFor ? { shareFailed: true } : {}),
    };
  } catch (error) {
    const cancelled =
      error instanceof AbortedError ||
      (!!signal?.aborted && stored.fileId === undefined);
    if (cancelled) {
      return {
        ok: false,
        ...stored,
        uploadId,
        originalName: prepared?.originalFileName ?? file.name,
        aborted: true,
        error: error instanceof AbortedError ? error : new AbortedError(),
      };
    }
    return {
      ok: false,
      ...stored,
      uploadId,
      originalName: prepared?.originalFileName ?? file.name,
      error,
      failedAt: stage,
    };
  } finally {
    if (prepared?.dek) wipeDek(prepared.dek);
  }
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

/**
 * Encrypts and uploads a batch of files into a private room. Sequential by
 * design — parallel uploads share the room ACL and we don't want concurrent
 * `setFileEncryptionKeys` writes racing against each other.
 *
 * Before any byte is sent the batch passes the gate (see
 * openEncryptedUploadBatch) and, when the caller asks for it, the name-clash
 * check. A quota error stops the files that have not started.
 *
 * Caller is responsible for:
 *   - mounting an AbortController whose `abort()` fires on lock/logout/401
 *   - displaying progress via `uploadStore.reportProgress`
 *   - displaying quota errors via `onQuotaError` (per-file or batch-level)
 */
export async function orchestrateEncryptedUpload(
  callerArgs: OrchestrateEncryptedUploadArgs,
): Promise<OrchestrateResult> {
  const { files, uploadIds, folderId, roomId, ...options } = callerArgs;
  return runEncryptedUploadBatch(
    files.map((file, index) => ({
      file,
      uploadId: uploadIds?.[index] ?? generateUploadId(),
      folderId,
      roomId,
    })),
    options,
  );
}

/**
 * Sends failed uploads again, each to the folder it was first queued for,
 * through the batch gate again, the unlock prompt included.
 */
export async function retryEncryptedUploads(
  args: EncryptedUploadBatchOptions & { items: EncryptedUploadRetryItem[] },
): Promise<OrchestrateResult> {
  const { items, ...options } = args;
  return runEncryptedUploadBatch(items, options);
}

/**
 * The batch's files whose decrypted names clash with names in their folder,
 * each with the first free copy suffix; null when the caller cancels.
 */
async function checkUploadNameClashes(
  entries: EncryptedUploadRetryItem[],
  userId: string,
  identity: IdentityKeyPair,
  onNameClash: (clashes: EncryptedUploadNameClash[]) => Promise<boolean>,
): Promise<{
  renames: Map<string, string>;
  unchecked: Map<string, Error>;
} | null> {
  const byFolder = new Map<string, EncryptedUploadRetryItem[]>();
  const unchecked = new Map<string, Error>();
  for (const entry of entries) {
    const key = String(entry.folderId);
    byFolder.set(key, [...(byFolder.get(key) ?? []), entry]);
  }

  const clashes: TNameClash<EncryptedUploadRetryItem>[] = [];
  for (const folderEntries of byFolder.values()) {
    const { folderId, roomId } = folderEntries[0];
    let existingNames: string[];
    try {
      existingNames = await listDecryptedFileNames(
        folderId,
        roomId,
        userId,
        identity,
      );
    } catch (error) {
      // Spec: private-rooms/file-operations, "The name comparison of a private upload is not skipped"
      const failure = new EncryptedNameCheckError(error);
      for (const entry of folderEntries) unchecked.set(entry.uploadId, failure);
      continue;
    }
    const { named, failed } = await nameUploadsForComparison(
      folderEntries,
      (entry) => entry.file,
      roomId,
      userId,
      identity,
    );
    for (const { item, error } of failed) {
      unchecked.set(
        item.uploadId,
        error instanceof EncryptedReimportError
          ? error
          : new EncryptedReimportError((error as Error)?.message),
      );
    }
    clashes.push(...resolveNameClashes(named, existingNames));
  }

  if (clashes.length === 0) return { renames: new Map(), unchecked };
  const keepBoth = await onNameClash(
    clashes.map(({ item, name, renamed }) => ({
      uploadId: item.uploadId,
      file: item.file,
      name,
      renamed,
    })),
  );
  return keepBoth
    ? {
        renames: new Map(
          clashes.map(({ item, renamed }) => [item.uploadId, renamed]),
        ),
        unchecked,
      }
    : null;
}

async function runEncryptedUploadBatch(
  entries: EncryptedUploadRetryItem[],
  options: EncryptedUploadBatchOptions,
): Promise<OrchestrateResult> {
  const { uploadStore } = options;

  const gate = await openEncryptedUploadBatch({
    userId: options.userId,
    publicKeyId: options.publicKeyId,
    publicKey: options.publicKey,
    ownKeys: options.ownKeys,
    requireIdentity: options.identity
      ? async () => options.identity ?? null
      : (options.requireIdentity ?? (async () => null)),
  });
  if ("refused" in gate) {
    for (const { uploadId } of entries) {
      uploadStore?.markRefused?.(uploadId, gate.refused);
    }
    return {
      results: entries.map(({ file, uploadId }) => ({
        ok: false,
        uploadId,
        originalName: file.name,
        refused: gate.refused,
      })),
      quotaErrorRaised: false,
      aborted: false,
      refused: gate.refused,
      skippedMembers: [],
    };
  }

  const nameCheck = options.onNameClash
    ? await checkUploadNameClashes(
        entries,
        gate.userId,
        gate.identity,
        options.onNameClash,
      )
    : {
        renames: new Map<string, string>(),
        unchecked: new Map<string, Error>(),
      };
  if (!nameCheck) {
    return {
      results: entries.map(({ file, uploadId }) => ({
        ok: false,
        uploadId,
        originalName: file.name,
        aborted: true,
      })),
      quotaErrorRaised: false,
      aborted: true,
      skippedMembers: [],
    };
  }

  const fileArgs = {
    ...options,
    ...gate,
    memberKeyRefusals: options.memberKeyRefusals ?? new Set<string>(),
  };
  const results: UploadFileResult[] = [];
  const skippedMembers = new Map<string, SkippedMemberKey>();
  let quotaError: unknown = null;
  let aborted = false;

  for (const { file, uploadId, folderId, roomId } of entries) {
    const signal = eitherSignal(
      fileArgs.signal,
      options.fileSignal?.(uploadId),
    );
    if (signal?.aborted) {
      aborted = true;
      results.push({
        ok: false,
        uploadId,
        originalName: file.name,
        aborted: true,
        error: new AbortedError(),
      });
      continue;
    }

    // Spec: private-rooms/file-operations, "Quota errors stop the batch".
    if (quotaError) {
      uploadStore?.markQuotaError?.(uploadId, quotaError);
      results.push({
        ok: false,
        uploadId,
        originalName: file.name,
        error: quotaError,
      });
      continue;
    }

    const uncheckedName = nameCheck.unchecked.get(uploadId);
    if (uncheckedName) {
      options.onFileError?.(file, uncheckedName, uploadId);
      results.push({
        ok: false,
        uploadId,
        originalName: file.name,
        error: uncheckedName,
      });
      continue;
    }

    const result = await uploadEncryptedFile(
      file,
      {
        ...fileArgs,
        folderId,
        roomId,
        signal,
        name: nameCheck.renames.get(uploadId),
      },
      uploadId,
    );
    results.push(result);
    for (const member of result.skippedMembers ?? []) {
      if (!skippedMembers.has(member.userId)) {
        skippedMembers.set(member.userId, member);
      }
    }

    if (result.aborted) {
      aborted = true;
      continue;
    }

    if (!result.ok && result.error) {
      options.onFileError?.(file, result.error, uploadId);
      if (isQuotaError(result.error)) {
        if (!quotaError) {
          quotaError = result.error;
          options.onQuotaError?.(result.error);
        }
        uploadStore?.markQuotaError?.(uploadId, result.error);
      }
    }

    if (result.ok) {
      options.onFileComplete?.(file, result);
    }
  }

  return {
    results,
    quotaErrorRaised: !!quotaError,
    aborted,
    skippedMembers: Array.from(skippedMembers.values()),
  };
}
