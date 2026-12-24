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

import {
  PaymentApi,
  ServiceLimitPeriod,
  TenantWalletService,
  type ProductQuantityType,
} from "@onlyoffice/docspace-api-sdk";
import type {
  TAccountingPrice,
  TAiToolsPrices,
} from "@onlyoffice/apps-ui-kit/billing/types";
import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";

import type { Nullable } from "../../types";
import { request } from "../client";
import { call, createSdkApi, requireEnum, sdkOptions } from "../sdk";
import type {
  TAiModelAvailabilitySettingsResponse,
  TBalance,
  TCustomerInfo,
  TPaymentQuota,
  TransactionHistoryReport,
  TWalletPaymentCalculation,
} from "./types";

const paymentApi = createSdkApi(PaymentApi);

export async function getPortalPaymentQuotas(signal?: AbortSignal) {
  return call<TPaymentQuota[]>(paymentApi.getPaymentQuotas({}, { signal }));
}

export async function getServicesQuotas(signal?: AbortSignal) {
  return call<TPaymentQuota[]>(paymentApi.getWalletServices({ signal }));
}

export async function getServiceQuota(
  serviceName: string,
  signal?: AbortSignal,
) {
  return call<TPaymentQuota>(
    paymentApi.getWalletService(
      { service: requireEnum(TenantWalletService, serviceName) },
      { signal },
    ),
  );
}

export async function setServiceState({
  service,
  enabled,
}: {
  service: string;
  enabled: boolean;
}) {
  return call<TPaymentQuota>(
    paymentApi.changeTenantWalletServiceState({
      changeWalletServiceStateRequestDto: {
        service: requireEnum(TenantWalletService, service),
        enabled,
      },
    }),
  );
}

export async function getPortalQuota(refresh = false, signal?: AbortSignal) {
  return call<TPaymentQuota>(
    paymentApi.getQuotaPaymentInformation(refresh ? { refresh } : {}, {
      signal,
    }),
  );
}

export async function getPaymentAccount(signal?: AbortSignal) {
  return call<string>(paymentApi.getPaymentAccount({}, { signal }));
}

export function updatePayment(adminCount: number, isYearTariff: boolean) {
  return call(
    paymentApi.updatePayment({
      quantityRequestDto: {
        quantity: isYearTariff
          ? { adminyear: adminCount }
          : { admin: adminCount },
      },
    }),
  );
}

export function updateWalletPayment(
  amount: Nullable<number>,
  productQuantityType: ProductQuantityType,
) {
  return call(
    paymentApi.updateWalletPayment({
      walletQuantityRequestDto: {
        quantity: { storage: amount },
        productQuantityType,
      },
    }),
  );
}

export function calcalateWalletPayment(
  amount: number,
  productQuantityType: ProductQuantityType,
  signal?: AbortSignal,
) {
  return call<TWalletPaymentCalculation>(
    paymentApi.calculateWalletPayment(
      {
        walletQuantityRequestDto: {
          quantity: { storage: amount },
          productQuantityType,
        },
      },
      { signal },
    ),
  );
}

export function getCurrencies() {
  return call(paymentApi.getPaymentCurrencies());
}

export function getPaymentTariff() {
  return request({ method: "get", url: "/portal/payment/tariff" });
}

export async function getWalletBalance(
  refresh?: boolean,
  signal?: AbortSignal,
) {
  return call<TBalance>(
    paymentApi.getCustomerBalance(refresh ? { refresh } : {}, { signal }),
  );
}

export async function getAiPrices(signal?: AbortSignal) {
  return call<Nullable<TAiToolsPrices>>(paymentApi.getAiPrices({ signal }));
}

export async function getServiceAccountingPrices(
  serviceName: string,
  signal?: AbortSignal,
) {
  return call<TAccountingPrice[]>(
    paymentApi.getAccountingServicePrices(
      { serviceName, active: true },
      { signal },
    ),
  );
}

export async function getWalletPayer(refresh?: boolean, signal?: AbortSignal) {
  const user = await call<TCustomerInfo>(
    paymentApi.getCustomerInfo(refresh ? { refresh } : {}, { signal }),
  );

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
  return call<boolean | null | undefined>(
    paymentApi.topUpDeposit(
      { topUpDepositRequestDto: { amount, currency } },
      sdkOptions({ timeout: DEPOSIT_TIMEOUT }),
    ),
  );
}

export async function startTransactionHistoryReport(
  startDate: string,
  endDate: string,
  credit: boolean,
  debit: boolean,
  participantName?: string,
  serviceName?: string,
) {
  return call<TransactionHistoryReport>(
    paymentApi.createCustomerOperationsReport({
      customerOperationsReportRequestDto: {
        startDate,
        endDate,
        credit,
        debit,
        ...(participantName && { participantName }),
        ...(serviceName && { serviceName: [serviceName] }),
      },
    }),
  );
}

export async function checkTransactionHistoryReport() {
  return call<TransactionHistoryReport>(
    paymentApi.getCustomerOperationsReport(),
  );
}

export const getAiModelRestrictions = async (signal?: AbortSignal) => {
  return call<TAiModelAvailabilitySettingsResponse>(
    paymentApi.getRestrictedAiModels({ signal }),
  );
};

export const setAiModelRestrictions = async (
  models: string[],
  signal?: AbortSignal,
) => {
  return call(
    paymentApi.setRestrictedAiModels(
      { setRestrictedAiModelsRequestDto: { models: new Set(models) } },
      { signal },
    ),
  );
};

export async function setUserAILimits(
  userIds: string[],
  amountValue: number,
  period: string,
) {
  return call<number>(
    paymentApi.setParticipantServiceLimits({
      setParticipantServiceLimitsRequestDto: {
        userIds,
        amountValue,
        period: requireEnum(ServiceLimitPeriod, period),
      },
    }),
  );
}

export async function deleteServiceLimit(id: number) {
  await call(paymentApi.deleteServiceLimit({ id }));
}
