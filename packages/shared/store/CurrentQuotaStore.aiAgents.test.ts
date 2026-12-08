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

import { describe, expect, it, vi } from "vitest";

import { RoomsType } from "../enums";
import type { TPaymentQuota } from "../api/portal/types";

vi.mock("../api/settings", () => ({
  setDefaultUserQuota: vi.fn(),
  setDefaultRoomQuota: vi.fn(),
  setDefaultAIAgentQuota: vi.fn(async () => undefined),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: vi.fn(), error: vi.fn() },
}));

import api from "../api";
import { setDefaultAIAgentQuota } from "../api/settings";
import { CurrentQuotasStore } from "./CurrentQuotaStore";
import type { UserStore } from "./UserStore";
import type { CurrentTariffStatusStore } from "./CurrentTariffStatusStore";
import type { SettingsStore } from "./SettingsStore";

const quota = (overrides: Partial<TPaymentQuota> = {}) =>
  ({
    features: [],
    roomsQuota: { enableQuota: true, defaultQuota: 100 },
    usersQuota: { enableQuota: false, defaultQuota: -1 },
    tenantCustomQuota: { enableQuota: false, quota: -1 },
    aiAgentsQuota: { enableQuota: false, defaultQuota: 500 },
    ...overrides,
  }) as unknown as TPaymentQuota;

const createStore = (
  paymentQuota: TPaymentQuota,
  isGracePeriodRestricted = false,
) => {
  const store = new CurrentQuotasStore(
    {} as UserStore,
    { isGracePeriodRestricted } as CurrentTariffStatusStore,
    {} as SettingsStore,
  );
  store.setPortalQuotaValue(paymentQuota);
  return store;
};

describe("CurrentQuotasStore: the AI section rooms", () => {
  it("takes the default quota of skill sets, knowledge bases and AI projects from aiAgentsQuota", () => {
    const store = createStore(quota());

    for (const type of [
      RoomsType.InstructionsRoom,
      RoomsType.KnowledgeRoom,
      RoomsType.AiProjectRoom,
    ]) {
      expect(store.isDefaultQuotaSetForRoomType(type)).toBe(false);
      expect(store.defaultQuotaForRoomType(type)).toBe(500);
    }
  });

  it("keeps every other room, the old AI room included, on roomsQuota", () => {
    const store = createStore(quota());

    for (const type of [
      RoomsType.CustomRoom,
      RoomsType.AIRoom,
      undefined,
    ]) {
      expect(store.isDefaultQuotaSetForRoomType(type)).toBe(true);
      expect(store.defaultQuotaForRoomType(type)).toBe(100);
    }
  });

  it("reads the count limit from the aiagent feature", () => {
    const store = createStore(
      quota({
        features: [
          { id: "aiagent", value: 3, used: { value: 3 } },
        ] as unknown as TPaymentQuota["features"],
      }),
    );

    expect(store.maxCountAIAgentsByQuota).toBe(3);
    expect(store.usedAIAgentsCount).toBe(3);
    expect(store.isAIAgentsTariffLimit).toBe(true);
    expect(store.isWarningAIAgentsDialog).toBe(true);
  });

  it("is almost at the aiagent limit two before it, as the rooms are", () => {
    const store = createStore(
      quota({
        features: [
          { id: "aiagent", value: 5, used: { value: 3 } },
        ] as unknown as TPaymentQuota["features"],
      }),
    );

    expect(store.isAIAgentsTariffAlmostLimit).toBe(true);
    expect(store.isAIAgentsTariffLimit).toBe(false);
  });

  it("is never at or near the aiagent limit while AI is turned off", () => {
    const store = new CurrentQuotasStore(
      {} as UserStore,
      { isGracePeriodRestricted: false } as CurrentTariffStatusStore,
      { aiServicesEnabled: false } as SettingsStore,
    );
    store.setPortalQuotaValue(
      quota({
        features: [
          { id: "aiagent", value: 5, used: { value: 5 } },
        ] as unknown as TPaymentQuota["features"],
      }),
    );

    expect(store.isAIAgentsTariffLimit).toBe(false);
    expect(store.isAIAgentsTariffAlmostLimit).toBe(false);
  });

  it("has no count limit without the aiagent feature, unless the portal is unpaid", () => {
    expect(createStore(quota()).isWarningAIAgentsDialog).toBe(false);
    expect(createStore(quota(), true).isWarningAIAgentsDialog).toBe(true);
  });

  // The server does not push the aiagent count, so a removal re-reads it.
  it("re-reads the portal quota after a removal only while the aiagent count is limited", () => {
    const getPortalQuota = vi
      .spyOn(api.portal, "getPortalQuota")
      .mockResolvedValue(quota() as never);

    const storeWith = (paymentQuota: TPaymentQuota) => {
      const store = new CurrentQuotasStore(
        {} as UserStore,
        { isGracePeriodRestricted: false } as CurrentTariffStatusStore,
        { addAbortControllers: vi.fn() } as unknown as SettingsStore,
      );
      store.setPortalQuotaValue(paymentQuota);
      return store;
    };

    storeWith(quota()).refreshAIAgentsCount();
    expect(getPortalQuota).not.toHaveBeenCalled();

    storeWith(
      quota({
        features: [
          { id: "aiagent", value: 5, used: { value: 5 } },
        ] as unknown as TPaymentQuota["features"],
      }),
    ).refreshAIAgentsCount();
    expect(getPortalQuota).toHaveBeenCalledWith(true, expect.anything());

    getPortalQuota.mockRestore();
  });

  it("saves the AI Chat default quota through aiagentquotasettings", async () => {
    const store = createStore(quota());
    const t = (key: string) => key;

    await store.setAIAgentQuota(1024, t);
    expect(setDefaultAIAgentQuota).toHaveBeenCalledWith(true, 1024);

    await store.setAIAgentQuota(-1, t);
    expect(setDefaultAIAgentQuota).toHaveBeenCalledWith(false, -1);
  });
});
