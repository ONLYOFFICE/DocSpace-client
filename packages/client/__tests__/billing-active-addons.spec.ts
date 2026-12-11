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

import { expectElementScreenshot } from "@docspace/shared/__mocks__/e2e";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures/shared-page";
import {
  PAID_NOW,
  apiUrl,
  jsonResponse,
  useSaasBilling,
  walletServicesHandler,
} from "./helpers/billing";

test.use({
  sharedContextOptions: { locale: "en-US", timezoneId: "UTC" },
  viewport: { width: 1440, height: 1400 },
  freshPage: true,
});
test.describe.configure({ mode: "default" });

const OVERVIEW_ROUTE = "/billing/overview";
const FIRST_RENDER = { timeout: 15000 };

const SERVICE_LIMIT_TOTAL = "portal/payment/servicelimit/total";
const SERVICE_LIMIT_GLOBAL = "portal/payment/servicelimit/global";

const ACTIVE_SERVICES = [
  {
    service: "disk-storage",
    serviceUnit: "GB",
    subscription: true,
    title: "Disk storage",
    limit: 200,
    used: 120,
  },
  {
    service: "backup",
    serviceUnit: "backup",
    subscription: false,
    title: "Backups",
    limit: 0,
    used: 3,
  },
  {
    service: "ai-tools",
    serviceUnit: "tokens",
    subscription: false,
    title: "AI agents & tools",
    limit: 0,
    used: null,
  },
  {
    service: "ai-search",
    serviceUnit: "requests",
    subscription: false,
    title: "AI search",
    limit: 0,
    used: null,
  },
];

const usageRow = (overrides: Record<string, unknown>) => ({
  currency: "USD",
  operationCount: 1,
  price: 0,
  subscription: false,
  ...overrides,
});

const USAGE = [
  usageRow({
    service: "disk-storage",
    serviceUnit: "GB",
    title: "Disk storage",
    totalQuantity: 200,
    totalAmount: 20,
    subscription: true,
    price: 0.1,
  }),
  usageRow({
    service: "backup",
    serviceUnit: "backup",
    title: "Backups",
    totalQuantity: 3,
    totalAmount: 6,
    price: 2,
  }),
  usageRow({
    service: "ai-tools",
    serviceUnit: "tokens",
    title: "AI agents & tools",
    totalQuantity: 12345,
    totalAmount: 5,
  }),
  usageRow({
    service: "ai-search",
    serviceUnit: "requests",
    title: "AI search",
    totalQuantity: 40,
    totalAmount: 2.5,
  }),
];

const serviceLimit = (overrides: Record<string, unknown>) => ({
  id: 1,
  serviceGroupName: "ai",
  scope: "Total",
  userId: null,
  amountValue: 20,
  currency: "USD",
  quantityValue: null,
  serviceUnit: null,
  period: "Month",
  periodEnd: "2026-01-01T00:00:00",
  usageFrom: "2025-12-01T00:00:00",
  enabled: true,
  created: "2025-12-01T00:00:00",
  modified: "2025-12-01T00:00:00",
  usage: {
    periodStart: "2025-12-01T00:00:00",
    periodEnd: "2026-01-01T00:00:00",
    amountConsumed: 7.5,
    amountAvailable: 12.5,
    quantityConsumed: 0,
    quantityAvailable: null,
  },
  ...overrides,
});

const addonsHandlers = ({
  total = null as unknown,
  global = null as unknown,
} = {}) => [
  http.get(apiUrl("portal/payment/activeservices"), () =>
    jsonResponse(ACTIVE_SERVICES),
  ),
  http.get(apiUrl("portal/payment/customer/usage"), () =>
    jsonResponse({ collection: USAGE }),
  ),
  http.get(apiUrl("portal/tariff/upcoming"), () => jsonResponse([])),
  http.get(apiUrl("portal/payment/customer/operations"), () =>
    jsonResponse({ collection: [] }),
  ),
  http.get(apiUrl("portal/payment/topupsettings"), () =>
    jsonResponse({ enabled: false, minBalance: 10, upToBalance: 100 }),
  ),
  http.get(apiUrl(SERVICE_LIMIT_TOTAL), () => jsonResponse(total)),
  http.get(apiUrl(SERVICE_LIMIT_GLOBAL), () => jsonResponse(global)),
];

const addonsCard = (page: Page) => page.getByTestId("overview_active_addons");

const addonTitle = (page: Page, title: string, unit: string) =>
  addonsCard(page).getByText(`${title}, ${unit}`, { exact: true });

const openOverview = async (page: Page, baseUrl: string) => {
  await page.goto(`${baseUrl}${OVERVIEW_ROUTE}`);

  await expect(addonsCard(page).getByText("Pay as you go")).toBeVisible(
    FIRST_RENDER,
  );
};

test.describe("Billing overview: active add-ons", () => {
  test.beforeEach(async ({ mockRequest, page }) => {
    useSaasBilling(mockRequest);
    mockRequest.use(...walletServicesHandler(), ...addonsHandlers());
    await page.clock.setSystemTime(PAID_NOW);
  });

  test("subscriptions and pay as you go are grouped, and without a limit each AI service shows its spending", async ({
    page,
    baseUrl,
  }) => {
    await openOverview(page, baseUrl);

    const card = addonsCard(page);

    await expect(card.getByText("4", { exact: true })).toBeVisible();
    await expect(card.getByText("Subscriptions")).toBeVisible();
    await expect(card.getByText("Disk storage")).toBeVisible();
    await expect(card.getByText("120", { exact: true })).toBeVisible();
    await expect(card.getByText("/ 200")).toBeVisible();

    await expect(addonTitle(page, "Backups", "Copies")).toBeVisible();
    await expect(addonTitle(page, "AI agents & tools", "$")).toBeVisible();
    await expect(addonTitle(page, "AI search", "$")).toBeVisible();
    await expect(card.getByText("/ No limit")).toHaveCount(3);
    await expect(card.getByText("$5.00")).toBeVisible();
    await expect(card.getByText("$2.50")).toBeVisible();

    await expectElementScreenshot(card, [
      "desktop",
      "overview",
      "addons-no-limit.png",
    ]);
  });

  test("a portal limit merges the AI services into one row with the limit progress and a per-service legend", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(...addonsHandlers({ total: serviceLimit({}) }));

    await openOverview(page, baseUrl);

    const card = addonsCard(page);

    await expect(
      addonTitle(page, "AI agents & tools, AI search", "$"),
    ).toBeVisible();
    await expect(addonTitle(page, "AI agents & tools", "$")).toHaveCount(0);
    await expect(card.getByText("$7.50")).toBeVisible();
    await expect(card.getByText("/ $20.00")).toBeVisible();
    await expect(card.getByText("AI agents & tools:")).toBeVisible();
    await expect(card.getByText("$5.00")).toBeVisible();
    await expect(card.getByText("AI search:")).toBeVisible();
    await expect(card.getByText("$2.50")).toBeVisible();
    await expect(card.getByText(/^Resets Jan 1, /)).toBeVisible();

    await expectElementScreenshot(card, [
      "desktop",
      "overview",
      "addons-portal-limit.png",
    ]);
  });

  test("a lifetime portal limit says so instead of a reset date", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      ...addonsHandlers({
        total: serviceLimit({
          period: "Lifetime",
          periodEnd: null,
          usage: {
            periodStart: "2025-12-01T00:00:00",
            periodEnd: null,
            amountConsumed: 7.5,
            amountAvailable: 12.5,
            quantityConsumed: 0,
            quantityAvailable: null,
          },
        }),
      }),
    );

    await openOverview(page, baseUrl);

    const card = addonsCard(page);

    await expect(card.getByText("Lifetime spending limit.")).toBeVisible();
    await expect(card.getByText(/^Resets /)).toHaveCount(0);

    await expectElementScreenshot(card, [
      "desktop",
      "overview",
      "addons-portal-limit-lifetime.png",
    ]);
  });

  test("a disabled portal limit does not count", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      ...addonsHandlers({ total: serviceLimit({ enabled: false }) }),
    );

    await openOverview(page, baseUrl);

    const card = addonsCard(page);

    await expect(addonTitle(page, "AI agents & tools", "$")).toBeVisible();
    await expect(addonTitle(page, "AI search", "$")).toBeVisible();
    await expect(card.getByText("/ No limit")).toHaveCount(3);
  });

  test("a per-user limit explains itself and leads to Contacts", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      ...addonsHandlers({
        global: serviceLimit({ id: 2, scope: "Global", amountValue: 3 }),
      }),
    );

    await openOverview(page, baseUrl);

    const card = addonsCard(page);

    await expect(
      addonTitle(page, "AI agents & tools, AI search", "$"),
    ).toBeVisible();
    await expect(card.getByText("$7.50")).toBeVisible();
    await expect(card.getByText("this month")).toBeVisible();
    await expect(
      card.getByText(
        "Limit per user: $3.00 per month. Spending per user is in Contacts.",
      ),
    ).toBeVisible();

    await expectElementScreenshot(card, [
      "desktop",
      "overview",
      "addons-user-limit.png",
    ]);

    await card.getByTestId("overview_addons_contacts_link").click();
    await page.waitForURL("**/accounts/people**");
  });

  test("a lifetime per-user limit is explained without a period", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      ...addonsHandlers({
        global: serviceLimit({
          id: 2,
          scope: "Global",
          amountValue: 3,
          period: "Lifetime",
          periodEnd: null,
        }),
      }),
    );

    await openOverview(page, baseUrl);

    const card = addonsCard(page);

    await expect(
      card.getByText(
        "Lifetime limit per user: $3.00. Spending per user is in Contacts.",
      ),
    ).toBeVisible();
    await expect(card.getByText(/per month/)).toHaveCount(0);

    await expectElementScreenshot(card, [
      "desktop",
      "overview",
      "addons-user-limit-lifetime.png",
    ]);
  });

  test("the portal limit wins over the per-user limit", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      ...addonsHandlers({
        total: serviceLimit({}),
        global: serviceLimit({ id: 2, scope: "Global", amountValue: 3 }),
      }),
    );

    await openOverview(page, baseUrl);

    const card = addonsCard(page);

    await expect(card.getByText("/ $20.00")).toBeVisible();
    await expect(card.getByText(/Limit per user/)).toHaveCount(0);
  });
});
