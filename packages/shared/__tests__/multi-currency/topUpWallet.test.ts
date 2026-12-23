// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../api/portal", () => ({
  getWalletBalance: vi.fn(),
  saveDeposite: vi.fn(),
}));

import { getWalletBalance, saveDeposite } from "../../api/portal";

import {
  readWalletCredits,
  TopUpError,
  topUpWallet,
} from "../../utils/topUpWallet";

const mockedSaveDeposite = vi.mocked(saveDeposite);
const mockedGetWalletBalance = vi.mocked(getWalletBalance);

const requestError = (status?: number) =>
  Object.assign(new Error("Request failed"), {
    response: status === undefined ? undefined : { status },
  });

const failureOf = async () => {
  const error = await topUpWallet(8, "EUR").catch((e: unknown) => e);

  return error instanceof TopUpError ? error.failure : error;
};

describe("topUpWallet after a 502", () => {
  beforeEach(() => {
    mockedSaveDeposite.mockReset();
  });

  it("passes on a 502 the portal answered itself, before the charge", async () => {
    const error = Object.assign(requestError(502), {
      response: { status: 502, data: { statusCode: 502, error: { message: "Bad Gateway" } } },
    });
    mockedSaveDeposite.mockRejectedValue(error);

    expect(await failureOf()).toBe(error);
  });

  it("treats a 502 of a proxy as unconfirmed", async () => {
    mockedSaveDeposite.mockRejectedValue(
      Object.assign(requestError(502), {
        response: { status: 502, data: "<html>Bad Gateway</html>" },
      }),
    );

    expect(await failureOf()).toBe("unconfirmed");
  });
});

describe("readWalletCredits", () => {
  it("reads the sub-account in the currency of the account", async () => {
    mockedGetWalletBalance.mockResolvedValueOnce({
      accountCurrency: "EUR",
      subAccounts: [
        { currency: "USD", amount: 3 },
        { currency: "EUR", amount: 12.5 },
      ],
    });
    expect(await readWalletCredits()).toBe(12.5);

    mockedGetWalletBalance.mockResolvedValueOnce({
      accountCurrency: "EUR",
      subAccounts: [],
    });
    expect(await readWalletCredits()).toBe(0);
  });
});
