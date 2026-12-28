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
import { pbkdf2Sync } from "node:crypto";
import {
  encryptedFilesHandlers,
  recoveryKeyHandlers,
  settingsHandler,
  TypeSettings,
  type EncryptedFileSeed,
  type EncryptedFilesHandlerHandle,
  type RecoveryKeyHandlerHandle,
} from "@docspace/shared/__mocks__/handlers";
import {
  API_PREFIX,
  BASE_URL,
  expectElementScreenshot,
  expectScreenshot,
  type WorkerFixture,
} from "@docspace/shared/__mocks__/e2e";
import { filesSettingsResolver } from "@docspace/shared/__mocks__/handlers/files/filesSettings";
import { encryptFile, generateDEK } from "@docspace/shared/services/encryption/file-keys";
import { wrapDekForRecoveryKey } from "@docspace/shared/services/encryption/hpke";
import { generateIdentityKeyPair } from "@docspace/shared/services/encryption/identity";
import { wrapDekForRecipients } from "@docspace/shared/services/encryption/room-file-access";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";
import type { Page } from "@playwright/test";
import { http } from "msw";
import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const URL = "/portal-settings/security/organization-key";
const API = `${BASE_URL}:${TEST_PORT}/${API_PREFIX}`;
const RECOVERY_URL = `${API}/privacyroom/recoveryKey`;
const OWNER_ID = "66faa6e4-f133-11ea-b126-00ffeec8b4ef";
const ALICE_ID = "11111111-1111-4111-8111-111111111111";
const BOB_ID = "33333333-3333-4333-8333-333333333333";
const NAMES: Record<string, string> = {
  [OWNER_ID]: "Administrator",
  [ALICE_ID]: "Alice Moore",
  [BOB_ID]: "Bob Stone",
};
// The 0x7f entry of trezor/python-mnemonic vectors.json, as in the unit tests of the recovery.
const FORMER_WORDS =
  "legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth title";
const NEW_WORDS =
  "letter advice cage absurd amount doctor acoustic avoid letter advice cage absurd amount doctor acoustic avoid letter advice cage absurd amount doctor acoustic bless";
const publicKeyOf = (hex: string) =>
  arrayBufferToBase64(
    new Uint8Array(hex.match(/../g)!.map((byte) => Number.parseInt(byte, 16))).buffer,
  );
// Of NEW_WORDS; the word list does not load in the runner, so it is not derived here.
const NEW_PUBLIC_KEY = publicKeyOf("dde915a29048258904f6cf4abf2aafd262a3b3abbc7b97c079c76e23db73b31c");
const FORMER_KEY = {
  id: "44444444-4444-4444-8444-444444444444",
  publicKey: publicKeyOf("71b695224c645ca02105db6fb8d1e382b2fc0c12763c0909366045f432e5e314"),
  state: "active",
};
// The hash settings of the settings mock, as createPasswordHash uses them.
const hashOf = (password: string) =>
  pbkdf2Sync(
    password,
    "4d9abe238e2f7b14a30a4565d62214a795a15abb798ed61118a69820d6a6146c",
    100000,
    32,
    "sha256",
  ).toString("hex");
const PASSWORD = "owner-password";
const ROOM_A = 9701;
const ROOM_B = 9702;

type TFile = { id: number; maker: string; bad?: boolean };

/** A file and its entry for the recovery key, made by the library; a bad entry wraps a random file key. */
const seed = async ({ id, maker, bad }: TFile): Promise<EncryptedFileSeed> => {
  const plain = new TextEncoder().encode(`file ${id}`);
  const { encryptedBlob, dek } = await encryptFile(plain, { fileName: `file-${id}.txt` });
  const wrap = await wrapDekForRecoveryKey({
    dek: bad ? generateDEK() : dek,
    makerUserId: maker,
    recoveryPublicKey: Uint8Array.from(atob(FORMER_KEY.publicKey), (c) => c.charCodeAt(0)),
    recoveryKeyId: FORMER_KEY.id,
    fileId: id,
  });
  return {
    id,
    title: `file-${id}.txt`,
    serverTitle: `${crypto.randomUUID()}.txt`,
    size: plain.byteLength,
    encrypted: true,
    fileKeys: [{ userId: FORMER_KEY.id, publicKeyId: FORMER_KEY.id, privateKeyEnc: wrap }],
    bytes: new Uint8Array(await encryptedBlob.arrayBuffer()),
  };
};

const ROOMS: Array<{ roomId: number; files: TFile[] }> = [
  {
    roomId: ROOM_A,
    files: [
      { id: 701, maker: ALICE_ID },
      { id: 702, maker: ALICE_ID, bad: true },
      { id: 703, maker: BOB_ID },
    ],
  },
  { roomId: ROOM_B, files: [{ id: 801, maker: BOB_ID }] },
];

type TPortal = { recovery: RecoveryKeyHandlerHandle; rooms: EncryptedFilesHandlerHandle[] };

const servePortal = async (mockRequest: WorkerFixture): Promise<TPortal> => {
  const recovery: { current: RecoveryKeyHandlerHandle | null } = { current: null };
  mockRequest.use(
    settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithSocket),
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
      existing: FORMER_KEY as never,
      userId: OWNER_ID,
      ownerId: OWNER_ID,
      ownerPasswordHash: hashOf(PASSWORD),
      handle: recovery,
    }),
  );
  const rooms: EncryptedFilesHandlerHandle[] = [];
  for (const room of ROOMS) {
    const files: { current: EncryptedFilesHandlerHandle | null } = { current: null };
    mockRequest.use(
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId: room.roomId,
        ownerId: ALICE_ID,
        currentUserId: OWNER_ID,
        title: `Room ${room.roomId}`,
        initialFiles: await Promise.all(room.files.map(seed)),
        handle: files,
      }),
    );
    files.current!.setRecoveryKey({ id: FORMER_KEY.id, state: "active" });
    rooms.push(files.current!);
  }
  return { recovery: recovery.current!, rooms };
};

/** The files of the rooms that hold an entry for the key. */
const filesOf = (portal: TPortal, keyId: string) =>
  portal.rooms.flatMap((room) =>
    room
      .getFiles()
      .filter((file) => file.fileKeys.some((key) => String(key.userId) === keyId))
      .map((file) => file.id),
  );

/** Changes the key to the one of `NEW_WORDS`, as another browser would, and opens the tab. */
const changeKey = async (page: Page, baseUrl: string, portal: TPortal) => {
  await page.goto(`${baseUrl}${URL}`);
  await expect(page.getByTestId("organization_key_fingerprint")).toBeVisible();
  await page.evaluate(
    ({ url, body }) =>
      fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then(() => undefined),
    { url: RECOVERY_URL, body: { id: FORMER_KEY.id, publicKey: NEW_PUBLIC_KEY, passwordHash: hashOf(PASSWORD) } },
  );
  await page.goto(`${baseUrl}${URL}`);
  await expect(page.getByTestId("organization_key_change")).toBeVisible();
  return portal.recovery.getRecoveryKey()!.id;
};

const left = (page: Page) => page.getByTestId("organization_key_change_left");
const wordsDialog = (page: Page) => page.getByRole("dialog", { name: "Carry files over" });
const enterWords = async (page: Page, words: string) => {
  await wordsDialog(page).locator("#recoveryPhraseInput").fill(words);
  await wordsDialog(page).getByRole("button", { name: "Continue" }).click();
};
const WRONG_FORMER_WORDS = "These are not the words of the former key.";
const WRONG_WORDS = "These words do not belong to the organization key of this workspace.";
const runDialog = (page: Page) => page.getByTestId("organization_key_carry_dialog");
const result = (page: Page) => runDialog(page).getByTestId("organization_key_carry_result");
/** A result with bad entries asks before its Close button closes it. */
const leaveBadEntries = async (page: Page) => {
  const question = page.getByRole("dialog").filter({ hasText: "You have unsaved changes." });
  await question.getByRole("button", { name: "Close" }).last().click();
};

test.describe("Organization key: files carried over from the former key", () => {
  test("A run is stopped, and the next one goes on from what is left", async ({
    page,
    mockRequest,
    baseUrl,
    wsMock,
  }) => {
    await wsMock.setupWebSocketMock();
    const portal = await servePortal(mockRequest);
    const currentId = await changeKey(page, baseUrl, portal);
    await expect(left(page)).toContainText("4");
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    mockRequest.use(
      http.post(`${RECOVERY_URL}/rooms/${ROOM_B}/headers`, async () => {
        await held;
        return undefined;
      }),
    );
    const roomRequests = () =>
      portal.recovery.getRequests().filter(({ url }) => /\/rooms\/\d+\//.test(url));

    await page.getByTestId("organization_key_carry_over").click();
    await expect(wordsDialog(page).getByTestId("organization_key_carry_lost")).toBeVisible();
    await expectScreenshot(page, ["desktop", "organization-key", "carry-former-words.png"], {
      mask: [page.getByTestId("recovery_key_created_on"), page.getByTestId("organization_key_change_text")],
    });
    await enterWords(page, NEW_WORDS);
    await expect(wordsDialog(page)).toContainText(WRONG_FORMER_WORDS);
    await enterWords(page, FORMER_WORDS);
    await expect(wordsDialog(page)).toContainText("Enter the 24 words of the new key.");
    await enterWords(page, FORMER_WORDS);
    await expect(wordsDialog(page)).toContainText(WRONG_WORDS);
    expect(roomRequests()).toEqual([]);

    await enterWords(page, NEW_WORDS);
    await expect(runDialog(page).getByTestId("organization_key_carry_progress")).toHaveText(
      "Rooms done: 1 of 2",
    );
    await expect(runDialog(page).getByTestId("organization_key_carry_key_in_memory")).toBeVisible();
    await runDialog(page).getByTestId("organization_key_carry_stop").click();
    await expect(runDialog(page).getByTestId("organization_key_carry_key_in_memory")).toHaveCount(0);
    release();
    await expect(result(page)).toContainText("Files carried over: 2");
    expect(filesOf(portal, currentId)).toEqual([701, 703]);
    await runDialog(page).getByTestId("organization_key_carry_close").click();
    await leaveBadEntries(page);
    // The server announces the entries it stored; the mock sends no event of its own.
    wsMock.emitSocketEvent("s:change-recovery-key-coverage");
    await expect(left(page)).toContainText("2", { timeout: 15000 });

    const before = roomRequests().length;
    await page.getByTestId("organization_key_carry_over").click();
    await enterWords(page, FORMER_WORDS);
    await expect(wordsDialog(page)).toContainText("Enter the 24 words of the new key.");
    await enterWords(page, NEW_WORDS);
    await expect(result(page)).toContainText("Files carried over: 1");
    await expect(result(page)).toContainText("Files whose stored key does not open them: 1");
    await expect(runDialog(page).getByTestId("organization_key_carry_author")).toHaveText(
      "Written by Alice Moore: 1",
    );
    await expectScreenshot(page, ["desktop", "organization-key", "carry-result.png"], {
      mask: [page.getByTestId("recovery_key_created_on"), page.getByTestId("organization_key_change_text")],
    });

    // Only what the first run left is read, and nothing is deleted.
    const second = roomRequests().slice(before);
    expect(
      second.filter(({ method }) => method === "POST").map(({ body }) => (body as { fileIds: number[] }).fileIds),
    ).toEqual([[702], [801]]);
    expect(roomRequests().filter(({ method }) => method === "DELETE")).toEqual([]);
    expect(filesOf(portal, currentId)).toEqual([701, 703, 801]);
    expect(filesOf(portal, FORMER_KEY.id)).toEqual([701, 702, 703, 801]);

    wsMock.emitSocketEvent("s:change-recovery-key-coverage");
    await expect(left(page)).toContainText("1", { timeout: 15000 });
    wsMock.closeConnection();
  });

  test("The owner returns files issued with the former key and deletes its entries", async ({
    page,
    mockRequest,
    baseUrl,
    wsMock,
  }) => {
    test.slow();
    await wsMock.setupWebSocketMock();
    const portal = await servePortal(mockRequest);
    const [room] = portal.rooms;
    const bob = await generateIdentityKeyPair();
    const bobKey = {
      id: "55555555-5555-4555-8555-555555555555",
      publicKey: arrayBufferToBase64(bob.publicKey.buffer as ArrayBuffer),
    };
    portal.recovery.setUserKeys(BOB_ID, [bobKey]);
    const [issued] = await wrapDekForRecipients({
      dek: generateDEK(),
      senderIdentity: await generateIdentityKeyPair(),
      senderUserId: FORMER_KEY.id,
      recipients: [{ userId: BOB_ID, publicKeyId: bobKey.id, publicKey: bobKey.publicKey }],
      fileId: 701,
    });
    room.setFileKeys(701, [...room.getFile(701).fileKeys, issued]);
    const currentId = await changeKey(page, baseUrl, portal);

    const list = page.getByTestId("organization_key_issued");
    const recovery = page.getByRole("dialog").filter({ hasText: "Restore access" });
    const formerNote = recovery.getByText("Some of them may be prepared with the former organization key only.");
    await expect(list.getByTestId("organization_key_issued_user")).toContainText(["Bob StoneFiles: 1"]);
    await expectElementScreenshot(list, ["desktop", "organization-key", "issued-list.png"]);
    await list.getByTestId("organization_key_issued_restore").click();
    await expect(recovery).toContainText("Files not prepared for recovery, which cannot be returned: 4");
    await expect(formerNote).toBeVisible();
    await recovery.getByTestId("restore_access_close").click();

    await page.getByTestId("organization_key_carry_over").click();
    await enterWords(page, FORMER_WORDS);
    await expect(wordsDialog(page)).toContainText("Enter the 24 words of the new key.");
    await enterWords(page, NEW_WORDS);
    await expect(result(page)).toContainText("Files carried over: 3");
    await runDialog(page).getByTestId("organization_key_carry_close").click();
    await leaveBadEntries(page);
    wsMock.emitSocketEvent("s:change-recovery-key-coverage");
    await expect(left(page)).toContainText("1", { timeout: 15000 });

    await list.getByTestId("organization_key_issued_restore").click();
    await recovery.getByTestId("restore_access_fingerprint_compared").click();
    await recovery.getByTestId("restore_access_continue").click();
    await recovery.locator("#recoveryPhraseInput").fill(NEW_WORDS);
    await recovery.getByRole("button", { name: "Continue" }).click();
    await expect(recovery.getByTestId("restore_access_end")).toContainText("Files with access returned: 3");
    await recovery.getByTestId("restore_access_close").click();
    await expect(list).toHaveCount(0);

    const deletion = page.getByTestId("organization_key_state_dialog");
    await page.getByTestId("organization_key_former_delete").click();
    await expect(deletion).toContainText("Files prepared with the former key only: 1.");
    await expect(deletion).toContainText("have not been checked since the change");
    await expectScreenshot(page, ["desktop", "organization-key", "former-delete.png"], {
      mask: [page.getByTestId("recovery_key_created_on"), page.getByTestId("organization_key_change_text")],
    });
    await deletion.getByTestId("organization_key_state_password").locator("input").fill("another password");
    await deletion.getByTestId("organization_key_state_confirm").click();
    await expect(deletion).toContainText("The password was not accepted");
    expect(filesOf(portal, FORMER_KEY.id)).toEqual([701, 702, 703, 801]);
    await deletion.getByTestId("organization_key_state_password").locator("input").fill(PASSWORD);
    await deletion.getByTestId("organization_key_state_confirm").click();

    await expect(page.getByTestId("organization_key_change")).toHaveCount(0);
    await expect(page.getByTestId("organization_key_disable")).toBeVisible();
    expect(filesOf(portal, FORMER_KEY.id)).toEqual([]);
    expect(filesOf(portal, currentId)).toEqual([701, 703, 801]);
    wsMock.closeConnection();
  });
});
