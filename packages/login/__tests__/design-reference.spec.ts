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
  capabilitiesHandler,
  settingsHandler,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import { thirdPartyProvidersHandler } from "@docspace/shared/__mocks__/handlers/people/thirdPartyProviders";

import { expect, test } from "./fixtures/base";

/**
 * Reference screenshots of the sign-in pages for the UI kit's design
 * system, not a test: the login package's half of
 * packages/client/__tests__/design-reference.spec.ts, which says why they
 * exist and how the UI kit copies them over.
 *
 * Each case saves one PNG under `__tests__/design-reference/` (gitignored),
 * named as the design system's Screenshots asset group names it. Opt-in:
 * it runs only with DESIGN_REFERENCE=1.
 *
 * Run it in Docker, where the fonts match production:
 *   docker-compose run --rm -T -e DESIGN_REFERENCE=1 tests-local \
 *     pnpm exec playwright test __tests__/design-reference.spec.ts
 */

const OUT_DIR = path.join(__dirname, "design-reference");

/** The size the design system's screenshots have always had. */
const VIEWPORT = { width: 1440, height: 900 };

test.skip(
  !process.env.DESIGN_REFERENCE,
  "Design reference screenshots run only with DESIGN_REFERENCE=1",
);

test.use({ viewport: VIEWPORT, timezoneId: "UTC", locale: "en-US" });

test.beforeAll(() => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
});

/** Saves the page as the design system names it, once fonts have settled. */
const capture = async (page: Page, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({
    path: path.join(OUT_DIR, name),
    animations: "disabled",
    caret: "hide",
  });
};

const WIZARD_URL = "/login/wizard";

test("01 Setup wizard, empty", async ({
  page,
  port,
  serverRequestInterceptor,
  baseUrl,
}) => {
  serverRequestInterceptor.use(settingsHandler(port, TypeSettings.Wizard));
  await page.goto(`${baseUrl}${WIZARD_URL}`);
  await expect(page.getByTestId("wizard_continue_button")).toBeVisible();

  await capture(page, "01-wizard-empty.png");
});

test("02 Setup wizard, filled in", async ({
  page,
  port,
  serverRequestInterceptor,
  baseUrl,
}) => {
  serverRequestInterceptor.use(settingsHandler(port, TypeSettings.Wizard));
  await page.goto(`${baseUrl}${WIZARD_URL}`);
  await page.fill("[name='wizard-email']", "emma.carter@example.com");
  await page
    .getByTestId("password-input")
    .getByTestId("text-input")
    .fill("Spring2026!team");
  await page.getByTestId("agree_terms_checkbox").click();
  // Take the focus off the last field, so no focus ring is in the picture.
  await page.mouse.click(VIEWPORT.width - 10, VIEWPORT.height - 10);

  await capture(page, "02-wizard-filled.png");
});

test("06 Sign-in page", async ({
  page,
  port,
  serverRequestInterceptor,
  baseUrl,
}) => {
  serverRequestInterceptor.use(
    capabilitiesHandler(port, true),
    thirdPartyProvidersHandler(port, true),
  );
  await page.goto(`${baseUrl}/login`);
  await expect(page.getByTestId("email-input")).toBeVisible();

  await capture(page, "06-login-page.png");
});
