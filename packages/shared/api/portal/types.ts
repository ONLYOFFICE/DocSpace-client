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

import { TError } from "../../utils/axiosClient";
import type {
  BackupStorageType,
  EmployeeType,
  QuotaState,
  TariffState,
} from "../../enums";
import type { Nullable } from "../../types";

export type TQuotas = {
  id: number;
  quantity: number;
  wallet?: boolean;
  dueDate?: string;
  nextQuantity?: number;
  nextQuota?: number;
  state?: QuotaState;
};

export type TPortalTariff = {
  id: number;
  state: TariffState;
  dueDate: Date;
  delayDueDate: Date;
  licenseDate: Date;
  customerId: string;
  portalStatus?: number;
  restricted?: boolean;
  quotas: TQuotas[];
  enterprise: boolean;
  developer: boolean;
  openSource: boolean;
};

export type TBasePaymentFeature = {
  id: string;
  type: string;
  priceTitle?: string;
  image?: string;
  used?: {
    value: number;
    title?: string;
  };
};

export type TStringPaymentFeature = TBasePaymentFeature & {
  title: string;
  value?: number;
};

export type TNumericPaymentFeature = TBasePaymentFeature & {
  value: number;
};

export type TBooleanPaymentFeature = TBasePaymentFeature & {
  value: boolean;
};

export type TPaymentFeature =
  | TNumericPaymentFeature
  | TBooleanPaymentFeature
  | TStringPaymentFeature;

export type TPaymentQuota = {
  id: number;
  title: string;
  price: {
    value: number;
    currencySymbol?: string;
    isoCurrencySymbol?: string;
  };
  nonProfit: boolean;
  free: boolean;
  trial: boolean;
  serviceName?: string;
  features: TPaymentFeature[];
  usersQuota: {
    defaultQuota: number;
    enableQuota: boolean;
  };
  roomsQuota: {
    defaultQuota: number;
    enableQuota: boolean;
  };
  tenantCustomQuota: {
    quota: number;
    enableQuota: boolean;
  };
  aiAgentsQuota: {
    defaultQuota: number;
    enableQuota: boolean;
  };
};

export type TPortal = {
  tenantAlias: string;
  calls: boolean;
  creationDateTime: Date;
  tenantId: number;
  industry: number;
  language: string;
  lastModified: Date;
  name: string;
  ownerId: string;
  region?: string | null;
  paymentId: string;
  spam: boolean;
  status: number;
  statusChangeDate: Date;
  timeZone: string;
  trustedDomains: string[];
  trustedDomainsType: number;
  version: number;
  versionChanged: Date;
  /** Custom DNS name; present when a mapped domain is configured */
  mappedDomain?: string;
};

export type TTariff = {
  id: number;
  state: number;
  dueDate: Date;
  delayDueDate: Date;
  licenseDate: Date;
  customerId: string;
  quotas: TQuotas[];
};

export type TRestoreProgress = {
  progress: number;
  error?: TError;
};

export type TBackupHistory = {
  id: string;
  fileName: string;
  storageType: BackupStorageType;
  createdOn: string;
  expiresOn: string;
};

export type TBackupSchedule = {
  backupsStored: number;
  cronParams: {
    day: number;
    hour: number;
    period: number;
  };
  dump: boolean;
  lastBackupTime: string;
  storageParams: {
    folderId: string;
    module?: string;
    tenantId?: string;
  };
  storageType: BackupStorageType;
};

export type TBackupStorageParam = {
  key?: unknown;
  value?: unknown;
};

export type TInvitationLink = {
  id: string;
  employeeType: EmployeeType;
  expiration: string;
  isExpired: boolean;
  maxUseCount: Nullable<number>;
  currentUseCount: number;
  url: string;
};

export type TStorageRegion = {
  displayName: string;
  originalSystemName: string;
  partitionDnsSuffix: string;
  partitionName: string;
  systemName: string;
};

export type TBackupProgress = {
  progress: number;
  error?: TError;
  warning?: string;
  link?: string;
  isCompleted: boolean;
};

export type TDocServerLicense = {
  branding: boolean;
  customization: boolean;
  timeLimited: boolean;
  end_date: string;
  trial: boolean;
  customer_id: string;
  resource_key: string;
  users_count: number;
  users_expire: number;
  connections: number;
  docspace_dev: boolean;
};

export type TLicenseQuota = {
  userQuota: Record<string, string>;
  license: TDocServerLicense;
  totalUsers: number;
  portalUsers: number;
  externalUsers: number;
  licenseTypeByUsers: boolean;
};

export type TCustomerInfo = {
  paymentMethodStatus: number;
  isDelayedPaymentMethod?: boolean;
  email: string | null;
  portalId: string | null;
  payer: {
    avatar: string;
    avatarMax: string;
    avatarMedium: string;
    avatarOriginal: string;
    avatarSmall: string;
    displayName: string;
    hasAvatar: boolean;
    id: string;
    isAnonim: boolean;
    profileUrl: string;
  } | null;
};

export type TBalance =
  | {
      accountNumber?: number;
      accountCurrency?: string;
      subAccountNumber?: number;
      subAccounts: { currency: string; amount: number }[];
    }
  | 0
  | null;

export type TTransactionCollection = {
  date: string;
  service?: string;
  serviceUnit?: string;
  quantity: number;
  amount: number;
  credit: number;
  debit: number;
  currency: string;
  description: string;
  details: string;
  participantName?: string;
  participantDisplayName?: string;
};

export type TTransactionHistory = {
  collection: TTransactionCollection[];
  offset: number;
  limit: number;
  totalQuantity: number;
  totalPage: number;
  currentPage: number;
};

export type TAutoTopUpSettings = {
  enabled: boolean;
  minBalance: number;
  upToBalance: number;
  currency: string | null;
};

export type TAiModelAvailabilitySettingsResponse =
  | []
  | {
      models: string[];
    };

export type TWalletPaymentCalculation = {
  operationId: number;
  amount: number;
  currency: string;
  quantity: number;
};

export type TransactionHistoryReport = {
  id: string;
  error: string;
  percentage: number;
  isCompleted: boolean;
  status: number;
  resultFileId: number;
  resultFileName: string;
  resultFileUrl: string;
};
