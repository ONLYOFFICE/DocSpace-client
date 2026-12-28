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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AES_KEY_SIZE_BYTES } from "../../encryption/types";
import {
  EncryptedNameCheckError,
  EncryptedUploadNotKeptError,
  EncryptedWrapError,
  getEncryptedUploadErrorMessage,
  getEncryptedUploadRefusalMessage,
  getEncryptedUploadRefusalNotice,
  orchestrateEncryptedUpload,
  retryEncryptedUploads,
  uploadEncryptedFile,
} from "../encrypted-upload-orchestrator";
import {
  EncryptedReimportError,
  recoverDekForReimport,
  sniffDse3Upload,
} from "../encrypted-upload";
import { listDecryptedFileNames } from "../encrypted-name-clash";
import {
  clearDeviceSetupHintHandler,
  registerDeviceSetupHintHandler,
} from "../../encryption/device-setup-hint-notifier";
import {
  getTofuStore,
  registerKeyMismatchHandler,
  resetTofuStores,
  unregisterKeyMismatchHandler,
} from "../../encryption/tofu-store";
import { pendingAccessStore } from "../pending-access";
import { onRecoveryKeySettingsStale } from "../../encryption/recovery-key-trust";
import { base64ToArrayBuffer, uuidToBytes } from "../../encryption/utils";

// A member key must be a well-formed 32-byte public key to be wrapped for.
const pk = (name: string) => btoa(name.padEnd(32, "."));

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

vi.mock("../../../api/files", () => ({
  startUploadSession: vi.fn().mockResolvedValue({ id: "session-1" }),
  uploadChunkSequential: vi.fn().mockResolvedValue({ data: { id: 42 } }),
  uploadChunkParallel: vi.fn().mockResolvedValue({ id: 0 }),
  finalizeUploadSession: vi.fn().mockResolvedValue(undefined),
  abortUploadSession: vi.fn().mockResolvedValue(undefined),
  getFileEncryptionAccess: vi
    .fn()
    .mockResolvedValue({ fileKeys: [] }),
  setFileEncryptionKeys: vi.fn().mockResolvedValue(undefined),
  deleteFile: vi.fn().mockResolvedValue([
    { id: "op-1", finished: true, error: "", progress: 100 },
  ]),
  getProgress: vi.fn().mockResolvedValue([]),
  getSettingsFiles: vi.fn().mockResolvedValue({}),
}));

vi.mock("../../../api/privacy", () => ({
  getRoomEncryptionKeys: vi.fn().mockResolvedValue([]),
}));

// The recovery key the browser trusts; none unless a case sets one.
const trust = vi.hoisted(() => ({
  key: null as { id: string; publicKey: string } | null,
  decided: Promise.resolve(),
}));
vi.mock("../../encryption/recovery-key-trust", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getTrustedRecoveryKey: () => trust.key,
  waitForRecoveryKeyTrust: () => trust.decided,
}));

vi.mock("../../encryption/file-keys", () => ({
  encryptFile: vi.fn(
    async (
      _data: File | Blob | Uint8Array,
      opts: { onProgress?: (p: number) => void } = {},
    ) => {
      opts.onProgress?.(0.5);
      opts.onProgress?.(1);
      return {
        encryptedBlob: new Blob([new Uint8Array(64)]),
        dek: new Uint8Array(AES_KEY_SIZE_BYTES),
      };
    },
  ),
  wipeDek: vi.fn(),
  generateDEK: vi.fn(async () => new Uint8Array(AES_KEY_SIZE_BYTES)),
  decryptFileFromBlob: vi.fn(async () => ({
    data: new Blob(["clear bytes"]),
    fileName: null,
  })),
}));

vi.mock("../../encryption/room-file-access", () => ({
  // One wrap per recipient, as the real function makes.
  wrapDekForRecipients: vi.fn(
    async ({
      recipients,
    }: {
      recipients: Array<{ userId: string; publicKeyId?: string }>;
    }) =>
      recipients.map((r) => ({
        userId: r.userId,
        publicKeyId: r.publicKeyId ?? "",
        privateKeyEnc: "enc-data",
      })),
  ),
}));

vi.mock("../encryption/filename-cache", () => ({
  rememberEncryptedFilename: vi.fn(),
  forgetEncryptedFilename: vi.fn(),
}));

vi.mock("../encrypted-upload", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  sniffDse3Upload: vi.fn(async () => null),
  recoverDekForReimport: vi.fn(),
}));

vi.mock("../encrypted-name-clash", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  listDecryptedFileNames: vi.fn(async () => []),
}));

vi.mock("../encrypted-filename-recovery", () => ({
  rememberEncryptedFilename: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeFile(
  name: string,
  bytes: number,
  type = "application/octet-stream",
): File {
  return new File([new Uint8Array(bytes).fill(0x42)], name, { type });
}

/** The public half of makeIdentity(), as the user's key list encodes it. */
const OWN_KEY = btoa(String.fromCharCode(...new Uint8Array(32)));

function makeIdentity() {
  // Minimal identity-like object — wrapDekForRecipients is mocked so the
  // actual key material does not matter.
  return {
    privateKey: {} as CryptoKey,
    publicKey: new Uint8Array(32),
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("orchestrateEncryptedUpload — setItemLabel (encrypting phase)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls setItemLabel('encrypting') before encryption and clears it after", async () => {
    const labelCalls: Array<[string, string | undefined]> = [];
    const setItemLabel = vi.fn((uid: string, label: string | undefined) => {
      labelCalls.push([uid, label]);
    });

    const file = makeFile("document.docx", 128);

    await orchestrateEncryptedUpload({
      files: [file],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      userId: "user-1",
      publicKey: OWN_KEY,
      publicKeyId: "key-1",
      uploadStore: {
        files: [],
        setItemLabel,
      },
    });

    // At least two calls must have been made for a single file:
    //   1. setItemLabel(id, "encrypting")   — before encrypt
    //   2. setItemLabel(id, undefined)      — after encrypt (finally block)
    expect(setItemLabel).toHaveBeenCalledTimes(2);

    const [firstCall, secondCall] = labelCalls;
    // Both calls must target the same upload id.
    expect(firstCall[0]).toBe(secondCall[0]);
    // First call sets the "encrypting" phase marker.
    expect(firstCall[1]).toBe("encrypting");
    // Second call clears the label.
    expect(secondCall[1]).toBeUndefined();
  });

  it("clears the label even when encryption throws", async () => {
    const { encryptFile } = await import("../../encryption/file-keys");
    vi.mocked(encryptFile).mockRejectedValueOnce(new Error("crypto failure"));

    const setItemLabel = vi.fn();

    const file = makeFile("fail.txt", 32);
    await orchestrateEncryptedUpload({
      files: [file],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      userId: "user-1",
      publicKey: OWN_KEY,
      publicKeyId: "key-1",
      uploadStore: {
        files: [],
        setItemLabel,
      },
      onFileError: vi.fn(),
    });

    // Both set and clear must still have been called.
    const calls = vi.mocked(setItemLabel).mock.calls as Array<
      [string, string | undefined]
    >;
    const setCall = calls.find(([, label]) => label === "encrypting");
    const clearCall = calls.find(([, label]) => label === undefined);
    expect(setCall).toBeDefined();
    expect(clearCall).toBeDefined();
  });

  it("does not throw when uploadStore is undefined (headless mode)", async () => {
    const file = makeFile("headless.txt", 16);
    const result = await orchestrateEncryptedUpload({
      files: [file],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      userId: "user-1",
      publicKey: OWN_KEY,
      publicKeyId: "key-1",
      // No uploadStore — orchestrator must be headless-safe.
    });

    expect(result.aborted).toBe(false);
  });

  it("never sends the plaintext file name to the upload session", async () => {
    const { startUploadSession } = await import("../../../api/files");

    const file = makeFile("Secret quarterly report.docx", 128);
    await orchestrateEncryptedUpload({
      files: [file],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      userId: "user-1",
      publicKey: OWN_KEY,
      publicKeyId: "key-1",
    });

    expect(startUploadSession).toHaveBeenCalledTimes(1);
    const args = vi.mocked(startUploadSession).mock.calls[0];

    expect(args[1]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.docx$/,
    );

    const serialized = JSON.stringify(args);
    expect(serialized).not.toContain("Secret quarterly report");
  });

  it("does not throw when setItemLabel is omitted from uploadStore", async () => {
    const file = makeFile("nolabel.txt", 16);
    const result = await orchestrateEncryptedUpload({
      files: [file],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      userId: "user-1",
      publicKey: OWN_KEY,
      publicKeyId: "key-1",
      uploadStore: {
        files: [],
        // setItemLabel deliberately omitted
        reportProgress: vi.fn(),
      },
    });

    expect(result.aborted).toBe(false);
  });
});

describe("orchestrateEncryptedUpload - batch gate", () => {
  const deviceSetupHint = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    registerDeviceSetupHintHandler(deviceSetupHint);
  });

  afterEach(() => {
    clearDeviceSetupHintHandler();
  });

  const gatedUpload = (keys: {
    publicKey: string | null;
    requireIdentity: () => Promise<unknown>;
  }) => {
    const markRefused = vi.fn();
    const result = orchestrateEncryptedUpload({
      files: [makeFile("one.docx", 16), makeFile("two.docx", 16)],
      uploadIds: ["row-1", "row-2"],
      folderId: 1,
      roomId: 10,
      userId: "user-1",
      publicKey: keys.publicKey,
      publicKeyId: keys.publicKey ? "key-1" : null,
      requireIdentity: keys.requireIdentity as never,
      uploadStore: { files: [], markRefused },
    });
    return { result, markRefused };
  };

  it("Uploader without a key: the rows fail before any byte is sent and the device-setup hint is requested", async () => {
    const { startUploadSession } = await import("../../../api/files");
    const requireIdentity = vi.fn();

    const { result, markRefused } = gatedUpload({
      publicKey: null,
      requireIdentity,
    });

    expect(await result).toMatchObject({
      refused: "no-key",
      results: [
        { ok: false, uploadId: "row-1", refused: "no-key" },
        { ok: false, uploadId: "row-2", refused: "no-key" },
      ],
    });
    expect(markRefused.mock.calls).toEqual([
      ["row-1", "no-key"],
      ["row-2", "no-key"],
    ]);
    expect(requireIdentity).not.toHaveBeenCalled();
    expect(deviceSetupHint).toHaveBeenCalledTimes(1);
    expect(startUploadSession).not.toHaveBeenCalled();
  });

  it("Uploader declines to unlock: the rows fail as locked and nothing is sent", async () => {
    const { startUploadSession } = await import("../../../api/files");

    const { result, markRefused } = gatedUpload({
      publicKey: OWN_KEY,
      requireIdentity: async () => null,
    });

    expect((await result).refused).toBe("locked");
    expect(markRefused.mock.calls).toEqual([
      ["row-1", "locked"],
      ["row-2", "locked"],
    ]);
    expect(deviceSetupHint).not.toHaveBeenCalled();
    expect(startUploadSession).not.toHaveBeenCalled();
  });

  it("an unlocked uploader's files go out under the panel's ids", async () => {
    const reportProgress = vi.fn();

    const { results, refused } = await orchestrateEncryptedUpload({
      files: [makeFile("one.docx", 16)],
      uploadIds: ["row-1"],
      folderId: 1,
      roomId: 10,
      userId: "user-1",
      publicKey: OWN_KEY,
      publicKeyId: "key-1",
      requireIdentity: async () => makeIdentity() as never,
      uploadStore: { files: [], reportProgress },
    });

    expect(refused).toBeUndefined();
    expect(results).toMatchObject([{ ok: true, uploadId: "row-1" }]);
    expect(reportProgress).toHaveBeenCalledWith("row-1", expect.any(Number));
  });

  it("names the refusals with the client's keys", () => {
    const t = ((key: string) => key) as never;

    expect(getEncryptedUploadRefusalMessage(t, "no-key")).toBe(
      "Common:EncryptionKeysRequiredForUpload",
    );
    expect(getEncryptedUploadRefusalMessage(t, "locked")).toBe(
      "Common:EncryptionLockedUpload",
    );
    expect(getEncryptedUploadRefusalNotice(t, "locked")).toBe(
      "Common:EncryptionUploadCancelled",
    );
    expect(getEncryptedUploadRefusalNotice(t, "no-key")).toBeNull();
  });
});

describe("orchestrateEncryptedUpload - batch rules", () => {
  const KEYS = { userId: "user-1", publicKey: OWN_KEY, publicKeyId: "key-1" };
  const t = ((key: string) => key) as never;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Quota exceeded mid-batch: the files not started fail as quota failures", async () => {
    const { startUploadSession } = await import("../../../api/files");
    const quota = Object.assign(new Error("Quota exceeded"), {
      response: { status: 507 },
    });
    vi.mocked(startUploadSession)
      .mockResolvedValueOnce({ id: "session-1" } as never)
      .mockRejectedValueOnce(quota);
    const markQuotaError = vi.fn();
    const onQuotaError = vi.fn();

    const { results, quotaErrorRaised } = await orchestrateEncryptedUpload({
      files: [
        makeFile("a.docx", 16),
        makeFile("b.docx", 16),
        makeFile("c.docx", 16),
      ],
      uploadIds: ["row-1", "row-2", "row-3"],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      ...KEYS,
      uploadStore: { files: [], markQuotaError },
      onQuotaError,
    });

    expect(startUploadSession).toHaveBeenCalledTimes(2);
    expect(results.map((r) => r.ok)).toEqual([true, false, false]);
    expect(markQuotaError.mock.calls).toEqual([
      ["row-2", quota],
      ["row-3", quota],
    ]);
    expect(onQuotaError).toHaveBeenCalledTimes(1);
    expect(quotaErrorRaised).toBe(true);
  });

  it("Retry after navigation: the file goes to the folder it was first queued for, after the unlock prompt", async () => {
    const { startUploadSession } = await import("../../../api/files");
    const requireIdentity = vi.fn(async () => makeIdentity() as never);

    const { results } = await retryEncryptedUploads({
      items: [
        { file: makeFile("b.docx", 16), uploadId: "row-2", folderId: 5, roomId: 10 },
      ],
      ...KEYS,
      requireIdentity,
    });

    expect(requireIdentity).toHaveBeenCalledTimes(1);
    expect(vi.mocked(startUploadSession).mock.calls[0][0]).toBe(5);
    expect(vi.mocked(startUploadSession).mock.calls[0][4]).toBe(true);
    expect(results).toMatchObject([{ ok: true, uploadId: "row-2" }]);
  });

  const reimport = async () => {
    const recovered = new Uint8Array(AES_KEY_SIZE_BYTES).fill(7);
    vi.mocked(sniffDse3Upload).mockResolvedValueOnce({} as never);
    vi.mocked(recoverDekForReimport).mockResolvedValueOnce({
      dek: recovered,
      realName: "Report.docx",
      sourceFileId: 77,
    });
    const { results } = await orchestrateEncryptedUpload({
      files: [makeFile("5f0c9a52-2f7b-4f43-9a8e-0d1c2b3a4f51.docx", 48)],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      ...KEYS,
    });
    return { results, recovered };
  };

  it("Ciphertext re-uploaded", async () => {
    const { encryptFile, decryptFileFromBlob, wipeDek } = await import(
      "../../encryption/file-keys"
    );

    const { results, recovered } = await reimport();

    expect(results).toMatchObject([{ ok: true, originalName: "Report.docx" }]);
    expect(decryptFileFromBlob).toHaveBeenCalledWith(
      expect.any(File),
      recovered,
    );
    const [clear, options] = vi.mocked(encryptFile).mock.calls[0];
    expect((clear as Blob).size).toBe("clear bytes".length);
    expect(options?.fileName).toBe("Report.docx");
    expect(wipeDek).toHaveBeenCalledWith(recovered);
  });

  it("Re-import gets a key of its own", async () => {
    const { wrapDekForRecipients } = await import(
      "../../encryption/room-file-access"
    );

    const { recovered } = await reimport();

    const { dek } = vi.mocked(wrapDekForRecipients).mock.calls[0][0];
    expect(dek).not.toEqual(recovered);
  });

  it("Damaged container", async () => {
    const { startUploadSession } = await import("../../../api/files");
    const { decryptFileFromBlob, wipeDek } = await import(
      "../../encryption/file-keys"
    );
    vi.mocked(decryptFileFromBlob).mockRejectedValueOnce(
      new Error("chunk 2 failed its authentication"),
    );

    const { results, recovered } = await reimport();

    expect(startUploadSession).not.toHaveBeenCalled();
    expect(getEncryptedUploadErrorMessage(t, results[0].error)).toBe(
      "Common:EncryptionReimportFailed",
    );
    expect(wipeDek).toHaveBeenCalledWith(recovered);
  });

  it("Ciphertext re-uploaded without a recoverable key: nothing is sent and the row names the re-import failure", async () => {
    const { startUploadSession } = await import("../../../api/files");
    vi.mocked(sniffDse3Upload).mockResolvedValueOnce({} as never);
    vi.mocked(recoverDekForReimport).mockRejectedValueOnce(
      new EncryptedReimportError("no source file decrypts the blob"),
    );

    const { results } = await orchestrateEncryptedUpload({
      files: [makeFile("5f0c9a52-2f7b-4f43-9a8e-0d1c2b3a4f51.docx", 48)],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      ...KEYS,
    });

    expect(startUploadSession).not.toHaveBeenCalled();
    expect(results[0].ok).toBe(false);
    expect(getEncryptedUploadErrorMessage(t, results[0].error)).toBe(
      "Common:EncryptionReimportFailed",
    );
    expect(getEncryptedUploadErrorMessage(t, new Error("network"))).toBe(
      "Common:EncryptionPrepareFailed",
    );
  });

  it("Upload with a clashing name: asked before any byte is sent; the kept file takes the first free suffix", async () => {
    const { startUploadSession } = await import("../../../api/files");
    const { encryptFile } = await import("../../encryption/file-keys");
    vi.mocked(listDecryptedFileNames).mockResolvedValueOnce([
      "Report.docx",
      "Report (1).docx",
    ]);
    let sessionsAtPrompt = -1;
    const onNameClash = vi.fn(async () => {
      sessionsAtPrompt = vi.mocked(startUploadSession).mock.calls.length;
      return true;
    });

    const { results } = await orchestrateEncryptedUpload({
      files: [makeFile("Report.docx", 16), makeFile("notes.txt", 16)],
      uploadIds: ["row-1", "row-2"],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      ...KEYS,
      onNameClash,
    });

    expect(onNameClash).toHaveBeenCalledWith([
      {
        uploadId: "row-1",
        file: expect.any(File),
        name: "Report.docx",
        renamed: "Report (2).docx",
      },
    ]);
    expect(sessionsAtPrompt).toBe(0);
    expect(
      vi.mocked(encryptFile).mock.calls.map(([, opts]) => opts?.fileName),
    ).toEqual(["Report (2).docx", "notes.txt"]);
    expect(results.map((r) => r.originalName)).toEqual([
      "Report (2).docx",
      "notes.txt",
    ]);
  });

  it("Folder listing fails in the SDK", async () => {
    const { startUploadSession } = await import("../../../api/files");
    // Folder 1 is listed first and fails; folder 2 holds no clash.
    vi.mocked(listDecryptedFileNames)
      .mockRejectedValueOnce(new Error("403"))
      .mockResolvedValueOnce([]);
    const onFileError = vi.fn();

    const { results, refused } = await retryEncryptedUploads({
      items: [
        { file: makeFile("Report.docx", 16), uploadId: "row-1", folderId: 1, roomId: 10 },
        { file: makeFile("notes.txt", 16), uploadId: "row-2", folderId: 2, roomId: 10 },
      ],
      identity: makeIdentity() as never,
      ...KEYS,
      onNameClash: async () => true,
      onFileError,
    });

    expect(refused).toBeUndefined();
    expect(results[0].ok).toBe(false);
    expect(results[0].error).toBeInstanceOf(EncryptedNameCheckError);
    expect(getEncryptedUploadErrorMessage(t, results[0].error)).toBe(
      "Common:EncryptedNameCheckFailed",
    );
    expect(onFileError).toHaveBeenCalledWith(
      expect.any(File),
      results[0].error,
      "row-1",
    );
    expect(vi.mocked(startUploadSession).mock.calls.map(([folderId]) => folderId)).toEqual([2]);
    expect(results[1].ok).toBe(true);
  });

  it("Re-imported container in the folder of its source", async () => {
    const { encryptFile, wipeDek } = await import("../../encryption/file-keys");
    const CONTAINER = "5f0c9a52-2f7b-4f43-9a8e-0d1c2b3a4f51.docx";
    const forComparison = new Uint8Array(AES_KEY_SIZE_BYTES).fill(3);
    const forUpload = new Uint8Array(AES_KEY_SIZE_BYTES).fill(7);
    vi.mocked(listDecryptedFileNames).mockResolvedValueOnce(["Report.docx"]);
    vi.mocked(sniffDse3Upload)
      .mockResolvedValueOnce({} as never)
      .mockResolvedValueOnce({} as never);
    vi.mocked(recoverDekForReimport)
      .mockResolvedValueOnce({ dek: forComparison, realName: "Report.docx", sourceFileId: 77 })
      .mockResolvedValueOnce({ dek: forUpload, realName: "Report.docx", sourceFileId: 77 });
    const onNameClash = vi.fn(async () => true);

    const { results } = await orchestrateEncryptedUpload({
      files: [makeFile(CONTAINER, 48)],
      uploadIds: ["row-1"],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      ...KEYS,
      onNameClash,
    });

    expect(onNameClash).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Report.docx", renamed: "Report (1).docx" }),
    ]);
    expect(wipeDek).toHaveBeenCalledWith(forComparison);
    // The recovery of the upload still reads the source uuid from the file name.
    expect(vi.mocked(recoverDekForReimport).mock.calls[1][0].file.name).toBe(
      CONTAINER,
    );
    expect(vi.mocked(encryptFile).mock.calls[0][1]?.fileName).toBe(
      "Report (1).docx",
    );
    expect(results).toMatchObject([{ ok: true, originalName: "Report (1).docx" }]);
  });

  it("Name of a re-imported container cannot be recovered", async () => {
    const { startUploadSession } = await import("../../../api/files");
    vi.mocked(sniffDse3Upload).mockResolvedValueOnce({} as never);
    vi.mocked(recoverDekForReimport).mockRejectedValueOnce(new Error("403"));
    const onFileError = vi.fn();
    const onNameClash = vi.fn(async () => true);

    const { results } = await orchestrateEncryptedUpload({
      files: [
        makeFile("5f0c9a52-2f7b-4f43-9a8e-0d1c2b3a4f51.docx", 48),
        makeFile("notes.txt", 16),
      ],
      uploadIds: ["row-1", "row-2"],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      ...KEYS,
      onNameClash,
      onFileError,
    });

    expect(onNameClash).not.toHaveBeenCalled();
    expect(startUploadSession).toHaveBeenCalledTimes(1);
    expect(results[0].ok).toBe(false);
    expect(getEncryptedUploadErrorMessage(t, results[0].error)).toBe(
      "Common:EncryptionReimportFailed",
    );
    expect(onFileError).toHaveBeenCalledWith(
      expect.any(File),
      results[0].error,
      "row-1",
    );
    expect(results[1].ok).toBe(true);
  });

  it("Upload with a clashing name, cancelled: nothing is sent", async () => {
    const { startUploadSession } = await import("../../../api/files");
    vi.mocked(listDecryptedFileNames).mockResolvedValueOnce(["Report.docx"]);

    const { results, aborted } = await orchestrateEncryptedUpload({
      files: [makeFile("Report.docx", 16), makeFile("notes.txt", 16)],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      ...KEYS,
      onNameClash: async () => false,
    });

    expect(startUploadSession).not.toHaveBeenCalled();
    expect(aborted).toBe(true);
    expect(results.every((r) => r.aborted)).toBe(true);
  });
});

describe("uploadEncryptedFile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uploads one file under the caller's id, with no gate of its own", async () => {
    const { startUploadSession } = await import("../../../api/files");
    const reportProgress = vi.fn();

    const result = await uploadEncryptedFile(
      makeFile("one.docx", 16),
      {
        folderId: 1,
        roomId: 10,
        identity: makeIdentity() as never,
        userId: "user-1",
        publicKey: OWN_KEY,
        publicKeyId: "key-1",
        uploadStore: { files: [], reportProgress },
      },
      "row-9",
    );

    expect(result).toMatchObject({ ok: true, uploadId: "row-9" });
    expect(vi.mocked(startUploadSession).mock.calls[0][4]).toBe(true);
    expect(reportProgress).toHaveBeenCalledWith("row-9", expect.any(Number));
  });
});

describe("uploadEncryptedFile for a caller with its own queue", () => {
  const ARGS = {
    folderId: 1,
    roomId: 10,
    identity: makeIdentity() as never,
    userId: "user-1",
    publicKey: OWN_KEY,
    publicKeyId: "key-1",
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends the parts as numbered chunks in parallel and answers the stored file and its path", async () => {
    const api = await import("../../../api/files");
    const stored = { id: 42, title: "5f0c9a52.docx", folderId: 1 };
    vi.mocked(api.startUploadSession).mockResolvedValueOnce({
      id: "session-1",
      path: [2, 10, 1],
    } as never);
    vi.mocked(api.finalizeUploadSession).mockResolvedValueOnce({
      id: 42,
      uploaded: true,
      file: stored,
    } as never);
    const reportProgress = vi.fn();

    const result = await uploadEncryptedFile(
      makeFile("doc.docx", 16),
      {
        ...ARGS,
        chunkSize: 24,
        uploadThreads: 2,
        uploadStore: { files: [], reportProgress },
      },
      "row-1",
    );

    expect(result).toMatchObject({
      ok: true,
      fileId: 42,
      file: stored,
      path: [2, 10, 1],
    });
    const parts = vi.mocked(api.uploadChunkParallel).mock.calls;
    expect(parts.map((call) => call[2]).sort()).toEqual([1, 2, 3]);
    expect(api.uploadChunkSequential).not.toHaveBeenCalled();
    expect(api.finalizeUploadSession).toHaveBeenCalledTimes(1);
    expect(reportProgress).toHaveBeenLastCalledWith("row-1", 100);
  });

  it("reports the encryption progress and names the stage a failure stopped at", async () => {
    const api = await import("../../../api/files");
    const { wipeDek } = await import("../../encryption/file-keys");
    vi.mocked(api.startUploadSession).mockRejectedValueOnce(
      new Error("session down"),
    );
    const reportEncryptionProgress = vi.fn();

    const result = await uploadEncryptedFile(
      makeFile("doc.docx", 16),
      { ...ARGS, uploadStore: { files: [], reportEncryptionProgress } },
      "row-1",
    );

    expect(reportEncryptionProgress).toHaveBeenCalledWith("row-1", 1);
    expect(result).toMatchObject({ ok: false, failedAt: "upload" });
    expect(result.fileId).toBeUndefined();
    expect(wipeDek).toHaveBeenCalledTimes(1);
  });

  it("Cancelled encrypted upload", async () => {
    const api = await import("../../../api/files");
    const controller = new AbortController();
    vi.mocked(api.uploadChunkSequential).mockImplementationOnce(async () => {
      controller.abort();
      return {} as never;
    });

    const result = await uploadEncryptedFile(
      makeFile("doc.docx", 16),
      { ...ARGS, chunkSize: 24, signal: controller.signal },
      "row-1",
    );

    expect(result).toMatchObject({ ok: false, aborted: true });
    expect(api.uploadChunkSequential).toHaveBeenCalledTimes(1);
    expect(api.abortUploadSession).toHaveBeenCalledWith(1, "session-1");
  });

  it("cancelled before the session opened: there is nothing to abort", async () => {
    const api = await import("../../../api/files");
    const { encryptFile } = await import("../../encryption/file-keys");
    const controller = new AbortController();
    vi.mocked(encryptFile).mockImplementationOnce(async () => {
      controller.abort();
      return {
        encryptedBlob: new Blob([new Uint8Array(64)]),
        dek: new Uint8Array(AES_KEY_SIZE_BYTES),
      };
    });

    const result = await uploadEncryptedFile(
      makeFile("doc.docx", 16),
      { ...ARGS, signal: controller.signal },
      "row-1",
    );

    expect(result).toMatchObject({ ok: false, aborted: true });
    expect(api.startUploadSession).not.toHaveBeenCalled();
    expect(api.abortUploadSession).not.toHaveBeenCalled();
  });

  it("a chunk that fails without a cancel leaves the session to expire", async () => {
    const api = await import("../../../api/files");
    vi.mocked(api.uploadChunkSequential).mockRejectedValueOnce(
      new Error("network down"),
    );

    const result = await uploadEncryptedFile(
      makeFile("doc.docx", 16),
      ARGS,
      "row-1",
    );

    expect(result).toMatchObject({ ok: false, failedAt: "upload" });
    expect(api.abortUploadSession).not.toHaveBeenCalled();
  });

  it("runs the room fan-out through the caller's queue", async () => {
    let queued = 0;
    const serializeFanOut = <T>(fanOut: () => Promise<T>) => {
      queued += 1;
      return fanOut();
    };

    const result = await uploadEncryptedFile(
      makeFile("doc.docx", 16),
      { ...ARGS, serializeFanOut },
      "row-1",
    );

    expect(result.ok).toBe(true);
    expect(queued).toBe(1);
  });

  describe("A stored upload without the uploader's entry is not kept", () => {
    const t = ((key: string) => key) as never;
    const refuseWrites = async (times: number) => {
      const api = await import("../../../api/files");
      const write = vi.mocked(api.setFileEncryptionKeys);
      for (let i = 0; i < times; i += 1) {
        write.mockRejectedValueOnce(new Error("403"));
      }
      return api;
    };
    const upload = () =>
      uploadEncryptedFile(makeFile("doc.docx", 16), ARGS, "row-1");

    it("Entry written on a later try", async () => {
      const api = await refuseWrites(1);

      const result = await upload();

      expect(result).toMatchObject({ ok: true, fileId: 42 });
      expect(api.deleteFile).not.toHaveBeenCalled();
    });

    it("Entry cannot be written", async () => {
      const api = await refuseWrites(3);

      const result = await upload();

      expect(api.setFileEncryptionKeys).toHaveBeenCalledTimes(3);
      expect(api.deleteFile).toHaveBeenCalledWith(42, false, true);
      expect(result).toMatchObject({ ok: false, failedAt: "wrap" });
      expect(result.fileId).toBeUndefined();
      expect(result.error).toBeInstanceOf(EncryptedUploadNotKeptError);
      expect(getEncryptedUploadErrorMessage(t, result.error)).toBe(
        "Common:EncryptionUploadNotKept",
      );
    });

    it("Key cannot be wrapped", async () => {
      const api = await import("../../../api/files");
      const access = await import("../../encryption/room-file-access");
      const { InvalidFormatError } = await import("../../encryption/errors");
      vi.mocked(access.wrapDekForRecipients).mockRejectedValueOnce(
        new InvalidFormatError("erased private key"),
      );

      const result = await upload();

      expect(api.setFileEncryptionKeys).not.toHaveBeenCalled();
      expect(api.deleteFile).toHaveBeenCalledWith(42, false, true);
      expect(result).toMatchObject({ ok: false, failedAt: "wrap" });
      expect(result.fileId).toBeUndefined();
      expect(result.error).toBeInstanceOf(EncryptedUploadNotKeptError);
    });

    it("Entry written although the write reported a failure", async () => {
      const api = await refuseWrites(3);
      vi.mocked(api.getFileEncryptionAccess).mockResolvedValueOnce({
        fileKeys: [
          { userId: "user-1", publicKeyId: "key-1", privateKeyEnc: "enc-data" },
        ],
      } as never);

      const result = await upload();

      expect(api.deleteFile).not.toHaveBeenCalled();
      expect(result).toMatchObject({ ok: true, fileId: 42 });
    });

    it("Unlocked pair not in the list", async () => {
      const api = await import("../../../api/files");
      const access = await import("../../encryption/room-file-access");

      const result = await uploadEncryptedFile(
        makeFile("doc.docx", 16),
        { ...ARGS, publicKey: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) },
        "row-1",
      );

      expect(access.wrapDekForRecipients).not.toHaveBeenCalled();
      expect(api.setFileEncryptionKeys).not.toHaveBeenCalled();
      expect(api.deleteFile).toHaveBeenCalledWith(42, false, true);
      expect(result).toMatchObject({ ok: false, failedAt: "wrap" });
      expect(result.error).toBeInstanceOf(EncryptedUploadNotKeptError);
    });

    it("List names another pair first", async () => {
      const access = await import("../../encryption/room-file-access");

      const result = await uploadEncryptedFile(
        makeFile("doc.docx", 16),
        { ...ARGS, publicKeyId: "key-unlocked" },
        "row-1",
      );

      expect(result).toMatchObject({ ok: true, fileId: 42 });
      expect(vi.mocked(access.wrapDekForRecipients).mock.calls[0][0].recipients).toEqual([
        { userId: "user-1", publicKey: OWN_KEY, publicKeyId: "key-unlocked" },
      ]);
    });

    it("Deletion fails", async () => {
      const api = await refuseWrites(3);
      vi.mocked(api.deleteFile).mockResolvedValueOnce([
        { id: "op-1", finished: true, error: "Access denied", progress: 100 },
      ] as never);

      const result = await upload();

      expect(result).toMatchObject({ ok: false, fileId: 42, failedAt: "wrap" });
      expect(result.error).toBeInstanceOf(EncryptedWrapError);
      expect(getEncryptedUploadErrorMessage(t, result.error)).toBe(
        "Common:EncryptionUploadWrapFailed",
      );
    });

    it("Deletion still running when it is answered", async () => {
      const api = await refuseWrites(3);
      vi.mocked(api.deleteFile).mockResolvedValueOnce([
        { id: "op-1", finished: false, error: "", progress: 0 },
      ] as never);
      vi.mocked(api.getProgress).mockResolvedValueOnce([
        { id: "op-1", finished: true, error: "", progress: 100 },
      ] as never);

      const result = await upload();

      expect(api.getProgress).toHaveBeenCalledWith("op-1");
      expect(result.fileId).toBeUndefined();
      expect(result.error).toBeInstanceOf(EncryptedUploadNotKeptError);
    });
  });
});

describe("Cancelling an encrypted upload", () => {
  const ARGS = {
    folderId: 1,
    roomId: 10,
    identity: makeIdentity() as never,
    userId: "user-1",
    publicKey: OWN_KEY,
    publicKeyId: "key-1",
  };
  const BOB = {
    id: "b-1",
    userId: "bob",
    publicKey: pk("b"),
    privateKeyEnc: "",
    date: "2026-01-01T00:00:00",
  };
  /** What axios rejects a request with when its signal aborts. */
  const transportCancel = () =>
    Object.assign(new Error("canceled"), {
      name: "CanceledError",
      code: "ERR_CANCELED",
    });

  beforeEach(() => {
    vi.clearAllMocks();
    resetTofuStores();
    pendingAccessStore.clear(10, "bob");
  });

  it("Cancelled while chunks are sent, in parallel: aborted, not failed", async () => {
    const api = await import("../../../api/files");
    const controller = new AbortController();
    vi.mocked(api.uploadChunkParallel).mockImplementation(async () => {
      controller.abort();
      throw transportCancel();
    });

    const result = await uploadEncryptedFile(
      makeFile("doc.docx", 16),
      { ...ARGS, chunkSize: 1024, uploadThreads: 2, signal: controller.signal },
      "row-1",
    );

    expect(result).toMatchObject({ ok: false, aborted: true });
    expect(result.failedAt).toBeUndefined();
    expect(api.abortUploadSession).toHaveBeenCalledWith(1, "session-1");
    expect(api.finalizeUploadSession).not.toHaveBeenCalled();
    vi.mocked(api.uploadChunkParallel).mockReset();
  });

  it("Cancelled after the file is stored: the last sequential chunk was sent", async () => {
    const api = await import("../../../api/files");
    const controller = new AbortController();
    let sent = 0;
    vi.mocked(api.uploadChunkSequential).mockImplementation(async () => {
      sent += 1;
      if (sent === 3) controller.abort();
      return { data: { id: 42 } } as never;
    });

    const result = await uploadEncryptedFile(
      makeFile("doc.docx", 16),
      { ...ARGS, chunkSize: 24, signal: controller.signal },
      "row-1",
    );

    expect(result).toMatchObject({ ok: true, fileId: 42 });
    expect(api.abortUploadSession).not.toHaveBeenCalled();
    expect(api.setFileEncryptionKeys).toHaveBeenCalled();
    vi.mocked(api.uploadChunkSequential).mockReset();
    vi.mocked(api.uploadChunkSequential).mockResolvedValue({
      data: { id: 42 },
    } as never);
  });

  it("Cancelled after the file is stored: the uploader's and the members' entries are written", async () => {
    const api = await import("../../../api/files");
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([BOB] as never);
    const controller = new AbortController();
    vi.mocked(api.setFileEncryptionKeys).mockImplementationOnce(async () => {
      controller.abort();
      return undefined as never;
    });

    const result = await uploadEncryptedFile(
      makeFile("doc.docx", 16),
      { ...ARGS, signal: controller.signal },
      "row-1",
    );

    expect(result).toMatchObject({ ok: true, fileId: 42 });
    expect(result.aborted).toBeFalsy();
    expect(api.setFileEncryptionKeys).toHaveBeenCalledTimes(2);
    expect(pendingAccessStore.get(10, "bob")).toBeUndefined();
  });

  it("Sharing fails after a late cancel", async () => {
    const api = await import("../../../api/files");
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([BOB] as never);
    const controller = new AbortController();
    vi.mocked(api.setFileEncryptionKeys)
      .mockImplementationOnce(async () => {
        controller.abort();
        return undefined as never;
      })
      .mockRejectedValueOnce(new Error("403"));

    const result = await uploadEncryptedFile(
      makeFile("doc.docx", 16),
      { ...ARGS, signal: controller.signal },
      "row-1",
    );

    expect(result).toMatchObject({ ok: true, fileId: 42, shareFailed: true });
    expect(pendingAccessStore.get(10, "bob")?.missingFileIds).toEqual([42]);
  });

  it("Stored file never left without its entries", async () => {
    const api = await import("../../../api/files");
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    const { wrapDekForRecipients } = await import(
      "../../encryption/room-file-access"
    );
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([BOB] as never);
    const controller = new AbortController();
    let fanOutStarted = false;
    const serializeFanOut = async <T>(fanOut: () => Promise<T>) => {
      // The cancel lands while the fan-out to the members waits in the queue.
      controller.abort();
      fanOutStarted = true;
      return fanOut();
    };

    const result = await uploadEncryptedFile(
      makeFile("doc.docx", 16),
      { ...ARGS, signal: controller.signal, serializeFanOut },
      "row-1",
    );

    expect(fanOutStarted).toBe(true);
    expect(result).toMatchObject({ ok: true, fileId: 42 });
    const recipients = vi
      .mocked(wrapDekForRecipients)
      .mock.calls.flatMap(([args]) =>
        (args as { recipients: { userId: string }[] }).recipients.map(
          (recipient) => recipient.userId,
        ),
      );
    expect(recipients).toEqual(["user-1", "bob"]);
    expect(api.setFileEncryptionKeys).toHaveBeenCalledTimes(2);
  });

  it("Cancelled while the file is finalized in parallel: the file is kept and shared", async () => {
    const api = await import("../../../api/files");
    const controller = new AbortController();
    vi.mocked(api.finalizeUploadSession).mockImplementationOnce(
      async (_folderId, _sessionId, signal?: AbortSignal) => {
        controller.abort();
        if (signal?.aborted) throw transportCancel();
        return { id: 42, uploaded: true } as never;
      },
    );

    const result = await uploadEncryptedFile(
      makeFile("doc.docx", 16),
      { ...ARGS, chunkSize: 24, uploadThreads: 2, signal: controller.signal },
      "row-1",
    );

    expect(result).toMatchObject({ ok: true, fileId: 42 });
    expect(api.abortUploadSession).not.toHaveBeenCalled();
  });
});

describe("orchestrateEncryptedUpload - room fan-out", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetTofuStores();
    unregisterKeyMismatchHandler();
    pendingAccessStore.clear(10, "bob");
  });

  afterEach(() => {
    unregisterKeyMismatchHandler();
  });

  const upload = () =>
    orchestrateEncryptedUpload({
      files: [makeFile("doc.docx", 16)],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      userId: "user-1",
      publicKey: OWN_KEY,
      publicKeyId: "key-1",
    });

  it("Member key mismatch on upload: no wrap is written for a refused key and the file is still uploaded", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    const { wrapDekForRecipients } = await import(
      "../../encryption/room-file-access"
    );
    await getTofuStore("user-1").checkKey("bob", pk("b-pinned"));
    const handler = vi.fn(async () => "refuse" as const);
    registerKeyMismatchHandler(handler);
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([
      { id: "a-1", userId: "alice", publicKey: pk("a"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
      { id: "b-2", userId: "bob", publicKey: pk("b-swapped"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
    ] as never);

    const { results } = await upload();

    expect(handler).toHaveBeenCalledTimes(1);
    expect(results[0].ok).toBe(true);
    expect(results[0].skippedMembers).toEqual([
      { userId: "bob", displayName: undefined, reason: "key-mismatch-refused" },
    ]);
    const fanOut = vi.mocked(wrapDekForRecipients).mock.calls[1][0];
    expect(fanOut.recipients.map((r) => r.userId)).toEqual(["alice"]);
  });

  it("File added under a linked folder", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    const { setFileEncryptionKeys } = await import("../../../api/files");
    const { wrapDekForRecipients } = await import(
      "../../encryption/room-file-access"
    );
    const COVERING = "44444444-4444-4444-8444-444444444444";
    const OTHER = "55555555-5555-4555-8555-555555555555";
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([
      { id: "a-1", userId: "alice", publicKey: pk("a"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
      { id: COVERING, userId: COVERING, publicKey: pk("l-1"), isLink: true },
      { id: OTHER, userId: OTHER, publicKey: pk("l-2"), isLink: true },
    ] as never);
    vi.mocked(setFileEncryptionKeys)
      .mockResolvedValueOnce(undefined as never)
      .mockResolvedValueOnce({ skippedUserIds: [OTHER] } as never);

    const { results } = await upload();

    const fanOut = vi.mocked(wrapDekForRecipients).mock.calls[1][0];
    expect(fanOut.recipients.map((r) => r.userId)).toEqual([
      "alice",
      COVERING,
      OTHER,
    ]);
    expect(results[0].ok).toBe(true);
    expect(results[0].shareFailed).toBeFalsy();
    expect(pendingAccessStore.get(10, OTHER)).toBeUndefined();
  });

  it("Upload with a refused recipient", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    const { setFileEncryptionKeys } = await import("../../../api/files");
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([
      { id: "a-1", userId: "alice", publicKey: pk("a"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
      { id: "b-1", userId: "bob", publicKey: pk("b"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
    ] as never);
    vi.mocked(setFileEncryptionKeys)
      .mockResolvedValueOnce(undefined as never)
      .mockResolvedValueOnce({
        skippedUserIds: [],
        alreadyWrittenUserIds: [],
        refusedUserIds: ["bob"],
      });

    const { results } = await upload();

    expect(results[0].ok).toBe(true);
    expect(results[0].shareFailed).toBeFalsy();
    expect(results[0].skippedMembers ?? []).toEqual([]);
    expect(pendingAccessStore.get(10, "bob")).toBeUndefined();
    expect(setFileEncryptionKeys).toHaveBeenCalledTimes(2);
  });

  it("Sharing with the members fails", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    const { setFileEncryptionKeys } = await import("../../../api/files");
    pendingAccessStore.clear(10, "alice");
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([
      { id: "a-1", userId: "alice", publicKey: pk("a"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
      { id: "b-1", userId: "bob", publicKey: pk("b"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
    ] as never);
    vi.mocked(setFileEncryptionKeys)
      .mockResolvedValueOnce(undefined as never)
      .mockRejectedValueOnce(new Error("403"));

    const { results } = await upload();

    expect(results[0]).toMatchObject({ ok: true, shareFailed: true });
    const fileId = Number(results[0].fileId);
    expect(pendingAccessStore.get(10, "alice")?.missingFileIds).toEqual([
      fileId,
    ]);
    expect(pendingAccessStore.get(10, "bob")?.missingFileIds).toEqual([
      fileId,
    ]);
  });

  it("Upload with a key that could not be checked", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    const { setFileEncryptionKeys } = await import("../../../api/files");
    const { TofuStore } = await import("../../encryption/tofu-store");
    pendingAccessStore.clear(10, "bob");
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([
      { id: "a-1", userId: "alice", publicKey: pk("a"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
      { id: "b-1", userId: "bob", publicKey: pk("b"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
    ] as never);
    const check = vi.spyOn(TofuStore.prototype, "checkKey");
    check.mockImplementation(async (userId) =>
      userId === "bob" ? { kind: "unavailable" } : { kind: "first-seen" },
    );

    const { results } = await upload();

    check.mockRestore();
    expect(results[0]).toMatchObject({ ok: true, shareFailed: true });
    expect(results[0].skippedMembers ?? []).toEqual([]);
    const fileId = Number(results[0].fileId);
    expect(pendingAccessStore.get(10, "bob")?.missingFileIds).toEqual([fileId]);
    const written = vi
      .mocked(setFileEncryptionKeys)
      .mock.calls.flatMap(([, keys]) =>
        (keys as { userId: string }[]).map((k) => k.userId),
      );
    expect(written).toContain("alice");
    expect(written).not.toContain("bob");
  });

  it("Upload with one unusable member key", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    const { setFileEncryptionKeys } = await import("../../../api/files");
    pendingAccessStore.clear(10, "alice");
    pendingAccessStore.clear(10, "bob");
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([
      { id: "a-1", userId: "alice", publicKey: pk("a"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
      { id: "b-1", userId: "bob", publicKey: "not a key", privateKeyEnc: "", date: "2026-01-01T00:00:00" },
    ] as never);

    const { results } = await upload();

    expect(results[0]).toMatchObject({ ok: true, shareFailed: true });
    expect(results[0].skippedMembers ?? []).toEqual([]);
    const fileId = Number(results[0].fileId);
    expect(pendingAccessStore.get(10, "bob")?.missingFileIds).toEqual([fileId]);
    expect(pendingAccessStore.get(10, "alice")).toBeUndefined();
    const written = vi
      .mocked(setFileEncryptionKeys)
      .mock.calls.flatMap(([, keys]) =>
        (keys as { userId: string }[]).map((k) => k.userId),
      );
    expect(written).toContain("alice");
    expect(written).not.toContain("bob");
  });

  it("Listed user cannot read the file: the member the server skipped is recorded as pending access", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    const { setFileEncryptionKeys } = await import("../../../api/files");
    pendingAccessStore.clear(10, "bob");
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([
      { id: "b-1", userId: "bob", publicKey: pk("b"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
    ] as never);
    vi.mocked(setFileEncryptionKeys)
      .mockResolvedValueOnce({ skippedUserIds: [], alreadyWrittenUserIds: [], refusedUserIds: [] })
      .mockResolvedValueOnce({ skippedUserIds: ["bob"], alreadyWrittenUserIds: [], refusedUserIds: [] });

    const { results } = await upload();

    expect(results[0].ok).toBe(true);
    expect(results[0].shareFailed).toBeUndefined();
    expect(pendingAccessStore.get(10, "bob")?.missingFileIds).toEqual([
      Number(results[0].fileId),
    ]);
    pendingAccessStore.clear(10, "bob");
  });

  it("a shared upload is not flagged", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([
      { id: "b-1", userId: "bob", publicKey: pk("b"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
    ] as never);

    const { results } = await upload();

    expect(results[0].ok).toBe(true);
    expect(results[0].shareFailed).toBeUndefined();
    expect(pendingAccessStore.get(10, "bob")).toBeUndefined();
  });

  it("Key trusted after a refusal: the file a refused key was left out of is recorded for the member", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    await getTofuStore("user-1").checkKey("bob", pk("b-pinned"));
    registerKeyMismatchHandler(vi.fn(async () => "refuse" as const));
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([
      { id: "b-2", userId: "bob", publicKey: pk("b-swapped"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
    ] as never);

    const { results } = await upload();

    expect(pendingAccessStore.get(10, "bob")?.missingFileIds).toEqual([
      Number(results[0].fileId),
    ]);
  });

  it("asks once per refused key change across the files of one call", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    await getTofuStore("user-1").checkKey("bob", pk("b-pinned"));
    const handler = vi.fn(async () => "refuse" as const);
    registerKeyMismatchHandler(handler);
    const swapped = [
      { id: "b-2", userId: "bob", publicKey: pk("b-swapped"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
    ] as never;
    vi.mocked(getRoomEncryptionKeys)
      .mockResolvedValueOnce(swapped)
      .mockResolvedValueOnce(swapped);

    const { results } = await orchestrateEncryptedUpload({
      files: [makeFile("one.docx", 16), makeFile("two.docx", 16)],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      userId: "user-1",
      publicKey: OWN_KEY,
      publicKeyId: "key-1",
    });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(results.map((r) => r.skippedMembers?.map((m) => m.userId))).toEqual([
      ["bob"],
      ["bob"],
    ]);
  });

  it("Member left out: the batch names the member once", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    await getTofuStore("user-1").checkKey("bob", pk("b-pinned"));
    registerKeyMismatchHandler(vi.fn(async () => "refuse" as const));
    const swapped = [
      { id: "b-2", userId: "bob", publicKey: pk("b-swapped"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
    ] as never;
    vi.mocked(getRoomEncryptionKeys)
      .mockResolvedValueOnce(swapped)
      .mockResolvedValueOnce(swapped);

    const { results, skippedMembers } = await orchestrateEncryptedUpload({
      files: [makeFile("one.docx", 16), makeFile("two.docx", 16)],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      userId: "user-1",
      publicKey: OWN_KEY,
      publicKeyId: "key-1",
    });

    expect(results.every((r) => r.ok)).toBe(true);
    expect(skippedMembers).toEqual([
      { userId: "bob", displayName: undefined, reason: "key-mismatch-refused" },
    ]);
  });

  it("Unpinned member at upload: the key is pinned and the wrap is produced", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    const { wrapDekForRecipients } = await import(
      "../../encryption/room-file-access"
    );
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([
      { id: "a-1", userId: "alice", publicKey: pk("a"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
    ] as never);

    const { results } = await upload();

    expect(results[0].skippedMembers).toBeUndefined();
    const fanOut = vi.mocked(wrapDekForRecipients).mock.calls[1][0];
    expect(fanOut.recipients.map((r) => r.userId)).toEqual(["alice"]);
    const pinned = await getTofuStore("user-1").getKeys("alice");
    expect(pinned.map((k) => k.publicKey)).toEqual([pk("a")]);
  });

  it("Member with two keys on the server: one recipient per member, for the selected key", async () => {
    const { getRoomEncryptionKeys } = await import("../../../api/privacy");
    const { wrapDekForRecipients } = await import(
      "../../encryption/room-file-access"
    );
    vi.mocked(getRoomEncryptionKeys).mockResolvedValueOnce([
      { id: "key-1", userId: "user-1", publicKey: OWN_KEY, privateKeyEnc: "", date: "2026-01-01T00:00:00" },
      { id: "a-old", userId: "alice", publicKey: pk("a-old"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
      { id: "a-new", userId: "alice", publicKey: pk("a-new"), privateKeyEnc: "", date: "2026-10-01T00:00:00" },
      { id: "b-1", userId: "bob", publicKey: pk("b"), privateKeyEnc: "", date: "2026-03-01T00:00:00" },
    ] as never);

    await orchestrateEncryptedUpload({
      files: [makeFile("doc.docx", 16)],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      userId: "user-1",
      publicKey: OWN_KEY,
      publicKeyId: "key-1",
    });

    const fanOut = vi.mocked(wrapDekForRecipients).mock.calls[1][0];
    expect(fanOut.recipients).toEqual([
      { userId: "alice", publicKey: pk("a-new"), publicKeyId: "a-new" },
      { userId: "bob", publicKey: pk("b"), publicKeyId: "b-1" },
    ]);
  });
});

// The requests of an upload into a private room before the recovery key
// existed, with their arguments: the session, the chunk, the finalisation,
// the uploader's own entry, the room keys, the file's entries, the members'.
const EXPECTED_UPLOAD_REQUESTS = [
  ["startUploadSession", [1, "<stored name>.docx", 64, "", true, null, true]],
  ["uploadChunkSequential", [1, "session-1", {}]],
  ["finalizeUploadSession", [1, "session-1"]],
  [
    "setFileEncryptionKeys",
    [42, [{ userId: "user-1", publicKeyId: "key-1", privateKeyEnc: "enc-data" }]],
  ],
  ["getRoomEncryptionKeys", [10]],
  ["getFileEncryptionAccess", [42]],
  [
    "setFileEncryptionKeys",
    [42, [{ userId: "user-2", publicKeyId: "key-2", privateKeyEnc: "enc-data" }]],
  ],
];

describe("The recovery key on upload", () => {
  const RECOVERY_KEY = {
    id: "44444444-4444-4444-8444-444444444444",
    publicKey: pk("recovery"),
    state: "active",
  };

  // The stored name of an uploaded file is random; nothing else is rewritten.
  const STORED_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.\w+)$/i;

  /** Fails when any recorded request carries the id or the public key of the recovery key. */
  const expectNoRecoveryKey = (calls: unknown) => {
    const text = JSON.stringify(calls).toLowerCase();
    expect(text).not.toContain(RECOVERY_KEY.id);
    expect(text).not.toContain(RECOVERY_KEY.publicKey.toLowerCase());
  };

  /** Every call of the mocked API during one upload, in order, as plain data. */
  const recordUpload = async (settings: object, uploader = "user-1") => {
    vi.clearAllMocks();
    const filesApi = await import("../../../api/files");
    const privacyApi = await import("../../../api/privacy");
    vi.mocked(filesApi.getSettingsFiles).mockResolvedValue(settings as never);
    vi.mocked(privacyApi.getRoomEncryptionKeys).mockResolvedValue([
      { id: "key-1", userId: uploader, publicKey: OWN_KEY },
      { id: "key-2", userId: "user-2", publicKey: pk("bob") },
    ] as never);

    await orchestrateEncryptedUpload({
      files: [makeFile("one.docx", 16)],
      uploadIds: ["row-1"],
      folderId: 1,
      roomId: 10,
      userId: uploader,
      publicKey: OWN_KEY,
      publicKeyId: "key-1",
      requireIdentity: async () => makeIdentity() as never,
      uploadStore: { files: [] },
    });

    const plain = (value: unknown) =>
      JSON.parse(
        JSON.stringify(value, (_key, item) =>
          item instanceof Blob
            ? `Blob(${item.size})`
            : typeof item === "function"
              ? "function"
              : typeof item === "string"
                ? item.replace(STORED_NAME, "<stored name>$1")
                : item,
        ) ?? "null",
      );
    return [...Object.entries(filesApi), ...Object.entries(privacyApi)]
      .flatMap(([name, fn]) =>
        vi.isMockFunction(fn)
          ? fn.mock.calls.map((args, i) => ({
              name,
              order: fn.mock.invocationCallOrder[i],
              args: plain(args),
            }))
          : [],
      )
      .sort((a, b) => a.order - b.order)
      .map(({ name, args }) => [name, args]);
  };

  afterEach(() => {
    trust.key = null;
    trust.decided = Promise.resolve();
  });

  describe("Upload, creation and copy write an entry for the trusted recovery key", () => {
    // A wrap of version 3 names its maker, a user id.
    const UPLOADER = "11111111-1111-4111-8111-111111111111";
    const isRecoveryWrite = ([name, args]: unknown[]) =>
      name === "setFileEncryptionKeys" &&
      JSON.stringify(args).includes(RECOVERY_KEY.id);
    /** The requests of the upload, the uploader's id written as in task 1.5. */
    const asWithoutKey = (calls: unknown[]) =>
      JSON.parse(JSON.stringify(calls).split(UPLOADER).join("user-1"));
    const trustKey = (publicKey = RECOVERY_KEY.publicKey) => {
      trust.key = { id: RECOVERY_KEY.id, publicKey };
    };
    const results = async () =>
      (await import("../../../api/files")).setFileEncryptionKeys;

    it("Upload with a trusted recovery key", async () => {
      trustKey();
      const calls = await recordUpload({ recoveryKey: RECOVERY_KEY }, UPLOADER);

      const writes = calls.filter(isRecoveryWrite);
      expect(writes).toHaveLength(1);
      // A request of its own, after the uploader's own entry.
      expect(calls.indexOf(writes[0])).toBeGreaterThan(3);
      const [, [fileId, entries]] = writes[0] as [
        string,
        [number, Array<{ userId: string; publicKeyId: string; privateKeyEnc: string }>],
      ];
      expect(fileId).toBe(42);
      expect(entries).toHaveLength(1);
      expect(entries[0].userId).toBe(RECOVERY_KEY.id);
      expect(entries[0].publicKeyId).toBe(RECOVERY_KEY.id);
      const wrap = new Uint8Array(base64ToArrayBuffer(entries[0].privateKeyEnc));
      expect(wrap[4]).toBe(3);
      expect(Array.from(wrap.slice(38, 54))).toEqual(
        Array.from(uuidToBytes(UPLOADER)),
      );
      expect(asWithoutKey(calls.filter((call) => call !== writes[0]))).toEqual(
        EXPECTED_UPLOAD_REQUESTS,
      );
    });

    it("Upload while the trust is being decided", async () => {
      let decide: () => void = () => undefined;
      trust.decided = new Promise((resolve) => (decide = resolve));
      const written: string[] = [];
      vi.mocked(await results()).mockImplementation(async (_id, keys) => {
        written.push(...keys.map((key) => key.userId));
        return { skippedUserIds: [], alreadyWrittenUserIds: [], refusedUserIds: [] };
      });

      const upload = recordUpload({ recoveryKey: RECOVERY_KEY }, UPLOADER);
      await vi.waitFor(() => expect(written).toContain("user-2"));
      expect(written).not.toContain(RECOVERY_KEY.id);
      trustKey();
      decide();
      await upload;

      expect(written.filter((id) => id === RECOVERY_KEY.id)).toHaveLength(1);
    });

    it("Upload with a trusted recovery key: the members do not wait for its entry", async () => {
      trustKey();
      let store: () => void = () => undefined;
      const written: string[][] = [];
      vi.mocked(await results()).mockImplementation(async (_id, keys) => {
        written.push(keys.map((key) => key.userId));
        if (keys.some((key) => key.userId === RECOVERY_KEY.id))
          await new Promise<void>((resolve) => (store = resolve));
        return { skippedUserIds: [], alreadyWrittenUserIds: [], refusedUserIds: [] };
      });

      let ended = false;
      const upload = recordUpload({ recoveryKey: RECOVERY_KEY }, UPLOADER).then(() => {
        ended = true;
      });
      await vi.waitFor(() => expect(written).toContainEqual(["user-2"]));
      await vi.waitFor(() => expect(written).toContainEqual([RECOVERY_KEY.id]));
      await new Promise((resolve) => setTimeout(resolve, 20));
      // The file key is erased when the upload ends, so it waits for the entry.
      expect(ended).toBe(false);

      store();
      await upload;
    });

    it.each([
      ["skipped", { skippedUserIds: [RECOVERY_KEY.id], alreadyWrittenUserIds: [], refusedUserIds: [] }],
      ["already stored", { skippedUserIds: [], alreadyWrittenUserIds: [RECOVERY_KEY.id], refusedUserIds: [] }],
    ])("Entry skipped or already stored: %s", async (_name, answer) => {
      trustKey();
      vi.mocked(await results()).mockImplementation(async (_id, keys) =>
        keys.some((key) => key.userId === RECOVERY_KEY.id)
          ? answer
          : { skippedUserIds: [], alreadyWrittenUserIds: [], refusedUserIds: [] },
      );
      const filesApi = await import("../../../api/files");
      vi.mocked(filesApi.getSettingsFiles).mockResolvedValue({} as never);

      const { results: rows, skippedMembers } = await orchestrateEncryptedUpload({
        files: [makeFile("one.docx", 16)],
        folderId: 1,
        roomId: 10,
        identity: makeIdentity() as never,
        userId: UPLOADER,
        publicKey: OWN_KEY,
        publicKeyId: "key-1",
      });

      expect(rows[0].ok).toBe(true);
      expect(rows[0].shareFailed).toBeUndefined();
      expect(skippedMembers).toEqual([]);
      vi.mocked(await results()).mockReset();
      vi.mocked(await results()).mockResolvedValue(undefined as never);
    });

    const failEntry = async (failures: number, error: Error, onFailure?: () => void) => {
      let left = failures;
      vi.mocked(await results()).mockImplementation(async (_id, keys) => {
        if (left > 0 && keys.some((key) => key.userId === RECOVERY_KEY.id)) {
          left -= 1;
          onFailure?.();
          throw error;
        }
        return { skippedUserIds: [], alreadyWrittenUserIds: [], refusedUserIds: [] };
      });
    };
    const answered = (status: number) =>
      Object.assign(new Error(String(status)), { response: { status } });

    afterEach(async () => {
      vi.mocked(await results()).mockReset();
      vi.mocked(await results()).mockResolvedValue(undefined as never);
    });

    it.each([
      ["refused: sent once", answered(400), 9, 1],
      ["busy, then stored: sent again", answered(503), 1, 2],
      ["no answer, then stored: sent again", new Error("network"), 1, 2],
      ["fails twice: not sent a third time", answered(500), 9, 2],
    ])("Entry %s", async (_name, error, failures, sent) => {
      trustKey();
      await failEntry(failures, error);

      const calls = await recordUpload({ recoveryKey: RECOVERY_KEY }, UPLOADER);

      expect(calls.filter(isRecoveryWrite)).toHaveLength(sent);
      expect(
        asWithoutKey(calls.filter((call) => !isRecoveryWrite(call))),
      ).toEqual(EXPECTED_UPLOAD_REQUESTS);
      expect(calls.some(([name]) => name === "deleteFile")).toBe(false);
    });

    it("Key no longer trusted before the entry is sent again", async () => {
      trustKey();
      await failEntry(1, answered(503), () => {
        trust.key = null;
      });

      const calls = await recordUpload({ recoveryKey: RECOVERY_KEY }, UPLOADER);

      expect(calls.filter(isRecoveryWrite)).toHaveLength(1);
    });

    it("Key not trusted", async () => {
      // The settings carry a key the browser does not trust: not pinned, or
      // a change of it waits for the user.
      trust.key = null;
      const withKey = await recordUpload({ recoveryKey: RECOVERY_KEY });
      const withoutKey = await recordUpload({});

      expect(withKey).toEqual(withoutKey);
      expect(withKey).toEqual(EXPECTED_UPLOAD_REQUESTS);
      expectNoRecoveryKey(withKey);
    });

    it("Public key the wrap refuses", async () => {
      // A point of small order: the key exchange refuses it.
      trustKey(btoa("\0".repeat(32)));

      const calls = await recordUpload({ recoveryKey: RECOVERY_KEY }, UPLOADER);

      expect(calls.filter(isRecoveryWrite)).toEqual([]);
      expect(asWithoutKey(calls)).toEqual(EXPECTED_UPLOAD_REQUESTS);
    });
  });

  describe("A replaced recovery key stops being active at once", () => {
    const UPLOADER = "11111111-1111-4111-8111-111111111111";
    const uploadAnswered = async (skippedUserIds: string[]) => {
      trust.key = { id: RECOVERY_KEY.id, publicKey: RECOVERY_KEY.publicKey };
      const filesApi = await import("../../../api/files");
      vi.mocked(filesApi.getSettingsFiles).mockResolvedValue({} as never);
      vi.mocked(filesApi.setFileEncryptionKeys).mockImplementation(async (_id, keys) =>
        keys.some((key) => key.userId === RECOVERY_KEY.id)
          ? { skippedUserIds, alreadyWrittenUserIds: [], refusedUserIds: [] }
          : { skippedUserIds: [], alreadyWrittenUserIds: [], refusedUserIds: [] },
      );
      const reads = vi.fn();
      const stop = onRecoveryKeySettingsStale(reads);
      try {
        const { results: rows } = await orchestrateEncryptedUpload({
          files: [makeFile("one.docx", 16)],
          folderId: 1,
          roomId: 10,
          identity: makeIdentity() as never,
          userId: UPLOADER,
          publicKey: OWN_KEY,
          publicKeyId: "key-1",
        });
        return { rows, reads };
      } finally {
        stop();
        vi.mocked(filesApi.setFileEncryptionKeys).mockReset();
        vi.mocked(filesApi.setFileEncryptionKeys).mockResolvedValue(undefined as never);
      }
    };

    it("Key id among the skipped", async () => {
      const { rows, reads } = await uploadAnswered([RECOVERY_KEY.id]);

      expect(rows[0].ok).toBe(true);
      expect(reads).toHaveBeenCalledTimes(1);
    });

    it("Id in another case", async () => {
      const { reads } = await uploadAnswered([RECOVERY_KEY.id.toUpperCase()]);

      expect(reads).toHaveBeenCalledTimes(1);
    });

    it("reads nothing again when the key is not among the skipped", async () => {
      const { reads } = await uploadAnswered(["55555555-5555-4555-8555-555555555555"]);

      expect(reads).not.toHaveBeenCalled();
    });
  });

  describe("Nothing changes on a portal without a recovery key", () => {
    it("Upload without a recovery key", async () => {
      const calls = await recordUpload({});

      expect(calls).toEqual(EXPECTED_UPLOAD_REQUESTS);
      expectNoRecoveryKey(calls);
    });
  });
});

describe("Invitation, link creation and member re-wrap write no entry for the recovery key", () => {
  const RECOVERY_KEY_ID = "44444444-4444-4444-8444-444444444444";

  afterEach(async () => {
    trust.key = null;
    const { setFileEncryptionKeys } = await import("../../../api/files");
    vi.mocked(setFileEncryptionKeys).mockReset();
    vi.mocked(setFileEncryptionKeys).mockResolvedValue(undefined as never);
  });

  it("Id of the recovery key in an answer", async () => {
    vi.clearAllMocks();
    resetTofuStores();
    trust.key = { id: RECOVERY_KEY_ID, publicKey: pk("recovery") };
    const filesApi = await import("../../../api/files");
    const privacyApi = await import("../../../api/privacy");
    vi.mocked(privacyApi.getRoomEncryptionKeys).mockResolvedValueOnce([
      { id: "b-1", userId: "bob", publicKey: pk("b"), privateKeyEnc: "", date: "2026-01-01T00:00:00" },
    ] as never);
    // The write for the members names the recovery key among the skipped.
    vi.mocked(filesApi.setFileEncryptionKeys).mockResolvedValue({
      skippedUserIds: [RECOVERY_KEY_ID],
      alreadyWrittenUserIds: [],
    } as never);

    const { results, skippedMembers } = await orchestrateEncryptedUpload({
      files: [makeFile("doc.docx", 16)],
      folderId: 1,
      roomId: 10,
      identity: makeIdentity() as never,
      userId: "user-1",
      publicKey: OWN_KEY,
      publicKeyId: "key-1",
    });

    expect(results[0].ok).toBe(true);
    expect(results[0].shareFailed).toBeUndefined();
    expect(skippedMembers).toEqual([]);
    expect(pendingAccessStore.get(10, RECOVERY_KEY_ID)).toBeUndefined();
  });
});
