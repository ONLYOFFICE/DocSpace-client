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
import { http } from "msw";

import {
  capabilitiesHandler,
  filesSettingsHandler,
  roomListHandler,
  rootHandler,
  selfActivationStatusHandler,
  settingsHandler,
  TypeRoomList,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import { successSelf } from "@docspace/shared/__mocks__/handlers/people/self";
import {
  API_PREFIX,
  BASE_URL,
  expectScreenshot,
} from "@docspace/shared/__mocks__/e2e";

import { expect, test, TEST_PORT } from "../fixtures/base";
import { fakePlugins, openWithPlugins } from "../helpers/plugins";

const INTERFACE_THEME_URL = "/profile/interface-theme";
const APPEARANCE_URL = "/portal-settings/customization/appearance";
const ROOMS_URL = "/rooms/shared/";

const CACHE_KEY = "pluginTheme";
const BASE_BACKGROUND = "rgb(255, 255, 255)";

const SEPIA = {
  background: "rgb(244, 236, 216)",
  sidebar: "rgb(234, 222, 194)",
  hover: "rgb(228, 214, 182)",
  control: "rgb(219, 202, 165)",
  divider: "rgb(214, 196, 158)",
  border: "rgb(190, 170, 130)",
  text: "rgb(67, 52, 34)",
  textSecondary: "rgb(124, 104, 78)",
  icon: "rgb(140, 118, 88)",
  muted: "rgb(170, 150, 118)",
};

const NIGHT_OWL = {
  background: "rgb(1, 22, 39)",
  sidebar: "rgb(11, 37, 58)",
  text: "rgb(214, 222, 235)",
};

type TFakeThemePlugin = {
  name: string;
  enabled?: boolean;
  personal?: boolean;
  themes: {
    key: string;
    label: string;
    base: "light" | "dark";
    palette: Record<string, string>;
  }[];
};

const sepiaPlugin = (overrides?: Partial<TFakeThemePlugin>) => ({
  name: "sepia",
  themes: [
    { key: "paper", label: "Sepia", base: "light" as const, palette: SEPIA },
  ],
  ...overrides,
});

const SEPIA_THEME = "sepia:paper";

const nightOwlPlugin = (overrides?: Partial<TFakeThemePlugin>) => ({
  name: "night-owl",
  themes: [
    { key: "owl", label: "Night owl", base: "dark" as const, palette: NIGHT_OWL },
  ],
  ...overrides,
});

const fakePluginSource = (plugin: TFakeThemePlugin) => `
const config = ${JSON.stringify(plugin)};

const themes = new Map(config.themes.map((theme) => [theme.key, theme]));

export default {
  status: "active",
  onLoadCallback: async () => {},
  updateStatus: () => {},
  getStatus: () => "active",
  setOnLoadCallback: () => {},
  themeItems: themes,
  addThemeItem: (item) => themes.set(item.key, item),
  getThemeItems: () => themes,
};
`;

const fakePluginHandlers = (plugins: TFakeThemePlugin[]) =>
  fakePlugins(plugins, "Theme", fakePluginSource);

const accountTheme = (stored: { theme: string; pluginTheme: string | null }) => [
  http.get(`${BASE_URL}:${TEST_PORT}/${API_PREFIX}/people/@self`, () =>
    Response.json({ response: { ...successSelf, ...stored } }),
  ),
  http.put(
    `${BASE_URL}:${TEST_PORT}/${API_PREFIX}/people/theme`,
    async ({ request }) => {
      const { Theme, PluginTheme } = (await request.json()) as {
        Theme: string;
        PluginTheme?: string;
      };

      stored.theme = Theme;
      stored.pluginTheme = PluginTheme || null;

      return Response.json({ response: stored });
    },
  ),
];

const palette = (page: Page) => page.locator("#plugin-theme-palette");

test.describe("Theme plugin scope", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      capabilitiesHandler(TEST_PORT, true),
      filesSettingsHandler(TEST_PORT),
      rootHandler(TEST_PORT),
      roomListHandler(TEST_PORT, TypeRoomList.IsDefault),
    );
  });

  test("The plugin's theme is a card on the interface theme page, drawn in its palette", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const plugins = [sepiaPlugin()];
    mockRequest.use(
      ...fakePluginHandlers(plugins),
      ...accountTheme({ theme: "Base", pluginTheme: null }),
    );

    await openWithPlugins(page, `${baseUrl}${INTERFACE_THEME_URL}`, plugins);

    const themes = page.getByTestId("profile-interface-theme");
    await expect(page.getByTestId("theme_plugin_0_radio_button")).toBeVisible();
    await expect(themes).toContainText("Sepia");

    await expect(themes.locator(".section").nth(2)).toHaveCSS(
      "background-color",
      SEPIA.background,
    );
    await expect(themes.locator(".section").nth(0)).toHaveCSS(
      "background-color",
      BASE_BACKGROUND,
    );
    await expect(palette(page)).toHaveCount(0);

    await expectScreenshot(page, [
      "desktop",
      "plugins-theme",
      "interface-theme-card.png",
    ]);
  });

  test("Choosing the plugin's theme saves it with its base and repaints the portal", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const plugins = [sepiaPlugin()];
    mockRequest.use(
      ...fakePluginHandlers(plugins),
      ...accountTheme({ theme: "Base", pluginTheme: null }),
    );

    await openWithPlugins(page, `${baseUrl}${INTERFACE_THEME_URL}`, plugins);

    const saved = page.waitForRequest(
      (r) => r.url().endsWith("/people/theme") && r.method() === "PUT",
    );
    await page.getByTestId("theme_plugin_0_radio_button").click();

    expect((await saved).postDataJSON()).toEqual({
      Theme: "Base",
      PluginTheme: SEPIA_THEME,
    });

    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      SEPIA.background,
    );
    await expect(palette(page)).toBeAttached();

    await openWithPlugins(page, `${baseUrl}${ROOMS_URL}`, plugins);

    await expect(page.getByTestId("table-body")).toBeVisible();
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      SEPIA.background,
    );

    await page.mouse.move(0, 0);

    await expectScreenshot(page, ["desktop", "plugins-theme", "rooms.png"]);
  });

  test("Appearance previews the theme of a portal plugin and not of a personal one", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const plugins = [nightOwlPlugin({ personal: true }), sepiaPlugin()];
    mockRequest.use(
      ...fakePluginHandlers(plugins),
      ...accountTheme({ theme: "Base", pluginTheme: null }),
    );

    await openWithPlugins(page, `${baseUrl}${APPEARANCE_URL}`, plugins);

    const sepiaTab = page.getByRole("tab", { name: "Sepia" });
    await expect(sepiaTab).toBeVisible();
    await expect(page.getByRole("tab", { name: "Night owl" })).toHaveCount(0);

    await sepiaTab.click();
    await expect(sepiaTab).toHaveAttribute("aria-selected", "true");

    await expect(page.getByRole("tabpanel").last().locator(".section")).toHaveCSS(
      "background-color",
      SEPIA.background,
    );
    await expect(palette(page)).toHaveCount(0);

    await page.mouse.move(0, 0);

    await expectScreenshot(page, [
      "desktop",
      "plugins-theme",
      "appearance-preview.png",
    ]);
  });

  test("A saved theme of a disabled plugin leaves the portal on its base theme", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const plugins = [sepiaPlugin({ enabled: false })];
    mockRequest.use(
      ...fakePluginHandlers(plugins),
      ...accountTheme({ theme: "Base", pluginTheme: SEPIA_THEME }),
    );

    await page.addInitScript(
      ([key, value]) => {
        if (window === window.top) localStorage.setItem(key, value);
      },
      [
        CACHE_KEY,
        JSON.stringify({
          variant: SEPIA_THEME,
          css: `.light { --background-color: ${SEPIA.background}; }`,
        }),
      ],
    );

    await openWithPlugins(page, `${baseUrl}${ROOMS_URL}`, plugins);

    await expect(page.getByTestId("table-body")).toBeVisible();
    await expect
      .poll(() => page.evaluate((key) => localStorage.getItem(key), CACHE_KEY))
      .toBeNull();
    await expect(palette(page)).toHaveCount(0);
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      BASE_BACKGROUND,
    );
  });
});
