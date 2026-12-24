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
import {
  API_PREFIX,
  BASE_URL,
  expectScreenshot,
  type WorkerFixture,
} from "@docspace/shared/__mocks__/e2e";
import { filesSettingsResolver } from "@docspace/shared/__mocks__/handlers/files/filesSettings";
import { adminOnlyUser, successSelf } from "@docspace/shared/__mocks__/handlers/people/self";
import { EmployeeStatus, EmployeeType } from "@docspace/shared/enums";
import { encryptFile } from "@docspace/shared/services/encryption/file-keys";
import { wrapDekForRecoveryKey } from "@docspace/shared/services/encryption/hpke";
import { wrapDekForRecipients } from "@docspace/shared/services/encryption/room-file-access";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";
import type { Page } from "@playwright/test";
import { http } from "msw";
import { TEST_PORT } from "./fixtures/base";
import { seedEncryptionKey, seededIdentity } from "./fixtures/encryption-helpers";
import { expect, test } from "./fixtures/shared-page";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const URL = "/portal-settings/security/organization-key";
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
// The person added and made owner: the signed-in user of the mocks, holding the seeded key.
const USER_ID = String(successSelf.id);
const ALICE_ID = "55555555-5555-4555-8555-555555555555";
const GONE_ID = "77777777-7777-4777-8777-777777777777";
const ROOM_A = 9800;
const ROOM_B = 9810;
const ROOM_C = 9820;
const NAMES: Record<string, string> = {
  [OWNER_ID]: "Owner",
  [ALICE_ID]: "Alice Moore",
  [USER_ID]: "Bob Brown",
};

const owner = { ...adminOnlyUser, id: OWNER_ID, isOwner: true, displayName: "Owner" };
// The owner of the portal who holds the seeded key and is a member of rooms.
const memberOwner = { ...owner, id: USER_ID, displayName: NAMES[USER_ID] };
const outsider = { ...adminOnlyUser, id: OUTSIDER_ID, displayName: "Admin User" };

const memberKey = () => {
  const { keyPair } = seededIdentity();
  return { id: seededIdentity().keyId, publicKey: arrayBufferToBase64(keyPair.publicKey.buffer as ArrayBuffer) };
};

/** A file whose entry for the recovery key Alice made; `held` gives the member an entry of their own too. */
const seed = async (id: number, held = false): Promise<EncryptedFileSeed> => {
  const plain = new TextEncoder().encode(`file ${id}`);
  const { encryptedBlob, dek } = await encryptFile(plain, { fileName: `file-${id}.txt` });
  const wrap = await wrapDekForRecoveryKey({
    dek,
    makerUserId: ALICE_ID,
    recoveryPublicKey: Uint8Array.from(atob(RECOVERY_KEY.publicKey), (c) => c.charCodeAt(0)),
    recoveryKeyId: RECOVERY_KEY.id,
    fileId: id,
  });
  return {
    id,
    title: `file-${id}.txt`,
    serverTitle: `${crypto.randomUUID()}.txt`,
    size: plain.byteLength,
    encrypted: true,
    fileKeys: [
      { userId: RECOVERY_KEY.id, publicKeyId: RECOVERY_KEY.id, privateKeyEnc: wrap },
      ...(held ? [{ userId: USER_ID, publicKeyId: memberKey().id, privateKeyEnc: "held" }] : []),
    ],
    bytes: new Uint8Array(await encryptedBlob.arrayBuffer()),
  };
};

/** A file not prepared for recovery, whose only entry the user made for themselves. */
const seedNotPrepared = async (id: number): Promise<EncryptedFileSeed> => {
  const { keyPair } = seededIdentity();
  const plain = new TextEncoder().encode(`file ${id}`);
  const { encryptedBlob, dek } = await encryptFile(plain, { fileName: `file-${id}.txt` });
  return {
    id,
    title: `file-${id}.txt`,
    serverTitle: `${crypto.randomUUID()}.txt`,
    size: plain.byteLength,
    encrypted: true,
    fileKeys: await wrapDekForRecipients({
      dek,
      senderIdentity: keyPair,
      senderUserId: USER_ID,
      recipients: [{ userId: USER_ID, publicKey: memberKey().publicKey }],
      fileId: id,
    }),
    bytes: new Uint8Array(await encryptedBlob.arrayBuffer()),
  };
};

type TPortal = {
  recovery: RecoveryKeyHandlerHandle;
  roomsById: Record<number, EncryptedFilesHandlerHandle>;
  signInAsMember: () => void;
};

/**
 * A portal with an active organization key whose recovery administrator is
 * `caller`: room A of an acting owner, which the member is not in, and room B
 * whose owner was removed, which the member is in with the keys of its files.
 */
const servePortal = async (
  mockRequest: WorkerFixture,
  caller: typeof owner,
  options: {
    /** The owner of room B in the place of the removed one. */
    ownerOfB?: string;
    /** Room B is archived, and its member lacks the keys of its files. */
    archivedB?: boolean;
    /** Room C with two files not prepared, and one more in room A. */
    notPrepared?: boolean;
  } = {},
): Promise<TPortal> => {
  const self: { current: unknown } = { current: caller };
  const recovery: { current: RecoveryKeyHandlerHandle | null } = { current: null };
  const key = memberKey();
  mockRequest.use(
    http.get(`${API}/people/@self`, () =>
      self.current ? Response.json({ response: self.current }) : undefined,
    ),
    http.get(`${API}/people/filter`, () =>
      Response.json({
        response: [
          {
            id: USER_ID,
            displayName: NAMES[USER_ID],
            email: "bob@example.com",
            avatar: "",
            hasAvatar: false,
            isOwner: false,
            isAdmin: false,
            isVisitor: false,
            isCollaborator: false,
            isRoomAdmin: true,
            userType: EmployeeType.RoomAdmin,
            status: EmployeeStatus.Active,
          },
        ],
        total: 1,
        count: 1,
      }),
    ),
    http.get(`${API}/people/:userId`, ({ params }) => {
      const name = NAMES[String(params.userId)];
      return name ? Response.json({ response: { id: params.userId, displayName: name } }) : undefined;
    }),
    http.get(`${API}/files/settings`, () =>
      filesSettingsResolver({
        recoveryKey: recovery.current?.getSettingsRecoveryKey() ?? null,
        isRecoveryAdmin: recovery.current?.getSettingsRecoveryAdmin(),
      } as never),
    ),
    ...recoveryKeyHandlers(TEST_PORT, {
      existing: RECOVERY_KEY as never,
      userId: String(caller.id),
      ownerId: caller.isOwner ? String(caller.id) : OWNER_ID,
      docSpaceAdmins: [OUTSIDER_ID],
      handle: recovery,
    }),
  );
  recovery.current!.setUserKeys(USER_ID, [key]);
  recovery.current!.setRemovedUsers([GONE_ID]);

  const memberPair = {
    id: key.id,
    userId: USER_ID,
    publicKey: key.publicKey,
    privateKeyEnc: "",
    date: "2026-01-01T00:00:00.000Z",
    cryptoEngineId: "",
  };
  // One handler of the room keys serves both rooms: a second one would answer 404 for the first room.
  const access: { current: PrivacyroomAccessHandlerHandle | null } = { current: null };
  mockRequest.use(...privacyroomAccessHandlers(TEST_PORT, { handle: access }));
  const roomsById: TPortal["roomsById"] = {};
  // Room A comes last: the handlers added last answer first, and the member downloads only from room A.
  const served = [
    {
      roomId: ROOM_B,
      ownerId: options.ownerOfB ?? GONE_ID,
      members: [memberPair],
      files: [await seed(9811, !options.archivedB)],
      archived: options.archivedB,
    },
    { roomId: ROOM_A, ownerId: ALICE_ID, members: [], files: [await seed(9801), await seed(9802)] },
  ];
  if (options.notPrepared) {
    served[1].files.push({ ...(await seed(9803)), fileKeys: [] });
    served.push({
      roomId: ROOM_C,
      ownerId: ALICE_ID,
      members: [memberPair],
      files: [await seedNotPrepared(9821), await seedNotPrepared(9822)],
      archived: false,
    });
  }
  for (const room of served) {
    const files: { current: EncryptedFilesHandlerHandle | null } = { current: null };
    mockRequest.use(
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId: room.roomId,
        ownerId: room.ownerId,
        currentUserId: USER_ID,
        roomUserKeys: room.members,
        title: `Room ${room.roomId}`,
        archived: room.archived,
        initialFiles: room.files,
        handle: files,
      }),
    );
    access.current!.setRoomKeys(room.roomId, [
      { id: key.id, userId: USER_ID, publicKey: key.publicKey, privateKeyEnc: "" },
    ]);
    files.current!.setRecoveryKey({ id: RECOVERY_KEY.id, state: "active" });
    roomsById[room.roomId] = files.current!;
  }
  return {
    recovery: recovery.current!,
    roomsById,
    signInAsMember: () => {
      self.current = null;
      recovery.current!.setCaller(USER_ID);
    },
  };
};

const rowOf = (page: Page, roomId: number) =>
  page.getByTestId("organization_key_room").filter({ hasText: `Room ${roomId}` });

const choose = async (page: Page, name: string) => {
  await page.locator('[data-testid^="selector-item-"]').filter({ hasText: name }).click();
  await page.getByTestId("selector_submit_button").click();
};

const navigateInApp = (page: Page, url: string) =>
  page.evaluate(
    (to) => (window as unknown as { DocSpace: { navigate: (to: string) => void } }).DocSpace.navigate(to),
    url,
  );

/** The files of a room that hold an entry for the recovery key. */
const preparedIn = (portal: TPortal, roomId: number) =>
  portal.roomsById[roomId]
    .getFiles()
    .filter((file) => file.fileKeys.some((key) => String(key.userId) === RECOVERY_KEY.id))
    .map((file) => file.id);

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

test.describe("Organization key: the private rooms of the portal", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
    );
  });

  test("A member added from the tab gets the keys and opens the files", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    const portal = await servePortal(mockRequest, owner);
    mockRequest.use(
      privateRoomListHandler(TEST_PORT, { roomId: ROOM_A, title: `Room ${ROOM_A}`, ownerId: ALICE_ID }),
    );
    await page.goto(`${baseUrl}${URL}`);
    await expect(page.getByTestId("organization_key_room")).toHaveCount(2, { timeout: 15000 });
    const before = await storages(page);

    await rowOf(page, ROOM_A).getByTestId("organization_key_room_menu").click();
    await page.getByTestId("organization_key_room_add").click();
    await choose(page, "Bob Brown");
    const confirmation = page.getByRole("dialog").filter({ hasText: "Add a member" });
    await expect(page.getByTestId("organization_key_room_add_text")).toContainText(
      `Bob Brown joins the room Room ${ROOM_A}.`,
    );
    await expectScreenshot(page, ["desktop", "organization-key", "rooms-add-member.png"]);
    await confirmation.getByTestId("organization_key_room_add_confirm").click();

    const handOut = page.getByRole("dialog").filter({ hasText: "Add a member" });
    await expect(handOut.getByTestId("restore_access_key")).toHaveCount(1, { timeout: 15000 });
    await handOut.getByTestId("restore_access_fingerprint_compared").click();
    await handOut.getByTestId("restore_access_continue").click();
    // The closed dialog of the check of the secret keeps its own field in the page.
    const words = page.getByRole("dialog", { name: "Add a member" });
    await words.locator("#recoveryPhraseInput").fill(KEY_WORDS);
    await words.getByRole("button", { name: "Continue" }).click();
    await expect(handOut.getByTestId("restore_access_end")).toHaveText("Files whose keys were handed over: 2", {
      timeout: 30000,
    });
    await expectScreenshot(page, ["desktop", "organization-key", "rooms-hand-out.png"]);
    expect(
      portal.roomsById[ROOM_A]
        .getFiles()
        .filter((file) => file.fileKeys.some((k) => String(k.userId) === USER_ID))
        .map((file) => file.id),
    ).toEqual([9801, 9802]);
    expect(portal.recovery.getRequests().some((r) => r.url.includes(`/rooms/${ROOM_B}/`))).toBe(false);

    const after = await storages(page);
    expect(Object.keys(after).filter((k) => k.startsWith("idb:")).sort()).toEqual(
      Object.keys(before).filter((k) => k.startsWith("idb:")).sort(),
    );
    for (const [where, value] of Object.entries(after)) {
      if (before[where] === value) continue;
      expect(value, where).not.toContain("legal winner");
    }
    await handOut.getByTestId("restore_access_close").click();

    portal.signInAsMember();
    await seedEncryptionKey(page, mockRequest, baseUrl);
    await navigateInApp(page, `/encrypted/${ROOM_A}/filter?folder=${ROOM_A}`);
    // The member's device has not confirmed the recovery key yet.
    const trust = page.getByRole("dialog", { name: "Trust the organization key?" });
    await expect(trust).toBeVisible({ timeout: 20000 });
    await trust.getByRole("button", { name: "Trust key" }).click();
    for (const id of [9801, 9802]) {
      await expect(page.getByRole("row", { name: new RegExp(`^file-${id}\\.txt `) })).toBeVisible({
        timeout: 20000,
      });
    }
  });

  test("An owner is assigned to a room whose owner was removed", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const portal = await servePortal(mockRequest, owner);
    // A member who owns a room is its room admin or a DocSpace admin.
    portal.recovery.setDocSpaceAdmin(USER_ID, true);
    await page.goto(`${baseUrl}${URL}`);
    const row = rowOf(page, ROOM_B);
    await expect(row.getByTestId("organization_key_room_owner_gone")).toBeVisible({ timeout: 15000 });
    await row.getByTestId("organization_key_room_menu").click();
    await page.getByTestId("organization_key_room_assign_owner").click();
    await choose(page, "Bob Brown");
    await expect(page.getByTestId("organization_key_room_owner_text")).toContainText(
      `Bob Brown will become the owner of the room Room ${ROOM_B}.`,
    );
    await expectScreenshot(page, ["desktop", "organization-key", "rooms-assign-owner.png"]);
    await page.getByTestId("organization_key_room_owner_confirm").click();

    await expect(row.getByTestId("organization_key_room_owner_gone")).toHaveCount(0);
    await expect(row).toContainText("Bob Brown");
    expect(portal.recovery.getAudit().map((event) => event.action)).toContain(
      "RecoveryKeyRoomOwnerAssigned",
    );
  });

  test("An owner is assigned to a room whose owner is active", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const portal = await servePortal(mockRequest, owner, { ownerOfB: ALICE_ID });
    portal.recovery.setDocSpaceAdmin(USER_ID, true);
    await page.goto(`${baseUrl}${URL}`);
    const row = rowOf(page, ROOM_B);
    await expect(row).toContainText("Alice Moore", { timeout: 15000 });
    await expect(row.getByTestId("organization_key_room_owner_gone")).toHaveCount(0);

    await row.getByTestId("organization_key_room_menu").click();
    await page.getByTestId("organization_key_room_assign_owner").click();
    await choose(page, "Bob Brown");
    await expect(page.getByTestId("organization_key_room_owner_acting")).toHaveText(
      "Alice Moore will become a room manager and will get an email.",
    );
    await expectScreenshot(page, ["desktop", "organization-key", "rooms-assign-owner-acting.png"]);
    await page.getByTestId("organization_key_room_owner_confirm").click();

    await expect(row).toContainText("Bob Brown");
    expect(portal.recovery.getEmails().map(({ to, roomId }) => ({ to, roomId }))).toEqual([
      { to: ALICE_ID, roomId: ROOM_B },
    ]);
  });

  test("An archived room gets an owner after its member gets the keys", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    const portal = await servePortal(mockRequest, owner, { archivedB: true });
    portal.recovery.setDocSpaceAdmin(USER_ID, true);
    await page.goto(`${baseUrl}${URL}`);
    const row = rowOf(page, ROOM_B);
    await expect(row.getByTestId("organization_key_room_archived")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("organization_key_coverage_files")).toHaveText("3 / 3");
    await expect(page.getByTestId("organization_key_coverage_unchecked")).toHaveText("3 not checked");
    await expect(page.getByTestId("organization_key_cover_all")).toHaveCount(0);

    await row.getByTestId("organization_key_room_menu").click();
    await expect(page.getByTestId("organization_key_room_restore")).toBeVisible();
    await expect(page.getByTestId("organization_key_room_add")).toHaveCount(0);
    await expectScreenshot(page, ["desktop", "organization-key", "rooms-archived.png"]);
    await page.getByTestId("organization_key_room_assign_owner").click();
    await choose(page, "Bob Brown");
    await page.getByTestId("organization_key_room_owner_confirm").click();
    await expect(page.getByTestId("organization_key_room_owner_refused")).toContainText(
      "Hand over the keys first.",
    );
    await page.getByTestId("organization_key_room_owner_add").click();

    const handOut = page.getByRole("dialog").filter({ hasText: "Restore access" });
    await expect(handOut.getByTestId("restore_access_key")).toHaveCount(1, { timeout: 15000 });
    await handOut.getByTestId("restore_access_fingerprint_compared").click();
    await handOut.getByTestId("restore_access_continue").click();
    const words = page.getByRole("dialog", { name: "Restore access" });
    await words.locator("#recoveryPhraseInput").fill(KEY_WORDS);
    await words.getByRole("button", { name: "Continue" }).click();
    await expect(handOut.getByTestId("restore_access_end")).toHaveText("Files whose keys were handed over: 1", {
      timeout: 30000,
    });
    await handOut.getByTestId("restore_access_close").click();

    await page.getByTestId("organization_key_room_owner_confirm").click();
    await expect(row).toContainText("Bob Brown");
    await expect(row.getByTestId("organization_key_room_owner_gone")).toHaveCount(0);
    // Nobody joined the room: its member only got the keys.
    expect(
      portal.recovery.getRequests().filter((r) => r.method === "PUT" && r.url.endsWith("/members")),
    ).toEqual([]);
  });

  test("All files of the member's rooms are prepared from the tab", async ({
    page,
    mockRequest,
    baseUrl,
    wsMock,
  }) => {
    test.slow();
    const portal = await servePortal(mockRequest, memberOwner, { notPrepared: true });
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithSocket),
      privateRoomListHandler(TEST_PORT, { roomId: ROOM_C, title: `Room ${ROOM_C}`, ownerId: ALICE_ID }),
    );
    await wsMock.setupWebSocketMock();
    await seedEncryptionKey(page, mockRequest, baseUrl);
    await expect(page.getByText(/Your organization uses a recovery key/)).toBeVisible({
      timeout: 15000,
    });
    await navigateInApp(page, URL);

    const files = page.getByTestId("organization_key_coverage_files");
    await expect(files).toHaveText("3 / 6", { timeout: 15000 });
    await expect(page.getByTestId("organization_key_cover_others")).toContainText(
      `Room ${ROOM_A} (Alice Moore)`,
    );
    await expect(page.getByTestId("organization_key_cover_others")).not.toContainText(
      `Room ${ROOM_C}`,
    );
    await expectScreenshot(page, ["desktop", "organization-key", "rooms-not-prepared.png"]);

    await page.getByTestId("organization_key_cover_all").click();
    const question = page.getByRole("dialog", { name: "Allow recovery of existing files?" });
    await question.getByRole("button", { name: "Don't allow" }).click();
    await expect(question).toBeHidden();
    expect(preparedIn(portal, ROOM_C)).toEqual([]);

    await page.getByTestId("organization_key_cover_all").click();
    await question.getByRole("button", { name: "Allow recovery" }).click();
    await expect.poll(() => preparedIn(portal, ROOM_C), { timeout: 20000 }).toEqual([9821, 9822]);
    wsMock.emitSocketEvent("s:change-recovery-key-coverage");
    await expect(files).toHaveText("5 / 6", { timeout: 15000 });
    wsMock.closeConnection();
  });

  test("An administrator outside the list sees no rooms", async ({ page, mockRequest, baseUrl }) => {
    const portal = await servePortal(mockRequest, outsider);
    await page.goto(`${baseUrl}${URL}`);
    await expect(page.getByTestId("organization_key_fingerprint")).toBeVisible({ timeout: 15000 });

    await expect(page.getByTestId("organization_key_rooms")).toHaveCount(0);
    expect(portal.recovery.getRequests().filter((r) => r.url.includes("/recoveryKey/rooms"))).toEqual([]);
  });
});
