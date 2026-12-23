// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { beforeEach, describe, expect, it, vi } from "vitest";

import { request } from "../../api/client";
import { getDocsConnectInfo } from "../../api/docs-connect";
import {
  getDocsConnectCurrency,
  isDocsConnectPricedInWalletCurrency,
} from "../../api/docs-connect/currency";

vi.mock("../../api/client", () => ({ request: vi.fn() }));

const mockedRequest = vi.mocked(request);

const infoOf = async (balance: unknown, currencies: unknown = null) => {
  mockedRequest.mockImplementation(async ({ url }) => {
    if (url === "/portal/payment/customer/balance") return balance;
    if (url === "/portal/payment/accounting/currencies") {
      if (currencies instanceof Error) throw currencies;
      return currencies;
    }
    if (url?.endsWith("/tenant")) return {};

    return null;
  });

  return getDocsConnectInfo();
};

const walletOf = async (balance: unknown) => (await infoOf(balance))?.wallet;

describe("getDocsConnectInfo wallet", () => {
  beforeEach(() => {
    mockedRequest.mockReset();
  });

  it("reads the sub-account in the currency of the account", async () => {
    const wallet = await walletOf({
      accountCurrency: "EUR",
      subAccounts: [
        { currency: "USD", amount: 3 },
        { currency: "EUR", amount: 12.5 },
      ],
    });

    expect(wallet).toEqual({ availableCredits: 12.5, currency: "EUR" });
  });

  it("keeps the currency of an account with no sub-account", async () => {
    const wallet = await walletOf({ accountCurrency: "EUR", subAccounts: [] });

    expect(wallet).toEqual({ availableCredits: 0, currency: "EUR" });
  });

  it("falls back to the first sub-account without an account currency", async () => {
    const wallet = await walletOf({
      subAccounts: [{ currency: "GBP", amount: 7 }],
    });

    expect(wallet).toEqual({ availableCredits: 7, currency: "GBP" });
  });

  it("gives no wallet for a portal without one", async () => {
    expect(await walletOf(0)).toBeNull();
  });
});

describe("getDocsConnectCurrency", () => {
  beforeEach(() => {
    mockedRequest.mockReset();
  });

  it("takes the currency new accounts open in when there is no wallet", async () => {
    const info = await infoOf(0, [{ code: "EUR" }, { code: "USD" }]);

    expect(getDocsConnectCurrency(info)).toBe("EUR");
  });

  it("prefers the currency of the wallet", async () => {
    const info = await infoOf({ accountCurrency: "CNY", subAccounts: [] }, [
      { code: "EUR" },
    ]);

    expect(getDocsConnectCurrency(info)).toBe("CNY");
    expect(mockedRequest).not.toHaveBeenCalledWith(
      expect.objectContaining({ url: "/portal/payment/accounting/currencies" }),
    );
  });

  it("falls back to USD when the currencies cannot be read", async () => {
    const info = await infoOf(0, new Error("Network Error"));

    expect(getDocsConnectCurrency(info)).toBe("USD");
  });
});

describe("DocsConnect price currency", () => {
  const prices = (currency?: string) => ({
    pricePerUser: 2,
    devPackPrice: 1,
    currency,
  });

  it("takes the currency of the prices when there is no wallet", () => {
    const info = { wallet: null, prices: prices("EUR"), defaultCurrency: "USD" };

    expect(getDocsConnectCurrency(info)).toBe("EUR");
    expect(isDocsConnectPricedInWalletCurrency(info)).toBe(true);
  });

  it("tells a price in another currency than the wallet", () => {
    const wallet = { availableCredits: 5, currency: "EUR" };

    expect(
      isDocsConnectPricedInWalletCurrency({ wallet, prices: prices("USD") }),
    ).toBe(false);
    expect(
      isDocsConnectPricedInWalletCurrency({ wallet, prices: prices("EUR") }),
    ).toBe(true);
    expect(
      isDocsConnectPricedInWalletCurrency({ wallet, prices: prices() }),
    ).toBe(true);
  });
});
