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

import fs from "node:fs";
import path from "node:path";

import type { Page } from "@playwright/test";

import {
  filesSettingsHandler,
  freeQuotaHandler,
  myDocumentsHandler,
  myHandler,
  peopleListHandler,
  roomListHandler,
  rootHandler,
  selfActivationStatusHandler,
  selfByTypeHandler,
  settingsHandler,
  tariffHandler,
  TypeRoomList,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";

import { expect, test, TEST_PORT } from "./fixtures/base";

/**
 * Reference screenshots for the UI kit's design system, not a test.
 *
 * The design system that agents build mock-ups from carries pictures of the
 * product's screens. They used to be taken by hand on a live portal and went
 * stale. This spec takes them from the mocked client instead, so they follow
 * the product: re-run it and the pictures are current.
 *
 * It compares nothing and writes no baseline. Each case saves one PNG under
 * `__tests__/design-reference/` (gitignored), named as the design system's
 * Screenshots asset group names it, so the UI kit's sync script can copy the
 * folder over as it is. Opt-in: it runs only with DESIGN_REFERENCE=1, so the
 * regular suite and CI never take it.
 *
 * Every case shows the same portal: a standalone Community portal seen by its
 * owner, with a valid tariff and the clock pinned, so no "Subscription
 * expired" or SaaS-only entry leaks into a picture an agent will copy.
 *
 * Run it in Docker, where the fonts match production:
 *   docker-compose run --rm -T -e DESIGN_REFERENCE=1 tests-local \
 *     pnpm exec playwright test __tests__/design-reference.spec.ts
 */

const OUT_DIR = path.join(__dirname, "design-reference");

/** Between the mocks' expired and active tariff due dates, as the dashboard spec pins it. */
const FIXED_NOW = new Date("2026-02-10T12:00:00.000Z");

/** The size the design system's screenshots have always had. */
const VIEWPORT = { width: 1440, height: 900 };

const MY_DOCUMENTS_URL = "/rooms/personal/filter?folder=12764";
const ROOMS_URL = "/rooms/shared/";
const PEOPLE_URL = "/accounts/people";
const CUSTOMIZATION_URL = "/portal-settings/customization/general";

test.skip(
  !process.env.DESIGN_REFERENCE,
  "Design reference screenshots run only with DESIGN_REFERENCE=1",
);

test.use({ viewport: VIEWPORT, timezoneId: "UTC", locale: "en-US" });

test.beforeAll(() => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
});

test.beforeEach(async ({ page, mockRequest }) => {
  mockRequest.use(
    settingsHandler(TEST_PORT, TypeSettings.Authenticated),
    selfByTypeHandler(TEST_PORT, "owner", "en-US"),
    selfActivationStatusHandler(TEST_PORT, null, false, true),
    // Community edition: open source, paid up, nothing to renew.
    tariffHandler(TEST_PORT, true),
    freeQuotaHandler(TEST_PORT),
    rootHandler(TEST_PORT),
    filesSettingsHandler(TEST_PORT),
  );

  await page.clock.setSystemTime(FIXED_NOW);
});

/** Saves the page as the design system names it, once fonts have settled. */
const capture = async (page: Page, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  // As expectScreenshot does: fonts can still be painting on a slow machine.
  await page.waitForTimeout(500);
  await page.screenshot({
    path: path.join(OUT_DIR, name),
    animations: "disabled",
    caret: "hide",
  });
};

test("11 Files: My documents", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(
    myHandler(TEST_PORT, true),
    myDocumentsHandler(TEST_PORT, true),
  );
  // myDocumentsHandler answers `files/:id`, which matches `files/@root` too;
  // registered last, the root handler takes that request back.
  mockRequest.use(rootHandler(TEST_PORT));

  await page.goto(`${baseUrl}${MY_DOCUMENTS_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await capture(page, "11-files-my-documents.png");
});

test("12 Rooms list", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(roomListHandler(TEST_PORT, TypeRoomList.ContextMenu));

  await page.goto(`${baseUrl}${ROOMS_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await capture(page, "12-rooms-list.png");
});

test("30 People: members", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(peopleListHandler(TEST_PORT));

  await page.goto(`${baseUrl}${PEOPLE_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await capture(page, "30-people-members.png");
});

test("104 People: invite dialog", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(peopleListHandler(TEST_PORT));

  await page.goto(`${baseUrl}${PEOPLE_URL}`);
  await page.getByTestId("main-button").click();
  await page.getByTestId("collaborator").click();
  await expect(
    page.locator("#invite_panel_modal").getByTestId("modal-dialog"),
  ).toBeVisible();

  await capture(page, "104-people-invite-dialog.png");
});

test("40 Settings: customization, general", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}${CUSTOMIZATION_URL}`);
  await expect(page.getByTestId("general_tab")).toBeVisible();

  await capture(page, "40-settings-customization-general.png");
});
