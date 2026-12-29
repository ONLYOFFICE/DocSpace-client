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

import type { Page } from "@playwright/test";
import type { WorkerFixture } from "@docspace/shared/__mocks__/e2e";
import {
  DOCS_CONNECT_FROZEN_NOW,
  docsConnectHandlers,
  docsConnectWalletServicesSuccess,
  PATH_CALCULATE_WALLET,
  PATH_UPDATE_WALLET,
} from "@docspace/shared/__mocks__/handlers";
import type { DocsConnectPreset } from "@docspace/shared/__mocks__/handlers";

import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";
import {
  apiUrl,
  jsonResponse,
  PAID_NOW,
  topUpButton,
  useSaasBilling,
  WALLET_SERVICES,
  WALLET_SERVICES_PATH,
  WALLET_SERVICE_PATH,
} from "./helpers/billing";

test.use({
  sharedContextOptions: { locale: "en-US", timezoneId: "UTC" },
  freshPage: true,
});
test.describe.configure({ mode: "default" });

const BALANCE_PATH = "portal/payment/customer/balance";
const DEPOSIT_PATH = "portal/payment/deposit";
const BACKUP_PATH = "portal/startbackup";
const FIRST_RENDER = { timeout: 15000 };

// The USD sub-account comes first and holds enough for every purchase below: a
// client that reads it instead of the account shows dollars and tops up nothing.
const euroBalanceHandler = (amount: number) =>
  http.get(apiUrl(BALANCE_PATH), () =>
    jsonResponse({
      accountCurrency: "EUR",
      subAccounts: [
        { currency: "USD", amount: 999 },
        { currency: "EUR", amount },
      ],
    }),
  );

const depositHandler = () =>
  http.post(apiUrl(DEPOSIT_PATH), () => jsonResponse(true));

const trackBodies = (page: Page, method: string, path: string) => {
  const bodies: unknown[] = [];

  page.on("request", (request) => {
    if (
      request.method() === method &&
      new URL(request.url()).pathname.endsWith(`/${path}`)
    )
      bodies.push(request.postDataJSON());
  });

  return bodies;
};

test.describe("Wallet in EUR", () => {
  test.beforeEach(async ({ mockRequest, page }) => {
    useSaasBilling(mockRequest);
    await page.clock.setSystemTime(PAID_NOW);
  });

  test("the wallet shows the EUR balance and is topped up in EUR", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(euroBalanceHandler(12.5), depositHandler());
    const deposits = trackBodies(page, "POST", DEPOSIT_PATH);

    await page.goto(`${baseUrl}/billing/wallet`);
    await expect(page.getByText("€12.50").first()).toBeVisible(FIRST_RENDER);
    await expect(page.getByText("$999.00")).toHaveCount(0);

    await topUpButton(page).click();
    await page.getByTestId("top_up_amount_input").first().fill("25");
    await page.getByTestId("first_topup_continue_to_stripe").click();

    await expect
      .poll(() => deposits)
      .toEqual([expect.objectContaining({ amount: 25, currency: "EUR" })]);
  });

  test("a portal without a wallet shows the currency new accounts open in", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      http.get(apiUrl(BALANCE_PATH), () => jsonResponse(0)),
      http.get(apiUrl("portal/payment/accounting/currencies"), () =>
        jsonResponse([{ code: "EUR" }, { code: "USD" }]),
      ),
    );

    await page.goto(`${baseUrl}/billing/wallet`);

    await expect(page.getByText("€0.00").first()).toBeVisible(FIRST_RENDER);
  });
});

test.describe("Paid backup with a wallet in EUR", () => {
  const backupPricedIn = (isoCurrencySymbol: string) => {
    const services = WALLET_SERVICES.map((service) => ({
      ...service,
      price: { ...service.price, isoCurrencySymbol },
      features: service.features.map((feature) =>
        feature.id === "backup" ? { ...feature, value: true } : feature,
      ),
    }));

    return [
      http.get(apiUrl(WALLET_SERVICES_PATH), () => jsonResponse(services)),
      http.get(apiUrl(WALLET_SERVICE_PATH), () =>
        jsonResponse(
          services.find(({ serviceName }) => serviceName === "backup"),
        ),
      ),
    ];
  };

  test.beforeEach(async ({ mockRequest, page }) => {
    useSaasBilling(mockRequest);
    mockRequest.use(
      euroBalanceHandler(0.5),
      depositHandler(),
      // The plan gives two free backups a month; with both used the next is paid.
      http.get(apiUrl("backup/getbackupscount"), () => jsonResponse(2)),
    );
    await page.clock.setSystemTime(PAID_NOW);
  });

  test("a backup priced in EUR is topped up by the shortfall in EUR", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(...backupPricedIn("EUR"));
    const deposits = trackBodies(page, "POST", DEPOSIT_PATH);
    const backups = trackBodies(page, "POST", BACKUP_PATH);

    await page.goto(`${baseUrl}/portal-settings/backup/data-backup`);
    const button = page.getByRole("button", {
      name: "Top up & Make copy",
      exact: true,
    });
    await expect(button).toBeVisible(FIRST_RENDER);
    await button.click();

    // 2 EUR for the copy less 0.5 EUR in the wallet, rounded up.
    await expect
      .poll(() => deposits)
      .toEqual([expect.objectContaining({ amount: 2, currency: "EUR" })]);
    await expect.poll(() => backups).toHaveLength(1);
  });

  test("a backup priced in USD is made without a top-up", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(...backupPricedIn("USD"));
    const deposits = trackBodies(page, "POST", DEPOSIT_PATH);
    const backups = trackBodies(page, "POST", BACKUP_PATH);

    await page.goto(`${baseUrl}/portal-settings/backup/data-backup`);
    // The price line is drawn from the same data the button label depends on.
    await expect(page.getByText(/2\.00/).first()).toBeVisible(FIRST_RENDER);
    await page.getByRole("button", { name: "Create", exact: true }).click();

    await expect.poll(() => backups).toHaveLength(1);
    expect(deposits).toHaveLength(0);
  });
});

test.describe("Docs Connect plan with a wallet in EUR", () => {
  const useDocsConnect = (
    mockRequest: WorkerFixture,
    preset: DocsConnectPreset,
    { price, balance }: { price: string; balance: number },
  ) => {
    useSaasBilling(mockRequest);
    mockRequest.use(
      // The first match wins, so the overrides go before the preset.
      euroBalanceHandler(balance),
      depositHandler(),
      http.get(apiUrl(WALLET_SERVICES_PATH), () =>
        jsonResponse(
          docsConnectWalletServicesSuccess().map((service) => ({
            ...service,
            price: { ...service.price, isoCurrencySymbol: price },
          })),
        ),
      ),
      // The server calculates in the currency of the account, whatever the price is in.
      http.put(apiUrl(PATH_CALCULATE_WALLET), () =>
        jsonResponse({
          operationId: 0,
          amount: 50,
          currency: "EUR",
          quantity: 10,
        }),
      ),
      ...docsConnectHandlers(TEST_PORT, preset),
    );
  };

  const openPanel = async (page: Page, baseUrl: string, opener: string) => {
    await page.goto(`${baseUrl}/developer-tools/docs-connect`);
    await expect(page.getByTestId(opener)).toBeVisible(FIRST_RENDER);
    await page.getByTestId(opener).click();
    await expect(submitButton(page)).toBeVisible();
  };

  const submitButton = (page: Page) =>
    page.getByTestId("docs_connect_buy_plan_submit");

  const TRIAL_OPENER = "docs_connect_trial_upgrade_button";
  const PAID_OPENER = "docs_connect_edit_subscription_link";

  test.beforeEach(async ({ page }) => {
    await page.clock.setSystemTime(new Date(DOCS_CONNECT_FROZEN_NOW));
  });

  test("a plan priced in EUR is topped up by the shortfall in EUR", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useDocsConnect(mockRequest, "trial", { price: "EUR", balance: 10 });
    const deposits = trackBodies(page, "POST", DEPOSIT_PATH);
    const purchases = trackBodies(page, "PUT", PATH_UPDATE_WALLET);

    await openPanel(page, baseUrl, TRIAL_OPENER);
    await expect(page.getByText("€100.00").first()).toBeVisible();
    await expect(submitButton(page)).toHaveText("Top up & Buy");
    await submitButton(page).click();

    await expect
      .poll(() => deposits)
      .toEqual([expect.objectContaining({ amount: 90, currency: "EUR" })]);
    await expect.poll(() => purchases).toHaveLength(1);
  });

  test("a plan priced in USD is bought without a top-up", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useDocsConnect(mockRequest, "trial", { price: "USD", balance: 10 });
    const deposits = trackBodies(page, "POST", DEPOSIT_PATH);
    const purchases = trackBodies(page, "PUT", PATH_UPDATE_WALLET);

    await openPanel(page, baseUrl, TRIAL_OPENER);
    await expect(submitButton(page)).toHaveText("Upgrade");
    await submitButton(page).click();

    await expect.poll(() => purchases).toHaveLength(1);
    expect(deposits).toHaveLength(0);
  });

  // Known defects: from test.fail() on the test is expected to fail, and it is
  // reported once the defect is fixed. Remove the call together with the fix.
  test("adding users to a plan priced in USD tops up the amount calculated in EUR", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useDocsConnect(mockRequest, "paid", { price: "USD", balance: 10 });

    await openPanel(page, baseUrl, PAID_OPENER);
    await page.getByTestId("quantity_picker_input").fill("60");
    await expect(page.getByText("€50.00").first()).toBeVisible();

    test.fail();
    await expect(submitButton(page)).toHaveText("Top up & Buy");
  });

  test("a plan priced in USD shows its price in USD", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useDocsConnect(mockRequest, "trial", { price: "USD", balance: 200 });

    await openPanel(page, baseUrl, TRIAL_OPENER);
    await expect(page.getByText("€200.00").first()).toBeVisible();

    test.fail();
    await expect(page.getByText("$100.00").first()).toBeVisible();
  });
});
