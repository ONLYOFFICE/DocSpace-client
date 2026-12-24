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

import type { Page } from "@playwright/test";
import { strToU8, zipSync } from "fflate";

import {
  capabilitiesHandler,
  filesSettingsHandler,
  MEMBER_PLUGIN_ADMIN_ID,
  MEMBER_PLUGIN_USER_ID,
  memberPluginDeleteHandler,
  memberPluginUpdateHandler,
  membersPluginsHandler,
  mockOwnPersonalPlugin,
  ownPersonalPluginsHandlers,
  personalPluginsSettings,
  selfActivationStatusHandler,
  settingsHandler,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";
import { TEST_PORT } from "../fixtures/base";
import { expect, test } from "../fixtures/shared-page";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const PLUGIN_SDK_URL = "/developer-tools/plugin-sdk";

const MEMBER_ROWS = '[data-testid^="user_plugin_"]';

const rowId = (userId: string, name: string) =>
  `user_plugin_${userId}_${name}`;

const ownRowId = (name: string) => `personal_plugin_${name}`;

const rowOrder = (page: Page) =>
  page
    .locator(MEMBER_ROWS)
    .evaluateAll((rows) => rows.map((row) => row.getAttribute("data-testid")));

const openPluginSdk = async (page: Page, baseUrl: string) => {
  await page.goto(`${baseUrl}${PLUGIN_SDK_URL}`);
  await expect(page.getByTestId("upload_plugin_button")).toBeVisible();
};

const pluginArchive = (name: string, version: string) => ({
  name: `${name}.zip`,
  mimeType: "application/zip",
  buffer: Buffer.from(
    zipSync({ "config.json": strToU8(JSON.stringify({ name, version })) }),
  ),
});

test.describe("Plugin SDK with personal plugins, as an administrator", () => {
  test.beforeEach(async ({ mockRequest }) => {
    mockRequest.use(
      settingsHandler(
        TEST_PORT,
        TypeSettings.AuthenticatedWithPlugins,
        personalPluginsSettings(true),
      ),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
      filesSettingsHandler(TEST_PORT),
      membersPluginsHandler(TEST_PORT),
    );
  });

  test("lists one's own plugins and the members' ones with their authors in one table", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(
      ...ownPersonalPluginsHandlers(TEST_PORT, [mockOwnPersonalPlugin]),
    );

    await openPluginSdk(page, baseUrl);

    const own = page.getByTestId(ownRowId(mockOwnPersonalPlugin.name));
    await expect(own).toBeVisible();
    await expect(own.getByText("(Me)")).toBeVisible();
    await expect(own.getByText("Personal", { exact: true })).toBeVisible();

    await expect(page.locator(MEMBER_ROWS)).toHaveCount(3);
    expect(await rowOrder(page)).toEqual([
      rowId(MEMBER_PLUGIN_ADMIN_ID, "editor-link"),
      rowId(MEMBER_PLUGIN_USER_ID, "task-tracker-links"),
      rowId(MEMBER_PLUGIN_USER_ID, "weather-now"),
    ]);

    const admins = page.getByTestId(
      rowId(MEMBER_PLUGIN_ADMIN_ID, "editor-link"),
    );
    const user = page.getByTestId(rowId(MEMBER_PLUGIN_USER_ID, "weather-now"));

    await expect(admins.getByText("(Me)")).toHaveCount(0);
    await expect(admins.getByTestId("member_avatar_admin")).toBeVisible();
    await expect(user.getByTestId("member_avatar_user")).toBeVisible();
    await expect(
      user.getByText("Smirnova Anna", { exact: true }),
    ).toBeVisible();

    await expectScreenshot(page, [
      "desktop",
      "plugins",
      "plugin-sdk-personal.png",
    ]);
  });

  test("sorts by the plugin name, and back on a second click", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(...ownPersonalPluginsHandlers(TEST_PORT));

    await openPluginSdk(page, baseUrl);
    await expect(page.locator(MEMBER_ROWS)).toHaveCount(3);

    const nameHeader = page
      .getByTestId("data-table-header")
      .getByText("Name", { exact: true });

    await nameHeader.click();

    await expect
      .poll(() => rowOrder(page))
      .toEqual([
        rowId(MEMBER_PLUGIN_USER_ID, "weather-now"),
        rowId(MEMBER_PLUGIN_USER_ID, "task-tracker-links"),
        rowId(MEMBER_PLUGIN_ADMIN_ID, "editor-link"),
      ]);

    await nameHeader.click();

    await expect
      .poll(() => rowOrder(page))
      .toEqual([
        rowId(MEMBER_PLUGIN_ADMIN_ID, "editor-link"),
        rowId(MEMBER_PLUGIN_USER_ID, "task-tracker-links"),
        rowId(MEMBER_PLUGIN_USER_ID, "weather-now"),
      ]);
  });

  test("shows the description column from the table settings and keeps the choice after a reload", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(...ownPersonalPluginsHandlers(TEST_PORT));

    await openPluginSdk(page, baseUrl);

    const weather = page.getByTestId(
      rowId(MEMBER_PLUGIN_USER_ID, "weather-now"),
    );
    const description = weather.getByText(
      "Shows the current weather in Riga from the profile menu.",
    );

    await expect(weather.getByText("2.1.0")).toBeVisible();
    await expect(description).toHaveCount(0);

    await page.getByTestId("data-table-settings-button").click();
    await page.getByTestId("data-table-settings-Description").click();
    await page.getByTestId("data-table-settings-Version").click();

    await expect(description).toBeVisible();
    await expect(weather.getByText("2.1.0")).toHaveCount(0);

    await page.reload();

    await expect(description).toBeVisible();
    await expect(weather.getByText("2.1.0")).toHaveCount(0);
  });

  test.describe("in a window too narrow for the columns", () => {
    test.use({ viewport: { width: 1040, height: 720 } });

    test("shows the author, the access and the version under the plugin's name and keeps the switch", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(...ownPersonalPluginsHandlers(TEST_PORT));

      await openPluginSdk(page, baseUrl);

      const weather = page.getByTestId(
        rowId(MEMBER_PLUGIN_USER_ID, "weather-now"),
      );

      await expect(
        weather.getByText("Smirnova Anna | Personal | 2.1.0"),
      ).toBeVisible();
      await expect(
        weather.getByTestId("enable_plugin_toggle_button"),
      ).toBeVisible();
      await expect(page.getByTestId("data-table-header-Author")).toHaveCount(0);

      await expectScreenshot(page, [
        "desktop",
        "plugins",
        "plugin-sdk-compact.png",
      ]);
    });
  });

  test("shows the description of a plugin when its name gets keyboard focus", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(...ownPersonalPluginsHandlers(TEST_PORT));

    await openPluginSdk(page, baseUrl);

    const title = page.getByTestId(
      `title_${rowId(MEMBER_PLUGIN_USER_ID, "weather-now")}`,
    );
    const description = page.getByText(
      "Shows the current weather in Riga from the profile menu.",
    );

    await expect(title).toBeVisible();
    await expect(description).toHaveCount(0);

    await title.focus();
    await expect(description).toBeVisible();

    await title.blur();
    await expect(description).toHaveCount(0);
  });

  test("switches a member's plugin off for that member", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(
      ...ownPersonalPluginsHandlers(TEST_PORT),
      memberPluginUpdateHandler(TEST_PORT),
    );

    await openPluginSdk(page, baseUrl);

    const toggle = page
      .getByTestId(rowId(MEMBER_PLUGIN_USER_ID, "weather-now"))
      .getByTestId("enable_plugin_toggle_button");
    const input = toggle.getByTestId("toggle-button-input");
    await expect(input).toBeChecked();

    const request = page.waitForRequest(
      (r) =>
        r.method() === "PUT" &&
        r
          .url()
          .endsWith(
            `/settings/personalwebplugins/plugins/${MEMBER_PLUGIN_USER_ID}/weather-now`,
          ),
    );
    await toggle.click();
    await page.getByTestId("confirm_toggle_plugin_button").click();

    expect((await request).postDataJSON()).toEqual({ enabled: false });
    await expect(input).not.toBeChecked();
  });

  test("offers no settings for a member's plugin and deletes it after a confirmation that names the plugin and the member", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(
      ...ownPersonalPluginsHandlers(TEST_PORT),
      memberPluginDeleteHandler(TEST_PORT),
    );

    await openPluginSdk(page, baseUrl);

    const row = page.getByTestId(rowId(MEMBER_PLUGIN_USER_ID, "weather-now"));
    await row.getByTestId("context-menu-button").first().click();

    await expect(page.getByTestId("plugin-info")).toBeVisible();
    await expect(page.getByTestId("plugin-settings")).toHaveCount(0);

    await page.getByTestId("plugin-delete").click();

    await expect(
      page.getByText(
        "The Weather now plugin will be deleted for Smirnova Anna together with its settings. It cannot be restored.",
      ),
    ).toBeVisible();

    await expectScreenshot(page, [
      "desktop",
      "plugins",
      "plugin-sdk-member-delete-dialog.png",
    ]);

    const request = page.waitForRequest(
      (r) =>
        r.method() === "DELETE" &&
        r
          .url()
          .endsWith(
            `/settings/personalwebplugins/plugins/${MEMBER_PLUGIN_USER_ID}/weather-now`,
          ),
    );
    await page.getByTestId("confirm_delete_plugin_button").click();
    await request;

    await expect(row).toHaveCount(0);
    await expect(page.locator(MEMBER_ROWS)).toHaveCount(2);
    await expect(page.getByText("Plugin deleted successfully")).toBeVisible();
  });

  test("uploads a plugin for oneself when Personal is chosen", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(...ownPersonalPluginsHandlers(TEST_PORT));

    await openPluginSdk(page, baseUrl);

    await page
      .getByTestId("upload_plugin_input")
      .setInputFiles(
        pluginArchive(mockOwnPersonalPlugin.name, mockOwnPersonalPlugin.version),
      );

    const dialog = page.getByTestId("plugin-upload-dialog");
    await expect(dialog.getByTestId("modal-dialog")).toBeVisible();
    await expect(dialog).toContainText(
      `Choose who can use the plugin ${mockOwnPersonalPlugin.name} (${mockOwnPersonalPlugin.version}).`,
    );
    await expect(dialog.getByRole("radio", { name: "Workspace" })).toBeChecked();

    await dialog.getByText("Personal", { exact: true }).click();
    await expect(dialog.getByRole("radio", { name: "Personal" })).toBeChecked();

    await expectScreenshot(page, [
      "desktop",
      "plugins",
      "plugin-sdk-upload-personal.png",
    ]);

    const upload = page.waitForRequest(
      (r) =>
        r.method() === "POST" &&
        r.url().endsWith("/settings/webplugins?personal=true"),
    );
    const bundle = page.waitForResponse(`**${mockOwnPersonalPlugin.url}`);

    await dialog.getByTestId("plugin_upload_confirm_button").click();

    await upload;
    await bundle;

    const own = page.getByTestId(ownRowId(mockOwnPersonalPlugin.name));
    await expect(own).toBeVisible();
    await expect(own.getByText(mockOwnPersonalPlugin.version)).toBeVisible();
    await expect(
      own
        .getByTestId("enable_plugin_toggle_button")
        .getByTestId("toggle-button-input"),
    ).toBeChecked();
  });

  test("deletes one's own plugin that a workspace plugin shadows for oneself alone", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const { name } = mockOwnPersonalPlugin;
    const workspaceCopy = {
      ...mockOwnPersonalPlugin,
      version: "2.0.0",
      personal: false,
    };

    mockRequest.use(
      ...ownPersonalPluginsHandlers(
        TEST_PORT,
        [mockOwnPersonalPlugin],
        [workspaceCopy],
      ),
    );

    await openPluginSdk(page, baseUrl);

    const own = page.getByTestId(ownRowId(name));
    await expect(own.getByTestId(`plugin_shadowed_${name}_icon`)).toBeVisible();
    await expect(
      own
        .getByTestId("enable_plugin_toggle_button")
        .getByTestId("toggle-button-input"),
    ).toBeDisabled();

    await own.getByTestId("context-menu-button").first().click();
    await page.getByTestId("plugin-delete").click();

    const deletion = page.waitForRequest(
      (r) =>
        r.method() === "DELETE" &&
        new URL(r.url()).pathname.endsWith(`/settings/webplugins/${name}`),
    );
    await page.getByTestId("confirm_delete_plugin_button").click();
    const request = await deletion;

    expect(new URL(request.url()).searchParams.get("personal")).toBe("true");
    await expect(own).toHaveCount(0);
    await expect(page.getByTestId(`plugin_${name}`)).toBeVisible();
  });
});

test.describe("Plugin SDK without personal plugins", () => {
  test("uploads for the workspace with no choice of access and reads no members' plugins", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    let membersRead = false;

    page.on("request", (r) => {
      if (r.url().includes("/settings/personalwebplugins/plugins"))
        membersRead = true;
    });

    mockRequest.use(
      settingsHandler(
        TEST_PORT,
        TypeSettings.AuthenticatedWithPlugins,
        personalPluginsSettings(false),
      ),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      filesSettingsHandler(TEST_PORT),
      ...ownPersonalPluginsHandlers(TEST_PORT),
      membersPluginsHandler(TEST_PORT),
    );

    await openPluginSdk(page, baseUrl);

    await expect(page.locator(MEMBER_ROWS)).toHaveCount(0);
    expect(membersRead).toBe(false);

    const upload = page.waitForRequest(
      (r) =>
        r.method() === "POST" && r.url().endsWith("/settings/webplugins"),
    );

    await page
      .getByTestId("upload_plugin_input")
      .setInputFiles(pluginArchive("workspace-notes", "1.0.0"));

    await upload;
    await expect(page.getByTestId("plugin-upload-dialog")).toHaveCount(0);
  });
});
