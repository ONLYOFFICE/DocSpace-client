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

import {
  buyDocsConnectPlan,
  calculateDocsConnectDevPack,
  calculateDocsConnectUpgrade,
  cancelDocsConnectPlan,
  cancelDocsConnectScheduledChange,
  getDocsConnectInfo,
  getDocsConnectReportStatus,
  getDocsConnectStatistics,
  hasDocsConnectTenant,
  startDocsConnectReport,
  startDocsConnectTrial,
  switchDocsConnectToDevPack,
  updateDocsConnectConfig,
} from ".";

const { signal } = new AbortController();

const UPDATE_WALLET = "PUT /portal/payment/updatewallet";

const walletServices = [
  {
    id: 11,
    serviceName: "docscloud",
    price: { value: 5 },
    features: [{ id: "docscloud" }],
  },
  {
    id: 12,
    serviceName: "docscloud-devpack",
    price: { value: 8 },
    features: [{ id: "docsclouddevpack" }],
  },
];

const answers: Record<string, unknown> = {
  "/settings/docscloud/tenant": { address: "https://docs.example.com" },
  "/portal/payment/walletservices": walletServices,
};

const answerAll = () =>
  request.mockImplementation(async (options) => {
    const { pathname } = new URL(options.url ?? "", "http://portal/");

    return pathname in answers ? answers[pathname] : {};
  });

const sent = () => request.mock.calls.map((args) => describeRequest(args));

const byRoute = (a: { route: string }, b: { route: string }) =>
  a.route.localeCompare(b.route);

describe("Docs Connect requests", () => {
  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({});
  });

  it.each([
    [
      "hasDocsConnectTenant",
      () => hasDocsConnectTenant(),
      { route: "GET /settings/docscloud/tenant" },
    ],
    [
      "startDocsConnectTrial",
      () => startDocsConnectTrial(),
      { route: "POST /settings/docscloud/trial" },
    ],
    [
      "updateDocsConnectConfig",
      () =>
        updateDocsConnectConfig({
          security: { secret: "s", header: "h" },
          server: { isAnonymousSupport: true, fileSizeLimit: 10 },
          wopi: { enable: false },
          ipFilter: { rules: [{ address: "10.0.0.1", allowed: true }] },
          converter: { maxDownloadBytes: 5, inputLimits: { document: null } },
        }),
      {
        route: "PUT /settings/docscloud/tenant/config",
        body: {
          security: { secret: "s", header: "h" },
          server: { isAnonymousSupport: true, fileSizeLimit: 10 },
          wopi: { enable: false },
          ipFilter: { rules: [{ address: "10.0.0.1", allowed: true }] },
          converter: { maxDownloadBytes: 5, inputLimits: { document: null } },
        },
      },
    ],
    [
      "startDocsConnectReport",
      () => startDocsConnectReport(),
      { route: "POST /settings/docscloud/tenant/quota/report" },
    ],
    [
      "getDocsConnectReportStatus",
      () => getDocsConnectReportStatus(),
      { route: "GET /settings/docscloud/tenant/quota/report" },
    ],
    [
      "calculateDocsConnectDevPack",
      () => calculateDocsConnectDevPack(7),
      {
        route: "POST /settings/docscloud/calculatedevpack",
        body: { quantity: 7 },
      },
    ],
    [
      "calculateDocsConnectUpgrade",
      () =>
        calculateDocsConnectUpgrade({
          addedUsers: 3,
          devPackEnabled: false,
          signal,
        }),
      {
        route: "PUT /portal/payment/calculatewallet",
        body: { quantity: { docscloud: 3 }, productQuantityType: 1 },
        signal,
      },
    ],
    [
      "calculateDocsConnectUpgrade with Dev Pack",
      () =>
        calculateDocsConnectUpgrade({ addedUsers: 3, devPackEnabled: true }),
      {
        route: "PUT /portal/payment/calculatewallet",
        body: { quantity: { docsclouddevpack: 3 }, productQuantityType: 1 },
      },
    ],
  ])("%s", async (_name, run, expected) => {
    await run();

    expect(sent()).toEqual([expected]);
  });

  it.each([
    [
      "cancelDocsConnectPlan",
      () => cancelDocsConnectPlan(false),
      {
        route: UPDATE_WALLET,
        body: { quantity: { docscloud: 0 }, productQuantityType: 0 },
      },
    ],
    [
      "cancelDocsConnectPlan with Dev Pack",
      () => cancelDocsConnectPlan(true),
      {
        route: UPDATE_WALLET,
        body: { quantity: { docsclouddevpack: 0 }, productQuantityType: 0 },
      },
    ],
    [
      "cancelDocsConnectScheduledChange",
      () => cancelDocsConnectScheduledChange(false),
      {
        route: UPDATE_WALLET,
        body: { quantity: { docscloud: null }, productQuantityType: 0 },
      },
    ],
    [
      "cancelDocsConnectScheduledChange on Dev Pack",
      () => cancelDocsConnectScheduledChange(true),
      {
        route: UPDATE_WALLET,
        body: { quantity: { docsclouddevpack: null }, productQuantityType: 0 },
      },
    ],
    [
      "buyDocsConnectPlan adding users",
      () =>
        buyDocsConnectPlan({
          users: 10,
          devPackEnabled: false,
          currentUsers: 4,
          currentDevPackEnabled: false,
        }),
      {
        route: UPDATE_WALLET,
        body: { quantity: { docscloud: 6 }, productQuantityType: 1 },
      },
    ],
    [
      "buyDocsConnectPlan taking users away",
      () =>
        buyDocsConnectPlan({
          users: 3,
          devPackEnabled: true,
          currentUsers: 4,
          currentDevPackEnabled: true,
        }),
      {
        route: UPDATE_WALLET,
        body: { quantity: { docsclouddevpack: 3 }, productQuantityType: 0 },
      },
    ],
    [
      "buyDocsConnectPlan turning Dev Pack off",
      () =>
        buyDocsConnectPlan({
          users: 5,
          devPackEnabled: false,
          currentUsers: 4,
          currentDevPackEnabled: true,
        }),
      {
        route: UPDATE_WALLET,
        body: { quantity: { docscloud: 5 }, productQuantityType: 0 },
      },
    ],
    [
      "switchDocsConnectToDevPack",
      () => switchDocsConnectToDevPack({ quantity: 9 }),
      {
        route: "POST /settings/docscloud/switchtodevpack",
        body: { quantity: 9 },
      },
    ],
  ])("%s charges first, then reads the state anew", async (_name, run, first) => {
    answerAll();

    await run();

    expect(sent()[0]).toEqual(first);
    expect(sent()[1]).toEqual({
      route: "GET /settings/docscloud/tenant",
      query: ["refresh=true"],
    });
  });

  it.each([
    ["cancelPlan", () => cancelDocsConnectPlan(false)],
    ["cancelScheduledChange", () => cancelDocsConnectScheduledChange(false)],
    [
      "buyPlan",
      () =>
        buyDocsConnectPlan({
          users: 1,
          devPackEnabled: false,
          currentUsers: 0,
          currentDevPackEnabled: false,
        }),
    ],
    ["switchToDevPack", () => switchDocsConnectToDevPack({ quantity: 1 })],
  ])("%s: false in the answer is a refusal", async (action, run) => {
    request.mockResolvedValue(false);

    await expect(run()).rejects.toMatchObject({ action });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["from the cache", undefined, {}],
    ["anew", true, { query: ["refresh=true"] }],
  ])("reads the whole state %s", async (_name, refresh, query) => {
    answerAll();

    const info = await getDocsConnectInfo(refresh);

    expect(info).toMatchObject({
      prices: { pricePerUser: 5, devPackPrice: 3 },
      serviceIds: { baseId: 11, devpackId: 12 },
    });
    expect(sent().sort(byRoute)).toEqual([
      { route: "GET /portal/payment/customer/balance", ...query },
      { route: "GET /portal/payment/quota", ...query },
      { route: "GET /portal/payment/walletservices" },
      { route: "GET /portal/tariff", ...query },
      { route: "GET /settings/docscloud/tenant", ...query },
      { route: "GET /settings/docscloud/tenant/config" },
      { route: "GET /settings/docscloud/tenant/info", ...query },
    ]);
  });

  it("reads the statistics with the signal", async () => {
    await getDocsConnectStatistics({ baseId: 11 }, { signal });

    expect(sent().sort(byRoute)).toEqual([
      { route: "GET /portal/payment/quota", signal },
      { route: "GET /portal/tariff", signal },
      { route: "GET /settings/docscloud/tenant", signal },
      { route: "GET /settings/docscloud/tenant/info", signal },
    ]);
  });
});
