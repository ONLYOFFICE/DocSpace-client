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
  getRecoveryKeyRoomWraps,
  getRecoveryKeyRooms,
  setRecoveryKeyVerified,
} from "../../api/privacy";
import type { TRecoveryKeyRoom } from "../../api/privacy/types";
import type { RecoverySession } from "../encryption/recovery-session";
import { answerOf, passwordRefusalOf } from "../encryption/recovery-key-errors";
import { announceSettingsStale } from "../encryption/recovery-key-trust";
import { getCrypto } from "../encryption/utils";
import { readRecoveryHeaders } from "./recovery-key-headers";

/** The server deletes the entries of at most this many files per call. */
export const DELETE_BATCH = 200;

export type VerifyBadEntry = {
  roomId: number;
  fileId: number;
  makerId: string;
  /** SHA-256 of the entry as the check read it, in hex. */
  digest: string;
};

const digestOf = async (wrapped: string) =>
  Array.from(
    new Uint8Array(await getCrypto().digest("SHA-256", new TextEncoder().encode(wrapped))),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");

export type VerifyCounts = {
  good: number;
  unchecked: number;
  bad: VerifyBadEntry[];
};

export type VerifyProgress = VerifyCounts & { roomsDone: number; roomsTotal: number };

export type VerifyResult = VerifyCounts & {
  /** Every private room was read to its end, archived ones included. */
  complete: boolean;
  /** The session closed before the last room: the position stays for the next run. */
  stopped: boolean;
  /** Where a complete check ended: its time is asked for from here once its damaged entries are deleted. */
  end?: VerifyPosition;
} & RecordedTime;

type RecordedTime = {
  /** The time the server recorded for this check; absent unless it recorded one. */
  verifiedOn?: string;
  /** A check with nothing damaged was not recorded: the position stays, so the next run only asks for the time again. */
  timeNotSaved?: boolean;
};

/** What is kept in the browser between two pages of a check: ids, counts and digests of bad entries only. */
type VerifyPosition = VerifyCounts & {
  keyId: string;
  roomId: number;
  afterFileId: number;
  incomplete: boolean;
  /** `readOn` of the first page the check read, kept as the server wrote it. */
  startedOn: string;
  savedAt: number;
};

const POSITION_LIFETIME = 24 * 60 * 60 * 1000;

export const verifyPositionName = (userId: string) => `recovery-key-verify-${userId}`;

type VerifyParams = {
  session: RecoverySession;
  userId: string;
  onProgress?: (progress: VerifyProgress) => void;
};

/** One tab of the user keeps the position; a check beside it starts over and leaves no trace. */
// Spec: private-rooms/encryption-core, "Check started in a second tab"
export const verifyRecoveryWraps = (params: VerifyParams): Promise<VerifyResult> =>
  withPosition(params.userId, (keepsPosition) => verify(params, keepsPosition));

async function withPosition<T>(userId: string, run: (keepsPosition: boolean) => Promise<T>): Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (!locks) return run(true);
  return locks.request(verifyPositionName(userId), { ifAvailable: true }, (lock) => run(!!lock));
}

// Spec: private-rooms/encryption-core, "An interrupted check goes on from where it stopped"
const peekPosition = (name: string, keyId: string): VerifyPosition | null => {
  try {
    const value = JSON.parse(localStorage.getItem(name) ?? "null") as VerifyPosition | null;
    // A position without a time compares as NaN and is dropped too.
    return value?.keyId === keyId &&
      value.startedOn &&
      Date.now() - value.savedAt <= POSITION_LIFETIME
      ? value
      : null;
  } catch {
    return null;
  }
};

// An unreadable or old position is dropped like one of another key.
const readPosition = (name: string, keyId: string) => {
  const position = peekPosition(name, keyId);
  if (!position) localStorage.removeItem(name);
  return position;
};

const savePosition = (name: string, position: VerifyPosition) => {
  try {
    localStorage.setItem(name, JSON.stringify(position));
  } catch {
    // A position that cannot be kept only means the next check starts over.
  }
};

/** Whether an interrupted check of the key `keyId` left its position on this device. */
export const hasVerifyPosition = (userId: string, keyId: string) =>
  peekPosition(verifyPositionName(userId), keyId) !== null;

/** The private rooms of the portal, archived ones included, and the server's time before the first was read. */
export const listRecoveryRooms = async () => {
  const rooms: TRecoveryKeyRoom[] = [];
  let readOn: string | undefined;
  let afterRoomId = 0;
  for (;;) {
    const page = await getRecoveryKeyRooms(afterRoomId);
    readOn ??= page.readOn;
    rooms.push(...page.rooms);
    if (!page.hasMore || page.rooms.length === 0) return { rooms, readOn };
    afterRoomId = page.rooms[page.rooms.length - 1].roomId;
  }
};

// Spec: private-rooms/encryption-core, "The check deletes nothing on its own"
async function verify(
  { session, userId, onProgress }: VerifyParams,
  keepsPosition: boolean,
): Promise<VerifyResult> {
  const name = verifyPositionName(userId);
  const saved = keepsPosition ? readPosition(name, session.keyId) : null;
  const counts: VerifyCounts = {
    good: saved?.good ?? 0,
    unchecked: saved?.unchecked ?? 0,
    bad: saved?.bad ?? [],
  };
  let incomplete = saved?.incomplete ?? false;

  const { rooms, readOn } = await listRecoveryRooms();
  rooms.sort((a, b) => a.roomId - b.roomId);
  // Spec: private-rooms/encryption-core, "The time of the check is written only after a full pass"
  const startedOn = saved?.startedOn ?? readOn;
  let end: VerifyPosition = {
    ...counts,
    keyId: session.keyId,
    roomId: saved?.roomId ?? 0,
    afterFileId: saved?.afterFileId ?? 0,
    incomplete,
    startedOn,
    savedAt: Date.now(),
  };
  let roomsDone = 0;
  const report = () => onProgress?.({ ...counts, roomsDone, roomsTotal: rooms.length });
  const stopped = (): VerifyResult => ({ ...counts, complete: false, stopped: true });

  for (const room of rooms) {
    if (!session.isOpen) return stopped();
    // Spec: private-rooms/encryption-core, "An interrupted check goes on from where it stopped"
    if (saved && room.roomId < saved.roomId) {
      roomsDone += 1;
      continue;
    }
    let afterFileId = saved && room.roomId === saved.roomId ? saved.afterFileId : 0;
    let hasMore = true;
    while (hasMore) {
      if (!session.isOpen) return stopped();
      let page;
      try {
        // Spec: private-rooms/encryption-core, "Key replaced while the check reads"
        page = await getRecoveryKeyRoomWraps(room.roomId, afterFileId, undefined, session.keyId);
      } catch {
        incomplete = true;
        break;
      }
      if (!session.isOpen) return stopped();
      let headers: Map<number, Uint8Array>;
      try {
        headers = await readRecoveryHeaders(
          room.roomId,
          page.wraps.map((wrap) => wrap.fileId),
          session.keyId,
        );
      } catch {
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
              header,
            });
          } catch {
            if (!session.isOpen) return stopped();
          }
        }
        if (outcome === "good") counts.good += 1;
        else if (outcome === "bad")
          counts.bad.push({
            roomId: room.roomId,
            fileId: wrap.fileId,
            makerId: wrap.makerId,
            digest: await digestOf(wrap.privateKeyEnc),
          });
        else counts.unchecked += 1;
      }
      hasMore = page.hasMore && page.wraps.length > 0;
      afterFileId = page.wraps[page.wraps.length - 1]?.fileId ?? afterFileId;
      end = { ...end, ...counts, roomId: room.roomId, afterFileId, incomplete, savedAt: Date.now() };
      if (keepsPosition) savePosition(name, end);
      report();
    }
    roomsDone += 1;
    report();
  }

  if (!session.isOpen) return stopped();
  const result: VerifyResult = { ...counts, complete: !incomplete, stopped: false };
  if (result.complete) {
    result.end = end;
    if (result.bad.length === 0) Object.assign(result, await recordTime(end));
  }
  if (keepsPosition && !result.timeNotSaved) localStorage.removeItem(name);
  return result;
}

const recordTime = async ({ keyId, startedOn }: VerifyPosition): Promise<RecordedTime> => {
  try {
    return { verifiedOn: (await setRecoveryKeyVerified(keyId, startedOn)).verifiedOn };
  } catch (error) {
    if (answerOf(error)?.status !== 409) return { timeNotSaved: true };
    announceSettingsStale();
    return {};
  }
};

/** Records the time of a complete check after every damaged entry it found was deleted. */
// Spec: private-rooms/encryption-core, "The time of the check is written only after a full pass"
export async function recordCleanedCheck(userId: string, end: VerifyPosition): Promise<RecordedTime> {
  const recorded = await recordTime(end);
  if (recorded.timeNotSaved) {
    await withPosition(userId, async (keepsPosition) => {
      if (keepsPosition)
        savePosition(verifyPositionName(userId), { ...end, bad: [], savedAt: Date.now() });
    });
  }
  return recorded;
}

export type DeleteBadResult = {
  deleted: number;
  /** The bad entries still stored: those of a refused room or after a refused password. */
  left: VerifyBadEntry[];
  /** The server refused the password: the deletion stopped there. */
  passwordRefused: boolean;
  /** The server blocks the attempts of the caller's password: the deletion stopped there. */
  passwordBlocked: boolean;
};

/** The entries among `bad`, ascending by file, that are stored as the check read them. */
// Spec: private-rooms/encryption-core, "Entry stored again since the check"
async function stillStored(roomId: number, bad: VerifyBadEntry[]): Promise<VerifyBadEntry[]> {
  const digests = new Map(bad.map((entry) => [entry.fileId, entry.digest]));
  const lastFileId = bad[bad.length - 1].fileId;
  const same = new Set<number>();
  let afterFileId = bad[0].fileId - 1;
  let hasMore = true;
  while (hasMore && afterFileId < lastFileId) {
    const page = await getRecoveryKeyRoomWraps(roomId, afterFileId);
    for (const wrap of page.wraps) {
      const digest = digests.get(wrap.fileId);
      if (digest && digest === (await digestOf(wrap.privateKeyEnc))) same.add(wrap.fileId);
    }
    hasMore = page.hasMore && page.wraps.length > 0;
    afterFileId = page.wraps[page.wraps.length - 1]?.fileId ?? afterFileId;
  }
  return bad.filter((entry) => same.has(entry.fileId));
}

// Spec: private-rooms/encryption-core, "The check deletes nothing on its own"
export async function deleteBadRecoveryWraps(params: {
  /** The recovery key the check was made for. */
  keyId: string;
  bad: ReadonlyArray<VerifyBadEntry>;
  passwordHash: string;
}): Promise<DeleteBadResult> {
  const { keyId, bad, passwordHash } = params;
  if (!passwordHash) {
    return { deleted: 0, left: [...bad], passwordRefused: false, passwordBlocked: false };
  }

  const byRoom = new Map<number, VerifyBadEntry[]>();
  for (const entry of bad) {
    const entries = byRoom.get(entry.roomId);
    if (entries) entries.push(entry);
    else byRoom.set(entry.roomId, [entry]);
  }
  let deleted = 0;
  const settled = new Set<number>();
  const leftOf = () => bad.filter((entry) => !settled.has(entry.fileId));
  for (const [roomId, entries] of Array.from(byRoom).sort(([a], [b]) => a - b)) {
    entries.sort((a, b) => a.fileId - b.fileId);
    for (let i = 0; i < entries.length; i += DELETE_BATCH) {
      try {
        const batch = entries.slice(i, i + DELETE_BATCH);
        const stored = (await stillStored(roomId, batch)).map((entry) => entry.fileId);
        if (stored.length > 0) {
          const answer = await deleteRecoveryKeyWraps(roomId, keyId, stored, passwordHash);
          deleted += answer.fileIds.length;
        }
        batch.forEach((entry) => settled.add(entry.fileId));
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
