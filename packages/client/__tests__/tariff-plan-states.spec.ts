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

import {
  PATH_TARIFF,
  tariffSuccess,
} from "@docspace/shared/__mocks__/handlers/portal/tariff";
import { quotaSuccess } from "@docspace/shared/__mocks__/handlers/portal/quota";
import { TARIFF_DUE_DATE_EXPIRED } from "@docspace/shared/__mocks__/handlers";
import { PaymentMethodStatus } from "@docspace/shared/enums";
import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";

import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures/shared-page";
import {
  GRACE_NOW,
  PAID_NOW,
  apiUrl,
  balanceHandler,
  jsonResponse,
  payerWarning,
  planButton,
  useSaasBilling,
} from "./helpers/billing";

test.use({
  sharedContextOptions: { locale: "en-US", timezoneId: "UTC" },
  freshPage: true,
});
test.describe.configure({ mode: "default" });

// The store takes the quota with wallet: true, additional: false as the main tariff; nextQuantity schedules a change.
const walletTariffHandler = (nextQuantity?: number) =>
  http.get(apiUrl(PATH_TARIFF), () => {
    const body = tariffSuccess(
      false,
      false,
      false,
      false,
      TARIFF_DUE_DATE_EXPIRED,
    );

    return new Response(
      JSON.stringify({
        ...body,
        response: {
          ...body.response,
          quotas: [
            {
              id: 1,
              quantity: 31,
              wallet: true,
              additional: false,
              ...(nextQuantity === undefined ? {} : { nextQuantity }),
            },
          ],
        },
      }),
    );
  });

const calculateWalletHandler = (amount: number) =>
  http.put(apiUrl("portal/payment/calculatewallet"), () =>
    jsonResponse({ amount }),
  );

// The estimate request is debounced by a second.
const AFTER_ESTIMATE = { timeout: 15000 };

const walletServicesHandler = () =>
  http.get(apiUrl("portal/payment/walletservices"), () => jsonResponse([]));

test.describe("Tariff plan recalculation", () => {
  test.beforeEach(async ({ mockRequest, page }) => {
    useSaasBilling(mockRequest, { user: "owner", payer: "self-owner" });
    mockRequest.use(
      walletTariffHandler(),
      // 93.5 pins the exact amount: the pill shows $93.50, only the top-up rounds up to 44.
      calculateWalletHandler(93.5),
      walletServicesHandler(),
    );
    await page.clock.setSystemTime(PAID_NOW);
  });

  test("adding a manager shows the prorated due-today price", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(balanceHandler(500));

    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByTestId("quantity_picker_input")).toBeVisible();
    await expect(page.getByText("Total due today")).toHaveCount(0);

    await page.getByTestId("quantity_picker_plus_icon").click();

    await expect(page.getByText("Total due today")).toBeVisible();
    await expect(
      page.getByText("$93.50", { exact: true }),
    ).toBeVisible(AFTER_ESTIMATE);
    await expect(page.getByText("$7,040").first()).toBeVisible();

    await expect(planButton(page)).toBeEnabled();
    await expect(planButton(page)).toContainText(
      "Pay $93.50 & Upgrade",
      AFTER_ESTIMATE,
    );

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "upgrade-due-today.png",
    ]);
  });

  test("a yearly wallet tariff is recalculated through adminwalletyear", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, {
      user: "owner",
      payer: "self-owner",
      year: true,
    });
    mockRequest.use(walletTariffHandler(), balanceHandler(500));

    const payloads: string[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "PUT" &&
        request.url().includes("portal/payment/calculatewallet")
      )
        payloads.push(request.postData() ?? "");
    });

    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByTestId("quantity_picker_input")).toBeVisible();
    await expect(page.getByText(/per admin\/year/).first()).toBeVisible();

    await page.getByTestId("quantity_picker_plus_icon").click();

    await expect(page.getByText("Total due today")).toBeVisible();
    await expect(
      page.getByText("$93.50", { exact: true }),
    ).toBeVisible(AFTER_ESTIMATE);
    await expect(page.getByText("$7,040").first()).toBeVisible();
    await expect(page.getByText("/year", { exact: true })).toBeVisible();
    await expect(planButton(page)).toContainText(
      "Pay $93.50 & Upgrade",
      AFTER_ESTIMATE,
    );

    expect(payloads).toHaveLength(1);
    expect(payloads[0]).toContain('"adminwalletyear":1');

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "upgrade-due-today-yearly.png",
    ]);
  });

  test("a short balance turns the upgrade into a top-up", async ({
    page,
    baseUrl,
  }) => {
    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByTestId("quantity_picker_input")).toBeVisible();
    await page.getByTestId("quantity_picker_plus_icon").click();

    await expect(
      page.getByText("$93.50", { exact: true }),
    ).toBeVisible(AFTER_ESTIMATE);
    await expect(planButton(page)).toBeEnabled();
    await expect(planButton(page)).toContainText(
      "Top up & Upgrade",
      AFTER_ESTIMATE,
    );
  });

  test("isDelayedPaymentMethod turns the short-balance upgrade into a wallet top-up", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, {
      user: "owner",
      payer: "self-owner",
      isDelayedPaymentMethod: true,
    });
    mockRequest.use(walletTariffHandler());

    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByTestId("quantity_picker_input")).toBeVisible();
    await page.getByTestId("quantity_picker_plus_icon").click();

    await expect(
      page.getByText("$93.50", { exact: true }),
    ).toBeVisible(AFTER_ESTIMATE);
    await expect(planButton(page)).toBeEnabled();
    await expect(planButton(page)).toHaveText("Top up wallet", AFTER_ESTIMATE);

    await planButton(page).click();

    await expect(page.getByTestId("top_up_amount_input").first()).toHaveValue(
      "44",
    );
    await expect(
      page.getByText(
        "Bank transfers may take several business days to process. Credits will be added to your Wallet only after the funds arrive.",
      ),
    ).toBeVisible();

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "top-up-wallet.png",
    ]);
  });

  test("removing a manager schedules the downgrade for the period end", async ({
    page,
    baseUrl,
  }) => {
    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByTestId("quantity_picker_input")).toBeVisible();
    await page.getByTestId("quantity_picker_minus_icon").click();

    await expect(page.getByText("Total due today")).toBeVisible();
    await expect(page.getByText("$0", { exact: true })).toBeVisible();
    await expect(page.getByText("$6,600").first()).toBeVisible();

    const downgradeButton = page.getByTestId("downgrade_plan_button");
    await expect(downgradeButton).toBeEnabled();
    await expect(downgradeButton).toContainText("Schedule change");

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "downgrade-schedule.png",
    ]);
  });

  test("a scheduled admins change locks the calculator", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(walletTariffHandler(20));

    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(
      page.getByText(/Change scheduled: Admin adjustment/),
    ).toBeVisible();
    await expect(page.getByText("Cancel change")).toBeVisible();
    await expect(
      page.getByText("$4,400/month (Admins: 20 | $220 per admin)"),
    ).toBeVisible();

    await expect(page.getByTestId("quantity_picker_input")).toHaveCount(0);
    await expect(planButton(page)).toBeDisabled();

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "scheduled-change.png",
    ]);
  });

  test("the due-today hint opens the order summary with the page's figures", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(balanceHandler(500));

    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByTestId("quantity_picker_input")).toBeVisible();
    await page.getByTestId("quantity_picker_plus_icon").click();
    await expect(
      page.getByText("$93.50", { exact: true }),
    ).toBeVisible(AFTER_ESTIMATE);

    const pageButtonLabel = ((await planButton(page).textContent()) ?? "").trim();

    await page.getByTestId("due_today_info_button").click();

    const dialog = modalWith(page, "Price Details");
    await expect(dialog).toHaveCount(1);

    await expect(dialog).toContainText("Admin adjustment");
    await expect(dialog).toContainText("31 → 32");
    await expect(dialog).toContainText("Additional admins");
    await expect(dialog).toContainText("+1");
    await expect(dialog).toContainText("Price per admin");
    await expect(dialog).toContainText("$220");
    await expect(dialog).toContainText("Remaining period");
    await expect(dialog).toContainText("until January 5, 2026");
    await expect(dialog).toContainText("Total due today");
    await expect(dialog).toContainText("$93.50");
    await expect(dialog).toContainText(
      "Your next monthly bill will be $7,040 starting from January 5, 2026",
    );
    await expect(dialog.getByTestId("price_details_due_today_help")).toHaveCount(
      1,
    );

    const confirmButton = dialog.getByTestId("price_details_pay_button");
    await expect(confirmButton).toBeEnabled();
    await expect(confirmButton).toContainText(pageButtonLabel);

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "price-details-upgrade.png",
    ]);

    await dialog.getByTestId("price_details_cancel_button").click();
    await expect(dialog).toHaveCount(0);
    await expect(planButton(page)).toContainText(pageButtonLabel);
  });

  test("isDelayedPaymentMethod turns the order summary confirm into a wallet top-up", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, {
      user: "owner",
      payer: "self-owner",
      isDelayedPaymentMethod: true,
    });
    mockRequest.use(walletTariffHandler());

    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByTestId("quantity_picker_input")).toBeVisible();
    await page.getByTestId("quantity_picker_plus_icon").click();
    await expect(
      page.getByText("$93.50", { exact: true }),
    ).toBeVisible(AFTER_ESTIMATE);

    await page.getByTestId("due_today_info_button").click();

    const dialog = modalWith(page, "Price Details");
    await expect(dialog).toHaveCount(1);
    const confirmButton = dialog.getByTestId("price_details_pay_button");
    await expect(confirmButton).toHaveText("Top up wallet");

    await confirmButton.click();

    await expect(page.getByTestId("top_up_amount_input").first()).toHaveValue(
      "44",
    );
    await expect(dialog).toHaveCount(0);

    await page.getByTestId("first_topup_cancel").click();

    await expect(modalWith(page, "Price Details")).toHaveCount(1);
  });

  test("the downgrade hint opens the confirmation of the scheduled change", async ({
    page,
    baseUrl,
  }) => {
    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByTestId("quantity_picker_input")).toBeVisible();
    await page.getByTestId("quantity_picker_minus_icon").click();
    await expect(page.getByText("$0", { exact: true })).toBeVisible();

    const pageButtonLabel = (
      (await page.getByTestId("downgrade_plan_button").textContent()) ?? ""
    ).trim();

    await page.getByTestId("due_today_info_button").click();

    const dialog = modalWith(page, "Confirmation");
    await expect(dialog).toHaveCount(1);
    await expect(modalWith(page, "Price Details")).toHaveCount(0);

    await expect(dialog).toContainText("31 → 30");
    await expect(dialog).toContainText("Reduced admins");
    await expect(dialog).toContainText("-1");
    await expect(dialog).toContainText("New monthly price");
    await expect(dialog).toContainText("$6,600");
    await expect(dialog).toContainText("Effective date");
    await expect(dialog).toContainText("January 5, 2026");
    await expect(dialog).toContainText("Total due today");
    await expect(dialog).toContainText("$0");
    await expect(dialog.getByTestId("price_details_due_today_help")).toHaveCount(
      0,
    );
    await expect(dialog).toContainText(
      "Your current 31-admin limit remains until the end of your billing period",
    );

    await expect(dialog.getByTestId("price_details_pay_button")).toContainText(
      pageButtonLabel,
    );

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "price-details-downgrade.png",
    ]);
  });
});

// The page keeps another closed modal mounted, and the modal wrapper has no box of its own.
const modalWith = (page: Page, text: string) =>
  page.getByTestId("modal").filter({ hasText: text });

const nonProfitQuotaHandler = () =>
  http.get(apiUrl("portal/payment/quota"), () => {
    const body = quotaSuccess(false, false, false, true);

    return new Response(
      JSON.stringify({
        ...body,
        response: { ...body.response, nonProfit: true },
      }),
    );
  });

type TQuotaFeature = {
  id?: string;
  value?: number;
  used?: { value?: number; title?: string };
};

const MANAGER_FEATURE = "manager";
const STORAGE_FEATURE = "total_size";

// manager.value is the plan size, manager.used the assigned admins, total_size.used the stored bytes.
const quotaWithCounts = ({
  admins,
  usedAdmins,
  usedStorage,
}: {
  admins: number;
  usedAdmins: number;
  usedStorage?: number;
}) =>
  http.get(apiUrl("portal/payment/quota"), () => {
    const body = quotaSuccess(false, false, false, true);
    const features = body.response.features as unknown as TQuotaFeature[];

    return new Response(
      JSON.stringify({
        ...body,
        response: {
          ...body.response,
          features: features.map((feature) => {
            if (feature.id === MANAGER_FEATURE)
              return {
                ...feature,
                value: admins,
                used: { ...feature.used, value: usedAdmins },
              };

            if (feature.id === STORAGE_FEATURE && usedStorage !== undefined)
              return {
                ...feature,
                used: { ...feature.used, value: usedStorage },
              };

            return feature;
          }),
        },
      }),
    );
  });

test.describe("Tariff plan downgrade refused by quota", () => {
  test.beforeEach(async ({ mockRequest, page }) => {
    useSaasBilling(mockRequest, { user: "owner", payer: "self-owner" });
    mockRequest.use(walletTariffHandler(), walletServicesHandler());
    await page.clock.setSystemTime(PAID_NOW);
  });

  test("2 assigned admins block a downgrade to 1", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(quotaWithCounts({ admins: 2, usedAdmins: 2 }));

    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByTestId("quantity_picker_input")).toHaveValue("2");
    await page.getByTestId("quantity_picker_minus_icon").click();
    await expect(page.getByTestId("quantity_picker_input")).toHaveValue("1");

    const downgradeButton = page.getByTestId("downgrade_plan_button");
    await expect(downgradeButton).toContainText("Schedule change");
    await downgradeButton.click();

    const dialog = modalWith(page, "Change pricing plan");
    await expect(dialog).toHaveCount(1);
    await expect(dialog).toContainText("You cannot change your plan because");
    await expect(dialog).toContainText(
      "You wish to downgrade the team to 1 admins, and current number of such users in the workspace is 2.",
    );
    await expect(dialog).toContainText(
      "New tariff's limitation is 250 GB of storage, and your current used storage is 13.73 GB.",
    );
    await expect(dialog).toContainText(
      "Please eliminate the mismatch in the conflicting parameter",
    );

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "downgrade-refused-admins.png",
    ]);

    await dialog.locator(".ok-button").click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId("quantity_picker_input")).toHaveValue("1");
  });

  test("used storage blocks a downgrade the admin count allows", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      quotaWithCounts({
        admins: 3,
        usedAdmins: 1,
        usedStorage: 600 * 1024 ** 3,
      }),
    );

    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByTestId("quantity_picker_input")).toHaveValue("3");
    await page.getByTestId("quantity_picker_minus_icon").click();
    await expect(page.getByTestId("quantity_picker_input")).toHaveValue("2");

    await page.getByTestId("downgrade_plan_button").click();

    const dialog = modalWith(page, "Change pricing plan");
    await expect(dialog).toHaveCount(1);
    await expect(dialog).toContainText(
      "You wish to downgrade the team to 2 admins, and current number of such users in the workspace is 1.",
    );
    await expect(dialog).toContainText(
      "New tariff's limitation is 500 GB of storage, and your current used storage is 600 GB.",
    );

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "downgrade-refused-storage.png",
    ]);
  });
});

test.describe("Not-paid portal", () => {
  // A linked but expired card cannot be charged: a deposit is refused with 403
  // "Customer payment method is not set", so a top-up has to go through Stripe.
  test("an inactive card sends the repurchase to Stripe checkout instead of a deposit", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, { tariff: "unpaid", card: "expired" });
    // No credits: the purchase needs a top-up, and the card cannot pay for it.
    mockRequest.use(walletServicesHandler(), balanceHandler(0));
    const deposits: string[] = [];
    const purchases: string[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.endsWith("/portal/payment/deposit")) deposits.push(path);
      if (path.endsWith("/portal/payment/updatewallet")) purchases.push(path);
    });
    await page.clock.setSystemTime(PAID_NOW);

    await page.goto(`${baseUrl}/billing/tariff-plan`);
    await expect(planButton(page)).toContainText("Top up & Upgrade");
    await expect(planButton(page)).toBeEnabled();
    await planButton(page).click();

    const dialog = modalWith(page, "Continue to Stripe");
    await expect(dialog).toHaveCount(1);
    await expect(dialog.getByTestId("top_up_amount_input").first()).toBeVisible();
    expect(deposits).toHaveLength(0);
    expect(purchases).toHaveLength(0);
  });

  test("a yearly wallet tariff without a card sends its product to Stripe checkout", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, { card: "expired", year: true });
    mockRequest.use(
      walletTariffHandler(),
      calculateWalletHandler(93.5),
      walletServicesHandler(),
      balanceHandler(0),
      http.get(apiUrl("portal/payment/checkoutsetupurl"), () =>
        jsonResponse("https://example.com/checkout"),
      ),
    );
    const successUrls: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.pathname.endsWith("/portal/payment/checkoutsetupurl"))
        successUrls.push(url.searchParams.get("SuccessUrl") ?? "");
    });
    await page.clock.setSystemTime(PAID_NOW);

    await page.goto(`${baseUrl}/billing/tariff-plan`);
    await expect(page.getByTestId("quantity_picker_input")).toHaveValue("31");
    await page.getByTestId("quantity_picker_plus_icon").click();
    await expect(planButton(page)).toContainText(
      "Top up & Upgrade",
      AFTER_ESTIMATE,
    );
    await planButton(page).click();

    const dialog = modalWith(page, "Continue to Stripe");
    await expect(dialog.getByTestId("top_up_amount_input").first()).not.toHaveValue("");

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "topup-stripe-yearly.png",
    ]);

    const checkout = page.waitForEvent("popup");
    await dialog.getByTestId("first_topup_continue_to_stripe").click();
    await checkout;

    const checkoutUrls = successUrls.filter((url) => url.includes("admins="));
    expect(checkoutUrls).toHaveLength(1);
    const successUrl = new URL(checkoutUrls[0]);
    expect(successUrl.pathname).toBe("/billing/payment-complete");
    expect(successUrl.searchParams.get("admins")).toBe("1");
    expect(successUrl.searchParams.get("product")).toBe("adminwalletyear");
  });

  test("a top-up below the tariff shortfall names the minimum and blocks Stripe", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, { card: "expired", year: true });
    mockRequest.use(
      walletTariffHandler(),
      calculateWalletHandler(93.5),
      walletServicesHandler(),
      balanceHandler(0),
    );
    await page.clock.setSystemTime(PAID_NOW);

    await page.goto(`${baseUrl}/billing/tariff-plan`);
    await expect(page.getByTestId("quantity_picker_input")).toHaveValue("31");
    await page.getByTestId("quantity_picker_plus_icon").click();
    await expect(planButton(page)).toContainText(
      "Top up & Upgrade",
      AFTER_ESTIMATE,
    );
    await planButton(page).click();

    const dialog = modalWith(page, "Continue to Stripe");
    const amountInput = dialog.getByTestId("top_up_amount_input").first();
    await expect(amountInput).toHaveValue("94");

    await amountInput.fill("50");

    await expect(dialog.getByText("min $94")).toBeVisible();
    await expect(
      dialog.getByTestId("first_topup_continue_to_stripe"),
    ).toBeDisabled();

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "topup-stripe-yearly-below-minimum.png",
    ]);
  });

  // The card only matters for a top-up: credits that cover the tariff pay for
  // it from the wallet, as they do with a linked card.
  test("an inactive card with enough credits charges the wallet instead of Stripe", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, { tariff: "unpaid", card: "expired" });
    mockRequest.use(walletServicesHandler(), balanceHandler(10_000));
    const deposits: string[] = [];
    const purchases: string[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.endsWith("/portal/payment/deposit")) deposits.push(path);
      if (path.endsWith("/portal/payment/updatewallet")) purchases.push(path);
    });
    await page.clock.setSystemTime(PAID_NOW);

    await page.goto(`${baseUrl}/billing/tariff-plan`);
    await expect(planButton(page)).toContainText("Upgrade now");
    await expect(planButton(page)).toBeEnabled();
    await planButton(page).click();

    await expect.poll(() => purchases.length).toBe(1);
    await expect(modalWith(page, "Continue to Stripe")).toHaveCount(0);
    expect(deposits).toHaveLength(0);
  });
});

test.describe("Grace period with a delayed payment method", () => {
  const AWAITING_PAYMENT =
    "Awaiting payment. Once the funds reach your wallet, pay for the plan to renew it.";
  const RESTRICTIONS = "admins can't add users";

  test.beforeEach(async ({ mockRequest, page }) => {
    useSaasBilling(mockRequest, {
      user: "owner",
      payer: "self-owner",
      tariff: "grace",
      restricted: false,
      isDelayedPaymentMethod: true,
    });
    mockRequest.use(walletServicesHandler());
    await page.clock.setSystemTime(GRACE_NOW);
  });

  test("the notice says the payment is awaited instead of listing restrictions", async ({
    page,
    baseUrl,
  }) => {
    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByText(AWAITING_PAYMENT)).toBeVisible();
    await expect(page.getByText(RESTRICTIONS)).toHaveCount(0);
    await expect(planButton(page)).toBeEnabled();
    await expect(planButton(page)).toHaveText("Top up wallet");

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "grace-delayed-payment-awaiting-funds.png",
    ]);
  });

  test("once the funds reach the wallet the plan is paid from it", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(balanceHandler(10_000));

    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByText(AWAITING_PAYMENT)).toBeVisible();
    await expect(planButton(page)).toBeEnabled();
    await expect(planButton(page)).toContainText("Upgrade now");

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "grace-delayed-payment-funds-arrived.png",
    ]);
  });
});

test.describe("Startup plan", () => {
  test("any admin is invited to make the first purchase", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, {
      user: "admin",
      plan: "startup",
      payer: "none",
      card: "unlinked",
    });
    // A first purchase starts from an empty wallet: only a short balance
    // sends it through Stripe, enough credits would be charged directly.
    mockRequest.use(balanceHandler(0));
    await page.clock.setSystemTime(PAID_NOW);

    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByText("You are using free Startup plan")).toBeVisible();
    await expect(page.getByText("Do more with Business plan")).toBeVisible();

    await expect(payerWarning(page)).toHaveCount(0);
    await expect(planButton(page)).toBeEnabled();
    await expect(planButton(page)).toContainText("Top up & Upgrade");
    await expect(page.getByText("Total due today")).toHaveCount(0);

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "startup-first-purchase.png",
    ]);
  });

  test("the first purchase is routed through Stripe checkout", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, {
      user: "admin",
      plan: "startup",
      payer: "none",
      card: "unlinked",
    });
    // A first purchase starts from an empty wallet: only a short balance
    // sends it through Stripe, enough credits would be charged directly.
    mockRequest.use(balanceHandler(0));
    await page.clock.setSystemTime(PAID_NOW);

    await page.goto(`${baseUrl}/billing/tariff-plan`);
    await expect(planButton(page)).toBeEnabled();
    await planButton(page).click();

    const dialog = modalWith(page, "Continue to Stripe");
    await expect(dialog).toHaveCount(1);
    await expect(dialog.getByTestId("top_up_amount_input").first()).toBeVisible();

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "startup-first-topup.png",
    ]);

    await dialog.getByTestId("first_topup_cancel").click();
    await expect(dialog).toHaveCount(0);
  });

  test("isDelayedPaymentMethod closes the dialog as soon as Stripe checkout opens", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, {
      user: "admin",
      plan: "startup",
      payer: "none",
      card: "unlinked",
      isDelayedPaymentMethod: true,
    });
    mockRequest.use(
      balanceHandler(0),
      http.get(apiUrl("portal/payment/checkoutsetupurl"), () =>
        jsonResponse("https://example.com/checkout"),
      ),
    );
    await page.clock.setSystemTime(PAID_NOW);

    await page.goto(`${baseUrl}/billing/tariff-plan`);
    await planButton(page).click();

    const dialog = modalWith(page, "Continue to Stripe");
    // The amount starts at the shortfall, which is also the least the dialog
    // accepts: the wallet is empty, so that is the whole price.
    await expect(dialog.getByTestId("top_up_amount_input").first()).not.toHaveValue("");

    const checkout = page.waitForEvent("popup");
    await dialog.getByTestId("first_topup_continue_to_stripe").click();

    await checkout;
    await expect(dialog).toHaveCount(0);
  });

  test("a delayed payment method picked in Stripe checkout closes the dialog without waiting for the balance", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, {
      user: "admin",
      plan: "startup",
      payer: "none",
      card: "unlinked",
    });
    mockRequest.use(
      balanceHandler(0),
      http.get(apiUrl("portal/payment/checkoutsetupurl"), () =>
        jsonResponse("https://example.com/checkout"),
      ),
    );
    await page.clock.setSystemTime(PAID_NOW);

    await page.goto(`${baseUrl}/billing/tariff-plan`);
    await planButton(page).click();

    const dialog = modalWith(page, "Continue to Stripe");
    // The amount starts at the shortfall, which is also the least the dialog
    // accepts: the wallet is empty, so that is the whole price.
    await expect(dialog.getByTestId("top_up_amount_input").first()).not.toHaveValue("");

    const checkout = page.waitForEvent("popup");
    await dialog.getByTestId("first_topup_continue_to_stripe").click();
    await checkout;

    mockRequest.use(
      http.get(apiUrl("portal/payment/customerinfo"), () =>
        jsonResponse({
          portalId: null,
          paymentMethodStatus: PaymentMethodStatus.Set,
          isDelayedPaymentMethod: true,
          email: "admin@test.com",
          payer: { displayName: "Test Payer", hasAvatar: false },
        }),
      ),
    );

    await expect(dialog).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByText("Unexpected error")).toHaveCount(0);
  });

  test("a card linked on Startup makes the purchase payer-only", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, {
      user: "admin",
      plan: "startup",
      payer: "foreign",
    });
    await page.clock.setSystemTime(PAID_NOW);

    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByText("You are using free Startup plan")).toBeVisible();
    await expect(payerWarning(page)).toBeVisible();
    await expect(planButton(page)).toBeDisabled();
  });
});

test.describe("Migration to wallet billing", () => {
  // currency is the subscription's, walletCurrency the wallet's; when they differ the dialog adds a conversion row.
  const subscriptionBalanceHandler = ({
    currency = "USD",
    walletCurrency = "USD",
    remainingBalance = 8000,
    remainingBalanceInWalletCurrency = 8000,
  } = {}) =>
    http.get(apiUrl("portal/payment/subscription/balance"), () =>
      jsonResponse({
        currency,
        walletCurrency,
        remainingBalance,
        remainingBalanceInWalletCurrency,
        totalCost: 6820,
        daysElapsed: 5,
        periodStart: "2025-12-05T00:00:00.0000000Z",
        periodEnd: "2026-01-05T00:00:00.0000000Z",
        periodUsedUntil: "2025-12-10T00:00:00.0000000Z",
      }),
    );

  const moveToWalletHandler = () =>
    http.post(apiUrl("portal/payment/subscription/movetowallet"), () =>
      jsonResponse(true),
    );

  const openMigrationDialog = async (page: Page, baseUrl: string) => {
    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByTestId("quantity_picker_input")).toHaveValue("31");
    await page.getByTestId("quantity_picker_plus_icon").click();

    await expect(page.getByText("Total due today")).toHaveCount(0);
    await expect(planButton(page)).toContainText("Upgrade now");
    await planButton(page).click();

    const dialog = modalWith(page, "Switch to wallet billing");
    await expect(dialog).toHaveCount(1);

    return dialog;
  };

  test.beforeEach(async ({ mockRequest, page }) => {
    useSaasBilling(mockRequest, { user: "owner", payer: "self-owner" });
    mockRequest.use(moveToWalletHandler());
    await page.clock.setSystemTime(PAID_NOW);
  });

  test("isDelayedPaymentMethod with a short balance still opens the migration dialog", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, {
      user: "owner",
      payer: "self-owner",
      isDelayedPaymentMethod: true,
    });
    mockRequest.use(subscriptionBalanceHandler());

    await openMigrationDialog(page, baseUrl);
    await expect(page.getByTestId("top_up_amount_input")).toHaveCount(0);
  });

  test("a refund that covers the new plan leaves nothing due on the card", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(subscriptionBalanceHandler());

    const dialog = await openMigrationDialog(page, baseUrl);

    await expect(dialog).toContainText("Billing via Stripe stops today");
    await expect(dialog).toContainText("Current tariff");
    await expect(dialog).toContainText("$6,820 /mo");
    await expect(dialog).toContainText("until January 5, 2026");
    await expect(dialog).toContainText("Refund to wallet");
    await expect(dialog).toContainText("+ $8,000.00");
    await expect(dialog).not.toContainText("Unused value refund");

    await expect(dialog).toContainText("Admins: 32 × $220");
    await expect(dialog).toContainText("$7,040 /mo");
    await expect(dialog).toContainText("From your wallet");
    await expect(dialog).toContainText("- $7,040.00");
    await expect(dialog).toContainText("Due on your card today");
    await expect(dialog).toContainText("$0.00");

    await expect(dialog).toContainText("Active until January 5, 2026");

    const confirmButton = dialog.getByTestId("migrate_to_wallet_confirm_button");
    await expect(confirmButton).toContainText("Upgrade now");
    await expect(confirmButton).toBeDisabled();

    await dialog.getByTestId("migrate_to_wallet_agree_checkbox").click();
    await expect(confirmButton).toBeEnabled();

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "migrate-covered-by-refund.png",
    ]);

    await dialog.getByTestId("migrate_to_wallet_cancel_button").click();
    await expect(dialog).toHaveCount(0);
  });

  test("a short refund leaves the rest on the card and names the amount", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      subscriptionBalanceHandler({
        currency: "EUR",
        walletCurrency: "USD",
        remainingBalance: 900,
        remainingBalanceInWalletCurrency: 1000,
      }),
    );

    const dialog = await openMigrationDialog(page, baseUrl);

    await expect(dialog).toContainText("Unused value refund");
    await expect(dialog).toContainText("\u20ac900.00");
    await expect(dialog).toContainText("+ $1,000.00");
    await expect(dialog).toContainText("Wallet credits are stored and used in USD");

    await expect(dialog).toContainText("- $1,050.00");
    await expect(dialog).toContainText("Due on your card today");
    await expect(dialog).toContainText("$5,990.00");

    const confirmButton = dialog.getByTestId("migrate_to_wallet_confirm_button");
    await expect(confirmButton).toContainText("Pay $5,990.00");
    await expect(confirmButton).toBeDisabled();

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "migrate-card-charge.png",
    ]);
  });

  test("a card charge below a cent is shown as <$0.01 with the exact amount in a tooltip", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      subscriptionBalanceHandler({
        remainingBalance: 6989.9921875,
        remainingBalanceInWalletCurrency: 6989.9921875,
      }),
    );

    const dialog = await openMigrationDialog(page, baseUrl);

    await expect(dialog).toContainText("+ $6,989.99");
    await expect(dialog).toContainText("- $7,039.99");
    await expect(dialog).toContainText("Due on your card today");
    await expect(dialog).toContainText("<$0.01");
    await expect(
      dialog.getByTestId("migrate_to_wallet_confirm_button"),
    ).toContainText("Pay <$0.01");

    await dialog.getByText("<$0.01", { exact: true }).hover();
    await expect(page.getByTestId("migrate_card_charge_tooltip")).toContainText(
      "$0.0078125",
    );

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "migrate-card-charge-sub-cent.png",
    ]);
  });

  test("confirming sends the new admin count and closes the dialog", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(subscriptionBalanceHandler());

    const payloads: string[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        request.url().includes("subscription/movetowallet")
      )
        payloads.push(request.postData() ?? "");
    });

    const dialog = await openMigrationDialog(page, baseUrl);

    await dialog.getByTestId("migrate_to_wallet_agree_checkbox").click();
    await dialog.getByTestId("migrate_to_wallet_confirm_button").click();

    await expect(dialog).toHaveCount(0);

    expect(payloads).toHaveLength(1);
    // The migration sends the absolute count; the ordinary upgrade sends the difference.
    expect(payloads[0]).toContain('"adminwallet":32');
  });

  test("a yearly tariff is priced per year from the yearly wallet quota", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, {
      user: "owner",
      payer: "self-owner",
      year: true,
    });
    mockRequest.use(
      subscriptionBalanceHandler({
        remainingBalance: 6727,
        remainingBalanceInWalletCurrency: 6727,
      }),
    );

    const dialog = await openMigrationDialog(page, baseUrl);

    await expect(dialog).toContainText("Current tariff");
    await expect(dialog).toContainText("$6,820 /year");
    await expect(dialog).toContainText("Refund to wallet");
    await expect(dialog).toContainText("+ $6,727.00");

    await expect(dialog).toContainText("Admins: 32 × $240");
    await expect(dialog).toContainText("$7,680 /year");
    await expect(dialog).toContainText("- $6,777.00");
    await expect(dialog).toContainText("Due on your card today");
    await expect(dialog).toContainText("$903.00");
    await expect(dialog).toContainText("Then $7,680/year auto-renews");
    await expect(dialog).not.toContainText("/mo");

    const confirmButton = dialog.getByTestId("migrate_to_wallet_confirm_button");
    await expect(confirmButton).toContainText("Pay $903.00");

    await dialog.getByTestId("migrate_to_wallet_agree_checkbox").click();
    await expect(confirmButton).toBeEnabled();

    await expectScreenshot(page, [
      "desktop",
      "tariff-plan",
      "migrate-yearly.png",
    ]);
  });

  test("confirming a yearly migration sends adminwalletyear", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    useSaasBilling(mockRequest, {
      user: "owner",
      payer: "self-owner",
      year: true,
    });
    mockRequest.use(subscriptionBalanceHandler());

    const payloads: string[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        request.url().includes("subscription/movetowallet")
      )
        payloads.push(request.postData() ?? "");
    });

    const dialog = await openMigrationDialog(page, baseUrl);

    await dialog.getByTestId("migrate_to_wallet_agree_checkbox").click();
    await dialog.getByTestId("migrate_to_wallet_confirm_button").click();

    await expect(dialog).toHaveCount(0);

    expect(payloads).toHaveLength(1);
    expect(payloads[0]).toContain('"adminwalletyear":32');
    expect(payloads[0]).not.toContain('"adminwallet":');
  });
});

test.describe("Tariff plan limits", () => {
  test.beforeEach(async ({ mockRequest, page }) => {
    useSaasBilling(mockRequest, { user: "owner", payer: "self-owner" });
    mockRequest.use(
      walletTariffHandler(),
      calculateWalletHandler(93.5),
      walletServicesHandler(),
      balanceHandler(500),
    );
    await page.clock.setSystemTime(PAID_NOW);
  });

  test("a non-profit portal sees the benefits without the price calculator", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(nonProfitQuotaHandler());

    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByText("Benefits", { exact: true })).toBeVisible(
      AFTER_ESTIMATE,
    );
    await expect(page.getByTestId("quantity_picker_input")).toHaveCount(0);
    await expect(page.getByText("Total due today")).toHaveCount(0);
    await expect(page.getByTestId("top_up_wallet_button")).toHaveCount(0);

    await expectScreenshot(page, ["desktop", "tariff-plan", "non-profit.png"]);
  });

  test("more admins than the plan allows turn into a sales request", async ({
    page,
    baseUrl,
  }) => {
    await page.goto(`${baseUrl}/billing/tariff-plan`);

    const input = page.getByTestId("quantity_picker_input");
    await expect(input).toBeVisible(AFTER_ESTIMATE);
    await input.fill("1000");

    const requestButton = page.getByTestId("sales_request_button");
    await expect(requestButton).toBeVisible(AFTER_ESTIMATE);
    await expect(page.getByText("Total due today")).toHaveCount(0);

    await expectScreenshot(page, ["desktop", "tariff-plan", "sales-request.png"]);

    await requestButton.click();

    await expect(page.getByText("Sales department request")).toBeVisible();
    await expect(
      page.getByText("The sales team will contact you after creating the request."),
    ).toBeVisible();
  });
});

test.describe("Tariff plan: a top-up that fails", () => {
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

  const trackPurchase = (page: Page) => {
    const requests: string[] = [];
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (
        pathname.endsWith("/portal/payment/deposit") ||
        pathname.endsWith("/portal/payment/updatewallet")
      )
        requests.push(`${request.method()} ${pathname.split("/").pop()}`);
    });
    return requests;
  };

  const addManagerOnShortBalance = async (page: Page, baseUrl: string) => {
    await page.goto(`${baseUrl}/billing/tariff-plan`);

    await expect(page.getByTestId("quantity_picker_input")).toBeVisible();
    await page.getByTestId("quantity_picker_plus_icon").click();

    await expect(planButton(page)).toContainText(
      "Top up & Upgrade",
      AFTER_ESTIMATE,
    );
    await expect(planButton(page)).toBeEnabled();
  };

  const expectToastScreenshot = async (page: Page, name: string) => {
    await page.getByTestId("toast-content").hover();
    await expectScreenshot(page, ["desktop", "tariff-plan", name], {
      animations: "allow",
    });
  };

  test.beforeEach(async ({ mockRequest, page }) => {
    useSaasBilling(mockRequest, { user: "owner", payer: "self-owner" });
    mockRequest.use(
      walletTariffHandler(),
      calculateWalletHandler(93.5),
      walletServicesHandler(),
    );
    await page.clock.setSystemTime(PAID_NOW);
  });

  test("a declined top-up changes no plan and names the decline", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      http.post(apiUrl("portal/payment/deposit"), () => jsonResponse(false)),
    );
    const requests = trackPurchase(page);

    await addManagerOnShortBalance(page, baseUrl);
    await planButton(page).click();

    await expect(page.getByTestId("toast-content")).toContainText(DECLINED);
    expect(requests).toEqual(["POST deposit"]);
    await expect(planButton(page)).toBeEnabled();

    await expectToastScreenshot(page, "top-up-declined.png");
  });

  test("a top-up nobody confirmed changes no plan and asks to check the balance", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(http.post(apiUrl("portal/payment/deposit"), billingFailed));
    const requests = trackPurchase(page);

    await addManagerOnShortBalance(page, baseUrl);
    await planButton(page).click();

    await expect(page.getByTestId("toast-content")).toContainText(UNCONFIRMED);
    expect(requests).toEqual(["POST deposit"]);
    await expect(planButton(page)).toBeEnabled();

    await expectToastScreenshot(page, "top-up-unconfirmed.png");
  });
});
