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
  capabilitiesHandler,
  encryptedFilesHandlers,
  privacyroomAccessHandlers,
  privateRoomListHandler,
  recoveryKeyHandlers,
  rootHandler,
  selfActivationStatusHandler,
  settingsHandler,
  TypeSettings,
  type EncryptedFileSeed,
  type EncryptedFilesHandlerHandle,
  type PrivacyroomAccessHandlerHandle,
  type RecoveryKeyHandlerHandle,
} from "@docspace/shared/__mocks__/handlers";
import { API_PREFIX, BASE_URL, type WorkerFixture } from "@docspace/shared/__mocks__/e2e";
import { filesSettingsResolver } from "@docspace/shared/__mocks__/handlers/files/filesSettings";
import { adminOnlyUser, successSelf } from "@docspace/shared/__mocks__/handlers/people/self";
import { encryptFile } from "@docspace/shared/services/encryption/file-keys";
import { wrapDekForRecoveryKey } from "@docspace/shared/services/encryption/hpke";
import { generateIdentityKeyPair } from "@docspace/shared/services/encryption/identity";
import { wrapDekForRecipients } from "@docspace/shared/services/encryption/room-file-access";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";
import type { Page } from "@playwright/test";
import { http } from "msw";
import { TEST_PORT } from "./fixtures/base";
import { seedEncryptionKey, seededIdentity } from "./fixtures/encryption-helpers";
import { expect, test } from "./fixtures/shared-page";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const API = `${BASE_URL}:${TEST_PORT}/${API_PREFIX}`;
// The 0x7f entry of trezor/python-mnemonic vectors.json, as in the unit tests of the recovery.
const KEY_WORDS =
  "legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth title";
const RECOVERY_KEY = {
  id: "44444444-4444-4444-8444-444444444444",
  publicKey: arrayBufferToBase64(
    new Uint8Array(
      "71b695224c645ca02105db6fb8d1e382b2fc0c12763c0909366045f432e5e314"
        .match(/../g)!
        .map((byte) => Number.parseInt(byte, 16)),
    ).buffer,
  ),
  state: "active",
};
const OWNER_ID = "22222222-2222-4222-8222-222222222222";
const OUTSIDER_ID = "33333333-3333-4333-8333-333333333333";
// The member the recovery is for: the signed-in user of the mocks, holding the seeded key.
const USER_ID = String(successSelf.id);
const AUTHOR_ID = "55555555-5555-4555-8555-555555555555";
const OLD_KEY_ID = "66666666-6666-4666-8666-666666666666";
const FORMER_KEY_ID = "77777777-0000-4777-8777-777777777777";
const ROOM_ID = 9640;
const OTHER_ROOM_ID = 9650;
const ROOM_URL = `/encrypted/${ROOM_ID}/filter?folder=${ROOM_ID}`;

const owner = { ...adminOnlyUser, id: OWNER_ID, isOwner: true, displayName: "Owner" };
const outsider = { ...adminOnlyUser, id: OUTSIDER_ID, displayName: "Admin User" };
const ownerAsMember = { ...successSelf, isOwner: true, isAdmin: true };
const member = { ...successSelf, isOwner: false, isAdmin: false, displayName: "Bob Brown" };

type TPortal = {
  recovery: RecoveryKeyHandlerHandle;
  rooms: EncryptedFilesHandlerHandle[];
  signInAsMember: () => void;
  signInAsCaller: () => void;
};

const memberKey = () => {
  const { keyPair } = seededIdentity();
  return { id: seededIdentity().keyId, publicKey: arrayBufferToBase64(keyPair.publicKey.buffer as ArrayBuffer) };
};

/**
 * A file the member reset access to; the organization holds its entry, made by
 * `makerUserId`. With `issuedBy` the member's entry is for the key the member
 * holds, from a key of that sender that the member's device does not trust.
 */
const seed = async (
  id: number,
  makerUserId: string,
  issuedBy?: string,
): Promise<EncryptedFileSeed> => {
  const plain = new TextEncoder().encode(`file ${id}`);
  const { encryptedBlob, dek } = await encryptFile(plain, { fileName: `file-${id}.txt` });
  const wrap = await wrapDekForRecoveryKey({
    dek,
    makerUserId,
    recoveryPublicKey: Uint8Array.from(atob(RECOVERY_KEY.publicKey), (c) => c.charCodeAt(0)),
    recoveryKeyId: RECOVERY_KEY.id,
    fileId: id,
  });
  const ownEntry = issuedBy
    ? await wrapDekForRecipients({
        dek,
        senderIdentity: await generateIdentityKeyPair(),
        senderUserId: issuedBy,
        recipients: [{ userId: USER_ID, publicKey: memberKey().publicKey, publicKeyId: memberKey().id }],
        fileId: id,
      })
    : [{ userId: USER_ID, publicKeyId: OLD_KEY_ID, privateKeyEnc: "lost with the old key" }];
  return {
    id,
    title: `file-${id}.txt`,
    serverTitle: `${crypto.randomUUID()}.txt`,
    size: plain.byteLength,
    encrypted: true,
    fileKeys: [
      ...ownEntry,
      { userId: RECOVERY_KEY.id, publicKeyId: RECOVERY_KEY.id, privateKeyEnc: wrap },
    ],
    bytes: new Uint8Array(await encryptedBlob.arrayBuffer()),
  };
};

/**
 * A portal with an active organization key whose recovery administrator is
 * `caller`, and rooms of files the member can only get back from it.
 */
const servePortal = async (
  mockRequest: WorkerFixture,
  options: {
    caller: typeof owner;
    formerKeyIds?: string[];
    rooms: Array<{ roomId: number; files: Array<[id: number, maker: string, issuedBy?: string]> }>;
  },
): Promise<TPortal> => {
  const self: { current: unknown } = { current: options.caller };
  const recovery: { current: RecoveryKeyHandlerHandle | null } = { current: null };
  const key = memberKey();
  mockRequest.use(
    http.get(`${API}/people/@self`, () =>
      self.current ? Response.json({ response: self.current }) : undefined,
    ),
    http.get(`${API}/people/filter`, () =>
      Response.json({ response: { items: [member], total: 1 } }),
    ),
    http.get(`${API}/files/settings`, () =>
      filesSettingsResolver({
        recoveryKey: recovery.current?.getSettingsRecoveryKey() ?? null,
      } as never),
    ),
    ...recoveryKeyHandlers(TEST_PORT, {
      existing: RECOVERY_KEY as never,
      formerKeyIds: options.formerKeyIds,
      userId: String(options.caller.id),
      ownerId: options.caller.isOwner ? String(options.caller.id) : OWNER_ID,
      docSpaceAdmins: [OUTSIDER_ID],
      handle: recovery,
    }),
  );
  recovery.current!.setUserKeys(USER_ID, [key]);

  const rooms: EncryptedFilesHandlerHandle[] = [];
  for (const room of options.rooms) {
    const files: { current: EncryptedFilesHandlerHandle | null } = { current: null };
    const access: { current: PrivacyroomAccessHandlerHandle | null } = { current: null };
    mockRequest.use(
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId: room.roomId,
        ownerId: AUTHOR_ID,
        currentUserId: USER_ID,
        roomUserKeys: [
          {
            id: key.id,
            userId: USER_ID,
            publicKey: key.publicKey,
            privateKeyEnc: "",
            date: "2026-01-01T00:00:00.000Z",
            cryptoEngineId: "",
          },
        ],
        title: `Room ${room.roomId}`,
        initialFiles: await Promise.all(room.files.map((file) => seed(...file))),
        handle: files,
      }),
      ...privacyroomAccessHandlers(TEST_PORT, { handle: access }),
    );
    access.current!.setRoomKeys(room.roomId, [
      { id: key.id, userId: USER_ID, publicKey: key.publicKey, privateKeyEnc: "" },
    ]);
    files.current!.setRecoveryKey({ id: RECOVERY_KEY.id, state: "active" });
    rooms.push(files.current!);
  }
  return {
    recovery: recovery.current!,
    rooms,
    signInAsMember: () => {
      self.current = null;
      recovery.current!.setCaller(USER_ID);
    },
    signInAsCaller: () => {
      self.current = options.caller;
      recovery.current!.setCaller(String(options.caller.id));
    },
  };
};

/** Files of the room that hold an entry of the member under the current key. */
const returned = (room: EncryptedFilesHandlerHandle) =>
  room
    .getFiles()
    .filter((file) =>
      file.fileKeys.some(
        (k) => String(k.userId) === USER_ID && String(k.publicKeyId) === memberKey().id,
      ),
    )
    .map((file) => file.id);

const openMenu = async (page: Page) => {
  const row = page.getByTestId("contacts_users_row_0");
  await expect(row).toBeVisible({ timeout: 15000 });
  await row.click({ button: "right" });
};

const restoreDialog = (page: Page) =>
  page.getByRole("dialog").filter({ hasText: "Restore access" });

const startRecovery = async (page: Page) => {
  await openMenu(page);
  await page.getByTestId("option_restore-access").click();
  const dialog = restoreDialog(page);
  await expect(dialog.getByTestId("restore_access_key")).toHaveCount(1, { timeout: 15000 });
  const next = dialog.getByTestId("restore_access_continue");
  await expect(next).toBeDisabled();
  await dialog.getByTestId("restore_access_fingerprint_compared").click();
  await expect(next).toBeEnabled();
  await next.click();
  await page.locator("#recoveryPhraseInput").fill(KEY_WORDS);
  await restoreDialog(page).getByRole("button", { name: "Continue" }).click();
  return restoreDialog(page);
};

/** Every value the page keeps in its storages, by where it is kept. */
const storages = (page: Page) =>
  page.evaluate(async () => {
    const all: Record<string, string> = {};
    for (const [name, store] of [
      ["local", localStorage],
      ["session", sessionStorage],
    ] as const) {
      for (let i = 0; i < store.length; i += 1) {
        const k = store.key(i)!;
        all[`${name}:${k}`] = store.getItem(k) ?? "";
      }
    }
    for (const { name } of await indexedDB.databases()) {
      if (!name) continue;
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      for (const storeName of Array.from(db.objectStoreNames)) {
        const records = await new Promise<unknown[]>((resolve, reject) => {
          const request = db.transaction(storeName).objectStore(storeName).getAll();
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        all[`idb:${name}/${storeName}`] = JSON.stringify(records, (_, v) =>
          v instanceof ArrayBuffer || ArrayBuffer.isView(v)
            ? Array.from(new Uint8Array((v as ArrayBufferView).buffer ?? v)).join(",")
            : v,
        );
      }
      db.close();
    }
    return all;
  });

test.describe("Recovery of one user", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
    );
  });

  test("A user who reset the key opens the files again", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const portal = await servePortal(mockRequest, {
      caller: owner,
      rooms: [{ roomId: ROOM_ID, files: [[9641, AUTHOR_ID], [9642, OUTSIDER_ID]] }],
    });
    mockRequest.use(privateRoomListHandler(TEST_PORT, { roomId: ROOM_ID, title: `Room ${ROOM_ID}`, ownerId: AUTHOR_ID }));
    // The member holds two pairs: the files come back for the newer one, which the member's own client unlocks.
    const older = arrayBufferToBase64(crypto.getRandomValues(new Uint8Array(32)).buffer);
    portal.recovery.setUserKeys(USER_ID, [
      { id: "77777777-7777-4777-8777-777777777777", publicKey: older, date: "2026-01-01T00:00:00.000Z" },
      { ...memberKey(), date: "2026-06-01T00:00:00.000Z" },
    ]);

    await page.goto(`${baseUrl}/accounts/people/filter`);
    await openMenu(page);
    await page.keyboard.press("Escape");
    const before = await storages(page);

    const dialog = await startRecovery(page);
    await expect(dialog.getByTestId("restore_access_end")).toHaveText("Files with access returned: 2", { timeout: 30000 });
    expect(returned(portal.rooms[0])).toEqual([9641, 9642]);

    const after = await storages(page);
    expect(Object.keys(after).filter((k) => k.startsWith("idb:")).sort()).toEqual(
      Object.keys(before).filter((k) => k.startsWith("idb:")).sort(),
    );
    for (const [where, value] of Object.entries(after)) {
      if (before[where] === value) continue;
      expect(value, where).not.toContain("legal winner");
    }
    await dialog.getByTestId("restore_access_close").click();

    portal.signInAsMember();
    await seedEncryptionKey(page, mockRequest, baseUrl);
    await page.evaluate(
      (url) => (window as unknown as { DocSpace: { navigate: (to: string) => void } }).DocSpace.navigate(url),
      ROOM_URL,
    );
    // The member's device has not confirmed the recovery key yet.
    const trust = page.getByRole("dialog", { name: "Trust the organization key?" });
    await expect(trust).toBeVisible({ timeout: 20000 });
    await trust.getByRole("button", { name: "Trust key" }).click();
    for (const id of [9641, 9642]) {
      await expect(page.getByRole("row", { name: new RegExp(`^file-${id}\\.txt `) })).toBeVisible({
        timeout: 20000,
      });
    }
  });

  test("A file issued with a former key comes back", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const portal = await servePortal(mockRequest, {
      caller: owner,
      formerKeyIds: [FORMER_KEY_ID],
      rooms: [{ roomId: ROOM_ID, files: [[9648, AUTHOR_ID, FORMER_KEY_ID]] }],
    });
    const [room] = portal.rooms;
    mockRequest.use(privateRoomListHandler(TEST_PORT, { roomId: ROOM_ID, title: `Room ${ROOM_ID}`, ownerId: AUTHOR_ID }));
    const issuer = () => {
      const entry = room.getFile(9648).fileKeys.find((k) => String(k.userId) === USER_ID)!;
      return Buffer.from(entry.privateKeyEnc, "base64").subarray(38, 54).toString("hex");
    };
    expect(issuer()).toBe(FORMER_KEY_ID.replaceAll("-", ""));

    await page.goto(`${baseUrl}/accounts/people/filter`);
    const dialog = await startRecovery(page);
    await expect(dialog.getByTestId("restore_access_end")).toHaveText("Files with access returned: 1", { timeout: 30000 });
    expect(issuer()).toBe(RECOVERY_KEY.id.replaceAll("-", ""));

    portal.signInAsMember();
    await seedEncryptionKey(page, mockRequest, baseUrl);
    await page.evaluate(
      (url) => (window as unknown as { DocSpace: { navigate: (to: string) => void } }).DocSpace.navigate(url),
      ROOM_URL,
    );
    const trust = page.getByRole("dialog", { name: "Trust the organization key?" });
    await trust.getByRole("button", { name: "Trust key" }).click({ timeout: 20000 });
    await expect(page.getByRole("row", { name: /^file-9648\.txt / })).toBeVisible({ timeout: 20000 });
  });

  test("A recovery stopped in the middle goes on", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const portal = await servePortal(mockRequest, {
      caller: owner,
      rooms: [
        { roomId: ROOM_ID, files: [[9643, AUTHOR_ID]] },
        { roomId: OTHER_ROOM_ID, files: [[9651, AUTHOR_ID]] },
      ],
    });
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const firstWrite = `**/recoveryKey/users/*/rooms/${ROOM_ID}/access`;
    await page.route(firstWrite, async (route) => {
      await held;
      await route.fallback();
    });

    await page.goto(`${baseUrl}/accounts/people/filter`);
    let dialog = await startRecovery(page);
    await expect(dialog.getByTestId("restore_access_key_in_memory")).toBeVisible({ timeout: 15000 });
    await dialog.getByTestId("restore_access_stop").click();
    await expect(dialog.getByTestId("restore_access_key_in_memory")).toHaveCount(0);
    release();
    await expect(dialog.getByTestId("restore_access_end")).toHaveText("The recovery was interrupted. Returned files: 1.", { timeout: 15000 });
    await page.unroute(firstWrite);
    expect(returned(portal.rooms[0])).toEqual([9643]);
    expect(returned(portal.rooms[1])).toEqual([]);
    await dialog.getByTestId("restore_access_close").click();

    dialog = await startRecovery(page);
    await expect(dialog.getByTestId("restore_access_end")).toHaveText("Files with access returned: 1", { timeout: 30000 });
    expect(returned(portal.rooms[1])).toEqual([9651]);
  });

  test("The administrator's own access", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const portal = await servePortal(mockRequest, {
      caller: ownerAsMember as unknown as typeof owner,
      rooms: [{ roomId: ROOM_ID, files: [[9645, AUTHOR_ID]] }],
    });

    await page.goto(`${baseUrl}/accounts/people/filter`);
    const dialog = await startRecovery(page);

    await expect(dialog.getByTestId("restore_access_end")).toHaveText("Files with access returned: 1", { timeout: 30000 });
    expect(returned(portal.rooms[0])).toEqual([9645]);
  });

  test("A user asks for access to a file again", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const portal = await servePortal(mockRequest, {
      caller: owner,
      rooms: [{ roomId: ROOM_ID, files: [[9646, AUTHOR_ID, AUTHOR_ID]] }],
    });
    const [room] = portal.rooms;
    mockRequest.use(privateRoomListHandler(TEST_PORT, { roomId: ROOM_ID, title: `Room ${ROOM_ID}`, ownerId: AUTHOR_ID }));
    const removals = () => room.getRequests().filter((r) => r.method === "DELETE").map((r) => r.url);

    portal.signInAsMember();
    await seedEncryptionKey(page, mockRequest, baseUrl);
    await page.evaluate(
      (url) => (window as unknown as { DocSpace: { navigate: (to: string) => void } }).DocSpace.navigate(url),
      ROOM_URL,
    );
    const action = page.getByTestId("request_access_again").getByRole("button", { name: "Request access again" });
    const dialog = page.getByRole("dialog", { name: "Request access again" });

    // The member is asked about their existing files first; the answer does not change the offer.
    await page
      .getByRole("dialog", { name: "Allow recovery of existing files?" })
      .getByRole("button", { name: "Don't allow" })
      .click({ timeout: 20000 });
    await expect(action).toBeVisible({ timeout: 20000 });
    await action.click();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    expect(removals()).toEqual([]);

    // Nobody could give the key again: the server refuses and the entry stays.
    const keys = room.getFile(9646).fileKeys;
    const ownKeys = keys.filter((k) => String(k.userId) === USER_ID);
    room.setFileKeys(9646, ownKeys);
    await action.click();
    await dialog.getByRole("button", { name: "Request access again" }).click();
    await expect(dialog.getByRole("alert")).toContainText("Your stored key for this file was not removed");
    await dialog.getByRole("button", { name: "Close" }).last().click();
    await expect(dialog).toHaveCount(0);
    expect(room.getFile(9646).fileKeys).toEqual(ownKeys);
    room.setFileKeys(9646, keys);

    await action.click();
    await dialog.getByRole("button", { name: "Request access again" }).click();
    await expect(action).toHaveCount(0);
    const removal = `/${API_PREFIX}/files/9646/access/own`;
    expect(removals()).toEqual([removal, removal]);
    expect(room.getFile(9646).fileKeys.map((k) => String(k.userId))).toEqual([RECOVERY_KEY.id]);

    portal.signInAsCaller();
    await page.goto(`${baseUrl}/accounts/people/filter`);
    const restore = await startRecovery(page);
    await expect(restore.getByTestId("restore_access_end")).toHaveText("Files with access returned: 1", { timeout: 30000 });
    expect(returned(room)).toEqual([9646]);
  });

  test("An administrator outside the list has no entry", async ({ page, mockRequest, baseUrl }) => {
    const portal = await servePortal(mockRequest, {
      caller: outsider,
      rooms: [{ roomId: ROOM_ID, files: [[9644, AUTHOR_ID]] }],
    });

    await page.goto(`${baseUrl}/accounts/people/filter`);
    await openMenu(page);
    await expect(page.getByTestId("option_restore-access")).toHaveCount(0);
    expect(
      portal.recovery.getRequests().filter((r) => r.url.includes("/recoveryKey/users/")),
    ).toEqual([]);
  });
});
