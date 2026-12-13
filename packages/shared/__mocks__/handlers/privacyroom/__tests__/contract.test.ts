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

// CONTRACT TESTS — lock the mock to the server's actual behavior.
//
// Each `it` describes one invariant that exists in the C# server code today.
// If a test here fails, it means either:
//   (a) somebody changed the mock and broke alignment with the server, OR
//   (b) the server's behavior changed and the mock must be re-aligned.
//
// Either way the divergence is loud, not silent.


import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";

import { setupServer } from "../../../e2e/msw-compat";
import {
  privacyroomKeysHandlers,
  privacyroomAccessHandlers,
  recoveryKeyHandlers,
  type PrivacyroomHandlerHandle,
  type PrivacyroomAccessHandlerHandle,
  type RecoveryKeyHandlerHandle,
} from "../index";
import { BASE_URL, API_PREFIX } from "../../../e2e/utils";
import {
  encryptedFilesHandlers,
  type EncryptedFilesHandlerHandle,
} from "../../files/encryptedFiles";

const PORT = "3100";
const CALLER = "u1";
const KEYS_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/keys`;
const ACCESS_URL = (roomId: number | string) =>
  `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/${roomId}/access`;
const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";
const ID_1 = "11111111-1111-1111-1111-111111111111";
const ID_2 = "22222222-2222-2222-2222-222222222222";

const keysHandle: { current: PrivacyroomHandlerHandle | null } = {
  current: null,
};
const accessHandle: { current: PrivacyroomAccessHandlerHandle | null } = {
  current: null,
};

const filesHandle: { current: EncryptedFilesHandlerHandle | null } = {
  current: null,
};
const FILES_ROOM_ID = 70;
const BOB = "b0b0b0b0-0000-4000-8000-000000000000";
const memberKey = (userId: string) => ({
  id: `key-${userId}`,
  userId,
  publicKey: `pk-${userId}`,
  privateKeyEnc: `enc-${userId}`,
  date: "2026-12-11T00:00:00.000Z",
  cryptoEngineId: "{DC522726-5E0E-43E5-AA02-8EA156BECBC5}",
});

const recoveryHandle: { current: RecoveryKeyHandlerHandle | null } = {
  current: null,
};

const server = setupServer(
  ...privacyroomKeysHandlers(PORT, { userId: CALLER, handle: keysHandle }),
  ...recoveryKeyHandlers(PORT, { handle: recoveryHandle }),
  ...privacyroomAccessHandlers(PORT, { userId: CALLER, handle: accessHandle }),
  ...encryptedFilesHandlers(PORT, {
    roomId: FILES_ROOM_ID,
    ownerId: CALLER,
    currentUserId: CALLER,
    roomUserKeys: [memberKey(CALLER), memberKey(BOB)],
    handle: filesHandle,
  }),
);

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});

afterAll(() => server.close());

beforeEach(() => {
  keysHandle.current?.reset();
  accessHandle.current?.reset();
  filesHandle.current?.reset();
  recoveryHandle.current?.reset();
  server.resetHandlers();
});

type KeyBody = { id?: string; publicKey?: string; privateKeyEnc?: string };
type Envelope = {
  response?: Array<Record<string, unknown>>;
  error?: { message: string };
  status: number;
  statusCode: number;
};

const send = async (method: "POST" | "PUT", body: KeyBody) => {
  const res = await fetch(KEYS_URL, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as Envelope };
};

const getKeys = async () => (await (await fetch(KEYS_URL)).json()) as Envelope;

describe("privacyroom mock - GET /privacyroom/keys (GetUserKeys)", () => {
  it("leaves `response` out for a user who never stored a key", async () => {
    const body = await getKeys();
    expect(body).not.toHaveProperty("response");
    expect(body.status).toBe(0);
  });

  it("answers an empty list once the last key was deleted", async () => {
    await send("POST", { id: ID_1, publicKey: "p", privateKeyEnc: "e" });
    await fetch(`${KEYS_URL}/${ID_1}`, { method: "DELETE" });
    expect((await getKeys()).response).toEqual([]);
  });
});

describe("privacyroom mock - POST /privacyroom/keys (SetKeys / CreateKeyPairAsync)", () => {
  it("answers 201 with the full list and stamps date and crypto engine id", async () => {
    const { status, body } = await send("POST", {
      id: ID_1,
      publicKey: "p1",
      privateKeyEnc: "e1",
    });
    expect(status).toBe(201);
    expect(body.response).toHaveLength(1);
    expect(body.response![0]).toMatchObject({
      id: ID_1,
      userId: CALLER,
      publicKey: "p1",
      privateKeyEnc: "e1",
      cryptoEngineId: "{DC522726-5E0E-43E5-AA02-8EA156BECBC5}",
    });
    expect(typeof body.response![0].date).toBe("string");
  });

  it("appends keys with distinct ids", async () => {
    await send("POST", { id: ID_1, publicKey: "p1", privateKeyEnc: "e1" });
    const { body } = await send("POST", { id: ID_2, publicKey: "p2", privateKeyEnc: "e2" });
    expect(body.response!.map((k) => k.id)).toEqual([ID_1, ID_2]);
  });

  it("answers 409 and stores nothing for an id already stored", async () => {
    await send("POST", { id: ID_1, publicKey: "first", privateKeyEnc: "e1" });
    const { status, body } = await send("POST", {
      id: ID_1,
      publicKey: "second",
      privateKeyEnc: "e2",
    });
    expect(status).toBe(409);
    expect(body.status).toBe(1);
    expect(keysHandle.current!.getKeys().map((k) => k.publicKey)).toEqual(["first"]);
  });

  it("binds a missing id to Guid.Empty, so a second id-less POST is a 409", async () => {
    const first = await send("POST", { publicKey: "p", privateKeyEnc: "e" });
    expect(first.body.response![0].id).toBe(EMPTY_GUID);
    const second = await send("POST", { publicKey: "q", privateKeyEnc: "f" });
    expect(second.status).toBe(409);
  });

  it("answers 400 for a blank half", async () => {
    expect((await send("POST", { id: ID_1, publicKey: " ", privateKeyEnc: "e" })).status).toBe(400);
    expect((await send("POST", { id: ID_1, publicKey: "p", privateKeyEnc: "" })).status).toBe(400);
    expect(keysHandle.current!.getKeys()).toHaveLength(0);
  });
});

describe("privacyroom mock - PUT /privacyroom/keys (ReplaceKey / ReplaceKeyPairAsync)", () => {
  it("replaces the entry in place and leaves the others untouched", async () => {
    await send("POST", { id: ID_1, publicKey: "p1", privateKeyEnc: "e1" });
    await send("POST", { id: ID_2, publicKey: "p2", privateKeyEnc: "e2" });
    const { status, body } = await send("PUT", {
      id: ID_1,
      publicKey: "p1-new",
      privateKeyEnc: "e1-new",
    });
    expect(status).toBe(200);
    expect(body.response!.map((k) => [k.id, k.publicKey])).toEqual([
      [ID_1, "p1-new"],
      [ID_2, "p2"],
    ]);
  });

  it("answers 404 and inserts nothing for an id not stored", async () => {
    const { status } = await send("PUT", { id: ID_1, publicKey: "p", privateKeyEnc: "e" });
    expect(status).toBe(404);
    expect(keysHandle.current!.getKeys()).toHaveLength(0);
  });

  it("answers 400 for a blank half", async () => {
    await send("POST", { id: ID_1, publicKey: "p", privateKeyEnc: "e" });
    expect((await send("PUT", { id: ID_1, publicKey: "", privateKeyEnc: "e" })).status).toBe(400);
  });
});

describe("privacyroom mock - DELETE /privacyroom/keys/{id} (DeleteKeys / DeleteAsync)", () => {
  it("answers 204 with no body and removes the entry", async () => {
    await send("POST", { id: ID_1, publicKey: "p1", privateKeyEnc: "e1" });
    await send("POST", { id: ID_2, publicKey: "p2", privateKeyEnc: "e2" });
    const res = await fetch(`${KEYS_URL}/${ID_1}`, { method: "DELETE" });
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(keysHandle.current!.getKeys().map((k) => k.id)).toEqual([ID_2]);
  });

  it("answers 404 for an id not stored", async () => {
    const res = await fetch(`${KEYS_URL}/${ID_1}`, { method: "DELETE" });
    expect(res.status).toBe(404);
  });
});

describe("privacyroom mock - key writes refused (DemandKeyOwnerAsync, EncryptionLoginProvider.SetKeysAsync)", () => {
  it("Guest creates a key", async () => {
    keysHandle.current!.setGuest(true);

    const { status } = await send("POST", {
      id: ID_1,
      publicKey: "p1",
      privateKeyEnc: "e1",
    });

    expect(status).toBe(403);
    expect(keysHandle.current!.getKeys()).toEqual([]);
  });

  it("Guest deletes a key", async () => {
    await send("POST", { id: ID_1, publicKey: "p1", privateKeyEnc: "e1" });
    keysHandle.current!.setGuest(true);

    const res = await fetch(`${KEYS_URL}/${ID_1}`, { method: "DELETE" });

    expect(res.status).toBe(403);
    expect(keysHandle.current!.getKeys().map((k) => k.id)).toEqual([ID_1]);
  });

  it("Key set too large", async () => {
    await send("POST", { id: ID_1, publicKey: "p1", privateKeyEnc: "e1" });

    const { status, body } = await send("POST", {
      id: ID_2,
      publicKey: "p2",
      privateKeyEnc: "x".repeat(70000),
    });

    expect(status).toBe(400);
    expect(body.error?.message).toBe(
      "The encryption keys are too large to be stored",
    );
    expect(keysHandle.current!.getKeys().map((k) => k.id)).toEqual([ID_1]);
  });
});

describe("privacyroom mock - GET /privacyroom/{roomId}/access (GetUserKeysForRoom)", () => {
  const member = (userId: string, id: string, publicKey = `pk-${id}`) => ({
    id,
    userId,
    publicKey,
    privateKeyEnc: `enc-${id}`,
  });

  it("lists every key of each member and keeps the private half only on the caller's entries", async () => {
    accessHandle.current!.setRoomKeys(7, [
      member(CALLER, "own"),
      member("bob", "bob-1"),
      member("bob", "bob-2"),
    ]);
    const body = (await (await fetch(ACCESS_URL(7))).json()) as Envelope;
    expect(body.response!.map((k) => k.id)).toEqual(["own", "bob-1", "bob-2"]);
    expect(body.response![0].privateKeyEnc).toBe("enc-own");
    expect(body.response![1]).not.toHaveProperty("privateKeyEnc");
  });

  it("Link entry among the keys of a room", async () => {
    accessHandle.current!.setRoomKeys(7, [member(CALLER, "own")]);
    accessHandle.current!.setRoomLinks(7, [{ id: "link-1", publicKey: "pk-link" }]);
    const body = (await (await fetch(ACCESS_URL(7))).json()) as Envelope;
    expect(body.response![1]).toEqual({
      id: "link-1",
      userId: "link-1",
      publicKey: "pk-link",
      isLink: true,
    });
  });

  it("drops entries without a public key", async () => {
    accessHandle.current!.setRoomKeys(7, [member(CALLER, "own"), member("bob", "bob-1", "")]);
    const body = (await (await fetch(ACCESS_URL(7))).json()) as Envelope;
    expect(body.response!.map((k) => k.id)).toEqual(["own"]);
  });

  it("answers 404 for an unknown room", async () => {
    expect((await fetch(ACCESS_URL(9999))).status).toBe(404);
  });

  it("answers 400 for a room that is not private", async () => {
    accessHandle.current!.setNonPrivateRoom(8);
    expect((await fetch(ACCESS_URL(8))).status).toBe(400);
  });

  it("answers 403 when the caller holds no key in the room", async () => {
    accessHandle.current!.setRoomKeys(7, [member("bob", "bob-1")]);
    expect((await fetch(ACCESS_URL(7))).status).toBe(403);
  });
});

describe("privacyroom mock - GET /privacyroom/{roomId}/access/candidates (GetRoomCandidateKeys)", () => {
  const OWNER = "55555555-5555-5555-5555-555555555555";
  const CANDIDATE = "33333333-3333-3333-3333-333333333333";
  const MEMBER = "44444444-4444-4444-4444-444444444444";
  const key = (userId: string, id: string, publicKey = `pk-${id}`) => ({
    id,
    userId,
    publicKey,
    privateKeyEnc: `enc-${id}`,
  });
  const candidatesUrl = (roomId: number, ...userIds: string[]) => {
    const params = new URLSearchParams();
    for (const userId of userIds) params.append("userIds", userId);
    return `${ACCESS_URL(roomId)}/candidates?${params.toString()}`;
  };
  const ask = async (roomId: number, ...userIds: string[]) => {
    const res = await fetch(candidatesUrl(roomId, ...userIds));
    return { status: res.status, body: (await res.json()) as Envelope };
  };

  beforeEach(() => {
    accessHandle.current!.setCurrentUserId(OWNER);
    accessHandle.current!.setRoomKeys(7, [key(OWNER, "own")]);
  });

  it("Invitee with a key", async () => {
    accessHandle.current!.setUserKeys(CANDIDATE, [
      key(CANDIDATE, "cand-1"),
      key(CANDIDATE, "cand-2"),
    ]);
    const { status, body } = await ask(7, CANDIDATE);
    expect(status).toBe(200);
    expect(body.response!.map((k) => k.id)).toEqual(["cand-1", "cand-2"]);
    for (const entry of body.response!) {
      expect(entry).toMatchObject({ userId: CANDIDATE });
      expect(entry).not.toHaveProperty("privateKeyEnc");
    }
  });

  it("Caller among the candidates", async () => {
    const { body } = await ask(7, OWNER);
    expect(body.response!.map((k) => k.id)).toEqual(["own"]);
    expect(body.response![0]).not.toHaveProperty("privateKeyEnc");
  });

  it("Invitee without a key", async () => {
    accessHandle.current!.setUserKeys(CANDIDATE, [key(CANDIDATE, "cand-1")]);
    const { status, body } = await ask(7, CANDIDATE, MEMBER);
    expect(status).toBe(200);
    expect(body.response!.map((k) => k.userId)).toEqual([CANDIDATE]);
  });

  it("Same user twice", async () => {
    accessHandle.current!.setUserKeys(CANDIDATE, [key(CANDIDATE, "cand-1")]);
    const { body } = await ask(7, CANDIDATE, CANDIDATE.toUpperCase());
    expect(body.response).toHaveLength(1);
  });

  it("No users named", async () => {
    const { status, body } = await ask(7);
    expect(status).toBe(200);
    expect(body.response).toEqual([]);
  });

  it("Caller who may not invite", async () => {
    accessHandle.current!.setRoomKeys(7, [key(OWNER, "own"), key(MEMBER, "m")]);
    accessHandle.current!.setRoomAccessManagers(7, [MEMBER]);
    expect((await ask(7, CANDIDATE)).status).toBe(403);

    accessHandle.current!.setRoomKeys(8, [key(MEMBER, "m")]);
    expect((await ask(8, CANDIDATE)).status).toBe(403);
  });

  it("Archived private room", async () => {
    accessHandle.current!.setArchivedRoom(7);
    expect((await ask(7, CANDIDATE)).status).toBe(403);
  });

  it("answers 400 for a room that is not private", async () => {
    accessHandle.current!.setNonPrivateRoom(8);
    accessHandle.current!.setRoomAccessManagers(8, [OWNER]);
    expect((await ask(8, CANDIDATE)).status).toBe(400);
  });

  it("answers 404 for an unknown room", async () => {
    expect((await ask(9999, CANDIDATE)).status).toBe(404);
  });

  it("answers 400 for a malformed user id", async () => {
    expect((await ask(7, "not-a-guid")).status).toBe(400);
  });
});

// The recovery key holds file-key entries but is no share subject, so the
// server lists it nowhere: GetKeyPairForRoomAsync and GetKeyPairAsync(fileId)
// read the shares of the room, and GetMissingFileKeysAsync takes its subjects
// from them, the room's creator and its working links (EncryptionKeyPairDto.cs
// at 18dce7ddf5).
describe("privacyroom mock - the recovery key is never listed", () => {
  const RECOVERY_KEY_ID = "44444444-4444-4444-8444-444444444444";
  const recoveryEntry = {
    userId: RECOVERY_KEY_ID,
    publicKeyId: RECOVERY_KEY_ID,
    privateKeyEnc: "version-3-wrap",
  };
  const entryOf = (userId: string) => ({
    userId,
    publicKeyId: `key-${userId}`,
    privateKeyEnc: `wrap-${userId}`,
  });
  const api = `${BASE_URL}:${PORT}/${API_PREFIX}`;
  const userIdsOf = async (url: string) => {
    const body = (await (await fetch(url)).json()) as Envelope;
    return body.response!.map((entry) => String(entry.userId));
  };

  it("Keys of a room on a portal with a recovery key", async () => {
    accessHandle.current!.setRoomKeys(7, [memberKey(CALLER)]);
    accessHandle.current!.setRoomLinks(7, [{ id: "link-1", publicKey: "pk-link" }]);
    expect(await userIdsOf(ACCESS_URL(7))).toEqual([CALLER, "link-1"]);

    filesHandle.current!.setFiles([{ id: 701, title: "a.docx", encrypted: true }]);
    filesHandle.current!.setRoomUserKeys([memberKey(CALLER), memberKey(BOB)]);
    filesHandle.current!.setFileKeys(701, [
      entryOf(CALLER),
      entryOf(BOB),
      recoveryEntry,
    ]);
    expect(await userIdsOf(`${api}/files/file/701/publickeys`)).toEqual([
      CALLER,
      BOB,
    ]);
  });

  it("Missing keys with an uncovered file", async () => {
    filesHandle.current!.setFiles([
      { id: 701, title: "uncovered.docx", encrypted: true },
      { id: 702, title: "covered.docx", encrypted: true },
    ]);
    filesHandle.current!.setRoomUserKeys([memberKey(CALLER), memberKey(BOB)]);
    filesHandle.current!.setFileKeys(701, [entryOf(CALLER), entryOf(BOB)]);
    filesHandle.current!.setFileKeys(702, [entryOf(CALLER), recoveryEntry]);

    const body = (await (
      await fetch(`${api}/privacyroom/${FILES_ROOM_ID}/access/missing`)
    ).json()) as { response: Array<{ userId: string; fileIds: number[] }> };
    expect(body.response).toEqual([{ userId: BOB, fileIds: [702] }]);
  });
});

describe("privacyroom mock - POST /privacyroom/recoveryKey (CreateRecoveryKey)", () => {
  const URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey`;
  const PUBLIC_KEY = btoa("k".repeat(32));
  const create = async (body: unknown) => {
    const res = await fetch(URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return {
      status: res.status,
      body: (await res.json()) as {
        response?: Record<string, unknown>;
        error?: { message: string };
        statusCode: number;
      },
    };
  };

  it("Owner creates the key", async () => {
    const { status, body } = await create({ publicKey: PUBLIC_KEY });

    expect(status).toBe(201);
    expect(body.statusCode).toBe(201);
    expect(body.response).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      publicKey: PUBLIC_KEY,
      state: "active",
    });
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(body.response);
  });

  it("Recovery key registered", async () => {
    const { body } = await create({ publicKey: PUBLIC_KEY });

    // The id, the public key and the state; no private key, file key or wrap.
    expect(Object.keys(body.response!).sort()).toEqual([
      "id",
      "publicKey",
      "state",
    ]);
  });

  it("Key already exists (RecoveryKeyManager.StoreAsync, CustomHttpException 409)", async () => {
    const first = (await create({ publicKey: PUBLIC_KEY })).body.response;
    const second = await create({ publicKey: btoa("x".repeat(32)) });

    expect(second.status).toBe(409);
    expect(second.body.error?.message).toBe(
      "The portal already has a recovery key",
    );
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(first);
  });

  it("Not the owner (RecoveryKeyManager.CreateAsync, SecurityException)", async () => {
    server.use(...recoveryKeyHandlers(PORT, { isOwner: false }));

    const { status, body } = await create({ publicKey: PUBLIC_KEY });

    expect(status).toBe(403);
    expect(body.error?.message).toBe("Access denied");
  });

  it("SaaS (RecoveryKeyManager.CreateAsync, SecurityException)", async () => {
    server.use(...recoveryKeyHandlers(PORT, { isSaas: true }));

    const { status, body } = await create({ publicKey: PUBLIC_KEY });

    expect(status).toBe(403);
    expect(body.error?.message).toBe("Access denied");
  });

  it("Public key the exchange refuses (RecoveryKeyManager.GivesUsableExchange)", async () => {
    const fromHex = (hex: string) =>
      btoa(
        String.fromCharCode.apply(
          null,
          Array.from({ length: 32 }, (_, i) =>
            parseInt(hex.slice(i * 2, i * 2 + 2), 16),
          ),
        ),
      );
    const order8 =
      "e0eb7a7c3b41b8ae1656e3faf19fc46ada098deb9c32b1fd866205165f49b800";
    for (const publicKey of [
      btoa("\0".repeat(32)),
      fromHex(order8),
      // The top bit is ignored, as X25519 does.
      fromHex(`${order8.slice(0, 62)}80`),
      fromHex(`ec${"ff".repeat(30)}7f`),
      fromHex(`ee${"ff".repeat(30)}ff`),
    ]) {
      const { status, body } = await create({ publicKey });
      expect(status).toBe(400);
      expect(body.error?.message).toBe(
        "Value does not fall within the expected range. (Parameter 'publicKey')",
      );
    }
    expect(recoveryHandle.current!.getRecoveryKey()).toBeNull();
    expect(
      (await create({ publicKey: fromHex(`ef${"ff".repeat(30)}7f`) })).status,
    ).toBe(201);
  });

  it("Public key of another length (RecoveryKeyManager.IsCanonicalBase64Of)", async () => {
    for (const publicKey of [
      btoa("k".repeat(31)),
      btoa("k".repeat(33)),
      `${PUBLIC_KEY} `,
      "not base64!",
      "",
      undefined,
    ]) {
      const { status, body } = await create({ publicKey });
      expect(status).toBe(400);
      expect(body.error?.message).toBe(
        "Value does not fall within the expected range. (Parameter 'publicKey')",
      );
    }
    expect(recoveryHandle.current!.getRecoveryKey()).toBeNull();
  });
});

describe("privacyroom mock - PUT /privacyroom/recoveryKey (ReplaceRecoveryKey / RecoveryKeyManager.ReplaceAsync)", () => {
  const URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey`;
  const FIRST = btoa("k".repeat(32));
  const SECOND = btoa("x".repeat(32));
  const send = async (method: "POST" | "PUT", body: unknown) => {
    const res = await fetch(URL, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return {
      status: res.status,
      body: (await res.json()) as {
        response?: { id: string; publicKey: string; state: string };
        error?: { message: string };
      },
    };
  };
  const created = async () => (await send("POST", { publicKey: FIRST })).body.response!;

  it("Key without wraps replaced", async () => {
    const first = await created();

    const { status, body } = await send("PUT", { publicKey: SECOND });

    expect(status).toBe(200);
    expect(body.response).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      publicKey: SECOND,
      state: "active",
    });
    expect(body.response!.id).not.toBe(first.id);
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(body.response);
  });

  it("Key with wraps (CustomHttpException 409)", async () => {
    const first = await created();
    recoveryHandle.current!.setKeyHasWraps(true);

    const { status, body } = await send("PUT", { publicKey: SECOND });

    expect(status).toBe(409);
    expect(body.error?.message).toBe("A file has a wrap for the recovery key");
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(first);
  });

  it("No key to replace (ItemNotFoundException)", async () => {
    const { status, body } = await send("PUT", { publicKey: SECOND });

    expect(status).toBe(404);
    expect(body.error?.message).toBe("The portal has no recovery key");
  });

  it("Replacement by somebody else or on SaaS (SecurityException)", async () => {
    for (const opts of [{ isOwner: false }, { isSaas: true }]) {
      server.resetHandlers();
      server.use(...recoveryKeyHandlers(PORT, opts));

      const { status, body } = await send("PUT", { publicKey: SECOND });

      expect(status).toBe(403);
      expect(body.error?.message).toBe("Access denied");
    }
  });

  it("Public key refused (RecoveryKeyManager.DemandOwnerAndUsableKey)", async () => {
    const first = await created();

    for (const publicKey of [btoa("\0".repeat(32)), btoa("k".repeat(31)), undefined]) {
      const { status, body } = await send("PUT", { publicKey });
      expect(status).toBe(400);
      expect(body.error?.message).toBe(
        "Value does not fall within the expected range. (Parameter 'publicKey')",
      );
    }
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(first);
  });

  it("The public key the portal already has", async () => {
    const first = await created();
    recoveryHandle.current!.setKeyHasWraps(true);

    const { status, body } = await send("PUT", { publicKey: FIRST });

    expect(status).toBe(200);
    expect(body.response).toEqual(first);
    expect(recoveryHandle.current!.getAnnouncements()).toEqual([
      { id: first.id, state: "active" },
    ]);
  });

  it("Key replaced", async () => {
    const first = await created();

    const replaced = (await send("PUT", { publicKey: SECOND })).body.response!;

    // The id and the state only, never the public key.
    expect(recoveryHandle.current!.getAnnouncements()).toEqual([
      { id: first.id, state: "active" },
      { id: replaced.id, state: "active" },
    ]);
  });
});
