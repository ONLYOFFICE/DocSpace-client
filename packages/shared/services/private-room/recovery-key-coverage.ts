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
import { getRooms } from "../../api/rooms";
import RoomsFilter from "../../api/rooms/filter";
import { RoomSearchArea } from "../../enums";
import { wipeDek } from "../encryption/file-keys";
import { checkFileKey, headerNameOf } from "../encryption/header-check";
import { inspectWrap, wrapDekForRecoveryKey } from "../encryption/hpke";
import {
  type RoomMemberPublicKey,
  unwrapDekForCurrentUser,
} from "../encryption/room-file-access";
import {
  getRecoveryKeyTrustState,
  getTrustedRecoveryKey,
  noteRecoveryKeySkipped,
  sameKey,
  sameKeyId,
  type SeenRecoveryKey,
} from "../encryption/recovery-key-trust";
import { SecretStorage } from "../encryption/secret-storage";
import type { IdentityKeyPair } from "../encryption/types";
import { base64ToArrayBuffer } from "../encryption/utils";
import { fetchHeaderBytes, forEachHeader } from "./encrypted-filename-recovery";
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
  stopped?: "locked" | "key-changed" | "not-allowed" | "write-refused";
};

// The pass asks nothing: a changed key of a member leaves the file as it is.
const refuseKeyChange = async () => "refuse" as const;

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

/** An entry the caller wrote is trusted; the key of any other has to open the name in the header of the file. */
// Spec: private-rooms/encryption-core, "Existing files are covered by a pass in the background"
async function fitsFile(
  file: TOwnFileKeysBatch,
  dek: Uint8Array,
  userId: string,
): Promise<boolean> {
  const entry = file.fileKeys?.find((k) => String(k.userId) === userId);
  if (entry && inspectWrap(entry.privateKeyEnc).senderUserId === userId) return true;
  const header = file.viewUrl ? await fetchHeaderBytes(file.viewUrl) : null;
  return (await checkFileKey(dek, headerNameOf(header ?? undefined))) === "good";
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
  /** Called after each write with the files it covered. */
  onCovered?: (count: number) => void,
): Promise<RoomCoverage> {
  const result: RoomCoverage = { covered: 0, refused: 0, failed: 0 };
  let roomKeys: RoomMemberPublicKey[] | undefined;
  const recoveryPublicKey = new Uint8Array(base64ToArrayBuffer(key.publicKey));
  const notStored: number[] = [];

  /** The key is still the trusted one, the record was read and existing files are allowed. */
  // Spec: private-rooms/encryption-core, "The pass asks for the decision before every batch"
  const stillAllowed = () => {
    if (!sameKey(getTrustedRecoveryKey(), key)) {
      // A lock of the personal key ends the trust too, with the key unchanged.
      result.stopped = SecretStorage.getCached(userId) ? "key-changed" : "locked";
      return false;
    }
    const { recordRead, decision } = getRecoveryKeyTrustState();
    if (!recordRead || decision !== "allowed") {
      result.stopped = "not-allowed";
      return false;
    }
    return true;
  };

  /** One read and one write; false when the run must stop. */
  const coverBatch = async (fileIds: number[], lastTry: boolean) => {
    if (!stillAllowed()) return false;
    // Spec: private-rooms/encryption-core, "The pass takes the personal key anew for every batch"
    const identity = SecretStorage.getCached(userId);
    if (!identity) {
      result.stopped = "locked";
      return false;
    }
    // Most rooms have nothing to cover, so the keys of the members wait for the first batch.
    const memberKeys = (roomKeys ??= (await loadRoomMemberKeys(roomId)).list);
    const own = await getOwnFileEncryptionKeysBatch(fileIds);
    const items: Parameters<typeof setFileEncryptionKeysBatch>[0] = [];
    await forEachHeader(own, async (file) => {
      if (!file.fileKeys?.length) return;
      const dek = await openOwnEntry(file, roomId, memberKeys, userId, identity);
      if (!dek) return;
      try {
        if (!(await fitsFile(file, dek, userId))) return;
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
    });
    items.sort((a, b) => a.fileId - b.fileId);
    if (!stillAllowed()) return false;
    if (items.length === 0) return true;
    let written: Awaited<ReturnType<typeof setFileEncryptionKeysBatch>>;
    try {
      written = await setFileEncryptionKeysBatch(items);
    } catch {
      // A write refused as a whole ends the run.
      result.stopped = "write-refused";
      return false;
    }
    const coveredBefore = result.covered;
    // A key replaced during the write is named among the skipped: not covered.
    for (const item of written) {
      if (item.skippedUserIds?.some((id) => sameKeyId(id, key.id))) continue;
      if (!item.error) result.covered += 1;
      else if (item.error.statusCode < 500) result.refused += 1;
      else if (lastTry) result.failed += 1;
      else notStored.push(item.fileId);
    }
    if (result.covered > coveredBefore) {
      onCovered?.(result.covered - coveredBefore);
    }
    if (noteRecoveryKeySkipped(written.flatMap((item) => item.skippedUserIds ?? []), key.id)) {
      result.stopped = "key-changed";
      return false;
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
    const last = page.fileIds[page.fileIds.length - 1];
    // A page that does not move on ends the room.
    if (last === undefined || last <= afterFileId) break;
    if (!(await inBatches(page.fileIds, false))) return result;
    if (!page.hasMore) break;
    afterFileId = last;
  }
  // A file the server could not store is sent once more, then waits.
  await inBatches(notStored, true);
  return result;
}

/** The lock that lets one tab of the user run the pass; the SDK shares it. */
export const COVERAGE_LOCK_PREFIX = "docspace-recovery-coverage-";
const ROOMS_PAGE_SIZE = 100;

export type PassProgress = {
  roomsDone: number;
  roomsTotal: number;
  /** Files covered so far in this run. */
  covered: number;
};

export type PassOutcome =
  | "done"
  /** The end was reached, but a room could not be read or a file was refused or not stored. */
  | "partly"
  /** Another tab of the user runs the pass. */
  | "busy"
  /** The browser has no lock shared by tabs: no pass runs. */
  | "no-lock"
  | "locked"
  | "key-changed"
  /** No trusted key, no record read, or existing files not allowed, at the start or since. */
  | "not-allowed"
  /** The server refused a batch write as a whole. */
  | "write-refused";

/**
 * The rooms of the Private section the user may create in. The section lists
 * no archived room, and a room without the create right is never named.
 */
export async function listRoomsToCover(): Promise<number[]> {
  const ids: number[] = [];
  for (let page = 0; ; page += 1) {
    const filter = RoomsFilter.getDefault(undefined, RoomSearchArea.PrivateRooms);
    filter.page = page;
    filter.pageCount = ROOMS_PAGE_SIZE;
    const data = await getRooms(filter);
    for (const room of data.folders) {
      if (room.security?.Create) ids.push(room.id);
    }
    const loaded = page * ROOMS_PAGE_SIZE + data.folders.length;
    if (data.folders.length === 0 || loaded >= data.total) break;
  }
  return ids;
}

/**
 * The pass over the user's private rooms, in one tab at a time. It runs only
 * with a trusted key, a record read and existing files allowed; it takes the
 * personal key from its cache for every batch and never asks to unlock or
 * holds the auto-lock, so a lock stops it at the boundary of a batch.
 * Spec: private-rooms/encryption-core, "One tab runs the pass at a time"
 */
export async function runRecoveryKeyPass(
  userId: string,
  onProgress?: (progress: PassProgress) => void,
  /** The rooms to cover, as the SDK gives its open room; else the Private section. */
  roomIds?: number[],
): Promise<PassOutcome> {
  const key = getTrustedRecoveryKey();
  const state = getRecoveryKeyTrustState();
  if (!key || !state.recordRead || state.decision !== "allowed") {
    return SecretStorage.getCached(userId) ? "not-allowed" : "locked";
  }
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (!locks) return "no-lock";

  return locks.request(
    COVERAGE_LOCK_PREFIX + userId,
    { ifAvailable: true },
    async (lock): Promise<PassOutcome> => {
      if (!lock) return "busy";
      const rooms = roomIds ?? (await listRoomsToCover());
      let covered = 0;
      let isPartly = false;
      for (let i = 0; i < rooms.length; i += 1) {
        let result: RoomCoverage | null = null;
        try {
          result = await coverRoomForRecoveryKey(rooms[i], key, userId, (count) => {
            covered += count;
            onProgress?.({ roomsDone: i, roomsTotal: rooms.length, covered });
          });
        } catch {
          // A room that cannot be read waits for the next run.
        }
        if (!result || result.failed > 0 || result.refused > 0) isPartly = true;
        onProgress?.({ roomsDone: i + 1, roomsTotal: rooms.length, covered });
        if (result?.stopped) return result.stopped;
      }
      return isPartly ? "partly" : "done";
    },
  );
}
