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
  expectScreenshot,
  type WorkerFixture,
} from "@docspace/shared/__mocks__/e2e";
import { filesSettingsResolver } from "@docspace/shared/__mocks__/handlers/files/filesSettings";
import { encryptFile, generateDEK } from "@docspace/shared/services/encryption/file-keys";
import { wrapDekForRecoveryKey } from "@docspace/shared/services/encryption/hpke";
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
    fileKeys: [{ userId: RECOVERY_KEY.id, publicKeyId: RECOVERY_KEY.id, privateKeyEnc: wrap }],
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
  {
    roomId: ROOM_B,
    files: [
      { id: 801, maker: BOB_ID },
      { id: 802, maker: BOB_ID, bad: true },
    ],
  },
];

type TPortal = { recovery: RecoveryKeyHandlerHandle; rooms: EncryptedFilesHandlerHandle[] };

const servePortal = async (mockRequest: WorkerFixture): Promise<TPortal> => {
  const recovery: { current: RecoveryKeyHandlerHandle | null } = { current: null };
  mockRequest.use(
    settingsHandler(TEST_PORT, TypeSettings.Authenticated),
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
    files.current!.setRecoveryKey({ id: RECOVERY_KEY.id, state: "active" });
    rooms.push(files.current!);
  }
  return { recovery: recovery.current!, rooms };
};

/** The files of the rooms that still hold an entry for the recovery key. */
const covered = (portal: TPortal) =>
  portal.rooms.flatMap((room) =>
    room
      .getFiles()
      .filter((file) => file.fileKeys.some((key) => String(key.userId) === RECOVERY_KEY.id))
      .map((file) => file.id),
  );

const checkDialog = (page: Page) => page.getByTestId("organization_key_wraps_check_dialog");

const startCheck = async (page: Page) => {
  await page.getByTestId("organization_key_wraps_check").click();
  // The closed dialog of the check of the secret keeps its own field in the page.
  const words = page.getByRole("dialog", { name: "Check prepared files" });
  await words.locator("#recoveryPhraseInput").fill(KEY_WORDS);
  await words.getByRole("button", { name: "Continue" }).click();
};

const runCheck = async (page: Page) => {
  await startCheck(page);
  await expect(checkDialog(page).getByTestId("organization_key_wraps_result")).toBeVisible({
    timeout: 20000,
  });
};

/** A result with bad entries asks before its Close button closes it. */
const leaveBadEntries = async (page: Page) => {
  const question = page.getByRole("dialog").filter({ hasText: "You have unsaved changes." });
  await question.getByRole("button", { name: "Close" }).last().click();
};
const deleteDialog = (page: Page) => page.getByTestId("organization_key_wraps_delete_dialog");

test.describe("Organization key: check of the files prepared for recovery", () => {
  test("An entry wrapped with a random key is found and the good ones are not", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const portal = await servePortal(mockRequest);
    await page.goto(`${baseUrl}${URL}`);
    await expect(page.getByTestId("organization_key_room")).toHaveCount(2, { timeout: 15000 });
    await expect(page.getByTestId("organization_key_wraps_verified")).toHaveCount(0);
    await expect(page.getByTestId("organization_key_coverage_files")).toHaveText("5 / 5");
    const unchecked = page.getByTestId("organization_key_coverage_unchecked");
    await expect(unchecked).toHaveText("5 not checked");

    await runCheck(page);
    const result = checkDialog(page).getByTestId("organization_key_wraps_result");
    await expect(result).toContainText("Files whose stored key passed the check: 3");
    await expect(result).toContainText("Files whose stored key does not open them: 2");
    await expect(result).toContainText("Files that could not be checked: 0");
    await expect(checkDialog(page).getByTestId("organization_key_wraps_author")).toHaveText([
      "Written by Alice Moore: 1",
      "Written by Bob Stone: 1",
    ]);
    await expect(checkDialog(page).getByTestId("organization_key_wraps_key_in_memory")).toHaveCount(0);
    await expectScreenshot(page, ["desktop", "organization-key", "check-result.png"], {
      mask: [page.getByTestId("organization_key_wraps_verified")],
    });

    expect(covered(portal)).toEqual([701, 702, 703, 801, 802]);
    await expect(checkDialog(page).getByTestId("organization_key_wraps_damaged")).toBeVisible();
    await checkDialog(page).getByTestId("organization_key_wraps_close").click();
    await leaveBadEntries(page);
    await expect(page.getByTestId("organization_key_wraps_verified")).toHaveCount(0);
    await expect(unchecked).toHaveText("5 not checked");
    expect(portal.recovery.getAudit().map((event) => event.action)).not.toContain("RecoveryKeyVerified");
  });

  test("Nothing is deleted without the confirmation and the password", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const portal = await servePortal(mockRequest);
    await page.goto(`${baseUrl}${URL}`);
    await runCheck(page);

    await checkDialog(page).getByTestId("organization_key_wraps_delete").click();
    await expect(deleteDialog(page)).toContainText("Stored keys to delete: 2.");
    await expect(deleteDialog(page).getByTestId("organization_key_wraps_delete_confirm")).toBeDisabled();
    await expectScreenshot(page, ["desktop", "organization-key", "check-delete.png"], {
      mask: [page.getByTestId("organization_key_wraps_verified")],
    });
    await deleteDialog(page).getByTestId("organization_key_wraps_delete_cancel").click();
    await expect(deleteDialog(page)).toHaveCount(0);
    expect(covered(portal)).toEqual([701, 702, 703, 801, 802]);

    await checkDialog(page).getByTestId("organization_key_wraps_delete").click();
    await deleteDialog(page).getByTestId("organization_key_wraps_delete_password").locator("input").fill("wrong-password");
    await deleteDialog(page).getByTestId("organization_key_wraps_delete_confirm").click();
    await expect(deleteDialog(page)).toContainText("The password was not accepted");
    expect(covered(portal)).toEqual([701, 702, 703, 801, 802]);

    await deleteDialog(page).getByTestId("organization_key_wraps_delete_password").locator("input").fill(PASSWORD);
    await deleteDialog(page).getByTestId("organization_key_wraps_delete_confirm").click();
    await expect(checkDialog(page).getByTestId("organization_key_wraps_deleted")).toHaveText(
      "Stored keys deleted: 2",
    );
    expect(covered(portal)).toEqual([701, 703, 801]);

    await checkDialog(page).getByTestId("organization_key_wraps_close").click();
    const rooms = page.getByTestId("organization_key_room_files");
    await expect(rooms).toHaveText([
      "Files prepared for recovery: 2 of 3",
      "Files prepared for recovery: 1 of 2",
    ]);
    await expect(page.getByTestId("organization_key_coverage_files")).toHaveText("3 / 5");

    // Nothing damaged is left, so the next full check records its time.
    await expect(page.getByTestId("organization_key_wraps_verified")).toHaveCount(0);
    await runCheck(page);
    await expect(checkDialog(page).getByTestId("organization_key_wraps_result")).toContainText(
      "Files whose stored key does not open them: 0",
    );
    await checkDialog(page).getByTestId("organization_key_wraps_close").click();
    await expect(page.getByTestId("organization_key_wraps_verified")).toBeVisible();
    await expect(page.getByTestId("organization_key_coverage_unchecked")).toHaveText("0 not checked");
    expect(portal.recovery.getAudit().map((event) => event.action)).toContain("RecoveryKeyVerified");
  });

  test("A check interrupted by a reload goes on from where it stopped", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const portal = await servePortal(mockRequest);
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let holding = true;
    let reached = false;
    mockRequest.use(
      http.post(`${RECOVERY_URL}/rooms/${ROOM_B}/headers`, async () => {
        reached = true;
        if (holding) await held;
        return undefined;
      }),
    );
    await page.goto(`${baseUrl}${URL}`);

    await startCheck(page);
    await expect
      .poll(() => reached, { timeout: 20000 })
      .toBe(true);
    await page.reload();
    holding = false;
    release();

    await expect(page.getByTestId("organization_key_wraps_interrupted")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("organization_key_wraps_verified")).toHaveCount(0);
    expect(portal.recovery.getAudit().map((event) => event.action)).not.toContain("RecoveryKeyVerified");
    await expectScreenshot(page, ["desktop", "organization-key", "check-interrupted.png"]);

    const before = portal.recovery.getRequests().length;
    await runCheck(page);
    const after = portal.recovery.getRequests().slice(before).map((r) => r.url);
    expect(after.filter((url) => url.includes(`/rooms/${ROOM_A}/headers`))).toEqual([]);
    expect(after.filter((url) => url.includes(`/rooms/${ROOM_A}/wraps`))).toEqual([
      `${RECOVERY_URL}/rooms/${ROOM_A}/wraps?afterFileId=703`,
    ]);
    await expect(checkDialog(page).getByTestId("organization_key_wraps_result")).toContainText(
      "Files whose stored key does not open them: 2",
    );
    await checkDialog(page).getByTestId("organization_key_wraps_close").click();
    await leaveBadEntries(page);
    await expect(page.getByTestId("organization_key_wraps_verified")).toHaveCount(0);
    await expect(page.getByTestId("organization_key_wraps_interrupted")).toHaveCount(0);
  });
});
