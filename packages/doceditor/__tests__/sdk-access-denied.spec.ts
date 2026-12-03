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

import {
  checkIsAuthenticatedHandler,
  filesSettingsHandler,
  filesSettingsUnauthorizedHandler,
  openEditFailedHandler,
} from "@docspace/shared/__mocks__/handlers";
import { expect, test } from "./fixtures/base";

type FrameMessagesWindow = Window & { __frameMessages?: string[] };

const collectFrameMessages = `
  window.__frameMessages = [];
  window.addEventListener("message", (e) => {
    if (typeof e.data === "string") window.__frameMessages.push(e.data);
  });
`;

const readFrameMessages = (page: Page) =>
  page.evaluate(() => (window as FrameMessagesWindow).__frameMessages ?? []);

test.describe("Editor in an SDK frame without access", () => {
  test("shows Access denied instead of the login page to a signed-out visitor", async ({
    page,
    serverRequestInterceptor,
    clientRequestInterceptor,
    port,
    baseUrl,
  }) => {
    serverRequestInterceptor.use(
      filesSettingsHandler(port),
      checkIsAuthenticatedHandler(port, false),
      openEditFailedHandler(port, "access-denied"),
    );
    clientRequestInterceptor.use(filesSettingsUnauthorizedHandler(port));
    await page.addInitScript(collectFrameMessages);

    const logoutRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/authentication/logout"))
        logoutRequests.push(request.url());
    });

    const settingsResponse = page.waitForResponse((response) =>
      response.url().includes("/files/settings"),
    );
    await page.goto(`${baseUrl}/doceditor?fileId=1&isSDK=true`);
    expect((await settingsResponse).status()).toBe(401);

    await expect(page.getByTestId("frame-access-denied")).toBeVisible();
    await expect(page.getByText("Access denied")).toBeVisible();
    await page.waitForTimeout(1000);
    expect(logoutRequests).toEqual([]);
    await expect(page).toHaveURL(/\/doceditor\?/);
    await expect
      .poll(() => readFrameMessages(page))
      .toEqual(
        expect.arrayContaining([
          expect.stringContaining('"event":"onAppReady"'),
          expect.stringContaining('"event":"onNoAccess"'),
        ]),
      );
  });

  test("shows Access denied to a signed-in user without rights to the file", async ({
    page,
    serverRequestInterceptor,
    port,
    baseUrl,
  }) => {
    serverRequestInterceptor.use(
      filesSettingsHandler(port),
      openEditFailedHandler(port, "access-denied"),
    );
    await page.addInitScript(collectFrameMessages);

    await page.goto(`${baseUrl}/doceditor?fileId=1&isSDK=true`);

    await expect(page.getByTestId("frame-access-denied")).toBeVisible();
    await expect
      .poll(() => readFrameMessages(page))
      .toEqual(
        expect.arrayContaining([
          expect.stringContaining('"event":"onNoAccess"'),
        ]),
      );
  });
});