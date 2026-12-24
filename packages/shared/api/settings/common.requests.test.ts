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

import { FolderType } from "../../enums";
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

const licenseForm = () => {
  const form = new FormData();
  form.append("files", new File(["license"], "license.lic"));

  return form;
};

const cases: [string, () => unknown, object][] = [
  [
    "getSettings",
    () => settings.getSettings(),
    {
      route: "GET /settings",
      query: ["withpassword=false"],
      skipRedirect: true,
    },
  ],
  [
    "getSettings with the password settings",
    () => settings.getSettings(true, { "x-key": "1" }),
    {
      route: "GET /settings",
      query: ["withpassword=true"],
      headers: { "x-key": "1" },
      skipRedirect: true,
    },
  ],
  [
    "getPortalCultures",
    () => settings.getPortalCultures(signal),
    { route: "GET /settings/cultures", signal },
  ],
  [
    "getPortalTimezones",
    () => settings.getPortalTimezones(null, signal),
    { route: "GET /settings/timezones", signal },
  ],
  [
    "getPortalTimezones with a key",
    () => settings.getPortalTimezones("key"),
    { route: "GET /settings/timezones", headers: { confirm: "key" } },
  ],
  [
    "setLanguageAndTime",
    () => settings.setLanguageAndTime("en-GB", "UTC"),
    {
      route: "PUT /settings/timeandlanguage",
      body: { lng: "en-GB", timeZoneID: "UTC" },
    },
  ],
  [
    "setGreetingSettings",
    () => settings.setGreetingSettings("Hi"),
    { route: "POST /settings/greetingsettings", body: { title: "Hi" } },
  ],
  [
    "getGreetingSettingsIsDefault",
    () => settings.getGreetingSettingsIsDefault(signal),
    { route: "GET /settings/greetingsettings/isdefault", signal },
  ],
  [
    "restoreGreetingSettings",
    () => settings.restoreGreetingSettings(),
    { route: "POST /settings/greetingsettings/restore" },
  ],
  [
    "setDNSSettings",
    () => settings.setDNSSettings("a.b", true),
    { route: "PUT /settings/dns", body: { dnsName: "a.b", enable: true } },
  ],
  [
    "getMachineName",
    () => settings.getMachineName("key"),
    { route: "GET /settings/machine", headers: { confirm: "key" } },
  ],
  [
    "getMachineName without a key",
    () => settings.getMachineName(),
    { route: "GET /settings/machine" },
  ],
  [
    "setPortalOwner",
    () =>
      settings.setPortalOwner(
        "a@b.c",
        "hash",
        "en-GB",
        "UTC",
        "key",
        true,
        "ami",
      ),
    {
      route: "PUT /settings/wizard/complete",
      body: {
        email: "a@b.c",
        passwordHash: "hash",
        lng: "en-GB",
        timeZone: "UTC",
        analytics: true,
        amiId: "ami",
      },
      headers: { confirm: "key" },
    },
  ],
  [
    "setPortalOwner without an ami",
    () => settings.setPortalOwner("a@b.c", "hash", "en-GB", "UTC", null, false),
    {
      route: "PUT /settings/wizard/complete",
      body: {
        email: "a@b.c",
        passwordHash: "hash",
        lng: "en-GB",
        timeZone: "UTC",
        analytics: false,
      },
    },
  ],
  [
    "getIsLicenseRequired",
    () => settings.getIsLicenseRequired(),
    { route: "GET /settings/license/required" },
  ],
  [
    "setLicense",
    () => settings.setLicense("key", licenseForm()),
    {
      route: "POST /settings/license",
      body: ["files=[object File]"],
      headers: { confirm: "key" },
    },
  ],
  [
    "setLicense without a key",
    () => settings.setLicense(null, licenseForm()),
    { route: "POST /settings/license", body: ["files=[object File]"] },
  ],
  [
    "acceptLicense",
    () => settings.acceptLicense(),
    { route: "POST /settings/license/accept" },
  ],
  [
    "getPaymentSettings",
    () => settings.getPaymentSettings(signal),
    { route: "GET /settings/payment", signal },
  ],
  [
    "getBuildVersion",
    () => settings.getBuildVersion({ "x-key": "1" }),
    { route: "GET /settings/version/build", headers: { "x-key": "1" } },
  ],
  [
    "getCapabilities",
    () => settings.getCapabilities(),
    { route: "GET /capabilities" },
  ],
  [
    "getDeepLinkSettings",
    () => settings.getDeepLinkSettings(signal),
    { route: "GET /settings/deeplink", signal },
  ],
  [
    "saveDeepLinkSettings",
    () => settings.saveDeepLinkSettings(2),
    {
      route: "POST /settings/deeplink",
      body: { deepLinkSettings: { handlingMode: 2 } },
    },
  ],
  [
    "getInvitationSettings",
    () => settings.getInvitationSettings(signal),
    { route: "GET /settings/invitationsettings", signal },
  ],
  [
    "setInvitationSettings",
    () =>
      settings.setInvitationSettings({
        allowInvitingGuests: true,
        allowInvitingMembers: false,
      }),
    {
      route: "PUT /settings/invitationsettings",
      body: { allowInvitingGuests: true, allowInvitingMembers: false },
    },
  ],
  [
    "setAdManagement",
    () => settings.setAdManagement(true),
    { route: "POST /settings/banner", body: { hidden: true } },
  ],
  [
    "setLimitedAccessForUsers",
    () => settings.setLimitedAccessForUsers(true),
    {
      route: "POST /settings/devtoolsaccess",
      body: { limitedAccessForUsers: true },
    },
  ],
  [
    "setDefaultFolderType",
    () => settings.setDefaultFolderType(FolderType.Rooms),
    { route: "PUT /settings/defaultfolder", body: { defaultFolderType: 14 } },
  ],
  [
    "getAiAccessSettings",
    () => settings.getAiAccessSettings(),
    { route: "GET /settings/ai-access" },
  ],
  [
    "setAiAccessSettings",
    () => settings.setAiAccessSettings(false),
    { route: "POST /settings/ai-access", body: { enabled: false } },
  ],
  [
    "getCustomSchemaList",
    () => settings.getCustomSchemaList(),
    { route: "GET /settings/customschemas" },
  ],
  [
    "setCurrentSchema",
    () => settings.setCurrentSchema("s1"),
    { route: "POST /settings/customschemas", body: { id: "s1" } },
  ],
  [
    "getCurrentCustomSchema",
    () => settings.getCurrentCustomSchema("s1"),
    { route: "GET /settings/customschemas/s1" },
  ],
  [
    "setCustomSchema",
    () => settings.setCustomSchema("1", "2", "3", "4", "5", "6", "7", "8", "9"),
    {
      route: "PUT /settings/customschemas",
      body: {
        userCaption: "1",
        usersCaption: "2",
        groupCaption: "3",
        groupsCaption: "4",
        userPostCaption: "5",
        regDateCaption: "6",
        groupHeadCaption: "7",
        guestCaption: "8",
        guestsCaption: "9",
      },
    },
  ],
];

describe("common settings API requests", () => {
  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({});
  });

  it.each(cases)("%s", async (_name, run, expected) => {
    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  });

  it("hands over the default folder of the answer", async () => {
    request.mockResolvedValue({ defaultFolderType: FolderType.USER });

    expect(await settings.setDefaultFolderType(FolderType.USER)).toBe(
      FolderType.USER,
    );
  });
});
