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

import type { Locator, Page } from "@playwright/test";
import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";
import {
  generateIdentityKeyPair,
  serializeIdentity,
} from "@docspace/shared/services/encryption/identity";
import {
  capabilitiesHandler,
  encryptedFilesHandlers,
  privacyroomKeysHandlers,
  privateRoomListHandler,
  roomListHandler,
  selfActivationStatusHandler,
  selfByTypeHandler,
  settingsHandler,
  type PrivacyroomHandlerHandle,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";
import {
  bootstrapEncryption,
  completeKeySetup,
  passKeySetupExplanation,
  seedEncryptionKey,
} from "./fixtures/encryption-helpers";

test.use({
  sharedContextOptions: { locale: "en-US", timezoneId: "UTC" },
  freshPage: true,
});
test.describe.configure({ mode: "default" });

test.describe("Profile > Keys Management", () => {
  test.beforeEach(async ({ mockRequest }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
    );
  });

  test("shows no Beta badge on the tab", async ({ page, mockRequest, baseUrl }) => {
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));

    await page.goto(`${baseUrl}/profile/encryption`);

    const tab = page.getByTestId("encryption_tab");
    await expect(tab).toContainText("Encryption", { timeout: 15000 });
    await expect(tab.getByText("BETA", { exact: true })).toHaveCount(0);
  });

  test("Bookmark from before the change", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));

    await page.goto(`${baseUrl}/profile/keys-management?from=bookmark`);

    await expect(page.getByTestId("encryption_tab")).toBeVisible({
      timeout: 15000,
    });
    const url = new URL(page.url());
    expect(url.pathname).toBe("/profile/encryption");
    expect(url.search).toBe("?from=bookmark");
  });

  test("Bookmark from before the change, opened by a user who is not an administrator", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(
      selfByTypeHandler(TEST_PORT, "regular"),
      ...privacyroomKeysHandlers(TEST_PORT, { initial: [] }),
    );

    await page.goto(`${baseUrl}/profile/keys-management?from=bookmark`);

    await expect(page.getByTestId("encryption_tab")).toBeVisible({
      timeout: 15000,
    });
    const url = new URL(page.url());
    expect(url.pathname).toBe("/profile/encryption");
    expect(url.search).toBe("?from=bookmark");
  });

  test("generate first key end-to-end posts a valid envelope", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const handleRef: { current: PrivacyroomHandlerHandle | null } = {
      current: null,
    };
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [],
        handle: handleRef,
      }),
    );

    await page.goto(`${baseUrl}/profile/encryption`);

    const generateBtn = page.getByRole("button", {
      name: "Create key",
      exact: true,
    });
    await expect(generateBtn).toBeVisible({ timeout: 15_000 });
    await generateBtn.click();
    await passKeySetupExplanation(page);

    const passphraseInput = page.getByLabel("Passphrase", { exact: true });
    await expect(passphraseInput).toBeVisible({ timeout: 5_000 });
    await passphraseInput.fill("Test-Horse-Battery-Staple-99!");

    const confirmInput = page.getByLabel("Confirm passphrase", { exact: true });
    await confirmInput.fill("Test-Horse-Battery-Staple-99!");

    const passphraseDialog = page.getByRole("dialog");
    await passphraseDialog
      .getByRole("button", { name: "Continue" })
      .click();

    const acknowledge = page.locator("#recoveryPhraseAcknowledged");
    await expect(acknowledge).toBeVisible({ timeout: 5_000 });

    const recoveryDialog = page.getByRole("dialog");
    const continueBtn = recoveryDialog.getByRole("button", { name: "Create key", exact: true });
    await expect(continueBtn).toBeDisabled();

    const phraseText = await recoveryDialog
      .locator("[class*='phraseBox']")
      .textContent();
    const words = (phraseText ?? "").trim().split(/\s+/);
    expect(words).toHaveLength(24);

    // Words written down by hand: the acknowledgement does not wait for a
    // save action, and a save action does not give it.
    await expect(acknowledge).toBeEnabled();
    const downloadPromise = page.waitForEvent("download");
    await recoveryDialog
      .getByRole("button", { name: "Download", exact: true })
      .click();
    await downloadPromise;
    await expect(acknowledge).not.toBeChecked();
    await expect(continueBtn).toBeDisabled();

    await acknowledge.check();
    await expect(continueBtn).toBeEnabled();

    const postPromise = page.waitForRequest(
      (req) =>
        req.method() === "POST" &&
        req.url().endsWith("/privacyroom/keys"),
    );

    await continueBtn.click();

    const post = await postPromise;
    const body = post.postDataJSON() as {
      publicKey: string;
      privateKeyEnc: string;
    };

    expect(body.publicKey).toBeTruthy();
    expect(body.privateKeyEnc).toBeTruthy();
    expect(body.publicKey.length).toBeGreaterThan(20);
    expect(body.privateKeyEnc.length).toBeGreaterThan(20);
    expect(body.publicKey).not.toBe(body.privateKeyEnc);

    await expect
      .poll(() => handleRef.current?.getKeys().length ?? 0, {
        timeout: 5_000,
      })
      .toBe(1);

    const stored = handleRef.current!.getKeys()[0];
    expect(stored.publicKey).toBe(body.publicKey);
    expect(stored.privateKeyEnc).toBe(body.privateKeyEnc);

    await expect(acknowledge).toBeHidden({ timeout: 5_000 });
  });

  // Spec: private-rooms/key-management, "A new passphrase needs no particular characters"
  test("Lowercase words", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const { keysHandle } = await bootstrapEncryption(page, mockRequest, baseUrl, {
      passphrase: "lorem ipsum dolor sitx",
    });

    expect(keysHandle.getKeys()).toHaveLength(1);
  });

  for (const [script, passphrase] of [
    ["Cyrillic, 16 characters", "абвгдеёжзийклмно"],
    ["CJK, 12 characters", "春眠不觉晓处处闻啼鸟夜来"],
  ] as const) {
    test(`Passphrase in another script: ${script}`, async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      test.slow();
      const { keysHandle } = await bootstrapEncryption(
        page,
        mockRequest,
        baseUrl,
        {
          passphrase,
          onPassphraseStep: async (dialog) => {
            const strength = dialog.getByTestId("passphrase_strength");
            await expect(strength).toBeVisible();
            await expect(strength).not.toContainText("Weak");
            await expect(
              dialog.getByRole("button", { name: "Continue" }),
            ).toBeEnabled();
          },
        },
      );

      expect(keysHandle.getKeys()).toHaveLength(1);
    });
  }

  test("cancel passphrase modal does NOT upload anything", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const handleRef: { current: PrivacyroomHandlerHandle | null } = {
      current: null,
    };
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [],
        handle: handleRef,
      }),
    );

    await page.goto(`${baseUrl}/profile/encryption`);
    const generateBtn = page.getByRole("button", {
      name: "Create key",
      exact: true,
    });
    await expect(generateBtn).toBeVisible({ timeout: 15_000 });
    await generateBtn.click();
    await passKeySetupExplanation(page);

    const dialog = page.getByRole("dialog", { name: "Create passphrase" });
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await dialog.getByRole("button", { name: "Back" }).click();
    const explanation = page.getByRole("dialog", { name: "Create encryption key" });
    await explanation.getByRole("button", { name: "Cancel" }).click();
    await expect(explanation).toBeHidden();

    // Pin the handle first so a null fallback can't mask a real upload.
    expect(handleRef.current).not.toBeNull();
    const writeRequests = handleRef.current!
      .getRequests()
      .filter((r) => r.method === "POST" || r.method === "PUT");
    expect(writeRequests).toHaveLength(0);
  });

  test("Leftover keys: one key card, no generate or import, and the unused-key notice", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const userId = "66faa6e4-f133-11ea-b126-00ffeec8b4ef";
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [
          {
            id: "11111111-1111-1111-1111-111111111111",
            userId,
            publicKey: "BASE64_PUBLIC_KEY_OLD",
            privateKeyEnc: "BASE64_PRIVATE_KEY_ENC_OLD",
            date: "2026-01-01T00:00:00",
          },
          {
            id: "22222222-2222-2222-2222-222222222222",
            userId,
            publicKey: "BASE64_PUBLIC_KEY_NEW",
            privateKeyEnc: "BASE64_PRIVATE_KEY_ENC_NEW",
            date: "2026-10-01T00:00:00",
          },
        ],
      }),
    );

    await page.goto(`${baseUrl}/profile/encryption`);

    const cards = page.getByTestId("key_details");
    await expect(cards).toHaveCount(1, { timeout: 15_000 });
    await expect(cards.first()).toContainText(
      "22222222-2222-2222-2222-222222222222",
    );
    await expect(
      page.getByRole("button", { name: "Create key", exact: true }),
    ).toHaveCount(0);
    await expect(page.getByTestId("import_key_link")).toHaveCount(0);
    await expect(page.getByTestId("unused_keys_notice")).toBeVisible();
  });

  // Spec: private-rooms/key-management, "Keys management opens with an introduction"
  test("User without a key", async ({ page, mockRequest, baseUrl }) => {
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));

    await page.goto(`${baseUrl}/profile/encryption`);

    await expect(page.getByTestId("keys_management_intro")).toContainText(
      "Your encryption key protects files in end-to-end encrypted rooms",
      { timeout: 15_000 },
    );
    await expect(page.getByTestId("key_lock_state")).toHaveCount(0);
    await expect(page.getByTestId("keys_unlock_button")).toHaveCount(0);
  });

  test("User without a key creates one from the block", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    test.slow();
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));

    await page.goto(`${baseUrl}/profile/encryption`);

    const block = page.getByTestId("keys_no_key_block");
    await expect(block).toContainText("Create your encryption key", {
      timeout: 15_000,
    });
    await expect(page.getByTestId("keys_no_key_note")).toBeVisible();
    await block.getByRole("button", { name: "Create key", exact: true }).click();
    await completeKeySetup(page);

    await expect(block).toHaveCount(0);
    await expect(page.getByTestId("key_actions")).toBeVisible();
  });

  // Spec: private-rooms/key-management, "Keys management shows whether the key
  // is locked", "Keys management offers to unlock a locked key" and "Recovery
  // phrase has a block of its own in Keys management"
  test("Locked key", async ({ page, mockRequest, baseUrl }) => {
    test.slow();
    const { passphrase } = await seedEncryptionKey(
      page,
      mockRequest,
      baseUrl,
    );

    const state = page.getByTestId("key_lock_state");
    const unlock = page.getByTestId("keys_unlock_button");
    await expect(page.getByTestId("keys_management_intro")).toBeVisible();
    await expect(state).toHaveText("Key unlocked");
    await expect(page.getByTestId("key_locked_note")).toHaveCount(0);
    await expect(unlock).toHaveCount(0);

    const recovery = page.getByTestId("recovery_section");
    await expect(recovery).toContainText("Recovery phrase");
    await expect(recovery).toContainText(
      "Use your 24 words to set a new one and keep your key.",
    );
    await expect(
      recovery.getByTestId("use_recovery_phrase_link"),
    ).toBeVisible();

    // A reload drops the unlocked key from memory.
    await page.reload();

    await expect(state).toHaveText("Key locked", { timeout: 15_000 });
    await expect(page.getByTestId("key_locked_note")).toHaveText(
      "Unlock to see file names and to open, upload and download files.",
    );

    await unlock.click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Passphrase", { exact: true }).fill(passphrase);
    await page.keyboard.press("Enter");

    await expect(state).toHaveText("Key unlocked", { timeout: 15_000 });
    await expect(unlock).toHaveCount(0);
  });
});

// Spec: private-rooms/key-management, "Key dialogs are accessible and adapt
// to narrow screens". The passphrase dialog opens as a centred modal on a wide
// screen and as an aside panel on a narrow one.
test.describe("Profile > Keys Management: key dialogs on screen", () => {
  const MOBILE = { width: 390, height: 844 };
  const USER_ID = "66faa6e4-f133-11ea-b126-00ffeec8b4ef";

  test.beforeEach(async ({ mockRequest }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
      // No private room in the list: the delete warning names none.
      roomListHandler(TEST_PORT),
    );
  });

  const openPassphraseDialog = async (
    page: Page,
    baseUrl: string,
  ) => {
    await page.goto(`${baseUrl}/profile/encryption`);
    await page
      .getByRole("button", { name: "Create key", exact: true })
      .click({ timeout: 15_000 });
    await passKeySetupExplanation(page);
    const dialog = page.getByRole("dialog", { name: "Create passphrase" });
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    return dialog;
  };

  const openDeleteWarning = async (
    page: Page,
    baseUrl: string,
    details = "None of your encrypted rooms has files encrypted for you, so no room is affected.",
  ) => {
    await page.goto(`${baseUrl}/profile/encryption`);
    await page
      .locator("[class*='keyItemActions']")
      .first()
      .getByTestId("icon-button")
      .nth(2)
      .click({ timeout: 15_000 });
    const dialog = page
      .getByRole("dialog")
      .filter({ hasText: "Delete encryption keyWarning" });
    await expect(dialog.getByText(details, { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    return dialog;
  };

  const oneKey = () =>
    privacyroomKeysHandlers(TEST_PORT, {
      initial: [
        {
          id: "22222222-2222-2222-2222-222222222222",
          userId: USER_ID,
          publicKey: "BASE64_PUBLIC_KEY_NEW",
          privateKeyEnc: "BASE64_PRIVATE_KEY_ENC_NEW",
          date: "2026-10-01T00:00:00",
        },
      ],
    });

  test("Passphrase dialog on a wide screen", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));
    await openPassphraseDialog(page, baseUrl);
    await expectScreenshot(page, [
      "desktop",
      "keys-management",
      "passphrase-create.png",
    ]);
  });

  test("Mobile viewport: the passphrase dialog opens as an aside panel", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));
    await page.setViewportSize(MOBILE);
    const dialog = await openPassphraseDialog(page, baseUrl);
    await expect(dialog.getByRole("button", { name: "Continue" })).toBeVisible();
    await expectScreenshot(page, [
      "mobile",
      "keys-management",
      "passphrase-create.png",
    ]);
  });

  const boxOf = async (locator: Locator) => {
    const box = await locator.boundingBox();
    expect(box).not.toBeNull();
    return box!;
  };

  type Box = Awaited<ReturnType<typeof boxOf>>;

  const overlaps = (a: Box, b: Box) =>
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height;

  // The title, the hint, the generate action and the actions of the dialog.
  const dialogTexts = (dialog: Locator) => [
    dialog.getByText("Create passphrase", { exact: true }),
    dialog.getByText(
      "You'll enter this passphrase to unlock your key when you open encrypted files.",
      { exact: false },
    ),
    dialog.getByTestId("generate_passphrase_link"),
    dialog.getByRole("button", { name: "Continue" }),
    dialog.getByRole("button", { name: "Back" }),
  ];

  const openRulesTooltip = async (page: Page, baseUrl: string) => {
    const dialog = await openPassphraseDialog(page, baseUrl);
    await dialog.getByLabel("Passphrase", { exact: true }).fill("abc");
    const tooltip = page
      .locator(".__react_component_tooltip")
      .filter({ hasText: "Passphrase must contain" });
    await expect(tooltip).toBeVisible({ timeout: 5_000 });
    return { dialog, tooltip };
  };

  test("Rules shown while typing", async ({ page, mockRequest, baseUrl }) => {
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));
    const { dialog, tooltip } = await openRulesTooltip(page, baseUrl);
    const tooltipBox = await boxOf(tooltip);

    for (const covered of [
      ...dialogTexts(dialog),
      // The passphrase field with its reveal button.
      dialog.locator("#tooltipContent-passphrase"),
      dialog.getByLabel("Confirm passphrase", { exact: true }),
    ]) {
      expect(overlaps(tooltipBox, await boxOf(covered))).toBe(false);
    }
    await expectScreenshot(page, [
      "desktop",
      "keys-management",
      "passphrase-rules-tooltip.png",
    ]);
  });

  test("Rules shown while typing at 1024 px", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));
    await page.setViewportSize({ width: 1024, height: 768 });
    const { dialog, tooltip } = await openRulesTooltip(page, baseUrl);
    const tooltipBox = await boxOf(tooltip);

    expect(tooltipBox.x).toBeGreaterThanOrEqual(0);
    expect(tooltipBox.x + tooltipBox.width).toBeLessThanOrEqual(1024);
    for (const covered of [
      ...dialogTexts(dialog),
      dialog.locator("#tooltipContent-passphrase"),
      dialog.getByLabel("Confirm passphrase", { exact: true }),
    ]) {
      expect(overlaps(tooltipBox, await boxOf(covered))).toBe(false);
    }
  });

  test("Narrow screen", async ({ page, mockRequest, baseUrl }) => {
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));
    await page.setViewportSize(MOBILE);
    const { dialog, tooltip } = await openRulesTooltip(page, baseUrl);
    const tooltipBox = await boxOf(tooltip);

    const field = await boxOf(dialog.getByLabel("Passphrase", { exact: true }));
    expect(tooltipBox.y).toBeGreaterThanOrEqual(field.y + field.height);
    for (const covered of dialogTexts(dialog)) {
      expect(overlaps(tooltipBox, await boxOf(covered))).toBe(false);
    }
    await expectScreenshot(page, [
      "mobile",
      "keys-management",
      "passphrase-rules-tooltip.png",
    ]);
  });

  const openRecoveryStep = async (page: Page, baseUrl: string) => {
    const dialog = await openPassphraseDialog(page, baseUrl);
    const passphrase = "correct horse battery staple";
    await dialog.getByLabel("Passphrase", { exact: true }).fill(passphrase);
    await dialog
      .getByLabel("Confirm passphrase", { exact: true })
      .fill(passphrase);
    await dialog.getByRole("button", { name: "Continue" }).click();
    const words = page.getByTestId("recovery_phrase_words");
    await expect(words).toBeVisible({ timeout: 5_000 });
    return words;
  };

  test("Dark theme", async ({ page, mockRequest, baseUrl }) => {
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));
    await openRecoveryStep(page, baseUrl);

    const colours = await page
      .getByTestId("recovery_save_icon")
      .evaluateAll((icons) =>
        icons.map((icon) => {
          const action = icon.closest("button") as HTMLElement;
          action.style.color = "rgb(1, 2, 3)";
          return getComputedStyle(icon.querySelector("path") as SVGPathElement)
            .fill;
        }),
      );

    expect(colours).toEqual(["rgb(1, 2, 3)"]);
  });

  const tileBoxes = async (words: Locator) =>
    words.getByRole("listitem").evaluateAll((items) =>
      items.map((item) => {
        const box = item.getBoundingClientRect();
        return {
          top: Math.round(box.top),
          height: Math.round(box.height),
          cut: item.scrollWidth > item.clientWidth,
        };
      }),
    );

  for (const [screen, viewport, perRow] of [
    ["Wide screen", { width: 1440, height: 1024 }, 4],
    ["Phone", MOBILE, 2],
  ] as const) {
    test(`Recovery phrase tiles: ${screen}`, async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));
      await page.setViewportSize(viewport);
      const words = await openRecoveryStep(page, baseUrl);

      const boxes = await tileBoxes(words);
      expect(boxes).toHaveLength(24);
      for (let row = 0; row < 24 / perRow; row += 1) {
        const tops = boxes
          .slice(row * perRow, (row + 1) * perRow)
          .map((box) => box.top);
        expect(new Set(tops).size, `row ${row + 1}`).toBe(1);
        if (row > 0)
          expect(tops[0]).toBeGreaterThan(boxes[(row - 1) * perRow].top);
      }
      // Longest word: every word on one line of its tile, none cut.
      expect(new Set(boxes.map((box) => box.height)).size).toBe(1);
      expect(boxes.filter((box) => box.cut)).toHaveLength(0);
    });
  }

  for (const [screen, viewport] of [
    ["one row", { width: 1440, height: 1024 }],
    ["Long labels", MOBILE],
  ] as const) {
    test(`Recovery phrase save actions: ${screen}`, async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));
      await page.setViewportSize(viewport);
      await openRecoveryStep(page, baseUrl);

      const actions = await Promise.all(
        ["Print or save as PDF", "Download", "Copy to clipboard"].map(
          async (name) => {
            const button = page
              .getByRole("dialog")
              .getByRole("button", { name, exact: true });
            if (name === "Download")
              await expect(button.locator("svg")).toBeVisible();
            return button.evaluate((element) => {
              const box = element.getBoundingClientRect();
              const label = element.querySelector(".button-content");
              return {
                middle: Math.round(box.top + box.height / 2),
                cut: label ? label.scrollWidth > label.clientWidth : false,
              };
            });
          },
        ),
      );

      expect(actions.filter((action) => action.cut)).toHaveLength(0);
      const middles = actions.map((action) => action.middle);
      if (screen === "one row")
        expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(4);
    });
  }

  // WCAG 2.x contrast of two computed CSS colours ("rgb(r, g, b)").
  const contrastOf = (a: string, b: string) => {
    const luminance = (css: string) => {
      const [r, g, bl] = (css.match(/[\d.]+/g) ?? [])
        .slice(0, 3)
        .map((c) => Number(c) / 255)
        .map((c) =>
          c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
        );
      return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
  };

  const openKeyCard = async (
    page: Page,
    baseUrl: string,
    colorScheme: "light" | "dark",
  ) => {
    await page.emulateMedia({ colorScheme });
    await page.goto(`${baseUrl}/profile/encryption`);
    const card = page.getByTestId("key_details");
    await expect(card).toBeVisible({ timeout: 15_000 });
    const background = await card.evaluate((element) => {
      for (
        let node: Element | null = element;
        node;
        node = node.parentElement
      ) {
        const colour = getComputedStyle(node).backgroundColor;
        if (colour !== "rgba(0, 0, 0, 0)" && colour !== "transparent")
          return colour;
      }
      return "rgb(255, 255, 255)";
    });
    return { card, background };
  };

  for (const [screen, viewport, perLine] of [
    ["a wide screen", { width: 1440, height: 1024 }, 4],
    ["a phone", MOBILE, 2],
  ] as const) {
    test(`Even lines on ${screen}`, async ({ page, mockRequest, baseUrl }) => {
      const sealed = await serializeIdentity(
        await generateIdentityKeyPair(),
        "Test-Horse-Battery-Staple-99!",
      );
      mockRequest.use(
        ...privacyroomKeysHandlers(TEST_PORT, {
          initial: [
            {
              id: "22222222-2222-2222-2222-222222222222",
              userId: USER_ID,
              publicKey: sealed.publicKey,
              privateKeyEnc: sealed.privateKeyEnc,
              date: "2026-10-01T00:00:00",
            },
          ],
        }),
      );
      await page.setViewportSize(viewport);
      await page.goto(`${baseUrl}/profile/encryption`);

      const groups = page.getByTestId("key_fingerprint_group");
      await expect(groups).toHaveCount(8, { timeout: 15_000 });
      const tops = await groups.evaluateAll((items) =>
        items.map((item) => Math.round(item.getBoundingClientRect().top)),
      );
      const lines = [...new Set(tops)].map(
        (top) => tops.filter((value) => value === top).length,
      );
      // A phone breaks a line in two only where four groups do not fit.
      expect(new Set(lines).size).toBe(1);
      if (perLine === 4) expect(lines).toEqual([4, 4]);
      else expect([2, 4]).toContain(lines[0]);
    });
  }

  for (const colorScheme of ["light", "dark"] as const) {
    test(`Labels in the ${colorScheme} theme`, async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(...oneKey());
      const { card, background } = await openKeyCard(
        page,
        baseUrl,
        colorScheme,
      );

      for (const label of ["Created on", "Key fingerprint"]) {
        const colour = await card
          .getByText(label, { exact: true })
          .evaluate((element) => getComputedStyle(element).color);
        expect(
          contrastOf(colour, background),
          `${label}: ${colour} on ${background}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    });

    test(`Action icons in the ${colorScheme} theme`, async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(...oneKey());
      const { card, background } = await openKeyCard(
        page,
        baseUrl,
        colorScheme,
      );

      for (const name of ["Change passphrase", "Export key", "Delete key"]) {
        const icon = card.getByRole("button", { name }).locator("svg path").first();
        await expect(icon).toBeAttached();
        const colour = await icon.evaluate((element) => {
          const style = getComputedStyle(element);
          return style.fill !== "none" ? style.fill : style.stroke;
        });
        expect(
          contrastOf(colour, background),
          `${name}: ${colour} on ${background}`,
        ).toBeGreaterThanOrEqual(3);
      }
    });
  }

  test("Delete warning on a wide screen", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(...oneKey());
    await openDeleteWarning(page, baseUrl);
    await expectScreenshot(page, [
      "desktop",
      "keys-management",
      "delete-key-warning.png",
    ]);
  });

  test("Delete warning on a narrow screen", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(...oneKey());
    await page.setViewportSize(MOBILE);
    await openDeleteWarning(page, baseUrl);
    await expectScreenshot(page, [
      "mobile",
      "keys-management",
      "delete-key-warning.png",
    ]);
  });

  const roomWithOwnFile = (title: string) => {
    const roomId = 9460;
    return [
      privateRoomListHandler(TEST_PORT, { roomId, title }),
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId,
        title,
        initialFiles: [
          {
            id: 8900,
            title: "minutes.docx",
            encrypted: true,
            fileKeys: [
              {
                userId: USER_ID,
                publicKeyId: "22222222-2222-2222-2222-222222222222",
                privateKeyEnc: "WRAPPED_DEK_FIXTURE",
              },
            ],
          },
        ],
      }),
    ];
  };

  const affectedRoomsText = (title: string) =>
    `You will no longer be able to open the files of these encrypted rooms: ${title}`;

  test("Affected rooms listed: a long room name keeps the buttons inside the dialog", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const title = "Quarterly board minutes and budget review ".repeat(4).trim();
    mockRequest.use(...oneKey(), ...roomWithOwnFile(title));
    const dialog = await openDeleteWarning(
      page,
      baseUrl,
      affectedRoomsText(title),
    );

    const footer = dialog.locator(".modal-footer");
    const dialogBox = await boxOf(dialog);
    const footerBox = await boxOf(footer);
    expect(footerBox.y + footerBox.height).toBeLessThanOrEqual(
      dialogBox.y + dialogBox.height,
    );
  });

  test("Affected rooms listed: many rooms scroll inside the dialog on the screen", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const viewport = { width: 1280, height: 700 };
    await page.setViewportSize(viewport);
    const title = "Quarterly board minutes and budget review ".repeat(60).trim();
    mockRequest.use(...oneKey(), ...roomWithOwnFile(title));
    const dialog = await openDeleteWarning(
      page,
      baseUrl,
      affectedRoomsText(title),
    );

    const footer = dialog.locator(".modal-footer");
    const body = dialog.locator(".modal-body");
    const dialogBox = await boxOf(dialog);
    const footerBox = await boxOf(footer);
    expect(footerBox.y + footerBox.height).toBeLessThanOrEqual(
      dialogBox.y + dialogBox.height,
    );
    expect(dialogBox.y + dialogBox.height).toBeLessThanOrEqual(viewport.height);
    await expect(
      dialog.getByRole("button", { name: "Confirm", exact: true }),
    ).toBeInViewport();
    await expect
      .poll(() => body.evaluate((el) => el.scrollHeight > el.clientHeight))
      .toBe(true);

    // Tab reaches the overflowing body and PageDown scrolls it from the keyboard.
    for (let step = 0; step < 6; step += 1) {
      if (await body.evaluate((el) => document.activeElement === el)) break;
      await page.keyboard.press("Tab");
    }
    await expect(body).toBeFocused();
    await page.keyboard.press("PageDown");
    await expect
      .poll(() => body.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
  });
});

test.describe("Profile > Keys Management: keyboard only", () => {
  const PASSPHRASE = "Test-Horse-Battery-Staple-99!";
  const USER_ID = "66faa6e4-f133-11ea-b126-00ffeec8b4ef";

  test.beforeEach(async ({ mockRequest }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
      // No private room in the list: the delete warning names none.
      roomListHandler(TEST_PORT),
    );
  });

  for (const { screen, viewport } of [
    { screen: "wide", viewport: null },
    { screen: "narrow", viewport: { width: 390, height: 844 } },
  ]) {
    test(`Create a key and unlock it from the keyboard on a ${screen} screen`, async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      const handleRef: { current: PrivacyroomHandlerHandle | null } = {
        current: null,
      };
      mockRequest.use(
        ...privacyroomKeysHandlers(TEST_PORT, {
          initial: [],
          handle: handleRef,
        }),
      );
      if (viewport) await page.setViewportSize(viewport);
      await page.goto(`${baseUrl}/profile/encryption`);

      const generateBtn = page.getByRole("button", {
        name: "Create key",
        exact: true,
      });
      await expect(generateBtn).toBeVisible({ timeout: 15_000 });
      await generateBtn.focus();
      await page.keyboard.press("Enter");

      // Key setup opens on its explanation: Tab past the close button to
      // Continue, which leads to the passphrase.
      const explanation = page.getByRole("dialog", { name: "Create encryption key" });
      await expect(explanation).toBeVisible({ timeout: 5_000 });
      // Tab is pressed once the focus has moved into the dialog.
      await expect
        .poll(() =>
          page.evaluate(
            () => !!document.activeElement?.closest('[role="dialog"]'),
          ),
        )
        .toBe(true);
      await page.keyboard.press("Tab");
      await expect(
        explanation.getByRole("button", { name: "Close" }),
      ).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        explanation.getByRole("button", { name: "Get started" }),
      ).toBeFocused();
      await page.keyboard.press("Enter");

      const create = page.getByRole("dialog", { name: "Create passphrase" });
      await expect(
        create.getByLabel("Passphrase", { exact: true }),
      ).toBeFocused({ timeout: 5_000 });
      await page.keyboard.type(PASSPHRASE);
      await page.keyboard.press("Tab");
      await expect(
        create.getByRole("button", { name: "Show", exact: true }).first(),
      ).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        create.getByLabel("Confirm passphrase", { exact: true }),
      ).toBeFocused();
      await page.keyboard.type(PASSPHRASE);
      await page.keyboard.press("Enter");

      const recovery = page.getByRole("dialog", {
        name: "Save your recovery phrase",
      });
      await expect(recovery).toBeVisible({ timeout: 15_000 });
      await page.keyboard.press("Tab");
      await expect(recovery.getByRole("button", { name: "Close" })).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        recovery.getByRole("button", { name: "Download", exact: true }),
      ).toBeFocused();
      const downloaded = page.waitForEvent("download");
      await page.keyboard.press("Enter");
      await downloaded;

      await page.keyboard.press("Tab");
      await expect(
        recovery.getByRole("button", { name: "Print or save as PDF" }),
      ).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        recovery.getByRole("button", { name: "Copy to clipboard" }),
      ).toBeFocused();
      await page.keyboard.press("Tab");
      const acknowledge = recovery.getByRole("checkbox", {
        name: "I've saved my recovery phrase in a safe place",
      });
      await expect(acknowledge).toBeFocused();
      await page.keyboard.press("Space");
      await expect(acknowledge).toBeChecked();
      await expect(acknowledge).toBeFocused();

      await page.keyboard.press("Tab");
      await expect(
        recovery.getByRole("button", { name: "Create key", exact: true }),
      ).toBeFocused();
      const posted = page.waitForRequest(
        (req) =>
          req.method() === "POST" && req.url().endsWith("/privacyroom/keys"),
      );
      await page.keyboard.press("Enter");
      await posted;
      await expect(recovery).toBeHidden({ timeout: 5_000 });
      await expect
        .poll(() => handleRef.current?.getKeys().length ?? 0, {
          timeout: 5_000,
        })
        .toBe(1);

      const exportKey = page.getByRole("button", {
        name: "Export key",
        exact: true,
      });
      await page
        .getByRole("button", { name: "Change passphrase", exact: true })
        .focus();
      await page.keyboard.press("Tab");
      await expect(exportKey).toBeFocused();
      expect(
        await exportKey.evaluate((el) => getComputedStyle(el).outlineStyle),
      ).not.toBe("none");

      await page.keyboard.press("Enter");
      const prompt = page.getByRole("dialog", { name: "Enter passphrase" });
      await expect(
        prompt.getByLabel("Passphrase", { exact: true }),
      ).toBeFocused({ timeout: 5_000 });
      await page.keyboard.type(PASSPHRASE);
      const exported = page.waitForEvent("download");
      await page.keyboard.press("Enter");
      await exported;
      await expect(prompt).toBeHidden({ timeout: 5_000 });
      await expect(exportKey).toBeFocused();

      await page.getByRole("button", { name: "Delete key", exact: true }).focus();
      await page.keyboard.press("Space");
      const warning = page
        .getByRole("dialog")
        .filter({ hasText: "Delete encryption key" });
      await expect(warning).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press("Escape");
      await expect(warning).toBeHidden();
      expect(
        handleRef
          .current!.getRequests()
          .filter((r) => r.method === "DELETE"),
      ).toHaveLength(0);

      const lockNow = page.getByRole("button", {
        name: "Lock now",
        exact: true,
      });
      await lockNow.focus();
      await page.keyboard.press("Space");
      await expect(page.getByText("Encryption locked")).toBeVisible();
      await expect(lockNow).toBeHidden();
    });
  }

  test("Focus back after the recovery display", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));
    await page.goto(`${baseUrl}/profile/encryption`);

    const generateBtn = page.getByRole("button", {
      name: "Create key",
      exact: true,
    });
    await expect(generateBtn).toBeVisible({ timeout: 15_000 });
    await generateBtn.focus();
    await page.keyboard.press("Enter");

    // Key setup opens on its explanation: Tab past the close button to
    // Continue, which leads to the passphrase.
    const explanation = page.getByRole("dialog", { name: "Create encryption key" });
    await expect(explanation).toBeVisible({ timeout: 5_000 });
    // Tab is pressed once the focus has moved into the dialog.
    await expect
      .poll(() =>
        page.evaluate(
          () => !!document.activeElement?.closest('[role="dialog"]'),
        ),
      )
      .toBe(true);
    await page.keyboard.press("Tab");
    await expect(explanation.getByRole("button", { name: "Close" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      explanation.getByRole("button", { name: "Get started" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");

    const create = page.getByRole("dialog", { name: "Create passphrase" });
    await expect(
      create.getByLabel("Passphrase", { exact: true }),
    ).toBeFocused({ timeout: 5_000 });
    await page.keyboard.type(PASSPHRASE);
    await page.keyboard.press("Tab");
    await expect(
      create.getByRole("button", { name: "Show", exact: true }).first(),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      create.getByLabel("Confirm passphrase", { exact: true }),
    ).toBeFocused();
    await page.keyboard.type(PASSPHRASE);
    await page.keyboard.press("Enter");

    const recovery = page.getByRole("dialog", {
      name: "Save your recovery phrase",
    });
    await expect(recovery).toBeVisible({ timeout: 15_000 });
    await page.keyboard.press("Escape");

    const confirmation = page
      .getByRole("dialog")
      .filter({ hasText: "Close key setup?" });
    await expect(confirmation).toBeVisible({ timeout: 5_000 });
    const discard = confirmation.getByRole("button", {
      name: "Close setup",
      exact: true,
    });
    for (let i = 0; i < 5; i++) {
      if (await discard.evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(discard).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(recovery).toBeHidden({ timeout: 5_000 });
    await expect(generateBtn).toBeFocused();
  });

  test("Typing again after a wrong passphrase", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const sealed = await serializeIdentity(
      await generateIdentityKeyPair(),
      PASSPHRASE,
    );
    mockRequest.use(
      ...privacyroomKeysHandlers(TEST_PORT, {
        initial: [
          {
            id: "22222222-2222-2222-2222-222222222222",
            userId: USER_ID,
            publicKey: sealed.publicKey,
            privateKeyEnc: sealed.privateKeyEnc,
            date: "2026-10-01T00:00:00",
          },
        ],
        userId: USER_ID,
      }),
    );
    await page.goto(`${baseUrl}/profile/encryption`);

    const exportKey = page.getByRole("button", {
      name: "Export key",
      exact: true,
    });
    await expect(exportKey).toBeVisible({ timeout: 15_000 });
    await exportKey.focus();
    await page.keyboard.press("Enter");

    const prompt = page.getByRole("dialog", { name: "Enter passphrase" });
    const field = prompt.getByLabel("Passphrase", { exact: true });
    await expect(field).toBeFocused({ timeout: 5_000 });
    await page.keyboard.type("Wrong-Horse-Battery-Staple-00!");
    await page.keyboard.press("Enter");

    await expect(field).toHaveAttribute("aria-invalid", "true", {
      timeout: 15_000,
    });
    await expect(field).toHaveAccessibleDescription(/Incorrect passphrase/);
    await expect(field).toBeEnabled();
    await expect(field).toBeFocused();

    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type(PASSPHRASE);
    const exported = page.waitForEvent("download");
    await page.keyboard.press("Enter");
    await exported;
    await expect(prompt).toBeHidden({ timeout: 5_000 });
    await expect(exportKey).toBeFocused();
  });

  test("Import a key from the keyboard", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(...privacyroomKeysHandlers(TEST_PORT, { initial: [] }));
    // Playwright intercepts the file chooser only once a listener exists; a
    // listener added right before the key press can miss the dialog.
    const chooser = page.waitForEvent("filechooser", { timeout: 25_000 });
    await page.goto(`${baseUrl}/profile/encryption`);

    const generateBtn = page.getByRole("button", {
      name: "Create key",
      exact: true,
    });
    await expect(generateBtn).toBeVisible({ timeout: 15_000 });
    await generateBtn.focus();
    await page.keyboard.press("Tab");
    const importKey = page.getByRole("button", {
      name: "Import key",
      exact: true,
    });
    await expect(importKey).toBeFocused();

    await page.keyboard.press("Enter");
    await chooser;
  });
});
