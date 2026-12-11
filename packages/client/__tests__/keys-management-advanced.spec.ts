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
  generateIdentityKeyPair,
  serializeIdentity,
  unlockWithPassphrase,
} from "@docspace/shared/services/encryption/identity";
import {
  capabilitiesHandler,
  encryptedFilesHandlers,
  filesSettingsHandler,
  privacyroomAccessHandlers,
  privacyroomKeysHandlers,
  privateRoomListHandler,
  roomListHandler,
  rootHandler,
  selfActivationStatusHandler,
  settingsHandler,
  TypeSettings,
  type EncryptedFilesHandlerHandle,
  type PrivacyroomAccessHandlerHandle,
  type PrivacyroomHandlerHandle,
} from "@docspace/shared/__mocks__/handlers";
import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";
import {
  bootstrapEncryption,
  passKeySetupExplanation,
} from "./fixtures/encryption-helpers";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const TEST_USER_ID = "66faa6e4-f133-11ea-b126-00ffeec8b4ef";
const ROOM_ID = 9451;
// Both passphrases must satisfy the rules of a new passphrase
// (PASSPHRASE_SETTINGS): at least 12 characters and no common pattern.
const KNOWN_PASSPHRASE = "Test-Horse-Battery-Staple-99!";
const KNOWN_MNEMONIC =
  "abandon abandon abandon abandon abandon abandon " +
  "abandon abandon abandon abandon abandon abandon " +
  "abandon abandon abandon abandon abandon abandon " +
  "abandon abandon abandon abandon abandon art";
const NEW_PASSPHRASE = "Fresh-Forest-River-Mountain-77!";

async function realEnvelope() {
  const kp = await generateIdentityKeyPair();
  const serialized = await serializeIdentity(kp, KNOWN_PASSPHRASE, {
    recoveryMnemonic: KNOWN_MNEMONIC,
  });
  return {
    id: "1",
    userId: TEST_USER_ID,
    publicKey: serialized.publicKey,
    privateKeyEnc: serialized.privateKeyEnc,
    date: "2026-01-01T00:00:00.000Z",
  };
}

test.describe("Keys management — advanced flows", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
    );
  });

  test("recovery phrase end-to-end restores access and uploads new envelope", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const handleRef: { current: PrivacyroomHandlerHandle | null } = {
      current: null,
    };
    const envelope = await realEnvelope();
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [envelope],
        handle: handleRef,
        userId: TEST_USER_ID,
      }),
    );

    await page.goto(`${baseUrl}/profile/keys-management`);

    // "Use recovery phrase" is rendered as a Link, not a Button.
    const recoveryLink = page.getByTestId("use_recovery_phrase_link");
    await expect(recoveryLink).toBeVisible({ timeout: 10000 });
    await recoveryLink.click();

    const phraseInput = page.locator("#recoveryPhraseInput");
    await expect(phraseInput).toBeVisible({ timeout: 5000 });
    await phraseInput.fill(KNOWN_MNEMONIC);

    await page
      .getByRole("dialog", { name: "Access recovery" })
      .getByRole("button", { name: "Continue", exact: true })
      .click();

    const newPassphraseInput = page.getByLabel("Passphrase", { exact: true });
    await expect(newPassphraseInput).toBeVisible({ timeout: 5000 });
    await newPassphraseInput.fill(NEW_PASSPHRASE);
    await page.getByLabel("Confirm passphrase", { exact: true })
      .fill(NEW_PASSPHRASE);

    const putPromise = page.waitForRequest(
      (req) =>
        req.method() === "PUT" && req.url().endsWith("/privacyroom/keys"),
      { timeout: 30000 },
    );
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Continue", exact: true })
      .click();

    const putReq = await putPromise;
    const body = putReq.postDataJSON() as {
      id: string;
      publicKey: string;
      privateKeyEnc: string;
    };
    // Sprint 1: recovery now targets the existing key by id (server's
    // ReplaceKey is keyed by Guid). Sprint 2: the `update: true` cruft in
    // the body was dropped — server uses the HTTP method to choose replace.
    expect(body.id).toBeTruthy();
    expect(body.publicKey).toBe(envelope.publicKey);
    expect(body.privateKeyEnc).not.toBe(envelope.privateKeyEnc);
    expect(body.privateKeyEnc.length).toBeGreaterThan(20);

    const successToast = page
      .getByTestId("toast-content")
      .filter({ hasText: /Recovery phrase accepted/i });
    await expect(successToast).toBeVisible({ timeout: 10000 });
  });

  test("Common pattern at key creation", async ({ page, mockRequest, baseUrl }) => {
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));
    await page.goto(`${baseUrl}/profile/keys-management`);
    await page.getByRole("button", { name: "Create key", exact: true }).click();
    await passKeySetupExplanation(page);

    const passphrase = page.getByLabel("Passphrase", { exact: true });
    await expect(passphrase).toBeVisible({ timeout: 5000 });
    await passphrase.fill("Isadmin123!!");
    await page.getByLabel("Confirm passphrase", { exact: true }).fill("Isadmin123!!");

    // The refusal is the error of the field, not a line of plain text.
    await expect(passphrase).toHaveAttribute("aria-invalid", "true");
    const error = page.getByText(
      "Avoid common words and predictable character sequences.",
    );
    await expect(error).toBeVisible();
    const [errorColor, labelColor] = await Promise.all([
      error.evaluate((el) => getComputedStyle(el).color),
      page
        .getByText("Confirm passphrase", { exact: true })
        .first()
        .evaluate((el) => getComputedStyle(el).color),
    ]);
    expect(errorColor).not.toBe(labelColor);
    await expect(
      page.getByRole("button", { name: "Continue", exact: true }),
    ).toBeDisabled();
  });

  test("delete key shows warning; cancel does NOT delete, confirm does", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const handleRef: { current: PrivacyroomHandlerHandle | null } = {
      current: null,
    };
    // A real envelope is required: deletion now unlocks the key with the
    // passphrase before issuing the DELETE, so the private material must be a
    // genuine envelope serialized under KNOWN_PASSPHRASE.
    const envelope = { ...(await realEnvelope()), id: "99" };
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [envelope],
        handle: handleRef,
        userId: TEST_USER_ID,
      }),
      // No private room in the list: the warning names none.
      roomListHandler(TEST_PORT),
    );

    await page.goto(`${baseUrl}/profile/keys-management`);

    const actionButtons = page
      .locator("[class*='keyItemActions']")
      .first()
      .getByTestId("icon-button");
    const deleteBtn = actionButtons.nth(2);
    await expect(deleteBtn).toBeVisible({ timeout: 10000 });
    await deleteBtn.click();

    const deleteDialog = page
      .getByRole("dialog")
      .filter({ hasText: "Delete encryption keyWarning" });
    await expect(deleteDialog).toBeVisible({ timeout: 5000 });
    await expect(deleteDialog.getByText(/inaccessible/i)).toBeVisible();
    await expect(
      deleteDialog.getByText(
        "None of your encrypted rooms has files encrypted for you, so no room is affected.",
        { exact: true },
      ),
    ).toBeVisible({ timeout: 10000 });

    await deleteDialog.getByLabel("Cancel", { exact: true }).click();

    expect(
      handleRef
        .current!.getRequests()
        .filter((r) => r.method === "DELETE"),
    ).toHaveLength(0);

    await deleteBtn.click();
    const deletePromise = page.waitForRequest(
      (req) =>
        req.method() === "DELETE" &&
        req.url().endsWith("/privacyroom/keys/99"),
      { timeout: 30000 },
    );
    const confirmButton = deleteDialog.getByRole("button", {
      name: "Confirm",
      exact: true,
    });
    await expect(confirmButton).toBeEnabled({ timeout: 10000 });
    await confirmButton.click();

    // Confirming no longer deletes immediately: a passphrase-verification
    // modal appears, and the DELETE fires only once the passphrase unlocks
    // the envelope.
    const verifyDialog = page
      .getByRole("dialog")
      .filter({ hasText: "Enter passphrase" });
    await expect(verifyDialog).toBeVisible({ timeout: 5000 });
    await verifyDialog.getByLabel("Passphrase", { exact: true })
      .fill(KNOWN_PASSPHRASE);
    await verifyDialog
      .getByRole("button", { name: "Continue", exact: true })
      .click();

    await deletePromise;
    await expect
      .poll(() => handleRef.current!.getKeys().length, { timeout: 5000 })
      .toBe(0);
  });

  test("Affected rooms listed", async ({ page, mockRequest, baseUrl }) => {
    const affectedRoomId = 9460;
    const envelope = { ...(await realEnvelope()), id: "99" };
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [envelope],
        userId: TEST_USER_ID,
      }),
      privateRoomListHandler(TEST_PORT, {
        roomId: affectedRoomId,
        title: "Board minutes",
      }),
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId: affectedRoomId,
        title: "Board minutes",
        initialFiles: [
          {
            id: 8900,
            title: "minutes.docx",
            encrypted: true,
            fileKeys: [
              {
                userId: TEST_USER_ID,
                publicKeyId: "99",
                privateKeyEnc: "WRAPPED_DEK_FIXTURE",
              },
            ],
          },
        ],
      }),
    );

    await page.goto(`${baseUrl}/profile/keys-management`);

    const deleteBtn = page
      .locator("[class*='keyItemActions']")
      .first()
      .getByTestId("icon-button")
      .nth(2);
    await expect(deleteBtn).toBeVisible({ timeout: 10000 });
    await deleteBtn.click();

    const deleteDialog = page
      .getByRole("dialog")
      .filter({ hasText: "Delete encryption keyWarning" });
    await expect(
      deleteDialog.getByText(
        "You will no longer be able to open the files of these encrypted rooms: Board minutes",
        { exact: true },
      ),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      deleteDialog.getByRole("button", { name: "Confirm", exact: true }),
    ).toBeEnabled();
  });

  test("change passphrase posts new envelope under the new passphrase", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const handleRef: { current: PrivacyroomHandlerHandle | null } = {
      current: null,
    };
    const envelope = await realEnvelope();
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [envelope],
        handle: handleRef,
        userId: TEST_USER_ID,
      }),
    );

    await page.goto(`${baseUrl}/profile/keys-management`);

    const actionButtons = page
      .locator("[class*='keyItemActions']")
      .first()
      .getByTestId("icon-button");
    const rotateBtn = actionButtons.nth(0);
    await expect(rotateBtn).toBeVisible({ timeout: 10000 });
    await rotateBtn.click();

    await page.getByLabel("Current passphrase", { exact: true })
      .fill(KNOWN_PASSPHRASE);
    await page.getByLabel("New passphrase", { exact: true }).fill(NEW_PASSPHRASE);
    await page.getByLabel("Confirm new passphrase", { exact: true })
      .fill(NEW_PASSPHRASE);

    const putPromise = page.waitForRequest(
      (req) =>
        req.method() === "PUT" && req.url().endsWith("/privacyroom/keys"),
      { timeout: 30000 },
    );
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Save", exact: true })
      .click();

    const body = (await putPromise).postDataJSON() as {
      id: string;
      publicKey: string;
      privateKeyEnc: string;
    };
    // Sprint 1: rotation now targets the existing key by id, so PUT replaces
    // the right entry on the server (server's ReplaceKey is keyed by id).
    // Sprint 2: the `update: true` cruft in the body was dropped — server
    // uses the HTTP method (POST vs PUT) to choose replace=false vs true.
    expect(body.id).toBeTruthy();
    expect(body.publicKey).toBe(envelope.publicKey);
    expect(body.privateKeyEnc).not.toBe(envelope.privateKeyEnc);
  });

  test("Passphrase change dialog", async ({ page, mockRequest, baseUrl }) => {
    const envelope = await realEnvelope();
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [envelope],
        userId: TEST_USER_ID,
      }),
    );
    await page.goto(`${baseUrl}/profile/keys-management`);
    const rotateBtn = page
      .locator("[class*='keyItemActions']")
      .first()
      .getByTestId("icon-button")
      .nth(0);
    await expect(rotateBtn).toBeVisible({ timeout: 10000 });
    await rotateBtn.click();
    await page.getByLabel("New passphrase", { exact: true }).fill(NEW_PASSPHRASE);

    await page.keyboard.press("Escape");

    // The question is confirmed with Close, not with Close menu.
    const question = page
      .getByRole("dialog")
      .filter({ hasText: "Unsaved changes" });
    await expect(question).toBeVisible({ timeout: 5000 });
    await expect(
      question.getByRole("button", { name: "Close menu" }),
    ).toHaveCount(0);
    await question.getByRole("button", { name: "Close", exact: true }).last().click();
    await expect(page.getByLabel("New passphrase", { exact: true })).toHaveCount(0);
  });

  // Spec: private-rooms/key-management, "Removing the key removes what this device keeps of it"
  test("Key deleted on a remembered device", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    const handleRef: { current: PrivacyroomHandlerHandle | null } = {
      current: null,
    };
    const envelope = await realEnvelope();
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [envelope],
        handle: handleRef,
        userId: TEST_USER_ID,
      }),
      roomListHandler(TEST_PORT),
    );
    const keyState = page.getByTestId("key_lock_state");

    await page.goto(`${baseUrl}/profile/keys-management`);
    await expect(keyState).toHaveText("Key locked", { timeout: 15000 });

    // Unlock with the remember option: the device keeps the key.
    await page.getByTestId("keys_unlock_button").click();
    const unlockDialog = page.getByRole("dialog");
    const field = unlockDialog.getByLabel("Passphrase", { exact: true });
    await field.fill(KNOWN_PASSPHRASE);
    await unlockDialog.getByText("Don't ask again on this device").click();
    await expect(
      unlockDialog.getByRole("checkbox", {
        name: "Don't ask again on this device",
      }),
    ).toBeChecked();
    await field.press("Enter");
    await expect(keyState).toHaveText("Key unlocked", { timeout: 15000 });

    // Delete the key.
    await page
      .locator("[class*='keyItemActions']")
      .first()
      .getByTestId("icon-button")
      .nth(2)
      .click();
    const warning = page
      .getByRole("dialog")
      .filter({ hasText: "Delete encryption keyWarning" });
    const confirm = warning.getByRole("button", {
      name: "Confirm",
      exact: true,
    });
    await expect(confirm).toBeEnabled({ timeout: 10000 });
    await confirm.click();
    const verify = page
      .getByRole("dialog")
      .filter({ hasText: "Enter passphrase" });
    await verify.getByLabel("Passphrase", { exact: true }).fill(KNOWN_PASSPHRASE);
    await verify.getByRole("button", { name: "Continue", exact: true }).click();
    await expect
      .poll(() => handleRef.current!.getKeys().length, { timeout: 10000 })
      .toBe(0);

    // Import the same key again.
    const chooser = page.waitForEvent("filechooser", { timeout: 25000 });
    await page.getByRole("button", { name: "Import key", exact: true }).click();
    await (await chooser).setFiles({
      name: "key.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          version: 2,
          type: "docspace-identity-v2",
          data: {
            publicKey: envelope.publicKey,
            privateKeyEnc: envelope.privateKeyEnc,
          },
        }),
      ),
    });
    const importField = page
      .getByRole("dialog")
      .getByLabel("Passphrase", { exact: true });
    await importField.fill(KNOWN_PASSPHRASE);
    await importField.press("Enter");
    await expect
      .poll(() => handleRef.current!.getKeys().length, { timeout: 10000 })
      .toBe(1);
    expect(handleRef.current!.getKeys()[0].publicKey).toBe(envelope.publicKey);

    // The next page load finds no remembered record of that key.
    await page.reload();
    await expect(keyState).toHaveText("Key locked", { timeout: 15000 });
    await page.waitForTimeout(1500);
    await expect(keyState).toHaveText("Key locked");
  });

  // Spec: private-rooms/key-management, "A new passphrase needs no particular characters"
  test("Passphrase change in another script: Cyrillic, 20 characters", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const newPassphrase = "абвгдеёжзийклмнопрст";
    expect(newPassphrase).toHaveLength(20);
    const envelope = await realEnvelope();
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [envelope],
        userId: TEST_USER_ID,
      }),
    );

    await page.goto(`${baseUrl}/profile/keys-management`);

    const rotateBtn = page
      .locator("[class*='keyItemActions']")
      .first()
      .getByTestId("icon-button")
      .nth(0);
    await expect(rotateBtn).toBeVisible({ timeout: 10000 });
    await rotateBtn.click();

    await page.getByLabel("Current passphrase", { exact: true })
      .fill(KNOWN_PASSPHRASE);
    await page.getByLabel("New passphrase", { exact: true }).fill(newPassphrase);
    await page.getByLabel("Confirm new passphrase", { exact: true })
      .fill(newPassphrase);

    const dialog = page.getByRole("dialog");
    const strength = dialog.getByTestId("passphrase_strength");
    await expect(strength).toBeVisible();
    await expect(strength).not.toContainText("Weak");
    const save = dialog.getByRole("button", { name: "Save", exact: true });
    await expect(save).toBeEnabled();

    const putPromise = page.waitForRequest(
      (req) =>
        req.method() === "PUT" && req.url().endsWith("/privacyroom/keys"),
      { timeout: 30000 },
    );
    await save.click();

    const body = (await putPromise).postDataJSON() as {
      publicKey: string;
      privateKeyEnc: string;
    };
    expect(body.publicKey).toBe(envelope.publicKey);
    await expect(unlockWithPassphrase(body, newPassphrase)).resolves.toBeTruthy();
  });

  // A private room with the user's key, the auto-lock on and the helpers
  // that lock the tab, open the room and upload into it.
  const onRememberableDevice = async (
    ...[page, mockRequest, baseUrl]: Parameters<typeof bootstrapEncryption>
  ) => {
    // Installed before the page loads, so the idle timer runs on this clock.
    await page.clock.install();
    const { keysHandle, passphrase } = await bootstrapEncryption(
      page,
      mockRequest,
      baseUrl,
    );
    const own = { ...keysHandle.getKeys()[0], userId: TEST_USER_ID };

    const filesHandle: { current: EncryptedFilesHandlerHandle | null } = {
      current: null,
    };
    const accessHandle: { current: PrivacyroomAccessHandlerHandle | null } = {
      current: null,
    };
    mockRequest.use(
      rootHandler(TEST_PORT),
      filesSettingsHandler(TEST_PORT),
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId: ROOM_ID,
        ownerId: TEST_USER_ID,
        handle: filesHandle,
      }),
      ...privacyroomAccessHandlers(TEST_PORT, { handle: accessHandle }),
    );
    accessHandle.current!.setRoomKeys(ROOM_ID, [own]);

    // In-app navigation keeps the in-memory identity across pages.
    const navigate = (url: string) =>
      page.evaluate(
        (u) =>
          (
            window as unknown as { DocSpace: { navigate: (u: string) => void } }
          ).DocSpace.navigate(u),
        url,
      );
    const openRoom = async () => {
      const loaded = page.waitForResponse(
        (res) =>
          res.request().method() === "GET" &&
          new URL(res.url()).pathname.endsWith(`/files/${ROOM_ID}`) &&
          res.ok(),
        { timeout: 15000 },
      );
      await navigate(`/private/${ROOM_ID}/filter?folder=${ROOM_ID}`);
      await loaded;
    };
    const upload = (name: string) =>
      page.locator("#customFileInput").first().setInputFiles({
        name,
        mimeType: "text/plain",
        buffer: Buffer.from(`content of ${name}`),
      });

    const lockNow = page.getByTestId("lock_now_link");
    // The default preset is 30 minutes.
    const idleUntilLocked = async () => {
      await expect(lockNow).toBeVisible({ timeout: 10000 });
      await page.clock.fastForward("30:01");
      await expect(lockNow).toBeHidden({ timeout: 10000 });
    };

    const prompt = page
      .getByRole("dialog")
      .filter({ hasText: "Enter passphrase" });

    // The first upload after the lock prompts; the passphrase is entered
    // with the device remembered.
    const unlockAndRemember = async () => {
      await idleUntilLocked();
      await openRoom();
      await upload("first.txt");
      await expect(prompt).toBeVisible({ timeout: 15000 });
      await prompt
        .getByLabel("Passphrase", { exact: true })
        .fill(passphrase);
      await prompt.getByText("Don't ask again on this device").click();
      await prompt.getByRole("button", { name: "Unlock", exact: true }).click();
      await expect
        .poll(() => filesHandle.current!.getFiles().length, { timeout: 30000 })
        .toBe(1);
    };

    return {
      filesHandle,
      navigate,
      openRoom,
      upload,
      idleUntilLocked,
      prompt,
      unlockAndRemember,
    };
  };

  test("Auto-lock on a remembered device", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    const {
      filesHandle,
      navigate,
      openRoom,
      upload,
      idleUntilLocked,
      prompt,
      unlockAndRemember,
    } = await onRememberableDevice(page, mockRequest, baseUrl);

    // Not remembered yet: after the idle lock the upload prompts.
    await unlockAndRemember();

    // Remembered: the idle time still locks, the device stays remembered.
    await navigate("/profile/keys-management");
    // Unlocked, Lock now is the one action; the forget link comes with the lock.
    const remembered = page.getByTestId("device_remembered_until");
    const forgetDevice = page.getByTestId("forget_device_link");
    await expect(remembered).toBeVisible({ timeout: 10000 });
    await expect(forgetDevice).toHaveCount(0);
    await idleUntilLocked();
    await expect(remembered).toBeVisible();
    await expect(forgetDevice).toBeVisible();

    // The next upload restores the key from the device record.
    await openRoom();
    await upload("second.txt");
    await expect
      .poll(() => filesHandle.current!.getFiles().length, { timeout: 30000 })
      .toBe(2);
    await expect(prompt).toBeHidden();
  });

  test("Forget device", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const {
      filesHandle,
      navigate,
      openRoom,
      upload,
      idleUntilLocked,
      prompt,
      unlockAndRemember,
    } = await onRememberableDevice(page, mockRequest, baseUrl);
    await unlockAndRemember();

    await navigate("/profile/keys-management");
    await idleUntilLocked();
    await page.getByTestId("forget_device_link").click();

    await expect(
      page.getByText("This device will now ask for the passphrase again."),
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("device_remembered_until")).toHaveCount(0);

    // Nothing is left to restore the key from: the next upload prompts.
    await openRoom();
    await upload("second.txt");
    await expect(prompt).toBeVisible({ timeout: 15000 });
    expect(filesHandle.current!.getFiles()).toHaveLength(1);
  });
});
