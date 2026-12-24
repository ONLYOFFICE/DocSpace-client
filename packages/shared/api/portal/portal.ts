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
  PortalQuotaApi,
  PortalSettingsApi,
} from "@onlyoffice/docspace-api-sdk";

import type { Nullable } from "../../types";
import { request } from "../client";
import { call, confirmOptions, createSdkApi, sdkOptions } from "../sdk";
import type { TLicenseQuota, TPortal, TPortalTariff } from "./types";

const portalSettingsApi = createSdkApi(PortalSettingsApi);
const portalQuotaApi = createSdkApi(PortalQuotaApi);

export async function getPortal(signal?: AbortSignal) {
  return call<TPortal>(portalSettingsApi.getPortalInformation({ signal }));
}

export async function getPortalTariff(refresh = false, signal?: AbortSignal) {
  return call<TPortalTariff>(
    portalQuotaApi.getPortalTariff(refresh ? { refresh } : {}, { signal }),
  );
}

export async function getLicenseQuota() {
  return request<TLicenseQuota>({
    baseURL: "/apisystem",
    method: "get",
    url: "/portal/licensequota",
    params: {
      useCache: false,
    },
  });
}

export function setPortalRename(alias: string) {
  return request({
    method: "put",
    url: "/portal/portalrename",
    data: { alias },
  });
}

export function sendSuspendPortalEmail() {
  return call(portalSettingsApi.sendSuspendInstructions());
}

export function sendDeletePortalEmail() {
  return call(portalSettingsApi.sendDeleteInstructions());
}

export function suspendPortal(confirmKey: Nullable<string> = null) {
  return call(portalSettingsApi.suspendPortal(confirmOptions(confirmKey)));
}

export function continuePortal(confirmKey: Nullable<string> = null) {
  return call(portalSettingsApi.continuePortal(confirmOptions(confirmKey)));
}

export function unblockPortal(confirmKey: Nullable<string> = null) {
  return call(
    portalSettingsApi.unblockPortal(
      sdkOptions({
        ...confirmOptions(confirmKey),
        // 401 here refuses the link (an earlier block, or the portal is no longer
        // blocked), not a session: it must reach the caller instead of signing out.
        skipLogout: true,
      }),
    ),
  );
}

export function deletePortal(confirmKey: Nullable<string> = null) {
  return call(portalSettingsApi.deletePortal(confirmOptions(confirmKey)));
}
