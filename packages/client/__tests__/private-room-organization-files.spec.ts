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
import { API_PREFIX, BASE_URL, WorkerFixture } from "@docspace/shared/__mocks__/e2e";
import { encryptFile } from "@docspace/shared/services/encryption/file-keys";
import { generateIdentityKeyPair } from "@docspace/shared/services/encryption/identity";
import { sealRecoveryKeyPin } from "@docspace/shared/services/encryption/recovery-key-pin";
import { wrapDekForRecipients } from "@docspace/shared/services/encryption/room-file-access";
import type { IdentityKeyPair } from "@docspace/shared/services/encryption/types";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";
import type { Page } from "@playwright/test";
import { http } from "msw";
import { TEST_PORT } from "./fixtures/base";
import { seedEncryptionKey, seededIdentity } from "./fixtures/encryption-helpers";
import { expect, test } from "./fixtures/shared-page";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const ROOM_ID = 9620;
const ROOM_TITLE = "Returned Room";
const TEST_USER_ID = "66faa6e4-f133-11ea-b126-00ffeec8b4ef";
const ALICE_ID = "11111111-1111-1111-1111-111111111111";
const ROOM_URL = `/encrypted/${ROOM_ID}/filter?folder=${ROOM_ID}`;
const FIRST_SIGHT = /Your organization uses a recovery key for encrypted rooms/;
const RESTORED = /Your organization returned your access to files: \d+/;
const FILE_IDS = [9621, 9622, 9623];
const STRANGER_FILE_ID = 9629;

const pub = (pair: IdentityKeyPair) =>
  arrayBufferToBase64(pair.publicKey.buffer as ArrayBuffer);

const navigateInApp = (page: Page, url: string) =>
  page.evaluate(
    (u) =>
      (
        window as unknown as { DocSpace: { navigate: (to: string) => void } }
      ).DocSpace.navigate(u),
    url,
  );

type TPortal = {
  /** The id of the key the files were issued with. */
  issuerId: string;
  files: EncryptedFilesHandlerHandle;
  pins: RecoveryKeyHandlerHandle;
  requests: string[];
  issued: Map<number, string>;
};

/** The key the portal has after a change; the settings name the one before it. */
const changedKey = async (formerId: string, phraseMayBeKnown: boolean) => ({
  id: crypto.randomUUID(),
  publicKey: pub(await generateIdentityKeyPair()),
  state: "active",
  createdOn: "2026-12-01T10:00:00.0000000Z",
  formerKeys: [{ id: formerId, phraseMayBeKnown }],
});

/**
 * A portal with an active recovery key and one private room of Alice whose
 * files the organization issued to the signed-in member.
 */
const servePortal = async (
  page: Page,
  mockRequest: WorkerFixture,
  baseUrl: string,
  options: {
    canCreate?: boolean;
    pinnedElsewhere?: boolean;
    stranger?: boolean;
    /** The key was changed since the files were issued. */
    changed?: boolean;
  } = {},
): Promise<TPortal> => {
  const recovery = await generateIdentityKeyPair();
  const recoveryKey = { id: crypto.randomUUID(), publicKey: pub(recovery), state: "active" };
  const current = options.changed ? await changedKey(recoveryKey.id, false) : recoveryKey;
  const pins: { current: RecoveryKeyHandlerHandle | null } = { current: null };
  mockRequest.use(
    filesSettingsHandler(TEST_PORT, { recoveryKey: current } as never),
    ...recoveryKeyHandlers(TEST_PORT, {
      existing: current as never,
      userId: TEST_USER_ID,
      handle: pins,
    }),
  );
  if (options.pinnedElsewhere) {
    // Another device of the user trusted a key this device has never seen.
    const other = await generateIdentityKeyPair();
    const value = await sealRecoveryKeyPin(
      {
        decision: "none",
        noticeShown: true,
        writtenAt: Date.now() - 60_000,
        keyId: recoveryKey.id,
        publicKey: pub(other),
      },
      seededIdentity(),
    );
    mockRequest.use(
      http.get(`${BASE_URL}:${TEST_PORT}/${API_PREFIX}/privacyroom/recoveryKey/pin`, () =>
        pins.current!.getPins()[TEST_USER_ID]
          ? undefined
          : Response.json({ response: { value }, status: 0, statusCode: 200 }),
      ),
    );
  }

  const requests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.includes("/api/")) requests.push(`${request.method()} ${url.pathname}`);
  });

  const { keysHandle } = await seedEncryptionKey(page, mockRequest, baseUrl);
  const memberPublicKey = keysHandle.getKeys()[0].publicKey;
  const alice = await generateIdentityKeyPair();
  const issued = new Map<number, string>();
  const seed = async (id: number, issuer: IdentityKeyPair): Promise<EncryptedFileSeed> => {
    const plain = new TextEncoder().encode(`file ${id}`);
    const { encryptedBlob, dek } = await encryptFile(plain, { fileName: `file-${id}.txt` });
    const [aliceEntry] = await wrapDekForRecipients({
      dek,
      senderIdentity: alice,
      senderUserId: ALICE_ID,
      recipients: [{ userId: ALICE_ID, publicKey: pub(alice), publicKeyId: "alice-1" }],
      fileId: id,
    });
    const [memberEntry] = await wrapDekForRecipients({
      dek,
      senderIdentity: issuer,
      senderUserId: recoveryKey.id,
      recipients: [{ userId: TEST_USER_ID, publicKey: memberPublicKey }],
      fileId: id,
    });
    issued.set(id, memberEntry.privateKeyEnc);
    return {
      id,
      title: `file-${id}.txt`,
      serverTitle: `${crypto.randomUUID()}.txt`,
      size: plain.byteLength,
      encrypted: true,
      fileKeys: [aliceEntry, memberEntry],
      bytes: new Uint8Array(await encryptedBlob.arrayBuffer()),
    };
  };
  const seeds = await Promise.all(FILE_IDS.map((id) => seed(id, recovery)));
  if (options.stranger) {
    seeds.push(await seed(STRANGER_FILE_ID, await generateIdentityKeyPair()));
  }

  const files: { current: EncryptedFilesHandlerHandle | null } = { current: null };
  const access: { current: PrivacyroomAccessHandlerHandle | null } = { current: null };
  mockRequest.use(
    ...encryptedFilesHandlers(TEST_PORT, {
      roomId: ROOM_ID,
      ownerId: ALICE_ID,
      currentUserId: TEST_USER_ID,
      roomUserKeys: [
        {
          id: "alice-1",
          userId: ALICE_ID,
          publicKey: pub(alice),
          privateKeyEnc: "",
          date: "2026-01-01T00:00:00.000Z",
          cryptoEngineId: "",
        },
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
      initialFiles: seeds,
      handle: files,
    }),
    ...privacyroomAccessHandlers(TEST_PORT, { handle: access }),
    privateRoomListHandler(TEST_PORT, {
      roomId: ROOM_ID,
      title: ROOM_TITLE,
      ownerId: ALICE_ID,
      canCreate: options.canCreate,
    }),
  );
  access.current!.setRoomKeys(ROOM_ID, [
    { id: "alice-1", userId: ALICE_ID, publicKey: pub(alice), privateKeyEnc: "" },
    { id: "member-1", userId: TEST_USER_ID, publicKey: memberPublicKey, privateKeyEnc: "" },
  ]);
  files.current!.setRecoveryKey({ id: current.id, state: "active" });
  if (options.canCreate === false) files.current!.setCallerMayCreate(false);

  return {
    issuerId: recoveryKey.id,
    files: files.current!,
    pins: pins.current!,
    requests,
    issued,
  };
};

/** Files whose entry of the member is no longer the one the organization issued. */
const replaced = (portal: TPortal) =>
  portal.files
    .getFiles()
    .filter((file) =>
      file.fileKeys.some(
        (key) =>
          String(key.userId) === TEST_USER_ID &&
          key.privateKeyEnc !== portal.issued.get(file.id),
      ),
    )
    .map((file) => file.id);

const writes = (portal: TPortal) =>
  portal.requests.filter((r) => r === "PUT /api/2.0/files/access");

const openRoom = async (page: Page) => {
  const loaded = page.waitForResponse((res) =>
    new URL(res.url()).pathname.endsWith(`/files/${ROOM_ID}`),
  );
  await navigateInApp(page, ROOM_URL);
  await loaded;
};

const title = (page: Page, id: number) =>
  page.getByRole("row", { name: new RegExp(`^file-${id}\\.txt `) });

const trustDialog = (page: Page) =>
  page.getByRole("dialog", { name: "Trust the organization key?" });

const requestAgain = (page: Page) =>
  page
    .getByTestId("request_access_again")
    .getByRole("button", { name: "Request access again" });

const reloadAndUnlock = async (page: Page) => {
  await page.reload();
  const field = page
    .getByRole("dialog", { name: "Enter passphrase" })
    .getByLabel("Passphrase", { exact: true });
  await expect(field).toBeVisible({ timeout: 15000 });
  await field.fill("Test-Horse-Battery-Staple-99!");
  await field.press("Enter");
};

/** The dialog comes before an issued file opens on a device without a confirmed pin. */
const trustIssued = async (page: Page) => {
  const dialog = trustDialog(page);
  await expect(dialog).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole("row", { name: /^file-\d+\.txt / })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Trust key" }).click();
};

test.describe("Files the organization returned to a member", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
      filesSettingsHandler(TEST_PORT),
    );
  });

  test("Issued files open after the dialog of a device that only saw the key, are replaced in one write and announced once", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl);
    await expect(page.getByText(FIRST_SIGHT)).toBeVisible({ timeout: 15000 });

    await openRoom(page);
    await trustIssued(page);
    for (const id of FILE_IDS) await expect(title(page, id)).toBeVisible({ timeout: 15000 });

    await expect.poll(() => replaced(portal), { timeout: 20000 }).toEqual(FILE_IDS);
    expect(writes(portal)).toHaveLength(1);
    await expect(
      page.getByText("Your organization returned your access to files: 3"),
    ).toBeVisible({ timeout: 15000 });

    await reloadAndUnlock(page);
    for (const id of FILE_IDS) await expect(title(page, id)).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(8000);
    await expect(trustDialog(page)).toHaveCount(0);
    await expect(page.getByText(RESTORED)).toHaveCount(0);
    expect(writes(portal)).toHaveLength(1);
  });

  test("A device that only saw the key: not trusted", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl);
    await expect(page.getByText(FIRST_SIGHT)).toBeVisible({ timeout: 15000 });

    await openRoom(page);
    const dialog = trustDialog(page);
    await expect(dialog).toBeVisible({ timeout: 20000 });
    await dialog.getByRole("button", { name: "Don't trust" }).click();

    await expect(trustDialog(page)).toHaveCount(0);
    await page.waitForTimeout(3000);
    for (const id of FILE_IDS) await expect(title(page, id)).toHaveCount(0);
    expect(writes(portal)).toEqual([]);
  });

  test("A changed key: trusted in the change dialog", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl, { pinnedElsewhere: true });

    await openRoom(page);
    const changeDialog = page.getByRole("dialog", { name: "Recovery key changed" });
    await expect(changeDialog).toBeVisible({ timeout: 20000 });
    await changeDialog.getByRole("button", { name: "Trust new key" }).click();
    await expect(changeDialog).toHaveCount(0);

    // Files read while the key was changed open on the next read.
    await reloadAndUnlock(page);
    for (const id of FILE_IDS) await expect(title(page, id)).toBeVisible({ timeout: 15000 });
    await expect(trustDialog(page)).toHaveCount(0);
    await expect.poll(() => replaced(portal), { timeout: 20000 }).toEqual(FILE_IDS);
  });

  test("A changed key: not trusted in the change dialog", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl, { pinnedElsewhere: true });

    await openRoom(page);
    const changeDialog = page.getByRole("dialog", { name: "Recovery key changed" });
    await expect(changeDialog).toBeVisible({ timeout: 20000 });
    await changeDialog.getByRole("button", { name: "Don't trust" }).click();

    await page.waitForTimeout(3000);
    await expect(trustDialog(page)).toHaveCount(0);
    for (const id of FILE_IDS) await expect(title(page, id)).toHaveCount(0);
    expect(writes(portal)).toEqual([]);
  });

  test("An entry issued with a key that is not pinned does not open", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl, { stranger: true });
    await expect(page.getByText(FIRST_SIGHT)).toBeVisible({ timeout: 15000 });

    await openRoom(page);
    await trustIssued(page);
    for (const id of FILE_IDS) await expect(title(page, id)).toBeVisible({ timeout: 15000 });

    await expect.poll(() => replaced(portal), { timeout: 20000 }).toEqual(FILE_IDS);
    await expect(title(page, STRANGER_FILE_ID)).toHaveCount(0);
  });

  test("A former key on a device without its pin: no dialog, and access is asked for again", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl, { changed: true });
    await expect(page.getByText(FIRST_SIGHT)).toBeVisible({ timeout: 15000 });

    await openRoom(page);

    await expect(requestAgain(page)).toHaveCount(FILE_IDS.length, { timeout: 20000 });
    await expect(trustDialog(page)).toHaveCount(0);
    for (const id of FILE_IDS) await expect(title(page, id)).toHaveCount(0);
    expect(writes(portal)).toEqual([]);
  });

  test("A marked former key: files the user opened before stay closed, and access is asked for again", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    // A member who may only read keeps the issued entries.
    const portal = await servePortal(page, mockRequest, baseUrl, { canCreate: false });
    await expect(page.getByText(FIRST_SIGHT)).toBeVisible({ timeout: 15000 });
    await openRoom(page);
    await trustIssued(page);
    for (const id of FILE_IDS) await expect(title(page, id)).toBeVisible({ timeout: 15000 });

    const changed = await changedKey(portal.issuerId, true);
    portal.files.setRecoveryKey({ id: changed.id, state: "active" });
    const reopen = async (recoveryKey: object) => {
      mockRequest.use(filesSettingsHandler(TEST_PORT, { recoveryKey } as never));
      // The names this tab opened go, so that the files are read again.
      await page.evaluate(() => sessionStorage.clear());
      await reloadAndUnlock(page);
      const changeDialog = page.getByRole("dialog", { name: "Recovery key changed" });
      await expect(changeDialog).toBeVisible({ timeout: 20000 });
      await expect(changeDialog.getByText(/^Created on /)).toBeVisible();
      await changeDialog.getByRole("button", { name: "Don't trust" }).click();
      await expect(requestAgain(page)).toHaveCount(FILE_IDS.length, { timeout: 20000 });
      for (const id of FILE_IDS) await expect(title(page, id)).toHaveCount(0);
      await expect(trustDialog(page)).toHaveCount(0);
    };
    await reopen(changed);
    // The device keeps the mark that later settings do not carry.
    await reopen({ ...changed, formerKeys: undefined });

    await requestAgain(page).first().click();
    const dialog = page.getByRole("dialog", { name: "Request access again" });
    await dialog.getByRole("button", { name: "Request access again" }).click();
    await expect(requestAgain(page)).toHaveCount(FILE_IDS.length - 1);
    expect(portal.requests.filter((r) => r.startsWith("DELETE "))).toHaveLength(1);
  });

  test("A member who may only read opens issued files with no error and no notice", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    const portal = await servePortal(page, mockRequest, baseUrl, { canCreate: false });
    await expect(page.getByText(FIRST_SIGHT)).toBeVisible({ timeout: 15000 });

    await openRoom(page);
    await trustIssued(page);
    for (const id of FILE_IDS) await expect(title(page, id)).toBeVisible({ timeout: 15000 });

    await expect.poll(() => writes(portal).length, { timeout: 20000 }).toBe(1);
    await page.waitForTimeout(7000);
    expect(replaced(portal)).toEqual([]);
    expect(writes(portal)).toHaveLength(1);
    await expect(page.getByText(RESTORED)).toHaveCount(0);
    await expect(
      page.getByTestId("toast-content").filter({ hasNotText: FIRST_SIGHT }),
    ).toHaveCount(0);
  });
});
