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

import { makeAutoObservable, runInAction } from "mobx";
import axios from "axios";
import copy from "copy-to-clipboard";

import {
  getDocsConnectInfo,
  getDocsConnectStatistics,
  startDocsConnectTrial,
  buyDocsConnectPlan,
  calculateDocsConnectDevPack,
  calculateDocsConnectUpgrade,
  switchDocsConnectToDevPack,
  cancelDocsConnectPlan,
  cancelDocsConnectScheduledChange,
  updateDocsConnectConfig,
  startDocsConnectReport,
  getDocsConnectReportStatus,
  getDocsConnectConnection,
  hasDocsConnectTenant,
  DocsConnectDeclinedError,
} from "@docspace/shared/api/docs-connect";
import type {
  TDocsConnectConnection,
  TDocsConnectDeclinedAction,
} from "@docspace/shared/api/docs-connect";
import { getDocsConnectCurrency } from "@docspace/shared/api/docs-connect/currency";
import {
  changeDocumentServiceLocation,
  getDocumentServiceLocation,
} from "@docspace/shared/api/files";
import type { TDocServiceLocation } from "@docspace/shared/api/files/types";
import type {
  TDocsConnectInfo,
  TDocsConnectConfigUpdate,
} from "@docspace/shared/api/docs-connect/types";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import {
  openStripeCheckout,
  pollUntil,
} from "@onlyoffice/apps-ui-kit/billing/utils/stripe-flow";
import type { TStripeCheckoutDeps } from "@onlyoffice/apps-ui-kit/billing/utils/stripe-flow";
import { DOCS_CONNECT } from "@onlyoffice/apps-ui-kit/billing/constants";
import { SettingsStore } from "@docspace/shared/store/SettingsStore";
import { CurrentTariffStatusStore } from "@docspace/shared/store/CurrentTariffStatusStore";
import { CurrentQuotasStore } from "@docspace/shared/store/CurrentQuotaStore";
import { Nullable, TTranslation } from "@docspace/shared/types";
import {
  isUnconfirmedTopUp,
  localizeTopUpError,
  readWalletCredits,
  TopUpError,
  topUpWallet,
} from "@docspace/shared/utils/topUpWallet";

import { isDocsConnectPaid } from "SRC_DIR/pages/PortalSettings/categories/developer-tools/DocsConnect/utils";

import i18n from "../i18n";

import type DocumentBuilderReportStore from "./DocumentBuilderReportStore";
import { ReportType } from "./DocumentBuilderReportStore";

export type BuyPlanMode = "trial" | "edit";

const getDeclinedMessage = (action: TDocsConnectDeclinedAction) => {
  switch (action) {
    case "cancelPlan":
      return i18n.t("DocsConnect:PlanCancellationFailed");
    case "cancelScheduledChange":
      return i18n.t("DocsConnect:ScheduledChangeCancellationFailed");
    case "buyPlan":
      return i18n.t("DocsConnect:PlanUpdateFailed");
    case "switchToDevPack":
      return i18n.t("DocsConnect:DevPackSwitchFailed");
  }
};

const localizeDeclinedError = (error: unknown) =>
  error instanceof DocsConnectDeclinedError
    ? new Error(getDeclinedMessage(error.action))
    : localizeTopUpError(error, i18n.t);

class DocsConnectStore {
  settingsStore: Nullable<SettingsStore> = null;

  currentTariffStatusStore: Nullable<CurrentTariffStatusStore> = null;

  currentQuotaStore: Nullable<CurrentQuotasStore> = null;

  info: Nullable<TDocsConnectInfo> = null;

  /**
   * Whether this portal has an instance, for callers outside this page (the
   * integrations card on the Overview) that must not pay for the full `info`
   * request. `null` until asked — see {@link checkInstance}.
   */
  hasInstance: Nullable<boolean> = null;

  /** In-flight {@link checkInstance} request, shared by concurrent callers. */
  instanceCheck: Nullable<Promise<boolean>> = null;

  isLoading: boolean = true;

  error: Nullable<Error> = null;

  buyPlanPanelVisible: boolean = false;

  getStartedVisible: boolean = false;

  buyPlanMode: BuyPlanMode = "trial";

  cancelPlanDialogVisible: boolean = false;

  removeSubscriptionDialogVisible: boolean = false;

  documentService: Nullable<TDocServiceLocation> = null;

  connection: Nullable<TDocsConnectConnection> = null;

  depositedTopUp: number = 0;

  depositBaseCredits: number = 0;

  /**
   * The balance that shows a top-up nobody confirmed has arrived; null when
   * there is no such top-up. A balance below it does not prove that the payment
   * failed: it can still arrive.
   */
  unconfirmedTopUpCredits: Nullable<number> = null;

  isPortalConnectionAvailable: boolean = false;

  isStatisticsRefreshing: boolean = false;

  statisticsRefreshController: Nullable<AbortController> = null;

  private documentBuilderReportStore: DocumentBuilderReportStore;

  constructor(
    settingsStore: SettingsStore,
    currentTariffStatusStore: CurrentTariffStatusStore,
    currentQuotaStore: CurrentQuotasStore,
    documentBuilderReportStore: DocumentBuilderReportStore,
  ) {
    this.settingsStore = settingsStore;
    this.currentTariffStatusStore = currentTariffStatusStore;
    this.currentQuotaStore = currentQuotaStore;
    this.documentBuilderReportStore = documentBuilderReportStore;
    makeAutoObservable(this, {
      statisticsRefreshController: false,
      instanceCheck: false,
      unconfirmedTopUpCredits: false,
    });
  }

  refreshPortalState = () => {
    this.currentTariffStatusStore?.fetchPortalTariff(true)?.catch(() => {});
    this.currentQuotaStore?.fetchPortalQuota(true)?.catch(() => {});
  };

  setIsLoading = (value: boolean) => {
    this.isLoading = value;
  };

  setError = (error: Nullable<Error>) => {
    this.error = error;
  };

  fetchInfo = async () => {
    const initialLoad = this.info == null;
    try {
      if (initialLoad) this.setIsLoading(true);
      this.setError(null);
      const info = await getDocsConnectInfo();
      runInAction(() => {
        this.info = info;
        if (info) this.settleTopUps(info.wallet?.availableCredits);
        // The page's own request answers the question too, so a card rendered
        // next to it never has to ask again.
        this.hasInstance = info != null;
      });
    } catch (error) {
      toastr.error(error as Error);
      runInAction(() => {
        this.error = error as Error;
      });
    } finally {
      if (initialLoad) this.setIsLoading(false);
    }
  };

  /**
   * Resolves `hasInstance` once per session. Concurrent callers share the same
   * request, and a resolved answer is reused — the set of portals that gain an
   * instance while the Overview is open is served by `fetchInfo` on the Docs
   * Connect page itself.
   */
  checkInstance = async () => {
    if (this.hasInstance != null) return this.hasInstance;
    if (!this.instanceCheck) {
      this.instanceCheck = hasDocsConnectTenant().finally(() => {
        this.instanceCheck = null;
      });
    }
    const hasInstance = await this.instanceCheck;
    runInAction(() => {
      this.hasInstance = hasInstance;
    });
    return hasInstance;
  };

  refreshStatistics = async () => {
    if (!this.info) return;

    this.abortStatisticsRefresh();

    const controller = new AbortController();
    this.statisticsRefreshController = controller;
    this.isStatisticsRefreshing = true;

    try {
      const patch = await getDocsConnectStatistics(this.info.serviceIds, {
        signal: controller.signal,
      });

      runInAction(() => {
        const { info } = this;

        if (this.statisticsRefreshController !== controller || !info) return;

        this.info = {
          ...info,
          ...patch,
          tenant: patch.tenant ?? info.tenant,
          tenantInfo: patch.tenantInfo ?? info.tenantInfo,
        };
      });
    } catch (error) {
      if (!axios.isCancel(error)) toastr.error(error as Error);
    } finally {
      if (this.statisticsRefreshController === controller) {
        this.statisticsRefreshController = null;
        runInAction(() => {
          this.isStatisticsRefreshing = false;
        });
      }
    }
  };

  abortStatisticsRefresh = () => {
    if (!this.statisticsRefreshController) return;

    this.statisticsRefreshController.abort();
    this.statisticsRefreshController = null;
    this.isStatisticsRefreshing = false;
  };

  openBuyPlan = (mode: BuyPlanMode) => {
    this.buyPlanMode = mode;
    this.buyPlanPanelVisible = true;
  };

  closeBuyPlan = () => {
    this.buyPlanPanelVisible = false;
  };

  openCancelPlanDialog = () => {
    this.cancelPlanDialogVisible = true;
  };

  closeCancelPlanDialog = () => {
    this.cancelPlanDialogVisible = false;
  };

  openRemoveSubscriptionDialog = () => {
    this.removeSubscriptionDialogVisible = true;
  };

  closeRemoveSubscriptionDialog = () => {
    this.removeSubscriptionDialogVisible = false;
  };

  openGetStarted = () => {
    this.getStartedVisible = true;
  };

  closeGetStarted = () => {
    this.getStartedVisible = false;
  };

  startTrial = async () => {
    await startDocsConnectTrial();
    runInAction(() => {
      this.hasInstance = true;
    });
    this.refreshPortalState();
  };

  private setInfo = (info: Nullable<TDocsConnectInfo>) => {
    if (!info) return;

    runInAction(() => {
      // A failed read of the balance comes back empty: the last known one stays,
      // or the panel would offer to top up the whole price, in USD.
      const wallet = info.wallet ?? this.info?.wallet ?? null;

      this.info = { ...info, wallet };
      this.settleTopUps(wallet?.availableCredits);
    });
  };

  private settleTopUps = (credits?: number) => {
    if (credits == null) return;

    if (
      this.depositedTopUp > 0 &&
      credits + 0.005 >= this.depositBaseCredits + this.depositedTopUp
    ) {
      this.depositedTopUp = 0;
    }

    if (
      this.unconfirmedTopUpCredits !== null &&
      credits + 0.005 >= this.unconfirmedTopUpCredits
    ) {
      this.unconfirmedTopUpCredits = null;
    }
  };

  private showCredits = (availableCredits: number) => {
    if (!this.info?.wallet) return;

    this.setInfo({
      ...this.info,
      wallet: { ...this.info.wallet, availableCredits },
    });
  };

  private refreshInfo = () =>
    getDocsConnectInfo(true)
      .then(this.setInfo)
      .catch(() => {});

  private topUpWallet = async (topUp?: number) => {
    const shownCredits = this.info?.wallet?.availableCredits ?? 0;
    let baseCredits = shownCredits;

    // After a payment nobody confirmed the wallet is read again before the next
    // charge, and nothing is charged until that read succeeds.
    if ((topUp ?? 0) > 0 && this.unconfirmedTopUpCredits !== null) {
      const credits = await readWalletCredits();
      if (credits === null) throw new TopUpError("unconfirmed");

      baseCredits = credits;
      this.showCredits(credits);
    }

    const arrived = baseCredits - shownCredits;
    const amount =
      Math.round(((topUp ?? 0) - this.depositedTopUp - arrived) * 100) / 100;
    if (amount <= 0) return;

    try {
      await topUpWallet(amount, getDocsConnectCurrency(this.info));
    } catch (error) {
      if (isUnconfirmedTopUp(error))
        this.unconfirmedTopUpCredits =
          baseCredits + this.depositedTopUp + amount;

      throw error;
    }

    this.unconfirmedTopUpCredits = null;
    runInAction(() => {
      if (this.depositedTopUp === 0) this.depositBaseCredits = baseCredits;
      this.depositedTopUp += amount;
    });
  };

  private applyPurchase = (info: Nullable<TDocsConnectInfo>) => {
    runInAction(() => {
      this.info = info;
      this.depositedTopUp = 0;
    });
    this.closeBuyPlan();
    this.refreshPortalState();
  };

  buyPlan = async ({
    users,
    devPack,
    topUp,
  }: {
    users: number;
    devPack: boolean;
    topUp?: number;
  }) => {
    const isPaid = this.info ? isDocsConnectPaid(this.info) : false;
    const currentUsers =
      !isPaid || this.info?.deactivated
        ? 0
        : (this.info?.tenant.payment?.quantity ?? 0);
    const currentDevPackEnabled = isPaid
      ? (this.info?.devPackEnabled ?? false)
      : false;

    try {
      await this.topUpWallet(topUp);

      const info = await buyDocsConnectPlan({
        users,
        devPackEnabled: devPack,
        currentUsers,
        currentDevPackEnabled,
      });
      this.applyPurchase(info);
    } catch (error) {
      await this.refreshInfo();
      throw localizeDeclinedError(error);
    }
  };

  buyPlanViaStripe = async ({
    users,
    devPack,
    topUp,
    totalMonthly,
    language,
    fetchCardLinked,
    signal,
  }: {
    users: number;
    devPack: boolean;
    topUp: number;
    totalMonthly: number;
    language: string;
    fetchCardLinked: TStripeCheckoutDeps["fetchCardLinked"];
    signal: AbortSignal;
  }) => {
    const isPaid = this.info ? isDocsConnectPaid(this.info) : false;
    const currentUsers =
      !isPaid || this.info?.deactivated
        ? 0
        : (this.info?.tenant.payment?.quantity ?? 0);
    const addUsers = Math.max(0, users - currentUsers);

    await openStripeCheckout(
      {
        walletCodeCurrency: getDocsConnectCurrency(this.info),
        language,
        fetchCardLinked,
      },
      String(topUp),
      DOCS_CONNECT,
      {
        users: String(users),
        add: String(addUsers),
        price: String(totalMonthly),
        ...(devPack ? { devpack: "1" } : {}),
      },
    );

    let isDelayedPaymentMethod = false;

    try {
      await pollUntil(async () => {
        const payer =
          await this.currentTariffStatusStore?.fetchPayerInfo(true);
        isDelayedPaymentMethod = payer?.isDelayedPaymentMethod === true;
        return !!payer?.email;
      }, signal);

      if (signal.aborted) return null;

      if (isDelayedPaymentMethod) {
        this.closeBuyPlan();
        this.refreshPortalState();
        return { isDelayedPaymentMethod };
      }

      await pollUntil(async () => {
        let info: Nullable<TDocsConnectInfo> = null;
        try {
          info = await getDocsConnectInfo(true);
        } catch {
          return false;
        }
        const activated =
          !!info &&
          isDocsConnectPaid(info) &&
          !info.deactivated &&
          (info.tenant.payment?.quantity ?? 0) >= users &&
          (!devPack || info.devPackEnabled === true);
        if (activated) {
          runInAction(() => {
            this.info = info;
          });
        }
        return activated;
      }, signal);
    } catch (error) {
      if (!signal.aborted) {
        await this.refreshInfo();
        this.refreshPortalState();
      }
      throw error;
    }

    if (signal.aborted) return null;

    this.closeBuyPlan();
    this.refreshPortalState();
    return { isDelayedPaymentMethod };
  };

  calculateDevPack = async (quantity: number) =>
    calculateDocsConnectDevPack(quantity);

  calculateUpgrade = async (opts: {
    addedUsers: number;
    devPackEnabled: boolean;
    signal?: AbortSignal;
  }) => calculateDocsConnectUpgrade(opts);

  switchToDevPack = async ({
    quantity,
    topUp,
  }: {
    quantity: number;
    topUp?: number;
  }) => {
    try {
      await this.topUpWallet(topUp);

      const info = await switchDocsConnectToDevPack({ quantity });
      this.applyPurchase(info);
    } catch (error) {
      await this.refreshInfo();
      throw localizeDeclinedError(error);
    }
  };

  cancelPlan = async () => {
    const info = await cancelDocsConnectPlan(
      this.info?.devPackEnabled ?? false,
    ).catch((error) => {
      throw localizeDeclinedError(error);
    });
    runInAction(() => {
      this.info = info;
    });
    this.refreshPortalState();
  };

  cancelScheduledChange = async () => {
    const info = await cancelDocsConnectScheduledChange(
      this.info?.scheduledChange?.scheduledOnDevPack ??
        this.info?.devPackEnabled ??
        false,
    ).catch((error) => {
      throw localizeDeclinedError(error);
    });
    runInAction(() => {
      this.info = info;
    });
    this.refreshPortalState();
  };

  updateConfig = async (data: TDocsConnectConfigUpdate) => {
    const config = await updateDocsConnectConfig(data);
    runInAction(() => {
      if (config && this.info) {
        this.info = { ...this.info, config };
      }
    });
  };

  get isReportGenerating() {
    return this.documentBuilderReportStore.isReportBuilding(
      ReportType.DocsConnect,
    );
  }

  downloadReport = () =>
    this.documentBuilderReportStore.buildReport(ReportType.DocsConnect, {
      start: startDocsConnectReport,
      getStatus: getDocsConnectReportStatus,
    });

  copyToClipboard = (value: string, t: TTranslation) => {
    if (!value) return;

    copy(value);
    toastr.success(t("Common:Copied"));
  };

  fetchDocumentService = async () => {
    try {
      const result = await getDocumentServiceLocation();
      runInAction(() => {
        this.documentService = result;
      });
    } catch {
      // ignore: absence of doc service info only affects the Reset button state
    }
  };

  fetchConnection = async () => {
    try {
      const result = await getDocsConnectConnection();
      runInAction(() => {
        this.connection = result;
      });
    } catch {
      // ignore: absence of connection data only hides the "connect editors" banner
    }
  };

  get connectionData(): Nullable<TDocsConnectConnection> {
    const address = this.info?.tenant.address ?? this.connection?.address;
    const secret = this.info?.config.security.secret ?? this.connection?.secret;
    const header = this.info?.config.security.header ?? this.connection?.header;
    if (!address || !secret || !header) return null;

    return { address, secret, header };
  }

  get isConnectedToPortal() {
    const address = this.connectionData?.address;
    const current = this.documentService?.docServiceUrl;
    if (!address || !current) return false;

    const normalize = (value: string) =>
      value
        .replace(/^https?:\/\//i, "")
        .replace(/\/+$/, "")
        .toLowerCase();

    return normalize(current) === normalize(address);
  }

  applyToDocumentService = async () => {
    const data = this.connectionData;
    if (!data) throw new Error("DocsConnect connection data is incomplete");

    const url = /^https?:\/\//i.test(data.address)
      ? data.address
      : `https://${data.address}`;
    const portalUrl = window.location.origin;

    const result = await changeDocumentServiceLocation(
      url,
      data.secret,
      data.header,
      url,
      portalUrl,
      true,
    );
    runInAction(() => {
      this.documentService = result;
    });
    return result;
  };

  resetDocumentService = async () => {
    const result = await changeDocumentServiceLocation(
      null,
      null,
      null,
      null,
      null,
      true,
    );
    runInAction(() => {
      this.documentService = result;
    });
  };

  copySecretKey = (t: TTranslation) => {
    const secret = this.info?.config.security.secret;
    if (!secret) return;

    this.copyToClipboard(secret, t);
  };
}

export default DocsConnectStore;
