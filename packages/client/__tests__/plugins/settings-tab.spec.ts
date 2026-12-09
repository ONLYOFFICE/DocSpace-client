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
  settingsHandler,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import { tfaAppSettingsHandler } from "@docspace/shared/__mocks__/handlers/settings/tfaAppSettings";

import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";

import { expect, test, TEST_PORT } from "../fixtures/base";
import { fakePlugins, openWithPlugins } from "../helpers/plugins";

const SECURITY_URL = "/portal-settings/security";

type TFakeSettingsTabPlugin = {
  name: string;
  key: string;
  section?: string;
  access?: { usersTypes?: string[]; users?: string[]; groups?: string[] };
};

const fakePluginSource = (plugin: TFakeSettingsTabPlugin) => `
import { jsx } from "react/jsx-runtime";
import { Text } from "@onlyoffice/apps-ui-kit";

const config = ${JSON.stringify(plugin)};

const RulesTab = () =>
  jsx("div", {
    id: config.name + "-tab",
    children: jsx(Text, { children: "Three rules check every upload." }),
  });

const tabs = new Map([
  [config.key, { key: config.key, label: "DLP", section: config.section ?? "Security", component: RulesTab, ...config.access }],
]);

export default {
  status: "active",
  onLoadCallback: async () => {},
  updateStatus: () => {},
  getStatus: () => "active",
  setOnLoadCallback: () => {},
  settingsTabItems: tabs,
  addSettingsTabItem: (item) => tabs.set(item.key, item),
  getSettingsTabItems: () => tabs,
  updateSettingsTabItem: (item) => tabs.set(item.key, item),
};
`;

const fakePluginHandlers = (plugins: TFakeSettingsTabPlugin[]) =>
  fakePlugins(plugins, "SettingsTab", fakePluginSource);

const tab = (page: Page, name: string) => page.getByRole("tab", { name });

const sectionHeader = (page: Page) =>
  page.locator(".settings-section_header .header");

test.describe("Settings tab plugin scope", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
      tfaAppSettingsHandler(TEST_PORT, false),
    );
  });

  test("The plugin's tab follows the section's own tabs, opens at its own address and fills the page under the tab bar", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const plugins = [{ name: "dlp", key: "dlp-rules" }];
    mockRequest.use(...fakePluginHandlers(plugins));

    await openWithPlugins(page, `${baseUrl}${SECURITY_URL}/access-portal`, plugins);

    await expect(page.getByRole("tab").last()).toHaveText("DLP");

    await tab(page, "DLP").click();
    await page.waitForURL(`**${SECURITY_URL}/p/dlp-rules`);

    const content = page.locator("#dlp-tab");
    await expect(content).toContainText("Three rules check every upload.");
    await expect(sectionHeader(page)).toHaveText("Security");

    const contentBox = await content.boundingBox();
    const bodyBox = await page.locator(".tabs-body").boundingBox();
    const headerBox = await sectionHeader(page).boundingBox();

    if (!contentBox || !bodyBox || !headerBox)
      throw new Error("The tab is not laid out");

    expect(contentBox.width).toBeCloseTo(bodyBox.width, 0);

    await page.mouse.move(0, 0);

    await expectScreenshot(
      page,
      ["desktop", "plugins-settings-tab", "settings-tab.png"],
      {
        clip: {
          x: headerBox.x,
          y: headerBox.y,
          width: 1000,
          height: contentBox.y + contentBox.height + 16 - headerBox.y,
        },
      },
    );
  });

  test("A link straight to the plugin's tab opens it, even when its key holds a portal tab's name", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const plugins = [{ name: "dlp", key: "login-history-export" }];
    mockRequest.use(...fakePluginHandlers(plugins));

    await openWithPlugins(
      page,
      `${baseUrl}${SECURITY_URL}/p/login-history-export`,
      plugins,
    );

    await expect(page.locator("#dlp-tab")).toBeVisible();
    await expect(tab(page, "DLP")).toHaveAttribute("aria-selected", "true");
    await expect(sectionHeader(page)).toHaveText("Security");
  });

  test("A plugin tab address no plugin owns sends the user to the section's first tab", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const plugins = [{ name: "dlp", key: "dlp-rules" }];
    mockRequest.use(...fakePluginHandlers(plugins));

    await openWithPlugins(page, `${baseUrl}${SECURITY_URL}/p/no-such-tab`, plugins);

    await page.waitForURL(`**${SECURITY_URL}/access-portal`);
  });

  test("A tab shows only in its own section and only to the people its filters let in", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const plugins = [
      { name: "crm", key: "crm-sync", section: "Integration" },
      {
        name: "dlp",
        key: "dlp-rules",
        access: { users: ["someone-else"], groups: [] },
      },
    ];
    mockRequest.use(...fakePluginHandlers(plugins));

    await openWithPlugins(page, `${baseUrl}${SECURITY_URL}/access-portal`, plugins);

    await expect(tab(page, "Access")).toBeVisible();
    await expect(tab(page, "DLP")).toHaveCount(0);
  });
});
