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
  myHandler,
  privacyroomAccessHandlers,
  privacyroomKeysHandlers,
  rootHandler,
  selfActivationStatusHandler,
  settingsHandler,
  TypeSettings,
  type EncryptedFilesHandlerHandle,
  type PrivacyroomAccessHandlerHandle,
} from "@docspace/shared/__mocks__/handlers";
import type { Page } from "@playwright/test";
import { http } from "msw";
import { BASE_URL, type WorkerFixture } from "@docspace/shared/__mocks__/e2e";
import { myDocumentsResolver } from "@docspace/shared/__mocks__/handlers/files/documents";
import { generateIdentityKeyPair } from "@docspace/shared/services/encryption/identity";
import { encryptFile } from "@docspace/shared/services/encryption/file-keys";
import { wrapDekForRecipients } from "@docspace/shared/services/encryption/room-file-access";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";
import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";
import { seedEncryptionKey } from "./fixtures/encryption-helpers";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const ROOM_ID = 9400;
const FILE_ID = 8800;
const TEST_USER_ID = "66faa6e4-f133-11ea-b126-00ffeec8b4ef";

const seedUserKey = {
  id: "1",
  userId: TEST_USER_ID,
  publicKey: "BASE64_PUBLIC_KEY_FIXTURE_FOR_TEST",
  privateKeyEnc: "BASE64_PRIVATE_KEY_ENC_FIXTURE_FOR_TEST",
  date: "2026-01-01T00:00:00.000Z",
};

const seedEncryptedFile = {
  id: FILE_ID,
  title: "report.docx",
  serverTitle: "uuid-abc.docx",
  size: 100,
  encrypted: true,
  fileKeys: [
    {
      userId: TEST_USER_ID,
      publicKeyId: "key-1",
      privateKeyEnc: "WRAPPED_DEK_FIXTURE",
    },
  ],
};

function installRoomWithEncryptedFile(
  mockRequest: WorkerFixture,
  filesHandle: { current: EncryptedFilesHandlerHandle | null },
) {
  mockRequest.use(
    ...encryptedFilesHandlers(TEST_PORT, {
      roomId: ROOM_ID,
      ownerId: TEST_USER_ID,
      initialFiles: [seedEncryptedFile],
      handle: filesHandle,
    }),
  );
}

test.describe("Encrypted file UI in private room", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
      filesSettingsHandler(TEST_PORT),
    );
  });

  test("shows the encrypted-file badge when user has keys configured", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const filesHandle: { current: EncryptedFilesHandlerHandle | null } = {
      current: null,
    };
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [seedUserKey],
        userId: TEST_USER_ID,
      }),
    );
    installRoomWithEncryptedFile(mockRequest, filesHandle);

    await page.goto(`${baseUrl}/encrypted/${ROOM_ID}/filter?folder=${ROOM_ID}`);
    await page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        /\/files\/9400(\?|$)/.test(res.url()) &&
        res.ok(),
      { timeout: 15000 },
    );

    const row = page.getByTestId("table-row-0");
    await expect(row).toBeVisible({ timeout: 10000 });
    const badge = row.locator("[class*='encryptedFileIcon']").first();
    await expect(badge).toBeVisible({ timeout: 5000 });
    await expect(badge).not.toHaveClass(/noAccessIcon/);
  });

  test("Create menu opened", async ({ page, mockRequest, baseUrl }) => {
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [seedUserKey],
        userId: TEST_USER_ID,
      }),
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId: ROOM_ID,
        ownerId: TEST_USER_ID,
        initialFiles: [seedEncryptedFile],
        roomSecurity: { Read: true, Create: true },
      }),
    );

    await page.goto(`${baseUrl}/encrypted/${ROOM_ID}/filter?folder=${ROOM_ID}`);
    await expect(page.getByTestId("table-row-0")).toBeVisible({
      timeout: 15000,
    });

    // The seeded key is a fixture, so name recovery asks for the passphrase
    // once the list is in; the menu does not depend on it.
    const passphrasePrompt = page
      .getByRole("dialog")
      .filter({ hasText: "Enter passphrase" });
    await passphrasePrompt.waitFor({ timeout: 5000 }).catch(() => {});
    if (await passphrasePrompt.isVisible()) {
      // Link before any attempt
      await expect(
        passphrasePrompt.getByTestId("forgot_passphrase_link"),
      ).toBeVisible();
      await passphrasePrompt
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      await expect(passphrasePrompt).toBeHidden();
    }

    await page.getByTestId("main-button").first().click();

    for (const id of [
      "personal_new-document",
      "personal_new-spreadsheet",
      "personal_new-presentation",
      "personal_new-pdf-form",
      "personal_new-folder",
    ]) {
      await expect(page.locator(`#${id}`)).toBeVisible({ timeout: 5000 });
    }
    await expect(page.getByText("Upload files", { exact: true })).toBeVisible();
  });

  test("shows the no-access badge when user has NO keys", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const filesHandle: { current: EncryptedFilesHandlerHandle | null } = {
      current: null,
    };
    installRoomWithEncryptedFile(mockRequest, filesHandle);

    await page.goto(`${baseUrl}/encrypted/${ROOM_ID}/filter?folder=${ROOM_ID}`);
    await page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        /\/files\/9400(\?|$)/.test(res.url()) &&
        res.ok(),
      { timeout: 15000 },
    );

    const row = page.getByTestId("table-row-0");
    await expect(row).toBeVisible({ timeout: 10000 });
    const badge = row.locator("[class*='encryptedFileIcon']").first();
    await expect(badge).toBeVisible({ timeout: 5000 });
    await expect(badge).toHaveClass(/noAccessIcon/);
  });

  test("Download submenu of an encrypted file", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const filesHandle: { current: EncryptedFilesHandlerHandle | null } = {
      current: null,
    };
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [seedUserKey],
        userId: TEST_USER_ID,
      }),
    );
    installRoomWithEncryptedFile(mockRequest, filesHandle);

    await page.goto(`${baseUrl}/encrypted/${ROOM_ID}/filter?folder=${ROOM_ID}`);
    await page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        /\/files\/9400(\?|$)/.test(res.url()) &&
        res.ok(),
      { timeout: 15000 },
    );

    const row = page.getByTestId("table-row-0");
    await expect(row).toBeVisible({ timeout: 10000 });

    // Opening a private room prompts to unlock the device key; that modal
    // overlays the page and would intercept clicks on the file row. Dismiss
    // it — the encrypted-file context menu is available while still locked.
    const passphrasePrompt = page
      .getByRole("dialog")
      .filter({ hasText: "Enter passphrase" });
    if (await passphrasePrompt.isVisible().catch(() => false)) {
      await passphrasePrompt
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      await expect(passphrasePrompt).toBeHidden();
    }

    await row.getByTestId("context-menu-button").first().click();

    const downloadGroup = page.locator("#option_download");
    await expect(downloadGroup).toBeVisible({ timeout: 5000 });
    await downloadGroup.hover();

    const downloadEncrypted = page.locator("#option_download-encrypted");
    await expect(downloadEncrypted).toBeVisible({ timeout: 5000 });
  });

  test("context menu of an encrypted file does NOT show Copy external link", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const filesHandle: { current: EncryptedFilesHandlerHandle | null } = {
      current: null,
    };
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [seedUserKey],
        userId: TEST_USER_ID,
      }),
    );
    installRoomWithEncryptedFile(mockRequest, filesHandle);

    await page.goto(`${baseUrl}/encrypted/${ROOM_ID}/filter?folder=${ROOM_ID}`);
    await page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        /\/files\/9400(\?|$)/.test(res.url()) &&
        res.ok(),
      { timeout: 15000 },
    );

    const row = page.getByTestId("table-row-0");
    await expect(row).toBeVisible({ timeout: 10000 });

    // Opening a private room prompts to unlock the device key; that modal
    // overlays the page and would intercept clicks on the file row. Dismiss
    // it — the encrypted-file context menu is available while still locked.
    const passphrasePrompt = page
      .getByRole("dialog")
      .filter({ hasText: "Enter passphrase" });
    if (await passphrasePrompt.isVisible().catch(() => false)) {
      await passphrasePrompt
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      await expect(passphrasePrompt).toBeHidden();
    }

    await row.getByTestId("context-menu-button").first().click();

    await expect(page.locator("#option_download")).toBeVisible({
      timeout: 5000,
    });

    expect(await page.locator("#option_copy-external-link").count()).toBe(0);
    expect(await page.locator("#option_copy-shared-link").count()).toBe(0);
  });

  test("Version badge of an encrypted file", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [seedUserKey],
        userId: TEST_USER_ID,
      }),
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId: ROOM_ID,
        ownerId: TEST_USER_ID,
        initialFiles: [{ ...seedEncryptedFile, versionGroup: 3 }],
      }),
    );

    const historyRequests: string[] = [];
    page.on("request", (req) => {
      if (/\/files\/file\/8800\/history/.test(req.url())) {
        historyRequests.push(req.url());
      }
    });

    await page.goto(`${baseUrl}/encrypted/${ROOM_ID}/filter?folder=${ROOM_ID}`);
    const row = page.getByTestId("table-row-0");
    await expect(row).toBeVisible({ timeout: 15000 });

    const passphrasePrompt = page
      .getByRole("dialog")
      .filter({ hasText: "Enter passphrase" });
    await passphrasePrompt.waitFor({ timeout: 5000 }).catch(() => {});
    if (await passphrasePrompt.isVisible()) {
      await passphrasePrompt
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      await expect(passphrasePrompt).toBeHidden();
    }

    const versionBadge = row.getByText("V.3", { exact: true });
    await expect(versionBadge).toBeVisible({ timeout: 5000 });
    await expect(row.getByTitle("Show version history")).toHaveCount(0);
    await versionBadge.click();
    await page.waitForTimeout(1000);

    await expect(page.getByTestId("version_history_panel")).toHaveCount(0);
    expect(historyRequests).toEqual([]);
  });

  test("Version comment of an encrypted file in the info panel", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [seedUserKey],
        userId: TEST_USER_ID,
      }),
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId: ROOM_ID,
        ownerId: TEST_USER_ID,
        initialFiles: [seedEncryptedFile],
      }),
    );

    const historyRequests: string[] = [];
    page.on("request", (req) => {
      if (/\/files\/file\/8800\/(history|comment)/.test(req.url())) {
        historyRequests.push(req.url());
      }
    });

    const listed = page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        /\/files\/9400(\?|$)/.test(res.url()) &&
        res.ok(),
      { timeout: 15000 },
    );
    await page.goto(`${baseUrl}/encrypted/${ROOM_ID}/filter?folder=${ROOM_ID}`);
    const { security } = (await (await listed).json()).response.files[0];
    expect(security).toMatchObject({ EditHistory: false });

    const row = page.getByTestId("table-row-0");
    await expect(row).toBeVisible({ timeout: 10000 });

    const passphrasePrompt = page
      .getByRole("dialog")
      .filter({ hasText: "Enter passphrase" });
    await passphrasePrompt.waitFor({ timeout: 5000 }).catch(() => {});
    if (await passphrasePrompt.isVisible()) {
      await passphrasePrompt
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      await expect(passphrasePrompt).toBeHidden();
    }

    await row.getByTestId("context-menu-button").first().click();
    await page.locator("#option_show-info").click();

    const panel = page.getByTestId("info_panel_files_view_container");
    await expect(panel).toBeVisible({ timeout: 10000 });
    const detailsTab = page.getByText("Details", { exact: true }).first();
    if (await detailsTab.isVisible().catch(() => false)) {
      await detailsTab.click();
    }

    await expect(panel.getByText("Comments", { exact: true })).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page.getByTestId("info_panel_details_comment_edit_toggle"),
    ).toHaveCount(0);
    expect(historyRequests).toEqual([]);
  });

  test("Menu of an encrypted spreadsheet", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [seedUserKey],
        userId: TEST_USER_ID,
      }),
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId: ROOM_ID,
        ownerId: TEST_USER_ID,
        initialFiles: [
          {
            ...seedEncryptedFile,
            title: "budget.xlsx",
            serverTitle: "uuid-abc.xlsx",
            versionGroup: 2,
          },
        ],
      }),
    );

    const listed = page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        /\/files\/9400(\?|$)/.test(res.url()) &&
        res.ok(),
      { timeout: 15000 },
    );
    await page.goto(`${baseUrl}/encrypted/${ROOM_ID}/filter?folder=${ROOM_ID}`);
    const { security } = (await (await listed).json()).response.files[0];
    expect(security).toMatchObject({
      CustomFilter: false,
      SubmitToFormGallery: false,
      EditHistory: false,
      ReadHistory: false,
      Lock: false,
    });

    const row = page.getByTestId("table-row-0");
    await expect(row).toBeVisible({ timeout: 10000 });

    const passphrasePrompt = page
      .getByRole("dialog")
      .filter({ hasText: "Enter passphrase" });
    await passphrasePrompt.waitFor({ timeout: 5000 }).catch(() => {});
    if (await passphrasePrompt.isVisible()) {
      await passphrasePrompt
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      await expect(passphrasePrompt).toBeHidden();
    }

    await row.getByTestId("context-menu-button").first().click();
    await expect(page.locator("#option_download")).toBeVisible({
      timeout: 5000,
    });

    for (const id of [
      "option_custom-filter",
      "option_submit-to-gallery",
      "option_version",
      "option_show-version-history",
      "option_finalize-version",
      "option_block-unblock-version",
    ]) {
      await expect(page.locator(`#${id}`)).toHaveCount(0);
    }
  });
});

test.describe("Media viewer of an encrypted file", () => {
  const VIEWER_ROOM_ID = 9460;
  const VIEWER_FILE_ID = 8860;
  const ALICE_ID = "11111111-1111-1111-1111-111111111111";
  const IMAGE_TITLE = "photo.png";
  // A valid 1x1 PNG, so the decrypted preview renders and the toolbar shows.
  const PNG_BYTES = new Uint8Array(
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64",
    ),
  );
  // A 1x1 grayscale TIFF, which the browser cannot show without decoding it.
  const TIFF_BYTES = new Uint8Array(
    Buffer.from(
      "SUkqAAgAAAAJAAABAwABAAAAAQAAAAEBAwABAAAAAQAAAAIBAwABAAAACAAAAAMBAwABAAAAAQAAAAYBAwABAAAAAQAAABEBBAABAAAAegAAABUBAwABAAAAAQAAABYBAwABAAAAAQAAABcBBAABAAAAAQAAAAAAAACA",
      "base64",
    ),
  );

  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
      filesSettingsHandler(TEST_PORT),
    );
  });

  /** Unlocks the identity if a passphrase prompt is on screen. */
  const unlockIfPrompted = async (page: Page, passphrase: string) => {
    const prompt = page
      .getByRole("dialog")
      .filter({ hasText: "Enter passphrase" });
    await prompt.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
    if (!(await prompt.isVisible())) return;
    await prompt
      .locator('input[name="passphrase"], #passphrase input')
      .first()
      .fill(passphrase);
    await prompt.getByRole("button", { name: "Unlock", exact: true }).click();
    await expect(prompt).toBeHidden({ timeout: 10000 });
  };

  /**
   * Opens a private room holding one encrypted PNG wrapped for the test user,
   * unlocks the identity and opens the image in the media viewer.
   */
  const openEncryptedImage = async ({
    page,
    mockRequest,
    baseUrl,
    bytes = PNG_BYTES,
    title = IMAGE_TITLE,
  }: {
    page: Page;
    mockRequest: WorkerFixture;
    baseUrl: string;
    bytes?: Uint8Array;
    title?: string;
  }) => {
    const { keysHandle, passphrase } = await seedEncryptionKey(
      page,
      mockRequest,
      baseUrl,
    );
    const userPublicKey = keysHandle.getKeys()[0].publicKey;
    const alice = await generateIdentityKeyPair();
    const alicePublicKey = arrayBufferToBase64(
      alice.publicKey.buffer as ArrayBuffer,
    );

    const { encryptedBlob, dek } = await encryptFile(bytes, {
      fileName: title,
    });
    const fileKeys = await wrapDekForRecipients({
      dek,
      senderIdentity: alice,
      senderUserId: ALICE_ID,
      recipients: [
        { userId: ALICE_ID, publicKey: alicePublicKey },
        { userId: TEST_USER_ID, publicKey: userPublicKey },
      ],
      fileId: VIEWER_FILE_ID,
    });

    const accessHandle: { current: PrivacyroomAccessHandlerHandle | null } = {
      current: null,
    };
    mockRequest.use(
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId: VIEWER_ROOM_ID,
        ownerId: TEST_USER_ID,
        initialFiles: [
          {
            id: VIEWER_FILE_ID,
            title,
            serverTitle: `obfuscated${title.slice(title.lastIndexOf("."))}`,
            size: bytes.byteLength,
            encrypted: true,
            fileKeys,
            bytes: new Uint8Array(await encryptedBlob.arrayBuffer()),
          },
        ],
      }),
      ...privacyroomAccessHandlers(TEST_PORT, { handle: accessHandle }),
    );
    accessHandle.current!.setRoomKeys(VIEWER_ROOM_ID, [
      { id: "alice-1", userId: ALICE_ID, publicKey: alicePublicKey, privateKeyEnc: "" },
      { id: "user-1", userId: TEST_USER_ID, publicKey: userPublicKey, privateKeyEnc: "" },
    ]);

    await page.goto(
      `${baseUrl}/encrypted/${VIEWER_ROOM_ID}/filter?folder=${VIEWER_ROOM_ID}`,
    );
    const table = page.getByTestId("table-body");
    await expect(table).toBeVisible({ timeout: 15000 });
    await unlockIfPrompted(page, passphrase);

    await table
      .getByTestId("files-cell-name-0")
      .locator(".item-file-name")
      .click();
    await expect(page).toHaveURL(/\/media\/view\//);
    await unlockIfPrompted(page, passphrase);
    // The decrypted preview is a blob URL; the ciphertext URL is never shown.
    await expect(page.getByTestId("image-content")).toHaveAttribute(
      "src",
      /^blob:/,
      { timeout: 15000 },
    );
    await page.mouse.move(200, 200);
    await expect(page.getByTestId("viewer-toolbar")).toBeVisible({
      timeout: 5000,
    });
  };

  const expectPlaintextDownload = async (
    download: import("@playwright/test").Download,
  ) => {
    expect(download.suggestedFilename()).toBe(IMAGE_TITLE);
    const fs = await import("node:fs/promises");
    const saved = await fs.readFile((await download.path()) as string);
    expect(new Uint8Array(saved)).toEqual(PNG_BYTES);
  };

  test("Download from the media viewer", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    await openEncryptedImage({ page, mockRequest, baseUrl });

    const fromButton = page.waitForEvent("download", { timeout: 20000 });
    await page.getByTestId("toolbar-item-download").click();
    await expectPlaintextDownload(await fromButton);

    const fromHotkey = page.waitForEvent("download", { timeout: 20000 });
    await page.keyboard.press("Control+s");
    await expectPlaintextDownload(await fromHotkey);
  });

  test("Open encrypted TIFF or HEIC image", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    await openEncryptedImage({
      page,
      mockRequest,
      baseUrl,
      bytes: TIFF_BYTES,
      title: "scan.tiff",
    });

    await expect
      .poll(() =>
        page
          .getByTestId("image-content")
          .evaluate((img) => (img as HTMLImageElement).naturalWidth),
      )
      .toBe(1);
  });

  test("Media viewer menu of an encrypted file", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    await openEncryptedImage({ page, mockRequest, baseUrl });

    await page.getByTestId("toolbar-item-context-menu").click();
    // An image's menu leaves Download to the toolbar; Delete shows it is open.
    await expect(
      page.getByRole("option", { name: "Delete", exact: true }),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("option", { name: "Rename", exact: true }),
    ).toHaveCount(0);
  });
});

test.describe("Encrypted file moved out of a private room", () => {
  const MOVE_ROOM_ID = 9450;
  const MOVE_FILE_ID = 8850;
  const ALICE_ID = "11111111-1111-1111-1111-111111111111";
  const PLAIN_TEXT = "Moved out of the private room in plaintext.";

  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
      filesSettingsHandler(TEST_PORT),
    );
  });

  /** Cuts the room's encrypted file and pastes it into My documents. */
  const cutAndPasteIntoMyDocuments = async ({
    page,
    mockRequest,
    baseUrl,
  }: {
    page: Page;
    mockRequest: WorkerFixture;
    baseUrl: string;
  }) => {
    const { keysHandle, passphrase } = await seedEncryptionKey(
      page,
      mockRequest,
      baseUrl,
    );
    const bobPublicKey = keysHandle.getKeys()[0].publicKey;
    const alice = await generateIdentityKeyPair();
    const alicePublicKey = arrayBufferToBase64(
      alice.publicKey.buffer as ArrayBuffer,
    );

    const plainBytes = new TextEncoder().encode(PLAIN_TEXT);
    const { encryptedBlob, dek } = await encryptFile(plainBytes, {
      fileName: "moved.txt",
    });
    const fileKeys = await wrapDekForRecipients({
      dek,
      senderIdentity: alice,
      senderUserId: ALICE_ID,
      recipients: [
        { userId: ALICE_ID, publicKey: alicePublicKey },
        { userId: TEST_USER_ID, publicKey: bobPublicKey },
      ],
      fileId: MOVE_FILE_ID,
    });

    const filesHandle: { current: EncryptedFilesHandlerHandle | null } = {
      current: null,
    };
    const accessHandle: { current: PrivacyroomAccessHandlerHandle | null } = {
      current: null,
    };
    mockRequest.use(
      myHandler(TEST_PORT),
      ...[12764, 100].map((id) =>
        http.get(`${BASE_URL}:${TEST_PORT}/api/2.0/files/${id}`, () =>
          myDocumentsResolver(),
        ),
      ),
      // The decrypted copy is uploaded into My documents (folder 100).
      http.get(`${BASE_URL}:${TEST_PORT}/api/2.0/files/folder/100`, async () => {
        const { response } = await myDocumentsResolver().json();
        return Response.json({ response: response.current, status: 0, statusCode: 200 });
      }),
      http.post(`${BASE_URL}:${TEST_PORT}/api/2.0/files/100/upload/check`, () =>
        Response.json({ response: [], status: 0, statusCode: 200 }),
      ),
    );
    mockRequest.use(
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId: MOVE_ROOM_ID,
        ownerId: ALICE_ID,
        initialFiles: [
          {
            id: MOVE_FILE_ID,
            title: "moved.txt",
            serverTitle: "obfuscated.txt",
            size: plainBytes.byteLength,
            encrypted: true,
            fileKeys,
            bytes: new Uint8Array(await encryptedBlob.arrayBuffer()),
          },
        ],
        handle: filesHandle,
      }),
      ...privacyroomAccessHandlers(TEST_PORT, { handle: accessHandle }),
    );
    accessHandle.current!.setRoomKeys(MOVE_ROOM_ID, [
      { id: "alice-1", userId: ALICE_ID, publicKey: alicePublicKey, privateKeyEnc: "" },
      { id: "bob-1", userId: TEST_USER_ID, publicKey: bobPublicKey, privateKeyEnc: "" },
    ]);

    await page.goto(
      `${baseUrl}/encrypted/${MOVE_ROOM_ID}/filter?folder=${MOVE_ROOM_ID}`,
    );
    const row = page.getByTestId("table-row-0");
    await expect(row).toBeVisible({ timeout: 15000 });

    const passphrasePrompt = page
      .getByRole("dialog")
      .filter({ hasText: "Enter passphrase" });
    if (await passphrasePrompt.isVisible().catch(() => false)) {
      await passphrasePrompt
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      await expect(passphrasePrompt).toBeHidden();
    }

    await page.keyboard.press("Control+a");
    await page.keyboard.press("Control+x");
    await expect(
      page.getByTestId("toast-content").filter({ hasText: /: 1$/ }),
    ).toBeVisible({ timeout: 5000 });

    // In-app navigation keeps the store, and with it the clipboard.
    await page.evaluate(() =>
      (window as unknown as { DocSpace: { navigate: (url: string) => void } }).DocSpace.navigate(
        "/rooms/personal/filter?folder=12764",
      ),
    );
    // The room's own row 0 is still on screen until the destination has loaded.
    await expect(
      page.getByRole("heading", { name: "My documents", level: 1 }),
    ).toBeVisible({ timeout: 15000 });

    await page.keyboard.press("Control+v");

    return { filesHandle, passphrase, passphrasePrompt };
  };

  const encryptedTransferWarning = (page: Page) =>
    page.getByRole("dialog").filter({ hasText: "Encrypted files" });

  test("Cut and paste out of a private room: the decrypted copy is uploaded and the source deleted", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const { filesHandle, passphrase, passphrasePrompt } =
      await cutAndPasteIntoMyDocuments({ page, mockRequest, baseUrl });

    const deleteRequest = page.waitForRequest(
      (req) =>
        req.method() === "PUT" && /\/files\/fileops\/delete/.test(req.url()),
      { timeout: 30000 },
    );
    await encryptedTransferWarning(page)
      .getByRole("button", { name: "Move", exact: true })
      .click();

    try {
      await passphrasePrompt.waitFor({ state: "visible", timeout: 5000 });
      await passphrasePrompt
        .locator('input[name="passphrase"], #passphrase input')
        .first()
        .fill(passphrase);
      await passphrasePrompt.getByRole("button", { name: "Unlock", exact: true }).click();
    } catch {}

    const deleteBody = (await deleteRequest).postDataJSON() as {
      fileIds: number[];
      immediately: boolean;
    };
    expect(deleteBody).toMatchObject({ fileIds: [MOVE_FILE_ID], immediately: true });

    // waitForRequest resolves when the request is sent, before the mock handles it.
    await expect
      .poll(() => filesHandle.current!.getFiles().map((f) => f.id))
      .not.toContain(MOVE_FILE_ID);
    const remaining = filesHandle.current!.getFiles();
    const copy = remaining.find((f) => f.title === "moved.txt");
    expect(copy?.encrypted).toBe(false);
    expect(new TextDecoder().decode(copy?.bytes)).toBe(PLAIN_TEXT);
  });

  test("Warning declined", async ({ page, mockRequest, baseUrl }) => {
    const deleteRequests: string[] = [];
    page.on("request", (req) => {
      if (/\/files\/fileops\/delete/.test(req.url())) deleteRequests.push(req.url());
    });
    const { filesHandle, passphrasePrompt } = await cutAndPasteIntoMyDocuments({
      page,
      mockRequest,
      baseUrl,
    });

    const warning = encryptedTransferWarning(page);
    await warning.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(warning).toBeHidden();

    expect(filesHandle.current!.getFiles().map((f) => f.id)).toEqual([
      MOVE_FILE_ID,
    ]);
    expect(deleteRequests).toEqual([]);
    await expect(passphrasePrompt).toBeHidden();

    await page.keyboard.press("Control+v");
    await expect(warning).toBeVisible();
  });
});
