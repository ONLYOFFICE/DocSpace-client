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

import type { Page } from "@playwright/test";

import {
  filesSettingsHandler,
  selfActivationStatusHandler,
  selfHandlerWithCulture,
  settingsHandler,
  TypeSettings,
  updateUserCultureHandler,
  webPluginsHandler,
} from "@docspace/shared/__mocks__/handlers";
import {
  expectScreenshot,
  type WorkerFixture,
} from "@docspace/shared/__mocks__/e2e";
import { TEST_PORT } from "../fixtures/base";
import { expect, test } from "../fixtures/shared-page";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const PLUGIN_NAME = "locale-sample";
const PLUGIN_TESTID = `plugin_${PLUGIN_NAME}`;
const PLUGIN_SDK_URL = "/developer-tools/plugin-sdk";
const INTEGRATION_PLUGINS_URL = "/portal-settings/integration/plugins";
const EN_DESCRIPTION = "Sample plugin demonstrating plugin localization";
const AZ_DESCRIPTION = "Plagin lokalizasiyasını nümayiş etdirən nümunə plagin";
const PROFILE_URL = "/portal-settings/profile/login";

const switchLanguage = async (
  page: Page,
  mockRequest: WorkerFixture,
  baseUrl: string,
  culture: string,
) => {
  await page.goto(`${baseUrl}${PROFILE_URL}`);

  const languageSelector = page.getByTestId("language_combo_box").first();
  await expect(languageSelector).toBeVisible();
  await languageSelector.click();

  mockRequest.use(
    updateUserCultureHandler(TEST_PORT, culture),
    selfHandlerWithCulture(TEST_PORT, culture),
  );

  await page.getByTestId(`drop_down_item_${culture}`).first().click();

  await page.context().addCookies([
    {
      name: "asc_language",
      value: culture,
      domain: "localhost",
      path: "/",
    },
  ]);
};

/** Opens the Plugin SDK page and returns the row of the sample plugin. */
const openPluginRow = async (page: Page, baseUrl: string) => {
  await page.goto(`${baseUrl}${PLUGIN_SDK_URL}`);

  const plugin = page.getByTestId(PLUGIN_TESTID);
  await expect(plugin).toBeVisible({ timeout: 15_000 });
  await page.mouse.move(0, 0);

  return plugin;
};

/** Opens the information about the sample plugin from its row menu. */
const openPluginInfo = async (page: Page, baseUrl: string) => {
  const plugin = await openPluginRow(page, baseUrl);

  await plugin.getByTestId("context-menu-button").first().click();
  await page.getByTestId("plugin-info").click();

  const info = page.getByTestId("plugin-info-dialog");
  await expect(info.getByTestId("modal-dialog")).toBeVisible();

  return info;
};

/** Hides the modification date, which changes from run to run. */
const hideModifiedDate = (page: Page) =>
  page.evaluate(() => {
    const date = document.querySelector(
      "[data-testid='plugin_info_modified']",
    ) as HTMLDivElement | null;

    if (date) date.style.visibility = "hidden";
  });

test.describe("Locale Sample Plugin — plugin metadata localization", () => {
  test.beforeEach(async ({ mockRequest }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
      filesSettingsHandler(TEST_PORT),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      webPluginsHandler(TEST_PORT, "withLocaleSample"),
    );
  });

  // ── 1. Default locale (en-US) ──────────────────────────────────────────────

  test("should display the plugin name in English by default", async ({
    page,
    baseUrl,
  }) => {
    const plugin = await openPluginRow(page, baseUrl);

    await expect(plugin.getByTestId(`title_${PLUGIN_TESTID}`)).toHaveText(
      PLUGIN_NAME,
    );
  });

  test("should display the English description in the plugin information by default", async ({
    page,
    baseUrl,
  }) => {
    const info = await openPluginInfo(page, baseUrl);

    await expect(info.getByTestId("plugin_info_description")).toHaveText(
      EN_DESCRIPTION,
    );
  });

  // ── 2. Azerbaijani locale ──────────────────────────────────────────────────

  test("should display the translated name for az locale", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    await switchLanguage(page, mockRequest, baseUrl, "az");

    const plugin = await openPluginRow(page, baseUrl);

    await expect(plugin.getByTestId(`title_${PLUGIN_TESTID}`)).toHaveText(
      "Lokal nümunəsi",
    );

    await expectScreenshot(page, [
      "desktop",
      "plugins-locale",
      "plugins-locale-az.png",
    ]);
  });

  test("should display the az description in the plugin information", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    await switchLanguage(page, mockRequest, baseUrl, "az");

    const info = await openPluginInfo(page, baseUrl);

    await expect(info.getByTestId("plugin_info_description")).toHaveText(
      AZ_DESCRIPTION,
    );

    await hideModifiedDate(page);

    await expectScreenshot(page, [
      "desktop",
      "plugins-locale",
      "plugins-locale-az-info.png",
    ]);
  });

  // ── 3. Fallback locale ─────────────────────────────────────────────────────

  test("should fall back to the English name for an unsupported locale", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    // Latvian is not supported by the plugin
    await switchLanguage(page, mockRequest, baseUrl, "lv");

    const plugin = await openPluginRow(page, baseUrl);

    await expect(plugin.getByTestId(`title_${PLUGIN_TESTID}`)).toHaveText(
      PLUGIN_NAME,
    );

    await expectScreenshot(page, [
      "desktop",
      "plugins-locale",
      "plugins-locale-fallback-en.png",
    ]);
  });

  test("should fall back to the English description in the plugin information for an unsupported locale", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    await switchLanguage(page, mockRequest, baseUrl, "lv");

    const info = await openPluginInfo(page, baseUrl);

    await expect(info.getByTestId("plugin_info_description")).toHaveText(
      EN_DESCRIPTION,
    );

    await hideModifiedDate(page);

    await expectScreenshot(page, [
      "desktop",
      "plugins-locale",
      "plugins-locale-fallback-en-info.png",
    ]);
  });
});

test.describe("Locale Sample Plugin — system plugin localization", () => {
  test.beforeEach(async ({ mockRequest }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
      filesSettingsHandler(TEST_PORT),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      webPluginsHandler(TEST_PORT, "withSystemLocaleSample"),
    );
  });

  test("should display the translated name and description for az locale", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    await switchLanguage(page, mockRequest, baseUrl, "az");

    const info = await openPluginInfo(page, baseUrl);

    await expect(info.getByTestId("plugin_info_description")).toHaveText(
      AZ_DESCRIPTION,
    );
    await expect(
      info.getByTestId("plugin_info_go_to_repo_button"),
    ).toBeVisible();
    await expect(
      page.getByTestId(PLUGIN_TESTID).getByTestId(`title_${PLUGIN_TESTID}`),
    ).toHaveText("Lokal nümunəsi");
  });

  test("should fall back to the English name and description for an unsupported locale", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    await switchLanguage(page, mockRequest, baseUrl, "lv");

    const info = await openPluginInfo(page, baseUrl);

    await expect(info.getByTestId("plugin_info_description")).toHaveText(
      EN_DESCRIPTION,
    );
    await expect(
      page.getByTestId(PLUGIN_TESTID).getByTestId(`title_${PLUGIN_TESTID}`),
    ).toHaveText(PLUGIN_NAME);
  });

  test("should display the translated sample card on the Integration plugins tab for az locale", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    await switchLanguage(page, mockRequest, baseUrl, "az");

    await page.goto(`${baseUrl}${INTEGRATION_PLUGINS_URL}`);

    const sample = page.getByTestId(`plugin_sample_${PLUGIN_NAME}`);
    await expect(
      sample.getByTestId(`${PLUGIN_NAME}_go_to_repo_button`),
    ).toBeVisible();
    await expect(
      sample.getByText("Lokal nümunəsi", { exact: true }),
    ).toBeVisible();
    await expect(sample.getByText(AZ_DESCRIPTION)).toBeVisible();
    await expect(sample.getByText(EN_DESCRIPTION)).toHaveCount(0);

    await expectScreenshot(page, [
      "desktop",
      "plugins-locale",
      "plugin-sdk-locale-az.png",
    ]);
  });

  test("should fall back to the English sample card on the Integration plugins tab for an unsupported locale", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    await switchLanguage(page, mockRequest, baseUrl, "lv");

    await page.goto(`${baseUrl}${INTEGRATION_PLUGINS_URL}`);

    const sample = page.getByTestId(`plugin_sample_${PLUGIN_NAME}`);
    await expect(
      sample.getByTestId(`${PLUGIN_NAME}_go_to_repo_button`),
    ).toBeVisible();
    await expect(sample.getByText(PLUGIN_NAME, { exact: true })).toBeVisible();
    await expect(sample.getByText(EN_DESCRIPTION)).toBeVisible();

    await expectScreenshot(page, [
      "desktop",
      "plugins-locale",
      "plugin-sdk-locale-fallback-en.png",
    ]);
  });
});
