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

import { makeAutoObservable } from "mobx";
import axios from "axios";

import {
  setDefaultUserQuota,
  setDefaultRoomQuota,
  setDefaultAIAgentQuota,
} from "../api/settings";

import { toastr, type TData } from "@onlyoffice/apps-ui-kit/components/toast";
import { EmployeeType } from "../enums";
import { PortalFeaturesLimitations } from "@onlyoffice/apps-ui-kit/enums";
import api from "../api";
import {
  TPaymentFeature,
  TPaymentQuota,
  TNumericPaymentFeature,
  TBooleanPaymentFeature,
} from "../api/portal/types";
import {
  MANAGER,
  TOTAL_SIZE,
  ROOM,
  YEAR_KEY,
  FREE_BACKUP,
} from "@onlyoffice/apps-ui-kit/billing/constants";
import {
  FILE_SIZE,
  USERS,
  USERS_IN_ROOM,
  COUNT_FOR_SHOWING_BAR,
  PERCENTAGE_FOR_SHOWING_BAR,
  NO_QUOTA,
  AI_AGENT,
} from "../constants";
import { isAiHubRoomType } from "../utils/aiHubRoomType";
import { Nullable, TTranslation } from "../types";
import { UserStore } from "./UserStore";
import { CurrentTariffStatusStore } from "./CurrentTariffStatusStore";
import { SettingsStore } from "./SettingsStore";
class CurrentQuotasStore {
  currentPortalQuota: Nullable<TPaymentQuota> = null;

  userStore: UserStore | null = null;

  settingsStore: SettingsStore | null = null;

  currentTariffStatusStore: CurrentTariffStatusStore | null = null;

  currentPortalQuotaFeatures: Map<string, TPaymentFeature> = new Map();

  isLoaded = false;

  constructor(
    userStoreConst: UserStore,
    currentTariffStatusStore: CurrentTariffStatusStore,
    settingsStore: SettingsStore,
  ) {
    makeAutoObservable(this);
    this.userStore = userStoreConst;
    this.currentTariffStatusStore = currentTariffStatusStore;
    this.settingsStore = settingsStore;
  }

  setIsLoaded = (isLoaded: boolean) => {
    this.isLoaded = isLoaded;
  };

  get currentQuotaId() {
    return this.currentPortalQuota?.id;
  }

  get isFreeTariff() {
    return this.currentPortalQuota?.free;
  }

  get isTrial() {
    return this.currentPortalQuota?.trial;
  }

  get currentPlanCost() {
    if (this.currentPortalQuota?.price) return this.currentPortalQuota.price;

    return { value: 0, currencySymbol: "" };
  }

  get maxCountManagersByQuota() {
    const result = this.currentPortalQuotaFeatures.get(
      MANAGER,
    ) as TNumericPaymentFeature;
    return result?.value || 0;
  }

  get addedManagersCount() {
    const result = this.currentPortalQuotaFeatures.get(
      MANAGER,
    ) as TNumericPaymentFeature;
    return result?.used?.value || 0;
  }

  get maxTotalSizeByQuota() {
    const result = this.currentPortalQuotaFeatures.get(
      TOTAL_SIZE,
    ) as TNumericPaymentFeature;
    if (!result?.value) return PortalFeaturesLimitations.Limitless;
    return result.value;
  }

  get usedTotalStorageSizeCount() {
    const result = this.currentPortalQuotaFeatures.get(
      TOTAL_SIZE,
    ) as TNumericPaymentFeature;
    return result?.used?.value || 0;
  }

  get usedTotalStorageSizeTitle() {
    const result = this.currentPortalQuotaFeatures.get(
      TOTAL_SIZE,
    ) as TPaymentFeature;

    return result?.used?.title;
  }

  get maxFileSizeByQuota() {
    const result = this.currentPortalQuotaFeatures.get(
      FILE_SIZE,
    ) as TNumericPaymentFeature;
    return result?.value;
  }

  get maxCountUsersByQuota() {
    const result = this.currentPortalQuotaFeatures.get(
      USERS,
    ) as TNumericPaymentFeature;
    if (!result || !result?.value) return PortalFeaturesLimitations.Limitless;
    return result?.value;
  }

  get maxCountRoomsByQuota() {
    const result = this.currentPortalQuotaFeatures.get(
      ROOM,
    ) as TNumericPaymentFeature;
    if (!result || !result?.value) return PortalFeaturesLimitations.Limitless;
    return result?.value;
  }

  get usedRoomsCount() {
    const result = this.currentPortalQuotaFeatures.get(
      ROOM,
    ) as TNumericPaymentFeature;
    return result?.used?.value || 0;
  }

  /**
   * How many rooms of the AI section (AI projects, knowledge bases, skill
   * sets) the plan allows. The server counts them apart from the rooms.
   */
  get maxCountAIAgentsByQuota() {
    const result = this.currentPortalQuotaFeatures.get(
      AI_AGENT,
    ) as TNumericPaymentFeature;
    if (!result || !result?.value) return PortalFeaturesLimitations.Limitless;
    return result?.value;
  }

  get usedAIAgentsCount() {
    const result = this.currentPortalQuotaFeatures.get(
      AI_AGENT,
    ) as TNumericPaymentFeature;
    return result?.used?.value || 0;
  }

  get isYearTariff() {
    const result = this.currentPortalQuotaFeatures.get(
      YEAR_KEY,
    ) as TBooleanPaymentFeature;
    return result?.value;
  }

  get isCustomizationAvailable() {
    const result = this.currentPortalQuotaFeatures.get(
      "customization",
    ) as TBooleanPaymentFeature;
    return result?.value;
  }

  get isOAuthAvailable() {
    const result = this.currentPortalQuotaFeatures.get(
      "oauth",
    ) as TBooleanPaymentFeature;
    return result?.value;
  }

  get isThirdPartyAvailable() {
    const result = this.currentPortalQuotaFeatures.get(
      "thirdparty",
    ) as TBooleanPaymentFeature;
    return result?.value;
  }

  get isSSOAvailable() {
    const result = this.currentPortalQuotaFeatures.get(
      "sso",
    ) as TBooleanPaymentFeature;
    return result?.value;
  }

  get isLdapAvailable() {
    const result = this.currentPortalQuotaFeatures.get(
      "ldap",
    ) as TBooleanPaymentFeature;
    return result?.value;
  }

  get isStatisticsAvailable() {
    const result = this.currentPortalQuotaFeatures.get(
      "statistic",
    ) as TBooleanPaymentFeature;
    return result?.value;
  }

  get isBackupPaid() {
    const result = this.currentPortalQuotaFeatures.get(
      FREE_BACKUP,
    ) as TNumericPaymentFeature;
    return result?.value !== -1;
  }

  get maxFreeBackups(): number {
    const result = this.currentPortalQuotaFeatures.get(
      FREE_BACKUP,
    ) as TNumericPaymentFeature;

    return result?.value ?? 0;
  }

  get isLifetimeLicense() {
    const result = this.currentPortalQuotaFeatures.get(
      "lifetime",
    ) as TBooleanPaymentFeature;
    return result?.value;
  }

  get isRestoreAndAutoBackupAvailable() {
    const result = this.currentPortalQuotaFeatures.get(
      "restore",
    ) as TBooleanPaymentFeature;
    return result?.value;
  }

  get isAuditAvailable() {
    const result = this.currentPortalQuotaFeatures.get(
      "audit",
    ) as TBooleanPaymentFeature;
    return result?.value;
  }

  get isBrandingAvailable() {
    const result = this.currentPortalQuotaFeatures.get(
      "branding",
    ) as TBooleanPaymentFeature;
    return result?.value;
  }

  get currentTariffPlanTitle() {
    return this.currentPortalQuota?.title ?? "";
  }

  get quotaCharacteristics() {
    const result: TPaymentFeature[] = [];
    const roomFeature = this.currentPortalQuotaFeatures.get(ROOM);
    const managerFeature = this.currentPortalQuotaFeatures.get(MANAGER);
    const totalSizeFeature = this.currentPortalQuotaFeatures.get(TOTAL_SIZE);

    if (roomFeature) result.push(roomFeature);
    if (managerFeature) result.push(managerFeature);
    if (totalSizeFeature) result.push(totalSizeFeature);

    return result;
  }

  get maxUsersCountInRoom() {
    const result = this.currentPortalQuotaFeatures.get(USERS_IN_ROOM);

    if (!result) return PortalFeaturesLimitations.Limitless;

    if ("value" in result && result?.value) return result.value;

    return PortalFeaturesLimitations.Limitless;
  }

  get isRoomsTariffAlmostLimit() {
    if (this.maxCountRoomsByQuota === PortalFeaturesLimitations.Limitless)
      return false;

    return (
      this.maxCountRoomsByQuota - this.usedRoomsCount <=
        COUNT_FOR_SHOWING_BAR && this.usedRoomsCount < this.maxCountRoomsByQuota
    );
  }

  get isRoomsTariffLimit() {
    if (this.maxCountRoomsByQuota === PortalFeaturesLimitations.Limitless)
      return false;

    return (
      this.maxCountRoomsByQuota - this.usedRoomsCount <=
        COUNT_FOR_SHOWING_BAR &&
      this.usedRoomsCount >= this.maxCountRoomsByQuota
    );
  }

  get isStorageTariffAlmostLimit() {
    if (this.maxTotalSizeByQuota === PortalFeaturesLimitations.Limitless)
      return false;

    return (
      (this.usedTotalStorageSizeCount / this.maxTotalSizeByQuota) * 100 >=
        PERCENTAGE_FOR_SHOWING_BAR &&
      this.usedTotalStorageSizeCount < this.maxTotalSizeByQuota
    );
  }

  get isStorageTariffLimit() {
    if (this.maxTotalSizeByQuota === PortalFeaturesLimitations.Limitless)
      return false;

    return (
      (this.usedTotalStorageSizeCount / this.maxTotalSizeByQuota) * 100 >=
        PERCENTAGE_FOR_SHOWING_BAR &&
      this.usedTotalStorageSizeCount >= this.maxTotalSizeByQuota
    );
  }

  // For standalone mode
  get isStorageQuotaAlmostLimit() {
    if (!this.isTenantCustomQuotaSet || this.tenantCustomQuota === undefined)
      return false;

    if (+this.tenantCustomQuota === -1) return false;

    return (
      (this.usedTotalStorageSizeCount / this.tenantCustomQuota) * 100 >=
        PERCENTAGE_FOR_SHOWING_BAR &&
      this.tenantCustomQuota > this.usedTotalStorageSizeCount
    );
  }

  get isStorageQuotaLimit() {
    if (!this.isTenantCustomQuotaSet || this.tenantCustomQuota === undefined)
      return false;

    if (+this.tenantCustomQuota === -1) return false;

    return (
      (this.usedTotalStorageSizeCount / this.tenantCustomQuota) * 100 >=
        PERCENTAGE_FOR_SHOWING_BAR &&
      this.tenantCustomQuota <= this.usedTotalStorageSizeCount
    );
  }

  get isUserTariffAlmostLimit() {
    if (this.maxCountManagersByQuota === PortalFeaturesLimitations.Limitless)
      return false;

    return (
      this.addedManagersCount > 1 &&
      this.maxCountManagersByQuota - this.addedManagersCount <=
        COUNT_FOR_SHOWING_BAR &&
      this.maxCountManagersByQuota > this.addedManagersCount
    );
  }

  get isUserTariffLimit() {
    if (this.maxCountManagersByQuota === PortalFeaturesLimitations.Limitless)
      return false;

    return this.addedManagersCount >= this.maxCountManagersByQuota;
  }

  /** With AI turned off no AI section room can be created, so no limit is near. */
  get isAIAgentsTariffAlmostLimit() {
    if (this.settingsStore?.aiServicesEnabled === false) return false;
    if (this.maxCountAIAgentsByQuota === PortalFeaturesLimitations.Limitless)
      return false;

    return (
      this.maxCountAIAgentsByQuota - this.usedAIAgentsCount <=
        COUNT_FOR_SHOWING_BAR &&
      this.usedAIAgentsCount < this.maxCountAIAgentsByQuota
    );
  }

  get isAIAgentsTariffLimit() {
    if (this.settingsStore?.aiServicesEnabled === false) return false;
    if (this.maxCountAIAgentsByQuota === PortalFeaturesLimitations.Limitless)
      return false;

    return this.usedAIAgentsCount >= this.maxCountAIAgentsByQuota;
  }

  showWarningDialog = (type: number) => {
    if (
      type &&
      this.isUserTariffLimit &&
      type !== EmployeeType.Guest &&
      type !== EmployeeType.User
    )
      return true;

    return this.currentTariffStatusStore?.isGracePeriodRestricted;
  };

  get isWarningRoomsDialog() {
    return (
      this.currentTariffStatusStore?.isGracePeriodRestricted ||
      this.isRoomsTariffLimit
    );
  }

  /**
   * The warning that stands in for the create dialog of an AI section room:
   * an unpaid portal, or the plan's count of them used up.
   */
  get isWarningAIAgentsDialog() {
    return (
      this.currentTariffStatusStore?.isGracePeriodRestricted ||
      this.isAIAgentsTariffLimit
    );
  }

  get isPersonalQuotaLimit() {
    const personalQuotaLimitReached = this.userStore?.personalQuotaLimitReached;

    if (!this.isDefaultUsersQuotaSet) return false;

    return personalQuotaLimitReached;
  }

  get isNonProfit() {
    return this.currentPortalQuota?.nonProfit;
  }

  get isDefaultRoomsQuotaSet() {
    return this.currentPortalQuota?.roomsQuota?.enableQuota;
  }

  get isDefaultAIAgentsQuotaSet() {
    return this.currentPortalQuota?.aiAgentsQuota?.enableQuota;
  }

  /**
   * Whether the default quota applies to a room of this type: the rooms of
   * the AI section follow the AI agents setting, every other room the rooms
   * one.
   */
  isDefaultQuotaSetForRoomType = (roomType?: number | null) =>
    isAiHubRoomType(roomType)
      ? this.isDefaultAIAgentsQuotaSet
      : this.isDefaultRoomsQuotaSet;

  get isDefaultUsersQuotaSet() {
    return this.currentPortalQuota?.usersQuota?.enableQuota;
  }

  get isTenantCustomQuotaSet() {
    return this.currentPortalQuota?.tenantCustomQuota?.enableQuota;
  }

  get defaultRoomsQuota() {
    return this.currentPortalQuota?.roomsQuota?.defaultQuota;
  }

  get defaultAIAgentsQuota() {
    return this.currentPortalQuota?.aiAgentsQuota?.defaultQuota;
  }

  /** The default quota of a room of this type (see `isDefaultQuotaSetForRoomType`). */
  defaultQuotaForRoomType = (roomType?: number | null) =>
    isAiHubRoomType(roomType)
      ? this.defaultAIAgentsQuota
      : this.defaultRoomsQuota;

  get defaultUsersQuota() {
    return this.currentPortalQuota?.usersQuota?.defaultQuota;
  }

  get tenantCustomQuota() {
    return this.currentPortalQuota?.tenantCustomQuota?.quota;
  }

  get showStorageInfo() {
    const user = this.userStore?.user;

    if (!user) return false;

    return this.isStatisticsAvailable && (user.isOwner || user.isAdmin);
  }

  updateTenantCustomQuota = (obj: {
    [key: string]: string | number | boolean | undefined;
  }) => {
    Object.keys(obj).forEach((key) => {
      // @ts-expect-error is always writable property
      this.currentPortalQuota.tenantCustomQuota[key] = obj[key];
    });
  };

  setPortalQuotaValue = (res: TPaymentQuota) => {
    this.currentPortalQuota = res;
    res.features.forEach((feature) => {
      this.currentPortalQuotaFeatures.set(feature.id, feature);
    });

    this.setIsLoaded(true);
  };

  updateQuotaUsedValue = (featureId: string, value: number) => {
    const feature = this.currentPortalQuotaFeatures.get(featureId);
    if (feature && feature.used) feature.used.value = value;
  };

  updateQuotaFeatureValue = (featureId: string, value: number) => {
    const feature = this.currentPortalQuotaFeatures.get(featureId);
    if (feature) feature.value = value;
  };

  /**
   * The server does not push the `aiagent` count over the socket: once an AI
   * section room (agent, skill set, knowledge base) is removed, the portal
   * quota is read again, so the limit bars and the create block let go. Only
   * while the plan limits that count; a failed read keeps the old one.
   */
  refreshAIAgentsCount = () => {
    if (this.maxCountAIAgentsByQuota === PortalFeaturesLimitations.Limitless)
      return;
    void this.fetchPortalQuota(true).catch(() => {});
  };

  fetchPortalQuota = async (refresh?: boolean) => {
    const abortController = new AbortController();
    this.settingsStore?.addAbortControllers(abortController);

    return api.portal
      .getPortalQuota(refresh, abortController.signal)
      .then((res) => {
        this.setPortalQuotaValue(res);

        this.setIsLoaded(true);
      })
      .catch((e) => {
        if (axios.isCancel(e)) return;

        throw e;
      });
  };

  setUserQuota = async (quota: string | number, t: (key: string) => string) => {
    const isEnable = +quota !== NO_QUOTA;

    try {
      await setDefaultUserQuota(isEnable, +quota);
      const toastrText = isEnable
        ? t("UserQuotaEnabled")
        : t("UserQuotaDisabled");

      toastr.success(toastrText);
    } catch (e: unknown) {
      toastr.error(e as TData);
    }
  };

  setRoomQuota = async (quota: string | number, t: (key: string) => string) => {
    const isEnable = +quota !== NO_QUOTA;

    try {
      await setDefaultRoomQuota(isEnable, +quota);
      const toastrText = isEnable
        ? t("RoomQuotaEnabled")
        : t("RoomQuotaDisabled");

      toastr.success(toastrText);
    } catch (e: unknown) {
      toastr.error(e as TData);
    }
  };

  setAIAgentQuota = async (
    quota: string | number,
    t: (key: string) => string,
  ) => {
    const isEnable = +quota !== NO_QUOTA;

    try {
      await setDefaultAIAgentQuota(isEnable, +quota);
      const toastrText = isEnable
        ? t("AIChatQuotaEnabled")
        : t("AIChatQuotaDisabled");

      toastr.success(toastrText);
    } catch (e: unknown) {
      toastr.error(e as TData);
    }
  };
}

export { CurrentQuotasStore };
