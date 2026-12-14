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

// The client part of the load measurement of the recovery key (design.md of
// private-rooms-recovery-key-coverage, "Load measurement"). Nothing of the
// product imports this module; the transport is given by the caller, so the
// same steps run against the mocks and against a stand.

import { wrapDekForRecoveryKey } from "../../encryption/hpke";
import {
  type RoomMemberPublicKey,
  unwrapDekForCurrentUser,
} from "../../encryption/room-file-access";
import type { IdentityKeyPair, ServerAccessKeyDto } from "../../encryption/types";
import type {
  TFileKeysBatchWritten,
  TOwnFileKeysBatch,
} from "../../../api/files/types";
import type { TRecoveryKeyMissingFiles } from "../../../api/privacy/types";

/** The four requests of one page of the pass. */
export type PassTransport = {
  report: (
    roomId: number,
    afterFileId: number,
    count: number,
  ) => Promise<TRecoveryKeyMissingFiles>;
  roomKeys: (roomId: number) => Promise<RoomMemberPublicKey[]>;
  readOwn: (fileIds: number[]) => Promise<TOwnFileKeysBatch[]>;
  write: (
    items: Array<{ fileId: number; keys: ServerAccessKeyDto[] }>,
  ) => Promise<TFileKeysBatchWritten[]>;
};

export type PassCaller = { userId: string; identity: IdentityKeyPair };
export type PassKey = { id: string; publicKey: Uint8Array };

const since = (start: number) => Math.round(performance.now() - start);

/** Opens the caller's own entry of each file and wraps its key for the recovery key. */
async function wrapForKey(
  own: TOwnFileKeysBatch[],
  roomMemberKeys: RoomMemberPublicKey[],
  caller: PassCaller,
  key: PassKey,
) {
  let unwrapMs = 0;
  let wrapMs = 0;
  const items: Array<{ fileId: number; keys: ServerAccessKeyDto[] }> = [];
  for (const file of own) {
    if (!file.fileKeys?.length) continue;
    let start = performance.now();
    const dek = await unwrapDekForCurrentUser({
      fileKeys: file.fileKeys,
      roomMemberKeys,
      currentUserId: caller.userId,
      currentIdentity: caller.identity,
      fileId: file.fileId,
    });
    unwrapMs += performance.now() - start;
    start = performance.now();
    const privateKeyEnc = await wrapDekForRecoveryKey({
      dek,
      makerUserId: caller.userId,
      recoveryPublicKey: key.publicKey,
      recoveryKeyId: key.id,
      fileId: file.fileId,
    });
    wrapMs += performance.now() - start;
    dek.fill(0);
    items.push({
      fileId: file.fileId,
      keys: [{ userId: key.id, publicKeyId: key.id, privateKeyEnc }],
    });
  }
  return { items, unwrapMs: Math.round(unwrapMs), wrapMs: Math.round(wrapMs) };
}

/**
 * Measures 1 and 2: one page of a room from the report to the write, with the
 * time of each request and of the work in the browser.
 */
export async function measurePage(
  api: PassTransport,
  caller: PassCaller,
  key: PassKey,
  roomId: number,
  batch: number,
  afterFileId = 0,
) {
  let start = performance.now();
  const page = await api.report(roomId, afterFileId, batch);
  const reportMs = since(start);

  start = performance.now();
  const roomMemberKeys = await api.roomKeys(roomId);
  const own = page.fileIds.length > 0 ? await api.readOwn(page.fileIds) : [];
  const readMs = since(start);

  const { items, unwrapMs, wrapMs } = await wrapForKey(
    own,
    roomMemberKeys,
    caller,
    key,
  );

  start = performance.now();
  const written = items.length > 0 ? await api.write(items) : [];
  const writeMs = since(start);

  return {
    files: items.length,
    refused: written.filter((item) => item.error).length,
    hasMore: page.hasMore,
    reportMs,
    readMs,
    unwrapMs,
    wrapMs,
    writeMs,
  };
}

/** Measure 3: several runs at once, such as several users or the rooms of one user. */
export async function measureTogether(runs: Array<() => Promise<unknown>>) {
  const start = performance.now();
  await Promise.all(runs.map((run) => run()));
  return { runs: runs.length, wallMs: since(start) };
}

/**
 * Measure 4: the longest time the page could not run a timer while `work`
 * ran, a stand-in for how long the interface stops answering.
 */
export async function measureStall(work: () => Promise<unknown>) {
  let longestMs = 0;
  let last = performance.now();
  let ticking = true;
  const tick = () => {
    const now = performance.now();
    longestMs = Math.max(longestMs, now - last);
    last = now;
    if (ticking) setTimeout(tick, 0);
  };
  setTimeout(tick, 0);
  await work();
  ticking = false;
  return { longestStallMs: Math.round(longestMs) };
}
