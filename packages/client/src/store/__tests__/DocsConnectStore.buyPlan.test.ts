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

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@docspace/shared/api/docs-connect", () => ({
  getDocsConnectInfo: vi.fn(),
  getDocsConnectStatistics: vi.fn(),
  startDocsConnectTrial: vi.fn(),
  buyDocsConnectPlan: vi.fn(),
  calculateDocsConnectDevPack: vi.fn(),
  switchDocsConnectToDevPack: vi.fn(),
  cancelDocsConnectPlan: vi.fn(),
  cancelDocsConnectScheduledChange: vi.fn(),
  updateDocsConnectConfig: vi.fn(),
  startDocsConnectReport: vi.fn(),
  getDocsConnectReportStatus: vi.fn(),
  getDocsConnectConnection: vi.fn(),
  DocsConnectDeclinedError: class extends Error {
    action: string;

    constructor(action: string) {
      super(action);
      this.action = action;
    }
  },
}));

vi.mock("@docspace/shared/api/portal", () => ({
  saveDeposite: vi.fn(),
  getWalletBalance: vi.fn(),
}));

vi.mock("@docspace/shared/api/files", () => ({
  changeDocumentServiceLocation: vi.fn(),
  getDocumentServiceLocation: vi.fn(),
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock("@onlyoffice/apps-ui-kit/billing/utils/stripe-flow", () => ({
  openStripeCheckout: vi.fn(),
  pollUntil: vi.fn(
    async (check: () => Promise<boolean>, signal: AbortSignal) => {
      let done = false;
      while (!done && !signal.aborted) done = await check();
    },
  ),
}));

vi.mock("../../i18n", () => ({
  default: { t: (key: string) => key },
}));

import {
  buyDocsConnectPlan,
  cancelDocsConnectPlan,
  cancelDocsConnectScheduledChange,
  DocsConnectDeclinedError,
  getDocsConnectInfo,
  switchDocsConnectToDevPack,
} from "@docspace/shared/api/docs-connect";
import { getWalletBalance, saveDeposite } from "@docspace/shared/api/portal";
import { pollUntil } from "@onlyoffice/apps-ui-kit/billing/utils/stripe-flow";
import type { TDocsConnectInfo } from "@docspace/shared/api/docs-connect/types";
import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { CurrentTariffStatusStore } from "@docspace/shared/store/CurrentTariffStatusStore";
import type { CurrentQuotasStore } from "@docspace/shared/store/CurrentQuotaStore";

import DocsConnectStore from "../DocsConnectStore";
import type DocumentBuilderReportStore from "../DocumentBuilderReportStore";

const PRICE_PER_USER = 2;
const DEV_PACK_PRICE = 3;
const USERS = 50;
const START_BALANCE = 10;
const DEV_PACK_CHARGE = 160;
const TOP_UP = DEV_PACK_CHARGE - START_BALANCE;

const makeInfo = ({
  devPackEnabled = false,
  availableCredits = START_BALANCE,
  quantity = USERS,
}: {
  devPackEnabled?: boolean;
  availableCredits?: number;
  quantity?: number;
} = {}) =>
  ({
    tenant: { endDate: "2026-09-01T00:00:00Z", payment: { quantity } },
    config: {
      tenantName: "tenant",
      security: { secret: "secret", header: "header" },
      server: { isAnonymousSupport: false },
    },
    tenantInfo: {
      license: { valid: "2026-09-01", trial: false, buildDate: "" },
      server: { version: "9.0", packageType: "cloud", date: "" },
      usersLimit: { edit: quantity, view: 0 },
      stats: {
        periodDay: 1,
        editor: {
          active: 0,
          internal: 0,
          external: 0,
          remaining: 0,
          criticalRemaining: false,
        },
        viewer: {
          active: 0,
          internal: 0,
          external: 0,
          remaining: 0,
          criticalRemaining: false,
        },
      },
    },
    prices: { pricePerUser: PRICE_PER_USER, devPackPrice: DEV_PACK_PRICE },
    wallet: { availableCredits, currency: "USD" },
    devPackEnabled,
    scheduledChange: null,
    deactivated: false,
  }) as TDocsConnectInfo;

const createStore = (
  info: TDocsConnectInfo,
  tariffStore: Record<string, unknown> = {},
) => {
  const store = new DocsConnectStore(
    {} as SettingsStore,
    {
      fetchPortalTariff: vi.fn().mockResolvedValue(null),
      ...tariffStore,
    } as unknown as CurrentTariffStatusStore,
    {
      fetchPortalQuota: vi.fn().mockResolvedValue(null),
    } as unknown as CurrentQuotasStore,
    {} as DocumentBuilderReportStore,
  );

  store.info = info;
  store.openBuyPlan("edit");

  return store;
};

const panelTopUp = (store: DocsConnectStore, charge: number) =>
  Math.max(0, Math.ceil(charge - (store.info?.wallet?.availableCredits ?? 0)));

const mockedSaveDeposite = vi.mocked(saveDeposite);
const mockedGetBalance = vi.mocked(getWalletBalance);
const mockedGetInfo = vi.mocked(getDocsConnectInfo);
const mockedSwitchToDevPack = vi.mocked(switchDocsConnectToDevPack);
const mockedBuyPlan = vi.mocked(buyDocsConnectPlan);

let walletBalance = START_BALANCE;

beforeEach(() => {
  vi.clearAllMocks();
  walletBalance = START_BALANCE;

  mockedSaveDeposite.mockImplementation(async (amount: number) => {
    walletBalance += amount;
    return true;
  });
  mockedGetInfo.mockImplementation(async () =>
    makeInfo({ availableCredits: walletBalance }),
  );
});

describe("DocsConnectStore.switchToDevPack", () => {
  it("tops up the wallet only once when the Dev Pack switch fails and is retried", async () => {
    const store = createStore(makeInfo());

    mockedSwitchToDevPack
      .mockRejectedValueOnce(new Error("Insufficient funds"))
      .mockResolvedValueOnce(
        makeInfo({ devPackEnabled: true, availableCredits: START_BALANCE }),
      );

    await expect(
      store.switchToDevPack({ quantity: USERS, topUp: TOP_UP }),
    ).rejects.toThrow("Insufficient funds");

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(1);
    expect(mockedSaveDeposite).toHaveBeenCalledWith(TOP_UP, "USD");
    expect(store.info?.wallet?.availableCredits).toBe(START_BALANCE + TOP_UP);
    expect(store.buyPlanPanelVisible).toBe(true);

    await store.switchToDevPack({
      quantity: USERS,
      topUp: panelTopUp(store, DEV_PACK_CHARGE),
    });

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(1);
    expect(mockedSwitchToDevPack).toHaveBeenCalledTimes(2);
    expect(store.info?.devPackEnabled).toBe(true);
    expect(store.depositedTopUp).toBe(0);
    expect(store.buyPlanPanelVisible).toBe(false);
  });

  it("tops up only the missing part when a later attempt needs more credits", async () => {
    const store = createStore(makeInfo());

    mockedSwitchToDevPack
      .mockRejectedValueOnce(new Error("Insufficient funds"))
      .mockResolvedValueOnce(makeInfo({ devPackEnabled: true }));

    await expect(
      store.switchToDevPack({ quantity: USERS, topUp: TOP_UP }),
    ).rejects.toThrow("Insufficient funds");

    await store.switchToDevPack({
      quantity: USERS + 10,
      topUp: panelTopUp(store, DEV_PACK_CHARGE + 50),
    });

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(2);
    expect(mockedSaveDeposite).toHaveBeenNthCalledWith(1, TOP_UP, "USD");
    expect(mockedSaveDeposite).toHaveBeenNthCalledWith(2, 50, "USD");
  });

  it("tops up a smaller shortfall on a retry after the deposit shows on the balance", async () => {
    const store = createStore(makeInfo());

    mockedSwitchToDevPack
      .mockRejectedValueOnce(new Error("Insufficient funds"))
      .mockResolvedValueOnce(makeInfo({ devPackEnabled: true }));

    await expect(
      store.switchToDevPack({ quantity: USERS, topUp: TOP_UP }),
    ).rejects.toThrow("Insufficient funds");

    expect(store.depositedTopUp).toBe(0);

    await store.switchToDevPack({
      quantity: USERS + 2,
      topUp: panelTopUp(store, DEV_PACK_CHARGE + 20),
    });

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(2);
    expect(mockedSaveDeposite).toHaveBeenNthCalledWith(2, 20, "USD");
    expect(mockedSwitchToDevPack).toHaveBeenCalledTimes(2);
  });

  it("does not top up again while the deposit is not on the balance yet", async () => {
    const store = createStore(makeInfo());

    mockedSaveDeposite.mockResolvedValueOnce(true);
    mockedSwitchToDevPack
      .mockRejectedValueOnce(new Error("Insufficient funds"))
      .mockResolvedValueOnce(makeInfo({ devPackEnabled: true }));

    await expect(
      store.switchToDevPack({ quantity: USERS, topUp: TOP_UP }),
    ).rejects.toThrow("Insufficient funds");

    expect(store.depositedTopUp).toBe(TOP_UP);
    expect(store.info?.wallet?.availableCredits).toBe(START_BALANCE);

    await store.switchToDevPack({
      quantity: USERS,
      topUp: panelTopUp(store, DEV_PACK_CHARGE),
    });

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(1);
    expect(mockedSwitchToDevPack).toHaveBeenCalledTimes(2);
  });

  it("does not switch the plan when the top-up itself fails", async () => {
    const store = createStore(makeInfo());

    mockedSaveDeposite.mockResolvedValueOnce(false);

    await expect(
      store.switchToDevPack({ quantity: USERS, topUp: TOP_UP }),
    ).rejects.toThrow("Common:TopUpDeclined");

    expect(mockedSwitchToDevPack).not.toHaveBeenCalled();
    expect(store.depositedTopUp).toBe(0);

    mockedSwitchToDevPack.mockResolvedValueOnce(
      makeInfo({ devPackEnabled: true }),
    );

    await store.switchToDevPack({ quantity: USERS, topUp: TOP_UP });

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(2);
    expect(mockedSwitchToDevPack).toHaveBeenCalledTimes(1);
  });

  it("re-reads the balance after a top-up nobody confirmed and tops up only what is still missing", async () => {
    const store = createStore(makeInfo());

    // The server answers with a failure, although the payment went through.
    mockedSaveDeposite.mockImplementationOnce(async (amount: number) => {
      walletBalance += amount;
      throw Object.assign(new Error("Billing failed"), {
        response: { status: 402 },
      });
    });

    await expect(
      store.switchToDevPack({ quantity: USERS, topUp: TOP_UP }),
    ).rejects.toThrow("Common:TopUpUnconfirmed");

    expect(mockedSwitchToDevPack).not.toHaveBeenCalled();
    expect(store.info?.wallet?.availableCredits).toBe(START_BALANCE + TOP_UP);

    mockedSwitchToDevPack.mockResolvedValueOnce(
      makeInfo({ devPackEnabled: true }),
    );

    await store.switchToDevPack({
      quantity: USERS,
      topUp: panelTopUp(store, DEV_PACK_CHARGE),
    });

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(1);
    expect(mockedSwitchToDevPack).toHaveBeenCalledTimes(1);
  });

  it("charges nothing after an unconfirmed top-up until the balance is read", async () => {
    const store = createStore(makeInfo());
    const emptyWallet = { ...makeInfo(), wallet: null } as TDocsConnectInfo;

    // The payment went through, the server says it failed, and the balance
    // cannot be read: it comes back empty.
    mockedSaveDeposite.mockImplementationOnce(async (amount: number) => {
      walletBalance += amount;
      throw Object.assign(new Error("Billing failed"), {
        response: { status: 402 },
      });
    });
    mockedGetInfo.mockResolvedValue(emptyWallet);
    mockedGetBalance.mockResolvedValueOnce(0);

    const attempt = () =>
      store.switchToDevPack({
        quantity: USERS,
        topUp: panelTopUp(store, DEV_PACK_CHARGE),
      });

    await expect(attempt()).rejects.toThrow("Common:TopUpUnconfirmed");

    expect(store.info?.wallet).toEqual({
      availableCredits: START_BALANCE,
      currency: "USD",
    });

    await expect(attempt()).rejects.toThrow("Common:TopUpUnconfirmed");

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(1);

    // The next read succeeds and shows the money: the plan is switched at once.
    mockedGetBalance.mockResolvedValueOnce({
      subAccounts: [{ currency: "USD", amount: walletBalance }],
    });
    mockedSwitchToDevPack.mockResolvedValueOnce(
      makeInfo({ devPackEnabled: true }),
    );

    await attempt();

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(1);
    expect(mockedSwitchToDevPack).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the refreshed plan", true],
    ["the read before a retry", false],
  ])("does not read the balance for a later top-up once %s shows an unconfirmed one", async (_, isRefreshed) => {
    const store = createStore(makeInfo());

    mockedSaveDeposite.mockImplementationOnce(async (amount: number) => {
      walletBalance += amount;
      throw Object.assign(new Error("Billing failed"), {
        response: { status: 402 },
      });
    });
    if (!isRefreshed) {
      mockedGetInfo.mockRejectedValueOnce(new Error("Refresh failed"));
      mockedGetBalance.mockResolvedValueOnce({
        subAccounts: [{ currency: "USD", amount: START_BALANCE + TOP_UP }],
      });
    }
    mockedSwitchToDevPack.mockResolvedValue(
      makeInfo({ devPackEnabled: true, availableCredits: 0 }),
    );

    const attempt = () =>
      store.switchToDevPack({
        quantity: USERS,
        topUp: panelTopUp(store, DEV_PACK_CHARGE),
      });

    await expect(attempt()).rejects.toThrow("Common:TopUpUnconfirmed");
    await attempt();
    expect(mockedSaveDeposite).toHaveBeenCalledTimes(1);

    mockedGetBalance.mockClear();
    await attempt();

    expect(mockedGetBalance).not.toHaveBeenCalled();
    expect(mockedSaveDeposite).toHaveBeenCalledTimes(2);
    expect(mockedSaveDeposite).toHaveBeenLastCalledWith(DEV_PACK_CHARGE, "USD");
  });

  it("still reads the balance after a decline that follows an unconfirmed top-up", async () => {
    const store = createStore(makeInfo());

    mockedGetInfo.mockRejectedValue(new Error("Refresh failed"));
    mockedSaveDeposite
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce(false);
    // The unconfirmed payment arrives only after the second one is declined.
    mockedGetBalance
      .mockResolvedValueOnce({
        subAccounts: [{ currency: "USD", amount: START_BALANCE }],
      })
      .mockResolvedValueOnce({
        subAccounts: [{ currency: "USD", amount: START_BALANCE + TOP_UP }],
      });
    mockedSwitchToDevPack.mockResolvedValueOnce(
      makeInfo({ devPackEnabled: true }),
    );

    const attempt = () =>
      store.switchToDevPack({ quantity: USERS, topUp: TOP_UP });

    await expect(attempt()).rejects.toThrow("Common:TopUpUnconfirmed");
    await expect(attempt()).rejects.toThrow("Common:TopUpDeclined");
    await attempt();

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(2);
    expect(mockedSwitchToDevPack).toHaveBeenCalledTimes(1);
  });

  it("charges again after an unconfirmed top-up that never reached the balance", async () => {
    const store = createStore(makeInfo());

    mockedSaveDeposite.mockRejectedValueOnce(new Error("Network Error"));
    mockedGetBalance.mockResolvedValueOnce({
      subAccounts: [{ currency: "USD", amount: START_BALANCE }],
    });

    await expect(
      store.switchToDevPack({ quantity: USERS, topUp: TOP_UP }),
    ).rejects.toThrow("Common:TopUpUnconfirmed");

    mockedSwitchToDevPack.mockResolvedValueOnce(
      makeInfo({ devPackEnabled: true }),
    );

    await store.switchToDevPack({ quantity: USERS, topUp: TOP_UP });

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(2);
    expect(mockedSaveDeposite).toHaveBeenLastCalledWith(TOP_UP, "USD");
  });

  it("does not touch the wallet when the balance already covers the charge", async () => {
    const store = createStore(makeInfo({ availableCredits: DEV_PACK_CHARGE }));

    mockedSwitchToDevPack.mockResolvedValueOnce(
      makeInfo({ devPackEnabled: true }),
    );

    await store.switchToDevPack({ quantity: USERS });

    expect(mockedSaveDeposite).not.toHaveBeenCalled();
    expect(mockedSwitchToDevPack).toHaveBeenCalledWith({ quantity: USERS });
  });

  it("keeps the original error when refreshing the info also fails", async () => {
    const store = createStore(makeInfo());

    mockedSwitchToDevPack.mockRejectedValueOnce(
      new Error("Insufficient funds"),
    );
    mockedGetInfo.mockRejectedValue(new Error("Refresh failed"));

    await expect(
      store.switchToDevPack({ quantity: USERS, topUp: TOP_UP }),
    ).rejects.toThrow("Insufficient funds");

    expect(store.depositedTopUp).toBe(TOP_UP);
  });

  it("tops up again for a new purchase made after a successful one", async () => {
    const store = createStore(makeInfo());

    mockedSwitchToDevPack.mockResolvedValue(
      makeInfo({ devPackEnabled: true, availableCredits: START_BALANCE }),
    );

    await store.switchToDevPack({ quantity: USERS, topUp: TOP_UP });
    expect(store.depositedTopUp).toBe(0);

    store.openBuyPlan("edit");
    await store.switchToDevPack({ quantity: USERS, topUp: TOP_UP });

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(2);
  });
});

describe("DocsConnectStore.buyPlan", () => {
  it("does not buy the plan when the top-up is declined", async () => {
    const store = createStore(makeInfo());

    mockedSaveDeposite.mockResolvedValueOnce(false);

    await expect(
      store.buyPlan({ users: USERS + 10, devPack: false, topUp: TOP_UP }),
    ).rejects.toThrow("Common:TopUpDeclined");

    expect(mockedBuyPlan).not.toHaveBeenCalled();
    expect(store.depositedTopUp).toBe(0);
  });

  it("tops up the wallet only once when the purchase fails and is retried", async () => {
    const store = createStore(makeInfo());

    mockedBuyPlan
      .mockRejectedValueOnce(new Error("Insufficient funds"))
      .mockResolvedValueOnce(makeInfo({ quantity: USERS + 10 }));

    await expect(
      store.buyPlan({ users: USERS + 10, devPack: false, topUp: TOP_UP }),
    ).rejects.toThrow("Insufficient funds");

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(1);

    await store.buyPlan({
      users: USERS + 10,
      devPack: false,
      topUp: panelTopUp(store, DEV_PACK_CHARGE),
    });

    expect(mockedSaveDeposite).toHaveBeenCalledTimes(1);
    expect(mockedBuyPlan).toHaveBeenCalledTimes(2);
    expect(mockedBuyPlan).toHaveBeenLastCalledWith({
      users: USERS + 10,
      devPackEnabled: false,
      currentUsers: USERS,
      currentDevPackEnabled: false,
    });
    expect(store.info?.tenant.payment?.quantity).toBe(USERS + 10);
  });
});

describe("DocsConnectStore.buyPlanViaStripe", () => {
  const stripeArgs = (signal: AbortSignal) => ({
    users: USERS + 10,
    devPack: false,
    topUp: TOP_UP,
    totalMonthly: (USERS + 10) * PRICE_PER_USER,
    language: "en",
    fetchCardLinked: vi.fn().mockResolvedValue("https://stripe.test/checkout"),
    signal,
  });

  it("closes the panel for a delayed payment method without waiting for the plan", async () => {
    const fetchPortalTariff = vi.fn().mockResolvedValue(null);
    const store = createStore(makeInfo(), {
      fetchPortalTariff,
      fetchPayerInfo: vi.fn().mockResolvedValue({
        email: "test@gmail.com",
        isDelayedPaymentMethod: true,
      }),
    });

    const result = await store.buyPlanViaStripe(
      stripeArgs(new AbortController().signal),
    );

    expect(result).toEqual({ isDelayedPaymentMethod: true });
    expect(store.buyPlanPanelVisible).toBe(false);
    expect(mockedGetInfo).not.toHaveBeenCalled();
    expect(fetchPortalTariff).toHaveBeenCalledWith(true);
  });

  it("reports an instant purchase once the plan is active", async () => {
    const store = createStore(makeInfo(), {
      fetchPayerInfo: vi.fn().mockResolvedValue({
        email: "test@gmail.com",
        isDelayedPaymentMethod: false,
      }),
    });
    mockedGetInfo.mockResolvedValue(makeInfo({ quantity: USERS + 10 }));

    const result = await store.buyPlanViaStripe(
      stripeArgs(new AbortController().signal),
    );

    expect(result).toEqual({ isDelayedPaymentMethod: false });
    expect(store.buyPlanPanelVisible).toBe(false);
    expect(store.info?.tenant.payment?.quantity).toBe(USERS + 10);
  });

  it("keeps the panel open when the checkout is cancelled", async () => {
    const controller = new AbortController();
    const store = createStore(makeInfo(), {
      fetchPayerInfo: vi.fn(async () => {
        controller.abort();
        return { email: "test@gmail.com", isDelayedPaymentMethod: true };
      }),
    });

    const result = await store.buyPlanViaStripe(stripeArgs(controller.signal));

    expect(result).toBeNull();
    expect(store.buyPlanPanelVisible).toBe(true);
  });

  it("reloads the plan when the wait times out", async () => {
    const fetchPortalTariff = vi.fn().mockResolvedValue(null);
    const store = createStore(makeInfo(), { fetchPortalTariff });
    vi.mocked(pollUntil).mockRejectedValueOnce(new Error("Polling timeout"));
    mockedGetInfo.mockResolvedValue(makeInfo({ quantity: USERS + 10 }));

    await expect(
      store.buyPlanViaStripe(stripeArgs(new AbortController().signal)),
    ).rejects.toThrow("Polling timeout");

    expect(store.info?.tenant.payment?.quantity).toBe(USERS + 10);
    expect(fetchPortalTariff).toHaveBeenCalledWith(true);
  });
});

describe("DocsConnectStore declined requests", () => {
  it("reports a declined cancellation with a translated message", async () => {
    const store = createStore(makeInfo());
    vi.mocked(cancelDocsConnectPlan).mockRejectedValueOnce(
      new DocsConnectDeclinedError("cancelPlan"),
    );

    await expect(store.cancelPlan()).rejects.toThrow(
      "DocsConnect:PlanCancellationFailed",
    );
  });

  it("reports a declined scheduled change cancellation with a translated message", async () => {
    const store = createStore(makeInfo());
    vi.mocked(cancelDocsConnectScheduledChange).mockRejectedValueOnce(
      new DocsConnectDeclinedError("cancelScheduledChange"),
    );

    await expect(store.cancelScheduledChange()).rejects.toThrow(
      "DocsConnect:ScheduledChangeCancellationFailed",
    );
  });

  it("reports a declined purchase with a translated message", async () => {
    const store = createStore(makeInfo());
    mockedBuyPlan.mockRejectedValueOnce(
      new DocsConnectDeclinedError("buyPlan"),
    );

    await expect(
      store.buyPlan({ users: USERS, devPack: false, topUp: 0 }),
    ).rejects.toThrow("DocsConnect:PlanUpdateFailed");
  });

  it("reports a declined Dev Pack switch with a translated message", async () => {
    const store = createStore(makeInfo());
    mockedSwitchToDevPack.mockRejectedValueOnce(
      new DocsConnectDeclinedError("switchToDevPack"),
    );

    await expect(
      store.switchToDevPack({ quantity: USERS, topUp: 0 }),
    ).rejects.toThrow("DocsConnect:DevPackSwitchFailed");
  });

  it("passes other errors through unchanged", async () => {
    const store = createStore(makeInfo());
    vi.mocked(cancelDocsConnectPlan).mockRejectedValueOnce(
      new Error("Tariff is not paid"),
    );

    await expect(store.cancelPlan()).rejects.toThrow("Tariff is not paid");
  });
});

