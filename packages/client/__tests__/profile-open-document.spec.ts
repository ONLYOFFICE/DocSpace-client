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

import { devices, type Page } from "@playwright/test";
import {
  selfActivationStatusHandler,
  settingsHandler,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import { deepLinkHandler } from "@docspace/shared/__mocks__/handlers/settings/deepLink";
import { expectElementScreenshot } from "@docspace/shared/__mocks__/e2e";
import { DeepLinkType } from "@docspace/shared/enums";
import { expect, test, TEST_PORT } from "./fixtures/base";

// The profile lets a user pick how documents open on a phone (Bug 73753);
// the choice is stored on the server, in the user's files settings. The
// editor hands a document to the app only when the portal names the app in
// full, so without that the choice is not offered at all.

const APP = {
  androidPackageName: "com.onlyoffice.documents",
  url: "oodocuments://openfile",
  iosPackageId: "944896972",
};

const { defaultBrowserType: _browserType, ...phone } = devices["Pixel 5"];

test.describe("Profile: open documents on a phone", () => {
  test.use(phone);

  const openFileManagement = async (page: Page, baseUrl: string) => {
    await page.goto(`${baseUrl}/profile/file-management`);
    await expect(page.getByTestId("profile-file-management")).toBeVisible();
    await page.waitForLoadState("networkidle");
  };

  test("offers the choice when the portal names the mobile app", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated, { deepLink: APP }),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      deepLinkHandler(TEST_PORT, DeepLinkType.Choice),
    );

    await openFileManagement(page, baseUrl);

    const setting = page.getByTestId("profile-deep-link-setting");
    await expect(setting).toBeVisible();
    await expect(setting.getByTestId("profile_deep_link_choice")).toBeVisible();
    await expect(setting.getByTestId("profile_deep_link_app")).toBeVisible();
    await expect(setting.getByTestId("profile_deep_link_web")).toBeVisible();

    await expectElementScreenshot(page.getByTestId("profile-file-management"), [
      "mobile",
      "profile",
      "profile-open-document-app-configured.png",
    ]);
  });

  for (const [name, deepLink] of [
    ["no mobile app", { androidPackageName: "", url: "", iosPackageId: "" }],
    ["no app link", { ...APP, url: "" }],
  ] as const) {
    test(`hides the choice when the portal has ${name}`, async ({
      page,
      baseUrl,
      mockRequest,
    }) => {
      mockRequest.use(
        settingsHandler(TEST_PORT, TypeSettings.Authenticated, { deepLink }),
        selfActivationStatusHandler(TEST_PORT, null, false, true),
        deepLinkHandler(TEST_PORT, DeepLinkType.Choice),
      );

      const deepLinkRead = page.waitForResponse((response) =>
        response.url().includes("/api/2.0/settings/deeplink"),
      );
      await openFileManagement(page, baseUrl);
      await deepLinkRead;

      await expect(page.getByTestId("profile-deep-link-setting")).toHaveCount(0);

      if (name === "no mobile app")
        await expectElementScreenshot(
          page.getByTestId("profile-file-management"),
          ["mobile", "profile", "profile-open-document-app-not-configured.png"],
        );
    });
  }
});
