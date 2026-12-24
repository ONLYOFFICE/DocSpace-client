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

// @ts-nocheck

import type { TAccountingPrice } from "@onlyoffice/apps-ui-kit/billing/types";
import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";
import { request } from "../client";
import type {
  TBalance,
  TCustomerInfo,
  TPaymentQuota,
  TransactionHistoryReport,
} from "./types";

export async function getPortalPaymentQuotas(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: "/portal/payment/quotas",
    signal,
  })) as TPaymentQuota[];

  return res;
}

export async function getServicesQuotas(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: "/portal/payment/walletservices",
    signal,
  })) as TPaymentQuota[];

  return res;
}

export async function getServiceQuota(
  serviceName?: string,
  signal?: AbortSignal,
) {
  const res = (await request({
    method: "get",
    url: `/portal/payment/walletservice?service=${serviceName}`,
    signal,
  })) as TPaymentQuota;

  return res;
}

export async function setServiceState(data: {
  service: string;
  enabled: boolean;
}) {
  const res = (await request({
    method: "post",
    url: "/portal/payment/servicestate",
    data,
  })) as TPaymentQuota;

  return res;
}

export async function getPortalQuota(refresh = false, signal?: AbortSignal) {
  const params = refresh ? { refresh: true } : {};
  // console.log("getPortalQuota", { params });
  const res = (await request({
    method: "get",
    url: "/portal/payment/quota",
    params,
    signal,
  })) as TPaymentQuota;

  return res;
}

export async function getPaymentAccount(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: "/portal/payment/account",
    signal,
  })) as string;

  return res;
}

export function updatePayment(adminCount, isYearTariff) {
  const data = isYearTariff ? { adminyear: adminCount } : { admin: adminCount };

  return request({
    method: "put",
    url: `/portal/payment/update`,
    data: {
      quantity: data,
    },
  });
}

export function updateWalletPayment(
  amount: number | null,
  productQuantityType: number,
) {
  return request({
    method: "put",
    url: `/portal/payment/updatewallet`,
    data: {
      quantity: {
        storage: amount,
      },
      productQuantityType,
    },
  });
}

export function calcalateWalletPayment(
  amount: number,
  productQuantityType: number,
  signal?: AbortSignal,
) {
  return request({
    method: "put",
    url: `/portal/payment/calculatewallet`,
    data: {
      quantity: {
        storage: amount,
      },
      productQuantityType,
    },
    signal,
  }) as {
    operationId: number;
    amount: number;
    currency: string;
    quantity: number;
  };
}

export function getCurrencies() {
  return request({ method: "get", url: "/portal/payment/currencies" });
}

export function getPaymentTariff() {
  return request({ method: "get", url: "/portal/payment/tariff" });
}

export async function getWalletBalance(
  refresh?: boolean,
  signal?: AbortSignal,
) {
  const params = refresh ? { refresh: true } : {};

  return request({
    method: "get",
    url: `/portal/payment/customer/balance`,
    params,
    signal,
  }) as TBalance;
}

export async function getAiPrices(signal?: AbortSignal) {
  return request({
    method: "get",
    url: `/portal/payment/ai-prices`,
    signal,
  });
}

export async function getServiceAccountingPrices(
  serviceName: string,
  signal?: AbortSignal,
) {
  return (await request({
    method: "get",
    url: `/portal/payment/accounting/prices/${serviceName}`,
    params: { active: true },
    signal,
  })) as TAccountingPrice[];
}

export async function getWalletPayer(refresh?: boolean, signal?: AbortSignal) {
  const params = refresh ? { refresh: true } : {};

  const user = (await request({
    method: "get",
    url: `/portal/payment/customerinfo`,
    params,
    signal,
  })) as TCustomerInfo;

  if (user && user.payer?.displayName) {
    user.payer.displayName = Encoder.htmlDecode(user.payer.displayName);
  }

  return user;
}

// Longer than the server waits for the billing service (60 s) and then for the
// balance (about 15 s): a client that gives up first reads the old balance while
// the charge is still on its way.
const DEPOSIT_TIMEOUT = 120_000;

export async function saveDeposite(amount: number, currency: string) {
  return request({
    method: "post",
    url: "/portal/payment/deposit",
    timeout: DEPOSIT_TIMEOUT,
    data: {
      amount,
      currency,
    },
  }) as Promise<boolean | null | undefined>;
}

export async function startTransactionHistoryReport(
  startDate: string,
  endDate: string,
  credit: boolean,
  debit: boolean,
  participantName?: string,
  serviceName?: string,
) {
  const data = {
    startDate,
    endDate,
    credit,
    debit,
  };

  if (participantName) {
    data.participantName = participantName;
  }

  if (serviceName) {
    data.serviceName = serviceName;
  }

  const options = {
    method: "post",
    url: "/portal/payment/customer/operationsreport",
    data,
  };
  const res = (await request(options)) as TransactionHistoryReport;

  return res;
}

export async function checkTransactionHistoryReport() {
  const options = {
    method: "get",
    url: "/portal/payment/customer/operationsreport",
  };
  const res = (await request(options)) as TransactionHistoryReport;

  return res;
}

export type TAiModelAvailabilitySettingsResponse =
  | []
  | {
      models: string[];
    };

export const getAiModelRestrictions = async (signal?: AbortSignal) => {
  return request({
    method: "get",
    url: "/portal/payment/ai-model/restrictions",
    signal,
  }) as Promise<TAiModelAvailabilitySettingsResponse>;
};

export const setAiModelRestrictions = async (
  models: string[],
  signal?: AbortSignal,
) => {
  return request({
    method: "put",
    url: "/portal/payment/ai-model/restrictions",
    data: { models },
    signal,
  });
};

export async function setUserAILimits(
  userIds: string[],
  amountValue: number,
  period: string,
) {
  const res = (await request({
    method: "put",
    url: "/portal/payment/servicelimit/participants",
    data: { userIds, amountValue, period },
  })) as number;

  return res;
}

export async function deleteServiceLimit(id: number) {
  await request({
    method: "delete",
    url: `/portal/payment/servicelimit/${id}`,
  });
}
