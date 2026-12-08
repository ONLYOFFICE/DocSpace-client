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

import { describe } from "node:test";
import type { Page } from "@playwright/test";

import {
  roomListHandler,
  roomListSearchUnauthorizedHandler,
  roomPrimaryLinkUnauthorizedHandler,
  selfUnauthorizedHandler,
  TypeRoomList,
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

const seedAuthCookie = (page: Page, baseUrl: string) =>
  page
    .context()
    .addCookies([{ name: "asc_auth_key", value: "e2e-test-token", url: baseUrl }]);

describe("Selectors without a session", () => {
  for (const path of ["/sdk/room-selector", "/sdk/file-selector"]) {
    test(`${path} shows Access denied and reports onNoAccess`, async ({
      page,
      baseUrl,
    }) => {
      await page.addInitScript(collectFrameMessages);

      await page.goto(`${baseUrl}${path}?theme=Base`);

      await expect(page.getByTestId("frame-access-denied")).toBeVisible();
      await expect(page.getByText("Access denied")).toBeVisible();
      await expect
        .poll(() => readFrameMessages(page))
        .toEqual(
          expect.arrayContaining([
            expect.stringContaining('"event":"onAppReady"'),
            expect.stringContaining('"event":"onNoAccess"'),
          ]),
        );
    });

    test(`${path} shows Access denied when the session cookie has expired`, async ({
      page,
      baseUrl,
      port,
      serverRequestInterceptor,
    }) => {
      serverRequestInterceptor.use(selfUnauthorizedHandler(port));
      await seedAuthCookie(page, baseUrl);

      await page.goto(`${baseUrl}${path}?theme=Base`);

      await expect(page.getByTestId("frame-access-denied")).toBeVisible();
    });
  }

  test("the room selector shows Access denied when the session ends before a search", async ({
    page,
    baseUrl,
    port,
    clientRequestInterceptor,
    serverRequestInterceptor,
  }) => {
    serverRequestInterceptor.use(roomListHandler(port, TypeRoomList.IsDefault));
    clientRequestInterceptor.use(roomListSearchUnauthorizedHandler(port));
    await seedAuthCookie(page, baseUrl);
    await page.addInitScript(collectFrameMessages);

    const logoutRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/authentication/logout"))
        logoutRequests.push(request.url());
    });

    await page.goto(`${baseUrl}/sdk/room-selector?theme=Base&search=true`);

    const search = page.getByPlaceholder("Search");
    await expect(search).toBeVisible();

    const searchResponse = page.waitForResponse((response) =>
      /\/files\/rooms\?.*filterValue=report/.test(response.url()),
    );
    await search.fill("report");
    expect((await searchResponse).status()).toBe(401);

    await expect(page.getByTestId("frame-access-denied")).toBeVisible();
    await expect(page).toHaveURL(/\/sdk\/room-selector/);
    await expect(page.getByText("Request failed")).toHaveCount(0);
    expect(logoutRequests).toEqual([]);

    const readEvents = async () =>
      (await readFrameMessages(page))
        .map((message) => JSON.parse(message).eventReturnData?.event)
        .filter(Boolean);

    await expect.poll(readEvents).toContain("onNoAccess");
    expect(
      (await readEvents()).filter((event) => event === "onAppReady"),
    ).toHaveLength(1);
  });

  test("the room selector shows Access denied when the session ends before a public room is picked", async ({
    page,
    baseUrl,
    port,
    clientRequestInterceptor,
    serverRequestInterceptor,
  }) => {
    serverRequestInterceptor.use(roomListHandler(port, TypeRoomList.IsDefault));
    clientRequestInterceptor.use(
      roomPrimaryLinkUnauthorizedHandler(port, 33),
      roomListHandler(port, TypeRoomList.IsDefault),
    );
    await seedAuthCookie(page, baseUrl);
    await page.addInitScript(collectFrameMessages);

    const logoutRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/authentication/logout"))
        logoutRequests.push(request.url());
    });

    await page.goto(`${baseUrl}/sdk/room-selector?theme=Base&acceptLabel=Pick`);

    await page.getByRole("option").first().click();

    const linkRequest = page.waitForRequest((request) =>
      request.url().includes("/files/rooms/33/link"),
    );
    await page.getByRole("button", { name: "Pick" }).click();
    await linkRequest;

    await expect(page.getByTestId("frame-access-denied")).toBeVisible();
    await expect(page).toHaveURL(/\/sdk\/room-selector/);
    expect(logoutRequests).toEqual([]);

    const readEvents = async () =>
      (await readFrameMessages(page))
        .map((message) => JSON.parse(message).eventReturnData?.event)
        .filter(Boolean);

    await expect.poll(readEvents).toContain("onNoAccess");
    const events = await readEvents();
    expect(events.filter((event) => event === "onAppReady")).toHaveLength(1);
    expect(events).not.toContain("onSelectCallback");
  });
});