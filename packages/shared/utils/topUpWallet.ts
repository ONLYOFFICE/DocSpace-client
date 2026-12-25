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

import { getWalletBalance, saveDeposite } from "../api/portal";
import {
  getAccountCurrency,
  getWalletBalanceAmount,
} from "@onlyoffice/apps-ui-kit/billing/utils/paymentSelectors";
import type { TBalance } from "@onlyoffice/apps-ui-kit/billing/types";

import type { TTranslation } from "../types";

/**
 * Why the wallet was not topped up: the payment was declined, or nobody knows
 * whether it went through.
 */
export type TTopUpFailure = "declined" | "unconfirmed";

export class TopUpError extends Error {
  failure: TTopUpFailure;

  constructor(failure: TTopUpFailure, options?: ErrorOptions) {
    super(`Wallet top-up ${failure}`, options);
    this.name = "TopUpError";
    this.failure = failure;
  }
}

/**
 * A request that got no answer, a failure of the billing service (402) and a
 * server error say nothing about the charge: it may have been made. The other
 * answers (400, 403, 404, 429) come before it. So does a 502 of the portal
 * itself, which names the status and the error in the body; a 502 of a proxy
 * does not.
 */
const isChargeUnknown = (error: unknown) => {
  const response = (
    error as {
      response?: {
        status?: number;
        data?: { statusCode?: number; error?: unknown } | null;
      };
    } | null
  )?.response;
  const status = response?.status;

  if (status === 502 && typeof response?.data === "object")
    return !(response.data?.statusCode === 502 && response.data.error);

  return status === undefined || status === 402 || status >= 500;
};

/**
 * Charges the payment method and adds the amount to the wallet. Resolves only
 * when the payment was accepted. After a {@link TopUpError} with the failure
 * `unconfirmed` the payer can be charged twice: before another top-up, ask
 * {@link readWalletCredits} what is on the balance and do not charge without it.
 */
export const topUpWallet = async (amount: number, currency: string) => {
  let accepted: boolean | null | undefined;

  try {
    accepted = await saveDeposite(amount, currency);
  } catch (error) {
    if (isChargeUnknown(error))
      throw new TopUpError("unconfirmed", { cause: error });

    throw error;
  }

  if (accepted === false) throw new TopUpError("declined");
  if (!accepted) throw new TopUpError("unconfirmed");
};

export const isUnconfirmedTopUp = (error: unknown) =>
  error instanceof TopUpError && error.failure === "unconfirmed";

/**
 * What is on the wallet now, or null when that is unknown: the server answers a
 * failed read of the balance with an empty result, not with an error. A portal
 * without a wallet gives null as well.
 */
export const readWalletCredits = async () => {
  try {
    const balance = await getWalletBalance(true);

    if (!balance) return null;

    const wallet = balance as TBalance;
    if (!getAccountCurrency(wallet) && !balance.subAccounts?.length)
      return null;

    return getWalletBalanceAmount(wallet);
  } catch {
    return null;
  }
};

/** The error to show for a failed top-up, in the user's language. */
export const localizeTopUpError = (error: unknown, t: TTranslation) => {
  if (!(error instanceof TopUpError)) return error;

  return new Error(
    error.failure === "declined"
      ? t("Common:TopUpDeclined")
      : t("Common:TopUpUnconfirmed"),
    { cause: error },
  );
};
