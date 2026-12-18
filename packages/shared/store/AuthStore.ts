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

import isNil from "lodash/isNil";
import { makeAutoObservable, runInAction } from "mobx";

import SocketHelper, {
  SocketEvents,
  TOptSocket,
} from "@onlyoffice/apps-ui-kit/utils/socket";

import api from "../api";
import {
  getAuthToken,
  signOutOAuth,
  setWithCredentialsStatus,
} from "../api/client";
import { loginWithTfaCode } from "../api/user";
import { TUser } from "../api/people/types";
import { TCapabilities, TThirdPartyProvider } from "../api/settings/types";
import { logout as logoutDesktop } from "../utils/desktop";
import {
  frameCallEvent,
  isAdmin,
  isPublicRoom,
  isPublicPreview,
} from "../utils/common";
import { isRequestAborted } from "../utils/axios/isRequestAborted";
import { isOAuthFrame } from "../utils/oauthToken";
import { getCookie, setCookie } from "@onlyoffice/apps-ui-kit/utils/cookie";
import {
  AI_SEARCH,
  AI_TOOLS,
  AI_TOOLS_BYOK,
} from "@onlyoffice/apps-ui-kit/billing/constants";
import { TenantStatus } from "../enums";
import {
  COOKIE_EXPIRATION_YEAR,
  LANGUAGE,
  PLUGIN_THEME_STORAGE_KEY,
} from "../constants";
import { Nullable, TI18n } from "../types";
import { UserStore } from "./UserStore";

import { CurrentTariffStatusStore } from "./CurrentTariffStatusStore";
import { CurrentQuotasStore } from "./CurrentQuotaStore";

import { SettingsStore } from "./SettingsStore";

class AuthStore {
  isLoading = false;

  version: string = "";

  providers: TThirdPartyProvider[] = [];

  capabilities: Nullable<TCapabilities> = null;

  isInit = false;

  isLogout = false;

  isUpdatingTariff = false;

  skipRequest = false;

  skipModules = false;

  clientError = false;

  isPortalInfoLoaded = false;

  constructor(
    /** Public: consumed as `authStore.userStore.user` by client stores
     * (AccessRightsStore); was reached externally even while `private`. */
    public userStore: UserStore,
    private currentTariffStatusStore: CurrentTariffStatusStore,
    /** Public: consumed as `authStore.currentQuotaStore` by client stores
     * (FilesStore quota getters). Visibility change only — the parameter
     * property assignment is identical at runtime. */
    public currentQuotaStore: CurrentQuotasStore,
    public settingsStore: SettingsStore,
  ) {
    makeAutoObservable(this);

    SocketHelper?.on(
      SocketEvents.ChangedQuotaUsedValue,
      (res: Pick<TOptSocket, "featureId" | "value">) => {
        console.log(
          `[WS] change-quota-used-value ${res?.featureId}:${res?.value}`,
        );

        if (!res || !res?.featureId || isNil(res.value)) return;
        const { featureId, value } = res;

        runInAction(() => {
          this.currentQuotaStore?.updateQuotaUsedValue(featureId, value);
        });
      },
    );

    SocketHelper?.on(
      SocketEvents.ChangedQuotaFeatureValue,
      (res: Pick<TOptSocket, "featureId" | "value">) => {
        console.log(
          `[WS] change-quota-feature-value ${res?.featureId}:${res?.value}`,
        );

        if (!res || !res?.featureId || isNil(res.value)) return;
        const { featureId, value } = res;

        runInAction(() => {
          if (featureId === "free") {
            this.updateTariff();
            return;
          }

          this.currentQuotaStore?.updateQuotaFeatureValue(featureId, value);
        });
      },
    );
    SocketHelper?.on(SocketEvents.ChangeTariff, () => {
      console.log("[WS] change-tariff");

      this.currentTariffStatusStore
        ?.fetchPortalTariff()
        .catch((error: unknown) => console.error(error));
    });

    SocketHelper?.on(
      SocketEvents.ChangedQuotaUserUsedValue,
      (options: TOptSocket) => {
        console.log(`[WS] change-user-quota-used-value`, options);

        runInAction(() => {
          if (options.customQuotaFeature === "user_custom_quota") {
            this.userStore?.updateUserQuota(
              options.usedSpace,
              options.quotaLimit,
            );

            return;
          }

          const { customQuotaFeature: _, ...updatableObject } = options;

          this.currentQuotaStore?.updateTenantCustomQuota(updatableObject);
        });
      },
    );
  }

  setIsUpdatingTariff = (isUpdatingTariff: boolean) => {
    this.isUpdatingTariff = isUpdatingTariff;
  };

  updateTariff = async () => {
    this.setIsUpdatingTariff(true);

    await this.getPaymentInfo();

    const user = this.userStore?.user;

    if (user && isAdmin(user) && !this.settingsStore?.standalone) {
      await this.currentTariffStatusStore?.fetchPayerInfo();
    }

    this.setIsUpdatingTariff(false);
  };

  init = async (skipRequest?: boolean, i18n?: TI18n) => {
    if (this.isInit) return;
    this.isInit = true;

    this.skipRequest = skipRequest ?? false;

    if (window.location.pathname === "/shared/invalid-link") return;

    await this.settingsStore?.init();

    if (
      isOAuthFrame() &&
      getAuthToken() &&
      !this.isAuthenticated &&
      !this.settingsStore?.isPortalDeactivate &&
      !this.settingsStore?.isPortalBlocked
    ) {
      frameCallEvent({
        event: "onAuthError",
        data: { code: "UNAUTHORIZED", message: "unauthorized" },
      });
    }

    const requests = [];

    const isPortalBlocked = this.settingsStore?.isPortalBlocked;

    // Neither a deactivated nor a blocked portal lets anyone in, so the user
    // and everything loaded on their behalf is skipped for both.
    const isPortalDeactivated =
      this.settingsStore?.isPortalDeactivate || isPortalBlocked;

    const isPortalRestore =
      this.settingsStore?.tenantStatus === TenantStatus.PortalRestore;

    const isPortalEncryption =
      this.settingsStore?.tenantStatus === TenantStatus.EncryptionProcess;

    // A blocked portal answers 404 to capabilities like to anything but the
    // settings, the confirm-link check and its own unblocking.
    if (!isPortalRestore && !isPortalEncryption && !isPortalBlocked)
      requests.push(this.getCapabilities());

    if (
      this.settingsStore?.isLoaded &&
      this.settingsStore?.socketUrl &&
      !isPortalDeactivated &&
      !isPortalEncryption &&
      !isPublicRoom() &&
      !isPublicPreview()
    ) {
      requests.push(
        this.userStore
          ?.init(i18n, this.settingsStore.culture)
          .then(async () => {
            if (isOAuthFrame()) {
              runInAction(() => {
                this.isPortalInfoLoaded = true;
              });
            } else if (!isPortalRestore) {
              await this.getPaymentInfo();

              if (
                !this.currentTariffStatusStore?.isNotPaidPeriod &&
                !isPortalDeactivated &&
                this.isAuthenticated &&
                !skipRequest
              ) {
                // /ai/config sits behind `[AiFeature]` like the rest of the AI
                // API and answers 403 while the portal's AI switch is off. The
                // config describes an AI setup such a portal is not running,
                // so skip the probe instead of logging a 403 on every boot;
                // turning the switch back on refetches it (see the AI services
                // setting).
                if (this.settingsStore?.aiServicesEnabled)
                  this.settingsStore?.getAIConfig();
                this.settingsStore?.getAdditionalResources();
              }
            } else {
              this.isPortalInfoLoaded = true;
            }
          }),
      );
    } else {
      this.userStore?.setIsLoaded(true);

      const portalCulture = this.settingsStore?.culture;
      if (i18n && portalCulture && portalCulture !== i18n.language) {
        i18n.changeLanguage(portalCulture);
      }
    }

    return Promise.all(requests)
      .then(() => {
        const user = this.userStore?.user;

        // Load encryption keys for the authenticated user (needed for private rooms)
        if (
          user?.id &&
          this.isAuthenticated &&
          !this.currentTariffStatusStore?.isNotPaidPeriod
        ) {
          requests.push(
            this.userStore?.getEncryptionKeys().catch(() => {
              // Encryption keys not available — not critical for app init
            }),
          );
        }

        if (this.isAuthenticated && !skipRequest) {
          if (!this.settingsStore?.passwordSettings) {
            if (!isPortalRestore && !isPortalDeactivated) {
              requests.push(this.settingsStore?.getCompanyInfoSettings());
            }
          }
        }

        if (
          user &&
          this.settingsStore?.standalone &&
          !this.settingsStore?.wizardToken &&
          this.isAuthenticated &&
          isAdmin(user)
        ) {
          requests.push(this.settingsStore.getPortals());
        }
      })
      .catch((error) => {
        if (isRequestAborted(error)) return;

        return Promise.reject(error);
      });
  };

  getPaymentInfo = async () => {
    let refresh = false;

    if (
      window.location.search === "?complete=true" &&
      !window.location.href.includes("wallet") &&
      !window.location.href.includes("services") &&
      !window.location.href.includes("payment-method")
    ) {
      window.history.replaceState({}, document.title, window.location.pathname);
      refresh = true;
    }
    const user = this.userStore?.user?.isVisitor;
    const isAdmin =
      this.userStore?.user?.isAdmin || this.userStore?.user?.isOwner;

    const isSaasAdmin = isAdmin && !this.settingsStore?.standalone;

    const request = [];

    request.push(this.currentTariffStatusStore?.fetchPortalTariff(refresh));

    if (!user) {
      request.push(this.currentQuotaStore?.fetchPortalQuota(refresh));
    }

    if (isSaasAdmin) {
      request.push(this.currentTariffStatusStore?.fetchPayerInfo(refresh));
    }

    await Promise.all(request);

    // An unpaid portal cannot reach the pages that show the AI fees, and the
    // banner re-renders when the percent arrives, so the boot does not wait for it.
    if (isSaasAdmin && !this.currentTariffStatusStore?.isNotPaidPeriod) {
      this.currentTariffStatusStore?.fetchServiceFeePercent(AI_TOOLS);
      this.currentTariffStatusStore?.fetchServiceFeePercent(AI_SEARCH);
      this.currentTariffStatusStore?.fetchServiceFeePercent(AI_TOOLS_BYOK);
    }

    runInAction(() => {
      this.isPortalInfoLoaded = true;
    });
  };

  setLanguage() {
    if (this.userStore?.user?.cultureName) {
      if (getCookie(LANGUAGE) !== this.userStore.user.cultureName)
        setCookie(LANGUAGE, this.userStore.user.cultureName, {
          "max-age": COOKIE_EXPIRATION_YEAR,
        });
    } else {
      setCookie(LANGUAGE, this.settingsStore?.culture || "en-US", {
        "max-age": COOKIE_EXPIRATION_YEAR,
      });
    }
  }

  get isLoaded() {
    let success = false;
    if (this.isAuthenticated) {
      success =
        (this.userStore?.isLoaded &&
          this.settingsStore?.isLoaded &&
          this.isPortalInfoLoaded) ??
        false;

      if (success) this.setLanguage();
    } else {
      success = this.settingsStore?.isLoaded ?? false;
    }

    return success;
  }

  get language() {
    const lang =
      (this.userStore?.user && this.userStore.user.cultureName) ||
      this.settingsStore?.culture ||
      "en";

    this.currentTariffStatusStore?.setLanguage(lang);

    return lang;
  }

  get languageBaseName() {
    try {
      const intl = new Intl.Locale(this.language);
      return intl.minimize().baseName;
    } catch {
      return "en";
    }
  }

  get isAdmin() {
    const user = this.userStore?.user;

    if (!user || !user.id) return false;

    return isAdmin(user);
  }

  get isRoomAdmin() {
    const user = this.userStore?.user;

    if (!user) return false;

    return (
      !user.isAdmin && !user.isOwner && !user.isVisitor && !user.isCollaborator
    );
  }

  // get isQuotaAvailable() {
  //   const user = this.userStore?.user;

  //   if (!user) return false;

  //   return user.isOwner || user.isAdmin || this.isRoomAdmin;
  // }

  get isPaymentPageAvailable() {
    const user = this.userStore?.user;

    if (!user) return false;

    return user.isOwner || user.isAdmin;
  }

  get isTeamTrainingAlertAvailable() {
    const user = this.userStore?.user;

    if (!user) return false;

    return (
      !!this.settingsStore?.bookTrainingEmail &&
      (user.isOwner || user.isAdmin || this.isRoomAdmin)
    );
  }

  get isLiveChatAvailable() {
    const user = this.userStore?.user;

    if (!user) return false;

    return (
      !!this.settingsStore?.zendeskKey &&
      (user.isOwner || user.isAdmin || this.isRoomAdmin)
    );
  }

  login = async (user: TUser, hash: string, session = true) => {
    try {
      const response = (await api.user.login(user, hash, "", session)) as {
        token: string;
        tfa: string;
        error: { message: unknown };
        confirmUrl: string;
      };

      if (!response || (!response.token && !response.tfa))
        throw response.error.message;

      if (response.tfa && response.confirmUrl) {
        const url = response.confirmUrl.replace(window.location.origin, "");
        return await Promise.resolve({ url, user, hash });
      }

      setWithCredentialsStatus(true);

      this.reset();

      this.init();

      return await Promise.resolve({ url: "/" });
    } catch (e) {
      return Promise.reject(e);
    }
  };

  loginWithCode = async (
    userName: string,
    passwordHash: string,
    code: string,
  ) => {
    await loginWithTfaCode(userName, passwordHash, code);
    setWithCredentialsStatus(true);

    this.reset();

    this.init();

    return Promise.resolve("/");
  };

  thirdPartyLogin = async (SerializedProfile: string) => {
    try {
      const response = (await api.user.thirdPartyLogin(SerializedProfile)) as {
        token: string;
      };

      if (!response || !response.token) throw new Error("Empty API response");

      setWithCredentialsStatus(true);

      this.reset();

      this.init();

      return await Promise.resolve("/");
    } catch (e) {
      return Promise.reject(e);
    }
  };

  reset = (skipUser = false) => {
    this.isInit = false;
    this.skipModules = false;
    if (!skipUser) {
      // this.userStore = new UserStore();
    }

    // this.settingsStore = new SettingsStore();
  };

  logout = async (reset = true) => {
    if (typeof window !== "undefined") {
      const w = window as unknown as { __redirectToLogin?: boolean };
      w.__redirectToLogin = true;
    }
    const isOAuth = isOAuthFrame();

    let ssoLogoutUrl;
    try {
      ssoLogoutUrl = isOAuth ? undefined : await api.user.logout();
    } catch {
      ssoLogoutUrl = undefined;
    }

    this.isLogout = true;

    // The tab shows no user any more. Left in place, the id would name the
    // next page this tab is sent to the login page from after the user
    // who logged out, and keep it from whoever logs in next.
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("sessionUserId");
      localStorage.removeItem(PLUGIN_THEME_STORAGE_KEY);
    }

    // Clear encryption state: MobX store + in-memory unlocked-identity cache
    // + the persisted device unlock for the signed-out user
    this.userStore?.clearEncryptionKeys();
    try {
      const userId = this.userStore?.user?.id
        ? String(this.userStore.user.id)
        : undefined;
      const { SecretStorage } =
        await import("../services/encryption/secret-storage");
      SecretStorage.lock();
      if (userId) {
        // Spec: private-rooms/key-management, "A lock reaches every tab of the user"
        const { broadcastLock } =
          await import("../services/encryption/lock-broadcast");
        broadcastLock(userId);
        const { forgetDeviceUnlock } =
          await import("../services/encryption/device-unlock-store");
        await forgetDeviceUnlock(userId);
      }
    } catch {
      // Encryption module may not be loaded — safe to ignore
    }

    const isDesktop = this.settingsStore?.isDesktopClient;
    const isFrame = this.settingsStore?.isFrame;

    if (isDesktop) logoutDesktop();
    if (isFrame) frameCallEvent({ event: "onSignOut" });

    if (ssoLogoutUrl) return ssoLogoutUrl;

    if (isOAuth) {
      signOutOAuth();
      return;
    }

    if (!reset) return;

    setWithCredentialsStatus(false);
    this.reset(true);
    this.userStore?.setUser({} as TUser);
    this.init();
  };

  get isAuthenticated() {
    return (
      this.settingsStore?.isLoaded &&
      !!this.settingsStore?.socketUrl &&
      !isPublicRoom() &&
      !isPublicPreview()
      //  this.userStore?.isAuthenticated
    );
  }

  setProductVersion = (version: string) => {
    this.version = version;
  };

  setProviders = (providers: TThirdPartyProvider[]) => {
    this.providers = providers;
  };

  setCapabilities = (capabilities: TCapabilities) => {
    this.capabilities = capabilities;
  };

  getAuthProviders = async () => {
    const providers = await api.settings.getAuthProviders();
    if (providers) this.setProviders(providers);
  };

  getCapabilities = async () => {
    const capabilities = await api.settings.getCapabilities();
    if (capabilities) this.setCapabilities(capabilities);
  };

  setClientError = (clientError: boolean) => {
    this.clientError = clientError;
  };
}

export { AuthStore };

