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

import { BackupStorageType, EmployeeType } from "../../enums";
import type { TSdkRequestOptions } from "../sdk";
import { describeRequest } from "../__tests__/describeRequest";

const request = vi.fn(
  async (..._args: [TSdkRequestOptions, boolean?, boolean?]): Promise<unknown> =>
    ({}),
);

vi.mock("../client", () => ({
  request: (...args: [TSdkRequestOptions, boolean?, boolean?]) =>
    request(...args),
}));

import * as portal from ".";

const { signal } = new AbortController();
const confirm = { headers: { confirm: "key" } };
const storageParams = [{ key: "folderId", value: "7" }];

const cases: [string, () => unknown, object][] = [
  [
    "getShortenedLink",
    () => portal.getShortenedLink("http://a"),
    { route: "PUT /portal/getshortenlink", body: { link: "http://a" } },
  ],
  [
    "getInvitationLink",
    () => portal.getInvitationLink(EmployeeType.User),
    { route: "GET /portal/users/invite/User" },
  ],
  [
    "getInviteLink",
    () => portal.getInviteLink(EmployeeType.Admin),
    { route: "GET /portal/users/invitationlink/DocSpaceAdmin" },
  ],
  [
    "createInviteLink",
    () =>
      portal.createInviteLink({
        employeeType: EmployeeType.RoomAdmin,
        maxUseCount: 5,
        expiration: "2026-12-31",
      }),
    {
      route: "POST /portal/users/invitationlink",
      body: { employeeType: "RoomAdmin", maxUseCount: 5, expiration: "2026-12-31" },
    },
  ],
  [
    "updateInviteLink",
    () =>
      portal.updateInviteLink({
        id: "l1",
        maxUseCount: null,
        expiration: null,
      }),
    {
      route: "PUT /portal/users/invitationlink",
      body: { id: "l1", maxUseCount: null, expiration: null },
    },
  ],
  [
    "deleteInviteLink",
    () => portal.deleteInviteLink("l1"),
    { route: "DELETE /portal/users/invitationlink", body: { id: "l1" } },
  ],
  [
    "getPortalUsersCount",
    () => portal.getPortalUsersCount(signal),
    { route: "GET /portal/userscount", signal },
  ],
  [
    "startBackup",
    () =>
      portal.startBackup(
        `${BackupStorageType.StorageModuleType}`,
        storageParams,
        true,
      ),
    {
      route: "POST /backup/startbackup",
      body: { storageType: 5, storageParams, dump: true },
    },
  ],
  [
    "startBackup of a temporary copy",
    () =>
      portal.startBackup(`${BackupStorageType.TemporaryModuleType}`, null),
    {
      route: "POST /backup/startbackup",
      body: {
        storageType: 4,
        storageParams: null,
        dump: false,
      },
    },
  ],
  [
    "getBackupProgress",
    () => portal.getBackupProgress(true, signal),
    { route: "GET /backup/getbackupprogress", query: ["dump=true"], signal },
  ],
  [
    "getBackupSchedule",
    () => portal.getBackupSchedule(undefined, signal),
    { route: "GET /backup/getbackupschedule", query: ["dump=false"], signal },
  ],
  [
    "createBackupSchedule",
    () =>
      portal.createBackupSchedule(
        "0",
        storageParams,
        "10",
        "1",
        "0",
        "3",
        true,
      ),
    {
      route: "POST /backup/createbackupschedule",
      body: {
        storageType: 0,
        storageParams,
        backupsStored: 10,
        cronParams: { period: 1, hour: 0, day: 3 },
        dump: true,
      },
    },
  ],
  [
    "createBackupSchedule for every day",
    () => portal.createBackupSchedule("0", storageParams, "10", "0", "12"),
    {
      route: "POST /backup/createbackupschedule",
      body: {
        storageType: 0,
        storageParams,
        backupsStored: 10,
        cronParams: { period: 0, hour: 12, day: null },
        dump: false,
      },
    },
  ],
  [
    "deleteBackupSchedule",
    () => portal.deleteBackupSchedule(),
    { route: "DELETE /backup/deletebackupschedule", query: ["dump=false"] },
  ],
  [
    "getBackupHistory",
    () => portal.getBackupHistory(true),
    { route: "GET /backup/getbackuphistory", query: ["dump=true"] },
  ],
  [
    "deleteBackupHistory",
    () => portal.deleteBackupHistory(true),
    { route: "DELETE /backup/deletebackuphistory", query: ["dump=true"] },
  ],
  [
    "deleteBackup",
    () => portal.deleteBackup("b1"),
    { route: "DELETE /backup/deletebackup/b1" },
  ],
  [
    "startRestore",
    () => portal.startRestore("b1", "0", storageParams, true, true),
    {
      route: "POST /backup/startrestore",
      body: {
        backupId: "b1",
        storageType: 0,
        storageParams,
        notify: true,
        dump: true,
      },
    },
  ],
  [
    "getRestoreProgress",
    () => portal.getRestoreProgress(),
    { route: "GET /backup/getrestoreprogress" },
  ],
  [
    "enableRestore",
    () => portal.enableRestore(),
    { route: "GET /portal/enablerestore" },
  ],
  [
    "enableAutoBackup",
    () => portal.enableAutoBackup(),
    { route: "GET /portal/enableAutoBackup" },
  ],
  [
    "setPortalRename",
    () => portal.setPortalRename("acme"),
    { route: "PUT /portal/portalrename", body: { alias: "acme" } },
  ],
  [
    "sendSuspendPortalEmail",
    () => portal.sendSuspendPortalEmail(),
    { route: "POST /portal/suspend" },
  ],
  [
    "sendDeletePortalEmail",
    () => portal.sendDeletePortalEmail(),
    { route: "POST /portal/delete" },
  ],
  [
    "suspendPortal",
    () => portal.suspendPortal("key"),
    { route: "PUT /portal/suspend", ...confirm },
  ],
  [
    "continuePortal",
    () => portal.continuePortal("key"),
    { route: "PUT /portal/continue", ...confirm },
  ],
  [
    "unblockPortal",
    () => portal.unblockPortal("key"),
    { route: "PUT /portal/unblock", skipLogout: true, ...confirm },
  ],
  [
    "deletePortal",
    () => portal.deletePortal("key"),
    { route: "DELETE /portal/delete", ...confirm },
  ],
  [
    "deletePortal without a key",
    () => portal.deletePortal(),
    { route: "DELETE /portal/delete" },
  ],
  ["getPortal", () => portal.getPortal(signal), { route: "GET /portal", signal }],
  [
    "getPortalTariff",
    () => portal.getPortalTariff(false, signal),
    { route: "GET /portal/tariff", signal },
  ],
  [
    "getPortalTariff refreshed",
    () => portal.getPortalTariff(true),
    { route: "GET /portal/tariff", query: ["refresh=true"] },
  ],
  [
    "getLicenseQuota",
    () => portal.getLicenseQuota(),
    {
      route: "GET /portal/licensequota",
      query: ["useCache=false"],
      baseURL: "/apisystem",
    },
  ],
];

const paymentCases: [string, () => unknown, object][] = [
  [
    "getPortalPaymentQuotas",
    () => portal.getPortalPaymentQuotas(signal),
    { route: "GET /portal/payment/quotas", signal },
  ],
  [
    "getServicesQuotas",
    () => portal.getServicesQuotas(signal),
    { route: "GET /portal/payment/walletservices", signal },
  ],
  [
    "getServiceQuota",
    () => portal.getServiceQuota("backup", signal),
    {
      route: "GET /portal/payment/walletservice",
      query: ["service=-12"],
      signal,
    },
  ],
  [
    "setServiceState",
    () => portal.setServiceState({ service: "aisearch", enabled: true }),
    {
      route: "POST /portal/payment/servicestate",
      body: { service: -18, enabled: true },
    },
  ],
  [
    "getPortalQuota",
    () => portal.getPortalQuota(false, signal),
    { route: "GET /portal/payment/quota", signal },
  ],
  [
    "getPortalQuota refreshed",
    () => portal.getPortalQuota(true),
    { route: "GET /portal/payment/quota", query: ["refresh=true"] },
  ],
  [
    "getPaymentAccount",
    () => portal.getPaymentAccount(signal),
    { route: "GET /portal/payment/account", signal },
  ],
  [
    "updatePayment",
    () => portal.updatePayment(3, false),
    { route: "PUT /portal/payment/update", body: { quantity: { admin: 3 } } },
  ],
  [
    "updatePayment for a year",
    () => portal.updatePayment(3, true),
    {
      route: "PUT /portal/payment/update",
      body: { quantity: { adminyear: 3 } },
    },
  ],
  [
    "updateWalletPayment",
    () => portal.updateWalletPayment(100, 1),
    {
      route: "PUT /portal/payment/updatewallet",
      body: { quantity: { storage: 100 }, productQuantityType: 1 },
    },
  ],
  [
    "updateWalletPayment cancelled",
    () => portal.updateWalletPayment(null, 0),
    {
      route: "PUT /portal/payment/updatewallet",
      body: { quantity: { storage: null }, productQuantityType: 0 },
    },
  ],
  [
    "calcalateWalletPayment",
    () => portal.calcalateWalletPayment(100, 2, signal),
    {
      route: "PUT /portal/payment/calculatewallet",
      body: { quantity: { storage: 100 }, productQuantityType: 2 },
      signal,
    },
  ],
  [
    "getCurrencies",
    () => portal.getCurrencies(),
    { route: "GET /portal/payment/currencies" },
  ],
  [
    "getPaymentTariff",
    () => portal.getPaymentTariff(),
    { route: "GET /portal/payment/tariff" },
  ],
  [
    "getWalletBalance",
    () => portal.getWalletBalance(false, signal),
    { route: "GET /portal/payment/customer/balance", signal },
  ],
  [
    "getWalletBalance refreshed",
    () => portal.getWalletBalance(true),
    { route: "GET /portal/payment/customer/balance", query: ["refresh=true"] },
  ],
  [
    "getAiPrices",
    () => portal.getAiPrices(signal),
    { route: "GET /portal/payment/ai-prices", signal },
  ],
  [
    "getServiceAccountingPrices",
    () => portal.getServiceAccountingPrices("ai-tools", signal),
    {
      route: "GET /portal/payment/accounting/prices/ai-tools",
      query: ["active=true"],
      signal,
    },
  ],
  [
    "getWalletPayer",
    () => portal.getWalletPayer(true, signal),
    {
      route: "GET /portal/payment/customerinfo",
      query: ["refresh=true"],
      signal,
    },
  ],
  [
    "saveDeposite waits for the billing service",
    () => portal.saveDeposite(10, "EUR"),
    {
      route: "POST /portal/payment/deposit",
      body: { amount: 10, currency: "EUR" },
      timeout: 120_000,
    },
  ],
  [
    "startTransactionHistoryReport",
    () =>
      portal.startTransactionHistoryReport("a", "b", true, false, "Al", "backup"),
    {
      route: "POST /portal/payment/customer/operationsreport",
      body: {
        startDate: "a",
        endDate: "b",
        credit: true,
        debit: false,
        participantName: "Al",
        serviceName: ["backup"],
      },
    },
  ],
  [
    "startTransactionHistoryReport for everybody",
    () => portal.startTransactionHistoryReport("a", "b", true, true),
    {
      route: "POST /portal/payment/customer/operationsreport",
      body: { startDate: "a", endDate: "b", credit: true, debit: true },
    },
  ],
  [
    "checkTransactionHistoryReport",
    () => portal.checkTransactionHistoryReport(),
    { route: "GET /portal/payment/customer/operationsreport" },
  ],
  [
    "getAiModelRestrictions",
    () => portal.getAiModelRestrictions(signal),
    { route: "GET /portal/payment/ai-model/restrictions", signal },
  ],
  [
    "setAiModelRestrictions",
    () => portal.setAiModelRestrictions(["m1", "m2"], signal),
    {
      route: "PUT /portal/payment/ai-model/restrictions",
      body: { models: ["m1", "m2"] },
      signal,
    },
  ],
  [
    "setUserAILimits",
    () => portal.setUserAILimits(["u1"], 0, "Lifetime"),
    {
      route: "PUT /portal/payment/servicelimit/participants",
      body: { userIds: ["u1"], amountValue: 0, period: 4 },
    },
  ],
  [
    "deleteServiceLimit",
    () => portal.deleteServiceLimit(5),
    { route: "DELETE /portal/payment/servicelimit/5" },
  ],
];

describe("portal API requests", () => {
  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({});
  });

  it.each([...cases, ...paymentCases])("%s", async (_name, run, expected) => {
    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  });

  it.each(["", "7", "unknown"])(
    "refuses the storage type %j instead of falling back to the first one",
    async (storageType) => {
      await expect(portal.startBackup(storageType, null)).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["getServiceQuota", () => portal.getServiceQuota("unknown")],
    [
      "setServiceState",
      () => portal.setServiceState({ service: "unknown", enabled: true }),
    ],
    ["setUserAILimits", () => portal.setUserAILimits(["u1"], 1, "Year")],
  ])("%s refuses a name the server does not know", async (_name, run) => {
    await expect(run()).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it("asks for the invitation links of every type", async () => {
    request.mockImplementation(async ({ url }) => url);

    const links = await portal.getInvitationLinks();

    expect(links).toEqual({
      userLink: "/portal/users/invite/RoomAdmin",
      guestLink: "/portal/users/invite/Guest",
      adminLink: "/portal/users/invite/DocSpaceAdmin",
      collaboratorLink: "/portal/users/invite/User",
    });
  });
});

describe("portal API answers", () => {
  beforeEach(() => {
    request.mockReset();
  });

  it("decodes the name of the payer", async () => {
    request.mockResolvedValue({
      email: "a@b.c",
      payer: { id: "u1", displayName: "A &amp; B" },
    });

    const info = await portal.getWalletPayer();

    expect(info.payer?.displayName).toBe("A & B");
    expect(info.email).toBe("a@b.c");
  });

  it("passes the answer without a payer through", async () => {
    request.mockResolvedValue({ email: "a@b.c", payer: null });

    expect(await portal.getWalletPayer()).toEqual({
      email: "a@b.c",
      payer: null,
    });
  });

  it.each([true, false, null, undefined])(
    "hands over the %s answer of a deposit",
    async (answer) => {
      request.mockResolvedValue(answer);

      expect(await portal.saveDeposite(10, "EUR")).toBe(answer);
    },
  );

  it("hands over the refusal of a deposit untouched", async () => {
    const refusal = { response: { status: 402 } };
    request.mockRejectedValue(refusal);

    await expect(portal.saveDeposite(10, "EUR")).rejects.toBe(refusal);
  });
});
