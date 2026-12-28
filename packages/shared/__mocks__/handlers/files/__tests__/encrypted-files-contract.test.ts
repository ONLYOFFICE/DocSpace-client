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

// CONTRACT TESTS — lock the encrypted-files mock to the server's actual
// behavior. Same purpose as privacyroom/__tests__/contract.test.ts; see that
// file's preamble for the rationale.

import { File as NodeFile } from "node:buffer";

import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
} from "vitest";

import { setupServer } from "../../../e2e/msw-compat";
import {
  encryptedFilesHandlers,
  type EncryptedFilesHandlerHandle,
} from "../encryptedFiles";
import { privateRoomListHandler } from "../privateRoomList";
import { BASE_URL, API_PREFIX } from "../../../e2e/utils";
import { wrapDEK, wrapDekForRecoveryKey } from "../../../../services/encryption/hpke";
import { generateIdentityKeyPair } from "../../../../services/encryption/identity";

const PORT = "3200";
const ROOM_ID = 9100;
const ARCHIVED_ROOM_ID = 9200;
const ARCHIVED_FOLDER_ID = 9201;
const MOVING_ROOM_ID = 9300;
const MOVING_FOLDER_ID = 9301;
const OPENEDIT_ROOM_ID = 9400;
const OPENEDIT_FILE_ID = 9401;
const ORDINARY_ROOM_ID = 9600;
const ORDINARY_FILE_ID = 9601;
const ALICE_ID = "11111111-1111-1111-1111-111111111111";
const BOB_ID = "22222222-2222-2222-2222-222222222222";
/** A name the client generates for an encrypted upload. */
const OPAQUE_NAME = "0f8fad5b-d9cb-469f-a165-70867728950e.bin";

const OPENEDIT_URL = (fileId: number, query = "") =>
  `${BASE_URL}:${PORT}/${API_PREFIX}/files/file/${fileId}/openedit${query}`;

const ALICE_CALLER_KEY = {
  id: "aaaaaaaa-0000-0000-0000-000000000001",
  userId: ALICE_ID,
  publicKey: "PK-ALICE",
  privateKeyEnc: "ENC-SK-ALICE",
  date: "2026-01-01T00:00:00",
  cryptoEngineId: "{DC522726-5E0E-43E5-AA02-8EA156BECBC5}",
};

const FILE_ACCESS_URL = (fileId: number) =>
  `${BASE_URL}:${PORT}/${API_PREFIX}/files/${fileId}/access`;

const PUBLIC_KEYS_URL = (fileId: number) =>
  `${BASE_URL}:${PORT}/${API_PREFIX}/files/file/${fileId}/publickeys`;

const handle: { current: EncryptedFilesHandlerHandle | null } = {
  current: null,
};
const archivedHandle: { current: EncryptedFilesHandlerHandle | null } = {
  current: null,
};
const movingHandle: { current: EncryptedFilesHandlerHandle | null } = {
  current: null,
};

const server = setupServer(
  ...encryptedFilesHandlers(PORT, {
    roomId: OPENEDIT_ROOM_ID,
    ownerId: ALICE_ID,
    currentUserId: ALICE_ID,
    callerKeys: [ALICE_CALLER_KEY],
    initialFiles: [
      {
        id: OPENEDIT_FILE_ID,
        title: "Contract.docx",
        serverTitle: "a1b2c3d4e5f6.docx",
        encrypted: true,
        fileKeys: [
          { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "wrapA" },
        ],
      },
    ],
    withOtherRooms: true,
  }),
  ...encryptedFilesHandlers(PORT, {
    roomId: ORDINARY_ROOM_ID,
    ownerId: ALICE_ID,
    currentUserId: ALICE_ID,
    isPrivate: false,
    initialFiles: [
      { id: ORDINARY_FILE_ID, title: "Plain.docx", encrypted: false },
    ],
    withOtherRooms: true,
  }),
  ...encryptedFilesHandlers(PORT, {
    roomId: MOVING_ROOM_ID,
    ownerId: ALICE_ID,
    currentUserId: ALICE_ID,
    folders: [{ id: MOVING_FOLDER_ID, title: "Drafts" }],
    withOtherRooms: true,
    handle: movingHandle,
  }),
  ...encryptedFilesHandlers(PORT, {
    roomId: ROOM_ID,
    ownerId: ALICE_ID,
    currentUserId: ALICE_ID,
    handle,
  }),
  privateRoomListHandler(PORT, { roomId: ROOM_ID }),
  ...encryptedFilesHandlers(PORT, {
    roomId: ARCHIVED_ROOM_ID,
    ownerId: ALICE_ID,
    currentUserId: ALICE_ID,
    archived: true,
    folders: [{ id: ARCHIVED_FOLDER_ID, title: "Reports" }],
    handle: archivedHandle,
  }),
);

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});

afterAll(() => server.close());

beforeEach(() => {
  handle.current?.reset();
  archivedHandle.current?.reset();
  movingHandle.current?.reset();
});

describe("encryptedFiles mock — GET /files/{fileId}/access (mirrors FilesController.GetEncryptionInfoAsync)", () => {
  it("returns only the caller's entry, as FileKeysDto, and leaves userKeys out when the caller's keys are not given", async () => {
    handle.current!.setFiles([
      {
        id: 1,
        title: "doc.txt",
        encrypted: true,
        fileKeys: [
          { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "wrapA" },
          { userId: BOB_ID, publicKeyId: "bob-pk", privateKeyEnc: "wrapB" },
        ],
      },
    ]);
    handle.current!.setRoomUserKeys([
      {
        id: "alice-pk",
        userId: ALICE_ID,
        publicKey: "PK-ALICE",
        privateKeyEnc: "",
        date: "2026-01-01T00:00:00.000Z",
        cryptoEngineId: "",
      },
    ]);

    const res = await fetch(FILE_ACCESS_URL(1));
    const body = (await res.json()) as {
      response: {
        userKeys?: unknown;
        fileKeys: Array<Record<string, unknown>>;
      };
    };

    expect(body.response).not.toHaveProperty("userKeys");
    expect(body.response.fileKeys).toHaveLength(1);
    expect(body.response.fileKeys[0]).toMatchObject({
      userId: ALICE_ID,
      publicKeyId: "alice-pk",
      privateKeyEnc: "wrapA",
      tenantId: 1,
      fileId: 1,
    });
    expect(typeof body.response.fileKeys[0].createOn).toBe("string");
  });

  it("answers 403 for an unknown file", async () => {
    const res = await fetch(FILE_ACCESS_URL(99999));
    expect(res.status).toBe(403);
  });
});

describe("encryptedFiles mock — PUT /files/{fileId}/access (mirrors FilesController.SetEncryptionInfoAsync)", () => {
  it("replaces fileKeys with the supplied list (array body)", async () => {
    handle.current!.setFiles([
      {
        id: 2,
        title: "x.txt",
        encrypted: true,
        fileKeys: [
          { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "old" },
        ],
      },
    ]);

    const newKeys = [
      { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "newA" },
      { userId: BOB_ID, publicKeyId: "bob-pk", privateKeyEnc: "newB" },
    ];

    const res = await fetch(FILE_ACCESS_URL(2), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newKeys),
    });

    expect(res.status).toBe(200);
    expect((await res.json()).response).toEqual({
      skippedUserIds: [],
      alreadyWrittenUserIds: [],
      refusedUserIds: [],
    });
    expect(handle.current!.getFile(2).fileKeys).toEqual(newKeys);
  });

  it("Listed user cannot read the file", async () => {
    const STRANGER_ID = "33333333-3333-3333-3333-333333333333";
    handle.current!.setUnreadableUsers([STRANGER_ID]);
    for (const order of [
      [ALICE_ID, STRANGER_ID],
      [STRANGER_ID, ALICE_ID],
    ]) {
      handle.current!.setFiles([
        { id: 6, title: "w.txt", encrypted: true, fileKeys: [] },
      ]);

      const res = await fetch(FILE_ACCESS_URL(6), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          order.map((userId) => ({
            userId,
            publicKeyId: `${userId}-pk`,
            privateKeyEnc: "wrap",
          })),
        ),
      });

      expect(res.status).toBe(200);
      expect((await res.json()).response).toEqual({
        skippedUserIds: [STRANGER_ID],
        alreadyWrittenUserIds: [],
        refusedUserIds: [],
      });
      expect(handle.current!.getFile(6).fileKeys).toEqual([
        { userId: ALICE_ID, publicKeyId: `${ALICE_ID}-pk`, privateKeyEnc: "wrap" },
      ]);
    }
  });

  it("Every listed user skipped", async () => {
    const STRANGER_ID = "33333333-3333-3333-3333-333333333333";
    handle.current!.setUnreadableUsers([STRANGER_ID]);
    handle.current!.setFiles([
      {
        id: 7,
        title: "v.txt",
        encrypted: true,
        fileKeys: [
          { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "a" },
        ],
      },
    ]);

    const res = await fetch(FILE_ACCESS_URL(7), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([
        { userId: STRANGER_ID, publicKeyId: "s-pk", privateKeyEnc: "wrap" },
      ]),
    });

    expect(res.status).toBe(200);
    expect((await res.json()).response).toEqual({
      skippedUserIds: [STRANGER_ID],
      alreadyWrittenUserIds: [],
      refusedUserIds: [],
    });
    expect(handle.current!.getFile(7).fileKeys).toEqual([
      { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "a" },
    ]);
  });

  it("keeps the entry of a user the write does not list", async () => {
    handle.current!.setFiles([
      {
        id: 5,
        title: "z.txt",
        encrypted: true,
        fileKeys: [
          { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "a" },
          { userId: BOB_ID, publicKeyId: "bob-pk", privateKeyEnc: "b" },
        ],
      },
    ]);

    await fetch(FILE_ACCESS_URL(5), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([
        { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "a2" },
      ]),
    });

    expect(handle.current!.getFile(5).fileKeys).toEqual([
      { userId: BOB_ID, publicKeyId: "bob-pk", privateKeyEnc: "b" },
      { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "a2" },
    ]);
  });

  it("answers 403 for an unknown file", async () => {
    const res = await fetch(FILE_ACCESS_URL(99999), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([]),
    });
    expect(res.status).toBe(403);
  });

  it("answers 400 for a body that is not an array", async () => {
    handle.current!.setFiles([
      { id: 3, title: "y.txt", encrypted: true, fileKeys: [] },
    ]);

    const res = await fetch(FILE_ACCESS_URL(3), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        keys: [{ userId: ALICE_ID, publicKeyId: "pk", privateKeyEnc: "enc" }],
      }),
    });

    expect(res.status).toBe(400);
    expect(handle.current!.getFile(3).fileKeys).toEqual([]);
  });
});

describe("encryptedFiles mock — the replacement of a stored entry (mirrors FileStorageService.StoreAcceptedFileKeysAsync, FileKeyReplaceRule.MayReplace)", () => {
  const entry = (userId: string, publicKeyId: string, privateKeyEnc: string) => ({
    userId,
    publicKeyId,
    privateKeyEnc,
  });
  const memberKey = (userId: string, id: string) => ({
    id,
    userId,
    publicKey: `${id}-public`,
    privateKeyEnc: "",
    date: "2026-12-16T00:00:00Z",
    cryptoEngineId: "",
  });
  const put = async (keys: unknown[]) => {
    const res = await fetch(FILE_ACCESS_URL(12), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(keys),
    });
    return { status: res.status, body: await res.json() };
  };

  beforeEach(() => {
    handle.current!.setFiles([
      {
        id: 12,
        title: "s.docx",
        encrypted: true,
        fileKeys: [
          entry(ALICE_ID, "alice-pk", "alice-old"),
          entry(BOB_ID, "bob-pk", "bob-old"),
        ],
      },
    ]);
    handle.current!.setRoomUserKeys([
      memberKey(ALICE_ID, "alice-pk"),
      memberKey(BOB_ID, "bob-pk"),
    ]);
    handle.current!.setRoomAccessManagers([ALICE_ID]);
    handle.current!.setCurrentUserId(BOB_ID);
  });

  it("Own entry replaced (FileKeyReplaceRule.MayReplace, the caller's own entry)", async () => {
    const { status, body } = await put([entry(BOB_ID, "bob-pk", "bob-new")]);

    expect(status).toBe(200);
    expect(body.response.refusedUserIds).toEqual([]);
    expect(handle.current!.getFile(12).fileKeys).toContainEqual(
      entry(BOB_ID, "bob-pk", "bob-new"),
    );
  });

  it("Member without the right to add content (FileStorageService.SetEncryptionInfoAsync, CanCreateAsync)", async () => {
    handle.current!.setCallerMayCreate(false);

    const { status } = await put([entry(BOB_ID, "bob-pk", "bob-new")]);

    expect(status).toBe(403);
    expect(handle.current!.getFile(12).fileKeys).toContainEqual(
      entry(BOB_ID, "bob-pk", "bob-old"),
    );
  });

  it("Another member's entry (FileKeyReplaceRule.MayReplace, a key the recipient still holds)", async () => {
    const { status, body } = await put([
      entry(ALICE_ID, "alice-pk", "alice-new"),
      entry(BOB_ID, "bob-pk", "bob-new"),
    ]);

    expect(status).toBe(200);
    expect(body.response).toEqual({
      skippedUserIds: [],
      alreadyWrittenUserIds: [],
      refusedUserIds: [ALICE_ID],
    });
    expect(handle.current!.getFile(12).fileKeys).toEqual([
      entry(ALICE_ID, "alice-pk", "alice-old"),
      entry(BOB_ID, "bob-pk", "bob-new"),
    ]);

    handle.current!.setRoomUserKeys([
      memberKey(ALICE_ID, "alice-pk-2"),
      memberKey(BOB_ID, "bob-pk"),
    ]);
    const former = await put([entry(ALICE_ID, "alice-pk-2", "alice-new")]);
    expect(former.body.response.refusedUserIds).toEqual([]);

    handle.current!.setCurrentUserId(ALICE_ID);
    const managed = await put([entry(BOB_ID, "bob-pk", "bob-by-manager")]);
    expect(managed.body.response.refusedUserIds).toEqual([]);
  });

  it("Recipient named twice (FileStorageService.SetEncryptionInfoAsync, ArgumentException)", async () => {
    const { status } = await put([
      entry(BOB_ID, "bob-pk", "one"),
      entry(BOB_ID, "bob-pk", "two"),
    ]);

    expect(status).toBe(400);
    expect(handle.current!.getFile(12).fileKeys).toContainEqual(
      entry(BOB_ID, "bob-pk", "bob-old"),
    );
  });
});

describe("encryptedFiles mock — the entry of the recovery key (mirrors FileStorageService.SetEncryptionInfoAsync, RecoveryKeyManager.IsWrapOf)", () => {
  const KEY_ID = "44444444-4444-4444-8444-444444444444";
  const member = (userId: string, wrap = `wrap-${userId}`) => ({
    userId,
    publicKeyId: `${userId}-pk`,
    privateKeyEnc: wrap,
  });
  const recoveryEntry = (privateKeyEnc: string) => ({
    userId: KEY_ID,
    publicKeyId: KEY_ID,
    privateKeyEnc,
  });
  /** A version 3 wrap for the recovery key, made in the name of `makerUserId`. */
  const version3 = async (makerUserId = ALICE_ID) =>
    wrapDekForRecoveryKey({
      dek: new Uint8Array(32).fill(9),
      makerUserId,
      recoveryPublicKey: (await generateIdentityKeyPair()).publicKey,
      recoveryKeyId: KEY_ID,
      fileId: 40,
    });
  const put = async (keys: unknown[]) => {
    const res = await fetch(FILE_ACCESS_URL(40), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(keys),
    });
    return { status: res.status, body: await res.json() };
  };
  const stored = () => handle.current!.getFile(40).fileKeys;

  beforeEach(() => {
    handle.current!.setFiles([
      { id: 40, title: "r.docx", encrypted: true, fileKeys: [] },
    ]);
    handle.current!.setRecoveryKey({ id: KEY_ID, state: "active" });
  });

  it("First entry for the recovery key", async () => {
    const wrap = await version3();
    const { status, body } = await put([
      member(ALICE_ID),
      member(BOB_ID),
      recoveryEntry(wrap),
    ]);

    expect(status).toBe(200);
    expect(body.response).toEqual({
      skippedUserIds: [],
      alreadyWrittenUserIds: [],
      refusedUserIds: [],
    });
    expect(stored()).toEqual([
      member(ALICE_ID),
      member(BOB_ID),
      recoveryEntry(wrap),
    ]);
  });

  it("Key replaced during the write (RecoveryKeyManager.StoreWrapIfCurrentAsync)", async () => {
    const wrap = await version3();
    handle.current!.setRecoveryKey({
      id: "55555555-5555-4555-8555-555555555555",
      state: "active",
    });

    const { status, body } = await put([member(ALICE_ID), recoveryEntry(wrap)]);

    expect(status).toBe(200);
    expect(body.response).toEqual({
      skippedUserIds: [KEY_ID],
      alreadyWrittenUserIds: [],
      refusedUserIds: [],
    });
    expect(stored()).toEqual([member(ALICE_ID)]);
  });

  it("Entry already stored", async () => {
    const first = await version3();
    await put([recoveryEntry(first)]);

    const { status, body } = await put([
      member(BOB_ID, "new-bob"),
      recoveryEntry(await version3()),
    ]);

    expect(status).toBe(200);
    expect(body.response).toEqual({
      skippedUserIds: [],
      alreadyWrittenUserIds: [KEY_ID],
      refusedUserIds: [],
    });
    expect(stored()).toEqual([recoveryEntry(first), member(BOB_ID, "new-bob")]);
  });

  it("Two writes at once", async () => {
    const answers = await Promise.all([
      put([recoveryEntry(await version3())]),
      put([recoveryEntry(await version3())]),
    ]);

    expect(answers.map((a) => a.status)).toEqual([200, 200]);
    expect(
      answers.map((a) => a.body.response.alreadyWrittenUserIds).flat(),
    ).toEqual([KEY_ID]);
    expect(stored().filter((k) => k.userId === KEY_ID)).toHaveLength(1);
  });

  it("Value that is no version 3 wrap", async () => {
    const recipient = await generateIdentityKeyPair();
    const version2 = await wrapDEK({
      dek: new Uint8Array(32).fill(9),
      senderPrivateKey: recipient.privateKey,
      senderPublicKey: recipient.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: recipient.publicKey,
      recipientUserId: KEY_ID,
      fileId: 40,
    });
    const short = btoa(atob(await version3()).slice(0, 101));

    for (const value of [version2, short, "not base64!"]) {
      const { status } = await put([member(ALICE_ID), recoveryEntry(value)]);
      expect(status).toBe(400);
    }
    expect(stored()).toEqual([]);
  });

  it("Wrap that names another maker", async () => {
    const { status } = await put([
      member(ALICE_ID),
      recoveryEntry(await version3(BOB_ID)),
    ]);

    expect(status).toBe(400);
    expect(stored()).toEqual([]);
  });

  it("No active recovery key", async () => {
    const wrap = await version3();
    handle.current!.setRecoveryKey({ id: KEY_ID, state: "disabling" });
    const notActive = await put([member(ALICE_ID), recoveryEntry(wrap)]);

    handle.current!.setRecoveryKey(null);
    // Without a key the id names nobody, a recipient who cannot read the file.
    handle.current!.setUnreadableUsers([KEY_ID]);
    const none = await put([member(BOB_ID), recoveryEntry(wrap)]);

    for (const { status, body } of [notActive, none]) {
      expect(status).toBe(200);
      expect(body.response).toEqual({
        skippedUserIds: [KEY_ID],
        alreadyWrittenUserIds: [],
        refusedUserIds: [],
      });
    }
    expect(stored()).toEqual([member(ALICE_ID), member(BOB_ID)]);
  });

  it("Caller without create rights", async () => {
    handle.current!.setCallerMayCreate(false);

    const { status } = await put([recoveryEntry(await version3())]);

    expect(status).toBe(403);
    expect(stored()).toEqual([]);
  });

  it("Write that names members and links only", async () => {
    handle.current!.setFileKeys(40, [member(ALICE_ID, "old")]);

    const { body } = await put([member(ALICE_ID, "new")]);

    expect(body.response.alreadyWrittenUserIds).toEqual([]);
    expect(stored()).toEqual([member(ALICE_ID, "new")]);
  });

  it("Write that names the recovery key", async () => {
    const first = await version3();
    handle.current!.setFileKeys(40, [
      member(ALICE_ID, "old"),
      recoveryEntry(first),
    ]);

    const { body } = await put([
      member(ALICE_ID, "new"),
      recoveryEntry(await version3()),
    ]);

    expect(body.response.alreadyWrittenUserIds).toEqual([KEY_ID]);
    expect(stored()).toEqual([recoveryEntry(first), member(ALICE_ID, "new")]);
  });
});

describe("encryptedFiles mock — batch key routes (mirrors FilesControllerCommon.SetEncryptionInfoBatch and GetOwnEncryptionInfoBatch)", () => {
  const KEY_ID = "44444444-4444-4444-8444-444444444444";
  const BATCH_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/files/access`;
  const OWN_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/files/access/own`;
  const entry = (userId: string, wrap = `wrap-${userId}`) => ({
    userId,
    publicKeyId: `${userId}-pk`,
    privateKeyEnc: wrap,
  });
  const recoveryEntry = async () => ({
    userId: KEY_ID,
    publicKeyId: KEY_ID,
    privateKeyEnc: await wrapDekForRecoveryKey({
      dek: new Uint8Array(32).fill(5),
      makerUserId: ALICE_ID,
      recoveryPublicKey: (await generateIdentityKeyPair()).publicKey,
      recoveryKeyId: KEY_ID,
      fileId: 50,
    }),
  });
  const send = async (url: string, method: string, body: unknown) => {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };

  beforeEach(() => {
    handle.current!.setFiles([
      { id: 50, title: "a.docx", encrypted: true, fileKeys: [] },
      { id: 51, title: "b.docx", encrypted: true, fileKeys: [] },
    ]);
    movingHandle.current!.setFiles([
      { id: 60, title: "c.docx", encrypted: true, fileKeys: [] },
    ]);
  });

  afterEach(() => {
    movingHandle.current!.reset();
  });

  it("Files of several rooms", async () => {
    const { status, body } = await send(BATCH_URL, "PUT", [
      { fileId: 50, keys: [entry(ALICE_ID)] },
      { fileId: 60, keys: [entry(ALICE_ID), entry(BOB_ID)] },
    ]);

    expect(status).toBe(200);
    expect(body.response).toEqual([
      { fileId: 50, skippedUserIds: [], alreadyWrittenUserIds: [], refusedUserIds: [] },
      { fileId: 60, skippedUserIds: [], alreadyWrittenUserIds: [], refusedUserIds: [] },
    ]);
    expect(handle.current!.getFile(50).fileKeys).toEqual([entry(ALICE_ID)]);
    expect(movingHandle.current!.getFile(60).fileKeys).toEqual([
      entry(ALICE_ID),
      entry(BOB_ID),
    ]);
  });

  it("Every item names its refused recipients (FileKeysWrittenDto.RefusedUserIds, required)", async () => {
    movingHandle.current!.setCallerMayCreate(false);

    const { body } = await send(BATCH_URL, "PUT", [
      { fileId: 50, keys: [entry(ALICE_ID)] },
      { fileId: 60, keys: [entry(ALICE_ID)] },
      { fileId: 99999, keys: [entry(ALICE_ID)] },
    ]);

    for (const item of body.response as Array<{ refusedUserIds?: unknown }>) {
      expect(Array.isArray(item.refusedUserIds)).toBe(true);
    }
  });

  it("Empty entry among the keys (../server at 686d23adbd)", async () => {
    const batch = await send(BATCH_URL, "PUT", [
      { fileId: 50, keys: [entry(ALICE_ID)] },
      { fileId: 51, keys: [entry(ALICE_ID), null] },
    ]);
    const single = await send(BATCH_URL.replace("/access", "/50/access"), "PUT", [null]);

    expect([batch.status, single.status]).toEqual([400, 400]);
    expect(handle.current!.getFile(50).fileKeys).toEqual([]);
  });

  it("One file refused", async () => {
    movingHandle.current!.setCallerMayCreate(false);

    const { status, body } = await send(BATCH_URL, "PUT", [
      { fileId: 60, keys: [entry(ALICE_ID)] },
      { fileId: 50, keys: [entry(ALICE_ID)] },
      { fileId: 99999, keys: [entry(ALICE_ID)] },
    ]);

    expect(status).toBe(200);
    expect(body.response).toEqual([
      {
        fileId: 60,
        skippedUserIds: [],
        alreadyWrittenUserIds: [],
        refusedUserIds: [],
        error: { statusCode: 403, message: "Access denied" },
      },
      { fileId: 50, skippedUserIds: [], alreadyWrittenUserIds: [], refusedUserIds: [] },
      {
        fileId: 99999,
        skippedUserIds: [],
        alreadyWrittenUserIds: [],
        refusedUserIds: [],
        error: { statusCode: 403, message: "The required file was not found" },
      },
    ]);
    expect(movingHandle.current!.getFile(60).fileKeys).toEqual([]);
    expect(handle.current!.getFile(50).fileKeys).toEqual([entry(ALICE_ID)]);
  });

  it("Entry for the recovery key in a batch", async () => {
    handle.current!.setRecoveryKey({ id: KEY_ID, state: "active" });
    const first = await recoveryEntry();
    handle.current!.setFileKeys(50, [first]);

    const { body } = await send(BATCH_URL, "PUT", [
      { fileId: 50, keys: [entry(ALICE_ID), await recoveryEntry()] },
      { fileId: 51, keys: [{ ...(await recoveryEntry()), privateKeyEnc: "bad" }] },
    ]);

    expect(body.response).toEqual([
      { fileId: 50, skippedUserIds: [], alreadyWrittenUserIds: [KEY_ID], refusedUserIds: [] },
      {
        fileId: 51,
        skippedUserIds: [],
        alreadyWrittenUserIds: [],
        refusedUserIds: [],
        error: {
          statusCode: 400,
          message:
            "Value does not fall within the expected range. (Parameter 'privateKeyEnc')",
        },
      },
    ]);
    expect(handle.current!.getFile(50).fileKeys).toEqual([
      first,
      entry(ALICE_ID),
    ]);
    expect(handle.current!.getFile(51).fileKeys).toEqual([]);
  });

  it("File of a room that is not private (FileStorageService.SetEncryptionInfoAsync, InvalidOperationException)", async () => {
    const { body } = await send(BATCH_URL, "PUT", [
      { fileId: ORDINARY_FILE_ID, keys: [entry(ALICE_ID)] },
    ]);

    expect(body.response).toEqual([
      {
        fileId: ORDINARY_FILE_ID,
        skippedUserIds: [],
        alreadyWrittenUserIds: [],
        refusedUserIds: [],
        error: {
          statusCode: 403,
          message: "You don't have enough permission to perform the operation",
        },
      },
    ]);
  });

  it("Item without a file id", async () => {
    const { status, body } = await send(BATCH_URL, "PUT", [
      { keys: [entry(ALICE_ID)] },
      { fileId: 50, keys: [entry(ALICE_ID)] },
    ]);

    expect(status).toBe(200);
    expect(body.response).toEqual([
      {
        fileId: 0,
        skippedUserIds: [],
        alreadyWrittenUserIds: [],
        refusedUserIds: [],
        error: { statusCode: 403, message: "The required file was not found" },
      },
      { fileId: 50, skippedUserIds: [], alreadyWrittenUserIds: [], refusedUserIds: [] },
    ]);
    // Two of them name file 0 twice.
    expect(
      (await send(BATCH_URL, "PUT", [{ keys: [] }, { keys: [] }])).status,
    ).toBe(400);
  });

  it("Key id that is not the recovery key's (FileStorageService.SetEncryptionInfoAsync, ArgumentException)", async () => {
    handle.current!.setRecoveryKey({ id: KEY_ID, state: "active" });
    const refused = {
      statusCode: 400,
      message:
        "Value does not fall within the expected range. (Parameter 'publicKeyId')",
    };

    const { body } = await send(BATCH_URL, "PUT", [
      {
        fileId: 50,
        keys: [entry(ALICE_ID), { ...(await recoveryEntry()), publicKeyId: "other" }],
      },
      { fileId: 51, keys: [{ ...(await recoveryEntry()), publicKeyId: undefined }] },
    ]);
    const single = await send(FILE_ACCESS_URL(50), "PUT", [
      { ...(await recoveryEntry()), publicKeyId: ALICE_ID },
    ]);

    expect(body.response.map((item: { error?: unknown }) => item.error)).toEqual([
      refused,
      refused,
    ]);
    expect(single.status).toBe(400);
    expect(handle.current!.getFile(50).fileKeys).toEqual([]);
    expect(handle.current!.getFile(51).fileKeys).toEqual([]);
  });

  it("Too many entries for one file (FilesControllerCommon.BatchItemKeysLimit)", async () => {
    const keys = (count: number) =>
      Array.from({ length: count }, (_, i) =>
        entry(`00000000-0000-4000-8000-${String(i).padStart(12, "0")}`),
      );

    const { status, body } = await send(BATCH_URL, "PUT", [
      { fileId: 50, keys: keys(501) },
      { fileId: 51, keys: keys(500) },
    ]);

    expect(status).toBe(200);
    expect(body.response[0]).toEqual({
      fileId: 50,
      skippedUserIds: [],
      alreadyWrittenUserIds: [],
      refusedUserIds: [],
      error: {
        statusCode: 400,
        message:
          "Value does not fall within the expected range. (Parameter 'keys')",
      },
    });
    expect(body.response[1]).toEqual({
      fileId: 51,
      skippedUserIds: [],
      alreadyWrittenUserIds: [],
      refusedUserIds: [],
    });
    expect(handle.current!.getFile(50).fileKeys).toEqual([]);
    expect(handle.current!.getFile(51).fileKeys).toHaveLength(500);
  });

  it("Length of a file key (FileStorageService.MaxFileKeyLength, ../server at 069c29735e)", async () => {
    const refused = {
      statusCode: 400,
      message: "Value does not fall within the expected range. (Parameter 'privateKeyEnc')",
    };

    for (const wrap of ["", "k".repeat(4097)]) {
      const single = await send(FILE_ACCESS_URL(50), "PUT", [entry(ALICE_ID, wrap)]);
      expect(single.status).toBe(400);
      const { body } = await send(BATCH_URL, "PUT", [{ fileId: 50, keys: [entry(ALICE_ID, wrap)] }]);
      expect(body.response[0].error).toEqual(refused);
    }
    expect(handle.current!.getFile(50).fileKeys).toEqual([]);

    expect((await send(FILE_ACCESS_URL(50), "PUT", [entry(ALICE_ID, "k".repeat(4096))])).status).toBe(200);
  });

  it("Storage fails for one file (FilesControllerCommon.ItemFailedMessage)", async () => {
    handle.current!.setStoreFailure([50]);

    const { status, body } = await send(BATCH_URL, "PUT", [
      { fileId: 50, keys: [entry(ALICE_ID)] },
      { fileId: 51, keys: [entry(ALICE_ID)] },
    ]);
    const single = await send(FILE_ACCESS_URL(50), "PUT", [entry(ALICE_ID)]);

    expect(status).toBe(200);
    expect(body.response).toEqual([
      {
        fileId: 50,
        skippedUserIds: [],
        alreadyWrittenUserIds: [],
        refusedUserIds: [],
        error: {
          statusCode: 500,
          message: "The file keys could not be stored. Try again later.",
        },
      },
      { fileId: 51, skippedUserIds: [], alreadyWrittenUserIds: [], refusedUserIds: [] },
    ]);
    expect(single.status).toBe(500);
    expect(handle.current!.getFile(50).fileKeys).toEqual([]);
    expect(handle.current!.getFile(51).fileKeys).toEqual([entry(ALICE_ID)]);
  });

  it("Too many files (FilesControllerCommon.SetEncryptionInfoBatch, ArgumentException)", async () => {
    const items = Array.from({ length: 201 }, (_, i) => ({
      fileId: 1000 + i,
      keys: [],
    }));
    items[0] = { fileId: 50, keys: [entry(ALICE_ID)] as never[] };

    const { status, body } = await send(BATCH_URL, "PUT", items);

    expect(status).toBe(400);
    expect(body.error.message).toBe(
      "Value does not fall within the expected range. (Parameter 'inDto')",
    );
    expect(handle.current!.getFile(50).fileKeys).toEqual([]);
  });

  it("Too many entries in the whole call (FilesControllerCommon.BatchKeysLimit)", async () => {
    // 20 files with the 500 entries one item may carry make the 10,000 of a call.
    const items = Array.from({ length: 20 }, (_, i) => ({
      fileId: 1000 + i,
      keys: Array.from({ length: 500 }, () => entry(BOB_ID)),
    }));

    const atLimit = await send(BATCH_URL, "PUT", items);
    const over = await send(BATCH_URL, "PUT", [
      ...items,
      { fileId: 50, keys: [entry(ALICE_ID)] },
    ]);

    expect([atLimit.status, over.status]).toEqual([200, 400]);
    expect(over.body.error.message).toBe(
      "Value does not fall within the expected range. (Parameter 'inDto')",
    );
    expect(handle.current!.getFile(50).fileKeys).toEqual([]);
  });

  it("File named twice", async () => {
    const { status, body } = await send(BATCH_URL, "PUT", [
      { fileId: 50, keys: [entry(ALICE_ID)] },
      { fileId: 50, keys: [entry(BOB_ID)] },
    ]);

    expect(status).toBe(400);
    expect(body.error.message).toBe(
      "Value does not fall within the expected range. (Parameter 'inDto')",
    );
    expect(handle.current!.getFile(50).fileKeys).toEqual([]);
  });

  it("Empty batch write", async () => {
    const { status, body } = await send(BATCH_URL, "PUT", []);

    expect(status).toBe(200);
    expect(body.response).toEqual([]);
  });

  it("Batch write on SaaS (FilesControllerCommon.DemandStandalone, SecurityException)", async () => {
    movingHandle.current!.setSaas(true);

    const { status, body } = await send(BATCH_URL, "PUT", [
      { fileId: 50, keys: [entry(ALICE_ID)] },
    ]);

    expect(status).toBe(403);
    expect(body.error.message).toBe("Access denied");
    expect(handle.current!.getFile(50).fileKeys).toEqual([]);
  });

  it("Own keys of several files", async () => {
    handle.current!.setFileKeys(50, [entry(ALICE_ID, "a50"), entry(BOB_ID)]);
    handle.current!.setFileKeys(51, [entry(ALICE_ID, "a51")]);
    movingHandle.current!.setFileKeys(60, [entry(BOB_ID)]);

    const { status, body } = await send(OWN_URL, "POST", {
      fileIds: [50, 51, 60],
    });

    expect(status).toBe(200);
    expect(
      body.response.map(
        (item: { fileId: number; fileKeys: Array<{ userId: string; privateKeyEnc: string }> }) => [
          item.fileId,
          item.fileKeys.map((k) => `${k.userId}:${k.privateKeyEnc}`),
        ],
      ),
    ).toEqual([
      [50, [`${ALICE_ID}:a50`]],
      [51, [`${ALICE_ID}:a51`]],
      [60, []],
    ]);
  });

  it("File with an entry for the recovery key", async () => {
    handle.current!.setRecoveryKey({ id: KEY_ID, state: "active" });
    handle.current!.setFileKeys(50, [entry(ALICE_ID), await recoveryEntry()]);

    const { body } = await send(OWN_URL, "POST", { fileIds: [50] });

    expect(
      body.response[0].fileKeys.map((k: { userId: string }) => k.userId),
    ).toEqual([ALICE_ID]);
  });

  it("File the caller cannot read", async () => {
    handle.current!.setFileKeys(50, [entry(ALICE_ID)]);

    const { body } = await send(OWN_URL, "POST", { fileIds: [99999, 50] });

    expect(body.response[0]).toEqual({
      fileId: 99999,
      error: { statusCode: 403, message: "The required file was not found" },
    });
    expect(body.response[1].fileKeys).toHaveLength(1);
  });

  it("File named twice in a read", async () => {
    const { body } = await send(OWN_URL, "POST", { fileIds: [50, 51, 50] });

    expect(body.response.map((item: { fileId: number }) => item.fileId)).toEqual([
      50, 51,
    ]);
  });

  it("Batch read on SaaS (FilesControllerCommon.DemandStandalone, SecurityException)", async () => {
    movingHandle.current!.setSaas(true);

    const { status, body } = await send(OWN_URL, "POST", { fileIds: [50] });

    expect(status).toBe(403);
    expect(body.error.message).toBe("Access denied");
  });

  it("answers 400 for a read without fileIds or with an id that is no number", async () => {
    for (const body of [{}, { fileIds: ["a"] }, { fileIds: [1.5] }]) {
      expect((await send(OWN_URL, "POST", body)).status).toBe(400);
    }
    expect((await send(OWN_URL, "POST", {})).body.error.message).toBe(
      "Value does not fall within the expected range. (Parameter 'FileIds')",
    );
  });

  describe("Rooms of another port", () => {
    const OTHER_PORT = "3201";
    const otherHandle: { current: EncryptedFilesHandlerHandle | null } = {
      current: null,
    };
    const url = (port: string) =>
      `${BASE_URL}:${port}/${API_PREFIX}/files/access`;

    beforeEach(() => {
      server.use(
        ...encryptedFilesHandlers(OTHER_PORT, {
          roomId: 9700,
          ownerId: ALICE_ID,
          currentUserId: ALICE_ID,
          initialFiles: [
            { id: 70, title: "d.docx", encrypted: true, fileKeys: [] },
          ],
          handle: otherHandle,
        }),
      );
    });

    afterEach(() => server.resetHandlers());

    it("Rooms of one port are unknown to the other", async () => {
      const notFound = (fileId: number) => ({
        fileId,
        skippedUserIds: [],
        alreadyWrittenUserIds: [],
        refusedUserIds: [],
        error: { statusCode: 403, message: "The required file was not found" },
      });

      expect(
        (await send(url(OTHER_PORT), "PUT", [{ fileId: 60, keys: [] }])).body
          .response,
      ).toEqual([notFound(60)]);
      expect(
        (await send(url(PORT), "PUT", [{ fileId: 70, keys: [] }])).body
          .response,
      ).toEqual([notFound(70)]);

      movingHandle.current!.setSaas(true);
      expect(
        (await send(url(OTHER_PORT), "PUT", [
          { fileId: 70, keys: [entry(ALICE_ID)] },
        ])).body.response,
      ).toEqual([{ fileId: 70, skippedUserIds: [], alreadyWrittenUserIds: [], refusedUserIds: [] }]);
      expect(otherHandle.current!.getFile(70).fileKeys).toEqual([
        entry(ALICE_ID),
      ]);
    });
  });
});

describe("encryptedFiles mock — GET /files/file/{fileId}/publickeys (mirrors SecurityController.GetEncryptionAccess)", () => {
  afterEach(() => server.resetHandlers());

  it("returns identity public keys of users with file access", async () => {
    handle.current!.setFiles([
      {
        id: 4,
        title: "shared.txt",
        encrypted: true,
        fileKeys: [],
      },
    ]);
    handle.current!.setRoomUserKeys([
      {
        id: "alice-pk",
        userId: ALICE_ID,
        publicKey: "PK-ALICE",
        privateKeyEnc: "",
        date: "2026-01-01T00:00:00.000Z",
        cryptoEngineId: "",
      },
      {
        id: "bob-pk",
        userId: BOB_ID,
        publicKey: "PK-BOB",
        privateKeyEnc: "",
        date: "2026-01-01T00:00:00.000Z",
        cryptoEngineId: "",
      },
    ]);

    const res = await fetch(PUBLIC_KEYS_URL(4));
    const body = (await res.json()) as {
      response: Array<{ id: string; userId: string; publicKey: string }>;
    };

    expect(body.response).toHaveLength(2);
    expect(body.response.map((k) => k.userId).sort()).toEqual(
      [ALICE_ID, BOB_ID].sort(),
    );
  });

  it("returns 404 for an unknown file", async () => {
    const res = await fetch(PUBLIC_KEYS_URL(99999));
    expect(res.status).toBe(404);
  });

  it("answers 415 for a file outside a private room", async () => {
    handle.current!.setFiles([{ id: 6, title: "plain.txt", encrypted: false }]);
    handle.current!.setFileOutsidePrivateRoom(6);
    const res = await fetch(PUBLIC_KEYS_URL(6));
    expect(res.status).toBe(415);
  });

  it("File in an archived private room", async () => {
    const keysHandle: { current: EncryptedFilesHandlerHandle | null } = {
      current: null,
    };
    server.use(
      ...encryptedFilesHandlers(PORT, {
        roomId: 9500,
        ownerId: ALICE_ID,
        currentUserId: ALICE_ID,
        archived: true,
        handle: keysHandle,
      }),
    );
    keysHandle.current!.setFiles([{ id: 8, title: "s.txt", encrypted: true }]);
    keysHandle.current!.setRoomUserKeys([
      { id: "a", userId: ALICE_ID, publicKey: "PK-A", privateKeyEnc: "ENC-A", date: "", cryptoEngineId: "" },
    ]);

    const res = await fetch(PUBLIC_KEYS_URL(8));
    const body = (await res.json()) as { response: unknown[] };

    expect(res.status).toBe(200);
    expect(body.response).toEqual([
      { id: "a", userId: ALICE_ID, publicKey: "PK-A", privateKeyEnc: "ENC-A", date: "", cryptoEngineId: "" },
    ]);
  });

  it("drops entries without a public key and keeps the private half only on the caller's entries", async () => {
    handle.current!.setFiles([{ id: 7, title: "s.txt", encrypted: true }]);
    handle.current!.setRoomUserKeys([
      { id: "a", userId: ALICE_ID, publicKey: "PK-A", privateKeyEnc: "ENC-A", date: "", cryptoEngineId: "" },
      { id: "b", userId: BOB_ID, publicKey: "PK-B", privateKeyEnc: "ENC-B", date: "", cryptoEngineId: "" },
      { id: "c", userId: BOB_ID, publicKey: "", privateKeyEnc: "ENC-C", date: "", cryptoEngineId: "" },
    ]);
    const body = (await (await fetch(PUBLIC_KEYS_URL(7))).json()) as {
      response: Array<Record<string, unknown>>;
    };
    expect(body.response.map((k) => k.id)).toEqual(["a", "b"]);
    expect(body.response[0].privateKeyEnc).toBe("ENC-A");
    expect(body.response[1]).not.toHaveProperty("privateKeyEnc");
  });

  const key = (userId: string, id: string) => ({
    id,
    userId,
    publicKey: `PK-${id}`,
    privateKeyEnc: "",
    date: "",
    cryptoEngineId: "",
  });
  const userIdsOf = async (fileId: number) =>
    (
      (await (await fetch(PUBLIC_KEYS_URL(fileId))).json()) as {
        response: Array<{ userId: string }>;
      }
    ).response
      .map((k) => k.userId)
      .sort();

  it("Room owner who did not create the file", async () => {
    handle.current!.setFiles([
      { id: 9, title: "s.txt", encrypted: true, createdBy: BOB_ID },
    ]);
    handle.current!.setRoomUserKeys([key(ALICE_ID, "a"), key(BOB_ID, "b")]);

    expect(await userIdsOf(9)).toEqual([ALICE_ID, BOB_ID].sort());
  });

  it("Creator who left the room", async () => {
    const creatorId = "44444444-4444-4444-4444-444444444444";
    handle.current!.setFiles([
      { id: 10, title: "s.txt", encrypted: true, createdBy: creatorId },
    ]);
    handle.current!.setRoomUserKeys([key(ALICE_ID, "a"), key(BOB_ID, "b")]);

    expect(await userIdsOf(10)).toEqual([ALICE_ID, BOB_ID].sort());
  });
});

const CAROL_ID = "33333333-3333-3333-3333-333333333333";
const memberKey = (userId: string) => ({
  id: `${userId}-key`,
  userId,
  publicKey: `pk-${userId}`,
  privateKeyEnc: "",
  date: "2026-01-01T00:00:00",
  cryptoEngineId: "{DC522726-5E0E-43E5-AA02-8EA156BECBC5}",
});

describe("encryptedFiles mock — GET /privacyroom/{roomId}/access/missing (mirrors PrivacyRoomControllerCommon.GetRoomMissingFileKeys)", () => {
  const missingUrl = (roomId: number, ...userIds: string[]) => {
    const params = new URLSearchParams();
    for (const userId of userIds) params.append("userIds", userId);
    const query = params.toString();
    return `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/${roomId}/access/missing${query ? `?${query}` : ""}`;
  };
  const ask = async (roomId: number, ...userIds: string[]) => {
    const res = await fetch(missingUrl(roomId, ...userIds));
    return { status: res.status, body: await res.json() };
  };

  beforeEach(() => {
    handle.current!.setRoomUserKeys([memberKey(ALICE_ID), memberKey(BOB_ID)]);
    handle.current!.setFiles([
      {
        id: 21,
        title: "one.txt",
        encrypted: true,
        fileKeys: [
          { userId: ALICE_ID, publicKeyId: `${ALICE_ID}-key`, privateKeyEnc: "a" },
        ],
      },
      {
        id: 22,
        title: "two.txt",
        encrypted: true,
        fileKeys: [
          { userId: ALICE_ID, publicKeyId: `${ALICE_ID}-key`, privateKeyEnc: "a" },
          { userId: BOB_ID, publicKeyId: `${BOB_ID}-key`, privateKeyEnc: "b" },
        ],
      },
      { id: 23, title: "plain.txt", encrypted: false, fileKeys: [] },
    ]);
  });

  it("Link among the missing wraps, and a wrap stored for it", async () => {
    const LINK_ID = "44444444-4444-4444-8444-444444444444";
    handle.current!.setLinks([{ id: LINK_ID, fileIds: [21] }]);

    const before = await ask(ROOM_ID);
    expect(before.body.response).toContainEqual({
      userId: LINK_ID,
      fileIds: [21],
      isLink: true,
    });

    const put = (fileId: number) =>
      fetch(FILE_ACCESS_URL(fileId), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify([
          { userId: LINK_ID, publicKeyId: LINK_ID, privateKeyEnc: "l" },
        ]),
      }).then((res) => res.json());

    // Wrap for a link that does not cover the file
    expect((await put(22)).response.skippedUserIds).toEqual([LINK_ID]);
    expect((await put(21)).response.skippedUserIds).toEqual([]);

    const after = await ask(ROOM_ID, LINK_ID);
    expect(after.body.response).toEqual([]);
  });

  it("Member without a key on one file", async () => {
    const { status, body } = await ask(ROOM_ID, BOB_ID);
    expect(status).toBe(200);
    expect(body.response).toEqual([{ userId: BOB_ID, fileIds: [21] }]);

    await fetch(FILE_ACCESS_URL(21), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([
        { userId: BOB_ID, publicKeyId: `${BOB_ID}-key`, privateKeyEnc: "b" },
      ]),
    });

    expect((await ask(ROOM_ID, BOB_ID)).body.response).toEqual([]);
  });

  it("No users named", async () => {
    const { body } = await ask(ROOM_ID);
    expect(body.response).toEqual([{ userId: BOB_ID, fileIds: [21] }]);
  });

  it("Prospective member named", async () => {
    const { body } = await ask(ROOM_ID, CAROL_ID, CAROL_ID);
    expect(body.response).toEqual([{ userId: CAROL_ID, fileIds: [21, 22] }]);
  });

  it("Plain file", async () => {
    handle.current!.setFiles([
      { id: 23, title: "plain.txt", encrypted: false, fileKeys: [] },
    ]);
    expect((await ask(ROOM_ID, BOB_ID)).body.response).toEqual([]);
  });

  it("Caller who may not change access", async () => {
    handle.current!.setRoomAccessManagers([BOB_ID]);
    expect((await ask(ROOM_ID, BOB_ID)).status).toBe(403);

    handle.current!.setCurrentUserId(CAROL_ID);
    expect((await ask(ROOM_ID, BOB_ID)).status).toBe(403);

    expect((await ask(ARCHIVED_ROOM_ID, BOB_ID)).status).toBe(403);
  });

  it("answers 400 for a room that is not private and for a malformed id", async () => {
    expect((await ask(ORDINARY_ROOM_ID, BOB_ID)).status).toBe(400);
    expect((await ask(ROOM_ID, "not-a-guid")).status).toBe(400);
  });
});

describe("encryptedFiles mock — POST /files/owner (mirrors SecurityController.ChangeFileOwner)", () => {
  const OWNER_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/files/owner`;
  const aliceEntry = { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "a" };
  const bobEntry = { userId: BOB_ID, publicKeyId: "bob-pk", privateKeyEnc: "b" };
  const transfer = async (userId: string, folderIds: number[] = [ROOM_ID]) => {
    const res = await fetch(OWNER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, folderIds, fileIds: [] }),
    });
    return { status: res.status, body: await res.json() };
  };
  /** The creator the room's files report, as the owner change leaves it. */
  const creatorOf = async (fileId: number) => {
    const res = await fetch(
      `${BASE_URL}:${PORT}/${API_PREFIX}/files/file/${fileId}`,
    );
    return (await res.json()).response.createdBy.id as string;
  };

  beforeEach(() => {
    handle.current!.setRoomUserKeys([memberKey(ALICE_ID), memberKey(BOB_ID)]);
    handle.current!.setFiles([
      { id: 21, title: "one.txt", encrypted: true, fileKeys: [aliceEntry] },
      {
        id: 22,
        title: "two.txt",
        encrypted: true,
        fileKeys: [aliceEntry, bobEntry],
      },
      { id: 23, title: "plain.txt", encrypted: false, fileKeys: [] },
    ]);
  });

  it("New owner missing entries", async () => {
    const { status, body } = await transfer(BOB_ID);
    expect(status).toBe(409);
    expect(body.error.message).toBe(
      "The new owner holds no key for some encrypted files of the room",
    );
    expect(await creatorOf(21)).toBe(ALICE_ID);
  });

  it("New owner with keys", async () => {
    await fetch(FILE_ACCESS_URL(21), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([bobEntry]),
    });

    const { status, body } = await transfer(BOB_ID);

    expect(status).toBe(200);
    expect(body.response).toHaveLength(1);
    expect(body.response[0].id).toBe(ROOM_ID);
    expect(body.response[0].createdBy.id).toBe(BOB_ID);
    expect(await creatorOf(21)).toBe(BOB_ID);
    expect(handle.current!.getRequests()).toContainEqual({
      method: "POST",
      url: `/${API_PREFIX}/files/owner`,
    });

    // The owner is handed the room untouched, so a repeat is safe.
    expect((await transfer(BOB_ID)).status).toBe(200);
  });

  it("Administrator who is a member", async () => {
    handle.current!.setCurrentUserId(BOB_ID);
    handle.current!.setOwnerChangers([ALICE_ID, BOB_ID]);
    handle.current!.setFileKeys(21, [aliceEntry, bobEntry]);
    handle.current!.setFileKeys(22, [aliceEntry, bobEntry]);

    expect((await transfer(BOB_ID)).status).toBe(200);
  });

  it("Administrator outside the room", async () => {
    handle.current!.setCurrentUserId(CAROL_ID);
    handle.current!.setOwnerChangers([ALICE_ID]);

    expect((await transfer(BOB_ID)).status).toBe(403);
    expect(await creatorOf(21)).toBe(ALICE_ID);
  });

  it("New owner without keys", async () => {
    expect((await transfer(CAROL_ID)).status).toBe(403);
    expect((await transfer("")).status).toBe(400);
    expect(await creatorOf(21)).toBe(ALICE_ID);
  });

  it("Room without encrypted files", async () => {
    handle.current!.setFiles([
      { id: 23, title: "plain.txt", encrypted: false, fileKeys: [] },
    ]);
    expect((await transfer(BOB_ID)).status).toBe(200);
  });

  it("Another room", async () => {
    const { status, body } = await transfer(ALICE_ID, [ORDINARY_ROOM_ID]);
    expect(status).toBe(200);
    expect(body.response[0].id).toBe(ORDINARY_ROOM_ID);
  });
});

describe("encryptedFiles mock — entry DTOs (mirrors FoldersController.GetFolderByFolderId and GetFolderInfo)", () => {
  const ROOMS_SECTION_ID = 2002;
  const FOLDER_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/files/${ROOM_ID}`;
  const FOLDER_INFO_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/files/folder/${ROOM_ID}`;

  type Dto = Record<string, unknown> & {
    security?: Record<string, boolean>;
    viewAccessibility?: Record<string, boolean>;
  };

  it("a listed file carries the Rooms section as root, the custom room type as parent room type, and no Copy", async () => {
    handle.current!.setFiles([
      { id: 1, title: "secret.docx", encrypted: true, fileKeys: [] },
      { id: 2, title: "plain.docx", encrypted: false, fileKeys: [] },
    ]);

    const res = await fetch(FOLDER_URL);
    const body = (await res.json()) as {
      response: { files: Dto[]; current: Dto };
    };
    const [secret, plain] = body.response.files;

    expect(secret).toMatchObject({
      folderId: ROOM_ID,
      rootFolderId: ROOMS_SECTION_ID,
      rootFolderType: 14,
      parentRoomType: 19,
      encrypted: true,
    });
    expect(secret.security).toMatchObject({
      Copy: false,
      Duplicate: false,
      Vectorization: false,
    });
    expect(plain.security).toMatchObject({ Copy: false, Duplicate: false });
    expect(secret.security).not.toHaveProperty("EditForm");
    expect(secret.viewAccessibility).not.toHaveProperty("CoAuhtoring");
    expect(plain).not.toHaveProperty("encrypted");

    expect(body.response.current).toMatchObject({
      id: ROOM_ID,
      parentId: ROOMS_SECTION_ID,
      rootFolderId: ROOMS_SECTION_ID,
      parentRoomType: 19,
      private: true,
    });
    expect(body.response.current).not.toHaveProperty("pathParts");
  });

  it("Rights reported on a subfolder and in an ordinary room", async () => {
    const list = async (roomId: number) =>
      (
        await (
          await fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/files/${roomId}`)
        ).json()
      ).response as { files: Dto[]; folders: Dto[] };

    const { folders } = await list(MOVING_ROOM_ID);
    expect(folders[0].security).toMatchObject({
      Copy: false,
      CopyTo: false,
      Duplicate: false,
      IndexExport: false,
      UseChat: false,
    });

    const { files } = await list(ORDINARY_ROOM_ID);
    expect(files[0].security).toMatchObject({ Copy: true, Duplicate: true });
  });

  it("the room listing answers its breadcrumbs from the Rooms section as pathParts", async () => {
    const res = await fetch(FOLDER_URL);
    const body = (await res.json()) as { response: { pathParts: Dto[] } };

    expect(body.response.pathParts).toEqual([
      { id: ROOMS_SECTION_ID, title: "Rooms", folderType: 14 },
      { id: ROOM_ID, title: "Private Room", roomType: 5, folderType: 19 },
    ]);
  });

  it("the Rooms section listing answers the section alone as pathParts", async () => {
    const res = await fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/files/rooms`);
    const body = (await res.json()) as { response: { pathParts: Dto[] } };

    expect(body.response.pathParts).toEqual([
      { id: ROOMS_SECTION_ID, title: "Rooms", folderType: 14 },
    ]);
  });

  it("the room DTO sits under the Rooms section and has no parent room type or path parts", async () => {
    const res = await fetch(FOLDER_INFO_URL);
    const body = (await res.json()) as { response: Dto };

    expect(body.response).toMatchObject({
      id: ROOM_ID,
      parentId: ROOMS_SECTION_ID,
      rootFolderId: ROOMS_SECTION_ID,
      rootFolderType: 14,
      roomType: 5,
      private: true,
    });
    expect(body.response).not.toHaveProperty("parentRoomType");
    expect(body.response).not.toHaveProperty("pathParts");
  });
});

describe("encryptedFiles mock — the copy right (mirrors FileSecurity.FilterEntryAsync)", () => {
  type Listing = {
    response: {
      files: { security: Record<string, boolean> }[];
      current: Record<string, unknown> & { security?: Record<string, boolean> };
      pathParts: Record<string, unknown>[];
    };
  };
  const list = async (roomId: number) =>
    (await (
      await fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/files/${roomId}`)
    ).json()) as Listing;
  const seed = { id: 1, title: "secret.docx", encrypted: true, fileKeys: [] };

  it("File in an active private room", async () => {
    handle.current!.setFiles([seed]);

    const { files } = (await list(ROOM_ID)).response;

    expect(files.map((f) => f.security.Copy)).toEqual([false]);
  });

  it("File in an archived private room", async () => {
    archivedHandle.current!.setFiles([seed]);

    const { files, current, pathParts } = (await list(ARCHIVED_ROOM_ID))
      .response;

    expect(files[0]).toMatchObject({
      rootFolderId: 11244,
      rootFolderType: 20,
      security: {
        Read: true,
        Download: true,
        ReadHistory: false,
        Copy: false,
        Edit: false,
        Rename: false,
        Move: false,
        Delete: false,
        Duplicate: false,
      },
    });
    expect(current).toMatchObject({
      rootFolderId: 11244,
      rootFolderType: 20,
      private: true,
      security: {
        Create: false,
        CopyTo: false,
        MoveTo: false,
        Copy: false,
        Duplicate: false,
        IndexExport: false,
      },
    });
    expect(pathParts[0]).toEqual({
      id: 11244,
      title: "Archive",
      folderType: 20,
    });
  });
});

describe("encryptedFiles mock — the room owner's rights and the versions (mirrors FileSecurity.FilterEntryAsync and FileDto)", () => {
  type Listing = {
    response: {
      files: (Record<string, unknown> & {
        security: Record<string, boolean>;
      })[];
    };
  };
  const list = async (roomId: number) =>
    (await (
      await fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/files/${roomId}`)
    ).json()) as Listing;
  const seed = { id: 1, title: "secret.docx", encrypted: true, fileKeys: [] };

  const WITHHELD = {
    Rename: false,
    ReadHistory: false,
    EditHistory: false,
    Lock: false,
    CopyLink: false,
    CustomFilter: false,
    SubmitToFormGallery: false,
  };

  it("Spreadsheet in an active private room", async () => {
    handle.current!.setFiles([{ ...seed, title: "secret.xlsx" }]);

    const { files } = (await list(ROOM_ID)).response;

    expect(files[0].security).toMatchObject({
      ...WITHHELD,
      Comment: true,
      Review: true,
    });
  });

  it("File in an archived private room", async () => {
    archivedHandle.current!.setFiles([seed]);

    const { files } = (await list(ARCHIVED_ROOM_ID)).response;

    expect(files[0].security).toMatchObject({
      ...WITHHELD,
      Comment: false,
      Review: false,
    });
  });

  it("keeps the rights of a file stored in the clear in a private room", async () => {
    handle.current!.setFiles([{ ...seed, encrypted: false }]);

    const { files } = (await list(ROOM_ID)).response;

    expect(files[0].security).toMatchObject({
      Rename: true,
      ReadHistory: true,
      Lock: true,
      CopyLink: true,
    });
  });

  const rightsOf = async (
    title: string,
    roomId = ROOM_ID,
    bytes?: Uint8Array,
  ) => {
    const target = roomId === ROOM_ID ? handle : archivedHandle;
    target.current!.setFiles([{ ...seed, title, bytes }]);
    return (await list(roomId)).response.files[0].security;
  };
  /** A DSE3 header start: magic, version, reserved byte, flags. */
  const dse3 = (flags: number) =>
    new Uint8Array([0x44, 0x53, 0x45, 0x33, 2, 0, flags, 0]);

  it("Owner rights on a spreadsheet", async () => {
    expect(await rightsOf("secret.xlsx")).toMatchObject({
      Comment: true,
      Review: true,
      CustomFilter: false,
      EditHistory: false,
      SubmitToFormGallery: false,
      FillForms: false,
      StartFilling: false,
      FillingStatus: false,
      ResetFilling: false,
      StopFilling: false,
      OpenForm: false,
      AskAi: false,
      Convert: false,
      Embed: false,
      Vectorization: false,
    });
  });

  it("Owner rights on a PDF", async () => {
    expect(await rightsOf("secret.pdf", ROOM_ID, dse3(0))).toMatchObject({
      OpenForm: true,
      FillForms: false,
      SubmitToFormGallery: false,
    });
  });

  it("Owner rights on a PDF form", async () => {
    expect(await rightsOf("secret.pdf", ROOM_ID, dse3(0x02))).toMatchObject({
      OpenForm: true,
      FillForms: false,
      SubmitToFormGallery: false,
    });
  });

  it("Owner rights on an image", async () => {
    expect(await rightsOf("secret.png")).toMatchObject({
      Comment: true,
      SubmitToFormGallery: false,
      OpenForm: false,
    });
  });

  it("Owner rights in an archived room", async () => {
    expect(await rightsOf("secret.xlsx", ARCHIVED_ROOM_ID)).toMatchObject({
      Comment: false,
      Review: false,
      CustomFilter: false,
      EditHistory: false,
      SubmitToFormGallery: false,
      OpenForm: false,
    });
    expect(
      await rightsOf("secret.pdf", ARCHIVED_ROOM_ID, dse3(0x02)),
    ).toMatchObject({ SubmitToFormGallery: false, OpenForm: false });
  });

  it("Every right key is present", async () => {
    const keys = Object.keys(await rightsOf("secret.docx")).sort();

    expect(keys).toEqual(
      [
        "Read",
        "Comment",
        "FillForms",
        "Review",
        "Edit",
        "Delete",
        "CustomFilter",
        "Rename",
        "ReadHistory",
        "Lock",
        "EditHistory",
        "Copy",
        "Move",
        "Duplicate",
        "SubmitToFormGallery",
        "Download",
        "Convert",
        "CreateRoomFrom",
        "CopyLink",
        "Embed",
        "StartFilling",
        "FillingStatus",
        "ResetFilling",
        "StopFilling",
        "OpenForm",
        "Vectorization",
        "AskAi",
      ].sort(),
    );
    expect(
      Object.keys(await rightsOf("secret.docx", ARCHIVED_ROOM_ID)).sort(),
    ).toEqual(keys);
  });

  it("Seeded version group", async () => {
    handle.current!.setFiles([seed, { ...seed, id: 2, versionGroup: 3 }]);

    const { files } = (await list(ROOM_ID)).response;

    expect(
      files.map((f) => [f.id, f.version, f.versionGroup]),
    ).toEqual([
      [1, 1, 1],
      [2, 3, 3],
    ]);
  });
});

describe("encryptedFiles mock — an archived room and its folders (mirrors FoldersController and FolderDtoHelper)", () => {
  type Entry = Record<string, unknown> & { security?: Record<string, boolean> };
  type Listing = {
    response: {
      files: Entry[];
      folders: Entry[];
      current: Entry;
      pathParts: Entry[];
    };
  };
  const get = async <T>(path: string) =>
    (await (await fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/${path}`)).json()) as T;

  beforeEach(() => {
    archivedHandle.current!.setFiles([
      { id: 1, title: "root.docx", encrypted: true, fileKeys: [] },
      {
        id: 2,
        title: "nested.docx",
        encrypted: true,
        fileKeys: [],
        folderId: ARCHIVED_FOLDER_ID,
      },
    ]);
  });

  it("stamps no parent room type under Archive, on the room or its entries", async () => {
    const { response } = await get<Listing>(`files/${ARCHIVED_ROOM_ID}`);

    expect(response.current).not.toHaveProperty("parentRoomType");
    expect(response.files[0]).not.toHaveProperty("parentRoomType");
    expect(response.folders[0]).not.toHaveProperty("parentRoomType");
  });

  it("lists the room's own files and its folder, which reports private false and the Archive rights", async () => {
    const { response } = await get<Listing>(`files/${ARCHIVED_ROOM_ID}`);

    expect(response.files.map((f) => f.id)).toEqual([1]);
    expect(response.folders).toHaveLength(1);
    expect(response.folders[0]).toMatchObject({
      id: ARCHIVED_FOLDER_ID,
      parentId: ARCHIVED_ROOM_ID,
      rootFolderType: 20,
      private: false,
      security: {
        Read: true,
        Copy: false,
        Download: true,
        CopyTo: false,
        Create: false,
        Delete: false,
        Move: false,
        Duplicate: false,
      },
    });
  });

  it("answers a folder's listing with its files and the breadcrumbs from Archive through the room", async () => {
    const { response } = await get<Listing>(`files/${ARCHIVED_FOLDER_ID}`);

    expect(response.files.map((f) => f.id)).toEqual([2]);
    expect(response.files[0]).toMatchObject({ folderId: ARCHIVED_FOLDER_ID });
    expect(response.current).toMatchObject({
      id: ARCHIVED_FOLDER_ID,
      private: false,
    });
    expect(response.pathParts.map((p) => p.id)).toEqual([
      11244,
      ARCHIVED_ROOM_ID,
      ARCHIVED_FOLDER_ID,
    ]);
  });

  it("answers GetFolderInfo for the folder with the same DTO", async () => {
    const { response } = await get<{ response: Entry }>(
      `files/folder/${ARCHIVED_FOLDER_ID}`,
    );

    expect(response).toMatchObject({
      id: ARCHIVED_FOLDER_ID,
      parentId: ARCHIVED_ROOM_ID,
      private: false,
    });
  });
});

describe("encryptedFiles mock — restoring an archived room (mirrors OperationController.MoveBatchItems)", () => {
  const RESTORED_ROOM_ID = 9400;
  /** The Rooms section folder of the room mocks. */
  const ROOMS_SECTION_ID = 2002;
  const restoredHandle: { current: EncryptedFilesHandlerHandle | null } = {
    current: null,
  };
  const restoreRoom = () =>
    fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/files/fileops/move`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        destFolderId: ROOMS_SECTION_ID,
        folderIds: [RESTORED_ROOM_ID],
        fileIds: [],
        conflictResolveType: 0,
        deleteAfter: false,
        returnSingleOperation: true,
      }),
    });
  const getRoom = async () =>
    (
      (await (
        await fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/files/${RESTORED_ROOM_ID}`)
      ).json()) as { response: { current: Record<string, unknown> } }
    ).response.current;

  beforeEach(() => {
    server.use(
      ...encryptedFilesHandlers(PORT, {
        roomId: RESTORED_ROOM_ID,
        ownerId: ALICE_ID,
        currentUserId: ALICE_ID,
        archived: true,
        handle: restoredHandle,
      }),
    );
  });

  afterEach(() => server.resetHandlers());

  it("moves the room to the Rooms section and answers a finished move operation listing it", async () => {
    expect(await getRoom()).toMatchObject({ rootFolderType: 20 });

    const res = await restoreRoom();
    const body = (await res.json()) as {
      response: Array<{ folders: Record<string, unknown>[] }>;
    };

    expect(body.response).toHaveLength(1);
    expect(body.response[0]).toMatchObject({
      Operation: 0,
      finished: true,
      error: "",
      status: 2,
    });
    expect(body.response[0].folders).toMatchObject([
      { id: RESTORED_ROOM_ID, rootFolderType: 14, parentId: ROOMS_SECTION_ID },
    ]);
    expect(await getRoom()).toMatchObject({
      rootFolderType: 14,
      parentRoomType: 19,
    });
  });

  it("puts a restored room back in Archive on reset", async () => {
    await restoreRoom();
    expect(await getRoom()).toMatchObject({ rootFolderType: 14 });

    restoredHandle.current!.reset();

    expect(await getRoom()).toMatchObject({ rootFolderType: 20 });
  });
});

describe("encryptedFiles mock — upload sessions (mirrors UploadController)", () => {
  const ROOMS_SECTION_ID = 2002;
  const SESSION_URL = (folderId: number) =>
    `${BASE_URL}:${PORT}/${API_PREFIX}/files/${folderId}/session`;

  const createSession = async (folderId: number, fileSize: number) => {
    const res = await fetch(SESSION_URL(folderId), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: OPAQUE_NAME, fileSize, encrypted: true }),
    });
    return (await res.json()).response as Record<string, unknown> & {
      id: string;
    };
  };

  // jsdom replaces File, which Node's multipart parser builds parts from,
  // and its FormData is opaque to Node's fetch: restore the one and build
  // the multipart body by hand instead of the other.
  const jsdomFile = globalThis.File;
  beforeAll(() => {
    globalThis.File = NodeFile as unknown as typeof File;
  });
  afterAll(() => {
    globalThis.File = jsdomFile;
  });

  const postChunk = (url: string, bytes: number[]) => {
    const boundary = "contract-test-boundary";
    const encoder = new TextEncoder();
    const head = encoder.encode(
      [
        `--${boundary}`,
        'Content-Disposition: form-data; name="file"; filename="blob.bin"',
        "Content-Type: application/octet-stream",
        "",
        "",
      ].join("\r\n"),
    );
    const tail = encoder.encode(`\r\n--${boundary}--\r\n`);
    const body = new Uint8Array(head.length + bytes.length + tail.length);
    body.set(head, 0);
    body.set(bytes, head.length);
    body.set(tail, head.length + bytes.length);
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": `multipart/form-data; boundary=${boundary}` },
      body,
    });
  };

  it("session create answers a ChunkedUploadSessionDto with the breadcrumb folder ids as path", async () => {
    const session = await createSession(ROOM_ID, 4);

    expect(Object.keys(session).sort()).toEqual(
      ["bytes_total", "created", "expired", "id", "location", "path"].sort(),
    );
    expect(session.path).toEqual([ROOMS_SECTION_ID, ROOM_ID]);
    expect(session.bytes_total).toBe(4);
    expect(session.location).toBe(
      `${BASE_URL}:${PORT}/ChunkedUploader.ashx?uid=${session.id}`,
    );

    const inFolder = await createSession(9101, 4);
    expect(inFolder.path).toEqual([ROOMS_SECTION_ID, ROOM_ID, 9101]);
  });

  it("session create refuses a file larger than the free space with 402 and the TenantQuotaException type", async () => {
    handle.current!.setFreeSpace(1536);

    const res = await fetch(SESSION_URL(ROOM_ID), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: OPAQUE_NAME, fileSize: 4096, encrypted: true }),
    });
    const body = (await res.json()) as { error: unknown; statusCode: number };

    expect(res.status).toBe(402);
    expect(body.statusCode).toBe(402);
    expect(body.error).toEqual({
      message: "The maximum file size is exceeded (1.5 KB).",
      type: "ASC.Core.Tenants.TenantQuotaException",
    });
    expect(handle.current!.getSessions()).toEqual([]);
    expect((await createSession(ROOM_ID, 1024)).id).toBeTruthy();
  });

  const openSession = (
    folderId: number,
    fileName: string,
    encrypted = true,
  ) =>
    fetch(SESSION_URL(folderId), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName, fileSize: 4, encrypted }),
    });

  const expectBadName = async (res: Response) => {
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: unknown }).error).toEqual({
      message: "Bad request. (Parameter 'fileName')",
    });
  };

  it("Readable name", async () => {
    await expectBadName(await openSession(ROOM_ID, "Q3 Report.docx"));
    await expectBadName(
      await openSession(MOVING_FOLDER_ID, "Q3 Report.docx"),
    );
    expect(handle.current!.getSessions()).toEqual([]);
    expect(movingHandle.current!.getSessions()).toEqual([]);
  });

  it("Uppercase UUID", async () => {
    await expectBadName(
      await openSession(ROOM_ID, "0F8FAD5B-D9CB-469F-A165-70867728950E.docx"),
    );
    expect(handle.current!.getSessions()).toEqual([]);
  });

  it("Uppercase extension", async () => {
    await expectBadName(
      await openSession(ROOM_ID, "0f8fad5b-d9cb-469f-a165-70867728950e.DOCX"),
    );
    expect(handle.current!.getSessions()).toEqual([]);
  });

  it("Bare UUID", async () => {
    const res = await openSession(
      ROOM_ID,
      "0f8fad5b-d9cb-469f-a165-70867728950e",
    );

    expect(res.status).toBe(200);
    expect(handle.current!.getSessions()).toHaveLength(1);
  });

  it("Session without the encrypted flag", async () => {
    const res = await openSession(ROOM_ID, OPAQUE_NAME, false);
    const inFolder = await openSession(MOVING_FOLDER_ID, OPAQUE_NAME, false);

    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: unknown }).error).toEqual({
      message: "Access denied",
    });
    expect(inFolder.status).toBe(403);
    expect(handle.current!.getSessions()).toEqual([]);
    expect(movingHandle.current!.getSessions()).toEqual([]);
  });

  it("numbered upload answers the session DTO and never builds the file", async () => {
    const session = await createSession(ROOM_ID, 2);

    const res = await postChunk(
      `${SESSION_URL(ROOM_ID)}/${session.id}/upload`,
      [1, 2],
    );
    const body = (await res.json()) as { response: Record<string, unknown> };

    expect(res.status).toBe(200);
    expect(body.response).toMatchObject({
      id: session.id,
      path: [ROOM_ID],
      bytes_total: 2,
    });
    expect(body.response).not.toHaveProperty("uploaded");
    expect(handle.current!.getFiles()).toHaveLength(0);
  });

  it("sequential upload answers 200 uploaded false until the last byte, then 201 with the stored file", async () => {
    const session = await createSession(ROOM_ID, 4);
    const url = `${SESSION_URL(ROOM_ID)}/${session.id}`;

    const first = await postChunk(url, [1, 2]);
    const firstBody = (await first.json()) as {
      statusCode: number;
      response: Record<string, unknown>;
    };
    expect(first.status).toBe(200);
    expect(firstBody.response).toMatchObject({
      id: 0,
      folderId: ROOM_ID,
      version: 1,
      uploaded: false,
    });
    expect(handle.current!.getFiles()).toHaveLength(0);

    const last = await postChunk(url, [3, 4]);
    const lastBody = (await last.json()) as {
      statusCode: number;
      response: { id: number; uploaded: boolean; file: { id: number } };
    };
    expect(last.status).toBe(201);
    expect(lastBody.statusCode).toBe(201);
    expect(lastBody.response.uploaded).toBe(true);
    expect(lastBody.response.file.id).toBe(lastBody.response.id);
    expect(
      Array.from(handle.current!.getFile(lastBody.response.id).bytes ?? []),
    ).toEqual([1, 2, 3, 4]);
  });

  it("finalize answers 201 with the stored file, then 404 for a finalised or unknown session", async () => {
    const session = await createSession(ROOM_ID, 2);
    await postChunk(`${SESSION_URL(ROOM_ID)}/${session.id}/upload`, [7, 8]);
    const finalizeUrl = `${SESSION_URL(ROOM_ID)}/${session.id}/finalize`;

    const res = await fetch(finalizeUrl, { method: "PUT" });
    const body = (await res.json()) as {
      response: { id: number; uploaded: boolean; file: { id: number } };
    };
    expect(res.status).toBe(201);
    expect(body.response.uploaded).toBe(true);
    expect(
      Array.from(handle.current!.getFile(body.response.id).bytes ?? []),
    ).toEqual([7, 8]);

    expect((await fetch(finalizeUrl, { method: "PUT" })).status).toBe(404);
    expect(
      (
        await fetch(`${SESSION_URL(ROOM_ID)}/mock-session-404/finalize`, {
          method: "PUT",
        })
      ).status,
    ).toBe(404);
  });

  const abort = (folderId: number, sessionId: string) =>
    fetch(`${SESSION_URL(folderId)}/${sessionId}`, { method: "DELETE" });

  it("abort discards an open session and answers without a response", async () => {
    const session = await createSession(ROOM_ID, 4);
    const chunkUrl = `${SESSION_URL(ROOM_ID)}/${session.id}/upload`;
    await postChunk(chunkUrl, [1, 2]);

    const res = await abort(ROOM_ID, session.id);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 0, statusCode: 200 });
    expect(handle.current!.getSessions()).toEqual([]);
    expect((await postChunk(chunkUrl, [3, 4])).status).toBe(404);
  });

  it("abort answers 404 for an unknown, finalised or already aborted session", async () => {
    const finalised = await createSession(ROOM_ID, 2);
    await postChunk(`${SESSION_URL(ROOM_ID)}/${finalised.id}/upload`, [7, 8]);
    await fetch(`${SESSION_URL(ROOM_ID)}/${finalised.id}/finalize`, {
      method: "PUT",
    });
    const aborted = await createSession(ROOM_ID, 2);
    await abort(ROOM_ID, aborted.id);

    const statuses = [];
    for (const id of ["mock-session-404", finalised.id, aborted.id]) {
      statuses.push((await abort(ROOM_ID, id)).status);
    }

    expect(statuses).toEqual([404, 404, 404]);
  });

  it("abort answers 403 for a session another account opened", async () => {
    const session = await createSession(ROOM_ID, 2);
    handle.current!.setCurrentUserId(BOB_ID);

    const res = await abort(ROOM_ID, session.id);

    expect(res.status).toBe(403);
    expect(handle.current!.getSessions()).toHaveLength(1);
  });

  it("Abort through another folder", async () => {
    const session = await createSession(ROOM_ID, 2);

    const res = await abort(ARCHIVED_ROOM_ID, session.id);

    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: unknown }).error).toEqual({
      message: "The required file was not found",
    });
    expect(handle.current!.getSessions()).toHaveLength(1);
    expect((await abort(ROOM_ID, session.id)).status).toBe(200);
  });

  it("Ordinary room", async () => {
    const res = await openSession(ORDINARY_ROOM_ID, "Q3 Report.docx", false);
    const { response } = (await res.json()) as { response: { id: string } };

    expect(res.status).toBe(200);
    // Nothing resets the ordinary room between tests.
    expect((await abort(ORDINARY_ROOM_ID, response.id)).status).toBe(200);
  });
});

describe("PUT /files/fileops/delete", () => {
  const DELETE_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/files/fileops/delete`;

  it("removes the listed files and answers with a finished delete operation", async () => {
    handle.current!.setFiles([
      { id: 5, title: "gone.txt", encrypted: true, fileKeys: [] },
      { id: 6, title: "kept.txt", encrypted: true, fileKeys: [] },
    ]);

    const res = await fetch(DELETE_URL, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        folderIds: [],
        fileIds: [5],
        deleteAfter: false,
        immediately: true,
        returnSingleOperation: true,
      }),
    });
    const body = (await res.json()) as {
      response: Array<Record<string, unknown>>;
    };

    expect(body.response).toHaveLength(1);
    expect(body.response[0]).toMatchObject({
      Operation: 2,
      finished: true,
      error: "",
      status: 2,
    });
    expect(body.response[0]).not.toHaveProperty("files");
    expect(body.response[0]).not.toHaveProperty("folders");
    expect(handle.current!.getFiles().map((f) => f.id)).toEqual([6]);
  });
});

describe("encryptedFiles mock — DELETE /files/file/{fileId} (mirrors FilesController.DeleteFile)", () => {
  it("removes the file and answers with the finished delete operation of that file", async () => {
    handle.current!.setFiles([
      { id: 5, title: "gone.txt", encrypted: true, fileKeys: [] },
      { id: 6, title: "kept.txt", encrypted: true, fileKeys: [] },
    ]);

    const res = await fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/files/file/5`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deleteAfter: false,
        immediately: true,
        returnSingleOperation: true,
      }),
    });
    const body = (await res.json()) as {
      response: Array<Record<string, unknown>>;
    };

    expect(body.response).toHaveLength(1);
    expect(body.response[0]).toMatchObject({
      Operation: 2,
      finished: true,
      error: "",
      status: 2,
    });
    expect(handle.current!.getFiles().map((f) => f.id)).toEqual([6]);
  });
});

describe("encryptedFiles mock — viewAccessibility (mirrors FileUtility.GetAccessibility)", () => {
  it("lets an image title open in the image viewer and keeps other titles out of it", async () => {
    handle.current!.setFiles([
      { id: 7, title: "photo.png", serverTitle: "a1b2.png", fileKeys: [] },
      { id: 8, title: "memo.txt", serverTitle: "c3d4.txt", fileKeys: [] },
    ]);

    const res = await fetch(
      `${BASE_URL}:${PORT}/${API_PREFIX}/files/${ROOM_ID}`,
    );
    const body = (await res.json()) as {
      response: {
        files: { id: number; viewAccessibility: Record<string, boolean> }[];
      };
    };
    const access = Object.fromEntries(
      body.response.files.map((f) => [f.id, f.viewAccessibility]),
    );

    expect(access[7]).toMatchObject({ ImageView: true, MediaView: false });
    expect(access[8]).toMatchObject({ ImageView: false, MediaView: false });
  });

  it("decides the editor entries by the stored title extension, whatever the encrypted flag", async () => {
    handle.current!.setFiles([
      { id: 9, title: "secret.docx", serverTitle: "e5f6.docx", fileKeys: [] },
      { id: 10, title: "form.pdf", serverTitle: "a7b8.pdf", fileKeys: [] },
    ]);

    const res = await fetch(
      `${BASE_URL}:${PORT}/${API_PREFIX}/files/${ROOM_ID}`,
    );
    const body = (await res.json()) as {
      response: {
        files: { id: number; viewAccessibility: Record<string, boolean> }[];
      };
    };
    const access = Object.fromEntries(
      body.response.files.map((f) => [f.id, f.viewAccessibility]),
    );

    expect(access[9]).toMatchObject({
      WebView: true,
      WebEdit: true,
      WebReview: true,
      WebComment: true,
      WebRestrictedEditing: false,
      CanConvert: false,
      MustConvert: false,
    });
    expect(access[10]).toMatchObject({
      WebView: false,
      WebEdit: true,
      WebRestrictedEditing: true,
    });
  });
});

describe("encryptedFiles mock — GET /files/folder/{folderId}/path (mirrors FoldersController.GetFolderPath)", () => {
  type PathEntry = Record<string, unknown>;
  const getPath = async (folderId: number) =>
    (
      (await (
        await fetch(
          `${BASE_URL}:${PORT}/${API_PREFIX}/files/folder/${folderId}/path`,
        )
      ).json()) as { response: PathEntry[] }
    ).response;

  it("answers the room from the section root down, the room carrying its type and privacy", async () => {
    const path = await getPath(ROOM_ID);

    expect(path.map((entry) => entry.id)).toEqual([2002, ROOM_ID]);
    expect(path[1]).toMatchObject({ roomType: 5, private: true });
  });

  it("ends with the folder itself for a folder of an archived room", async () => {
    const path = await getPath(ARCHIVED_FOLDER_ID);

    expect(path.map((entry) => entry.id)).toEqual([
      11244,
      ARCHIVED_ROOM_ID,
      ARCHIVED_FOLDER_ID,
    ]);
    expect(path[1]).toMatchObject({ private: true, rootFolderType: 20 });
    expect(path[2]).toMatchObject({ private: false });
  });
});

describe("encryptedFiles mock — a second room in the same spec (withOtherRooms)", () => {
  const OTHER_ROOM_ID = 9300;
  const OTHER_FOLDER_ID = 9301;
  const otherHandle: { current: EncryptedFilesHandlerHandle | null } = {
    current: null,
  };

  beforeEach(() => {
    server.use(
      ...encryptedFilesHandlers(PORT, {
        roomId: OTHER_ROOM_ID,
        ownerId: ALICE_ID,
        currentUserId: ALICE_ID,
        folders: [{ id: OTHER_FOLDER_ID, title: "Drafts" }],
        withOtherRooms: true,
        handle: otherHandle,
      }),
    );
  });

  afterEach(() => server.resetHandlers());

  it("lets a file of the first room reach the instance that holds it", async () => {
    handle.current!.setFiles([
      {
        id: 1,
        title: "doc.txt",
        encrypted: true,
        fileKeys: [
          { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "wrapA" },
        ],
      },
    ]);

    const res = await fetch(FILE_ACCESS_URL(1));

    expect(res.status).toBe(200);
    expect(otherHandle.current!.getRequests()).toEqual([]);
  });

  it("opens an upload session in its own room and leaves the first room's to that instance", async () => {
    const create = (folderId: number) =>
      fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/files/${folderId}/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: OPAQUE_NAME,
          fileSize: 4,
          encrypted: true,
        }),
      });

    await create(OTHER_ROOM_ID);
    await create(ROOM_ID);

    expect(otherHandle.current!.getSessions().map((s) => s.folderId)).toEqual([
      OTHER_ROOM_ID,
    ]);
    expect(handle.current!.getSessions().map((s) => s.folderId)).toEqual([
      ROOM_ID,
    ]);
  });

  it("serves a folder of the second room: the room counts it, its path runs through the room and a session in it ends with the folder", async () => {
    const api = `${BASE_URL}:${PORT}/${API_PREFIX}`;

    const room = (await (await fetch(`${api}/files/folder/${OTHER_ROOM_ID}`)).json()) as {
      response: Record<string, unknown>;
    };
    const path = (await (
      await fetch(`${api}/files/folder/${OTHER_FOLDER_ID}/path`)
    ).json()) as { response: Record<string, unknown>[] };
    const session = (await (
      await fetch(`${api}/files/${OTHER_FOLDER_ID}/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: OPAQUE_NAME,
          fileSize: 4,
          encrypted: true,
        }),
      })
    ).json()) as { response: { path: number[] } };

    expect(room.response).toMatchObject({ foldersCount: 1, private: true });
    expect(path.response.map((entry) => entry.id)).toEqual([
      2002,
      OTHER_ROOM_ID,
      OTHER_FOLDER_ID,
    ]);
    expect(path.response[1]).toMatchObject({ roomType: 5, private: true });
    expect(path.response[2]).toMatchObject({
      parentId: OTHER_ROOM_ID,
      private: false,
    });
    expect(session.response.path).toEqual([
      2002,
      OTHER_ROOM_ID,
      OTHER_FOLDER_ID,
    ]);
    expect(handle.current!.getRequests()).toEqual([]);
  });
});

describe("encryptedFiles mock — POST /files/{folderId}/upload/check (mirrors UploadController.CheckUploadAsync)", () => {
  const CHECK_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/files/${MOVING_FOLDER_ID}/upload/check`;

  const check = (body: object) =>
    fetch(CHECK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  it("answers the submitted titles a plain file of the folder holds, once each, ignoring case and encrypted files", async () => {
    movingHandle.current!.setFiles([
      { id: 41, title: "Report.docx", encrypted: false, folderId: MOVING_FOLDER_ID },
      { id: 42, title: "secret.docx", encrypted: true, folderId: MOVING_FOLDER_ID },
      { id: 43, title: "root.docx", encrypted: false },
    ]);

    const res = await check({
      filesTitle: ["report.docx", "secret.docx", "root.docx", "report.docx"],
    });
    const body = (await res.json()) as { response: string[] };

    expect(res.status).toBe(200);
    expect(body.response).toEqual(["report.docx"]);
  });

  it("answers 400 for a body without filesTitle", async () => {
    const res = await check({});

    expect(res.status).toBe(400);
  });
});

describe("encryptedFiles mock — POST /files/{folderId}/file (mirrors FilesController.CreateFile)", () => {
  const create = (folderId: number, title: string) =>
    fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/files/${folderId}/file`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });

  it("Plain file created in the room", async () => {
    const inRoom = await create(MOVING_ROOM_ID, "Notes.docx");
    const inFolder = await create(MOVING_FOLDER_ID, "Notes.docx");

    expect(inRoom.status).toBe(403);
    expect(((await inRoom.json()) as { error: unknown }).error).toEqual({
      message: "Access denied",
    });
    expect(inFolder.status).toBe(403);
    expect(movingHandle.current!.getFiles()).toEqual([]);
  });

  it("Ordinary room", async () => {
    const res = await create(ORDINARY_ROOM_ID, "Notes.docx");
    const body = (await res.json()) as {
      response: { id: number; title: string; folderId: number };
    };

    expect(res.status).toBe(200);
    expect(body.response).toMatchObject({
      title: "Notes.docx",
      folderId: ORDINARY_ROOM_ID,
    });
    // Nothing resets the ordinary room between tests.
    const removed = await fetch(
      `${BASE_URL}:${PORT}/${API_PREFIX}/files/file/${body.response.id}`,
      { method: "DELETE" },
    );
    expect(removed.status).toBe(200);
  });
});

describe("encryptedFiles mock — moves inside a private room (mirrors OperationController)", () => {
  const FILEOPS = `${BASE_URL}:${PORT}/${API_PREFIX}/files/fileops`;
  const moveBatch = async (body: Record<string, unknown>) => {
    const res = await fetch(`${FILEOPS}/move`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileIds: [],
        folderIds: [],
        conflictResolveType: 0,
        deleteAfter: false,
        ...body,
      }),
    });
    return { status: res.status, body: await res.json() };
  };

  it("CheckMoveOrCopyBatchItems lists a plain file whose title the destination holds, never an encrypted one", async () => {
    movingHandle.current!.setFiles([
      { id: 31, title: "a.txt", encrypted: false, folderId: MOVING_FOLDER_ID },
      { id: 32, title: "a.txt", encrypted: false },
      { id: 33, title: "b.txt", encrypted: true, folderId: MOVING_FOLDER_ID },
      { id: 34, title: "b.txt", encrypted: true },
    ]);

    const res = await fetch(
      `${FILEOPS}/move?destFolderId=${MOVING_FOLDER_ID}&fileIds=32&fileIds=34`,
    );
    const body = (await res.json()) as { response: { id: number }[] };

    expect(body.response.map((entry) => entry.id)).toEqual([32]);
  });

  it("MoveBatchItems moves the files and answers a finished move operation that fileops reports", async () => {
    movingHandle.current!.setFiles([{ id: 35, title: "c.txt", encrypted: true }]);

    const res = await fetch(`${FILEOPS}/move`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        destFolderId: MOVING_FOLDER_ID,
        folderIds: [],
        fileIds: [35],
        conflictResolveType: 0,
        deleteAfter: false,
        returnSingleOperation: true,
      }),
    });
    const body = (await res.json()) as {
      response: Array<Record<string, unknown>>;
    };

    expect(body.response).toHaveLength(1);
    expect(body.response[0]).toMatchObject({
      Operation: 0,
      finished: true,
      error: "",
      status: 2,
    });
    expect(movingHandle.current!.getFile(35).folderId).toBe(MOVING_FOLDER_ID);

    const status = (await (
      await fetch(`${FILEOPS}?id=${body.response[0].id}`)
    ).json()) as { response: { id: string }[] };
    expect(status.response.map((o) => o.id)).toEqual([body.response[0].id]);
  });

  it("Subfolder moved out", async () => {
    const { status, body } = await moveBatch({
      destFolderId: 424242,
      folderIds: [MOVING_FOLDER_ID],
    });

    expect(status).toBe(403);
    expect(body.error.message).toBe(
      "Access denied",
    );
  });

  it("Open folder moved in", async () => {
    const { status, body } = await moveBatch({
      destFolderId: MOVING_ROOM_ID,
      folderIds: [424243],
    });

    expect(status).toBe(403);
    expect(body.error.message).toBe(
      "Access denied",
    );
  });

  it("Subfolder moved within the room", async () => {
    const { status, body } = await moveBatch({
      destFolderId: MOVING_ROOM_ID,
      folderIds: [MOVING_FOLDER_ID],
    });

    expect(status).toBe(200);
    expect(body.response[0]).toMatchObject({ finished: true, error: "" });
    expect(
      body.response[0].folders.map((folder: { id: number }) => folder.id),
    ).toEqual([MOVING_FOLDER_ID]);
  });
});

describe("encryptedFiles mock — GET /files/file/{fileId}/openedit (mirrors EditorController.OpenEditFile)", () => {
  type OpenEditBody = {
    response: {
      document: {
        title: string;
        url: string;
        key: string;
        referenceData: Record<string, unknown>;
        info: { favorite?: boolean };
        permissions: Record<string, boolean>;
      };
      documentType: string;
      editorConfig: {
        mode: string;
        modeWrite: boolean;
        callbackUrl?: string;
        encryptionKeys?: Record<string, string>[];
        customization: {
          mentionShare: boolean;
          review?: { reviewDisplay: string };
        };
        user: { id: string; roles: null };
      };
      editorType: number;
      editorUrl: string;
      token: string;
      type: string;
      file: { id: number; encrypted?: boolean; title: string };
    };
  };

  it("answers the desktop configuration of an encrypted private-room file: the opaque title, the download address, the caller's key pairs with privateKeyEnc, a token and the encrypted file", async () => {
    const res = await fetch(OPENEDIT_URL(OPENEDIT_FILE_ID));
    expect(res.status).toBe(200);
    const { response } = (await res.json()) as OpenEditBody;

    expect(response.document.title).toBe("a1b2c3d4e5f6.docx");
    expect(response.document.url).toBe(
      `${BASE_URL}:${PORT}/${API_PREFIX}/files/file/${OPENEDIT_FILE_ID}/download`,
    );
    expect(response.document.key).toEqual(expect.any(String));
    expect(response.document.referenceData).toEqual({
      fileKey: String(OPENEDIT_FILE_ID),
      instanceId: "1",
      canEditRoom: false,
    });
    expect(response.document.info.favorite).toBeUndefined();
    expect(response.document.permissions).toMatchObject({
      edit: true,
      download: true,
      print: true,
      copy: true,
    });
    expect(response.documentType).toBe("word");
    expect(response.editorConfig.mode).toBe("edit");
    expect(response.editorConfig.modeWrite).toBe(true);
    expect(response.editorConfig.callbackUrl).toContain("action=track");
    expect(response.editorConfig.encryptionKeys).toEqual([ALICE_CALLER_KEY]);
    expect(response.editorConfig.customization.mentionShare).toBe(false);
    expect(response.editorConfig.user).toMatchObject({
      id: ALICE_ID,
      roles: null,
    });
    expect(response.editorType).toBe(0);
    expect(response.editorUrl).toContain(`shardkey=${response.document.key}`);
    expect(response.token).toEqual(expect.any(String));
    expect(response.type).toBe("desktop");
    expect(response.file).toMatchObject({
      id: OPENEDIT_FILE_ID,
      encrypted: true,
      title: "a1b2c3d4e5f6.docx",
    });
  });

  it("opens in view mode without a callback address when the caller asks view", async () => {
    const res = await fetch(OPENEDIT_URL(OPENEDIT_FILE_ID, "?view=true"));
    const { response } = (await res.json()) as OpenEditBody;

    expect(response.editorConfig.mode).toBe("view");
    expect(response.editorConfig.modeWrite).toBe(false);
    expect(response.editorConfig.callbackUrl).toBeUndefined();
    expect(response.editorConfig.customization.review).toEqual({
      reviewDisplay: "markup",
    });
    expect(response.editorConfig.encryptionKeys).toEqual([ALICE_CALLER_KEY]);
  });

  it("attaches no key pairs to a file outside a private room and keeps mentions and favorites", async () => {
    const res = await fetch(OPENEDIT_URL(ORDINARY_FILE_ID));
    expect(res.status).toBe(200);
    const { response } = (await res.json()) as OpenEditBody;

    expect(response.editorConfig.encryptionKeys).toBeUndefined();
    expect(response.editorConfig.customization.mentionShare).toBe(true);
    expect(response.document.info.favorite).toBe(false);
    expect(response.file.encrypted).toBeUndefined();
  });

  it("AI tools hidden for an encrypted file", async () => {
    const ai = async (fileId: number) =>
      (
        (await (await fetch(OPENEDIT_URL(fileId))).json()) as {
          response: {
            editorConfig: { customization: { ai: { disabled: boolean } } };
          };
        }
      ).response.editorConfig.customization.ai;

    expect(await ai(OPENEDIT_FILE_ID)).toEqual({ disabled: true });
    expect(await ai(ORDINARY_FILE_ID)).toEqual({ disabled: false });
  });

  it("answers 404 for an unknown file", async () => {
    const res = await fetch(OPENEDIT_URL(9999));
    expect(res.status).toBe(404);
  });
});

describe("encryptedFiles mock — GET /files/file/{fileId} (mirrors FilesController.GetFileInfo)", () => {
  type FileBody = { response: Record<string, unknown> };
  type ListingBody = { response: { files: Record<string, unknown>[] } };
  const withoutStamps = ({ created, updated, ...rest }: Record<string, unknown>) =>
    rest;

  it("answers the encrypted file with the DTO its room listing carries", async () => {
    const res = await fetch(
      `${BASE_URL}:${PORT}/${API_PREFIX}/files/file/${OPENEDIT_FILE_ID}`,
    );
    expect(res.status).toBe(200);
    const { response: file } = (await res.json()) as FileBody;

    const listing = (await (
      await fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/files/${OPENEDIT_ROOM_ID}`)
    ).json()) as ListingBody;
    const listed = listing.response.files.find((f) => f.id === OPENEDIT_FILE_ID);

    expect(file).toMatchObject({
      id: OPENEDIT_FILE_ID,
      title: "a1b2c3d4e5f6.docx",
      encrypted: true,
      folderId: OPENEDIT_ROOM_ID,
    });
    expect(withoutStamps(file)).toEqual(withoutStamps(listed!));
  });

  it("answers 404 for an unknown file", async () => {
    const res = await fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/files/file/9999`);
    expect(res.status).toBe(404);
  });
});

describe("encryptedFiles mock — DELETE /files/{fileId}/access/own (mirrors FilesController.DeleteOwnEncryptionInfo -> FileStorageService.DeleteOwnFileKeyAsync, ../server at 3406977ff9)", () => {
  const KEY_ID = "44444444-4444-4444-8444-444444444444";
  const removeOwn = (fileId: number) =>
    fetch(`${FILE_ACCESS_URL(fileId)}/own`, { method: "DELETE" });
  const keysOf = (h: EncryptedFilesHandlerHandle, fileId: number) =>
    h.getFiles().find((f) => f.id === fileId)!.fileKeys.map((k) => String(k.userId));
  const missing = async () =>
    (
      (await (
        await fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/${ROOM_ID}/access/missing`)
      ).json()) as { response: { userId: string; fileIds: number[] }[] }
    ).response;

  beforeEach(() => {
    handle.current!.setRoomUserKeys([
      { id: "alice-pk", userId: ALICE_ID, publicKey: "PK-ALICE", privateKeyEnc: "", date: "2026-01-01T00:00:00.000Z", cryptoEngineId: "" },
      { id: "bob-pk", userId: BOB_ID, publicKey: "PK-BOB", privateKeyEnc: "", date: "2026-01-01T00:00:00.000Z", cryptoEngineId: "" },
    ]);
    handle.current!.setRecoveryKey({ id: KEY_ID, state: "active" });
    handle.current!.setFiles([
      {
        id: 1,
        title: "doc.txt",
        encrypted: true,
        fileKeys: [
          { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "wrapA" },
          { userId: BOB_ID, publicKeyId: "bob-pk", privateKeyEnc: "wrapB" },
          { userId: KEY_ID, publicKeyId: KEY_ID, privateKeyEnc: "wrapR" },
        ],
      },
    ]);
  });

  it("Own entry removed", async () => {
    expect(await missing()).toEqual([]);

    const res = await removeOwn(1);

    expect(res.status).toBe(204);
    expect(keysOf(handle.current!, 1)).not.toContain(ALICE_ID);
    expect(await missing()).toEqual([{ userId: ALICE_ID, fileIds: [1] }]);
  });

  it("Entry of another user", async () => {
    await removeOwn(1);

    expect(keysOf(handle.current!, 1)).toContain(BOB_ID);
  });

  it("Room the caller cannot read", async () => {
    handle.current!.setUnreadableUsers([ALICE_ID]);
    expect((await removeOwn(1)).status).toBe(403);
    handle.current!.setUnreadableUsers([]);

    const archived: { current: EncryptedFilesHandlerHandle | null } = { current: null };
    server.use(
      ...encryptedFilesHandlers(PORT, {
        roomId: 9700,
        ownerId: ALICE_ID,
        currentUserId: ALICE_ID,
        archived: true,
        withOtherRooms: true,
        initialFiles: [
          { id: 9701, title: "old.txt", encrypted: true, fileKeys: [{ userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "wrapA" }] },
        ],
        handle: archived,
      }),
    );
    expect((await removeOwn(9701)).status).toBe(403);
    expect(keysOf(archived.current!, 9701)).toContain(ALICE_ID);
    server.resetHandlers();

    expect((await removeOwn(ORDINARY_FILE_ID)).status).toBe(400);
    expect((await removeOwn(999)).status).toBe(404);
    expect(keysOf(handle.current!, 1)).toContain(ALICE_ID);
  });

  it("A file the caller cannot read", async () => {
    const ordinary: { current: EncryptedFilesHandlerHandle | null } = { current: null };
    server.use(
      ...encryptedFilesHandlers(PORT, {
        roomId: 9800,
        ownerId: BOB_ID,
        currentUserId: ALICE_ID,
        isPrivate: false,
        withOtherRooms: true,
        initialFiles: [{ id: 9801, title: "plain.txt", encrypted: false }],
        handle: ordinary,
      }),
    );
    ordinary.current!.setUnreadableUsers([ALICE_ID]);
    handle.current!.setUnreadableUsers([ALICE_ID]);

    // DeleteOwnFileKeyAsync: the read access before the check of a private room.
    expect((await removeOwn(9801)).status).toBe(403);
    expect((await removeOwn(1)).status).toBe(403);
    expect(keysOf(handle.current!, 1)).toContain(ALICE_ID);
    server.resetHandlers();
  });

  it("Entry of the recovery key", async () => {
    await removeOwn(1);

    expect(keysOf(handle.current!, 1)).toEqual([BOB_ID, KEY_ID]);
  });

  describe("Entry nobody else could issue again (RecoveryKeyManager.CanBeIssuedAgainAsync)", () => {
    const own = { userId: ALICE_ID, publicKeyId: "alice-pk", privateKeyEnc: "wrapA" };
    const LINK_ID = "77777777-7777-4777-8777-777777777777";
    const NEXT_KEY_ID = "55555555-5555-4555-8555-555555555555";
    const entryFor = (userId: string, publicKeyId = userId) => ({ userId, publicKeyId, privateKeyEnc: "wrap" });

    it.each([
      ["the caller alone", [], 409],
      ["a link", [entryFor(LINK_ID)], 409],
      ["a user with another key pair now", [entryFor(BOB_ID, "bob-former-pk")], 409],
      ["a user with this key pair", [entryFor(BOB_ID, "bob-pk")], 204],
      ["the active recovery key", [entryFor(KEY_ID)], 204],
    ])("Held by %s", async (_name, others, status) => {
      handle.current!.setFileKeys(1, [own, ...others]);

      const res = await removeOwn(1);

      expect(res.status).toBe(status);
      expect(keysOf(handle.current!, 1).includes(ALICE_ID)).toBe(status === 409);
      if (status === 409) expect((await res.json()).error.type).toBeUndefined();
    });

    it("Recovery key that is disabled, and the former key of a change", async () => {
      handle.current!.setFileKeys(1, [own, entryFor(KEY_ID)]);
      handle.current!.setRecoveryKey({ id: KEY_ID, state: "disabled" });
      expect((await removeOwn(1)).status).toBe(409);

      handle.current!.setRecoveryKey({ id: NEXT_KEY_ID, state: "active" });
      expect((await removeOwn(1)).status).toBe(409);
    });

    it("No entry of the caller", async () => {
      handle.current!.setFileKeys(1, []);

      expect((await removeOwn(1)).status).toBe(204);
    });
  });
});
