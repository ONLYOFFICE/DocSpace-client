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

import axios from "axios";

import { NotificationsType } from "../../enums";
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

const smtp = {
  host: "smtp.a",
  port: "25",
  senderAddress: "a@b.c",
  senderDisplayName: "A",
  credentialsUserName: "u",
  credentialsUserPassword: "p",
  enableSSL: true,
  enableAuth: true,
  useNtlm: false,
};

const migration = {
  users: [
    {
      key: "k",
      email: "a@b.c",
      displayName: "A B",
      firstName: "A",
      lastName: "B",
      userType: "RoomAdmin",
      migratingFiles: { foldersCount: 1, filesCount: 2, bytesTotal: 3 },
      shouldImport: true,
    },
  ],
  migratorName: "Nextcloud" as const,
  importGroups: true,
  importPersonalFiles: true,
  importSharedFiles: false,
  importSharedFolders: false,
  importCommonFiles: true,
  importProjectFiles: true,
};

const externalDb = {
  databaseType: "mysql",
  dbHost: "localhost",
  dbPort: "3306",
  dbName: "n",
  dbUser: "u",
  dbPassword: "p",
  dbSsl: false,
};

const cases: [string, () => unknown, object][] = [
  [
    "setDefaultUserQuota",
    () => settings.setDefaultUserQuota(true, 1024),
    {
      route: "POST /settings/userquotasettings",
      body: { enableQuota: true, defaultQuota: 1024 },
    },
  ],
  [
    "setDefaultRoomQuota",
    () => settings.setDefaultRoomQuota(true, 1024),
    {
      route: "POST /settings/roomquotasettings",
      body: { enableQuota: true, defaultQuota: 1024 },
    },
  ],
  [
    "setDefaultAIAgentQuota",
    () => settings.setDefaultAIAgentQuota(true, 1024),
    {
      route: "POST /settings/aiagentquotasettings",
      body: { enableQuota: true, defaultQuota: 1024 },
    },
  ],
  [
    "getQuotaSettings",
    () => settings.getQuotaSettings(signal),
    { route: "GET /settings/userquotasettings", signal },
  ],
  [
    "recalculateQuota",
    () => settings.recalculateQuota(),
    { route: "GET /settings/recalculatequota" },
  ],
  [
    "checkRecalculateQuota",
    () => settings.checkRecalculateQuota(signal),
    { route: "GET /settings/checkrecalculatequota", signal },
  ],
  [
    "setTenantQuotaSettings",
    () => settings.setTenantQuotaSettings({ tenantId: 1, quota: 1024 }),
    {
      route: "PUT /settings/tenantquotasettings",
      body: { tenantId: 1, quota: 1024 },
    },
  ],
  [
    "getTipsSubscription",
    () => settings.getTipsSubscription(),
    { route: "GET /settings/tips/subscription" },
  ],
  [
    "toggleTipsSubscription",
    () => settings.toggleTipsSubscription(),
    { route: "PUT /settings/tips/change/subscription" },
  ],
  [
    "getNotificationSubscription",
    () => settings.getNotificationSubscription(NotificationsType.DailyFeed),
    { route: "GET /settings/notification/2" },
  ],
  [
    "changeNotificationSubscription",
    () =>
      settings.changeNotificationSubscription(NotificationsType.Badges, false),
    {
      route: "POST /settings/notification",
      body: { type: 0, isEnabled: false },
    },
  ],
  [
    "muteRoomNotification",
    () => settings.muteRoomNotification(5, true),
    {
      route: "POST /settings/notification/rooms",
      body: { roomsId: 5, mute: true },
    },
  ],
  [
    "createWebhook",
    () => settings.createWebhook("n", "http://a", "s", true, "6", "t"),
    {
      route: "POST /settings/webhook",
      body: {
        name: "n",
        uri: "http://a",
        secretKey: "s",
        enabled: true,
        ssl: true,
        triggers: 6,
        targetId: "t",
      },
    },
  ],
  [
    "getAllWebhooks",
    () => settings.getAllWebhooks(signal),
    { route: "GET /settings/webhook", signal },
  ],
  [
    "updateWebhook",
    () => settings.updateWebhook(3, "n", "http://a", "s", true, "6", "t"),
    {
      route: "PUT /settings/webhook",
      body: {
        id: 3,
        name: "n",
        uri: "http://a",
        secretKey: "s",
        enabled: true,
        ssl: true,
        triggers: 6,
        targetId: "t",
      },
    },
  ],
  [
    "toggleEnabledWebhook",
    () =>
      settings.toggleEnabledWebhook({
        id: 3,
        name: "n",
        uri: "http://a",
        enabled: true,
        ssl: true,
      }),
    {
      route: "PUT /settings/webhook/enable",
      body: { id: 3, name: "n", uri: "http://a", enabled: false },
    },
  ],
  [
    "removeWebhook",
    () => settings.removeWebhook(3),
    { route: "DELETE /settings/webhook/3" },
  ],
  [
    "getWebhooksJournal",
    () =>
      settings.getWebhooksJournal({
        configId: "3",
        eventId: "4",
        count: 30,
        startIndex: 60,
        deliveryFrom: "2026-01-01T00:00:00",
        deliveryTo: "2026-01-02T00:00:00",
        groupStatus: 6,
      }),
    {
      route: "GET /settings/webhooks/log",
      query: [
        "configId=3",
        "count=30",
        "deliveryFrom=2026-01-01T00:00:00",
        "deliveryTo=2026-01-02T00:00:00",
        "eventId=4",
        "groupStatus=6",
        "startIndex=60",
      ],
    },
  ],
  [
    "getWebhooksJournal without filters",
    () =>
      settings.getWebhooksJournal({ configId: "3", startIndex: 0, count: 1 }),
    { route: "GET /settings/webhooks/log", query: ["configId=3", "count=1"] },
  ],
  [
    "retryWebhook",
    () => settings.retryWebhook(4),
    { route: "PUT /settings/webhook/4/retry" },
  ],
  [
    "retryWebhooks",
    () => settings.retryWebhooks([4, 5]),
    { route: "PUT /settings/webhook/retry", body: { ids: [4, 5] } },
  ],
  [
    "getWebhookTriggers",
    () => settings.getWebhookTriggers(),
    { route: "GET /settings/webhook/triggers" },
  ],
  [
    "setSMTPSettings",
    () => settings.setSMTPSettings(smtp),
    { route: "POST /smtpsettings/smtp", body: { ...smtp, port: 25 } },
  ],
  [
    "getSMTPSettings",
    () => settings.getSMTPSettings(signal),
    { route: "GET /smtpsettings/smtp", signal },
  ],
  [
    "resetSMTPSettings",
    () => settings.resetSMTPSettings(),
    { route: "DELETE /smtpsettings/smtp" },
  ],
  [
    "sendingTestMail",
    () => settings.sendingTestMail(),
    { route: "GET /smtpsettings/smtp/test" },
  ],
  [
    "getSendingTestMailStatus",
    () => settings.getSendingTestMailStatus(),
    { route: "GET /smtpsettings/smtp/test/status" },
  ],
  [
    "getCurrentSsoSettings",
    () => settings.getCurrentSsoSettings(signal),
    { route: "GET /settings/ssov2", signal },
  ],
  [
    "submitSsoForm",
    () => settings.submitSsoForm({ serializeSettings: "{}" }),
    { route: "POST /settings/ssov2", body: { serializeSettings: "{}" } },
  ],
  [
    "resetSsoForm",
    () => settings.resetSsoForm(),
    { route: "DELETE /settings/ssov2" },
  ],
  [
    "migrationList",
    () => settings.migrationList(signal),
    { route: "GET /migration/list", signal },
  ],
  [
    "initMigration",
    () => settings.initMigration("Nextcloud"),
    { route: "POST /migration/init/Nextcloud" },
  ],
  [
    "migrationStatus",
    () => settings.migrationStatus(signal),
    { route: "GET /migration/status", signal },
  ],
  [
    "migrateFile",
    () => settings.migrateFile(migration),
    { route: "POST /migration/migrate", body: migration },
  ],
  [
    "migrationCancel",
    () => settings.migrationCancel(),
    { route: "POST /migration/cancel" },
  ],
  [
    "migrationClear",
    () => settings.migrationClear(),
    { route: "POST /migration/clear" },
  ],
  [
    "migrationFinish",
    () => settings.migrationFinish({ isSendWelcomeEmail: true }),
    { route: "POST /migration/finish", body: { isSendWelcomeEmail: true } },
  ],
  [
    "getBackupStorage",
    () => settings.getBackupStorage(true, signal),
    { route: "GET /settings/storage/backup", query: ["dump=true"], signal },
  ],
  [
    "getStorageRegions",
    () => settings.getStorageRegions(signal),
    { route: "GET /settings/storage/s3/regions", signal },
  ],
  [
    "startEncryption",
    () => settings.startEncryption(true),
    { route: "POST /settings/encryption/start", body: { notifyUsers: true } },
  ],
  [
    "getEncryptionProgress",
    () => settings.getEncryptionProgress(),
    { route: "GET /settings/encryption/progress" },
  ],
  [
    "getEncryptionSettings",
    () => settings.getEncryptionSettings(),
    { route: "GET /settings/encryption/settings" },
  ],
  [
    "getConsumersList",
    () => settings.getConsumersList(signal),
    { route: "GET /settings/authservice", signal },
  ],
  [
    "getAuthProviders",
    () => settings.getAuthProviders(),
    { route: "GET /people/thirdparty/providers" },
  ],
  [
    "testExternalDbConnection",
    () => settings.testExternalDbConnection(externalDb),
    {
      route: "POST /settings/authservice/externaldb/test",
      body: { ...externalDb, dbPort: 3306 },
    },
  ],
  [
    "updateConsumerProps",
    () =>
      settings.updateConsumerProps({
        name: "box",
        props: [{ name: "id", value: "1" }],
      }),
    {
      route: "POST /settings/authservice",
      body: { name: "box", props: [{ name: "id", value: "1" }] },
    },
  ],
  [
    "checkTelegram",
    () => settings.checkTelegram(),
    { route: "GET /settings/telegram/check" },
  ],
  [
    "getTelegramLink",
    () => settings.getTelegramLink(),
    { route: "GET /settings/telegram/link" },
  ],
  [
    "deleteTelegramLink",
    () => settings.deleteTelegramLink(),
    { route: "DELETE /settings/telegram/link" },
  ],
  [
    "getLdapSettings",
    () => settings.getLdapSettings(signal),
    { route: "GET /settings/ldap", signal },
  ],
  [
    "saveLdapSettings",
    () => settings.saveLdapSettings({ enableLdapAuthentication: true }),
    { route: "POST /settings/ldap", body: { enableLdapAuthentication: true } },
  ],
  [
    "getLdapStatus",
    () => settings.getLdapStatus(),
    { route: "GET /settings/ldap/status" },
  ],
  [
    "getLdapDefaultSettings",
    () => settings.getLdapDefaultSettings(signal),
    { route: "GET /settings/ldap/default", signal },
  ],
  ["syncLdap", () => settings.syncLdap(), { route: "GET /settings/ldap/sync" }],
  [
    "saveCronLdap",
    () => settings.saveCronLdap("0 0 * * *"),
    { route: "POST /settings/ldap/cron", body: { Cron: "0 0 * * *" } },
  ],
  [
    "getCronLdap",
    () => settings.getCronLdap(signal),
    { route: "GET /settings/ldap/cron", signal },
  ],
];

describe("service settings API requests", () => {
  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({});
  });

  it.each(cases)("%s", async (_name, run, expected) => {
    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  });

  it("hands over the notification channels of the answer", async () => {
    const channels = [{ name: "email", isEnabled: true }];
    request.mockResolvedValue({ channels });

    expect(await settings.getNotificationsSettings()).toEqual(channels);
    expect(describeRequest(request.mock.calls[0])).toEqual({
      route: "GET /settings/notification/channels",
    });
  });
});

describe("single sign-on service requests", () => {
  const data = { url: "http://a" };

  it.each([
    ["post", "/sso/loadmetadata", () => settings.loadXmlMetadata(data)],
    ["post", "/sso/uploadmetadata", () => settings.uploadXmlMetadata(data)],
    ["post", "/sso/validatecerts", () => settings.validateCerts(data)],
  ] as const)("%s %s", async (method, url, run) => {
    const send = vi.spyOn(axios, method).mockResolvedValue({ data: 1 });

    expect(await run()).toEqual({ data: 1 });
    expect(send).toHaveBeenCalledWith(url, data);

    send.mockRestore();
  });

  it.each([
    ["/sso/generatecert", () => settings.generateCerts()],
    ["/sso/metadata", () => settings.getMetadata()],
  ])("get %s", async (url, run) => {
    const send = vi.spyOn(axios, "get").mockResolvedValue({ data: 1 });

    expect(await run()).toEqual({ data: 1 });
    expect(send).toHaveBeenCalledWith(url);

    send.mockRestore();
  });
});

describe("migration log", () => {
  it.each([
    [{ data: "log" }, "log"],
    [{ data: "" }, null],
    [undefined, null],
  ])("turns %j into %j", async (answer, expected) => {
    const send = vi.spyOn(axios, "get").mockResolvedValue(answer);

    expect(await settings.migrationLog()).toBe(expected);
    expect(send).toHaveBeenCalledWith("/api/2.0/migration/logs");

    send.mockRestore();
  });
});
