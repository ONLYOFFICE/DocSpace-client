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

import { getRecoveryKeyRoomWraps, setRecoveryKeyRoomWraps } from "../../api/privacy";
import type { TRecoveryAccessWritten, TRecoveryKeyWrapItem } from "../../api/privacy/types";
import { checkRecoverySecret, type PublishedRecoveryKey } from "../encryption/recovery-key";
import { answerOf, InvalidRecoverySecretError } from "../encryption/recovery-key-errors";
import { type RecoverySession, RecoverySessionKeyMismatchError } from "../encryption/recovery-session";
import { announceSettingsStale } from "../encryption/recovery-key-trust";
import { readRecoveryHeaders } from "./recovery-key-headers";
import { listRecoveryRooms, type VerifyBadEntry } from "./recovery-key-verify";

export type CarryProgress = { roomsDone: number; roomsTotal: number };

export type CarryResult = {
  /** The files that have an entry for the current key now, one written meanwhile by somebody else included. */
  carried: number;
  /** Those of `carried` whose header holds no name to compare the key with. */
  unchecked: number;
  bad: Omit<VerifyBadEntry, "digest">[];
  /** The rooms with a refused request or a file the server did not store. */
  unfinished: Array<{ roomId: number; title: string }>;
  /** The session closed before the last room. */
  stopped: boolean;
  /** The server holds another current key: nothing was written after that answer. */
  keyChanged: boolean;
};

/**
 * Writes for the current key an entry of each file that rests on the former
 * key only. Closes the session, whatever the outcome, except for wrong new
 * words, which send nothing and can be typed again.
 */
// Spec: private-rooms/encryption-core, "Files are carried over from the former key with both phrases"
export async function carryOverFiles(params: {
  /** The session of the former key. */
  session: RecoverySession;
  currentWords: string;
  currentKey: PublishedRecoveryKey;
  /** The administrator who runs it, the maker of the new entries. */
  userId: string;
  /** The new words fit: the first request follows. */
  onStart?: () => void;
  onProgress?: (progress: CarryProgress) => void;
}): Promise<CarryResult> {
  const { session, currentWords, currentKey, userId, onStart, onProgress } = params;
  const { result: words } = await checkRecoverySecret(currentWords, currentKey);
  if (words === "invalidWords") throw new InvalidRecoverySecretError();
  if (words !== "match") throw new RecoverySessionKeyMismatchError();
  onStart?.();

  const result: CarryResult = {
    carried: 0,
    unchecked: 0,
    bad: [],
    unfinished: [],
    stopped: false,
    keyChanged: false,
  };
  try {
    if (!session.isOpen) return { ...result, stopped: true };
    const rooms = (await listRecoveryRooms()).rooms.filter((room) => room.formerKeyFiles);
    let roomsDone = 0;
    onProgress?.({ roomsDone, roomsTotal: rooms.length });
    for (const { roomId, title } of rooms) {
      if (!session.isOpen) break;
      let finished = false;
      try {
        finished = await carryRoom({ roomId, session, currentKey, userId, result });
      } catch {
        // A refused request is the room's: the next room goes on.
      }
      if (result.keyChanged) {
        announceSettingsStale();
        break;
      }
      if (!session.isOpen) break;
      if (!finished) result.unfinished.push({ roomId, title });
      roomsDone += 1;
      onProgress?.({ roomsDone, roomsTotal: rooms.length });
    }
    return { ...result, stopped: !session.isOpen };
  } finally {
    session.close();
  }
}

/** Whether every file of the room the server listed was carried over or found bad. */
async function carryRoom(params: {
  roomId: number;
  session: RecoverySession;
  currentKey: PublishedRecoveryKey;
  userId: string;
  result: CarryResult;
}): Promise<boolean> {
  const { roomId, session, currentKey, userId, result } = params;
  let finished = true;
  let afterFileId = 0;
  while (session.isOpen) {
    const page = await getRecoveryKeyRoomWraps(roomId, afterFileId, undefined, session.keyId);
    if (!session.isOpen || page.wraps.length === 0) return finished;
    const headers = await readRecoveryHeaders(
      roomId,
      page.wraps.map((wrap) => wrap.fileId),
      session.keyId,
    );
    const items: TRecoveryKeyWrapItem[] = [];
    const unchecked = new Set<number>();
    const withoutHeader = new Set<number>();
    for (const { fileId, privateKeyEnc, makerId } of page.wraps) {
      if (!session.isOpen) return false;
      const header = headers.get(fileId);
      if (!header) {
        withoutHeader.add(fileId);
        continue;
      }
      const { check, wrapped } = await session.carry({
        fileId,
        wrapped: privateKeyEnc,
        header,
        currentKey,
        makerUserId: userId,
      });
      if (wrapped === null) {
        result.bad.push({ roomId, fileId, makerId });
        continue;
      }
      if (check === "unchecked") unchecked.add(fileId);
      items.push({ fileId, privateKeyEnc: wrapped });
    }
    if (!session.isOpen) return false;

    if (items.length > 0) {
      let written: TRecoveryAccessWritten[];
      try {
        written = await setRecoveryKeyRoomWraps(roomId, currentKey.id, items);
      } catch (error) {
        if (answerOf(error)?.status === 409) result.keyChanged = true;
        throw error;
      }
      for (const { fileId, error } of written) {
        // 409: somebody else wrote an entry for the current key meanwhile.
        if (!error || error.statusCode === 409) {
          result.carried += 1;
          if (unchecked.has(fileId)) result.unchecked += 1;
        } else if (error.statusCode !== 404) finished = false;
      }
    }
    if (withoutHeader.size > 0) {
      if (!session.isOpen) return false;
      // The server gives no header of a file covered meanwhile, nor of one whose content is gone: only the second is still listed.
      const again = await getRecoveryKeyRoomWraps(roomId, afterFileId, undefined, session.keyId);
      const listed = again.wraps.filter(({ fileId }) => withoutHeader.has(fileId)).length;
      result.carried += withoutHeader.size - listed;
      if (listed > 0) finished = false;
    }
    if (!page.hasMore) return finished;
    afterFileId = page.wraps[page.wraps.length - 1].fileId;
  }
  return false;
}
