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

import { hasActiveRecoveryKey } from "../../context/recovery-key";
import { getSettingsFiles } from "../../api/files";
import {
  getRecoveryFiles,
  getRecoveryRooms,
  getRecoveryUserKeys,
  getRecoveryWraps,
  setRecoveryAccess,
} from "../../api/privacy";
import type {
  TRecoveryAccessItem,
  TRecoveryRoom,
  TRecoveryUserKey,
} from "../../api/privacy/types";
import { type RecoverySession, RecoverySessionError } from "../encryption/recovery-session";
import { readRecoveryHeaders } from "./recovery-key-headers";

const ROOMS_PAGE = 100;
const FILES_PAGE = 1000;
const BATCH = 200;

export type RestoreRoomProgress = TRecoveryRoom & {
  returned: number;
  /** Files with an entry for the recovery key whose return failed; one without an entry is never listed. */
  notReturned: number;
  /** Files whose entry holds the key of another file: nothing was written for them. */
  badEntries: number;
  /** Returned files whose header gave no name to compare the key with. */
  unchecked: number;
  /** A request for the room failed, so some of its files were not tried. */
  unfinished: boolean;
};

const notStarted = (room: TRecoveryRoom): RestoreRoomProgress => ({
  ...room,
  returned: 0,
  notReturned: 0,
  badEntries: 0,
  unchecked: 0,
  unfinished: false,
});

/** Ends the recovery when the settings name another recovery key than the one of the session. */
// Spec: private-rooms/encryption-core, "Access is returned to a user from the organization's entries"
async function refuseChangedKey(session: RecoverySession) {
  if ((await getSettingsFiles()).recoveryKey?.id !== session.keyId)
    throw new RecoverySessionError("The recovery key was changed during the recovery");
}

/** The rooms with a file the user lacks, page by page while `goesOn`. */
export async function readRecoveryRooms(
  userId: string,
  goesOn: () => boolean = () => true,
): Promise<TRecoveryRoom[]> {
  const rooms: TRecoveryRoom[] = [];
  for (let startIndex = 0; goesOn(); startIndex += ROOMS_PAGE) {
    const page = (await getRecoveryRooms(userId, startIndex, ROOMS_PAGE)).rooms;
    rooms.push(...page);
    if (page.length < ROOMS_PAGE) break;
  }
  return rooms;
}

/** Returns the files of one room, adding to its counts batch by batch; stops when the session closes. */
async function restoreRoom(params: {
  session: RecoverySession;
  userId: string;
  userKey: Pick<TRecoveryUserKey, "id" | "publicKey">;
  room: RestoreRoomProgress;
  report: () => void;
}) {
  const { session, userId, userKey, room, report } = params;
  const recipient = {
    userId,
    publicKey: userKey.publicKey,
    publicKeyId: userKey.id,
  };
  let afterFileId = 0;
  let hasMore = true;
  while (hasMore) {
    if (!session.isOpen) return;
    const files = await getRecoveryFiles(userId, room.roomId, afterFileId, FILES_PAGE);
    hasMore = files.hasMore && files.fileIds.length > 0;
    afterFileId = files.fileIds[files.fileIds.length - 1] ?? afterFileId;

    for (let i = 0; i < files.fileIds.length; i += BATCH) {
      if (!session.isOpen) return;
      const batch = files.fileIds.slice(i, i + BATCH);
      const wraps = await getRecoveryWraps(userId, room.roomId, batch);
      if (!session.isOpen) return;
      const headers = await readRecoveryHeaders(
        room.roomId,
        wraps.map((wrap) => wrap.fileId),
      );
      const items: TRecoveryAccessItem[] = [];
      const unchecked = new Set<number>();
      let badEntries = 0;
      let notOpened = false;
      for (const wrap of wraps) {
        try {
          const { check, entries } = await session.issue({
            fileId: wrap.fileId,
            wrapped: wrap.privateKeyEnc,
            header: headers.get(wrap.fileId),
            recipients: [recipient],
          });
          if (check === "bad") {
            badEntries += 1;
            continue;
          }
          if (check === "unchecked") unchecked.add(wrap.fileId);
          items.push({
            fileId: wrap.fileId,
            publicKeyId: userKey.id,
            privateKeyEnc: entries[0].privateKeyEnc,
          });
        } catch {
          if (!session.isOpen) return;
          notOpened = true;
        }
      }
      // The server serves the entries of the key it holds now: those of a new key do not open.
      if (notOpened) await refuseChangedKey(session);

      let returned = 0;
      if (items.length > 0) {
        if (!session.isOpen) return;
        // Spec: private-rooms/encryption-core, "Trust in the recovery key ends with its conditions"
        if (!hasActiveRecoveryKey()) throw new Error("The recovery key is not active");
        const written = await setRecoveryAccess(userId, room.roomId, items);
        // 409: the user holds the key already, or it was issued with a key replaced meanwhile and is not stored.
        if (written.some((item) => item.error?.statusCode === 409)) await refuseChangedKey(session);
        const accepted = written.filter(
          (item) => !item.error || item.error.statusCode === 409,
        );
        returned = accepted.length;
        room.unchecked += accepted.filter((item) => unchecked.has(item.fileId)).length;
      }
      room.returned += returned;
      room.badEntries += badEntries;
      room.notReturned += batch.length - returned - badEntries;
      report();
    }
  }
  // Without entries of a new key the server lists and gives nothing, so the room ends short.
  if (room.returned + room.badEntries < room.recoverableFiles) await refuseChangedKey(session);
}

// Spec: private-rooms/encryption-core, "Access is returned to a user from the organization's entries"
// With `room`, the hand-out of "File keys are handed to a member the organization added": that room only.
// Rejects when the recovery cannot go on at all; the counts so far were given to `onProgress`.
export async function restoreUserAccess(params: {
  session: RecoverySession;
  userId: string;
  userKey: Pick<TRecoveryUserKey, "id" | "publicKey">;
  room?: TRecoveryRoom;
  onProgress?: (rooms: RestoreRoomProgress[]) => void;
}): Promise<RestoreRoomProgress[]> {
  const { session, userId, userKey, room: onlyRoom, onProgress } = params;

  const listed = onlyRoom
    ? [onlyRoom]
    : await readRecoveryRooms(userId, () => session.isOpen);
  const rooms: RestoreRoomProgress[] = listed.map(notStarted);
  const report = () => onProgress?.(rooms.map((room) => ({ ...room })));
  report();

  for (const room of rooms) {
    if (!session.isOpen) return rooms;
    try {
      await restoreRoom({ session, userId, userKey, room, report });
    } catch (error) {
      if (!session.isOpen) return rooms;
      room.unfinished = true;
      report();
      if (error instanceof RecoverySessionError) throw error;
      // The refusal of a room has the status of the refusal of the key. This request asks for
      // no room: it fails, and ends the recovery, when the key is gone or the server is.
      await getRecoveryUserKeys(userId);
    }
  }
  return rooms;
}
