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
  filesSettingsHandler,
  selfActivationStatusHandler,
  settingsHandler,
  TypeSettings,
  webPluginsAddHandler,
  webPluginsHandler,
  webPluginsTestBundleHandler,
  webPluginsUpdateHandler,
} from "@docspace/shared/__mocks__/handlers";
import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";
import { TEST_PORT } from "../fixtures/base";
import { expect, test } from "../fixtures/shared-page";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const PLUGIN_SDK_URL = "/developer-tools/plugin-sdk";
const INTEGRATION_PLUGINS_URL = "/portal-settings/integration/plugins";

test.describe("Plugins", () => {
  test.beforeEach(async ({ mockRequest }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
      filesSettingsHandler(TEST_PORT),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      webPluginsTestBundleHandler(TEST_PORT),
    );
  });

  test("should show the upload and no list while no plugin is installed", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(webPluginsHandler(TEST_PORT));

    await page.goto(`${baseUrl}${PLUGIN_SDK_URL}`);

    await expect(page.getByTestId("upload_plugin_button")).toBeVisible();
    await expect(page.locator('[data-testid^="plugin_test-plugin"]')).toHaveCount(
      0,
    );

    await expectScreenshot(page, ["desktop", "plugins", "plugin-sdk-empty.png"]);
  });

  test("should display plugins list with data", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(webPluginsHandler(TEST_PORT, "withData"));

    await page.goto(`${baseUrl}${PLUGIN_SDK_URL}`);

    await expect(page.getByTestId("upload_plugin_button")).toBeVisible();

    const pluginsList = page.locator('[data-testid^="plugin_test-plugin"]');
    await expect(pluginsList).toHaveCount(2);

    const plugin1 = page.getByTestId("plugin_test-plugin-one");
    await expect(plugin1).toBeVisible();
    await expect(plugin1.getByTestId("title_plugin_test-plugin-one")).toHaveText(
      "test-plugin-one",
    );
    await expect(plugin1.getByText("1.1.0")).toBeVisible();
    await expect(plugin1.getByText("Workspace")).toBeVisible();

    const plugin3 = page.getByTestId("plugin_test-plugin-three");
    await expect(plugin3).toBeVisible();
    await expect(plugin3.getByText("1.3.0")).toBeVisible();

    await expectScreenshot(page, ["desktop", "plugins", "plugin-sdk-list.png"]);
  });

  test("should upload a .zip plugin when upload is enabled", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(webPluginsHandler(TEST_PORT, "withData"));

    await page.goto(`${baseUrl}${PLUGIN_SDK_URL}`);

    await expect(page.getByTestId("upload_plugin_button")).toBeVisible();

    const pluginsListBefore = page.locator(
      '[data-testid^="plugin_test-plugin"]',
    );
    await expect(pluginsListBefore).toHaveCount(2);

    mockRequest.use(webPluginsAddHandler(TEST_PORT));

    await page.getByTestId("upload_plugin_input").setInputFiles({
      name: "dummy.zip",
      mimeType: "application/zip",
      buffer: Buffer.from("dummy zip data"),
    });

    const pluginsListAfter = page.locator(
      '[data-testid^="plugin_test-plugin"]',
    );
    await expect(pluginsListAfter).toHaveCount(3);

    const plugin2 = page.getByTestId("plugin_test-plugin-two");
    await expect(plugin2).toBeVisible();
  });

  test("should toggle plugin enabled state", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(webPluginsHandler(TEST_PORT, "withData"));

    await page.goto(`${baseUrl}${PLUGIN_SDK_URL}`);

    await expect(page.getByTestId("upload_plugin_button")).toBeVisible();

    const plugin1 = page.getByTestId("plugin_test-plugin-one");
    await expect(plugin1).toBeVisible();

    const toggleSwitch = plugin1.getByTestId("enable_plugin_toggle_button");
    await expect(toggleSwitch).toBeVisible();

    const toggleSwitchInput = toggleSwitch.getByTestId("toggle-button-input");
    await expect(toggleSwitchInput).toBeChecked();

    mockRequest.use(webPluginsUpdateHandler(TEST_PORT));

    await toggleSwitch.click();
    await page.getByTestId("confirm_toggle_plugin_button").click();

    await expect(toggleSwitchInput).not.toBeChecked();

    await toggleSwitch.click();
    await page.getByTestId("confirm_toggle_plugin_button").click();

    await expect(toggleSwitchInput).toBeChecked();
  });

  test("should delete plugin successfully", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(webPluginsHandler(TEST_PORT, "withData"));

    await page.goto(`${baseUrl}${PLUGIN_SDK_URL}`);

    await expect(page.getByTestId("upload_plugin_button")).toBeVisible();

    const pluginsListBefore = page.locator(
      '[data-testid^="plugin_test-plugin"]',
    );
    await expect(pluginsListBefore).toHaveCount(2);

    const plugin3 = page.getByTestId("plugin_test-plugin-three");
    await expect(plugin3).toBeVisible();

    await plugin3.getByTestId("context-menu-button").first().click();
    await page.getByTestId("plugin-delete").click();

    const confirmDeleteButton = page.getByTestId(
      "confirm_delete_plugin_button",
    );

    await expect(confirmDeleteButton).toBeVisible();
    await confirmDeleteButton.click();

    const pluginsListAfter = page.locator(
      '[data-testid^="plugin_test-plugin"]',
    );
    await expect(pluginsListAfter).toHaveCount(1);
    await expect(plugin3).not.toBeVisible();
  });

  test("should show the information about a plugin apart from its settings", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(webPluginsHandler(TEST_PORT, "withData"));

    await page.goto(`${baseUrl}${PLUGIN_SDK_URL}`);

    const plugin1 = page.getByTestId("plugin_test-plugin-one");
    await expect(plugin1).toBeVisible();

    await plugin1.getByTestId("context-menu-button").first().click();

    await expect(page.getByTestId("plugin-info")).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "View source" })).toHaveCount(
      0,
    );

    await page.getByTestId("plugin-info").click();

    const info = page.getByTestId("plugin-info-dialog");
    await expect(info.getByTestId("modal-dialog")).toBeVisible();
    await expect(info.getByTestId("plugin_info_version")).toContainText(
      "1.1.0",
    );
    await expect(info.getByTestId("plugin_info_access")).toHaveText(
      "Workspace",
    );

    await expectScreenshot(page, ["desktop", "plugins", "plugin-sdk-info.png"]);
  });

  test("should keep the plugin samples on the Integration tab with a link to the Plugin SDK", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(webPluginsHandler(TEST_PORT, "withSystemLocaleSample"));

    await page.goto(`${baseUrl}${INTEGRATION_PLUGINS_URL}`);

    await expect(
      page.getByTestId("locale-sample_go_to_repo_button"),
    ).toBeVisible();
    await expect(page.getByTestId("upload_plugin_button")).toHaveCount(0);

    await expectScreenshot(page, [
      "desktop",
      "plugins",
      "integration-plugin-samples.png",
    ]);

    await page.getByTestId("plugin_sdk_page_button").click();

    await expect(page).toHaveURL(new RegExp(`${PLUGIN_SDK_URL}$`));
    await expect(page.getByTestId("plugin_locale-sample")).toBeVisible();
  });
});
