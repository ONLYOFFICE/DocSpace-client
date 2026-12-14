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
import type { TOwnFileKeysBatch } from "../../api/files/types";
import { getRoomRecoveryKeyMissingFiles } from "../../api/privacy";
import { wipeDek } from "../encryption/file-keys";
import { wrapDekForRecoveryKey } from "../encryption/hpke";
import {
  type RoomMemberPublicKey,
  unwrapDekForCurrentUser,
} from "../encryption/room-file-access";
import {
  getTrustedRecoveryKey,
  type SeenRecoveryKey,
} from "../encryption/recovery-key-trust";
import { SecretStorage } from "../encryption/secret-storage";
import type { IdentityKeyPair } from "../encryption/types";
import { base64ToArrayBuffer } from "../encryption/utils";
import { loadFileSenderKeysSafe, loadRoomMemberKeys } from "./room-member-keys";

/** Ids of one page of the server's report, as measured (design.md, "Measured"). */
export const COVERAGE_PAGE_SIZE = 1000;
/** Files read and written in one request. */
export const COVERAGE_BATCH_SIZE = 200;

export type RoomCoverage = {
  /** Files that hold an entry for the recovery key after this run. */
  covered: number;
  /** Files the server refused with 400 or 403, not sent again in this run. */
  refused: number;
  /** Files the server could not store, even when sent once more. */
  failed: number;
  /** Why the run stopped before the end of the room. */
  stopped?: "locked" | "key-changed";
};

// The pass asks nothing: a changed key of a member leaves the file as it is.
const refuseKeyChange = async () => "refuse" as const;

const sameKey = (a: SeenRecoveryKey | null, b: SeenRecoveryKey) =>
  !!a && a.id === b.id && a.publicKey === b.publicKey;

/** Opens the caller's own entry of a file, or gives null and leaves the file. */
async function openOwnEntry(
  file: TOwnFileKeysBatch,
  roomId: number,
  roomKeys: RoomMemberPublicKey[],
  userId: string,
  identity: IdentityKeyPair,
): Promise<Uint8Array | null> {
  const open = (roomMemberKeys: RoomMemberPublicKey[]) =>
    unwrapDekForCurrentUser({
      fileKeys: file.fileKeys ?? [],
      roomMemberKeys,
      currentUserId: userId,
      currentIdentity: identity,
      fileId: file.fileId,
      onKeyChange: refuseKeyChange,
    });
  try {
    return await open(roomKeys);
  } catch {
    // The sender may have left the room: its keys come with the file.
    try {
      return await open(await loadFileSenderKeysSafe(file.fileId, roomId));
    } catch {
      return null;
    }
  }
}

/**
 * The pass over one room: every file the server reports without an entry for
 * the recovery key and with one of the caller gets that entry. The state lives
 * on the server only; the page cursor always moves on, so a file that cannot
 * be covered does not hold the room.
 * Spec: private-rooms/encryption-core, "Existing files are covered by a pass in the background"
 */
export async function coverRoomForRecoveryKey(
  roomId: number,
  key: SeenRecoveryKey,
  userId: string,
): Promise<RoomCoverage> {
  const result: RoomCoverage = { covered: 0, refused: 0, failed: 0 };
  const { list: roomKeys } = await loadRoomMemberKeys(roomId);
  const recoveryPublicKey = new Uint8Array(base64ToArrayBuffer(key.publicKey));
  const notStored: number[] = [];

  /** One read and one write; false when the run must stop. */
  const coverBatch = async (fileIds: number[], lastTry: boolean) => {
    // Spec: private-rooms/encryption-core, "The pass takes the personal key anew for every batch"
    const identity = SecretStorage.getCached(userId);
    if (!identity) {
      result.stopped = "locked";
      return false;
    }
    const own = await getOwnFileEncryptionKeysBatch(fileIds);
    const items = [];
    for (const file of own) {
      if (!file.fileKeys?.length) continue;
      const dek = await openOwnEntry(file, roomId, roomKeys, userId, identity);
      if (!dek) continue;
      try {
        const privateKeyEnc = await wrapDekForRecoveryKey({
          dek,
          makerUserId: userId,
          recoveryPublicKey,
          recoveryKeyId: key.id,
          fileId: file.fileId,
        });
        items.push({
          fileId: file.fileId,
          keys: [{ userId: key.id, publicKeyId: key.id, privateKeyEnc }],
        });
      } catch {
        // Left for a later run.
      } finally {
        wipeDek(dek);
      }
    }
    if (!sameKey(getTrustedRecoveryKey(), key)) {
      result.stopped = "key-changed";
      return false;
    }
    if (items.length === 0) return true;
    const written = await setFileEncryptionKeysBatch(items);
    for (const item of written) {
      if (!item.error) result.covered += 1;
      else if (item.error.statusCode < 500) result.refused += 1;
      else if (lastTry) result.failed += 1;
      else notStored.push(item.fileId);
    }
    return true;
  };

  const inBatches = async (fileIds: number[], lastTry: boolean) => {
    for (let i = 0; i < fileIds.length; i += COVERAGE_BATCH_SIZE) {
      if (!(await coverBatch(fileIds.slice(i, i + COVERAGE_BATCH_SIZE), lastTry))) {
        return false;
      }
    }
    return true;
  };

  let afterFileId = 0;
  for (;;) {
    const page = await getRoomRecoveryKeyMissingFiles(
      roomId,
      afterFileId,
      COVERAGE_PAGE_SIZE,
    );
    if (!(await inBatches(page.fileIds, false))) return result;
    if (!page.hasMore || page.fileIds.length === 0) break;
    afterFileId = page.fileIds[page.fileIds.length - 1];
  }
  // A file the server could not store is sent once more, then waits.
  await inBatches(notStored, true);
  return result;
}
