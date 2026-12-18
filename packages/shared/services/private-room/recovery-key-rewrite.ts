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

import {
  getOwnFileEncryptionKeysBatch,
  setFileEncryptionKeysBatch,
} from "../../api/files";
import { wipeDek } from "../encryption/file-keys";
import { inspectVersion2Wrap } from "../encryption/hpke";
import { onIssuedFileOpened } from "../encryption/recovery-key-sender";
import {
  unwrapDekForCurrentUser,
  wrapDekForRecipients,
} from "../encryption/room-file-access";
import { SecretStorage } from "../encryption/secret-storage";
import { keysEqual } from "../encryption/tofu-store";
import type { IdentityKeyPair, ServerAccessKeyDto } from "../encryption/types";
import { arrayBufferToBase64 } from "../encryption/utils";

const REWRITE_BATCH_SIZE = 200;
export const REWRITE_LOCK_PREFIX = "docspace-issued-rewrite-";
export const REWRITE_DELAY_MS = 2000;
export const NOTICE_IDLE_MS = 5000;

export type OwnKey = { userId: string; publicKey: string; publicKeyId: string };

const isOwnEntry = (entry: ServerAccessKeyDto, userId: string) => {
  try {
    return inspectVersion2Wrap(entry.privateKeyEnc).senderUserId.toLowerCase() === userId.toLowerCase();
  } catch {
    return false;
  }
};

// Spec: private-rooms/encryption-core, "An opened issued entry is replaced by the user's own entry"
export function registerIssuedEntryRewriter(params: {
  /** The user's own key; with the unlocked identity, the pair of the list that holds its public half. */
  ownKey: (identity?: IdentityKeyPair) => OwnKey | null;
  onRestored: (count: number) => void;
}): () => void {
  const { ownKey, onRestored } = params;
  const pending = new Set<number>();
  const busy = new Set<number>();
  const done = new Set<number>();
  let stored = 0;
  let running: Promise<void> = Promise.resolve();
  let batchTimer: ReturnType<typeof setTimeout> | undefined;
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const rewrite = async (fileIds: number[]) => {
    if (stopped) return;
    const key = ownKey();
    if (!key) return;
    const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
    if (!locks) return rewriteOwned(key, fileIds);
    // Spec: private-rooms/key-management, "Returned access is announced once"
    await locks.request(REWRITE_LOCK_PREFIX + key.userId, () =>
      rewriteOwned(key, fileIds),
    );
  };

  const rewriteOwned = async ({ userId }: OwnKey, fileIds: number[]) => {
    const identity = SecretStorage.getCached(userId);
    if (!identity) return;
    // Spec: private-rooms/encryption-core, "The user's own entry is wrapped for the unlocked personal key"
    const key = ownKey(identity);
    const unlocked = arrayBufferToBase64(identity.publicKey);
    if (!key || key.userId !== userId || !keysEqual(key.publicKey, unlocked)) return;
    const own = await getOwnFileEncryptionKeysBatch(fileIds);
    const items: { fileId: number; keys: ServerAccessKeyDto[] }[] = [];
    for (const file of own) {
      if (!file.fileKeys?.length) continue;
      const entry = file.fileKeys.find((k) => String(k.userId) === userId);
      if (entry && isOwnEntry(entry, userId)) {
        done.add(file.fileId);
        continue;
      }
      let dek: Uint8Array;
      try {
        dek = await unwrapDekForCurrentUser({
          fileKeys: file.fileKeys,
          roomMemberKeys: [],
          currentUserId: key.userId,
          currentIdentity: identity,
          fileId: file.fileId,
        });
      } catch {
        continue;
      }
      try {
        const keys = await wrapDekForRecipients({
          dek,
          senderIdentity: identity,
          senderUserId: key.userId,
          recipients: [{ ...key, publicKey: unlocked }],
          fileId: file.fileId,
        });
        if (keys.length > 0) items.push({ fileId: file.fileId, keys });
      } finally {
        wipeDek(dek);
      }
    }
    if (items.length === 0 || !SecretStorage.getCached(key.userId)) return;
    const written = await setFileEncryptionKeysBatch(items);
    for (const item of written) {
      const skipped = item.skippedUserIds?.some(
        (id) => String(id).toLowerCase() === key.userId.toLowerCase(),
      );
      if (item.error && item.error.statusCode >= 500) continue;
      done.add(item.fileId);
      if (!item.error && !skipped) stored += 1;
    }
  };

  const announceWhenIdle = () => {
    clearTimeout(noticeTimer);
    if (stopped || stored === 0 || pending.size > 0 || busy.size > 0) return;
    noticeTimer = setTimeout(() => {
      const count = stored;
      stored = 0;
      if (count > 0) onRestored(count);
    }, NOTICE_IDLE_MS);
  };

  const flush = () => {
    clearTimeout(batchTimer);
    batchTimer = undefined;
    const fileIds = Array.from(pending).slice(0, REWRITE_BATCH_SIZE);
    for (const id of fileIds) {
      pending.delete(id);
      busy.add(id);
    }
    running = running
      .then(() => rewrite(fileIds))
      .catch(() => undefined)
      .then(() => {
        for (const id of fileIds) busy.delete(id);
        if (pending.size > 0 && !batchTimer) flush();
        else announceWhenIdle();
      });
  };

  const unsubscribe = onIssuedFileOpened((fileId) => {
    if (pending.has(fileId) || busy.has(fileId) || done.has(fileId)) return;
    clearTimeout(noticeTimer);
    pending.add(fileId);
    if (pending.size >= REWRITE_BATCH_SIZE) flush();
    else batchTimer ??= setTimeout(flush, REWRITE_DELAY_MS);
  });

  return () => {
    stopped = true;
    unsubscribe();
    clearTimeout(batchTimer);
    clearTimeout(noticeTimer);
    pending.clear();
  };
}
