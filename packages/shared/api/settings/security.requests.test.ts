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

import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuditReportFormat, RecaptchaType } from "../../enums";
import type { TSdkRequestOptions } from "../sdk";
import { describeRequest } from "../__tests__/describeRequest";

const request = vi.fn(
  async (
    ..._args: [TSdkRequestOptions, boolean?, boolean?]
  ): Promise<unknown> => ({}),
);

vi.mock("../client", () => ({
  request: (...args: [TSdkRequestOptions, boolean?, boolean?]) =>
    request(...args),
}));

import * as settings from ".";

const { signal } = new AbortController();

const theme = {
  id: 9,
  name: "",
  main: { accent: "accent", buttons: "buttons" },
  text: { accent: "accent", buttons: "buttons" },
};

const logos = {
  logo: [{ key: "1", value: { light: "data:1", dark: "data:2" } }],
};

const resourceFlags = {
  startDocsEnabled: true,
  helpCenterEnabled: true,
  feedbackAndSupportEnabled: true,
  userForumEnabled: false,
  videoGuidesEnabled: true,
  licenseAgreementsEnabled: true,
};

const resources = {
  ...resourceFlags,
  feedbackAndSupportUrl: "http://a",
  userForumUrl: "http://b",
  videoGuidesUrl: "http://c",
  salesEmail: "a@b.c",
  buyUrl: "http://d",
  isDefault: false,
  licenseAgreementsUrl: "http://e",
};

const cases: [string, () => unknown, object][] = [
  [
    "getPortalPasswordSettings",
    () => settings.getPortalPasswordSettings(null, signal),
    { route: "GET /settings/security/password", signal },
  ],
  [
    "getPortalPasswordSettings with a key",
    () => settings.getPortalPasswordSettings("key"),
    { route: "GET /settings/security/password", headers: { confirm: "key" } },
  ],
  [
    "setPortalPasswordSettings",
    () => settings.setPortalPasswordSettings(8, true, false, true),
    {
      route: "PUT /settings/security/password",
      body: { minLength: 8, upperCase: true, digits: false, specSymbols: true },
    },
  ],
  [
    "setMailDomainSettings",
    () =>
      settings.setMailDomainSettings({
        type: 1,
        domains: ["a.b"],
        inviteUsersAsVisitors: true,
      }),
    {
      route: "POST /settings/maildomainsettings",
      body: { type: 1, domains: ["a.b"], inviteUsersAsVisitors: true },
    },
  ],
  [
    "getIpRestrictions",
    () => settings.getIpRestrictions(signal),
    { route: "GET /settings/iprestrictions", signal },
  ],
  [
    "setIpRestrictions",
    () =>
      settings.setIpRestrictions({
        IpRestrictions: [{ ip: "1.1.1.1" }],
        enable: true,
      }),
    {
      route: "PUT /settings/iprestrictions",
      body: { ipRestrictions: [{ ip: "1.1.1.1" }], enable: true },
    },
  ],
  [
    "getIpRestrictionsEnable",
    () => settings.getIpRestrictionsEnable(signal),
    { route: "GET /settings/iprestrictions/settings", signal },
  ],
  [
    "setMessageSettings",
    () => settings.setMessageSettings(true),
    { route: "POST /settings/messagesettings", body: { turnOn: true } },
  ],
  [
    "setCookieSettings",
    () => settings.setCookieSettings(60, true),
    {
      route: "PUT /settings/cookiesettings",
      body: { lifeTime: 60, enabled: true },
    },
  ],
  [
    "getCookieSettings",
    () => settings.getCookieSettings(signal),
    { route: "GET /settings/cookiesettings", signal },
  ],
  [
    "setLifetimeAuditSettings",
    () =>
      settings.setLifetimeAuditSettings({
        settings: { loginHistoryLifeTime: 90, auditTrailLifeTime: 30 },
      }),
    {
      route: "POST /security/audit/settings/lifetime",
      body: { settings: { loginHistoryLifeTime: 90, auditTrailLifeTime: 30 } },
    },
  ],
  [
    "getLifetimeAuditSettings",
    () => settings.getLifetimeAuditSettings(undefined, signal),
    { route: "GET /security/audit/settings/lifetime", signal },
  ],
  [
    "getBruteForceProtection",
    () => settings.getBruteForceProtection(signal),
    { route: "GET /settings/security/loginsettings", signal },
  ],
  [
    "setBruteForceProtection",
    () => settings.setBruteForceProtection(5, 60, 70),
    {
      route: "PUT /settings/security/loginsettings",
      body: { attemptCount: 5, blockTime: 60, checkPeriod: 70 },
    },
  ],
  [
    "deleteBruteForceProtection",
    () => settings.deleteBruteForceProtection(),
    { route: "DELETE /settings/security/loginsettings" },
  ],
  [
    "startLoginHistoryReport",
    () => settings.startLoginHistoryReport(AuditReportFormat.Csv),
    { route: "POST /security/audit/login/report", query: ["format=1"] },
  ],
  [
    "getLoginHistoryReportStatus",
    () => settings.getLoginHistoryReportStatus(),
    { route: "GET /security/audit/login/report" },
  ],
  [
    "startAuditTrailReport",
    () => settings.startAuditTrailReport(AuditReportFormat.Csv),
    { route: "POST /security/audit/events/report", query: ["format=1"] },
  ],
  [
    "getAuditTrailReportStatus",
    () => settings.getAuditTrailReportStatus(),
    { route: "GET /security/audit/events/report" },
  ],
  [
    "getLoginHistory",
    () => settings.getLoginHistory(signal),
    { route: "GET /security/audit/login/last", signal },
  ],
  [
    "getAuditTrail",
    () => settings.getAuditTrail(signal),
    { route: "GET /security/audit/events/last", signal },
  ],
  [
    "getAllActiveSessions",
    () => settings.getAllActiveSessions(),
    { route: "GET /security/activeconnections" },
  ],
  [
    "removeAllActiveSessions",
    () => settings.removeAllActiveSessions(),
    { route: "PUT /security/activeconnections/logoutallchangepassword" },
  ],
  [
    "removeAllExceptThisSession",
    () => settings.removeAllExceptThisSession(),
    { route: "PUT /security/activeconnections/logoutallexceptthis" },
  ],
  [
    "removeActiveSession",
    () => settings.removeActiveSession(7),
    { route: "PUT /security/activeconnections/logout/7" },
  ],
  [
    "setCSPSettings",
    () => settings.setCSPSettings({ domains: ["http://a"] }),
    { route: "POST /security/csp", body: { domains: ["http://a"] } },
  ],
  [
    "getCSPSettings",
    () => settings.getCSPSettings(signal),
    { route: "GET /security/csp", signal },
  ],
  [
    "getTfaSettings",
    () => settings.getTfaSettings(signal),
    { route: "GET /settings/tfaapp", signal },
  ],
  [
    "setTfaSettings",
    () => settings.setTfaSettings("app", signal),
    { route: "PUT /settings/tfaappwithlink", body: { type: 2 }, signal },
  ],
  [
    "getTfaBackupCodes",
    () => settings.getTfaBackupCodes(),
    { route: "GET /settings/tfaappcodes" },
  ],
  [
    "getTfaNewBackupCodes",
    () => settings.getTfaNewBackupCodes(),
    { route: "PUT /settings/tfaappnewcodes" },
  ],
  [
    "getTfaConfirmLink",
    () => settings.getTfaConfirmLink(),
    { route: "GET /settings/tfaapp/confirm" },
  ],
  [
    "unlinkTfaApp",
    () => settings.unlinkTfaApp("u1"),
    { route: "PUT /settings/tfaappnewapp", body: { id: "u1" } },
  ],
  [
    "getTfaSecretKeyAndQR",
    () => settings.getTfaSecretKeyAndQR("key"),
    { route: "GET /settings/tfaapp/setup", headers: { confirm: "key" } },
  ],
  [
    "validateTfaCode",
    () => settings.validateTfaCode("123", "key", true),
    {
      route: "POST /settings/tfaapp/validate",
      body: { code: "123", session: true },
      skipLogout: true,
      headers: { confirm: "key" },
    },
  ],
  [
    "sendRecoverRequest",
    () =>
      settings.sendRecoverRequest(
        "a@b.c",
        "Hi",
        "token",
        RecaptchaType.hCaptcha,
      ),
    {
      route: "POST /settings/sendadmmail",
      body: {
        email: "a@b.c",
        message: "Hi",
        recaptchaResponse: "token",
        recaptchaType: 3,
      },
    },
  ],
  [
    "sendRecoverRequest without a captcha",
    () => settings.sendRecoverRequest("a@b.c", "Hi"),
    {
      route: "POST /settings/sendadmmail",
      body: { email: "a@b.c", message: "Hi", recaptchaResponse: "" },
    },
  ],
  [
    "sendRegisterRequest",
    () => settings.sendRegisterRequest("a@b.c"),
    { route: "POST /settings/sendjoininvite", body: { email: "a@b.c" } },
  ],
  [
    "sendOwnerChange",
    () => settings.sendOwnerChange("u1"),
    { route: "POST /settings/owner", body: { ownerId: "u1" } },
  ],
  [
    "ownerChange",
    () => settings.ownerChange("u1", "key"),
    {
      route: "PUT /settings/owner",
      body: { ownerId: "u1" },
      headers: { confirm: "key" },
    },
  ],
  [
    "dataReassignment",
    () => settings.dataReassignment("u1", "u2", true),
    {
      route: "POST /people/reassign/start",
      body: { fromUserId: "u1", toUserId: "u2", deleteProfile: true },
    },
  ],
  [
    "dataReassignmentProgress",
    () => settings.dataReassignmentProgress("u1"),
    { route: "GET /people/reassign/progress/u1" },
  ],
  [
    "dataReassignmentTerminate",
    () => settings.dataReassignmentTerminate("u1"),
    { route: "PUT /people/reassign/terminate", body: { userId: "u1" } },
  ],
  [
    "getAppearanceTheme",
    () => settings.getAppearanceTheme({ "x-key": "1" }),
    {
      route: "GET /settings/colortheme",
      headers: { "x-key": "1" },
      skipRedirect: true,
    },
  ],
  [
    "sendAppearanceTheme",
    () => settings.sendAppearanceTheme({ theme }),
    { route: "PUT /settings/colortheme", body: { theme } },
  ],
  [
    "sendAppearanceTheme selected",
    () => settings.sendAppearanceTheme({ selected: 3 }),
    { route: "PUT /settings/colortheme", body: { selected: 3 } },
  ],
  [
    "deleteAppearanceTheme",
    () => settings.deleteAppearanceTheme(9),
    { route: "DELETE /settings/colortheme", query: ["id=9"] },
  ],
  [
    "getLogoUrls",
    () => settings.getLogoUrls({ "x-key": "1" }, false, signal),
    {
      route: "GET /settings/whitelabel/logos",
      headers: { "x-key": "1" },
      skipRedirect: true,
      signal,
    },
  ],
  [
    "getLogoUrls for the management",
    () => settings.getLogoUrls(null, true),
    {
      route: "GET /settings/whitelabel/logos",
      query: ["isDefault=true"],
      skipRedirect: true,
    },
  ],
  [
    "getIsDefaultWhiteLabelLogos",
    () => settings.getIsDefaultWhiteLabelLogos(false, signal),
    { route: "GET /settings/whitelabel/logos/isdefault", signal },
  ],
  [
    "getIsDefaultWhiteLabelLogos for the management",
    () => settings.getIsDefaultWhiteLabelLogos(true),
    {
      route: "GET /settings/whitelabel/logos/isdefault",
      query: ["isDefault=true"],
    },
  ],
  [
    "restoreWhiteLabelLogos",
    () => settings.restoreWhiteLabelLogos(),
    { route: "PUT /settings/whitelabel/logos/restore" },
  ],
  [
    "restoreWhiteLabelLogos for the management",
    () => settings.restoreWhiteLabelLogos(true),
    {
      route: "PUT /settings/whitelabel/logos/restore",
      query: ["isDefault=true"],
    },
  ],
  [
    "setWhiteLabelLogos",
    () => settings.setWhiteLabelLogos(logos),
    { route: "POST /settings/whitelabel/logos/save", body: logos },
  ],
  [
    "setWhiteLabelLogos for the management",
    () => settings.setWhiteLabelLogos(logos, true),
    {
      route: "POST /settings/whitelabel/logos/save",
      query: ["isDefault=true"],
      body: logos,
    },
  ],
  [
    "setBrandName",
    () => settings.setBrandName({ logoText: "Acme" }),
    {
      route: "POST /settings/whitelabel/logotext/save",
      body: { logoText: "Acme" },
    },
  ],
  [
    "setBrandName for the management",
    () => settings.setBrandName({ logoText: "Acme" }, true),
    {
      route: "POST /settings/whitelabel/logotext/save",
      query: ["isDefault=true"],
      body: { logoText: "Acme" },
    },
  ],
  [
    "getBrandName",
    () => settings.getBrandName(false, signal),
    { route: "GET /settings/whitelabel/logotext", signal },
  ],
  [
    "getBrandName for the management",
    () => settings.getBrandName(true),
    { route: "GET /settings/whitelabel/logotext", query: ["isDefault=true"] },
  ],
  [
    "setCompanyInfoSettings",
    () =>
      settings.setCompanyInfoSettings(
        "addr",
        "Acme",
        "a@b.c",
        "1",
        "http://a",
        true,
      ),
    {
      route: "POST /settings/rebranding/company",
      body: {
        settings: {
          address: "addr",
          companyName: "Acme",
          email: "a@b.c",
          phone: "1",
          site: "http://a",
          hideAbout: true,
        },
      },
    },
  ],
  [
    "getCompanyInfoSettings",
    () => settings.getCompanyInfoSettings(),
    { route: "GET /settings/rebranding/company" },
  ],
  [
    "restoreCompanyInfoSettings",
    () => settings.restoreCompanyInfoSettings(),
    { route: "DELETE /settings/rebranding/company" },
  ],
  [
    "setAdditionalResources",
    () => settings.setAdditionalResources(resources),
    {
      route: "POST /settings/rebranding/additional",
      body: { settings: resourceFlags },
    },
  ],
  [
    "getAdditionalResources",
    () => settings.getAdditionalResources(),
    { route: "GET /settings/rebranding/additional" },
  ],
  [
    "restoreAdditionalResources",
    () => settings.restoreAdditionalResources(),
    { route: "DELETE /settings/rebranding/additional" },
  ],
];

describe("security and branding settings API requests", () => {
  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({});
  });

  it.each(cases)("%s", async (_name, run, expected) => {
    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  });
});
