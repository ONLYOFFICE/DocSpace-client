// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
//
// Runs the client part of the load measurement against the mocks and prints
// the four measures. Skipped unless MEASURE is set:
//   cd packages/shared && MEASURE=1 pnpm exec vitest run services/private-room/__bench__ --silent=false
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { setupServer } from "../../../__mocks__/e2e/msw-compat";
import { API_PREFIX, BASE_URL } from "../../../__mocks__/e2e/utils";
import {
  encryptedFilesHandlers,
  type EncryptedFilesHandlerHandle,
} from "../../../__mocks__/handlers/files/encryptedFiles";
import {
  privacyroomAccessHandlers,
  type PrivacyroomAccessHandlerHandle,
} from "../../../__mocks__/handlers/privacyroom";
import { generateDEK } from "../../encryption/file-keys";
import { generateIdentityKeyPair } from "../../encryption/identity";
import { wrapDekForRecipients } from "../../encryption/room-file-access";
import { arrayBufferToBase64 } from "../../encryption/utils";
import {
  measurePage,
  measureStall,
  measureTogether,
  type PassCaller,
  type PassKey,
  type PassTransport,
} from "./recovery-key-pass";

const PORT = "3300";
const CALLER_ID = "11111111-1111-4111-8111-111111111111";
const KEY_ID = "44444444-4444-4444-8444-444444444444";
const BATCH = 200;
const BIG_ROOM = 9000;
const SMALL_ROOMS = Array.from({ length: 50 }, (_, i) => 9100 + i);

const api = `${BASE_URL}:${PORT}/${API_PREFIX}`;
const send = async <T,>(path: string, init?: RequestInit) => {
  const res = await fetch(`${api}/${path}`, {
    ...init,
    headers: { "Content-Type": "application/json" },
  });
  return ((await res.json()) as { response: T }).response;
};

const transport: PassTransport = {
  report: (roomId, afterFileId, count) =>
    send(
      `privacyroom/${roomId}/recoveryKey/missing?afterFileId=${afterFileId}&count=${count}`,
    ),
  roomKeys: (roomId) => send(`privacyroom/${roomId}/access`),
  readOwn: (fileIds) =>
    send("files/access/own", { method: "POST", body: JSON.stringify({ fileIds }) }),
  write: (items) =>
    send("files/access", { method: "PUT", body: JSON.stringify(items) }),
};

const handles: Array<{ current: EncryptedFilesHandlerHandle | null }> = [];
const accessHandle: { current: PrivacyroomAccessHandlerHandle | null } = {
  current: null,
};
let caller: PassCaller;
let key: PassKey;

/** A private room of `count` files, each wrapped for the caller alone. */
const roomOf = async (roomId: number, count: number) => {
  const publicKey = arrayBufferToBase64(caller.identity.publicKey);
  const initialFiles = [];
  for (let i = 1; i <= count; i++) {
    const fileId = roomId * 1000 + i;
    initialFiles.push({
      id: fileId,
      title: `${fileId}.docx`,
      encrypted: true,
      fileKeys: await wrapDekForRecipients({
        dek: generateDEK(),
        senderIdentity: caller.identity,
        senderUserId: CALLER_ID,
        recipients: [{ userId: CALLER_ID, publicKey }],
        fileId,
      }),
    });
  }
  const handle: { current: EncryptedFilesHandlerHandle | null } = {
    current: null,
  };
  handles.push(handle);
  accessHandle.current!.setRoomKeys(roomId, [
    {
      id: "key-1",
      userId: CALLER_ID,
      publicKey,
      privateKeyEnc: "enc",
      date: "2026-12-14T00:00:00.000Z",
      cryptoEngineId: "{DC522726-5E0E-43E5-AA02-8EA156BECBC5}",
    },
  ]);
  return encryptedFilesHandlers(PORT, {
    roomId,
    ownerId: CALLER_ID,
    currentUserId: CALLER_ID,
    initialFiles,
    withOtherRooms: true,
    handle,
  });
};

const server = setupServer(
  ...privacyroomAccessHandlers(PORT, { userId: CALLER_ID, handle: accessHandle }),
);

describe.skipIf(!process.env.MEASURE)("Load measurement of the recovery key, client part", () => {
  beforeAll(async () => {
    server.listen({ onUnhandledRequest: "error" });
    caller = { userId: CALLER_ID, identity: await generateIdentityKeyPair() };
    key = { id: KEY_ID, publicKey: (await generateIdentityKeyPair()).publicKey };
    const rooms = [await roomOf(BIG_ROOM, BATCH)];
    for (const roomId of SMALL_ROOMS) rooms.push(await roomOf(roomId, 4));
    server.use(...rooms.flat());
    for (const handle of handles) {
      handle.current!.setRecoveryKey({ id: KEY_ID, state: "active" });
    }
  }, 120_000);

  afterAll(() => server.close());

  it("prints the four measures", async () => {
    const results: Record<string, unknown> = {};

    results["1 and 2: one page of 200 files"] = await measurePage(
      transport,
      caller,
      key,
      BIG_ROOM,
      BATCH,
    );
    results["3: 50 rooms of one user, at once"] = await measureTogether(
      SMALL_ROOMS.map((roomId) => () =>
        measurePage(transport, caller, key, roomId, BATCH),
      ),
    );
    for (const handle of handles) {
      handle.current!.setRecoveryKey({ id: "55555555-5555-4555-8555-555555555555", state: "active" });
    }
    results["4: longest stall while a page is wrapped"] = await measureStall(
      () =>
        measurePage(
          transport,
          caller,
          { ...key, id: "55555555-5555-4555-8555-555555555555" },
          BIG_ROOM,
          BATCH,
        ),
    );

    // biome-ignore lint/suspicious/noConsole: the measures are what this runner prints
    console.table(results);
    const page = results["1 and 2: one page of 200 files"] as { files: number };
    expect(page.files).toBe(BATCH);
  }, 300_000);
});
