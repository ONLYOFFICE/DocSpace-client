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
  PASSWORD_BLOCKED_TYPE,
  PASSWORD_REFUSED_TYPE,
  RECOVERY_KEY_OWNER_PASSWORD_HASH,
  recoveryPasswordHashOf,
  type PrivacyroomHandlerHandle,
  type PrivacyroomAccessHandlerHandle,
  type RecoveryKeyHandlerHandle,
} from "../index";
import { getFilesSettings } from "../../files/filesSettings";
import { BASE_URL, API_PREFIX } from "../../../e2e/utils";
import {
  encryptedFilesHandlers,
  roomsOfPort,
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

/** The key as the mock stores it: the answers of the owner's calls add the flag. */
const stored = (answer: unknown) => {
  const {
    isRecoveryAdmin: _flag,
    deletionDelay: _delay,
    formerKeys: _formerKeys,
    formerKey: _formerKey,
    ...key
  } = answer as Record<string, unknown>;
  return key;
};
// Every creation and replacement carries the owner's password, as the
// server's PrivacyRoomTestBase adds it, unless the case names its own.
const withPassword = (body: unknown) =>
  body && typeof body === "object" && !("passwordHash" in body)
    ? { ...body, passwordHash: RECOVERY_KEY_OWNER_PASSWORD_HASH }
    : body;

// A replacement names the key the portal has, unless the case names another.
const namingCurrentKey = (method: string, body: unknown) =>
  method === "PUT"
    ? { id: recoveryHandle.current!.getRecoveryKey()?.id ?? ID_1, ...(body as object) }
    : body;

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
      body: JSON.stringify(withPassword(body)),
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
      createdOn: expect.stringMatching(/Z$/),
      isRecoveryAdmin: true,
      deletionDelay: 604800,
    });
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(stored(body.response));
  });

  it("Recovery key registered", async () => {
    const { body } = await create({ publicKey: PUBLIC_KEY });

    // No private key, file key or wrap.
    expect(Object.keys(body.response!).sort()).toEqual(["createdOn", "deletionDelay", "id", "isRecoveryAdmin", "publicKey", "state"]);
  });

  it("Key already exists (RecoveryKeyManager.StoreAsync, CustomHttpException 409)", async () => {
    const first = (await create({ publicKey: PUBLIC_KEY })).body.response;
    const second = await create({ publicKey: btoa("x".repeat(32)) });

    expect(second.status).toBe(409);
    expect(second.body.error?.message).toBe(
      "The portal already has a recovery key",
    );
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(stored(first));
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
      body: JSON.stringify(withPassword(namingCurrentKey(method, body))),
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
      createdOn: expect.stringMatching(/Z$/),
      formerKeys: [{ id: first.id, phraseMayBeKnown: false }],
      isRecoveryAdmin: true,
      deletionDelay: 604800,
    });
    expect(body.response!.id).not.toBe(first.id);
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(stored(body.response));
  });

  it("Key with wraps", async () => {
    const first = await created();
    recoveryHandle.current!.setKeyHasWraps(true);

    const { status, body } = await send("PUT", { publicKey: SECOND });

    expect(status).toBe(200);
    expect(body.response).toMatchObject({
      publicKey: SECOND,
      formerKey: { id: first.id, publicKey: FIRST, changedOn: expect.stringMatching(/Z$/) },
    });
  });

  it("Change not ended (CustomHttpException 409)", async () => {
    await created();
    recoveryHandle.current!.setKeyHasWraps(true);
    const second = (await send("PUT", { publicKey: SECOND })).body.response!;

    const { status, body } = await send("PUT", { publicKey: btoa("z".repeat(32)) });

    expect(status).toBe(409);
    expect(body.error?.message).toBe("A file has a wrap for the former recovery key");
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(stored(second));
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
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(stored(first));
  });

  it("Id of the replaced key missing (ArgumentException)", async () => {
    const first = await created();

    for (const id of [undefined, "00000000-0000-0000-0000-000000000000"]) {
      const { status, body } = await send("PUT", { id, publicKey: SECOND });
      expect(status).toBe(400);
      expect(body.error?.message).toBe(
        "Value does not fall within the expected range. (Parameter 'keyId')",
      );
    }
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(stored(first));
  });

  it("Another key by then (CustomHttpException 409)", async () => {
    const first = await created();
    const second = (await send("PUT", { publicKey: SECOND })).body.response!;

    const { status, body } = await send("PUT", { id: first.id, publicKey: btoa("z".repeat(32)) });

    expect(status).toBe(409);
    expect(body.error?.message).toBe("The id is not the id of the current recovery key");
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(stored(second));
  });

  it("The public key the portal already has", async () => {
    const first = await created();
    recoveryHandle.current!.setKeyHasWraps(true);

    // Whatever the id: a repeated call names the key it replaced.
    const { status, body } = await send("PUT", { id: ID_1, publicKey: FIRST });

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

describe("privacyroom mock - the owner's password at the creation and the replacement (RecoveryKeyManager.DemandOwnerWithPasswordAsync, ../server at bba0618c8a)", () => {
  const URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey`;
  const FIRST = btoa("k".repeat(32));
  const SECOND = btoa("x".repeat(32));
  const send = async (method: "POST" | "PUT", body: unknown) => {
    const res = await fetch(URL, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(namingCurrentKey(method, body)),
    });
    return {
      status: res.status,
      body: (await res.json()) as {
        response?: { id: string; publicKey: string; state: string };
        error?: { message: string };
      },
    };
  };

  it("Password correct", async () => {
    const created = await send("POST", {
      publicKey: FIRST,
      passwordHash: RECOVERY_KEY_OWNER_PASSWORD_HASH,
    });
    const replaced = await send("PUT", {
      publicKey: SECOND,
      passwordHash: RECOVERY_KEY_OWNER_PASSWORD_HASH,
    });

    expect(created.status).toBe(201);
    expect(replaced.status).toBe(200);
    expect(recoveryHandle.current!.getRecoveryKey()?.publicKey).toBe(SECOND);
  });

  it("Password missing or wrong", async () => {
    for (const method of ["POST", "PUT"] as const) {
      for (const passwordHash of [undefined, ""]) {
        const { status, body } = await send(method, { publicKey: FIRST, passwordHash });
        expect(status).toBe(400);
        expect(body.error?.message).toBe(
          "Value does not fall within the expected range. (Parameter 'passwordHash')",
        );
      }
      const { status, body } = await send(method, {
        publicKey: FIRST,
        passwordHash: "another-hash",
      });
      expect(status).toBe(403);
      expect(body.error?.message).toBe("The password is wrong");
    }
    expect(recoveryHandle.current!.getRecoveryKey()).toBeNull();
    expect(recoveryHandle.current!.getAnnouncements()).toEqual([]);
  });

  it("The password is checked after the key and before the store", async () => {
    const first = (
      await send("POST", { publicKey: FIRST, passwordHash: RECOVERY_KEY_OWNER_PASSWORD_HASH })
    ).body.response!;

    expect((await send("POST", { publicKey: SECOND, passwordHash: "x" })).status).toBe(403);
    expect((await send("PUT", { publicKey: FIRST, passwordHash: "x" })).status).toBe(403);
    expect((await send("PUT", { publicKey: "", passwordHash: "x" })).status).toBe(400);
    expect(recoveryHandle.current!.getRecoveryKey()).toEqual(stored(first));
  });
});

describe("privacyroom mock - GET /privacyroom/{roomId}/recoveryKey/missing (GetRoomRecoveryKeyMissingFiles / EncryptionKeyPairDtoHelper.GetRecoveryKeyMissingFilesAsync)", () => {
  const KEY_ID = "44444444-4444-4444-8444-444444444444";
  const api = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom`;
  const entryOf = (userId: string) => ({
    userId,
    publicKeyId: userId === KEY_ID ? KEY_ID : `key-${userId}`,
    privateKeyEnc: `wrap-${userId}`,
  });
  const report = async (roomId: number, query = "") => {
    const res = await fetch(`${api}/${roomId}/recoveryKey/missing${query}`);
    return {
      status: res.status,
      body: (await res.json()) as {
        response?: { fileIds?: number[]; hasMore?: boolean } & Record<string, unknown>;
        error?: { message: string };
      },
    };
  };
  const otherRoom = (opts: Partial<Parameters<typeof encryptedFilesHandlers>[1]>) =>
    server.use(
      ...encryptedFilesHandlers(PORT, {
        roomId: 80,
        ownerId: CALLER,
        currentUserId: CALLER,
        roomUserKeys: [memberKey(CALLER)],
        ...opts,
      }),
    );

  beforeEach(() => {
    filesHandle.current!.setRoomUserKeys([memberKey(CALLER), memberKey(BOB)]);
    filesHandle.current!.setRecoveryKey({ id: KEY_ID, state: "active" });
    filesHandle.current!.setFiles([
      { id: 703, title: "c.docx", encrypted: true },
      { id: 701, title: "a.docx", encrypted: true },
      { id: 702, title: "b.docx", encrypted: true },
      { id: 704, title: "plain.docx", encrypted: false },
      { id: 705, title: "bob.docx", encrypted: true },
    ]);
    for (const id of [701, 702, 703]) {
      filesHandle.current!.setFileKeys(id, [entryOf(CALLER), entryOf(BOB)]);
    }
    filesHandle.current!.setFileKeys(705, [entryOf(BOB)]);
  });

  it("Uncovered file the caller holds a key for", async () => {
    expect((await report(FILES_ROOM_ID)).body.response).toEqual({
      fileIds: [701, 702, 703],
      hasMore: false,
    });

    filesHandle.current!.setFileKeys(702, [entryOf(CALLER), entryOf(KEY_ID)]);
    expect((await report(FILES_ROOM_ID)).body.response!.fileIds).toEqual([
      701, 703,
    ]);
  });

  it("File the caller holds no key for", async () => {
    expect((await report(FILES_ROOM_ID)).body.response!.fileIds).not.toContain(
      705,
    );
  });

  it("Next page", async () => {
    const first = (await report(FILES_ROOM_ID, "?count=2")).body.response;
    expect(first).toEqual({ fileIds: [701, 702], hasMore: true });

    // A file of the first page covered meanwhile leaves nothing out.
    filesHandle.current!.setFileKeys(701, [entryOf(CALLER), entryOf(KEY_ID)]);
    expect(
      (await report(FILES_ROOM_ID, "?afterFileId=702&count=2")).body.response,
    ).toEqual({ fileIds: [703], hasMore: false });
  });

  it("Page size over the limit (GetRoomRecoveryKeyMissingFilesRequestDto, model validation)", async () => {
    const { status, body } = await report(FILES_ROOM_ID, "?count=1001");

    expect(status).toBe(400);
    expect(body.response).toMatchObject({
      title: "One or more validation errors occurred.",
      status: 400,
      errors: { count: ["The field Count must be between 1 and 1000."] },
    });
    expect(body.error?.message).toBe(
      "The field Count must be between 1 and 1000. (Parameter 'count')",
    );
  });

  it("answers a query parameter out of range or not a number with the problem object of the model validation", async () => {
    const { status, body } = await report(
      FILES_ROOM_ID,
      "?afterFileId=-1&count=abc",
    );

    expect(status).toBe(400);
    expect(body.response?.errors).toEqual({
      afterFileId: ["The field AfterFileId must be between 0 and 2147483647."],
      count: ["The value 'abc' is not valid for Count."],
    });
  });

  it("Viewer or outsider (SecurityException)", async () => {
    filesHandle.current!.setCallerMayCreate(false);
    const viewer = await report(FILES_ROOM_ID);

    otherRoom({ ownerId: BOB, roomUserKeys: [memberKey(BOB)] });
    const outsider = await report(80);

    for (const { status, body } of [viewer, outsider]) {
      expect(status).toBe(403);
      expect(body.error?.message).toBe("Access denied");
    }
  });

  it("Archived room (CanCreateAsync)", async () => {
    otherRoom({ archived: true });

    const { status } = await report(80);

    expect(status).toBe(403);
  });

  it("No active key", async () => {
    filesHandle.current!.setRecoveryKey(null);

    expect(await report(FILES_ROOM_ID)).toEqual({
      status: 200,
      body: expect.objectContaining({
        response: { fileIds: [], hasMore: false },
      }),
    });
  });

  it("Report on SaaS (SecurityException)", async () => {
    filesHandle.current!.setSaas(true);

    const { status, body } = await report(FILES_ROOM_ID);

    expect(status).toBe(403);
    expect(body.error?.message).toBe("Access denied");
  });

  it("Room that is not private (ErrorMessage_PrivateRoomOnly)", async () => {
    otherRoom({ isPrivate: false });
    const notPrivate = await report(80);

    server.resetHandlers();
    otherRoom({ folders: [{ id: 81, title: "Drafts" }] });
    const folder = await report(81);

    for (const { status, body } of [notPrivate, folder]) {
      expect(status).toBe(400);
      expect(body.error?.message).toBe(
        "This action is only available in an encrypted room",
      );
    }
  });

  it("Unknown room (FileNotFoundException)", async () => {
    const { status, body } = await report(99);

    expect(status).toBe(404);
    expect(body.error?.message).toBe("The required file was not found");
    // The model validation and the SaaS check come first, as on the server.
    expect((await report(99, "?count=0")).status).toBe(400);
    filesHandle.current!.setSaas(true);
    expect((await report(99)).status).toBe(403);
  });

  it("answers the report of missing member keys as before with a recovery key present", async () => {
    filesHandle.current!.setFileKeys(701, [entryOf(CALLER), entryOf(KEY_ID)]);

    const body = (await (
      await fetch(`${api}/${FILES_ROOM_ID}/access/missing`)
    ).json()) as { response: Array<{ userId: string; fileIds: number[] }> };

    // The recovery key is no member: never listed, and its entry covers no one.
    expect(body.response).toEqual([
      { userId: CALLER, fileIds: [705] },
      { userId: BOB, fileIds: [701] },
    ]);
  });
});

describe("privacyroom mock - GET /privacyroom/recoveryKey/coverage (GetRecoveryKeyCoverage / RecoveryKeyManager.GetCoverageAsync)", () => {
  const api = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey`;
  const summary = async (query = "") => {
    const res = await fetch(`${api}/coverage${query}`);
    return {
      status: res.status,
      body: (await res.json()) as {
        response?: {
          totalFiles: number;
          uncoveredFiles: number;
          rooms: Array<Record<string, unknown>>;
          errors?: Record<string, string[]>;
        };
        error?: { message: string };
      },
    };
  };
  let keyId = "";
  const entryOf = (userId: string) => ({
    userId,
    publicKeyId: userId === keyId ? keyId : `key-${userId}`,
    privateKeyEnc: `wrap-${userId}`,
  });

  beforeEach(async () => {
    const created = await fetch(api, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withPassword({ publicKey: btoa("k".repeat(32)) })),
    });
    keyId = ((await created.json()) as { response: { id: string } }).response.id;
    filesHandle.current!.setFiles([
      { id: 701, title: "a.docx", encrypted: true },
      { id: 702, title: "b.docx", encrypted: true },
      { id: 703, title: "plain.docx", encrypted: false },
    ]);
    filesHandle.current!.setFileKeys(701, [entryOf(CALLER), entryOf(keyId)]);
    filesHandle.current!.setFileKeys(702, [entryOf(CALLER)]);
    server.use(
      ...encryptedFilesHandlers(PORT, {
        roomId: 60,
        title: "Archived room",
        ownerId: BOB,
        archived: true,
        initialFiles: [
          { id: 601, title: "c.docx", encrypted: true, fileKeys: [entryOf(BOB)] },
          { id: 602, title: "d.docx", encrypted: true, fileKeys: [] },
        ],
        withOtherRooms: true,
      }),
      ...encryptedFilesHandlers(PORT, {
        roomId: 90,
        title: "Ordinary room",
        isPrivate: false,
        initialFiles: [{ id: 901, title: "e.docx", encrypted: true, fileKeys: [] }],
        withOtherRooms: true,
      }),
      ...encryptedFilesHandlers(PORT, {
        roomId: 50,
        title: "Covered room",
        initialFiles: [
          { id: 501, title: "f.docx", encrypted: true, fileKeys: [entryOf(keyId)] },
        ],
        withOtherRooms: true,
      }),
    );
  });

  it("Portal with uncovered files", async () => {
    const { status, body } = await summary();

    expect(status).toBe(200);
    expect(body.response).toEqual({
      totalFiles: 5,
      uncoveredFiles: 3,
      uncheckedFiles: 2,
      formerKeyFiles: 0,
      rooms: [
        {
          roomId: 60,
          title: "Archived room",
          totalFiles: 2,
          uncoveredFiles: 2,
          uncheckedFiles: 0,
          formerKeyFiles: 0,
          archived: true,
          ownerId: BOB,
          ownerRemoved: false,
        },
        {
          roomId: FILES_ROOM_ID,
          title: "Private Room",
          totalFiles: 2,
          uncoveredFiles: 1,
          uncheckedFiles: 1,
          formerKeyFiles: 0,
          archived: false,
          ownerId: CALLER,
          ownerRemoved: false,
        },
      ],
    });
    // The totals do not depend on the page.
    expect((await summary("?startIndex=1&count=1")).body.response).toEqual({
      ...body.response,
      rooms: [body.response!.rooms[1]],
    });
  });

  it("After a pass", async () => {
    // Every file a member holds a key for gets the entry of the recovery key;
    // 602 has no holder.
    filesHandle.current!.setFileKeys(702, [entryOf(CALLER), entryOf(keyId)]);
    server.use(
      ...encryptedFilesHandlers(PORT, {
        roomId: 60,
        title: "Archived room",
        ownerId: BOB,
        archived: true,
        initialFiles: [
          {
            id: 601,
            title: "c.docx",
            encrypted: true,
            fileKeys: [entryOf(BOB), entryOf(keyId)],
          },
          { id: 602, title: "d.docx", encrypted: true, fileKeys: [] },
        ],
        withOtherRooms: true,
      }),
    );

    const { body } = await summary();

    expect(body.response?.uncoveredFiles).toBe(1);
    expect(body.response?.rooms).toEqual([
      expect.objectContaining({ roomId: 60, totalFiles: 2, uncoveredFiles: 1 }),
    ]);
  });

  it("Summary for somebody else or on SaaS (SecurityException)", async () => {
    for (const opts of [{ isOwner: false }, { isSaas: true }]) {
      server.use(...recoveryKeyHandlers(PORT, opts));

      const { status, body } = await summary();

      expect(status).toBe(403);
      expect(body.error?.message).toBe("Access denied");
    }
  });

  it("Summary while the app is off (ItemNotFoundException after the owner check)", async () => {
    server.use(...recoveryKeyHandlers(PORT, { isAppOff: true }));
    const { status, body } = await summary();
    expect(status).toBe(404);
    expect(body.error?.message).toBe("The end-to-end encrypted rooms app is turned off");

    server.use(...recoveryKeyHandlers(PORT, { isAppOff: true, isOwner: false }));
    expect((await summary()).status).toBe(403);
  });

  it("Summary without a recovery key (ItemNotFoundException)", async () => {
    recoveryHandle.current!.reset();

    const { status, body } = await summary();

    expect(status).toBe(404);
    expect(body.error?.message).toBe("The portal has no active recovery key");
  });

  it("Listed recovery administrator (RecoveryKeyManager.DemandRecoveryKeyAsync, ../server at 5d96086d61)", async () => {
    recoveryHandle.current!.setDocSpaceAdmin(BOB, true);
    recoveryHandle.current!.setCaller(BOB);
    expect((await summary()).status).toBe(403);

    recoveryHandle.current!.setCaller("user");
    await fetch(`${api}/admins`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withPassword({ userIds: [BOB] })),
    });
    recoveryHandle.current!.setCaller(BOB);
    expect((await summary()).status).toBe(200);
  });

  it("answers a page out of range with the problem object of the model validation", async () => {
    const { status, body } = await summary("?count=101");

    expect(status).toBe(400);
    expect(body.response?.errors).toEqual({
      count: ["The field Count must be between 1 and 100."],
    });
  });
});

describe("privacyroom mock - GET and PUT /privacyroom/recoveryKey/pin (GetRecoveryKeyPin, SetRecoveryKeyPin / RecoveryKeyManager.GetPinAsync, SetPinAsync)", () => {
  const URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey/pin`;
  const VALUE = btoa("p".repeat(189));
  const read = async () => {
    const res = await fetch(URL);
    return {
      status: res.status,
      body: (await res.json()) as {
        response?: { value?: string };
        error?: { message: string };
      },
    };
  };
  const write = async (body: unknown) => {
    const res = await fetch(URL, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return {
      status: res.status,
      body: (await res.json()) as {
        response?: { value?: string };
        error?: { message: string };
      },
    };
  };

  it("Value written and read", async () => {
    expect(await write({ value: VALUE })).toEqual({
      status: 200,
      body: expect.objectContaining({ response: { value: VALUE } }),
    });
    expect((await read()).body.response).toEqual({ value: VALUE });
  });

  it("Nothing stored", async () => {
    const { status, body } = await read();

    expect(status).toBe(200);
    expect(body.response).toEqual({});
  });

  it("Value too long or not base64 (TryDecodeCanonicalBase64)", async () => {
    await write({ value: VALUE });

    for (const body of [
      {},
      { value: "" },
      { value: "not base64!" },
      { value: ` ${VALUE}` },
      { value: btoa("p".repeat(1025)) },
    ]) {
      const refused = await write(body);
      expect(refused.status).toBe(400);
      expect(refused.body.error?.message).toBe(
        "Value does not fall within the expected range. (Parameter 'value')",
      );
    }
    expect((await read()).body.response).toEqual({ value: VALUE });
    expect((await write({ value: btoa("p".repeat(1024)) })).status).toBe(200);
  });

  it("Another user's value", async () => {
    await write({ value: VALUE });
    recoveryHandle.current!.setCaller(BOB);

    expect((await read()).body.response).toEqual({});
    expect(recoveryHandle.current!.getPins()).toEqual({ user: VALUE });
  });

  it("Link visitor", async () => {
    recoveryHandle.current!.setCaller(null);

    expect((await read()).status).toBe(401);
    expect((await write({ value: VALUE })).status).toBe(401);
    expect(recoveryHandle.current!.getPins()).toEqual({});
  });

  it("Stored record announced to the caller (QuotaSocketManager.ChangeRecoveryKeyPinAsync)", async () => {
    await write({ value: VALUE });
    await write({ value: "not base64" });

    // One announcement, for the stored value; the refused write sends none.
    expect(recoveryHandle.current!.getPinAnnouncements()).toHaveLength(1);
  });

  it("Pin record on SaaS (SecurityException)", async () => {
    server.use(...recoveryKeyHandlers(PORT, { isSaas: true }));

    for (const { status, body } of [await read(), await write({ value: VALUE })]) {
      expect(status).toBe(403);
      expect(body.error?.message).toBe("Access denied");
    }
  });

  it("Portal without a recovery key", async () => {
    expect(recoveryHandle.current!.getRecoveryKey()).toBeNull();

    await write({ value: VALUE });

    expect((await read()).body.response).toEqual({ value: VALUE });
  });
});

describe("privacyroom mock - recoveryKey/admins (GetRecoveryKeyAdmins, SetRecoveryKeyAdmins, ../server at 942309e0e2, 7977c80764, 9b9177d862, 644128ad00, 640ec3d804, 9c171683f4, d7a0a5623f)", () => {
  const KEY_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey`;
  const URL = `${KEY_URL}/admins`;
  const OWNER = "user";
  const ADMIN = "a0a0a0a0-0000-4000-8000-000000000001";
  const OTHER_ADMIN = "a0a0a0a0-0000-4000-8000-000000000002";
  const USER = "c0c0c0c0-0000-4000-8000-000000000003";
  type AdminsBody = {
    response?: { ownerId: string; userIds: string[] };
    error?: { message: string };
  };
  const read = async () => {
    const res = await fetch(URL);
    return { status: res.status, body: (await res.json()) as AdminsBody };
  };
  const write = async (userIds: unknown, passwordHash = RECOVERY_KEY_OWNER_PASSWORD_HASH) => {
    const res = await fetch(URL, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userIds, passwordHash }),
    });
    return { status: res.status, body: (await res.json()) as AdminsBody };
  };
  const withKey = async () => {
    await fetch(KEY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withPassword({ publicKey: btoa("k".repeat(32)) })),
    });
    recoveryHandle.current!.setDocSpaceAdmin(ADMIN, true);
    recoveryHandle.current!.setDocSpaceAdmin(OTHER_ADMIN, true);
  };

  it("Owner writes the list", async () => {
    await withKey();

    const written = await write([ADMIN, ADMIN]);

    expect(written.status).toBe(200);
    // A repeated id is stored once; the owner is named apart.
    expect(written.body.response).toEqual({ ownerId: OWNER, userIds: [ADMIN] });
    expect((await read()).body.response).toEqual({ ownerId: OWNER, userIds: [ADMIN] });
  });

  it("Somebody who is no DocSpace administrator named", async () => {
    await withKey();
    await write([ADMIN]);

    for (const userIds of [[USER], [ADMIN, "not-a-guid"], undefined]) {
      expect((await write(userIds)).status).toBe(400);
    }
    // RecoveryAdmins.Normalize counts the ids once a repeat is left out (../server at 9c171683f4).
    const repeated = Array.from({ length: 101 }, () => ADMIN);
    expect((await write(repeated)).status).toBe(200);
    expect(recoveryHandle.current!.getRecoveryAdmins()).toEqual([ADMIN]);
  });

  it("Listed administrator writes the list", async () => {
    await withKey();
    await write([ADMIN]);
    recoveryHandle.current!.setCaller(ADMIN);

    expect((await write([OTHER_ADMIN], recoveryPasswordHashOf(ADMIN))).status).toBe(200);
    expect(recoveryHandle.current!.getRecoveryAdmins()).toEqual([OTHER_ADMIN]);

    recoveryHandle.current!.setCaller(OWNER);
    await write([ADMIN]);
    recoveryHandle.current!.setCaller(ADMIN);
    expect((await write([ADMIN, OTHER_ADMIN], recoveryPasswordHashOf(ADMIN))).status).toBe(200);
    expect(recoveryHandle.current!.getRecoveryAdmins()).toEqual([ADMIN, OTHER_ADMIN]);
    expect((await read()).status).toBe(200);
  });

  it("Written by somebody else", async () => {
    await withKey();
    await write([ADMIN]);
    recoveryHandle.current!.setCaller(OTHER_ADMIN);

    const { status, body } = await write([ADMIN, OTHER_ADMIN], recoveryPasswordHashOf(OTHER_ADMIN));

    expect(status).toBe(403);
    expect(body.error?.message).toBe("Access denied");
    expect(recoveryHandle.current!.getRecoveryAdmins()).toEqual([ADMIN]);
  });

  it("Read by an administrator outside the list", async () => {
    await withKey();
    await write([ADMIN]);
    recoveryHandle.current!.setCaller(OTHER_ADMIN);

    expect((await read()).status).toBe(403);
  });

  it("Administrator demoted or disabled", async () => {
    await withKey();
    await write([ADMIN, OTHER_ADMIN]);

    // Demoted: no right at once, dropped from the stored list at the next read (RecoveryKeyManager.GetAdminsAsync).
    recoveryHandle.current!.setDocSpaceAdmin(ADMIN, false);
    recoveryHandle.current!.setCaller(ADMIN);
    expect((await read()).status).toBe(403);
    expect(recoveryHandle.current!.getRecoveryAdmins()).toEqual([ADMIN, OTHER_ADMIN]);
    recoveryHandle.current!.setCaller(OWNER);
    expect((await read()).body.response?.userIds).toEqual([OTHER_ADMIN]);
    recoveryHandle.current!.setDocSpaceAdmin(ADMIN, true);
    expect((await read()).body.response?.userIds).toEqual([OTHER_ADMIN]);

    // Disabled: dropped at once (RecoveryKeyManager.DropAdminAsync), and enabled again not listed.
    recoveryHandle.current!.setInactiveUsers([OTHER_ADMIN]);
    expect(recoveryHandle.current!.getRecoveryAdmins()).toEqual([]);
    recoveryHandle.current!.setInactiveUsers([]);
    expect((await read()).body.response?.userIds).toEqual([]);
    // Each cut is announced to the owner and the former list (PruneAdminsAsync, DropAdminAsync, ../server at 644128ad00).
    expect(recoveryHandle.current!.getAdminAnnouncements()).toEqual([
      [OWNER, ADMIN, OTHER_ADMIN],
      [OWNER, ADMIN, OTHER_ADMIN],
      [OWNER, OTHER_ADMIN],
    ]);
  });

  it("A change of the list is announced (RecoveryKeyManager.SetAdminsAsync, AnnounceAdminsAsync, ../server at 644128ad00)", async () => {
    await withKey();

    await write([ADMIN]);
    await write([ADMIN]);
    await write([OTHER_ADMIN]);
    await write([USER]);

    expect(recoveryHandle.current!.getAdminAnnouncements()).toEqual([
      [OWNER, ADMIN],
      [OWNER, OTHER_ADMIN, ADMIN],
    ]);
  });

  it("SaaS portal", async () => {
    server.use(...recoveryKeyHandlers(PORT, { isSaas: true }));

    for (const { status, body } of [await read(), await write([ADMIN])]) {
      expect(status).toBe(403);
      expect(body.error?.message).toBe("Access denied");
    }
  });

  it("No active key", async () => {
    recoveryHandle.current!.setDocSpaceAdmin(ADMIN, true);

    expect((await write([ADMIN])).status).toBe(200);
    expect((await read()).body.response).toEqual({ ownerId: OWNER, userIds: [ADMIN] });
    expect(recoveryHandle.current!.getRecoveryKey()).toBeNull();
  });

  it("A list cut down is announced", async () => {
    await withKey();
    await write([ADMIN, OTHER_ADMIN]);

    recoveryHandle.current!.setInactiveUsers([ADMIN]);

    expect(recoveryHandle.current!.getAdminAnnouncements().at(-1)).toEqual([
      OWNER,
      ADMIN,
      OTHER_ADMIN,
    ]);
  });

  it("Fifth person", async () => {
    const five = Array.from(
      { length: 5 },
      (_, i) => `f0f0f0f0-0000-4000-8000-00000000000${i}`,
    );
    for (const id of five) recoveryHandle.current!.setDocSpaceAdmin(id, true);
    await write(five.slice(0, 2));

    expect((await write(five)).status).toBe(400);
    expect(recoveryHandle.current!.getRecoveryAdmins()).toEqual(five.slice(0, 2));
    // A repeated id is counted once.
    expect((await write([...five.slice(0, 4), five[0]])).status).toBe(200);
  });

  it("Longer list stored earlier", async () => {
    const six = Array.from(
      { length: 6 },
      (_, i) => `e0e0e0e0-0000-4000-8000-00000000000${i}`,
    );
    server.use(
      ...recoveryKeyHandlers(PORT, {
        docSpaceAdmins: six,
        recoveryAdmins: six,
      }),
    );

    expect((await read()).body.response?.userIds).toEqual(six);
    expect((await write(six.slice(0, 5))).status).toBe(400);
    expect((await read()).body.response?.userIds).toEqual(six);
    expect((await write(six.slice(0, 4))).status).toBe(200);
    expect((await read()).body.response?.userIds).toEqual(six.slice(0, 4));
  });

  it("Order of the refusals (model binding, RecoveryKeyManager.SetAdminsAsync, RecoveryAdmins.Normalize)", async () => {
    const tooMany = Array.from({ length: 101 }, () => ADMIN);
    // Without a key: the list is refused as with one.
    expect((await write(tooMany)).status).toBe(400);
    expect((await write(undefined)).status).toBe(400);
    expect((await write([USER])).status).toBe(400);

    // Somebody else: an id that is no GUID is refused before the caller is.
    recoveryHandle.current!.setCaller(ADMIN);
    expect((await write(["not-a-guid"])).status).toBe(400);
    expect((await write(tooMany)).status).toBe(403);
  });
});

describe("privacyroom mock - the flag of the caller in the files settings (RecoveryKeyDto.IsRecoveryAdmin, ../server at bc77e10062, 81c4e22428)", () => {
  const KEY_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey`;
  const ADMIN = "a0a0a0a0-0000-4000-8000-000000000001";
  const withListedAdmin = async () => {
    await fetch(KEY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withPassword({ publicKey: btoa("k".repeat(32)) })),
    });
    recoveryHandle.current!.setDocSpaceAdmin(ADMIN, true);
    await fetch(`${KEY_URL}/admins`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userIds: [ADMIN], passwordHash: RECOVERY_KEY_OWNER_PASSWORD_HASH }),
    });
  };
  const listAdminWithoutKey = async () => {
    recoveryHandle.current!.setDocSpaceAdmin(ADMIN, true);
    await fetch(`${KEY_URL}/admins`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userIds: [ADMIN], passwordHash: RECOVERY_KEY_OWNER_PASSWORD_HASH }),
    });
  };

  it("Listed administrator without a recovery key (FilesSettingsDto.IsRecoveryAdmin, ../server at 7ce12ae468)", async () => {
    await listAdminWithoutKey();
    recoveryHandle.current!.setCaller(ADMIN);

    expect(recoveryHandle.current!.getSettingsRecoveryAdmin()).toBe(true);
    expect(recoveryHandle.current!.getSettingsRecoveryKey()).toBeNull();
  });

  it("Portal owner without a recovery key", async () => {
    await listAdminWithoutKey();

    expect(recoveryHandle.current!.getSettingsRecoveryAdmin()).toBeUndefined();
  });

  it("Anybody else without a recovery key", async () => {
    await listAdminWithoutKey();
    recoveryHandle.current!.setDocSpaceAdmin("a0a0a0a0-0000-4000-8000-000000000002", true);
    recoveryHandle.current!.setCaller("a0a0a0a0-0000-4000-8000-000000000002");

    expect(recoveryHandle.current!.getSettingsRecoveryAdmin()).toBeUndefined();
    // The default settings mock carries neither the key nor the mark.
    const settings = getFilesSettings();
    expect(settings).not.toHaveProperty("recoveryKey");
    expect(settings).not.toHaveProperty("isRecoveryAdmin");
  });

  it("Mark dropped with a key", async () => {
    await listAdminWithoutKey();
    await fetch(KEY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withPassword({ publicKey: btoa("k".repeat(32)) })),
    });
    recoveryHandle.current!.setCaller(ADMIN);

    expect(recoveryHandle.current!.getSettingsRecoveryAdmin()).toBeUndefined();
    expect(recoveryHandle.current!.getSettingsRecoveryKey()?.isRecoveryAdmin).toBe(true);
  });

  it("Answers of the creation and the replacement (PrivacyRoomController.CreateRecoveryKey, ReplaceRecoveryKey)", async () => {
    const send = async (method: string, publicKey: string) =>
      (
        (await (
          await fetch(KEY_URL, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(withPassword(namingCurrentKey(method, { publicKey }))),
          })
        ).json()) as { response: { isRecoveryAdmin?: boolean } }
      ).response;

    expect((await send("POST", btoa("k".repeat(32)))).isRecoveryAdmin).toBe(true);
    expect((await send("PUT", btoa("k".repeat(32)))).isRecoveryAdmin).toBe(true);
    expect((await send("PUT", btoa("m".repeat(32)))).isRecoveryAdmin).toBe(true);
  });

  it("Portal owner", async () => {
    await withListedAdmin();

    expect(recoveryHandle.current!.getSettingsRecoveryKey()?.isRecoveryAdmin).toBe(true);
  });

  it("Listed administrator", async () => {
    await withListedAdmin();
    recoveryHandle.current!.setCaller(ADMIN);

    expect(recoveryHandle.current!.getSettingsRecoveryKey()?.isRecoveryAdmin).toBe(true);
  });

  it("Anybody else", async () => {
    await withListedAdmin();
    recoveryHandle.current!.setCaller("c0c0c0c0-0000-4000-8000-000000000003");

    const key = recoveryHandle.current!.getSettingsRecoveryKey();

    expect(key?.state).toBe("active");
    expect(key).not.toHaveProperty("isRecoveryAdmin");
  });
});

describe("privacyroom mock - recoveryKey/users (GetRecoveryRooms, GetRecoveryFiles, GetRecoveryWraps, GetRecoveryUserKeys, SetRecoveryAccess, ../server at 2117c805ce to ae9cd6ceab)", () => {
  const KEY_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey`;
  const USER_URL = `${KEY_URL}/users/${BOB}`;
  const ROOM_URL = `${USER_URL}/rooms/${FILES_ROOM_ID}`;
  const OLD_KEY = "0e0e0e0e-0000-4000-8000-000000000001";
  const NEW_KEY = "0e0e0e0e-0000-4000-8000-000000000002";
  const LINK = "1e1e1e1e-0000-4000-8000-000000000003";
  type Body<T> = { response?: T; error?: { message: string } };
  const call = async <T,>(url: string, method = "GET", body?: unknown) => {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as Body<T> };
  };
  const entry = (userId: string, publicKeyId: string, privateKeyEnc: string) => ({
    userId,
    publicKeyId,
    privateKeyEnc,
  });
  let keyId = "";
  const withUser = async () => {
    const created = await call<{ id: string }>(
      KEY_URL,
      "POST",
      withPassword({ publicKey: btoa("k".repeat(32)) }),
    );
    keyId = created.body.response!.id;
    const ofKey = (wrap: string) => entry(keyId, keyId, wrap);
    filesHandle.current!.setFiles([
      // Needs access and has the organization's entry, beside those of others.
      {
        id: 1,
        title: "a.docx",
        fileKeys: [
          entry(CALLER, `key-${CALLER}`, "enc-caller"),
          entry(BOB, OLD_KEY, "enc-old"),
          entry(LINK, LINK, "enc-link"),
          ofKey("wrap-1"),
        ],
      },
      // Needs access, no entry of the organization.
      { id: 2, title: "b.docx", fileKeys: [] },
      // The user holds an entry under a current key.
      { id: 3, title: "c.docx", fileKeys: [entry(BOB, NEW_KEY, "enc-3")] },
      { id: 4, title: "d.docx", fileKeys: [entry(BOB, NEW_KEY, "enc-4"), ofKey("wrap-4")] },
      // Needs access and has the organization's entry.
      { id: 5, title: "e.docx", fileKeys: [ofKey("wrap-5")] },
    ]);
    recoveryHandle.current!.setUserKeys(BOB, [{ id: NEW_KEY, publicKey: "pk-new" }]);
  };
  const ofFile = (fileId: number) =>
    filesHandle.current!.getFile(fileId).fileKeys.filter((k) => k.userId === BOB);

  it("Rooms of a user", async () => {
    await withUser();

    const { status, body } = await call<{ rooms: Array<{ roomId: number }> }>(
      `${USER_URL}/rooms`,
    );

    // Rooms of earlier cases stay served on the port; this one is named once.
    expect(status).toBe(200);
    expect(body.response!.rooms.filter((r) => r.roomId === FILES_ROOM_ID)).toEqual([
      { roomId: FILES_ROOM_ID, title: "Private Room", filesToRecover: 3, recoverableFiles: 2, archived: false },
    ]);
    expect((await call(`${USER_URL}/rooms?count=101`)).status).toBe(400);
  });

  it("Files of a room", async () => {
    await withUser();

    const first = await call(`${ROOM_URL}/files?count=1`);
    const next = await call(`${ROOM_URL}/files?afterFileId=1`);

    expect(first.body.response).toEqual({ fileIds: [1], hasMore: true });
    expect(next.body.response).toEqual({ fileIds: [5], hasMore: false });
    expect((await call(`${ROOM_URL}/files?count=1001`)).status).toBe(400);
    expect((await call(`${USER_URL}/rooms/9999/files`)).status).toBe(404);
  });

  it("Keys of a user", async () => {
    await withUser();

    const { body } = await call(`${USER_URL}/keys`);

    expect(body.response).toEqual([{ id: NEW_KEY, publicKey: "pk-new" }]);
  });

  it("User with two pairs (The keys of a user tell which pair is the active one; RecoveryUserKeyDto.Date, ../server at 44c9c3538e)", async () => {
    await withUser();
    const pairs = [
      { id: OLD_KEY, publicKey: "pk-old", date: "2026-01-01T10:00:00.0000000Z" },
      { id: NEW_KEY, publicKey: "pk-new", date: "2026-06-01T10:00:00.0000000Z" },
    ];
    recoveryHandle.current!.setUserKeys(BOB, pairs);

    const { body } = await call(`${USER_URL}/keys`);

    expect(body.response).toEqual(pairs);
  });

  it("Archived room", async () => {
    await withUser();
    server.use(
      ...encryptedFilesHandlers(PORT, {
        roomId: 71,
        archived: true,
        initialFiles: [{ id: 71001, title: "f.docx", fileKeys: [entry(keyId, keyId, "wrap")] }],
      }),
    );

    // DemandRecoveryRoomAsync, ../server at b144fe88a8.
    expect((await call(`${USER_URL}/rooms/71/files`)).body.response).toEqual({ fileIds: [71001], hasMore: false });
    expect((await call(`${USER_URL}/rooms/71/wraps`, "POST", { fileIds: [71001] })).status).toBe(200);
    const written = await call(`${USER_URL}/rooms/71/access`, "PUT", [
      { fileId: 71001, publicKeyId: NEW_KEY, privateKeyEnc: "enc" },
    ]);
    expect(written.body.response).toEqual([{ fileId: 71001 }]);
    server.use(
      ...encryptedFilesHandlers(PORT, {
        roomId: 71,
        archived: true,
        initialFiles: [{ id: 71001, title: "f.docx", fileKeys: [entry(keyId, keyId, "wrap")] }],
      }),
    );
    const rooms = await call<{ rooms: Array<{ roomId: number; archived: boolean }> }>(`${USER_URL}/rooms`);
    expect(rooms.body.response!.rooms.find((r) => r.roomId === 71)?.archived).toBe(true);
  });

  it("File without an entry for the recovery key (RecoveryTargetsAsync, ../server at e516f8400a)", async () => {
    await withUser();

    const { body } = await call(`${ROOM_URL}/access`, "PUT", [
      { fileId: 2, publicKeyId: NEW_KEY, privateKeyEnc: "enc" },
      { fileId: 1, publicKeyId: NEW_KEY, privateKeyEnc: "enc" },
    ]);

    expect(body.response).toEqual([
      { fileId: 2, error: { statusCode: 404, message: "The required file was not found" } },
      { fileId: 1 },
    ]);
  });

  it("Entries given", async () => {
    await withUser();

    const { status, body } = await call(`${ROOM_URL}/wraps`, "POST", { fileIds: [5, 2, 1] });

    expect(status).toBe(200);
    expect(body.response).toEqual([
      { fileId: 1, privateKeyEnc: "wrap-1" },
      { fileId: 5, privateKeyEnc: "wrap-5" },
    ]);
  });

  it("Room the user may not read", async () => {
    await withUser();
    filesHandle.current!.setUnreadableUsers([BOB]);

    const { status, body } = await call(`${ROOM_URL}/wraps`, "POST", { fileIds: [1] });

    expect(status).toBe(403);
    expect(body.response).toBeUndefined();
  });

  it("File that needs no access", async () => {
    await withUser();

    const { body } = await call(`${ROOM_URL}/wraps`, "POST", { fileIds: [4, 1, 1, 999] });

    // File 4 is left out, file 1 is answered once, an unknown id is left out.
    expect(body.response).toEqual([{ fileId: 1, privateKeyEnc: "wrap-1" }]);
  });

  it("Too many files", async () => {
    await withUser();

    const ids = Array.from({ length: 201 }, (_, i) => i + 1);

    expect((await call(`${ROOM_URL}/wraps`, "POST", { fileIds: ids })).status).toBe(400);
    expect((await call(`${ROOM_URL}/wraps`, "POST", { fileIds: ["1"] })).status).toBe(400);
    expect(recoveryHandle.current!.getAudit()).toEqual([]);
  });

  it("An id named twice counts once (RecoveryKeyManager.MaxWraps, ../server at 90c9163a0a)", async () => {
    await withUser();

    const { status } = await call(`${ROOM_URL}/wraps`, "POST", {
      fileIds: Array.from({ length: 201 }, () => 1),
    });

    expect(status).toBe(200);
  });

  it("The room is checked before the body (GetRecoveryWrapsAsync at 90c9163a0a, SetRecoveryAccessAsync at ae9cd6ceab)", async () => {
    await withUser();
    const absent = `${USER_URL}/rooms/9999`;
    const ids = Array.from({ length: 201 }, (_, i) => i + 1);

    expect((await call(`${absent}/wraps`, "POST", { fileIds: ids })).status).toBe(404);
    expect((await call(`${absent}/wraps`, "POST", {})).status).toBe(404);
    expect(
      (await call(`${absent}/access`, "PUT", [
        { fileId: 1, publicKeyId: NEW_KEY, privateKeyEnc: "x" },
        { fileId: 1, publicKeyId: NEW_KEY, privateKeyEnc: "x" },
      ])).status,
    ).toBe(404);
    expect((await call(`${absent}/wraps`, "POST", { fileIds: ["1"] })).status).toBe(400);
    expect(
      (await call(`${absent}/access`, "PUT", [{ fileId: 1, publicKeyId: "not-a-guid" }])).status,
    ).toBe(400);
  });

  it("Audit", async () => {
    await withUser();

    await call(`${ROOM_URL}/wraps`, "POST", { fileIds: [1] });
    await call(`${ROOM_URL}/wraps`, "POST", { fileIds: [2] });

    // One event for the request that gave an entry, none for the one that gave none.
    expect(recoveryHandle.current!.getAudit()).toEqual([
      { action: "RecoveryKeyWrapsIssued", userId: BOB, roomId: FILES_ROOM_ID, fileIds: [1] },
    ]);
  });

  it("Entries stored", async () => {
    await withUser();

    const { status, body } = await call(`${ROOM_URL}/access`, "PUT", [
      { fileId: 1, publicKeyId: NEW_KEY, privateKeyEnc: "enc-new" },
    ]);

    expect(status).toBe(200);
    expect(body.response).toEqual([{ fileId: 1 }]);
    expect(ofFile(1)).toEqual([entry(BOB, NEW_KEY, "enc-new")]);
    expect(recoveryHandle.current!.getAudit()).toEqual([
      { action: "RecoveryKeyAccessRestored", userId: BOB, roomId: FILES_ROOM_ID, fileIds: [1] },
    ]);
    const rooms = await call<{ rooms: Array<{ roomId: number; filesToRecover: number }> }>(
      `${USER_URL}/rooms`,
    );
    expect(
      rooms.body.response!.rooms.find((r) => r.roomId === FILES_ROOM_ID)?.filesToRecover,
    ).toBe(2);
  });

  it("Key id outside the user's set", async () => {
    await withUser();

    const { body } = await call<Array<{ fileId: number; error?: { statusCode: number } }>>(
      `${ROOM_URL}/access`,
      "PUT",
      [
        { fileId: 1, publicKeyId: OLD_KEY, privateKeyEnc: "enc-new" },
        { fileId: 5, publicKeyId: NEW_KEY, privateKeyEnc: "enc-5" },
      ],
    );

    expect(body.response!.map((item) => item.error?.statusCode)).toEqual([400, undefined]);
    expect(ofFile(1)).toEqual([entry(BOB, OLD_KEY, "enc-old")]);
    expect(ofFile(5)).toEqual([entry(BOB, NEW_KEY, "enc-5")]);
  });

  it("Store that failed", async () => {
    await withUser();
    filesHandle.current!.setStoreFailure([5]);
    const more = await call<Array<{ fileId: number; error?: { statusCode: number } }>>(
      `${ROOM_URL}/access`,
      "PUT",
      [
        { fileId: 1, publicKeyId: NEW_KEY, privateKeyEnc: "" },
        { fileId: 5, publicKeyId: NEW_KEY, privateKeyEnc: "enc-5" },
      ],
    );
    expect(more.body.response!.map((item) => item.error?.statusCode)).toEqual([400, 500]);
    expect(ofFile(5)).toEqual([]);
  });

  it("File outside the room", async () => {
    await withUser();

    const { body } = await call<Array<{ fileId: number; error?: { statusCode: number } }>>(
      `${ROOM_URL}/access`,
      "PUT",
      [
        { fileId: 999, publicKeyId: NEW_KEY, privateKeyEnc: "enc" },
        { fileId: 5, publicKeyId: NEW_KEY, privateKeyEnc: "enc-5" },
      ],
    );

    expect(body.response!.map((item) => item.error?.statusCode)).toEqual([404, undefined]);
    expect(ofFile(5)).toEqual([entry(BOB, NEW_KEY, "enc-5")]);
    // A body that names a file twice stores nothing.
    const twice = await call(`${ROOM_URL}/access`, "PUT", [
      { fileId: 2, publicKeyId: NEW_KEY, privateKeyEnc: "enc-2" },
      { fileId: 2, publicKeyId: NEW_KEY, privateKeyEnc: "enc-2" },
    ]);
    expect(twice.status).toBe(400);
    expect(ofFile(2)).toEqual([]);
  });

  it("File that needs no access (write)", async () => {
    await withUser();

    const { body } = await call<Array<{ fileId: number; error?: { statusCode: number } }>>(
      `${ROOM_URL}/access`,
      "PUT",
      [{ fileId: 4, publicKeyId: NEW_KEY, privateKeyEnc: "enc-again" }],
    );

    expect(body.response![0].error?.statusCode).toBe(409);
    expect(ofFile(4)).toEqual([entry(BOB, NEW_KEY, "enc-4")]);
  });

  it("Key set that cannot be read (RecoveryKeyManager.ReadKeySetAsync, ../server at 4de99bbe6c)", async () => {
    await withUser();
    recoveryHandle.current!.setUnreadableKeySets([BOB]);

    for (const { status } of await Promise.all(everyRoute())) expect(status).toBe(409);
    expect(ofFile(1)).toEqual([entry(BOB, OLD_KEY, "enc-old")]);
  });

  it("User without a key pair (RecoveryKeyManager.HeldKeyIdsAsync, ../server at 4de99bbe6c)", async () => {
    await withUser();
    recoveryHandle.current!.setUserKeys(BOB, []);

    const answers = await Promise.all(everyRoute());
    expect(answers.map(({ status }) => status)).toEqual([200, 200, 409, 200, 409]);
  });

  it("User lost during the write (RecoveryKeyManager.DropUnlessReadAsync, ../server at 4de99bbe6c)", async () => {
    await withUser();
    recoveryHandle.current!.setLostDuringWrite([BOB]);
    const events = recoveryHandle.current!.getAudit().length;

    const { status, body } = await call<Array<{ fileId: number; error?: { statusCode: number } }>>(
      `${ROOM_URL}/access`,
      "PUT",
      [
        { fileId: 999, publicKeyId: NEW_KEY, privateKeyEnc: "enc" },
        { fileId: 5, publicKeyId: NEW_KEY, privateKeyEnc: "enc-5" },
      ],
    );

    expect(status).toBe(200);
    expect(body.response!.map((item) => item.error?.statusCode)).toEqual([404, 403]);
    expect(ofFile(5)).toEqual([]);
    expect(recoveryHandle.current!.getAudit()).toHaveLength(events);
  });

  it("No announcement", async () => {
    await withUser();
    const before = recoveryHandle.current!.getAnnouncements().length;

    await call(`${ROOM_URL}/access`, "PUT", [
      { fileId: 1, publicKeyId: NEW_KEY, privateKeyEnc: "enc-new" },
    ]);

    expect(recoveryHandle.current!.getAnnouncements()).toHaveLength(before);
    expect(recoveryHandle.current!.getPinAnnouncements()).toEqual([]);
  });

  const everyRoute = () => [
    call(`${USER_URL}/rooms`),
    call(`${ROOM_URL}/files`),
    call(`${ROOM_URL}/wraps`, "POST", { fileIds: [1] }),
    call(`${USER_URL}/keys`),
    call(`${ROOM_URL}/access`, "PUT", [{ fileId: 1, publicKeyId: NEW_KEY, privateKeyEnc: "x" }]),
  ];

  it("DocSpace administrator outside the list", async () => {
    await withUser();
    const admin = "a0a0a0a0-0000-4000-8000-000000000001";
    recoveryHandle.current!.setDocSpaceAdmin(admin, true);
    recoveryHandle.current!.setCaller(admin);

    for (const { status } of await Promise.all(everyRoute())) expect(status).toBe(403);
    expect(ofFile(1)).toEqual([entry(BOB, OLD_KEY, "enc-old")]);
  });

  it("Member of the room", async () => {
    await withUser();
    recoveryHandle.current!.setCaller(CALLER);

    for (const { status } of await Promise.all(everyRoute())) expect(status).toBe(403);
  });

  it("No recovery key", async () => {
    for (const { status, body } of await Promise.all(everyRoute())) {
      expect(status).toBe(404);
      expect(body.response).toBeUndefined();
    }
    await withUser();
    recoveryHandle.current!.setPrivateRoomsApp(false);
    for (const { status } of await Promise.all(everyRoute())) expect(status).toBe(404);
    recoveryHandle.current!.setPrivateRoomsApp(true);
    recoveryHandle.current!.setInactiveUsers([BOB]);
    for (const { status } of await Promise.all(everyRoute())) expect(status).toBe(404);
  });

  it("Entries of the recovery key", async () => {
    await withUser();

    const { body } = await call<Array<Record<string, unknown>>>(`${ROOM_URL}/wraps`, "POST", {
      fileIds: [1],
    });

    // Only the organization's entry: not the caller's, the user's or the link's.
    expect(body.response).toEqual([{ fileId: 1, privateKeyEnc: "wrap-1" }]);
  });
});

describe("privacyroom mock - GET /privacyroom/{roomId}/access/missing for a replaced key pair (EncryptionKeyPairDtoHelper.GetMissingFileKeysAsync -> FileDao.GetFilesWithoutCurrentKeyAsync, ../server at 1a58540efe)", () => {
  const missing = async () =>
    (
      (await (
        await fetch(`${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/${FILES_ROOM_ID}/access/missing`)
      ).json()) as { response: { userId: string; fileIds: number[] }[] }
    ).response;
  const entry = (userId: string, publicKeyId: string) => ({
    userId,
    publicKeyId,
    privateKeyEnc: `wrap-${publicKeyId}`,
  });

  beforeEach(() => {
    filesHandle.current!.setRoomUserKeys([memberKey(CALLER), memberKey(BOB)]);
    filesHandle.current!.setFiles([
      { id: 711, title: "a.docx", encrypted: true },
      { id: 712, title: "b.docx", encrypted: true },
    ]);
    for (const id of [711, 712]) {
      filesHandle.current!.setFileKeys(id, [
        entry(CALLER, `key-${CALLER}`),
        entry(BOB, `key-${BOB}`),
      ]);
    }
  });

  it("Member replaced the key", async () => {
    filesHandle.current!.setRoomUserKeys([
      memberKey(CALLER),
      { ...memberKey(BOB), id: "key-bob-new", publicKey: "pk-bob-new" },
    ]);

    expect(await missing()).toEqual([{ userId: BOB, fileIds: [711, 712] }]);
  });

  it("Entries written again", async () => {
    filesHandle.current!.setRoomUserKeys([
      memberKey(CALLER),
      { ...memberKey(BOB), id: "key-bob-new", publicKey: "pk-bob-new" },
    ]);
    for (const id of [711, 712]) {
      filesHandle.current!.setFileKeys(id, [
        entry(CALLER, `key-${CALLER}`),
        entry(BOB, "key-bob-new"),
      ]);
    }

    expect(await missing()).toEqual([]);
  });

  it("Released client", async () => {
    filesHandle.current!.setRoomUserKeys([
      memberKey(CALLER),
      { ...memberKey(BOB), id: "key-bob-new", publicKey: "pk-bob-new" },
    ]);

    const answer = await missing();

    expect(answer).toHaveLength(1);
    expect(Object.keys(answer[0]).sort()).toEqual(["fileIds", "userId"]);
  });
});

describe("privacyroom mock - the key and the list by a recovery administrator, with the caller's own password (CreateRecoveryKey, ReplaceRecoveryKey, SetRecoveryKeyAdmins, ../server at 7c8d86f53c, d7a0a5623f)", () => {
  const KEY_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey`;
  const ADMIN = "a0a0a0a0-0000-4000-8000-000000000001";
  const OUTSIDER = "a0a0a0a0-0000-4000-8000-000000000002";
  const KEY_A = btoa("k".repeat(32));
  const KEY_B = btoa("m".repeat(32));
  const sendKey = async (method: "POST" | "PUT", publicKey: string, passwordHash?: string) => {
    const res = await fetch(KEY_URL, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        namingCurrentKey(method, passwordHash === undefined ? { publicKey } : { publicKey, passwordHash }),
      ),
    });
    return {
      status: res.status,
      body: (await res.json()) as { response?: { id: string; isRecoveryAdmin?: boolean }; error?: { message: string } },
    };
  };
  const writeList = async (userIds: string[], passwordHash?: string) =>
    (
      await fetch(`${KEY_URL}/admins`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(passwordHash === undefined ? { userIds } : { userIds, passwordHash }),
      })
    ).status;

  beforeEach(async () => {
    recoveryHandle.current!.setDocSpaceAdmin(ADMIN, true);
    recoveryHandle.current!.setDocSpaceAdmin(OUTSIDER, true);
    await writeList([ADMIN], RECOVERY_KEY_OWNER_PASSWORD_HASH);
    recoveryHandle.current!.setCaller(ADMIN);
  });

  it("Recovery administrator creates the key", async () => {
    const { status, body } = await sendKey("POST", KEY_A, recoveryPasswordHashOf(ADMIN));

    expect(status).toBe(201);
    expect(body.response?.isRecoveryAdmin).toBe(true);
    expect(recoveryHandle.current!.getRecoveryKey()?.publicKey).toBe(KEY_A);
  });

  it("Not the owner", async () => {
    recoveryHandle.current!.setCaller(OUTSIDER);

    expect((await sendKey("POST", KEY_A, recoveryPasswordHashOf(OUTSIDER))).status).toBe(403);
    expect(recoveryHandle.current!.getRecoveryKey()).toBeNull();
  });

  it("Key without wraps replaced", async () => {
    const created = await sendKey("POST", KEY_A, recoveryPasswordHashOf(ADMIN));

    const replaced = await sendKey("PUT", KEY_B, recoveryPasswordHashOf(ADMIN));

    expect(replaced.status).toBe(200);
    expect(replaced.body.response?.id).not.toBe(created.body.response?.id);
    expect(recoveryHandle.current!.getRecoveryKey()?.publicKey).toBe(KEY_B);
  });

  it("Replacement by somebody else or on SaaS", async () => {
    await sendKey("POST", KEY_A, recoveryPasswordHashOf(ADMIN));
    recoveryHandle.current!.setCaller(OUTSIDER);

    expect((await sendKey("PUT", KEY_B, recoveryPasswordHashOf(OUTSIDER))).status).toBe(403);
    expect(recoveryHandle.current!.getRecoveryKey()?.publicKey).toBe(KEY_A);
  });

  it("Password correct", async () => {
    expect((await sendKey("POST", KEY_A, recoveryPasswordHashOf(ADMIN))).status).toBe(201);
    expect((await sendKey("PUT", KEY_B, recoveryPasswordHashOf(ADMIN))).status).toBe(200);
  });

  it("Password missing or wrong", async () => {
    expect((await sendKey("POST", KEY_A)).status).toBe(400);
    expect((await sendKey("POST", KEY_A, "wrong")).status).toBe(403);
    expect(recoveryHandle.current!.getRecoveryKey()).toBeNull();

    await sendKey("POST", KEY_A, recoveryPasswordHashOf(ADMIN));
    expect((await sendKey("PUT", KEY_B, "wrong")).status).toBe(403);
    expect(recoveryHandle.current!.getRecoveryKey()?.publicKey).toBe(KEY_A);
  });

  it("Password of another account", async () => {
    const { status, body } = await sendKey("POST", KEY_A, RECOVERY_KEY_OWNER_PASSWORD_HASH);

    expect(status).toBe(403);
    expect(body.error?.message).toBe("The password is wrong");
    expect(recoveryHandle.current!.getRecoveryKey()).toBeNull();
  });

  it("Attempts blocked", async () => {
    recoveryHandle.current!.setPasswordBlocked(ADMIN, true);

    const { status, body } = await sendKey("POST", KEY_A, recoveryPasswordHashOf(ADMIN));

    expect(status).toBe(403);
    expect(body.error?.message).not.toBe("The password is wrong");
    expect(recoveryHandle.current!.getRecoveryKey()).toBeNull();
    expect(await writeList([ADMIN, OUTSIDER], recoveryPasswordHashOf(ADMIN))).toBe(403);
    expect(recoveryHandle.current!.getRecoveryAdmins()).toEqual([ADMIN]);
  });

  it("Attempts blocked and a wrong password carry their types (RecoveryKeyManager.DemandPasswordAsync, RecoveryKeyPasswordBlockedException, RecoveryKeyPasswordRefusedException, ../server at 7c8d86f53c, d7a0a5623f)", async () => {
    const list = (passwordHash: string) =>
      fetch(`${KEY_URL}/admins`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds: [ADMIN, OUTSIDER], passwordHash }),
      }).then(async (res) => ({
        status: res.status,
        type: ((await res.json()) as { error?: { type?: string } }).error?.type,
      }));

    const wrong = await list("wrong");
    recoveryHandle.current!.setPasswordBlocked(ADMIN, true);
    const blocked = await list(recoveryPasswordHashOf(ADMIN));

    expect(wrong).toEqual({ status: 403, type: PASSWORD_REFUSED_TYPE });
    expect(blocked).toEqual({ status: 403, type: PASSWORD_BLOCKED_TYPE });
    expect(recoveryHandle.current!.getRecoveryAdmins()).toEqual([ADMIN]);
  });

  it("List changed", async () => {
    expect(await writeList([ADMIN, OUTSIDER])).toBe(400);
    expect(await writeList([ADMIN, OUTSIDER], "wrong")).toBe(403);
    expect(recoveryHandle.current!.getRecoveryAdmins()).toEqual([ADMIN]);

    expect(await writeList([ADMIN, OUTSIDER], recoveryPasswordHashOf(ADMIN))).toBe(200);
    expect(recoveryHandle.current!.getRecoveryAdmins()).toEqual([ADMIN, OUTSIDER]);
  });
});

describe("privacyroom mock - the private rooms of the portal for a recovery administrator (GetRecoveryKeyRooms, FileStorageService.AddRecoveryRoomMemberAsync and AssignRecoveryRoomOwnerAsync, ../server at f94846cde3, 68a111ee83, 7334b44752, b56a3b5e8a, a522610f57)", () => {
  const KEY_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey`;
  const ROOMS_URL = `${KEY_URL}/rooms`;
  const CAROL = "c4c4c4c4-0000-4000-8000-000000000001";
  const DAVE = "d4d4d4d4-0000-4000-8000-000000000002";
  const OUTSIDER = "a0a0a0a0-0000-4000-8000-000000000009";
  const RECOVERY_ID = () => recoveryHandle.current!.getRecoveryKey()!.id;
  type Room = Record<string, unknown> & { roomId: number };
  type Page = { total: number; hasMore: boolean; verifiedOn?: string; readOn: string; rooms: Room[] };
  const listRooms = async (query = "", headers: Record<string, string> = {}) => {
    const res = await fetch(`${ROOMS_URL}${query}`, { headers });
    const text = await res.text();
    return {
      status: res.status,
      body: (text ? JSON.parse(text) : {}) as { response?: Page; error?: { message: string; type?: string } },
    };
  };
  const put = async (path: string, body: unknown, headers: Record<string, string> = {}) => {
    const res = await fetch(`${ROOMS_URL}/${FILES_ROOM_ID}/${path}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    return {
      status: res.status,
      body: (text ? JSON.parse(text) : {}) as {
        response?: Record<string, unknown>;
        error?: { message: string; type?: string };
      },
    };
  };
  const addMember = (userId: string, access = 11, headers?: Record<string, string>) =>
    put("members", { userId, access }, headers);
  const assignOwner = (userId: string, headers?: Record<string, string>) =>
    put("owner", { userId }, headers);
  const thisRoom = async () =>
    (await listRooms()).body.response!.rooms.find((r) => r.roomId === FILES_ROOM_ID)!;
  const members = () =>
    roomsOfPort(PORT)
      .find((r) => r.roomId === FILES_ROOM_ID)!
      .members()
      .map((m) => m.userId);

  beforeEach(async () => {
    await fetch(KEY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withPassword({ publicKey: btoa("k".repeat(32)) })),
    });
    filesHandle.current!.setRoomUserKeys([memberKey(CALLER), memberKey(BOB)]);
    filesHandle.current!.setFiles([
      { id: 721, title: "a.docx", encrypted: true },
      { id: 722, title: "b.docx", encrypted: true },
    ]);
    filesHandle.current!.setFileKeys(721, [
      { userId: CALLER, publicKeyId: `key-${CALLER}`, privateKeyEnc: "w" },
      { userId: RECOVERY_ID(), publicKeyId: RECOVERY_ID(), privateKeyEnc: "r" },
    ]);
    filesHandle.current!.setFileKeys(722, [
      { userId: CALLER, publicKeyId: `key-${CALLER}`, privateKeyEnc: "w" },
    ]);
    recoveryHandle.current!.setUserKeys(CAROL, [{ id: "carol-1", publicKey: "pk-carol" }]);
    recoveryHandle.current!.setUserKeys(BOB, [{ id: `key-${BOB}`, publicKey: `pk-${BOB}` }]);
  });

  it("Room of an acting owner", async () => {
    expect(await thisRoom()).toEqual({
      roomId: FILES_ROOM_ID,
      title: "Private Room",
      ownerId: CALLER,
      ownerDisabled: false,
      ownerRemoved: false,
      archived: false,
      totalFiles: 2,
      uncoveredFiles: 1,
      uncheckedFiles: 1,
      formerKeyFiles: 0,
    });
  });

  it("Recovery administrator and the rooms list", async () => {
    // The exception of the requirement: the room with its owner, marks and counts, and no file, member or entry.
    expect(Object.keys(await thisRoom()).sort()).toEqual(
      ["archived", "formerKeyFiles", "ownerDisabled", "ownerId", "ownerRemoved", "roomId", "title", "totalFiles", "uncheckedFiles", "uncoveredFiles"],
    );
  });

  it("Room whose owner was removed", async () => {
    recoveryHandle.current!.setInactiveUsers([CALLER]);
    expect((await thisRoom()).ownerDisabled).toBe(true);
    recoveryHandle.current!.setInactiveUsers([]);
    recoveryHandle.current!.setRemovedUsers([CALLER]);
    expect((await thisRoom()).ownerRemoved).toBe(true);
  });

  it("Archived room", async () => {
    server.use(
      ...encryptedFilesHandlers(PORT, {
        roomId: 90,
        ownerId: CALLER,
        currentUserId: CALLER,
        archived: true,
        initialFiles: [{ id: 901, title: "old.docx", encrypted: true }],
      }),
    );

    const listed = (await listRooms()).body.response!.rooms.find((r) => r.roomId === 90);

    expect(listed?.archived).toBe(true);
    const res = await fetch(`${ROOMS_URL}/90/members`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: CAROL, access: 11 }),
    });
    expect(res.status).toBe(403);
  });

  it("Pages read one after another", async () => {
    const seen: number[] = [];
    let after = 0;
    for (;;) {
      const page = (await listRooms(`?afterRoomId=${after}&count=1`)).body.response!;
      seen.push(...page.rooms.map((r) => r.roomId));
      if (!page.hasMore) break;
      after = page.rooms.at(-1)!.roomId;
    }
    expect(seen).toEqual(Array.from(new Set(seen)).sort((a, b) => a - b));
    expect(seen).toContain(FILES_ROOM_ID);
    expect((await listRooms("?count=0")).status).toBe(400);
    expect((await listRooms("?count=101")).status).toBe(400);
  });

  it("Top of the answer", async () => {
    const first = (await listRooms("?count=1")).body.response!;
    expect(first).not.toHaveProperty("verifiedOn");
    expect(first.total).toBe(roomsOfPort(PORT).filter((r) => r.coverage(RECOVERY_ID())).length);

    recoveryHandle.current!.setVerifiedOn("2026-12-18T10:15:00.0000000Z");
    const second = (await listRooms(`?afterRoomId=${first.rooms[0].roomId}`)).body.response!;
    expect(second.verifiedOn).toBe("2026-12-18T10:15:00.0000000Z");
    expect(second.total).toBe(first.total);
  });

  it("Member added to a room with an acting owner", async () => {
    const { status, body } = await addMember(CAROL, 11);

    expect(status).toBe(200);
    expect(body.response).toEqual({ roomId: FILES_ROOM_ID, userId: CAROL, access: 11 });
    expect(members()).toContain(CAROL);
    expect(recoveryHandle.current!.getRoomHistory()).toEqual([
      { roomId: FILES_ROOM_ID, action: "RoomUserAddedByOrganization", userId: CAROL, by: "user" },
    ]);
    expect(recoveryHandle.current!.getEmails().map((e) => e.to)).toEqual([CALLER]);
    expect(recoveryHandle.current!.getAudit().map((e) => e.action)).toEqual(["RoomUserAddedByOrganization"]);
  });

  it("Files of the added member", async () => {
    await addMember(CAROL, 11);

    const res = await fetch(`${KEY_URL}/users/${CAROL}/rooms`);
    const rooms = ((await res.json()) as { response: { rooms: Array<{ roomId: number; recoverableFiles: number }> } }).response.rooms;

    expect(rooms.find((r) => r.roomId === FILES_ROOM_ID)?.recoverableFiles).toBe(1);
    expect(
      filesHandle.current!.getFiles().some((f) => f.fileKeys.some((k) => String(k.userId) === CAROL)),
    ).toBe(false);
  });

  it("Guest, group or user without a personal key", async () => {
    recoveryHandle.current!.setUserKeys(DAVE, [{ id: "dave-1", publicKey: "pk-dave" }]);
    recoveryHandle.current!.setGuests([DAVE]);
    expect((await addMember(DAVE)).status).toBe(422);
    recoveryHandle.current!.setGuests([]);
    recoveryHandle.current!.setGroups([DAVE]);
    expect((await addMember(DAVE)).status).toBe(400);
    recoveryHandle.current!.setGroups([]);
    recoveryHandle.current!.setInactiveUsers([DAVE]);
    expect((await addMember(DAVE)).status).toBe(400);
    recoveryHandle.current!.setInactiveUsers([]);
    expect((await addMember(OUTSIDER)).status).toBe(403);
    expect(members()).not.toContain(DAVE);
    expect(members()).not.toContain(OUTSIDER);
  });

  it("Role the type of the user is not offered", async () => {
    recoveryHandle.current!.setUsers([CAROL]);

    expect((await addMember(CAROL, 9)).status).toBe(400);
    expect(members()).not.toContain(CAROL);
    expect((await addMember(CAROL, 11)).status).toBe(200);
  });

  it("Refusals of the addition in the server's order", async () => {
    // AddRecoveryRoomMemberAsync: the role before the membership, the membership before the personal key.
    expect((await addMember(BOB, 1)).status).toBe(400);
    recoveryHandle.current!.setUserKeys(BOB, []);
    expect((await addMember(BOB)).status).toBe(409);
  });

  it("Role of the owner", async () => {
    // ReadWrite, the full access of the owner, is no role the room offers to an added member.
    expect((await addMember(CAROL, 1)).status).toBe(400);
    expect(members()).not.toContain(CAROL);
  });

  it("Letter to the owner", async () => {
    await addMember(CAROL, 11);

    const [email] = recoveryHandle.current!.getEmails();
    expect(email.roomLink).toContain(String(FILES_ROOM_ID));
    expect(email.roomLink).not.toContain("Private Room");
    // The mock keeps no notification settings: the letter goes whatever they are.
  });

  it("Owner adds a member through this route", async () => {
    // The caller, the portal owner, is the acting owner of the room.
    roomsOfPort(PORT).find((r) => r.roomId === FILES_ROOM_ID)!.setOwner("user");

    expect((await addMember(CAROL, 11)).status).toBe(200);
    expect(recoveryHandle.current!.getEmails()).toEqual([]);
    expect(recoveryHandle.current!.getRoomHistory()).toHaveLength(1);
  });

  it("Person who is a member already", async () => {
    expect((await addMember(BOB)).status).toBe(409);
    expect(members().filter((id) => id === BOB)).toHaveLength(1);
  });

  it("Refusals told apart", async () => {
    recoveryHandle.current!.setUserKeys(DAVE, [{ id: "dave-1", publicKey: "pk-dave" }]);
    recoveryHandle.current!.setGuests([DAVE]);
    const guest = await addMember(DAVE);
    const noKey = await addMember(OUTSIDER);
    const member = await addMember(BOB);

    expect([guest.status, noKey.status, member.status]).toEqual([422, 403, 409]);
    expect(noKey.body.error?.type).toBe("ASC.Web.Studio.Core.EncryptionKeyNotSetException");
    expect((await listRooms()).status).toBe(200);
  });

  it("Owner assigned", async () => {
    recoveryHandle.current!.setRemovedUsers([CALLER]);
    filesHandle.current!.setFileKeys(721, [
      { userId: BOB, publicKeyId: `key-${BOB}`, privateKeyEnc: "b" },
      { userId: RECOVERY_ID(), publicKeyId: RECOVERY_ID(), privateKeyEnc: "r" },
    ]);
    recoveryHandle.current!.setDocSpaceAdmin(BOB, true);

    const { status, body } = await assignOwner(BOB);

    expect(status).toBe(200);
    expect(body.response).toEqual({ roomId: FILES_ROOM_ID, ownerId: BOB });
    expect((await thisRoom()).ownerId).toBe(BOB);
    expect(recoveryHandle.current!.getRoomHistory().map((e) => e.action)).toEqual(["RoomChangeOwner"]);
    expect(recoveryHandle.current!.getAudit().map((e) => e.action)).toEqual(["RecoveryKeyRoomOwnerAssigned"]);
  });

  it("Archived room whose owner is gone", async () => {
    const archived: { current: EncryptedFilesHandlerHandle | null } = { current: null };
    server.use(
      ...encryptedFilesHandlers(PORT, {
        roomId: 90,
        ownerId: DAVE,
        currentUserId: CALLER,
        archived: true,
        initialFiles: [{ id: 901, title: "old.docx", encrypted: true }],
        handle: archived,
      }),
    );
    archived.current!.setRoomUserKeys([memberKey(DAVE), memberKey(BOB)]);
    archived.current!.setRecoveryKey({ id: RECOVERY_ID(), state: "active" });
    recoveryHandle.current!.setRemovedUsers([DAVE]);
    recoveryHandle.current!.setDocSpaceAdmin(BOB, true);

    // DemandRecoveryRoomAsync(allowArchived: true) in AssignRecoveryRoomOwnerAsync.
    const res = await fetch(`${ROOMS_URL}/90/owner`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: BOB }),
    });

    expect(res.status).toBe(200);
    const listed = (await listRooms()).body.response!.rooms.find((r) => r.roomId === 90);
    expect(listed).toMatchObject({ ownerId: BOB, archived: true });
  });

  // AssignRecoveryRoomOwnerAsync, ../server at 69b55f9ef7.
  it("Acting owner", async () => {
    filesHandle.current!.setFileKeys(721, [
      { userId: BOB, publicKeyId: `key-${BOB}`, privateKeyEnc: "b" },
      { userId: RECOVERY_ID(), publicKeyId: RECOVERY_ID(), privateKeyEnc: "r" },
    ]);

    expect((await assignOwner(BOB)).status).toBe(200);

    expect((await thisRoom()).ownerId).toBe(BOB);
    const former = roomsOfPort(PORT)
      .find((r) => r.roomId === FILES_ROOM_ID)!
      .members()
      .find((m) => m.userId === CALLER);
    expect(former?.access).toBe(9);
    expect(recoveryHandle.current!.getEmails().map((e) => e.to)).toEqual([CALLER]);
  });

  // AssignRecoveryRoomOwnerAsync, ../server at 4b1f1e1a55.
  it("Acting owner of the user type", async () => {
    recoveryHandle.current!.setUsers([CALLER]);
    filesHandle.current!.setFileKeys(721, [
      { userId: BOB, publicKeyId: `key-${BOB}`, privateKeyEnc: "b" },
      { userId: RECOVERY_ID(), publicKeyId: RECOVERY_ID(), privateKeyEnc: "r" },
    ]);

    expect((await assignOwner(BOB)).status).toBe(200);

    const former = roomsOfPort(PORT)
      .find((r) => r.roomId === FILES_ROOM_ID)!
      .members()
      .find((m) => m.userId === CALLER);
    expect(former?.access).toBe(11);
  });

  it("Present owner named", async () => {
    expect((await assignOwner(CALLER)).status).toBe(200);
    expect(recoveryHandle.current!.getAudit()).toEqual([]);
    expect(recoveryHandle.current!.getRoomHistory()).toEqual([]);
  });

  it("Candidate who is no member", async () => {
    recoveryHandle.current!.setRemovedUsers([CALLER]);

    expect((await assignOwner(CAROL)).status).toBe(400);
    expect((await thisRoom()).ownerId).toBe(CALLER);
  });

  it("Candidate without the file keys", async () => {
    recoveryHandle.current!.setRemovedUsers([CALLER]);
    recoveryHandle.current!.setDocSpaceAdmin(BOB, true);

    expect((await assignOwner(BOB)).status).toBe(409);
    expect((await thisRoom()).ownerId).toBe(CALLER);
  });

  it("Member without a personal key", async () => {
    recoveryHandle.current!.setRemovedUsers([CALLER]);
    recoveryHandle.current!.setUserKeys(BOB, []);

    const { status, body } = await assignOwner(BOB);

    expect(status).toBe(403);
    expect(body.error?.type).toBe("ASC.Web.Studio.Core.EncryptionKeyNotSetException");
    expect((await thisRoom()).ownerId).toBe(CALLER);
  });

  it("Candidate who is a guest or a user", async () => {
    recoveryHandle.current!.setRemovedUsers([CALLER]);
    recoveryHandle.current!.setUsers([BOB]);
    recoveryHandle.current!.setUserKeys(BOB, []);

    const user = await assignOwner(BOB);

    // AssignRecoveryRoomOwnerAsync: the type of the user before the personal key, whatever the role in the room.
    expect(user.status).toBe(403);
    expect(user.body.error?.type).toBeUndefined();
    recoveryHandle.current!.setUsers([]);
    recoveryHandle.current!.setGuests([BOB]);
    expect((await assignOwner(BOB)).status).toBe(403);
    expect((await thisRoomAsOwner()).ownerId).toBe(CALLER);
  });

  it("No list of members", () => {
    // No route of a recovery administrator reads the members of a room (PrivacyRoomController at 640ec3d804).
    const reads = recoveryKeyHandlers(PORT)
      .map((handler) => handler.info as { method: unknown; path: unknown })
      .filter((info) => info.method === "GET")
      .map((info) => String(info.path));

    expect(reads.filter((path) => /\/rooms\/[^/]+\/(members|owner)$/.test(path))).toEqual([]);
  });

  it("Routes of the rooms and of the check", async () => {
    recoveryHandle.current!.setDocSpaceAdmin(OUTSIDER, true);
    recoveryHandle.current!.setCaller(OUTSIDER);

    expect((await listRooms()).status).toBe(403);
    expect((await addMember(CAROL)).status).toBe(403);
    recoveryHandle.current!.setRemovedUsers([CALLER]);
    expect((await assignOwner(BOB)).status).toBe(403);
    expect(members()).not.toContain(CAROL);
    expect((await thisRoomAsOwner()).ownerId).toBe(CALLER);
  });

  it("API key or token", async () => {
    const token = { Authorization: "Bearer token" };
    // A browser session sends its cookie value in the same header and passes.
    expect((await listRooms("", { Authorization: "asc-auth-cookie-value" })).status).toBe(200);

    const refused = await listRooms("?count=0", token);
    // SessionOnlyAttribute: before the model validation, with an empty body.
    expect(refused.status).toBe(403);
    expect(refused.body).toEqual({});
    expect((await addMember(CAROL, 11, token)).status).toBe(403);
    recoveryHandle.current!.setRemovedUsers([CALLER]);
    expect((await assignOwner(BOB, token)).status).toBe(403);
    expect(members()).not.toContain(CAROL);
    expect(recoveryHandle.current!.getRoomHistory()).toEqual([]);
  });

  it("answers 403 on SaaS before anything else", async () => {
    server.use(...recoveryKeyHandlers(PORT, { isSaas: true }));

    expect((await listRooms()).status).toBe(403);
    expect((await addMember(CAROL)).status).toBe(403);
    expect((await listRooms("?count=0")).status).toBe(400);
    server.resetHandlers();
  });

  const thisRoomAsOwner = async () => {
    recoveryHandle.current!.setCaller("user");
    return thisRoom();
  };
});

describe("privacyroom mock - the check of the entries of the recovery key (RecoveryKeyManager.GetRoomWrapsAsync, GetRoomHeadersAsync, DeleteRoomWrapsAsync, SetVerifiedAsync, ../server at 9671a42ea6, 854ac14299, 80684e659d, 571a4e579c, 3406977ff9)", () => {
  const KEY_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey`;
  const ROOM_URL = `${KEY_URL}/rooms/${FILES_ROOM_ID}`;
  const MAKER = "a1b2c3d4-0000-4000-8000-00000000abcd";
  const KEY_ID = () => recoveryHandle.current!.getRecoveryKey()!.id;
  /** A version 3 wrap of 102 bytes made by `maker`, as IsWrapOf reads it. */
  const wrapBy = (maker: string, seed: number) => {
    const bytes = new Uint8Array(102).fill(seed);
    bytes[4] = 3;
    const hex = maker.replace(/-/g, "");
    for (let i = 0; i < 16; i += 1) bytes[38 + i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return btoa(String.fromCharCode(...Array.from(bytes)));
  };
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(`${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return {
      status: res.status,
      body: (await res.json()) as { response?: unknown; error?: { message: string; type?: string } },
    };
  };
  const wraps = (query = "") => call("GET", `${ROOM_URL}/wraps${query}`);
  const headers = (fileIds: unknown) => call("POST", `${ROOM_URL}/headers`, { fileIds });
  const deleteWraps = (fileIds: unknown, passwordHash?: string, id: string | null = KEY_ID()) =>
    call("DELETE", `${ROOM_URL}/wraps`, {
      ...(id === null ? {} : { id }),
      fileIds,
      ...(passwordHash === undefined ? {} : { passwordHash }),
    });
  const readOn = async () => ((await call("GET", `${KEY_URL}/rooms`)).body.response as { readOn: string }).readOn;
  const verified = async (id?: string, startedOn?: string) =>
    call("PUT", `${KEY_URL}/verified`, { ...(id === undefined ? {} : { id }), startedOn: startedOn ?? (await readOn()) });
  const entryOf = (fileId: number) =>
    filesHandle.current!.getFiles().find((f) => f.id === fileId)!.fileKeys.map((k) => String(k.userId));
  const uncovered = async () =>
    (
      (await call("GET", `${KEY_URL}/rooms`)).body.response as {
        rooms: Array<{ roomId: number; uncoveredFiles: number }>;
      }
    ).rooms.find((r) => r.roomId === FILES_ROOM_ID)!.uncoveredFiles;

  beforeEach(async () => {
    await fetch(KEY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withPassword({ publicKey: btoa("k".repeat(32)) })),
    });
    filesHandle.current!.setRoomUserKeys([memberKey(CALLER), memberKey(BOB)]);
    filesHandle.current!.setFiles([
      { id: 733, title: "c.docx", encrypted: true, bytes: new Uint8Array(10000).fill(7) },
      { id: 731, title: "a.docx", encrypted: true, bytes: new Uint8Array(100).fill(1) },
      { id: 732, title: "b.docx", encrypted: true, bytes: new Uint8Array(100).fill(2) },
    ]);
    for (const id of [731, 732, 733]) {
      filesHandle.current!.setFileKeys(id, [
        { userId: CALLER, publicKeyId: `key-${CALLER}`, privateKeyEnc: "member" },
        ...(id === 732 ? [] : [{ userId: KEY_ID(), publicKeyId: KEY_ID(), privateKeyEnc: wrapBy(MAKER, id % 256) }]),
      ]);
    }
  });

  it("Page of entries", async () => {
    const first = (await wraps("?count=1")).body.response as {
      wraps: Array<{ fileId: number; privateKeyEnc: string; makerId: string }>;
      hasMore: boolean;
    };
    expect(first.wraps).toEqual([{ fileId: 731, privateKeyEnc: wrapBy(MAKER, 731 % 256), makerId: MAKER }]);
    expect(first.hasMore).toBe(true);

    const next = (await wraps("?afterFileId=731")).body.response as { wraps: Array<{ fileId: number }>; hasMore: boolean };
    expect(next.wraps.map((w) => w.fileId)).toEqual([733]);
    expect(next.hasMore).toBe(false);
    expect((await wraps("?count=201")).status).toBe(400);
  });

  it("Room without entries", async () => {
    for (const id of [731, 733]) {
      filesHandle.current!.setFileKeys(id, [{ userId: CALLER, publicKeyId: `key-${CALLER}`, privateKeyEnc: "member" }]);
    }

    expect((await wraps()).body.response).toEqual({ wraps: [], hasMore: false });
  });

  it("Audit of the entries read", async () => {
    await wraps();
    await wraps("?afterFileId=733");

    expect(recoveryHandle.current!.getAudit()).toEqual([
      { action: "RecoveryKeyRoomWrapsRead", userId: "user", roomId: FILES_ROOM_ID, fileIds: [731, 733] },
    ]);
  });

  it("Entries of the recovery key", async () => {
    const answer = (await wraps()).body.response as { wraps: Array<{ privateKeyEnc: string }> };

    expect(answer.wraps.map((w) => w.privateKeyEnc)).not.toContain("member");
  });

  it("File with an entry", async () => {
    const answer = (await headers([731])).body.response as Array<{ fileId: number; header: string }>;

    expect(answer).toEqual([{ fileId: 731, header: btoa(String.fromCharCode(...Array.from(new Uint8Array(100).fill(1)))) }]);
  });

  it("More files than the limit", async () => {
    const many = Array.from({ length: 51 }, (_, i) => 731 + i);

    const { status } = await headers(many);

    expect(status).toBe(400);
    expect(recoveryHandle.current!.getAudit()).toEqual([]);
    expect((await headers([...many.slice(0, 50), 731])).status).toBe(200);
  });

  it("Header bytes ascending by file", async () => {
    const answer = (await headers([733, 731])).body.response as Array<{ fileId: number }>;

    expect(answer.map((h) => h.fileId)).toEqual([731, 733]);
  });

  it("File without an entry", async () => {
    const answer = (await headers([732, 999, 731, 731])).body.response as Array<{ fileId: number }>;

    expect(answer.map((h) => h.fileId)).toEqual([731]);
  });

  it("Audit of the header bytes", async () => {
    await headers([731, 732, 733]);

    expect(recoveryHandle.current!.getAudit()).toEqual([
      { action: "RecoveryKeyHeadersRead", userId: "user", roomId: FILES_ROOM_ID, fileIds: [731, 733] },
    ]);
  });

  it("Content of a file", async () => {
    const answer = (await headers([733])).body.response as Array<{ header: string }>;

    expect(atob(answer[0].header)).toHaveLength(4096);
    expect((await headers([732])).body.response).toEqual([]);
  });

  it("Entries deleted", async () => {
    const before = await uncovered();

    const { status, body } = await deleteWraps([731, 732], RECOVERY_KEY_OWNER_PASSWORD_HASH);

    expect(status).toBe(200);
    expect(body.response).toEqual({ fileIds: [731] });
    expect(entryOf(731)).toEqual([CALLER]);
    expect(await uncovered()).toBe(before + 1);
    expect(recoveryHandle.current!.getAudit().map((e) => e.action)).toEqual(["RecoveryKeyWrapsDeleted"]);
  });

  it("Password missing or wrong", async () => {
    expect((await deleteWraps([731])).status).toBe(400);
    expect((await deleteWraps([731], "")).status).toBe(400);
    expect((await deleteWraps([731], "wrong")).status).toBe(403);

    for (const id of [731, 733]) expect(entryOf(id)).toContain(KEY_ID());
  });

  it("Key named in the deletion (RecoveryKeyManager.DeleteRoomWrapsAsync, ../server at 190c03090d)", async () => {
    const hash = RECOVERY_KEY_OWNER_PASSWORD_HASH;
    const other = "99999999-9999-4999-8999-999999999999";

    // Without the id before the password, for another key after it.
    expect((await deleteWraps([731], "wrong", null)).status).toBe(400);
    expect((await deleteWraps([731], hash, "00000000-0000-0000-0000-000000000000")).status).toBe(400);
    expect((await deleteWraps([731], "wrong", other)).status).toBe(403);
    const refused = await deleteWraps([731], hash, other);
    expect(refused.status).toBe(409);
    expect(refused.body.error?.type).toBeUndefined();
    expect((await deleteWraps([], hash, other)).body.response).toEqual({ fileIds: [] });

    expect(entryOf(731)).toContain(KEY_ID());
    expect((await deleteWraps([731], hash, KEY_ID().toUpperCase())).status).toBe(200);
  });

  it("Refusals told apart", async () => {
    const wrong = await deleteWraps([731], "wrong");
    recoveryHandle.current!.setPasswordBlocked("user", true);
    const blocked = await deleteWraps([731], RECOVERY_KEY_OWNER_PASSWORD_HASH);
    recoveryHandle.current!.setPasswordBlocked("user", false);
    const room = await call("DELETE", `${KEY_URL}/rooms/12345/wraps`, {
      fileIds: [731],
      passwordHash: RECOVERY_KEY_OWNER_PASSWORD_HASH,
    });

    expect([wrong.status, blocked.status]).toEqual([403, 403]);
    expect(wrong.body.error?.message).not.toBe(blocked.body.error?.message);
    expect(room.status).toBe(404);
    expect(room.body.error?.type).toBeUndefined();
    expect(entryOf(731)).toContain(KEY_ID());
    // The types of the password as RecoveryKeyManager.DemandPasswordAsync names them (../server at 7c8d86f53c).
    expect([wrong.body.error?.type, blocked.body.error?.type]).toEqual([
      PASSWORD_REFUSED_TYPE,
      PASSWORD_BLOCKED_TYPE,
    ]);
  });

  it("Deletion of no entry", async () => {
    const { body } = await deleteWraps([732], RECOVERY_KEY_OWNER_PASSWORD_HASH);

    expect(body.response).toEqual({ fileIds: [] });
    expect(recoveryHandle.current!.getAudit()).toEqual([]);
  });

  it("More files than the limit of the deletion", async () => {
    const many = Array.from({ length: 201 }, (_, i) => 731 + i);

    expect((await deleteWraps(many, RECOVERY_KEY_OWNER_PASSWORD_HASH)).status).toBe(400);
    expect(entryOf(731)).toContain(KEY_ID());
  });

  it("Entries of members", async () => {
    filesHandle.current!.setFileKeys(731, [
      { userId: CALLER, publicKeyId: `key-${CALLER}`, privateKeyEnc: "member" },
      { userId: "link-1", publicKeyId: "link-1", privateKeyEnc: "link" },
      { userId: KEY_ID(), publicKeyId: KEY_ID(), privateKeyEnc: wrapBy(MAKER, 1) },
    ]);

    await deleteWraps([731], RECOVERY_KEY_OWNER_PASSWORD_HASH);

    expect(entryOf(731)).toEqual([CALLER, "link-1"]);
  });

  it("Time recorded", async () => {
    const startedOn = await readOn();
    const { status, body } = await verified(KEY_ID(), startedOn);

    const answer = body.response as { id: string; verifiedOn: string };
    expect(status).toBe(200);
    expect(answer.id).toBe(KEY_ID());
    expect(answer.verifiedOn).toBe(startedOn);
    expect(((await call("GET", `${KEY_URL}/rooms`)).body.response as { verifiedOn?: string }).verifiedOn).toBe(
      answer.verifiedOn,
    );
  });

  it("Key that is not current", async () => {
    expect((await verified("0e0e0e0e-0000-4000-8000-000000000001")).status).toBe(409);
    expect((await verified()).status).toBe(400);
    expect((await call("GET", `${KEY_URL}/rooms`)).body.response).not.toHaveProperty("verifiedOn");
  });

  it("Start of the check (RecoveryKeyManager.SetVerifiedAsync, ../server at 3406977ff9)", async () => {
    for (const startedOn of [undefined, "", "not a date", new Date(Date.now() + 60_000).toISOString()]) {
      expect((await call("PUT", `${KEY_URL}/verified`, { id: KEY_ID(), startedOn })).status).toBe(400);
    }
    expect((await call("GET", `${KEY_URL}/rooms`)).body.response).not.toHaveProperty("verifiedOn");
  });

  it("Time not later than the stored one", async () => {
    const later = new Date(Date.now() - 1_000).toISOString();
    await verified(KEY_ID(), later);

    for (const startedOn of [later, new Date(Date.now() - 60_000).toISOString()]) {
      const { status, body } = await verified(KEY_ID(), startedOn);

      expect(status).toBe(200);
      expect(body.response).toMatchObject({ verifiedOn: later });
    }
    const records = recoveryHandle.current!.getAudit().filter((e) => e.action === "RecoveryKeyVerified");
    expect(records).toHaveLength(1);
  });

  it("Empty id of a key", async () => {
    expect((await verified("00000000-0000-0000-0000-000000000000")).status).toBe(400);
  });

  it("Time of the check in the coverage summary and after a replacement", async () => {
    const answer = (await verified(KEY_ID())).body.response as { verifiedOn: string };
    expect(((await call("GET", `${KEY_URL}/coverage`)).body.response as { verifiedOn?: string }).verifiedOn).toBe(
      answer.verifiedOn,
    );

    await call("PUT", KEY_URL, withPassword({ id: KEY_ID(), publicKey: btoa("n".repeat(32)) }));

    expect((await call("GET", `${KEY_URL}/rooms`)).body.response).not.toHaveProperty("verifiedOn");
    expect((await call("GET", `${KEY_URL}/coverage`)).body.response).not.toHaveProperty("verifiedOn");
  });

  it("Never checked", async () => {
    expect((await call("GET", `${KEY_URL}/rooms`)).body.response).not.toHaveProperty("verifiedOn");
  });

  it("Routes of the check refused to everybody else", async () => {
    const OUTSIDER = "a0a0a0a0-0000-4000-8000-000000000009";
    recoveryHandle.current!.setDocSpaceAdmin(OUTSIDER, true);
    recoveryHandle.current!.setCaller(OUTSIDER);

    expect((await wraps()).status).toBe(403);
    expect((await headers([731])).status).toBe(403);
    expect((await deleteWraps([731], recoveryPasswordHashOf(OUTSIDER))).status).toBe(403);
    expect((await verified(KEY_ID(), new Date().toISOString())).status).toBe(403);
    expect(entryOf(731)).toContain(KEY_ID());
  });
});

describe("privacyroom mock - the state of the key (RecoveryKeyManager.DisableAsync, EnableAsync at ../server dc50717df0, SetPhraseConfirmedAsync at 08c65a2106, DeleteAsync at b7228531ca)", () => {
  const KEY_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey`;
  const ADMIN = "c4c4c4c4-0000-4000-8000-000000000001";
  const OTHER_KEY = "0e0e0e0e-0000-4000-8000-000000000001";
  // The caller of `recoveryKeyHandlers`, who owns the portal; the files mock has its own.
  const OWNER = "user";
  const DAY = 24 * 60 * 60 * 1000;
  let keyId = "";
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(`${KEY_URL}${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    return {
      status: res.status,
      body: (text ? JSON.parse(text) : {}) as { response?: Record<string, unknown>; error?: { type?: string } },
    };
  };
  const change = (path: string, method = "PUT", id: string | undefined = keyId) =>
    call(method, path, withPassword({ id }));
  const settings = () => recoveryHandle.current!.getSettingsRecoveryKey();
  const asAdmin = () => recoveryHandle.current!.setCaller(ADMIN);
  const adminBody = (id: string) => ({ id, passwordHash: recoveryPasswordHashOf(ADMIN) });

  beforeEach(async () => {
    keyId = (await call("POST", "", withPassword({ publicKey: btoa("k".repeat(32)) }))).body.response!.id as string;
    recoveryHandle.current!.setDocSpaceAdmin(ADMIN, true);
    await call("PUT", "/admins", withPassword({ userIds: [ADMIN] }));
    filesHandle.current!.setFiles([{ id: 741, title: "a.docx", encrypted: true }]);
    filesHandle.current!.setFileKeys(741, [
      { userId: CALLER, publicKeyId: `key-${CALLER}`, privateKeyEnc: "w" },
      { userId: keyId, publicKeyId: keyId, privateKeyEnc: "r" },
    ]);
  });

  it("Disabled", async () => {
    asAdmin();

    const { status, body } = await call("PUT", "/disable", adminBody(keyId));

    expect(status).toBe(200);
    expect(body.response).toMatchObject({ id: keyId, state: "disabled", disabledBy: ADMIN, isRecoveryAdmin: true });
    const { disabledOn, deletesOn } = body.response as { disabledOn: string; deletesOn: string };
    expect(Date.parse(deletesOn) - Date.parse(disabledOn)).toBe(7 * DAY);
    expect(recoveryHandle.current!.getAnnouncements().at(-1)).toEqual({ id: keyId, state: "disabled" });
    expect(filesHandle.current!.getFile(741).fileKeys).toHaveLength(2);
  });

  it("Disabled key in the settings", async () => {
    await change("/disable");
    expect(settings()).toMatchObject({ state: "disabled", disabledBy: OWNER });

    recoveryHandle.current!.setCaller(BOB);
    expect(settings()).toEqual({
      id: keyId,
      publicKey: btoa("k".repeat(32)),
      state: "disabled",
      createdOn: expect.stringMatching(/Z$/),
    });
  });

  it("Order of the refusals", async () => {
    recoveryHandle.current!.setCaller(BOB);
    expect((await call("PUT", "/disable", {})).status).toBe(403);
    recoveryHandle.current!.setCaller(OWNER);
    expect((await call("PUT", "/disable", { passwordHash: "wrong" })).status).toBe(400);
    expect((await call("PUT", "/disable", { id: OTHER_KEY })).status).toBe(400);
    const wrong = await call("PUT", "/disable", { id: OTHER_KEY, passwordHash: "wrong" });
    expect([wrong.status, wrong.body.error?.type]).toEqual([403, PASSWORD_REFUSED_TYPE]);
    expect((await change("/disable", "PUT", OTHER_KEY)).status).toBe(409);
    expect((await change("/disable")).status).toBe(200);
    expect((await change("/disable")).status).toBe(409);
  });

  it("Rooms, summary, recovery", async () => {
    await change("/disable");

    for (const path of ["/rooms", "/coverage", `/users/${BOB}/rooms`]) {
      expect((await call("GET", path)).status).toBe(404);
    }
    expect((await call("PUT", "/phraseConfirmed", { id: keyId })).status).toBe(404);
  });

  it("New key before the end", async () => {
    await change("/disable");

    for (const seed of ["k", "n"]) {
      const body = withPassword({ id: keyId, publicKey: btoa(seed.repeat(32)) });
      expect((await call("POST", "", body)).status).toBe(409);
      expect((await call("PUT", "", body)).status).toBe(409);
    }
  });

  it("Enabled by the owner", async () => {
    expect((await change("/enable")).status).toBe(409);
    await change("/disable");

    const { status, body } = await change("/enable");

    expect(status).toBe(200);
    expect(body.response).toEqual({
      id: keyId,
      publicKey: btoa("k".repeat(32)),
      state: "active",
      createdOn: expect.stringMatching(/Z$/),
      isRecoveryAdmin: true,
      deletionDelay: 604800,
    });
  });

  it("Enabled by somebody else", async () => {
    await change("/disable");
    asAdmin();

    expect((await call("PUT", "/enable", adminBody(keyId))).status).toBe(403);
    expect((await call("DELETE", "", adminBody(keyId))).status).toBe(403);
    expect(settings()?.state).toBe("disabled");
  });

  it("Enabled after the date of the deletion", async () => {
    await change("/disable");
    recoveryHandle.current!.setDeletesOn(new Date(Date.now() - 1000).toISOString());

    expect((await change("/enable")).status).toBe(409);
  });

  it("Key not disabled", async () => {
    expect((await change("", "DELETE")).status).toBe(409);
    expect(filesHandle.current!.getFile(741).fileKeys).toHaveLength(2);
  });

  it("Deleted", async () => {
    await change("/disable");

    expect((await change("", "DELETE")).status).toBe(204);

    expect(settings()).toBeNull();
    expect(recoveryHandle.current!.getAnnouncements().at(-1)).toEqual({ id: keyId, state: "deleted" });
    expect(filesHandle.current!.getFile(741).fileKeys.map((k) => k.userId)).toEqual([CALLER]);
    expect((await change("", "DELETE")).status).toBe(404);
    expect((await call("POST", "", withPassword({ publicKey: btoa("n".repeat(32)) }))).status).toBe(201);
  });

  it("SaaS", async () => {
    server.use(...recoveryKeyHandlers(PORT, { isSaas: true }));

    for (const [method, path] of [["PUT", "/disable"], ["PUT", "/enable"], ["DELETE", ""], ["PUT", "/phraseConfirmed"]]) {
      expect((await call(method, path, withPassword({ id: keyId }))).status).toBe(403);
    }
  });

  it("Time of the words recorded", async () => {
    asAdmin();

    const { status, body } = await call("PUT", "/phraseConfirmed", { id: keyId });

    expect(status).toBe(200);
    expect(body.response).toEqual({ id: keyId, phraseConfirmedOn: expect.stringMatching(/Z$/) });
    expect(settings()?.phraseConfirmedOn).toBe(body.response!.phraseConfirmedOn);
    recoveryHandle.current!.setCaller(BOB);
    expect(settings()).not.toHaveProperty("phraseConfirmedOn");
    expect((await call("PUT", "/phraseConfirmed", { id: keyId })).status).toBe(403);
  });

  it("Words of a key that is not current", async () => {
    expect((await call("PUT", "/phraseConfirmed", { id: OTHER_KEY })).status).toBe(409);
    expect((await call("PUT", "/phraseConfirmed", {})).status).toBe(400);
    expect(settings()).not.toHaveProperty("phraseConfirmedOn");
  });

  it("Files not checked since the last check", async () => {
    const unchecked = async () => {
      const summary = (await call("GET", "/coverage")).body.response!;
      const rooms = (await call("GET", "/rooms")).body.response!.rooms as Array<{ roomId: number; uncheckedFiles: number }>;
      return [summary.uncheckedFiles, rooms.find((r) => r.roomId === FILES_ROOM_ID)!.uncheckedFiles];
    };
    expect(await unchecked()).toEqual([1, 1]);

    recoveryHandle.current!.setVerifiedOn(new Date(Date.now() + DAY).toISOString());
    expect(await unchecked()).toEqual([0, 0]);

    recoveryHandle.current!.setVerifiedOn(new Date(Date.now() - DAY).toISOString());
    expect(await unchecked()).toEqual([1, 1]);
  });

  it("Address of the content in the batch read (OwnFileKeysBatchDto.ViewUrl, ../server at 248ae7edea)", async () => {
    const files = `${BASE_URL}:${PORT}/${API_PREFIX}/files`;
    const res = await fetch(`${files}/access/own`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileIds: [741, 999999] }),
    });
    const [own, refused] = ((await res.json()) as { response: Array<Record<string, unknown>> }).response;
    const info = (await (await fetch(`${files}/file/741`)).json()) as { response: { viewUrl: string } };

    expect(own.viewUrl).toBe(info.response.viewUrl);
    expect(refused).toHaveProperty("error");
    expect(refused).not.toHaveProperty("viewUrl");
  });
});

describe("privacyroom mock - a change of a key with entries (RecoveryKeyManager.ReplaceAsync, DisableAsync, DeleteFormerWrapsAsync, RecoveryKeyMapper.MapKeyAsync, ../server at 734a416413)", () => {
  const KEY_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/privacyroom/recoveryKey`;
  const ROOM_URL = `/rooms/${FILES_ROOM_ID}`;
  const ADMIN = "c5c5c5c5-0000-4000-8000-000000000001";
  const FIRST = btoa("k".repeat(32));
  const SECOND = btoa("x".repeat(32));
  let formerId = "";
  let keyId = "";
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(`${KEY_URL}${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    return {
      status: res.status,
      body: (text ? JSON.parse(text) : {}) as {
        response?: Record<string, unknown>;
        error?: { message?: string; type?: string };
      },
    };
  };
  const replace = (publicKey: string, phraseMayBeKnown?: boolean) =>
    call("PUT", "", withPassword({ id: formerId, publicKey, phraseMayBeKnown }));
  const deleteFormer = (id: string) => call("DELETE", "/former", withPassword({ id }));
  const settings = () => recoveryHandle.current!.getSettingsRecoveryKey();
  const recipients = () => filesHandle.current!.getFile(751).fileKeys.map((k) => k.userId);

  /** A value of the size and format of a version 3 wrap that names `maker`; an entry a recovery key issued has the id of the key there. */
  const wrapOf = (maker: string) => {
    const bytes = new Uint8Array(102);
    bytes[4] = 3;
    bytes.set(maker.replaceAll("-", "").match(/../g)!.map((byte) => Number.parseInt(byte, 16)), 38);
    return btoa(String.fromCharCode(...Array.from(bytes)));
  };

  beforeEach(async () => {
    formerId = (await call("POST", "", withPassword({ publicKey: FIRST }))).body.response!.id as string;
    recoveryHandle.current!.setDocSpaceAdmin(ADMIN, true);
    await call("PUT", "/admins", withPassword({ userIds: [ADMIN] }));
    filesHandle.current!.setFiles([{ id: 751, title: "a.docx", encrypted: true }]);
    filesHandle.current!.setFileKeys(751, [
      { userId: CALLER, publicKeyId: `key-${CALLER}`, privateKeyEnc: "w" },
      { userId: formerId, publicKeyId: formerId, privateKeyEnc: "r" },
    ]);
    keyId = (await replace(SECOND, true)).body.response!.id as string;
  });

  it("Key with wraps", async () => {
    const rooms = (await call("GET", "/rooms")).body.response!.rooms as Array<Record<string, unknown>>;

    expect(recipients()).toEqual([CALLER, formerId]);
    expect(rooms.find((room) => room.roomId === FILES_ROOM_ID)).toMatchObject({ totalFiles: 1, uncoveredFiles: 1 });
  });

  it("Files with a wrap for the former key only (AbstractQueries.PrivateRoomsCoverageAsync, ../server at 45b6664005)", async () => {
    const entry = (userId: string) => ({ userId, publicKeyId: userId, privateKeyEnc: "r" });
    filesHandle.current!.setFiles(
      [751, 752, 753, 754].map((id) => ({ id, title: `${id}.docx`, encrypted: true })),
    );
    filesHandle.current!.setFileKeys(751, [entry(formerId)]);
    filesHandle.current!.setFileKeys(752, [entry(formerId), entry(keyId)]);
    filesHandle.current!.setFileKeys(753, [entry(keyId)]);
    const counts = async (path: string) => {
      const answer = (await call("GET", path)).body.response!;
      const rooms = answer.rooms as Array<Record<string, unknown>>;
      return [answer, rooms.find((room) => room.roomId === FILES_ROOM_ID)];
    };

    const [summary, ofSummary] = await counts("/coverage");
    const [, listed] = await counts("/rooms");
    for (const numbers of [ofSummary, listed]) {
      expect(numbers).toMatchObject({ uncoveredFiles: 2, formerKeyFiles: 1 });
    }
    expect(summary).toMatchObject({ formerKeyFiles: 1 });

    await deleteFormer(formerId);
    expect((await counts("/coverage"))[0]).toMatchObject({ formerKeyFiles: 0 });
  });

  it("Recovery administrator during a change", () => {
    recoveryHandle.current!.setCaller(ADMIN);

    expect(settings()).toEqual({
      id: keyId,
      publicKey: SECOND,
      state: "active",
      createdOn: expect.stringMatching(/Z$/),
      formerKeys: [{ id: formerId, phraseMayBeKnown: true }],
      formerKey: { id: formerId, publicKey: FIRST, changedOn: expect.stringMatching(/Z$/) },
      isRecoveryAdmin: true,
      deletionDelay: 604800,
    });
  });

  it("Signed-in user", () => {
    recoveryHandle.current!.setCaller(BOB);

    expect(settings()).toEqual({
      id: keyId,
      publicKey: SECOND,
      state: "active",
      createdOn: expect.stringMatching(/Z$/),
      formerKeys: [{ id: formerId, phraseMayBeKnown: true }],
    });
  });

  it("Repeated request", async () => {
    const { status, body } = await replace(SECOND, false);

    expect(status).toBe(200);
    expect(body.response).toMatchObject({ id: keyId, formerKeys: [{ id: formerId, phraseMayBeKnown: true }] });
  });

  it("Change of the key not ended", async () => {
    const { status, body } = await call("PUT", "/disable", withPassword({ id: keyId }));

    expect([status, body.error?.message]).toEqual([409, "A file has a wrap for the former recovery key"]);
    expect(settings()?.state).toBe("active");
  });

  it("Deleted", async () => {
    expect((await deleteFormer(formerId)).status).toBe(204);

    expect(recipients()).toEqual([CALLER]);
    expect(settings()).not.toHaveProperty("formerKey");
    expect(settings()?.formerKeys).toEqual([{ id: formerId, phraseMayBeKnown: true }]);
    expect(recoveryHandle.current!.getAnnouncements().at(-1)).toEqual({ id: keyId, state: "active" });
    expect((await call("PUT", "/disable", withPassword({ id: keyId }))).status).toBe(200);
  });

  it("Answer lost", async () => {
    const deletions = () =>
      recoveryHandle.current!.getAudit().filter((e) => e.action === "RecoveryKeyFormerWrapsDeleted").length;
    await deleteFormer(formerId);
    const announced = recoveryHandle.current!.getAnnouncements().length;

    expect((await deleteFormer(formerId)).status).toBe(204);

    expect(deletions()).toBe(1);
    expect(recoveryHandle.current!.getAnnouncements()).toHaveLength(announced);
  });

  it("Order of the refusals of the deletion", async () => {
    recoveryHandle.current!.setCaller(ADMIN);
    expect((await call("DELETE", "/former", {})).status).toBe(403);
    recoveryHandle.current!.setCaller("user");
    expect((await call("DELETE", "/former", { passwordHash: "wrong" })).status).toBe(400);
    expect((await call("DELETE", "/former", { id: formerId })).status).toBe(400);
    const wrong = await call("DELETE", "/former", { id: keyId, passwordHash: "wrong" });
    expect([wrong.status, wrong.body.error?.type]).toEqual([403, PASSWORD_REFUSED_TYPE]);
    expect((await deleteFormer(keyId)).status).toBe(409);
    expect(recipients()).toEqual([CALLER, formerId]);
  });

  it("Deletion on a portal without a recovery key", async () => {
    recoveryHandle.current!.reset();

    expect((await deleteFormer(formerId)).status).toBe(404);
  });

  const entryFor = (userId: string) => ({ userId, publicKeyId: userId, privateKeyEnc: "r" });

  it("Key named in a read (RecoveryKeyManager.ServedKeyAsync, ../server at 45b6664005)", async () => {
    filesHandle.current!.setFiles([751, 752].map((id) => ({ id, title: `${id}.docx`, encrypted: true })));
    filesHandle.current!.setFileKeys(751, [entryFor(formerId)]);
    filesHandle.current!.setFileKeys(752, [entryFor(formerId), entryFor(keyId)]);
    const wrapsOf = async (id: string) =>
      ((await call("GET", `${ROOM_URL}/wraps?keyId=${id}`)).body.response!.wraps as Array<{ fileId: number }>).map(
        (wrap) => wrap.fileId,
      );
    const headersOf = async (id: string) =>
      ((await call("POST", `${ROOM_URL}/headers`, { fileIds: [751, 752], keyId: id })).body
        .response as unknown as Array<{ fileId: number }>).map((header) => header.fileId);

    expect(await wrapsOf(keyId)).toEqual([752]);
    expect(await headersOf(keyId)).toEqual([752]);
    expect(await wrapsOf(formerId)).toEqual([751]);
    expect(await headersOf(formerId)).toEqual([751]);
    expect((await call("GET", `${ROOM_URL}/wraps?keyId=one`)).status).toBe(400);
    expect((await call("GET", `${ROOM_URL}/wraps?keyId=${ADMIN}`)).status).toBe(404);

    await deleteFormer(formerId);
    expect((await call("GET", `${ROOM_URL}/wraps?keyId=${formerId}`)).status).toBe(404);
    expect((await call("POST", `${ROOM_URL}/headers`, { fileIds: [751], keyId: formerId })).status).toBe(404);
  });

  describe("Entries for the current key of a room (RecoveryKeyManager.SetRoomWrapsAsync, ../server at 45b6664005)", () => {
    const put = (wraps: unknown, id: string | undefined = keyId) => call("PUT", `${ROOM_URL}/wraps`, { id, wraps });
    const statuses = async (wraps: unknown) =>
      ((await put(wraps)).body.response as unknown as Array<{ fileId: number; error?: { statusCode: number } }>).map(
        (item) => [item.fileId, item.error?.statusCode ?? 200],
      );

    beforeEach(() => {
      recoveryHandle.current!.setCaller(ADMIN);
    });

    it("Each item is decided on its own", async () => {
      filesHandle.current!.setFiles([751, 752, 753, 754].map((id) => ({ id, title: `${id}.docx`, encrypted: true })));
      filesHandle.current!.setFileKeys(751, [entryFor(formerId)]);
      filesHandle.current!.setFileKeys(752, [entryFor(formerId), entryFor(keyId)]);
      filesHandle.current!.setFileKeys(753, [entryFor(keyId)]);
      filesHandle.current!.setFileKeys(754, [entryFor(formerId)]);
      const wrap = wrapOf(ADMIN);

      expect(
        await statuses([
          { fileId: 751, privateKeyEnc: wrap },
          { fileId: 752, privateKeyEnc: wrap },
          { fileId: 753, privateKeyEnc: wrap },
          { fileId: 754, privateKeyEnc: wrapOf(BOB) },
          { fileId: 999, privateKeyEnc: wrap },
        ]),
      ).toEqual([[751, 200], [752, 409], [753, 404], [754, 400], [999, 404]]);

      expect(filesHandle.current!.getFile(751).fileKeys).toEqual([
        entryFor(formerId),
        { userId: keyId, publicKeyId: keyId, privateKeyEnc: wrap },
      ]);
      expect(recoveryHandle.current!.getAudit().at(-1)).toMatchObject({
        action: "RecoveryKeyRoomWrapsStored",
        fileIds: [751],
      });
    });

    it("Request refused as a whole", async () => {
      const item = { fileId: 751, privateKeyEnc: wrapOf(ADMIN) };
      expect((await put([item], "")).status).toBe(400);
      expect((await put(undefined)).status).toBe(400);
      expect((await put([item, item])).status).toBe(400);
      expect((await put([null])).status).toBe(400);
      expect((await put(Array.from({ length: 201 }, (_, i) => ({ ...item, fileId: i + 1 })))).status).toBe(400);
      expect((await put([item], formerId)).status).toBe(409);
      recoveryHandle.current!.setCaller(BOB);
      expect((await put([item])).status).toBe(403);
      expect(recipients()).toEqual([CALLER, formerId]);
    });
  });

  describe("The people who hold entries issued with a former key are listed (RecoveryKeyManager.GetFormerKeyUsersAsync, ../server at ed58f1667d)", () => {
    const issued = (userId: string, sender: string) => ({
      userId,
      publicKeyId: `key-${userId}`,
      privateKeyEnc: wrapOf(sender),
    });
    const users = async (query = "") => (await call("GET", `/former/users${query}`)).body.response;

    beforeEach(() => {
      filesHandle.current!.setFiles([751, 752].map((id) => ({ id, title: `${id}.docx`, encrypted: true })));
      filesHandle.current!.setFileKeys(751, [issued(ADMIN, formerId), issued(BOB, formerId), entryFor(formerId)]);
      filesHandle.current!.setFileKeys(752, [issued(ADMIN, keyId), issued(BOB, formerId)]);
    });

    it("User with an issued entry", async () => {
      recoveryHandle.current!.setCaller(ADMIN);

      expect(await users()).toEqual({
        users: [
          { userId: BOB, files: 2 },
          { userId: ADMIN, files: 1 },
        ],
        hasMore: false,
      });
      expect(await users("?count=1")).toEqual({ users: [{ userId: BOB, files: 2 }], hasMore: true });
      expect(await users(`?count=1&afterUserId=${BOB}`)).toEqual({
        users: [{ userId: ADMIN, files: 1 }],
        hasMore: false,
      });
    });

    it("Entry replaced by the user", async () => {
      filesHandle.current!.setFileKeys(751, [issued(ADMIN, ADMIN), entryFor(formerId)]);

      expect(await users()).toEqual({ users: [{ userId: BOB, files: 1 }], hasMore: false });
    });

    it("Entries of the former key deleted", async () => {
      await deleteFormer(formerId);

      expect((await users())!.users).toHaveLength(2);
    });

    it("Files issued with a former key are recovered again (AbstractQueries.RecoveryRoomsAsync, RecoveryTargetsAsync, ../server at ed58f1667d)", async () => {
      const PAIR = "0e0e0e0e-0000-4000-8000-000000000001";
      recoveryHandle.current!.setUserKeys(BOB, [{ id: PAIR, publicKey: btoa("b".repeat(32)) }]);
      const held = (sender: string) => ({ ...issued(BOB, sender), publicKeyId: PAIR });
      filesHandle.current!.setFiles([751, 752, 753].map((id) => ({ id, title: `${id}.docx`, encrypted: true })));
      filesHandle.current!.setFileKeys(751, [held(formerId), entryFor(keyId)]);
      filesHandle.current!.setFileKeys(752, [held(formerId), entryFor(formerId)]);
      filesHandle.current!.setFileKeys(753, [held(keyId), entryFor(keyId)]);
      const ofUser = `/users/${BOB}/rooms`;
      const room = async () =>
        ((await call("GET", ofUser)).body.response!.rooms as Array<Record<string, unknown>>).find(
          ({ roomId }) => roomId === FILES_ROOM_ID,
        );

      expect(await room()).toMatchObject({ filesToRecover: 2, recoverableFiles: 1 });
      expect((await call("GET", `${ofUser}/${FILES_ROOM_ID}/files`)).body.response).toMatchObject({ fileIds: [751] });

      const write = await call("PUT", `${ofUser}/${FILES_ROOM_ID}/access`, [
        { fileId: 751, publicKeyId: PAIR, privateKeyEnc: wrapOf(keyId) },
        { fileId: 753, publicKeyId: PAIR, privateKeyEnc: wrapOf(keyId) },
      ]);
      expect(write.body.response).toMatchObject([{ fileId: 751 }, { fileId: 753, error: { statusCode: 409 } }]);
      expect(await room()).toMatchObject({ filesToRecover: 1, recoverableFiles: 0 });
      expect((await users())!.users).toContainEqual({ userId: BOB, files: 1 });
    });

    it("Entry issued with a former key sent (RecoveryKeyManager.SetRecoveryAccessAsync, ../server at 5f0d70af0b)", async () => {
      const PAIR = "0e0e0e0e-0000-4000-8000-000000000001";
      recoveryHandle.current!.setUserKeys(BOB, [{ id: PAIR, publicKey: btoa("b".repeat(32)) }]);
      filesHandle.current!.setFileKeys(751, [entryFor(keyId)]);
      filesHandle.current!.setFileKeys(752, [entryFor(keyId)]);

      const write = await call("PUT", `/users/${BOB}/rooms/${FILES_ROOM_ID}/access`, [
        { fileId: 751, publicKeyId: PAIR, privateKeyEnc: wrapOf(formerId) },
        { fileId: 752, publicKeyId: PAIR, privateKeyEnc: wrapOf(keyId) },
      ]);

      expect(write.body.response).toMatchObject([{ fileId: 751, error: { statusCode: 409 } }, { fileId: 752 }]);
      expect(filesHandle.current!.getFile(751).fileKeys.map((k) => k.userId)).toEqual([keyId]);
    });

    it("Candidate without the key of a file that rests on the former key (FileStorageService.AssignRecoveryRoomOwnerAsync, ../server at 5f0d70af0b)", async () => {
      const PAIR = "0e0e0e0e-0000-4000-8000-000000000001";
      filesHandle.current!.setRoomUserKeys([memberKey(CALLER), memberKey(BOB)]);
      recoveryHandle.current!.setUserKeys(BOB, [{ id: PAIR, publicKey: btoa("b".repeat(32)) }]);
      filesHandle.current!.setFiles([{ id: 751, title: "a.docx", encrypted: true }]);
      filesHandle.current!.setFileKeys(751, [entryFor(formerId)]);
      const assign = async () => (await call("PUT", `${ROOM_URL}/owner`, { userId: BOB })).status;

      expect(await assign()).toBe(409);
      filesHandle.current!.setFileKeys(751, [{ ...issued(BOB, formerId), publicKeyId: PAIR }, entryFor(formerId)]);
      expect(await assign()).toBe(200);
    });

    it("Anybody else", async () => {
      expect((await call("GET", "/former/users?count=101")).status).toBe(400);
      expect((await call("GET", "/former/users?afterUserId=one")).status).toBe(400);
      recoveryHandle.current!.setCaller(BOB);
      expect((await call("GET", "/former/users")).status).toBe(403);
    });
  });
});
