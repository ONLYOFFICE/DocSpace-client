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
  ActiveConnectionsApi,
  AuditTrailDataApi,
  CommonSettingsApi,
  CookiesApi,
  CSPApi,
  IPRestrictionsApi,
  LoginHistoryApi,
  LoginSettingsApi,
  MessagesApi,
  SecurityApi,
  TenantTrustedDomainsType,
} from "@onlyoffice/docspace-api-sdk";

import type { AuditReportFormat } from "../../enums";
import type { Nullable } from "../../types";
import type { TDocumentBuilderTask } from "../files/types";
import {
  call,
  confirmOptions,
  createSdkApi,
  requireEnum,
  sdkOptions,
} from "../sdk";
import type {
  TCookieSettings,
  TGetCSPSettings,
  TIpRestriction,
  TIpRestrictionSettings,
  TLoginSettings,
  TMailDomainSettings,
  TPasswordSettings,
} from "./types";

type TNumericInput = number | string;

type TIpRestrictionsData = {
  IpRestrictions: { ip: string; forAdmin?: boolean }[];
  enable: boolean;
};

type TLifetimeAuditSettings = {
  loginHistoryLifeTime: TNumericInput;
  auditTrailLifeTime: TNumericInput;
};

const activeConnectionsApi = createSdkApi(ActiveConnectionsApi);
const auditTrailDataApi = createSdkApi(AuditTrailDataApi);
const commonSettingsApi = createSdkApi(CommonSettingsApi);
const cookiesApi = createSdkApi(CookiesApi);
const cspApi = createSdkApi(CSPApi);
const ipRestrictionsApi = createSdkApi(IPRestrictionsApi);
const loginHistoryApi = createSdkApi(LoginHistoryApi);
const loginSettingsApi = createSdkApi(LoginSettingsApi);
const messagesApi = createSdkApi(MessagesApi);
const securityApi = createSdkApi(SecurityApi);

const toNumber = (value: TNumericInput) =>
  value === "" ? Number.NaN : Number(value);

export function getPortalPasswordSettings(
  confirmKey: Nullable<string> = null,
  signal?: AbortSignal,
) {
  return call<TPasswordSettings>(
    securityApi.getPasswordSettings(
      sdkOptions({ ...confirmOptions(confirmKey), signal }),
    ),
  );
}

export function setPortalPasswordSettings(
  minLength: number,
  upperCase: boolean,
  digits: boolean,
  specSymbols: boolean,
) {
  return call<TPasswordSettings>(
    securityApi.updatePasswordSettings({
      passwordSettingsRequestDto: { minLength, upperCase, digits, specSymbols },
    }),
  );
}

export async function setMailDomainSettings({
  type,
  domains,
  inviteUsersAsVisitors,
}: TMailDomainSettings) {
  return call<TMailDomainSettings>(
    commonSettingsApi.saveMailDomainSettings({
      mailDomainSettingsRequestDto: {
        type: requireEnum(TenantTrustedDomainsType, type),
        domains,
        inviteUsersAsVisitors,
      },
    }),
  );
}

export function getIpRestrictions(signal?: AbortSignal) {
  return call<TIpRestriction[]>(
    ipRestrictionsApi.getIpRestrictions(sdkOptions({ signal })),
  );
}

export function setIpRestrictions({
  IpRestrictions: ipRestrictions,
  enable,
}: TIpRestrictionsData) {
  return call<TIpRestrictionSettings>(
    ipRestrictionsApi.saveIpRestrictions({
      ipRestrictionsDto: { ipRestrictions, enable },
    }),
  );
}

export function getIpRestrictionsEnable(signal?: AbortSignal) {
  return call<{ enable: boolean }>(
    ipRestrictionsApi.readIpRestrictionsSettings(sdkOptions({ signal })),
  );
}

export function setMessageSettings(turnOn: boolean) {
  return call<string>(
    messagesApi.enableAdminMessageSettings({
      turnOnAdminMessageSettingsRequestDto: { turnOn },
    }),
  );
}

export function setCookieSettings(lifeTime: TNumericInput, enabled: boolean) {
  return call<string>(
    cookiesApi.updateCookieSettings({
      cookieSettingsRequestDto: { lifeTime: toNumber(lifeTime), enabled },
    }),
  );
}

export function getCookieSettings(signal?: AbortSignal) {
  return call<TCookieSettings>(
    cookiesApi.getCookieSettings(sdkOptions({ signal })),
  );
}

export function setLifetimeAuditSettings({
  settings: { loginHistoryLifeTime, auditTrailLifeTime },
}: {
  settings: TLifetimeAuditSettings;
}) {
  return call(
    auditTrailDataApi.setAuditSettings({
      tenantAuditSettingsRequestDto: {
        settings: {
          loginHistoryLifeTime: toNumber(loginHistoryLifeTime),
          auditTrailLifeTime: toNumber(auditTrailLifeTime),
        },
      },
    }),
  );
}

export function getLifetimeAuditSettings(
  _data?: unknown,
  signal?: AbortSignal,
) {
  return call(auditTrailDataApi.getAuditSettings(sdkOptions({ signal })));
}

export function getBruteForceProtection(signal?: AbortSignal) {
  return call<TLoginSettings>(
    loginSettingsApi.getLoginSettings(sdkOptions({ signal })),
  );
}

export function setBruteForceProtection(
  attemptCount: number,
  blockTime: number,
  checkPeriod: number,
) {
  return call<TLoginSettings>(
    loginSettingsApi.updateLoginSettings({
      loginSettingsRequestDto: { attemptCount, blockTime, checkPeriod },
    }),
  );
}

export function deleteBruteForceProtection() {
  return call<TLoginSettings>(loginSettingsApi.setDefaultLoginSettings());
}

export function startLoginHistoryReport(format?: AuditReportFormat) {
  return call<TDocumentBuilderTask>(
    loginHistoryApi.createLoginHistoryReport({ format }),
  );
}

export function getLoginHistoryReportStatus() {
  return call<Nullable<TDocumentBuilderTask>>(
    loginHistoryApi.getLoginHistoryReport(),
  );
}

export function startAuditTrailReport(format?: AuditReportFormat) {
  return call<TDocumentBuilderTask>(
    auditTrailDataApi.createAuditTrailReport({ format }),
  );
}

export function getAuditTrailReportStatus() {
  return call<Nullable<TDocumentBuilderTask>>(
    auditTrailDataApi.getAuditTrailReport(),
  );
}

export function getLoginHistory(signal?: AbortSignal) {
  return call(loginHistoryApi.getLastLoginEvents(sdkOptions({ signal })));
}

export function getAuditTrail(signal?: AbortSignal) {
  return call(auditTrailDataApi.getLastAuditEvents(sdkOptions({ signal })));
}

export function getAllActiveSessions() {
  return call(activeConnectionsApi.getAllActiveConnections());
}

export function removeAllActiveSessions() {
  return call(activeConnectionsApi.logOutAllActiveConnectionsChangePassword());
}

export function removeAllExceptThisSession() {
  return call(activeConnectionsApi.logOutAllExceptThisConnection());
}

export function removeActiveSession(eventId: number) {
  return call<boolean>(
    activeConnectionsApi.logOutActiveConnection({ loginEventId: eventId }),
  );
}

export function setCSPSettings({ domains }: { domains: string[] }) {
  return call<TGetCSPSettings>(
    cspApi.configureCsp({ cspRequestDto: { domains } }),
  );
}

export function getCSPSettings(signal?: AbortSignal) {
  return call<TGetCSPSettings>(cspApi.getCspSettings(sdkOptions({ signal })));
}
