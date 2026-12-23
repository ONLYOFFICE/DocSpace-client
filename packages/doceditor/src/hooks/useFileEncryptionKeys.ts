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

"use client";

import React from "react";
import type { EditorConfigBase } from "@onlyoffice/doceditor-types";

import { getFileEncryptionAccess } from "@docspace/shared/api/files";
import { getFilePublicKeys } from "@docspace/shared/api/privacy";
import { validatePublicRoomKey } from "@docspace/shared/api/rooms";
import { useEncryptionOptional } from "@docspace/shared/context/encryption";
import { unwrapDekForCurrentUser } from "@docspace/shared/services/encryption/room-file-access";
import { KeyReplacedError } from "@docspace/shared/services/encryption/errors";
import { OrganizationKeyNotTrustedError } from "@docspace/shared/services/encryption/recovery-key-sender";
import { wipeDek } from "@docspace/shared/services/encryption/file-keys";
import { EDITOR_CONTRACT_VERSION } from "@docspace/shared/services/encryption/types";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";
import {
  getCachedEncryptedFilename,
  rememberEncryptedFilename,
} from "@docspace/shared/services/encryption/filename-cache";
import {
  decryptFileNameRaw,
  parseDSE3Header,
} from "@docspace/shared/services/encryption/streaming-encryption";
import { loadFileSenderKeysSafe } from "@docspace/shared/services/private-room/room-member-keys";
import {
  openVisitorLink,
  readLinkSecret,
  readVisitorFileDek,
} from "@docspace/shared/services/private-room/private-link-visitor";
import type { TUser } from "@docspace/shared/api/people/types";
import { selectUserKey } from "@docspace/shared/services/encryption/select-user-key";

import {
  useEncryptionKeysLoad,
  useEncryptionKeysReady,
  useLoadedEncryptionKeys,
} from "@/components/EncryptionProviderWrapper";
import type { IInitialConfig } from "@/types";

export type TEditorEncryptionKeys = NonNullable<
  EditorConfigBase["encryptionKeys"]
>;

/**
 * Where the key flow of an encrypted file stands. The last eight are its ends
 * without a key: the unlock dialog was dismissed, the file holds no wrap for
 * the user, its wrap names a key the user no longer holds, its wrap was issued
 * with a former organization key this device does not accept or with the present
 * one it did not confirm yet, the user holds no key, a request failed, or
 * anything else.
 * Spec: private-rooms/editor-integration, "Editor not mounted until keys are ready"
 */
export type TFileEncryptionStatus =
  | "off"
  | "loading"
  | "unlocking"
  | "ready"
  | "unlock-cancelled"
  | "no-access"
  | "key-replaced"
  | "issued-closed"
  | "issued-unconfirmed"
  | "no-key"
  | "load-failed"
  | "error"
  /** A visitor of a link that has a password: the page waits for it. */
  | "link-password"
  /** A non-member at an address with the key of a link but not its secret. */
  | "link-incomplete";

type TFileEncryptionState = {
  status: TFileEncryptionStatus;
  encryptionKeys?: TEditorEncryptionKeys;
  /** The password of the link sent last did not open it. */
  linkPasswordWrong?: boolean;
};

export type TUseFileEncryptionKeys = TFileEncryptionState & {
  /** Runs the flow again; a failed read of the user's key list is repeated first. */
  retry: () => void;
  /** Opens a link that has a password with what its visitor typed. */
  submitLinkPassword: (password: string) => void;
};

type TFileEncryptionAccess = Awaited<
  ReturnType<typeof getFileEncryptionAccess>
>;

const HEADER_FETCH_BYTES = 4096;

/** True for a request the server did not answer: the time limit or the network. */
const gotNoAnswer = (error: unknown) => {
  const failure = error as { isAxiosError?: boolean; response?: unknown } | null;
  return !!failure?.isAxiosError && !failure.response;
};

const readAccessEntries = async (
  fileId: number,
): Promise<TFileEncryptionAccess> => {
  try {
    return await getFileEncryptionAccess(fileId);
  } catch (error) {
    if (!gotNoAnswer(error)) throw error;
    return getFileEncryptionAccess(fileId);
  }
};

// The real filename of an encrypted file exists only inside its DSE3 header;
// the server-side title is an opaque placeholder. Decrypt the name while the
// DEK is at hand and publish it to the per-tab filename cache so every title
// surface (tab title, editor caption, dialogs) can resolve it.
const recoverFilenameWithDek = async (
  fileId: number,
  viewUrl: string | undefined,
  dek: Uint8Array,
): Promise<void> => {
  if (!viewUrl || getCachedEncryptedFilename(fileId)) return;

  try {
    const response = await fetch(viewUrl, {
      headers: { Range: `bytes=0-${HEADER_FETCH_BYTES - 1}` },
    });
    if (!response.ok) return;

    const header = parseDSE3Header(
      new Uint8Array(await response.arrayBuffer()),
    );
    if (!header.encryptedName) return;

    const name = await decryptFileNameRaw(
      header.encryptedName,
      dek,
      header.fileNonce,
    );
    if (name) rememberEncryptedFilename(fileId, name);
  } catch (error) {
    // A missing display name must not block opening the editor.
    console.error("[ENCRYPTION] filename recovery failed:", error);
  }
};

/** The server answers a caller who reads the file only through the link with the entry of the link. */
const readsThroughLinkOnly = async (fileId: number, hasUser: boolean) => {
  try {
    return !!(await getFilePublicKeys(fileId))?.some((key) => key.isLink);
  } catch {
    return !hasUser;
  }
};

const useFileEncryptionKeys = (
  config: IInitialConfig | undefined,
  user: TUser | undefined,
): TUseFileEncryptionKeys => {
  const isEncrypted = !!config?.file?.encrypted;

  const [state, setState] = React.useState<TFileEncryptionState>({
    status: isEncrypted ? "loading" : "off",
  });
  const [attempt, setAttempt] = React.useState(0);
  // What the visitor of a link typed; kept for this page only.
  const linkPassword = React.useRef("");
  // Spec: private-rooms/editor-integration, "Editor fetches the file's access entries"
  const accessRequest = React.useRef<{
    key: string;
    entries: Promise<TFileEncryptionAccess>;
  } | null>(null);

  const fileId = config?.file?.id;
  const fileViewUrl = config?.file?.viewUrl;
  const userId = user?.id;

  // folderId is deliberately not a fallback here: for a file in a subfolder it
  // is not the room id, and asking the room roster for it answers 400 (bug 82882)
  const roomId =
    config?.document?.referenceData?.roomId ||
    (config?.file?.originRoomId != null
      ? String(config.file.originRoomId)
      : "");

  const encryption = useEncryptionOptional();
  const requireIdentity = encryption?.requireIdentity;
  const hasEncryptionContext = !!encryption;
  const hasConfiguredKey = !!encryption?.hasConfiguredKey;
  const keysReady = useEncryptionKeysReady();
  const loadedKeys = useLoadedEncryptionKeys();
  const { failed: keysLoadFailed, reload: reloadKeys } =
    useEncryptionKeysLoad();

  React.useEffect(() => {
    if (!isEncrypted) {
      setState({ status: "off" });
      return undefined;
    }

    let cancelled = false;
    let dek: Uint8Array | null = null;

    // A visitor of an external link: the address carries the key of the
    // link and, after #, its secret. The file key is opened with the key of
    // the link, and no key of a user is asked for.
    // Spec: private-rooms/file-operations, "What a visitor of an external link can do"
    const acquireAsVisitor = async (share: string, secret: string) => {
      try {
        const numericFileId =
          typeof fileId === "number" ? fileId : Number(fileId);
        setState({ status: "loading" });

        // The sealed key of a link comes with a proof alone, so the page of
        // the editor opens the link again. A link with a password is asked
        // for it first: a proof without it would count as a wrong password.
        const linkStatus = await validatePublicRoomKey(share);
        const needsPassword = !!linkStatus?.passwordRequired;
        const password = linkPassword.current;
        if (needsPassword && !password) {
          if (!cancelled) setState({ status: "link-password" });
          return;
        }

        const opened = await openVisitorLink(
          share,
          secret,
          needsPassword ? password : undefined,
        );
        if (opened.state === "wrong-proof" && needsPassword) {
          linkPassword.current = "";
          if (!cancelled) {
            setState({ status: "link-password", linkPasswordWrong: true });
          }
          return;
        }
        if (opened.state !== "open") {
          if (!cancelled) setState({ status: "no-access" });
          return;
        }
        const key = await readVisitorFileDek(opened.link, numericFileId);
        if (key === "not-ready") {
          if (!cancelled) setState({ status: "no-access" });
          return;
        }
        dek = key;
        await recoverFilenameWithDek(numericFileId, fileViewUrl, dek);
        if (cancelled) return;
        setState({
          status: "ready",
          encryptionKeys: {
            dek: arrayBufferToBase64(dek),
            contractVersion: EDITOR_CONTRACT_VERSION,
          },
        });
      } catch (error) {
        // The request of the error carries the proof of the link: only its status or message is logged.
        const { response, message } = error as {
          response?: { status?: number };
          message?: string;
        };
        console.error(
          "[ENCRYPTION] editor key of a link failed:",
          response?.status ?? message,
        );
        if (!cancelled) setState({ status: "error" });
      } finally {
        if (dek) {
          wipeDek(dek);
          dek = null;
        }
      }
    };

    const acquire = async () => {
      const share = new URLSearchParams(window.location.search).get("share");
      const secret = share ? readLinkSecret(window.location.hash) : null;
      if (share && secret) {
        await acquireAsVisitor(share, secret);
        return;
      }
      // Spec: private-rooms/editor-integration, "Editor of a linked file opened without its secret names the whole link"
      if (share && (await readsThroughLinkOnly(Number(fileId), !!userId))) {
        if (!cancelled) setState({ status: "link-incomplete" });
        return;
      }

      try {
        const currentUserId = userId ? String(userId) : "";
        const numericFileId =
          typeof fileId === "number" ? fileId : Number(fileId);

        if (
          !currentUserId ||
          !Number.isFinite(numericFileId) ||
          numericFileId <= 0
        ) {
          throw new Error("Missing user id or file id for encryption");
        }

        setState({ status: "loading" });

        // The user's key list comes first: without a key no wrap can exist.
        if (hasEncryptionContext && keysReady) {
          if (keysLoadFailed) {
            setState({ status: "load-failed" });
            return;
          }
          if (!hasConfiguredKey) {
            setState({ status: "no-key" });
            return;
          }
        }

        const accessKey = `${numericFileId}:${attempt}`;
        if (accessRequest.current?.key !== accessKey) {
          accessRequest.current = {
            key: accessKey,
            entries: readAccessEntries(numericFileId),
          };
        }

        let info: TFileEncryptionAccess;
        try {
          info = await accessRequest.current.entries;
        } catch (error) {
          console.error("[ENCRYPTION] editor access entries failed:", error);
          if (!cancelled) setState({ status: "load-failed" });
          return;
        }

        const hasOwnEntry = info?.fileKeys?.some(
          (k) => String(k.userId) === currentUserId,
        );
        if (!info?.fileKeys || !hasOwnEntry) {
          if (!cancelled) setState({ status: "no-access" });
          return;
        }

        if (cancelled) return;
        setState({ status: "unlocking" });

        const identity = (await requireIdentity?.()) ?? null;
        if (!identity) {
          if (cancelled) return;
          // The flow runs again when the key list arrives.
          if (!keysReady) setState({ status: "unlocking" });
          else
            setState({
              status: hasEncryptionContext ? "unlock-cancelled" : "error",
            });
          return;
        }
        if (cancelled) return;

        const roomMemberKeys = await loadFileSenderKeysSafe(
          numericFileId,
          roomId,
        );

        dek = await unwrapDekForCurrentUser({
          fileKeys: info.fileKeys,
          roomMemberKeys,
          userKeys: info.userKeys,
          currentUserId,
          currentIdentity: identity,
          fileId: numericFileId,
        });

        await recoverFilenameWithDek(numericFileId, fileViewUrl, dek);
        if (cancelled) return;

        // Spec: private-rooms/editor-integration, "DEK handed to the editor configuration"
        const cryptoEngineId = selectUserKey(loadedKeys)?.cryptoEngineId;

        const encryptionKeys: TEditorEncryptionKeys = {
          dek: arrayBufferToBase64(dek),
          contractVersion: EDITOR_CONTRACT_VERSION,
        };
        if (typeof cryptoEngineId === "string") {
          encryptionKeys.cryptoEngineId = cryptoEngineId;
        }

        if (cancelled) return;
        setState({ status: "ready", encryptionKeys });
      } catch (error) {
        if (error instanceof KeyReplacedError) {
          if (!cancelled) setState({ status: "key-replaced" });
          return;
        }
        if (error instanceof OrganizationKeyNotTrustedError) {
          if (!cancelled)
            setState({ status: error.entryClosed ? "issued-closed" : "issued-unconfirmed" });
          return;
        }
        console.error("[ENCRYPTION] editor key acquisition failed:", error);
        if (!cancelled) setState({ status: "error" });
      } finally {
        if (dek) {
          wipeDek(dek);
          dek = null;
        }
      }
    };

    acquire();

    return () => {
      cancelled = true;
    };
  }, [
    isEncrypted,
    fileId,
    fileViewUrl,
    userId,
    roomId,
    requireIdentity,
    hasEncryptionContext,
    hasConfiguredKey,
    keysReady,
    keysLoadFailed,
    attempt,
  ]);

  const retry = React.useCallback(() => {
    if (keysLoadFailed) reloadKeys();
    setAttempt((current) => current + 1);
  }, [keysLoadFailed, reloadKeys]);

  const submitLinkPassword = React.useCallback((password: string) => {
    linkPassword.current = password;
    setAttempt((current) => current + 1);
  }, []);

  return React.useMemo(
    () => ({ ...state, retry, submitLinkPassword }),
    [state, retry, submitLinkPassword],
  );
};

export default useFileEncryptionKeys;
