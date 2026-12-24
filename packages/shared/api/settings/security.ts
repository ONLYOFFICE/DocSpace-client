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

import type { AuditReportFormat } from "../../enums";
import type { Nullable } from "../../types";
import { request } from "../client";
import type { TDocumentBuilderTask } from "../files/types";
import type {
  TCookieSettings,
  TGetCSPSettings,
  TIpRestriction,
  TIpRestrictionSettings,
  TLoginSettings,
  TMailDomainSettings,
  TPasswordSettings,
} from "./types";

export async function getPortalPasswordSettings(
  confirmKey: Nullable<string> = null,
  signal?: AbortSignal,
) {
  const options: AxiosRequestConfig = {
    method: "get",
    url: "/settings/security/password",
    signal,
  };

  if (confirmKey) options.headers = { confirm: confirmKey };

  const res = (await request(options)) as TPasswordSettings;

  return res;
}

export async function setPortalPasswordSettings(
  minLength: number,
  upperCase: boolean,
  digits: boolean,
  specSymbols: boolean,
) {
  const res = (await request({
    method: "put",
    url: "/settings/security/password",
    data: { minLength, upperCase, digits, specSymbols },
  })) as TPasswordSettings;

  return res;
}

export async function setMailDomainSettings(data: TMailDomainSettings) {
  const res = (await request({
    method: "post",
    url: "/settings/maildomainsettings",
    data,
  })) as TMailDomainSettings;

  return res;
}

export async function getIpRestrictions(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: "/settings/iprestrictions",
    signal,
  })) as TIpRestriction[];

  return res;
}

export async function setIpRestrictions(data: {
  IpRestrictions: string[];
  enable: boolean;
}) {
  const res = (await request({
    method: "put",
    url: "/settings/iprestrictions",
    data,
  })) as TIpRestrictionSettings;

  return res;
}

export async function getIpRestrictionsEnable(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: "/settings/iprestrictions/settings",
    signal,
  })) as { enable: boolean };

  return res;
}

export function setMessageSettings(turnOn) {
  return request({
    method: "post",
    url: "/settings/messagesettings",
    data: { turnOn },
  });
}

export function setCookieSettings(lifeTime, enabled) {
  return request({
    method: "put",
    url: "/settings/cookiesettings",
    data: { lifeTime, enabled },
  });
}

export async function getCookieSettings(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: "/settings/cookiesettings",
    signal,
  })) as TCookieSettings;

  return res;
}

export async function setLifetimeAuditSettings(data: TCookieSettings) {
  const res = (await request({
    method: "post",
    url: "/security/audit/settings/lifetime",
    data,
  })) as TCookieSettings;

  return res;
}

export function getLifetimeAuditSettings(data, signal) {
  return request({
    method: "get",
    url: "/security/audit/settings/lifetime",
    data,
    signal,
  });
}

export async function getBruteForceProtection(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: "/settings/security/loginSettings",
    signal,
  })) as TLoginSettings;

  return res;
}

export function setBruteForceProtection(AttemptCount, BlockTime, CheckPeriod) {
  return request({
    method: "put",
    url: "/settings/security/loginSettings",
    data: { AttemptCount, BlockTime, CheckPeriod },
  });
}

export function deleteBruteForceProtection() {
  return request({
    method: "delete",
    url: `settings/security/loginSettings`,
  });
}

export async function startLoginHistoryReport(format?: AuditReportFormat) {
  const res = (await request({
    method: "post",
    url: "/security/audit/login/report",
    params: { format },
  })) as TDocumentBuilderTask;

  return res;
}

export async function getLoginHistoryReportStatus() {
  const res = (await request({
    method: "get",
    url: "/security/audit/login/report",
  })) as Nullable<TDocumentBuilderTask>;

  return res;
}

export async function startAuditTrailReport(format?: AuditReportFormat) {
  const res = (await request({
    method: "post",
    url: "/security/audit/events/report",
    params: { format },
  })) as TDocumentBuilderTask;

  return res;
}

export async function getAuditTrailReportStatus() {
  const res = (await request({
    method: "get",
    url: "/security/audit/events/report",
  })) as Nullable<TDocumentBuilderTask>;

  return res;
}

export function getLoginHistory(signal?: AbortSignal) {
  return request({
    method: "get",
    url: "/security/audit/login/last",
    signal,
  });
}

export function getAuditTrail(signal?: AbortSignal) {
  return request({
    method: "get",
    url: "/security/audit/events/last",
    signal,
  });
}

export function getAllActiveSessions() {
  return request({
    method: "get",
    url: "/security/activeconnections",
  });
}

export function removeAllActiveSessions() {
  return request({
    method: "put",
    url: "/security/activeconnections/logoutallchangepassword",
  });
}

export function removeAllExceptThisSession() {
  return request({
    method: "put",
    url: "/security/activeconnections/logoutallexceptthis",
  });
}

export function removeActiveSession(eventId) {
  return request({
    method: "put",
    url: `/security/activeconnections/logout/${eventId}`,
    data: { eventId },
  });
}

export async function setCSPSettings(data: string[]) {
  const res = (await request({
    method: "post",
    url: `/security/csp`,
    data,
  })) as TGetCSPSettings;

  return res;
}

export async function getCSPSettings(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: `/security/csp`,
    signal,
  })) as TGetCSPSettings;

  return res;
}
