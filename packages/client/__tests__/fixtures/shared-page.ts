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

import { http, passthrough } from "msw";
import {
  test as base,
  devices,
  BrowserContext,
  BrowserContextOptions,
  CDPSession,
  Page,
} from "@playwright/test";
import {
  PlaywrightWebSocketMock,
  WorkerFixture,
  BASE_URL,
} from "@docspace/shared/__mocks__/e2e";
import { allHandlers, forgetRoomsOfPort } from "@docspace/shared/__mocks__/handlers";
import { ARBITER_FLAG_KEY } from "@docspace/shared/utils/arbiter";

import { TEST_PORT } from "./base";

type TSharedPage = {
  context: BrowserContext;
  page: Page;
  session: CDPSession;
  mockRequest: WorkerFixture;
};

const DEFAULT_VIEWPORT = { width: 1440, height: 1024 };

const resetPage = async (
  { context, page, session, mockRequest }: TSharedPage,
  baseUrl: string,
  options: Pick<BrowserContextOptions, "viewport" | "colorScheme">,
) => {
  for (const other of context.pages()) if (other !== page) await other.close();

  if (page.url().startsWith("http"))
    await page.evaluate(() => window.sessionStorage.clear());
  await page.goto("about:blank");
  await mockRequest.start();

  await session.send("Storage.clearDataForOrigin", {
    origin: baseUrl,
    storageTypes: "all",
  });
  await context.clearCookies();

  const viewport =
    options.viewport === undefined ? DEFAULT_VIEWPORT : options.viewport;
  if (viewport) await page.setViewportSize(viewport);
  await page.emulateMedia({
    media: null,
    colorScheme: options.colorScheme ?? "light",
  });
  await page.mouse.move(0, 0);
};

export const test = base.extend<
  {
    shared: TSharedPage;
    page: Page;
    mockRequest: WorkerFixture;
    wsMock: PlaywrightWebSocketMock;
  },
  {
    baseUrl: string;
    sharedContextOptions: BrowserContextOptions;
    freshPage: boolean;
    openShared: (file: string) => Promise<TSharedPage>;
  }
>({
  baseUrl: [
    async ({}, use) => {
      await use(`${BASE_URL}:${TEST_PORT}`);
    },
    { scope: "worker", auto: true },
  ],
  sharedContextOptions: [{}, { scope: "worker", option: true }],
  freshPage: [true, { scope: "worker", option: true }],
  openShared: [
    async ({ browser, sharedContextOptions }, use) => {
      const state: { file?: string; shared?: TSharedPage } = {};

      await use(async (file) => {
        if (state.shared && state.file === file) return state.shared;
        await state.shared?.context.close();

        const context = await browser.newContext({
          ...devices["Desktop Chrome"],
          viewport: DEFAULT_VIEWPORT,
          ...sharedContextOptions,
        });
        await context.addInitScript((keys: string[]) => {
          for (const key of keys) window.localStorage.setItem(key, "true");
        }, [ARBITER_FLAG_KEY]);

        const page = await context.newPage();
        const session = await context.newCDPSession(page);
        const mockRequest = new WorkerFixture({
          page,
          initialHandlers: [
            ...allHandlers(TEST_PORT),
            http.get(/(\/client)?\/locales\/.*\.json(\?.*)?$/, () =>
              passthrough(),
            ),
          ],
        });
        await mockRequest.start();

        state.file = file;
        state.shared = { context, page, session, mockRequest };
        return state.shared;
      });

      await state.shared?.context.close();
    },
    { scope: "worker" },
  ],
  shared: async ({ openShared }, use, testInfo) => {
    await use(await openShared(testInfo.file));
  },
  context: async ({ shared }, use) => {
    await use(shared.context);
  },
  page: async ({ shared, freshPage, baseUrl, viewport, colorScheme }, use) => {
    if (freshPage) await resetPage(shared, baseUrl, { viewport, colorScheme });
    await use(shared.page);
  },
  wsMock: async ({ page }, use) => {
    await use(new PlaywrightWebSocketMock(page));
  },
  mockRequest: async ({ shared, page }, use) => {
    shared.mockRequest.resetHandlers();
    // The rooms the dropped handlers registered would otherwise stay listed by the batch and recovery routes.
    forgetRoomsOfPort(TEST_PORT);
    await use(shared.mockRequest);
  },
});

export const isAppLoaded = (page: Page, baseUrl: string) =>
  page.url().startsWith(baseUrl);

export const navigateInApp = async (page: Page, path: string) => {
  await page.evaluate((to) => {
    window.history.pushState({}, "", to);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
};

export { expect } from "@playwright/test";
