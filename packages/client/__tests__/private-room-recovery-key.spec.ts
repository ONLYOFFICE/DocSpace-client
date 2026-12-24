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
  allHandlers,
  capabilitiesHandler,
  privacyroomKeysHandlers,
  encryptedFilesHandlers,
  filesSettingsHandler,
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
  WorkerFixture,
} from "@docspace/shared/__mocks__/e2e";
import { sealRecoveryKeyPin } from "@docspace/shared/services/encryption/recovery-key-pin";
import { http, passthrough, type RequestHandler } from "msw";
import { generateIdentityKeyPair } from "@docspace/shared/services/encryption/identity";
import { encryptFile } from "@docspace/shared/services/encryption/file-keys";
import { wrapDekForRecipients } from "@docspace/shared/services/encryption/room-file-access";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";
import type { Page } from "@playwright/test";
import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";
import {
  seedEncryptionKey,
  seededIdentity,
} from "./fixtures/encryption-helpers";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const ROOM_ID = 9520;
const ROOM_TITLE = "Recovery Room";
const TEST_USER_ID = "66faa6e4-f133-11ea-b126-00ffeec8b4ef";
const ALICE_ID = "11111111-1111-1111-1111-111111111111";
const PRIVATE_LIST_URL = "/encrypted/filter";
const ROOM_URL = `/encrypted/${ROOM_ID}/filter?folder=${ROOM_ID}`;
const NOTICE = /Your organization uses a recovery key for encrypted rooms/;
const FILE_IDS = [9521, 9522, 9523];

const navigateInApp = (page: Page, url: string) =>
  page.evaluate(
    (u) =>
      (
        window as unknown as { DocSpace: { navigate: (to: string) => void } }
      ).DocSpace.navigate(u),
    url,
  );

type TPortal = {
  recoveryKey: { id: string; publicKey: string; state: string };
  files: EncryptedFilesHandlerHandle;
  pins: RecoveryKeyHandlerHandle;
  requests: string[];
  /** The portal's handlers, for a second tab of the same browser. */
  handlers: RequestHandler[];
};

/**
 * A portal with an active recovery key and one private room whose files Alice
 * encrypted for herself and the signed-in member; the member's key is
 * remembered on the device, so Keys management opens unlocked.
 */
const servePortal = async (
  page: Page,
  mockRequest: WorkerFixture,
  baseUrl: string,
  options: {
    canCreate?: boolean;
    archived?: boolean;
    /** Files of the room, more than one batch of the pass when needed. */
    fileIds?: number[];
  } = {},
): Promise<TPortal> => {
  const fileIds = options.fileIds ?? FILE_IDS;
  const recoveryKey = await newRecoveryKey();
  const pins: { current: RecoveryKeyHandlerHandle | null } = { current: null };
  const keyHandlers = [
    filesSettingsHandler(TEST_PORT, { recoveryKey } as never),
    ...recoveryKeyHandlers(TEST_PORT, {
      existing: recoveryKey as never,
      userId: TEST_USER_ID,
      handle: pins,
    }),
  ];
  mockRequest.use(...keyHandlers);

  // Every request of the pages, by method and path.
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.includes("/api/")) {
      requests.push(`${request.method()} ${url.pathname}`);
    }
  });

  const { keysHandle } = await seedEncryptionKey(page, mockRequest, baseUrl);
  const memberPublicKey = keysHandle.getKeys()[0].publicKey;
  const alice = await generateIdentityKeyPair();
  const alicePublicKey = arrayBufferToBase64(alice.publicKey.buffer as ArrayBuffer);
  const seed = async (id: number): Promise<EncryptedFileSeed> => {
    const plain = new TextEncoder().encode(`file ${id}`);
    const { encryptedBlob, dek } = await encryptFile(plain, {
      fileName: `file-${id}.txt`,
    });
    const fileKeys = await wrapDekForRecipients({
      dek,
      senderIdentity: alice,
      senderUserId: ALICE_ID,
      recipients: [
        { userId: ALICE_ID, publicKey: alicePublicKey },
        { userId: TEST_USER_ID, publicKey: memberPublicKey },
      ],
      fileId: id,
    });
    return {
      id,
      title: `file-${id}.txt`,
      serverTitle: `${crypto.randomUUID()}.txt`,
      size: plain.byteLength,
      encrypted: true,
      fileKeys,
      bytes: new Uint8Array(await encryptedBlob.arrayBuffer()),
    };
  };

  const files: { current: EncryptedFilesHandlerHandle | null } = { current: null };
  const access: { current: PrivacyroomAccessHandlerHandle | null } = { current: null };
  const roomHandlers = [
    ...encryptedFilesHandlers(TEST_PORT, {
      roomId: ROOM_ID,
      ownerId: ALICE_ID,
      currentUserId: TEST_USER_ID,
      // The members of the room, who read its files.
      roomUserKeys: [
        {
          id: "member-1",
          userId: TEST_USER_ID,
          publicKey: memberPublicKey,
          privateKeyEnc: "",
          date: "2026-01-01T00:00:00.000Z",
          cryptoEngineId: "",
        },
      ],
      title: ROOM_TITLE,
      archived: options.archived,
      initialFiles: await Promise.all(fileIds.map(seed)),
      handle: files,
    }),
    ...privacyroomAccessHandlers(TEST_PORT, { handle: access }),
    privateRoomListHandler(TEST_PORT, {
      roomId: ROOM_ID,
      title: ROOM_TITLE,
      ownerId: ALICE_ID,
      canCreate: options.canCreate,
      // The Private section lists no archived room.
      withoutPrivateRoom: options.archived,
    }),
  ];
  mockRequest.use(...roomHandlers);
  access.current!.setRoomKeys(ROOM_ID, [
    { id: "alice-1", userId: ALICE_ID, publicKey: alicePublicKey, privateKeyEnc: "" },
    { id: "member-1", userId: TEST_USER_ID, publicKey: memberPublicKey, privateKeyEnc: "" },
  ]);
  files.current!.setRecoveryKey({ id: recoveryKey.id, state: "active" });
  if (options.canCreate === false) files.current!.setCallerMayCreate(false);

  return {
    recoveryKey,
    files: files.current!,
    pins: pins.current!,
    requests,
    handlers: [
      ...keyHandlers,
      ...roomHandlers,
      ...privacyroomKeysHandlers(TEST_PORT, { initial: keysHandle.getKeys() }),
    ],
  };
};

const newRecoveryKey = async () => {
  const pair = await generateIdentityKeyPair();
  return {
    id: crypto.randomUUID(),
    publicKey: arrayBufferToBase64(pair.publicKey.buffer as ArrayBuffer),
    state: "active",
  };
};

/** The files of the room that hold an entry for the recovery key. */
const coveredFiles = (portal: TPortal, keyId = portal.recoveryKey.id) =>
  portal.files
    .getFiles()
    .filter((file) => file.fileKeys.some((key) => String(key.userId) === keyId))
    .map((file) => file.id);

/** Allows existing files in the dialog the Private section raises. */
const allowCoverage = async (page: Page) => {
  await navigateInApp(page, PRIVATE_LIST_URL);
  const dialog = coverageDialog(page);
  await expect(dialog).toBeVisible({ timeout: 15000 });
  await dialog.getByRole("button", { name: "Allow recovery" }).click();
  await expect(dialog).toBeHidden();
};

const reportsOf = (requests: string[]) =>
  requests.filter((r) => r.includes("/recoveryKey/missing"));

const coverageDialog = (page: Page) =>
  page.getByRole("dialog", { name: "Allow recovery of existing files?" });

test.describe("Recovery key of the organization in the client", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
      filesSettingsHandler(TEST_PORT),
    );
  });

  test("First sight and its notice", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl);

    await expect(page.getByText(NOTICE)).toBeVisible({ timeout: 15000 });
    await expect
      .poll(() => portal.pins.getPins()[TEST_USER_ID], { timeout: 10000 })
      .toBeTruthy();
    // Keys management shows the fingerprint of the key in eight groups.
    const block = page.getByTestId("recovery_key_block");
    await expect(block).toBeVisible();
    await expect(block.getByTestId("key_fingerprint_group")).toHaveCount(8);
  });

  test("Coverage allowed: existing files covered without opening the room", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl);
    await expect(page.getByText(NOTICE)).toBeVisible({ timeout: 15000 });

    await navigateInApp(page, PRIVATE_LIST_URL);
    const dialog = coverageDialog(page);
    await expect(dialog).toBeVisible({ timeout: 15000 });
    await dialog.getByRole("button", { name: "Allow recovery" }).click();

    await expect
      .poll(() => coveredFiles(portal), { timeout: 20000 })
      .toEqual(FILE_IDS);
    // The room was never opened: its folder was not read.
    expect(
      portal.requests.filter((r) => r.endsWith(`/files/${ROOM_ID}`)),
    ).toEqual([]);

    await navigateInApp(page, "/profile/encryption");
    await expect(page.getByTestId("recovery_key_block_decision")).toHaveText(
      "Existing files: recovery allowed",
      { timeout: 15000 },
    );
  });

  test("Coverage declined", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl);
    await expect(page.getByText(NOTICE)).toBeVisible({ timeout: 15000 });

    await navigateInApp(page, PRIVATE_LIST_URL);
    const dialog = coverageDialog(page);
    await expect(dialog).toBeVisible({ timeout: 15000 });
    await dialog.getByRole("button", { name: "Don't allow" }).click();

    await expect(
      page.getByText(/Your browser will not prepare your existing files for recovery/),
    ).toBeVisible();
    await navigateInApp(page, "/profile/encryption");
    await expect(page.getByTestId("recovery_key_block_decision")).toHaveText(
      "Existing files: you have not allowed recovery",
      { timeout: 15000 },
    );
    expect(coveredFiles(portal)).toEqual([]);
    expect(portal.requests.filter((r) => r.endsWith("/files/access"))).toEqual(
      [],
    );
  });

  test("Upload writes the entry for the recovery key", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl);
    await expect(page.getByText(NOTICE)).toBeVisible({ timeout: 15000 });
    const roomLoaded = page.waitForResponse(
      (res) => new URL(res.url()).pathname.endsWith(`/files/${ROOM_ID}`),
    );
    await navigateInApp(page, ROOM_URL);
    await roomLoaded;

    await page
      .locator("#customFileInput")
      .first()
      .setInputFiles({
        name: "new.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("written after the key"),
      });

    await expect
      .poll(
        () =>
          portal.files
            .getFiles()
            .filter((file) => FILE_IDS.indexOf(file.id) === -1)
            .map((file) =>
              file.fileKeys.filter(
                (key) => String(key.userId) === portal.recoveryKey.id,
              ).length,
            ),
        { timeout: 30000 },
      )
      .toEqual([1]);
  });

  test("A viewer writes nothing", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl, {
      canCreate: false,
    });
    await expect(page.getByText(NOTICE)).toBeVisible({ timeout: 15000 });

    await allowCoverage(page);
    await expect
      .poll(() => portal.requests.filter((r) => r.endsWith("/files/rooms")).length)
      .toBeGreaterThan(0);
    await page.waitForTimeout(1000);

    expect(reportsOf(portal.requests)).toEqual([]);
    expect(coveredFiles(portal)).toEqual([]);
  });

  test("An archived room is not covered", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl, {
      archived: true,
    });
    await expect(page.getByText(NOTICE)).toBeVisible({ timeout: 15000 });

    await allowCoverage(page);
    await page.waitForTimeout(1000);

    expect(reportsOf(portal.requests)).toEqual([]);
    expect(coveredFiles(portal)).toEqual([]);
  });

  test("A lock stops the pass", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    // Two batches: 200 files and one more.
    const fileIds = Array.from({ length: 201 }, (_, i) => 30001 + i);
    const portal = await servePortal(page, mockRequest, baseUrl, { fileIds });
    await expect(page.getByText(NOTICE)).toBeVisible({ timeout: 15000 });
    // The first write waits until the key is locked.
    let release = () => {};
    const held = new Promise<void>((done) => {
      release = done;
    });
    await page.route("**/api/2.0/files/access", async (route) => {
      if (route.request().method() === "PUT") await held;
      await route.fallback();
    });

    await allowCoverage(page);
    await expect
      .poll(() => portal.requests.filter((r) => r === "PUT /api/2.0/files/access").length)
      .toBe(1);
    await navigateInApp(page, "/profile/encryption");
    await page.getByRole("button", { name: "Lock now", exact: true }).click();
    await expect(page.getByTestId("key_lock_state")).toHaveText("Key locked");
    release();

    await expect.poll(() => coveredFiles(portal).length).toBe(200);
    await page.waitForTimeout(1000);
    // No batch after the lock: one read, one write.
    expect(
      portal.requests.filter((r) => r === "POST /api/2.0/files/access/own"),
    ).toHaveLength(1);
    await page.unroute("**/api/2.0/files/access");
  });

  test("Two tabs: one runs the pass", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl);
    await expect(page.getByText(NOTICE)).toBeVisible({ timeout: 15000 });
    let release = () => {};
    const held = new Promise<void>((done) => {
      release = done;
    });
    await page.route("**/api/2.0/files/access", async (route) => {
      if (route.request().method() === "PUT") await held;
      await route.fallback();
    });
    await allowCoverage(page);
    await expect
      .poll(() => portal.requests.filter((r) => r === "PUT /api/2.0/files/access").length)
      .toBe(1);

    // A second tab unlocks while the first one holds the pass.
    const second = await page.context().newPage();
    const secondRequests: string[] = [];
    second.on("request", (request) => {
      const url = new URL(request.url());
      if (url.pathname.includes("/api/")) {
        secondRequests.push(`${request.method()} ${url.pathname}`);
      }
    });
    const worker = new WorkerFixture({
      page: second,
      initialHandlers: [
        rootHandler(TEST_PORT),
        settingsHandler(TEST_PORT, TypeSettings.Authenticated),
        selfActivationStatusHandler(TEST_PORT, null, false, true),
        capabilitiesHandler(TEST_PORT, true),
        ...portal.handlers,
        ...allHandlers(TEST_PORT),
        http.get(/(\/client)?\/locales\/.*\.json(\?.*)?$/, () => passthrough()),
      ],
    });
    await worker.start();
    await second.goto(`${baseUrl}/profile/encryption`);
    await expect(second.getByTestId("key_lock_state")).toHaveText("Key locked", {
      timeout: 15000,
    });
    await second.getByTestId("keys_unlock_button").click();
    const field = second
      .getByRole("dialog")
      .getByLabel("Passphrase", { exact: true });
    await field.fill("Test-Horse-Battery-Staple-99!");
    await field.press("Enter");
    await expect(second.getByTestId("key_lock_state")).toHaveText("Key unlocked", {
      timeout: 15000,
    });
    await expect(second.getByTestId("recovery_key_block_decision")).toHaveText(
      "Existing files: recovery allowed",
      { timeout: 15000 },
    );

    release();
    await expect.poll(() => coveredFiles(portal)).toEqual(FILE_IDS);
    // The second tab neither ran the pass nor waited for it.
    expect(reportsOf(secondRequests)).toEqual([]);
    await page.unroute("**/api/2.0/files/access");
    await second.close();
  });

  test("A changed key: its dialog, its block and the pass with the new key", async ({
    page,
    mockRequest,
    baseUrl,
    wsMock,
  }) => {
    test.slow();
    mockRequest.use(settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithSocket));
    await wsMock.setupWebSocketMock();
    const portal = await servePortal(page, mockRequest, baseUrl);
    await expect(page.getByText(NOTICE)).toBeVisible({ timeout: 15000 });
    await allowCoverage(page);
    await expect.poll(() => coveredFiles(portal)).toEqual(FILE_IDS);

    // The owner replaces the key; the portal announces it.
    const changed = await newRecoveryKey();
    mockRequest.use(filesSettingsHandler(TEST_PORT, { recoveryKey: changed } as never));
    portal.files.setRecoveryKey({ id: changed.id, state: "active" });
    wsMock.emitSocketEvent("s:change-recovery-key", {
      id: changed.id,
      state: "active",
    } as never);

    const changeDialog = page.getByRole("dialog", { name: "Recovery key changed" });
    await expect(changeDialog).toBeVisible({ timeout: 20000 });
    await expect(
      changeDialog.getByText(/You allowed recovery of your existing files earlier/),
    ).toBeVisible();
    await changeDialog.getByRole("button", { name: "Don't trust" }).click();
    await expect(changeDialog).toBeHidden();

    // Inside the room the change waits in a block above the files.
    const roomLoaded = page.waitForResponse(
      (res) => new URL(res.url()).pathname.endsWith(`/files/${ROOM_ID}`),
    );
    await navigateInApp(page, ROOM_URL);
    await roomLoaded;
    const block = page.getByTestId("private_room_recovery_key_block");
    await expect(block).toBeVisible({ timeout: 15000 });
    await block.getByRole("button", { name: "Review key" }).click();
    await expect(changeDialog).toBeVisible();
    await changeDialog.getByRole("button", { name: "Trust new key" }).click();

    await expect(block).toBeHidden();
    await expect
      .poll(() => coveredFiles(portal, changed.id), { timeout: 20000 })
      .toEqual(FILE_IDS);
  });

  test("The notice of a key first met in the SDK is shown once", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    const recoveryKey = await newRecoveryKey();
    // The SDK met the key first: it wrote the record with the notice unshown.
    const value = await sealRecoveryKeyPin(
      {
        decision: "none",
        noticeShown: false,
        writtenAt: Date.now() - 60_000,
        keyId: recoveryKey.id,
        publicKey: recoveryKey.publicKey,
      },
      seededIdentity(),
    );
    const pins: { current: RecoveryKeyHandlerHandle | null } = { current: null };
    mockRequest.use(
      filesSettingsHandler(TEST_PORT, { recoveryKey } as never),
      ...recoveryKeyHandlers(TEST_PORT, {
        existing: recoveryKey as never,
        userId: TEST_USER_ID,
        handle: pins,
      }),
      http.get(
        `${BASE_URL}:${TEST_PORT}/${API_PREFIX}/privacyroom/recoveryKey/pin`,
        () =>
          pins.current!.getPins()[TEST_USER_ID]
            ? undefined
            : Response.json({ response: { value }, status: 0, statusCode: 200 }),
      ),
    );

    await seedEncryptionKey(page, mockRequest, baseUrl);
    await expect(page.getByText(NOTICE)).toBeVisible({ timeout: 15000 });
    await expect
      .poll(() => pins.current!.getPins()[TEST_USER_ID], { timeout: 10000 })
      .toBeTruthy();

    // The next unlock shows nothing.
    await page.reload();
    await expect(page.getByTestId("key_lock_state")).toHaveText("Key locked", {
      timeout: 15000,
    });
    await page.getByTestId("keys_unlock_button").click();
    const field = page.getByRole("dialog").getByLabel("Passphrase", { exact: true });
    await field.fill("Test-Horse-Battery-Staple-99!");
    await field.press("Enter");
    await expect(page.getByTestId("key_lock_state")).toHaveText("Key unlocked", {
      timeout: 15000,
    });
    await expect(page.getByTestId("recovery_key_block")).toBeVisible();
    await page.waitForTimeout(2000);
    await expect(page.getByText(NOTICE)).toHaveCount(0);
  });
});
