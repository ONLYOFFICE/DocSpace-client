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
  deleteRecoveryKeyWraps,
  getRecoveryKeyFileHeaders,
  getRecoveryKeyRoomWraps,
  getRecoveryKeyRooms,
  setRecoveryKeyVerified,
} from "../../api/privacy";
import type { TRecoveryKeyRoom } from "../../api/privacy/types";
import type { RecoverySession } from "../encryption/recovery-session";
import { announceSettingsStale } from "../encryption/recovery-key-trust";
import { base64ToUint8Array } from "../encryption/utils";

/** The server gives the header bytes of at most this many files per call. */
export const HEADERS_BATCH = 50;
/** The server deletes the entries of at most this many files per call. */
export const DELETE_BATCH = 200;

export type VerifyBadEntry = { roomId: number; fileId: number; makerId: string };

export type VerifyCounts = {
  good: number;
  unchecked: number;
  bad: VerifyBadEntry[];
};

export type VerifyProgress = VerifyCounts & { roomsDone: number; roomsTotal: number };

export type VerifyResult = VerifyCounts & {
  /** Every private room that is not archived was read to its end. */
  complete: boolean;
  /** The session closed before the last room: the position stays for the next run. */
  stopped: boolean;
  /** The time the server recorded for this check; absent unless it recorded one. */
  verifiedOn?: string;
};

/** What is kept in the browser between two pages of a check: ids and counts only. */
type VerifyPosition = VerifyCounts & {
  keyId: string;
  roomId: number;
  afterFileId: number;
  incomplete: boolean;
};

export const verifyPositionName = (userId: string) => `recovery-key-verify-${userId}`;

const statusOf = (error: unknown) =>
  (error as { response?: { status?: number } } | null)?.response?.status;

const readPosition = (name: string, keyId: string): VerifyPosition | null => {
  try {
    const value = JSON.parse(localStorage.getItem(name) ?? "null") as VerifyPosition | null;
    if (value && value.keyId === keyId) return value;
  } catch {
    // An unreadable position is dropped like one of another key.
  }
  localStorage.removeItem(name);
  return null;
};

const listRooms = async () => {
  const rooms: TRecoveryKeyRoom[] = [];
  let afterRoomId = 0;
  for (;;) {
    const page = await getRecoveryKeyRooms(afterRoomId);
    rooms.push(...page.rooms);
    if (!page.hasMore || page.rooms.length === 0) return rooms;
    afterRoomId = page.rooms[page.rooms.length - 1].roomId;
  }
};

// Spec: private-rooms/encryption-core, "The check deletes nothing on its own"
export async function verifyRecoveryWraps(params: {
  session: RecoverySession;
  userId: string;
  onProgress?: (progress: VerifyProgress) => void;
}): Promise<VerifyResult> {
  const { session, userId, onProgress } = params;
  const name = verifyPositionName(userId);
  const saved = readPosition(name, session.keyId);
  const counts: VerifyCounts = {
    good: saved?.good ?? 0,
    unchecked: saved?.unchecked ?? 0,
    bad: saved?.bad ?? [],
  };
  let incomplete = saved?.incomplete ?? false;

  const rooms = (await listRooms()).sort((a, b) => a.roomId - b.roomId);
  let roomsDone = 0;
  const report = () =>
    onProgress?.({ ...counts, bad: [...counts.bad], roomsDone, roomsTotal: rooms.length });
  const stopped = (): VerifyResult => ({ ...counts, complete: false, stopped: true });

  for (const room of rooms) {
    if (!session.isOpen) return stopped();
    // Spec: private-rooms/encryption-core, "An interrupted check goes on from where it stopped"
    if (saved && room.roomId < saved.roomId) {
      roomsDone += 1;
      continue;
    }
    if (room.archived) {
      roomsDone += 1;
      continue;
    }
    let afterFileId = saved && room.roomId === saved.roomId ? saved.afterFileId : 0;
    let hasMore = true;
    while (hasMore) {
      if (!session.isOpen) return stopped();
      let page;
      try {
        page = await getRecoveryKeyRoomWraps(room.roomId, afterFileId);
      } catch {
        incomplete = true;
        break;
      }
      const headers = new Map<number, string>();
      let refused = false;
      for (let i = 0; i < page.wraps.length && !refused; i += HEADERS_BATCH) {
        if (!session.isOpen) return stopped();
        const fileIds = page.wraps.slice(i, i + HEADERS_BATCH).map((wrap) => wrap.fileId);
        try {
          for (const item of await getRecoveryKeyFileHeaders(room.roomId, fileIds)) {
            headers.set(item.fileId, item.header);
          }
        } catch {
          refused = true;
        }
      }
      if (refused) {
        incomplete = true;
        break;
      }
      for (const wrap of page.wraps) {
        if (!session.isOpen) return stopped();
        const header = headers.get(wrap.fileId);
        let outcome: "good" | "bad" | "unchecked" = "unchecked";
        if (header !== undefined) {
          try {
            outcome = await session.check({
              fileId: wrap.fileId,
              wrapped: wrap.privateKeyEnc,
              header: base64ToUint8Array(header),
            });
          } catch {
            if (!session.isOpen) return stopped();
          }
        }
        if (outcome === "good") counts.good += 1;
        else if (outcome === "bad")
          counts.bad.push({ roomId: room.roomId, fileId: wrap.fileId, makerId: wrap.makerId });
        else counts.unchecked += 1;
      }
      hasMore = page.hasMore && page.wraps.length > 0;
      afterFileId = page.wraps[page.wraps.length - 1]?.fileId ?? afterFileId;
      const position: VerifyPosition = {
        ...counts,
        keyId: session.keyId,
        roomId: room.roomId,
        afterFileId,
        incomplete,
      };
      localStorage.setItem(name, JSON.stringify(position));
      report();
    }
    roomsDone += 1;
    report();
  }

  if (!session.isOpen) return stopped();
  localStorage.removeItem(name);
  const result: VerifyResult = { ...counts, complete: !incomplete, stopped: false };
  if (!result.complete) return result;

  // Spec: private-rooms/encryption-core, "The time of the check is written only after a full pass"
  try {
    result.verifiedOn = (await setRecoveryKeyVerified(session.keyId)).verifiedOn;
  } catch (error) {
    if (statusOf(error) === 409) announceSettingsStale();
  }
  return result;
}

export type DeleteBadResult = {
  deleted: number;
  /** The bad entries no request deleted: those of a refused room or after a refused password. */
  left: VerifyBadEntry[];
  /** The server refused the password: the deletion stopped there. */
  passwordRefused: boolean;
  /** The server blocks the attempts of the caller's password: the deletion stopped there. */
  passwordBlocked: boolean;
};

/** Which refusal of the caller's password an error is, by its `error.type` (RecoveryKeyManager.DemandPasswordAsync). */
export const passwordRefusalOf = (error: unknown): "refused" | "blocked" | null => {
  const answer = (
    error as { response?: { status?: number; data?: { error?: { type?: string } } } } | null
  )?.response;
  if (answer?.status !== 403) return null;
  const type = answer.data?.error?.type;
  if (type === "ASC.Files.Core.Helpers.RecoveryKeyPasswordRefusedException") return "refused";
  if (type === "ASC.Files.Core.Helpers.RecoveryKeyPasswordBlockedException") return "blocked";
  return null;
};

// Spec: private-rooms/encryption-core, "The check deletes nothing on its own"
export async function deleteBadRecoveryWraps(params: {
  bad: ReadonlyArray<VerifyBadEntry>;
  passwordHash: string;
}): Promise<DeleteBadResult> {
  const { bad, passwordHash } = params;
  if (!passwordHash) {
    return { deleted: 0, left: [...bad], passwordRefused: false, passwordBlocked: false };
  }

  const byRoom = new Map<number, number[]>();
  for (const entry of bad) {
    byRoom.set(entry.roomId, [...(byRoom.get(entry.roomId) ?? []), entry.fileId]);
  }
  let deleted = 0;
  const sent = new Set<number>();
  const leftOf = () => bad.filter((entry) => !sent.has(entry.fileId));
  for (const [roomId, fileIds] of Array.from(byRoom).sort(([a], [b]) => a - b)) {
    for (let i = 0; i < fileIds.length; i += DELETE_BATCH) {
      try {
        const batch = fileIds.slice(i, i + DELETE_BATCH);
        const answer = await deleteRecoveryKeyWraps(roomId, batch, passwordHash);
        deleted += answer.fileIds.length;
        batch.forEach((fileId) => sent.add(fileId));
      } catch (error) {
        const refusal = passwordRefusalOf(error);
        if (refusal) {
          return {
            deleted,
            left: leftOf(),
            passwordRefused: refusal === "refused",
            passwordBlocked: refusal === "blocked",
          };
        }
        // Any other refusal is the room's: the next room goes on.
        break;
      }
    }
  }
  return { deleted, left: leftOf(), passwordRefused: false, passwordBlocked: false };
}
