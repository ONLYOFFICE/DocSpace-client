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

import type { AxiosRequestConfig } from "axios";

import type { FolderType } from "../../enums";
import { request } from "../client";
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

export async function getSettings(withPassword = false, headers = null) {
  const options: AxiosRequestConfig = {
    method: "get",
    url: `/settings?withPassword=${withPassword}`,
  };

  if (headers) options.headers = headers;

  const skipRedirect = true;

  const res = (await request(options, skipRedirect)) as TSettings;

  return res;
}

export async function getPortalCultures(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: "/settings/cultures",
    signal,
  })) as TPortalCultures;

  return res;
}

export async function getPortalTimezones(
  confirmKey = null,
  signal?: AbortSignal,
) {
  const options: AxiosRequestConfig = {
    method: "get",
    url: "/settings/timezones",
    signal,
  };

  if (confirmKey) options.headers = { confirm: confirmKey };

  const res = (await request(options)) as TTimeZone[];

  return res;
}

export function setLanguageAndTime(lng, timeZoneID) {
  return request({
    method: "put",
    url: "/settings/timeandlanguage",
    data: { lng, timeZoneID },
  });
}

export function setGreetingSettings(title) {
  return request({
    method: "post",
    url: `/settings/greetingsettings`,
    data: { title },
  });
}

export function getGreetingSettingsIsDefault(signal?: AbortSignal) {
  return request({
    method: "get",
    url: `/settings/greetingsettings/isDefault`,
    signal,
  });
}

export function restoreGreetingSettings() {
  return request({
    method: "post",
    url: `/settings/greetingsettings/restore`,
  });
}

export function setDNSSettings(dnsName, enable) {
  return request({
    method: "put",
    url: "/settings/dns",
    data: { dnsName, enable },
  });
}

export async function getMachineName(confirmKey: string = "") {
  const options: AxiosRequestConfig = {
    method: "get",
    url: "/settings/machine",
  };

  if (confirmKey) options.headers = { confirm: confirmKey };

  const res = (await request(options)) as string;

  return res;
}

export function setPortalOwner(
  email,
  hash,
  lng,
  timeZone,
  confirmKey,
  analytics,
  amiId: string | null = null,
) {
  const data = {
    email,
    PasswordHash: hash,
    lng,
    timeZone,
    analytics,
  };

  if (amiId) {
    data.amiId = amiId;
  }

  const options = {
    method: "put",
    url: "/settings/wizard/complete",
    data,
  };

  if (confirmKey) {
    options.headers = { confirm: confirmKey };
  }
  return request(options);
}

export async function getIsLicenseRequired() {
  const res = (await request({
    method: "get",
    url: "/settings/license/required",
  })) as boolean;

  return res;
}

export async function setLicense(confirmKey: string | null, data: FormData) {
  const options: AxiosRequestConfig = {
    method: "post",
    url: `/settings/license`,
    data,
  };

  if (confirmKey) {
    options.headers = { confirm: confirmKey };
  }

  const res = (await request(options)) as string;

  return res;
}

export function acceptLicense() {
  return request({
    method: "post",
    url: `/settings/license/accept`,
  });
}

export async function getPaymentSettings(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: `/settings/payment`,
    signal,
  })) as TPaymentSettings;

  return res;
}

export async function getBuildVersion(headers = null) {
  const options: AxiosRequestConfig = {
    method: "get",
    url: "/settings/version/build",
  };
  if (headers) options.headers = headers;

  const res = (await request(options)) as TVersionBuild;

  return res;
}

export async function getCapabilities() {
  const options: AxiosRequestConfig = {
    method: "get",
    url: "/capabilities",
  };

  const res = (await request(options)) as TCapabilities;

  return res;
}

export function getDeepLinkSettings(signal?: AbortSignal) {
  const options = {
    method: "get",
    url: "/settings/deeplink",
    signal,
  };

  return request(options);
}

export function saveDeepLinkSettings(handlingMode: number) {
  const options = {
    method: "post",
    url: "/settings/deeplink",
    data: { deepLinkSettings: { handlingMode } },
  };

  return request(options);
}

export async function getInvitationSettings(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: "/settings/invitationsettings",
    signal,
  })) as TInvitationSettings;

  return res;
}

export async function setInvitationSettings(data: {
  allowInvitingGuests: boolean;
  allowInvitingMembers: boolean;
}) {
  const res = (await request({
    method: "put",
    url: "/settings/invitationsettings",
    data,
  })) as TInvitationSettings;

  return res;
}

export async function setAdManagement(hidden: boolean) {
  const data = { hidden };
  const res = await request({
    method: "post",
    url: "/settings/banner",
    data,
  });

  return res;
}

export function setLimitedAccessForUsers(enable: boolean) {
  const data = { limitedAccessForUsers: enable };
  const options = {
    method: "post",
    url: "/settings/devtoolsaccess",
    data,
  };

  return request(options);
}

export async function setDefaultFolderType(folderType: FolderType) {
  const res = await request({
    method: "PUT",
    url: "/settings/defaultFolder",
    data: { DefaultFolderType: folderType },
  });

  return res.defaultFolderType as FolderType;
}

export async function getAiAccessSettings() {
  const res = await request({
    method: "get",
    url: "/settings/ai-access",
  });

  return res as { enabled: boolean };
}

export async function setAiAccessSettings(enabled: boolean) {
  const res = await request({
    method: "post",
    url: "/settings/ai-access",
    data: { enabled },
  });

  return res as { enabled: boolean };
}

export async function getCustomSchemaList() {
  const res = (await request({
    method: "get",
    url: `settings/customschemas`,
  })) as TCustomSchema[];

  return res;
}

export function setCurrentSchema(id) {
  return request({
    method: "post",
    url: "settings/customschemas",
    data: { id },
  });
}

export function setCustomSchema(
  userCaption,
  usersCaption,
  groupCaption,
  groupsCaption,
  userPostCaption,
  regDateCaption,
  groupHeadCaption,
  guestCaption,
  guestsCaption,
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

export function getCurrentCustomSchema(id) {
  return request({
    method: "get",
    url: `settings/customschemas/${id}`,
  });
}
