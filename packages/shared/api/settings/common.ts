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

import type { AxiosRequestConfig } from "axios";
import {
  CapabilitiesApi,
  CommonSettingsApi,
  DeepLinkHandlingMode,
  FolderType as SdkFolderType,
  GreetingSettingsApi,
  LicenseApi,
  SecurityAccessToDevToolsApi,
  SecurityBannersVisibilityApi,
} from "@onlyoffice/docspace-api-sdk";

import type { FolderType } from "../../enums";
import type { Nullable } from "../../types";
import { request } from "../client";
import {
  call,
  confirmOptions,
  createSdkApi,
  requireEnum,
  sdkOptions,
} from "../sdk";
import type {
  TCapabilities,
  TCustomSchema,
  TInvitationSettings,
  TPaymentSettings,
  TPortalCultures,
  TSettings,
  TTimeZone,
  TVersionBuild,
} from "./types";

type THeaders = Nullable<AxiosRequestConfig["headers"]>;

const capabilitiesApi = createSdkApi(CapabilitiesApi);
const commonSettingsApi = createSdkApi(CommonSettingsApi);
const devToolsAccessApi = createSdkApi(SecurityAccessToDevToolsApi);
const bannersVisibilityApi = createSdkApi(SecurityBannersVisibilityApi);
const greetingSettingsApi = createSdkApi(GreetingSettingsApi);
const licenseApi = createSdkApi(LicenseApi);

export function getSettings(withPassword = false, headers: THeaders = null) {
  return call<TSettings>(
    commonSettingsApi.getPortalSettings(
      { withpassword: withPassword },
      sdkOptions({ skipRedirect: true, ...(headers ? { headers } : {}) }),
    ),
  );
}

export function getPortalCultures(signal?: AbortSignal) {
  return call<TPortalCultures>(
    commonSettingsApi.getSupportedCultures(sdkOptions({ signal })),
  );
}

export function getPortalTimezones(
  confirmKey: Nullable<string> = null,
  signal?: AbortSignal,
) {
  return call<TTimeZone[]>(
    commonSettingsApi.getTimeZones(
      sdkOptions({ ...confirmOptions(confirmKey), signal }),
    ),
  );
}

export function setLanguageAndTime(lng: string, timeZoneID: string) {
  return request({
    method: "put",
    url: "/settings/timeandlanguage",
    data: { lng, timeZoneID },
  });
}

export function setGreetingSettings(title: string) {
  return call(
    greetingSettingsApi.saveGreetingSettings({
      greetingSettingsRequestDto: { title },
    }),
  );
}

export function getGreetingSettingsIsDefault(signal?: AbortSignal) {
  return call<boolean>(
    greetingSettingsApi.getIsDefaultGreetingSettings(sdkOptions({ signal })),
  );
}

export function restoreGreetingSettings() {
  return call<string>(greetingSettingsApi.restoreGreetingSettings());
}

export function setDNSSettings(dnsName?: string, enable?: boolean) {
  return call(
    commonSettingsApi.saveDnsSettings({
      dnsSettingsRequestDto: { dnsName, enable },
    }),
  );
}

export function getMachineName(confirmKey: string = "") {
  return call<string>(
    commonSettingsApi.getPortalHostname(sdkOptions(confirmOptions(confirmKey))),
  );
}

export function setPortalOwner(
  email: string,
  hash: string,
  lng: string,
  timeZone: string | number | undefined,
  confirmKey: Nullable<string> | undefined,
  analytics: boolean,
  amiId: Nullable<string> = null,
) {
  const wizardRequestDto = {
    email,
    passwordHash: hash,
    lng,
    timeZone: timeZone?.toString(),
    analytics,
    ...(amiId ? { amiId } : {}),
  };

  return call(
    commonSettingsApi.completeWizard(
      { wizardRequestDto },
      sdkOptions(confirmOptions(confirmKey)),
    ),
  );
}

export function getIsLicenseRequired() {
  return call<boolean>(licenseApi.getIsLicenseRequired());
}

export function setLicense(confirmKey: Nullable<string>, data: FormData) {
  const files = data.getAll("files").filter((file) => file instanceof File);

  return call<string>(
    licenseApi.uploadLicense({ files }, sdkOptions(confirmOptions(confirmKey))),
  );
}

export function acceptLicense() {
  return call<string>(licenseApi.acceptLicense());
}

export function getPaymentSettings(signal?: AbortSignal) {
  return call<TPaymentSettings>(
    commonSettingsApi.getPaymentSettings(sdkOptions({ signal })),
  );
}

export async function getBuildVersion(headers: THeaders = null) {
  const options: AxiosRequestConfig = {
    method: "get",
    url: "/settings/version/build",
  };
  if (headers) options.headers = headers;

  const res = (await request(options)) as TVersionBuild;

  return res;
}

export function getCapabilities() {
  return call<TCapabilities>(capabilitiesApi.getPortalCapabilities());
}

export function getDeepLinkSettings(signal?: AbortSignal) {
  return call<{ handlingMode: number }>(
    commonSettingsApi.getDeepLinkSettings(sdkOptions({ signal })),
  );
}

export function saveDeepLinkSettings(handlingMode: number) {
  return call(
    commonSettingsApi.configureDeepLink({
      deepLinkConfigurationRequestDto: {
        deepLinkSettings: {
          handlingMode: requireEnum(DeepLinkHandlingMode, handlingMode),
        },
      },
    }),
  );
}

export function getInvitationSettings(signal?: AbortSignal) {
  return call<TInvitationSettings>(
    commonSettingsApi.getTenantUserInvitationSettings(sdkOptions({ signal })),
  );
}

export function setInvitationSettings(data: TInvitationSettings) {
  return call<TInvitationSettings>(
    commonSettingsApi.updateInvitationSettings({
      tenantUserInvitationSettingsRequestDto: data,
    }),
  );
}

export function setAdManagement(hidden: boolean) {
  return call(
    bannersVisibilityApi.setTenantBannerSettings({
      tenantBannerSettingsRequestDto: { hidden },
    }),
  );
}

export function setLimitedAccessForUsers(enable: boolean) {
  return call(
    devToolsAccessApi.setTenantDevToolsAccessSettings({
      tenantDevToolsAccessSettingsRequestDto: { limitedAccessForUsers: enable },
    }),
  );
}

export async function setDefaultFolderType(folderType: FolderType) {
  const { defaultFolderType } = await call<{ defaultFolderType: FolderType }>(
    commonSettingsApi.saveDefaultFolder({
      defaultProductRequestDto: {
        defaultFolderType: requireEnum(SdkFolderType, folderType),
      },
    }),
  );

  return defaultFolderType;
}

export function getAiAccessSettings() {
  return call<{ enabled: boolean }>(
    commonSettingsApi.getTenantAiAccessSettings(),
  );
}

export function setAiAccessSettings(enabled: boolean) {
  return call<{ enabled: boolean }>(
    commonSettingsApi.setTenantAiAccessSettings({
      tenantAiAccessSettingsRequestDto: { enabled },
    }),
  );
}

export async function getCustomSchemaList() {
  const res = (await request({
    method: "get",
    url: `settings/customschemas`,
  })) as TCustomSchema[];

  return res;
}

export function setCurrentSchema(id: string) {
  return request({
    method: "post",
    url: "settings/customschemas",
    data: { id },
  });
}

export function setCustomSchema(
  userCaption: string,
  usersCaption: string,
  groupCaption: string,
  groupsCaption: string,
  userPostCaption: string,
  regDateCaption: string,
  groupHeadCaption: string,
  guestCaption: string,
  guestsCaption: string,
) {
  const data = {
    userCaption,
    usersCaption,
    groupCaption,
    groupsCaption,
    userPostCaption,
    regDateCaption,
    groupHeadCaption,
    guestCaption,
    guestsCaption,
  };
  return request({
    method: "put",
    url: `settings/customschemas`,
    data,
  });
}

export function getCurrentCustomSchema(id: string) {
  return request({
    method: "get",
    url: `settings/customschemas/${id}`,
  });
}
