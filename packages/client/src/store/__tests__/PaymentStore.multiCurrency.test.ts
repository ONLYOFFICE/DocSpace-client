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

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@docspace/shared/store", () => ({
  authStore: { language: "en" },
  settingsStore: {},
}));

vi.mock("@docspace/shared/api/portal", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@docspace/shared/api/portal")>()),
  getWalletBalance: vi.fn(),
  getDefaultWalletCurrency: vi.fn(),
}));

import {
  getDefaultWalletCurrency,
  getWalletBalance,
} from "@docspace/shared/api/portal";
import type { UserStore } from "@docspace/shared/store/UserStore";
import type { CurrentQuotasStore } from "@docspace/shared/store/CurrentQuotaStore";
import type { CurrentTariffStatusStore } from "@docspace/shared/store/CurrentTariffStatusStore";
import { BACKUP_SERVICE } from "@onlyoffice/apps-ui-kit/billing/constants";

import PaymentStore, { TOTAL_SIZE } from "../PaymentStore";

const mockedGetWalletBalance = vi.mocked(getWalletBalance);
const mockedGetDefaultWalletCurrency = vi.mocked(getDefaultWalletCurrency);

const EURO_ACCOUNT = {
  accountCurrency: "EUR",
  subAccounts: [
    { currency: "USD", amount: 3 },
    { currency: "EUR", amount: 12.5 },
  ],
};

const createStore = () =>
  new PaymentStore(
    {} as UserStore,
    {} as CurrentTariffStatusStore,
    {} as CurrentQuotasStore,
  );

const setPrice = (store: PaymentStore, service: string, currency?: string) =>
  store.servicesQuotasFeatures.set(service, {
    id: service,
    price: { value: 2, isoCurrencySymbol: currency },
  } as unknown as Parameters<typeof store.servicesQuotasFeatures.set>[1]);

describe("PaymentStore wallet currency", () => {
  beforeEach(() => {
    mockedGetWalletBalance.mockReset();
    mockedGetDefaultWalletCurrency.mockReset();
  });

  it("takes the balance and the currency of the account, not of the first sub-account", async () => {
    mockedGetWalletBalance.mockResolvedValue(EURO_ACCOUNT);
    const store = createStore();

    expect(await store.fetchWalletBalance()).toBe(12.5);
    expect(store.walletCodeCurrency).toBe("EUR");
    expect(store.formatWalletCurrency()).toContain("12.50");
    expect(mockedGetDefaultWalletCurrency).not.toHaveBeenCalled();
  });

  it("keeps the account currency over the one of the prices", async () => {
    mockedGetWalletBalance.mockResolvedValue(EURO_ACCOUNT);
    const store = createStore();
    setPrice(store, BACKUP_SERVICE, "USD");

    await store.fetchWalletBalance();

    expect(store.walletCodeCurrency).toBe("EUR");
  });

  it("asks for the currency of new accounts once when the portal has no wallet", async () => {
    mockedGetWalletBalance.mockResolvedValue(0);
    mockedGetDefaultWalletCurrency.mockResolvedValue("EUR");
    const store = createStore();

    expect(await store.fetchWalletBalance()).toBe(0);
    await store.fetchWalletBalance();

    expect(store.walletCodeCurrency).toBe("EUR");
    expect(mockedGetDefaultWalletCurrency).toHaveBeenCalledTimes(1);
  });

  it("takes the currency of the prices without a wallet and asks for no other", async () => {
    mockedGetWalletBalance.mockResolvedValue(0);
    const store = createStore();
    setPrice(store, TOTAL_SIZE, "CNY");

    await store.fetchWalletBalance();

    expect(store.walletCodeCurrency).toBe("CNY");
    expect(mockedGetDefaultWalletCurrency).not.toHaveBeenCalled();
  });

  it("stays in USD when no currency can be read", async () => {
    mockedGetWalletBalance.mockResolvedValue(0);
    mockedGetDefaultWalletCurrency.mockResolvedValue(null);
    const store = createStore();

    await store.fetchWalletBalance();

    expect(store.walletCodeCurrency).toBe("USD");
  });
});

describe("PaymentStore.isBackupPricedInWalletCurrency", () => {
  it.each([
    ["EUR", true],
    ["USD", false],
    // An older server names no currency: the price is taken for the wallet's.
    [undefined, true],
  ])("a backup priced in %s for a wallet in EUR: %s", (currency, expected) => {
    const store = createStore();
    store.walletBalanceData = EURO_ACCOUNT;
    setPrice(store, BACKUP_SERVICE, currency);

    expect(store.isBackupPricedInWalletCurrency).toBe(expected);
  });
});
