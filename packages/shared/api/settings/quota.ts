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

import { SettingsQuotaApi } from "@onlyoffice/docspace-api-sdk";

import { request } from "../client";
import type { TPaymentQuota } from "../portal/types";
import { call, createSdkApi } from "../sdk";

const settingsQuotaApi = createSdkApi(SettingsQuotaApi);

type TTenantQuotaSettings = {
  tenantId: number;
  quota: number | string;
};

export function setDefaultUserQuota(
  enableQuota: boolean,
  defaultQuota: number,
) {
  return request({
    method: "post",
    url: "/settings/userquotasettings",
    data: { enableQuota, defaultQuota },
  });
}

export function setDefaultRoomQuota(
  enableQuota: boolean,
  defaultQuota: number,
) {
  return call(
    settingsQuotaApi.saveRoomQuotaSettings({
      quotaSettingsRequestDto: { enableQuota, defaultQuota },
    }),
  );
}

// The default quota of the AI section rooms (AI projects, knowledge bases,
// skill sets); read back as `aiAgentsQuota` of portal/payment/quota.
export function setDefaultAIAgentQuota(
  enableQuota: boolean,
  defaultQuota: number,
) {
  return call(
    settingsQuotaApi.saveAiAgentQuotaSettings({
      quotaSettingsRequestDto: { enableQuota, defaultQuota },
    }),
  );
}

export function getQuotaSettings(signal?: AbortSignal) {
  return call(settingsQuotaApi.getUserQuotaSettings({ signal }));
}

export function recalculateQuota() {
  return request({
    method: "get",
    url: "/settings/recalculatequota",
  });
}

export function checkRecalculateQuota(signal?: AbortSignal) {
  return request<boolean>({
    method: "get",
    url: "/settings/checkrecalculatequota",
    signal,
  });
}

export function setTenantQuotaSettings({
  tenantId,
  quota,
}: TTenantQuotaSettings) {
  return call<TPaymentQuota>(
    settingsQuotaApi.setTenantQuotaSettings({
      tenantQuotaSettingsRequestDto: { tenantId, quota: Number(quota) },
    }),
  );
}
