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
  getRecoveryFiles,
  getRecoveryRooms,
  getRecoveryWraps,
  setRecoveryAccess,
} from "../../api/privacy";
import type {
  TRecoveryAccessItem,
  TRecoveryRoom,
  TRecoveryUserKey,
} from "../../api/privacy/types";
import type { RecoverySession } from "../encryption/recovery-session";

const ROOMS_PAGE = 100;
const FILES_PAGE = 1000;
const BATCH = 200;

export type RestoreRoomProgress = TRecoveryRoom & {
  returned: number;
  notReturned: number;
};

// Spec: private-rooms/encryption-core, "Access is returned to a user from the organization's entries"
// With `room`, the hand-out of "File keys are handed to a member the organization added": that room only.
export async function restoreUserAccess(params: {
  session: RecoverySession;
  userId: string;
  userKey: Pick<TRecoveryUserKey, "id" | "publicKey">;
  room?: TRecoveryRoom;
  onProgress?: (rooms: RestoreRoomProgress[]) => void;
}): Promise<RestoreRoomProgress[]> {
  const { session, userId, userKey, room: onlyRoom, onProgress } = params;
  const recipient = {
    userId,
    publicKey: userKey.publicKey,
    publicKeyId: userKey.id,
  };

  const rooms: RestoreRoomProgress[] = onlyRoom
    ? [{ ...onlyRoom, returned: 0, notReturned: 0 }]
    : [];
  for (let startIndex = 0; !onlyRoom && session.isOpen; startIndex += ROOMS_PAGE) {
    const page = (await getRecoveryRooms(userId, startIndex, ROOMS_PAGE)).rooms;
    for (const room of page) rooms.push({ ...room, returned: 0, notReturned: 0 });
    if (page.length < ROOMS_PAGE) break;
  }
  onProgress?.(rooms.map((room) => ({ ...room })));

  for (const room of rooms) {
    let afterFileId = 0;
    let hasMore = true;
    while (hasMore) {
      if (!session.isOpen) return rooms;
      const files = await getRecoveryFiles(userId, room.roomId, afterFileId, FILES_PAGE);
      hasMore = files.hasMore && files.fileIds.length > 0;
      afterFileId = files.fileIds[files.fileIds.length - 1] ?? afterFileId;

      for (let i = 0; i < files.fileIds.length; i += BATCH) {
        if (!session.isOpen) return rooms;
        const batch = files.fileIds.slice(i, i + BATCH);
        const wraps = await getRecoveryWraps(userId, room.roomId, batch);
        const items: TRecoveryAccessItem[] = [];
        for (const wrap of wraps) {
          try {
            const [entry] = await session.issue({
              fileId: wrap.fileId,
              wrapped: wrap.privateKeyEnc,
              recipients: [recipient],
            });
            items.push({
              fileId: wrap.fileId,
              publicKeyId: userKey.id,
              privateKeyEnc: entry.privateKeyEnc,
            });
          } catch {
            if (!session.isOpen) return rooms;
          }
        }

        let returned = 0;
        if (items.length > 0) {
          if (!session.isOpen) return rooms;
          const written = await setRecoveryAccess(userId, room.roomId, items);
          returned = written.filter(
            (item) => !item.error || item.error.statusCode === 409,
          ).length;
        }
        room.returned += returned;
        room.notReturned += batch.length - returned;
        onProgress?.(rooms.map((r) => ({ ...r })));
      }
    }
  }
  return rooms;
}
