// (c) Copyright Ascensio System SIA 2009-2026
//
// This program is a free software product.
// You can redistribute it and/or modify it under the terms
// of the GNU Affero General Public License (AGPL) version 3 as published by the Free Software
// Foundation. In accordance with Section 7(a) of the GNU AGPL its Section 15 shall be amended
// to the effect that Ascensio System SIA expressly excludes the warranty of non-infringement of
// any third-party rights.
//
// This program is distributed WITHOUT ANY WARRANTY, without even the implied warranty
// of MERCHANTABILITY or FITNESS FOR A PARTICULAR  PURPOSE. For details, see
// the GNU AGPL at: http://www.gnu.org/licenses/agpl-3.0.html
//
// You can contact Ascensio System SIA at Lubanas st. 125a-25, Riga, Latvia, EU, LV-1021.
//
// The  interactive user interfaces in modified source and object code versions of the Program must
// display Appropriate Legal Notices, as required under Section 5 of the GNU AGPL version 3.
//
// Pursuant to Section 7(b) of the License you must retain the original Product logo when
// distributing the program. Pursuant to Section 7(e) we decline to grant you any rights under
// trademark law for use of our trademarks.
//
// All the Product's GUI elements, including illustrations and icon sets, as well as technical writing
// content are licensed under the terms of the Creative Commons Attribution-ShareAlike 4.0
// International. See the License terms at http://creativecommons.org/licenses/by-sa/4.0/legalcode

import {
  filesSettingsHandler,
  mockModalDialogPlugin,
  mockProfileMenuPlugin,
  myDocumentsHandler,
  myHandler,
  rootHandler,
  selfActivationStatusHandler,
  settingsHandler,
  TypeSettings,
  webPluginsHandler,
  webPluginsListHandler,
} from "@docspace/shared/__mocks__/handlers";
import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";

import { TEST_PORT } from "../fixtures/base";
import { expect, test } from "../fixtures/shared-page";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const PLUGIN_REQUEST_URL = "**/plugins/profile-menu/plugin.js";
const MODAL_DIALOG_PLUGIN_REQUEST_URL =
  "**/plugins/modal-dialog-sample/plugin.js";

// Personal folder — app is fully authenticated here.
const PERSONAL_FOLDER_URL = "/rooms/personal/filter?folder=12764";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Click the profile avatar to open the profile dropdown menu. */
async function openProfileMenu(
  page: import("@playwright/test").Page,
): Promise<void> {
  const profileIconButton = page.getByTestId("profile_user_icon_button");
  await expect(profileIconButton).toBeVisible();
  await profileIconButton.click();
}

/** The data-testids from `ids` that the open menu shows, in menu order. */
async function menuOrder(
  page: import("@playwright/test").Page,
  ids: string[],
): Promise<string[]> {
  return page.evaluate((wanted) => {
    const found = [...document.querySelectorAll("[data-testid]")]
      .map((element) => element.getAttribute("data-testid"))
      .filter((id): id is string => !!id && wanted.includes(id));

    return [...new Set(found)];
  }, ids);
}

const portalHandlers = () => [
  rootHandler(TEST_PORT),
  filesSettingsHandler(TEST_PORT),
  settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
  selfActivationStatusHandler(TEST_PORT, null, false, true),
  myHandler(TEST_PORT, true),
  myDocumentsHandler(TEST_PORT, true),
];

// ─── Test suite ───────────────────────────────────────────────────────────────

test.describe("Profile Menu Sample Plugin", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      ...portalHandlers(),
      webPluginsHandler(TEST_PORT, "withProfileMenuPlugin"),
    );
  });

  // ── 1. Items visible ─────────────────────────────────────────────────────────

  test("Profile menu plugin items are visible after opening the menu", async ({
    page,
    baseUrl,
  }) => {
    const pluginLoaded = page.waitForResponse(PLUGIN_REQUEST_URL);
    await page.goto(`${baseUrl}${PERSONAL_FOLDER_URL}`);
    await pluginLoaded;

    await openProfileMenu(page);

    const accountInfoItem = page.getByTestId(
      "profile-menu-sample-account-info",
    );
    const quickHelpItem = page.getByTestId("profile-menu-sample-quick-help");

    await expect(accountInfoItem).toBeVisible();
    await expect(quickHelpItem).toBeVisible();

    const order = await menuOrder(page, [
      "user-menu-profile",
      "user-menu-hotkeys",
      "profile-menu-sample-account-info",
      "profile-menu-sample-quick-help",
      "user-menu-support",
      "user-menu-logout",
    ]);

    // Plugin items get a block of their own, above the chat and support block.
    expect(order).toEqual([
      "user-menu-profile",
      "user-menu-hotkeys",
      "profile-menu-sample-account-info",
      "profile-menu-sample-quick-help",
      "user-menu-support",
      "user-menu-logout",
    ]);

    await expectScreenshot(page, [
      "desktop",
      "plugins-profile-menu",
      "profile-menu_items.png",
    ]);
  });

  // ── 2. Account Info item click ────────────────────────────────────────────────

  test("Account Info item fires a success toast", async ({ page, baseUrl }) => {
    const pluginLoaded = page.waitForResponse(PLUGIN_REQUEST_URL);
    await page.goto(`${baseUrl}${PERSONAL_FOLDER_URL}`);
    await pluginLoaded;

    await openProfileMenu(page);

    await page.getByTestId("profile-menu-sample-account-info").click();

    const toast = page
      .getByTestId("toast-content")
      .filter({ hasText: "Account info requested!" });
    await expect(toast).toBeVisible();
    await expect(toast).toHaveAttribute("data-type", "success");
  });

  // ── 3. Quick Help item click ──────────────────────────────────────────────────

  test("Quick Help item fires an info toast", async ({ page, baseUrl }) => {
    const pluginLoaded = page.waitForResponse(PLUGIN_REQUEST_URL);
    await page.goto(`${baseUrl}${PERSONAL_FOLDER_URL}`);
    await pluginLoaded;

    await openProfileMenu(page);

    await page.getByTestId("profile-menu-sample-quick-help").click();

    const toast = page
      .getByTestId("toast-content")
      .filter({ hasText: "Quick help opened!" });
    await expect(toast).toBeVisible();
    await expect(toast).toHaveAttribute("data-type", "info");
  });
});

test.describe("Profile menu with three plugin entries", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      ...portalHandlers(),
      // Two entries from profile-menu and one from modal-dialog-sample.
      webPluginsListHandler(TEST_PORT, [
        mockProfileMenuPlugin,
        mockModalDialogPlugin,
      ]),
    );
  });

  test("Three entries fold into More options, which opens on click", async ({
    page,
    baseUrl,
  }) => {
    const pluginsLoaded = Promise.all([
      page.waitForResponse(PLUGIN_REQUEST_URL),
      page.waitForResponse(MODAL_DIALOG_PLUGIN_REQUEST_URL),
    ]);
    await page.goto(`${baseUrl}${PERSONAL_FOLDER_URL}`);
    await pluginsLoaded;

    await openProfileMenu(page);

    const moreOptions = page.getByTestId("user-menu-plugins");
    const accountInfoItem = page.getByTestId(
      "profile-menu-sample-account-info",
    );
    const quickHelpItem = page.getByTestId("profile-menu-sample-quick-help");
    const aboutItem = page.getByTestId("modal-dialog-sample-about");

    await expect(moreOptions).toBeVisible();
    await expect(moreOptions).toContainText("More options");
    await expect(accountInfoItem).toBeHidden();
    await expect(quickHelpItem).toBeHidden();
    await expect(aboutItem).toBeHidden();

    expect(
      await menuOrder(page, [
        "user-menu-hotkeys",
        "user-menu-plugins",
        "user-menu-support",
        "user-menu-logout",
      ]),
    ).toEqual([
      "user-menu-hotkeys",
      "user-menu-plugins",
      "user-menu-support",
      "user-menu-logout",
    ]);

    await expectScreenshot(page, [
      "desktop",
      "plugins-profile-menu",
      "profile-menu_more-options.png",
    ]);

    await moreOptions.click();

    await expect(accountInfoItem).toBeVisible();
    await expect(quickHelpItem).toBeVisible();
    await expect(aboutItem).toBeVisible();

    await expectScreenshot(page, [
      "desktop",
      "plugins-profile-menu",
      "profile-menu_more-options-open.png",
    ]);

    await accountInfoItem.click();

    const toast = page
      .getByTestId("toast-content")
      .filter({ hasText: "Account info requested!" });
    await expect(toast).toBeVisible();
    await expect(toast).toHaveAttribute("data-type", "success");
  });
});

/** At or below 600px the app is in its mobile layout (ui-kit/utils/device). */
const PHONE = { width: 428, height: 830 };

/**
 * On a phone the profile menu is the header's panel, a flat list that cannot
 * open a submenu, so a "More options" entry there would be a dead row. Every
 * plugin entry stays in the panel itself instead, in the same block above the
 * support entries.
 */
test.describe("Profile menu plugin entries on a phone", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      ...portalHandlers(),
      webPluginsListHandler(TEST_PORT, [
        mockProfileMenuPlugin,
        mockModalDialogPlugin,
      ]),
    );
  });

  test("Three entries stay in the panel, unfolded", async ({
    page,
    baseUrl,
  }) => {
    await page.setViewportSize(PHONE);

    const pluginsLoaded = Promise.all([
      page.waitForResponse(PLUGIN_REQUEST_URL),
      page.waitForResponse(MODAL_DIALOG_PLUGIN_REQUEST_URL),
    ]);
    await page.goto(`${baseUrl}${PERSONAL_FOLDER_URL}`);
    await pluginsLoaded;
    await expect(page.getByTestId("ai-chat-button")).toBeVisible();

    await page.getByTestId("avatar").first().click();

    const accountInfoItem = page.getByTestId(
      "profile-menu-sample-account-info",
    );
    const quickHelpItem = page.getByTestId("profile-menu-sample-quick-help");
    const aboutItem = page.getByTestId("modal-dialog-sample-about");

    await expect(accountInfoItem).toBeVisible();
    await expect(quickHelpItem).toBeVisible();
    await expect(aboutItem).toBeVisible();
    await expect(page.getByTestId("user-menu-plugins")).toHaveCount(0);

    expect(
      await menuOrder(page, [
        "user-menu-hotkeys",
        "profile-menu-sample-account-info",
        "profile-menu-sample-quick-help",
        "modal-dialog-sample-about",
        "user-menu-support",
      ]),
    ).toEqual([
      "user-menu-hotkeys",
      "modal-dialog-sample-about",
      "profile-menu-sample-account-info",
      "profile-menu-sample-quick-help",
      "user-menu-support",
    ]);

    await expectScreenshot(page, [
      "mobile",
      "plugins-profile-menu",
      "profile-menu_phone.png",
    ]);

    await accountInfoItem.click();

    const toast = page
      .getByTestId("toast-content")
      .filter({ hasText: "Account info requested!" });
    await expect(toast).toBeVisible();
    await expect(toast).toHaveAttribute("data-type", "success");
  });
});
