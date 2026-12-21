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

import { http } from "msw";

import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures/shared-page";
import {
  apiUrl,
  balanceHandler,
  jsonResponse,
  PAID_NOW,
  useSaasBilling,
  walletServicesHandler,
} from "./helpers/billing";

test.use({
  sharedContextOptions: { locale: "en-US", timezoneId: "UTC" },
  freshPage: true,
});
test.describe.configure({ mode: "default" });

const BACKUP_ROUTE = "/portal-settings/backup/data-backup";
const DEPOSIT_PATH = "portal/payment/deposit";
const FIRST_RENDER = { timeout: 15000 };

const DECLINED =
  "Your payment was declined and the wallet was not topped up. Check your payment method and try again.";
const UNCONFIRMED =
  "We could not confirm your payment. Check your wallet balance before topping up again.";

// The billing service failed or did not answer: the charge may have gone through.
const billingFailed = () =>
  new Response(JSON.stringify({ error: { message: "Billing failed" } }), {
    status: 402,
    headers: { "Content-Type": "application/json" },
  });

// The plan gives two free backups a month; with both used the next one is paid.
const backupsCountHandler = (count: number) =>
  http.get(apiUrl("backup/getbackupscount"), () => jsonResponse(count));

const trackRequests = (page: Page, method: string, path: string) => {
  const bodies: string[] = [];

  page.on("request", (request) => {
    if (
      request.method() === method &&
      new URL(request.url()).pathname.endsWith(`/${path}`)
    )
      bodies.push(request.postData() ?? "");
  });

  return bodies;
};

const topUpAndCopyButton = (page: Page) =>
  page.getByRole("button", { name: "Top up & Make copy", exact: true });

const shot = (name: string) => ["desktop", "backup", name];

// The toast is photographed hovered, which pauses its dismissal, and with
// animations allowed: disabled animations rewind its slide-in off screen.
const expectToastScreenshot = async (page: Page, name: string) => {
  await page.getByTestId("toast-content").hover();
  await expectScreenshot(page, shot(name), { animations: "allow" });
};

test.describe("Paid backup top-up", () => {
  test.beforeEach(async ({ mockRequest, page }) => {
    useSaasBilling(mockRequest);
    mockRequest.use(
      ...walletServicesHandler(["backup"]),
      backupsCountHandler(2),
      balanceHandler(0.5),
    );
    await page.clock.setSystemTime(PAID_NOW);
  });

  test("a declined payment creates no copy and names the decline", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(http.post(apiUrl(DEPOSIT_PATH), () => jsonResponse(false)));
    const deposits = trackRequests(page, "POST", DEPOSIT_PATH);
    const backups = trackRequests(page, "POST", "portal/startbackup");

    await page.goto(`${baseUrl}${BACKUP_ROUTE}`);
    await expect(topUpAndCopyButton(page)).toBeVisible(FIRST_RENDER);
    await topUpAndCopyButton(page).click();

    await expect(page.getByTestId("toast-content")).toContainText(DECLINED);
    expect(deposits).toHaveLength(1);
    expect(backups).toHaveLength(0);
    await expect(topUpAndCopyButton(page)).toBeEnabled();

    await expectToastScreenshot(page, "top-up-declined.png");
  });

  test("a payment nobody confirmed creates no copy and asks to check the balance", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(http.post(apiUrl(DEPOSIT_PATH), () => billingFailed()));
    const deposits = trackRequests(page, "POST", DEPOSIT_PATH);
    const backups = trackRequests(page, "POST", "portal/startbackup");

    await page.goto(`${baseUrl}${BACKUP_ROUTE}`);
    await expect(topUpAndCopyButton(page)).toBeVisible(FIRST_RENDER);
    await topUpAndCopyButton(page).click();

    await expect(page.getByTestId("toast-content")).toContainText(UNCONFIRMED);
    expect(deposits).toHaveLength(1);
    expect(backups).toHaveLength(0);
    await expect(topUpAndCopyButton(page)).toBeEnabled();

    await expectToastScreenshot(page, "top-up-unconfirmed.png");
  });
});
