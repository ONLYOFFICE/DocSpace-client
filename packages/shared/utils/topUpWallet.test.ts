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

vi.mock("../api/portal", () => ({
  getWalletBalance: vi.fn(),
  saveDeposite: vi.fn(),
}));

import { getWalletBalance, saveDeposite } from "../api/portal";

import {
  localizeTopUpError,
  readWalletCredits,
  TopUpError,
  topUpWallet,
} from "./topUpWallet";

const mockedSaveDeposite = vi.mocked(saveDeposite);

const requestError = (status?: number) =>
  Object.assign(new Error("Request failed"), {
    response: status === undefined ? undefined : { status },
  });

const failureOf = async () => {
  const error = await topUpWallet(8, "EUR").catch((e: unknown) => e);

  return error instanceof TopUpError ? error.failure : error;
};

describe("topUpWallet", () => {
  beforeEach(() => {
    mockedSaveDeposite.mockReset();
  });

  it("resolves when the payment was accepted", async () => {
    mockedSaveDeposite.mockResolvedValue(true);

    await expect(topUpWallet(8, "EUR")).resolves.toBeUndefined();
    expect(mockedSaveDeposite).toHaveBeenCalledWith(8, "EUR");
  });

  it("does not take a declined payment for a top-up", async () => {
    mockedSaveDeposite.mockResolvedValue(false);

    expect(await failureOf()).toBe("declined");
  });

  it.each([null, undefined])(
    "treats the answer %s as unconfirmed",
    async (answer) => {
      mockedSaveDeposite.mockResolvedValue(answer);

      expect(await failureOf()).toBe("unconfirmed");
    },
  );

  it.each([undefined, 402, 500, 502, 504])(
    "treats a failure with the status %s as unconfirmed",
    async (status) => {
      mockedSaveDeposite.mockRejectedValue(requestError(status));

      expect(await failureOf()).toBe("unconfirmed");
    },
  );

  it.each([400, 403, 404, 429])(
    "passes on a refusal before the charge, status %s",
    async (status) => {
      const error = requestError(status);
      mockedSaveDeposite.mockRejectedValue(error);

      expect(await failureOf()).toBe(error);
    },
  );
});

describe("readWalletCredits", () => {
  const mockedGetWalletBalance = vi.mocked(getWalletBalance);

  it("asks for a fresh balance", async () => {
    mockedGetWalletBalance.mockResolvedValue({
      subAccounts: [{ currency: "EUR", amount: 0 }],
    });

    expect(await readWalletCredits()).toBe(0);
    expect(mockedGetWalletBalance).toHaveBeenCalledWith(true);
  });

  it("tells an unknown balance from an empty wallet", async () => {
    mockedGetWalletBalance.mockResolvedValueOnce(0);
    expect(await readWalletCredits()).toBeNull();

    mockedGetWalletBalance.mockRejectedValueOnce(new Error("Network Error"));
    expect(await readWalletCredits()).toBeNull();
  });
});

describe("localizeTopUpError", () => {
  const t = (key: string) => key;

  it("says which of the two failures happened", () => {
    expect(localizeTopUpError(new TopUpError("declined"), t)).toHaveProperty(
      "message",
      "Common:TopUpDeclined",
    );
    expect(localizeTopUpError(new TopUpError("unconfirmed"), t)).toHaveProperty(
      "message",
      "Common:TopUpUnconfirmed",
    );
  });

  it("leaves any other error as it is", () => {
    const error = requestError(403);

    expect(localizeTopUpError(error, t)).toBe(error);
  });
});
