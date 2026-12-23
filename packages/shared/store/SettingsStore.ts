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

import axios from "axios";
import { makeAutoObservable, runInAction } from "mobx";

import { connectFrameSocket } from "../utils/oauthFrameSocket";
import SocketHelper, {
  SocketCommands,
  SocketCommandsRoomParts,
  SocketEvents,
} from "@onlyoffice/apps-ui-kit/utils/socket";
import { toastr, type TData } from "@onlyoffice/apps-ui-kit/components/toast";
import {
  Base,
  Dark,
  type TColorScheme,
  type TTheme,
} from "@onlyoffice/apps-ui-kit/providers/theme";
import { ThemeKeys } from "@onlyoffice/apps-ui-kit/enums";
import { getCookie, setCookie } from "@onlyoffice/apps-ui-kit/utils/cookie";
import { getSystemTheme } from "@onlyoffice/apps-ui-kit/utils/get-system-theme";

import api from "../api";
import type { TAIConfig } from "../api/ai/types";
import type { TApiKey } from "../api/api-keys/types";
import type { TFolder } from "../api/files/types";
import type { TPortals } from "../api/management/types";
import Filter from "../api/people/filter";
import type { TUser } from "../api/people/types";
import type {
  TAdditionalResources,
  TCompanyInfo,
  TCustomSchema,
  TDomainValidator,
  TExternalResources,
  TFirebaseSettings,
  TFormGallery,
  TGetColorTheme,
  TLoginSettings,
  TMailDomainSettings,
  TPasswordHash,
  TPasswordSettings,
  TSettings,
  TTimeZone,
  TVersionBuild,
} from "../api/settings/types";

import { COOKIE_EXPIRATION_YEAR, LANGUAGE } from "../constants";
import {
  DeepLinkType,
  type RecaptchaType,
  TenantStatus,
  FolderType,
  UrlActionType,
} from "../enums";
import { version } from "../package.json";
import type { ILogo } from "../pages/Branding/WhiteLabel/WhiteLabel.types";

import type { Nullable } from "../types";
import type { TFrameConfig, TFrameCustomActions } from "../types/Frame";

import { size as deviceSize, getDeviceTypeByWidth, isTablet } from "../utils";
import { isRequestAborted } from "../utils/axios/isRequestAborted";
import {
  frameCallEvent,
  getFrameInitialTheme,
  getShowText,
  insertDataLayer,
  insertTagManager,
  isManagement,
  isPublicRoom,
  openUrl,
} from "../utils/common";
import { applyCustomStyles } from "../utils/customStyles";
import FirebaseHelper from "../utils/firebase";
import { claimPortalNotFoundRedirect } from "../utils/portalNotFound";

const themes = {
  Dark,
  Base,
};

const isDesktopEditors = window.AscDesktopEditor !== undefined;
const systemTheme = getSystemTheme();
const frameInitialTheme = getFrameInitialTheme();
const initialTheme =
  frameInitialTheme && frameInitialTheme !== ThemeKeys.SystemStr
    ? (frameInitialTheme as ThemeKeys.BaseStr | ThemeKeys.DarkStr)
    : systemTheme;

class SettingsStore {
  isFirstLoaded = false;

  isLoading = false;

  interfaceDirection = "";

  isLoaded = false;

  isBurgerLoading = true;

  checkedMaintenance = false;

  maintenanceExist = false;

  snackbarExist = false;

  currentProductId = "";

  culture = "en";

  cultures: string[] = [];

  theme = themes[initialTheme];

  themePaint: ((theme: TTheme) => TTheme) | null = null;

  trustedDomains: string[] = [];

  trustedDomainsType = 0;

  ipRestrictionEnable = false;

  ipRestrictions: string[] = [];

  sessionLifetime = 1440;

  enabledSessionLifetime = false;

  timezone = "UTC";

  timezones: TTimeZone[] = [];

  tenantAlias = "";

  utcOffset = "00:00:00";

  utcHoursOffset = 0;

  defaultFolderType = FolderType.DEFAULT;

  homepage = "";

  datePattern = "M/d/yyyy";

  datePatternJQ = "00/00/0000";

  dateTimePattern = "dddd, MMMM d, yyyy h:mm:ss tt";

  datepicker = {
    datePattern: "mm/dd/yy",
    dateTimePattern: "DD, mm dd, yy h:mm:ss tt",
    timePattern: "h:mm tt",
  };

  greetingSettings = "Web Office Applications";

  enableAdmMess = false;

  enabledJoin = false;

  formGallery: TFormGallery = {
    url: "",
    ext: ".oform",
    uploadUrl: "",
    uploadExt: ".docxf",
    path: "",
    domain: "",
    uploadPath: "",
    uploadDomain: "",
  };

  // The mobile app a document can be handed to; the editor offers it only when
  // all three fields are set.
  deepLink: Nullable<TSettings["deepLink"]> = null;

  logoUrl: Nullable<ILogo> = null;

  isDesktopClient = isDesktopEditors;

  isDesktopClientInit = false;

  legacyEncryptionKeys: { [key: string]: string | boolean } = {};

  roomsMode = false;

  isHeaderVisible = false;

  isTabletView = false;

  showText = getShowText();

  articleOpen = false;

  isMobileArticle = false;

  folderPath: TFolder[] = [];

  hashSettings: Nullable<TPasswordHash> = null;

  title = "";

  ownerId = "";

  nameSchemaId = null;

  owner: Nullable<TUser> = null;

  wizardToken = null;

  limitedAccessSpace = null;

  passwordSettings: TPasswordSettings | null = null;

  hasShortenService = false;

  customSchemaList: TCustomSchema[] = [];

  firebase: TFirebaseSettings = {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: "",
    measurementId: "",
    databaseURL: "",
  };

  version = "";

  buildVersionInfo = {
    docspace: version,
    documentServer: "6.4.1",
    releaseDate: "",
  };

  debugInfo = false;

  debugInfoData = "";

  socketUrl = "";

  folderFormValidation = /[*+:"<>?|\\/]/gim;

  tenantStatus: TenantStatus | null = null;

  externalResources: TExternalResources | null = null;

  hotkeyPanelVisible = false;

  frameConfig: Nullable<TFrameConfig> = null;

  frameCustomActions: Nullable<TFrameCustomActions> = null;

  appearanceTheme: TColorScheme[] = [];

  selectedThemeId: number | null = null;

  currentColorScheme: Nullable<TColorScheme> = null;

  enablePlugins = false;

  pluginOptions = {
    upload: false,
    delete: false,
    personal: false,
  };

  domainValidator: TDomainValidator | null = null;

  additionalResourcesData: Nullable<TAdditionalResources> = null;

  additionalResourcesIsDefault = true;

  companyInfoSettingsData: Nullable<TCompanyInfo> = null;

  companyInfoSettingsIsDefault = true;

  whiteLabelLogoUrls: ILogo[] = [];

  standalone = false;

  mainBarVisible = false;

  zendeskKey = null;

  legalTerms = null;

  baseDomain: string | null = null;

  portals: Nullable<TPortals[]> = null;

  domain = null;

  cspDomains: string[] = [];

  publicRoomKey = "";

  numberAttempt: number | null = null;

  blockingTime: number | null = null;

  checkPeriod: number | null = null;

  userNameRegex = "";

  maxImageUploadSize: number | null = null;

  windowWidth = window.innerWidth;

  windowAngle = window.screen?.orientation?.angle ?? window.orientation ?? 0;

  recaptchaPublicKey: string | null = null;

  recaptchaType: RecaptchaType | null = null;

  displayAbout: boolean = false;

  deepLinkType: DeepLinkType = DeepLinkType.Choice;

  isDefaultPasswordProtection: boolean = false;

  isBannerVisible = false;

  logoText = "";

  limitedAccessDevToolsForUsers = false;

  allowInvitingGuests: boolean | null = null;

  allowInvitingMembers: boolean | null = null;

  hasGuests: boolean | null = null;

  scrollToSettings: boolean = false;

  displayBanners: boolean = false;

  aiServicesEnabled: boolean = true;

  apiKeys: TApiKey[] = [];

  permissions: string[] = [];

  errorKeys: Error | null = null;

  abortControllerArr: Nullable<AbortController>[] = [];

  aiConfig: Nullable<TAIConfig> = null;

  /**
   * Whether AI is set up on the portal, as the AI chat decides it: a chat
   * profile exists (standalone) or the AI service is on (SaaS). `null` while
   * it is not known yet; set by the client from inside the AI providers.
   */
  aiReady: Nullable<boolean> = null;

  /** Comes from the settings response, so a missed socket event is recovered. */
  walletLowBalance = false;

  setWalletLowBalance = (walletLowBalance: boolean) => {
    this.walletLowBalance = walletLowBalance;
  };

  externalDbEnabled: boolean = false;

  constructor() {
    makeAutoObservable(this, { themePaint: false });

    this.wsExternalDbSettings();
  }

  wsExternalDbSettings = () => {
    SocketHelper?.emit(SocketCommands.Subscribe, {
      roomParts: SocketCommandsRoomParts.ExternalDbSettings,
    });

    SocketHelper?.on(SocketEvents.ExternalDbSettings, this.setSettings);
  };

  clearAbortControllerArr = () => {
    this.abortControllerArr.forEach((controller) => {
      controller?.abort();
    });
    this.abortControllerArr = [];
  };

  addAbortControllers = (controllers: AbortController[] | AbortController) => {
    if (Array.isArray(controllers)) {
      this.abortControllerArr.push(...controllers);
    } else {
      this.abortControllerArr.push(controllers);
    }
  };

  setLogoText = (logoText: string) => {
    this.logoText = logoText;
  };

  setTenantStatus = (tenantStatus: TenantStatus) => {
    this.tenantStatus = tenantStatus;
  };

  setApiKeys = (apiKeys: TApiKey[]) => {
    this.apiKeys = apiKeys;
  };

  setPermissions = (permissions: string[]) => {
    this.permissions = permissions;
  };

  setErrorKeys = (error: Error | null) => {
    this.errorKeys = error;
  };

  get wizardCompleted() {
    return this.isLoaded && !this.wizardToken;
  }

  get helpCenterDomain() {
    return this.externalResources?.helpcenter?.domain;
  }

  get helpCenterEntries() {
    return this.externalResources?.helpcenter?.entries;
  }

  get aiServicesManagementUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.aiservicesmanagement
      ? `${this.helpCenterDomain}${this.helpCenterEntries.aiservicesmanagement}`
      : this.helpCenterDomain;
  }

  /**
   * Admin panel of the editors, shown in the profile menu of a server
   * (standalone) installation. Absent on backends that do not publish it yet.
   */
  get docsAdminPanelUrl() {
    return this.externalResources?.adminPanel?.domain;
  }

  get apiDomain() {
    return this.externalResources?.api?.domain;
  }

  get apiEntries() {
    return this.externalResources?.api?.entries;
  }

  get siteDomain() {
    return this.externalResources?.site?.domain;
  }

  get siteEntries() {
    return this.externalResources?.site?.entries;
  }

  get integrationsEntries() {
    return this.externalResources?.integrations?.entries;
  }

  get feedbackAndSupportUrl() {
    return this.externalResources?.support?.domain;
  }

  get suggestFeatureUrl() {
    return this.externalResources?.common?.entries?.feedback;
  }

  get licenseAgreementsUrl() {
    return this.externalResources?.common?.entries.license;
  }

  // The sign-up page links the same two entries: `license` as the terms,
  // `legalterms` as the privacy statement.
  get privacyPolicyUrl() {
    return this.externalResources?.common?.entries.legalterms;
  }

  get ldapSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.ldap
      ? `${this.helpCenterDomain}${this.helpCenterEntries.ldap}`
      : this.helpCenterDomain;
  }

  get portalSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.settings
      ? `${this.helpCenterDomain}${this.helpCenterEntries.settings}`
      : this.helpCenterDomain;
  }

  get integrationSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.integrationsettings
      ? `${this.helpCenterDomain}${this.helpCenterEntries.integrationsettings}`
      : this.helpCenterDomain;
  }

  get documentServiceSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.documentService
      ? `${this.helpCenterDomain}${this.helpCenterEntries.documentService}`
      : this.helpCenterDomain;
  }

  get dropboxUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectdropbox
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectdropbox}`
      : this.helpCenterDomain;
  }

  get boxUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectbox
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectbox}`
      : this.helpCenterDomain;
  }

  get oneDriveUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectonedrive
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectonedrive}`
      : this.helpCenterDomain;
  }

  get microsoftUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectmicrosoft
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectmicrosoft}`
      : this.helpCenterDomain;
  }

  get googleUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectgoogle
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectgoogle}`
      : this.helpCenterDomain;
  }

  get facebookUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectfacebook
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectfacebook}`
      : this.helpCenterDomain;
  }

  get linkedinUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectlinkedin
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectlinkedin}`
      : this.helpCenterDomain;
  }

  get firebaseUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectfirebase
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectfirebase}`
      : this.helpCenterDomain;
  }

  get appleIDUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectapple
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectapple}`
      : this.helpCenterDomain;
  }

  get telegramUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connecttelegram
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connecttelegram}`
      : this.helpCenterDomain;
  }

  get twitterHelpUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connecttwitter
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connecttwitter}`
      : this.helpCenterDomain;
  }

  get wechatHelpUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectwechat
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectwechat}`
      : this.helpCenterDomain;
  }

  get zoomHelpUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectzoom
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectzoom}`
      : this.helpCenterDomain;
  }

  get awsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectamazon
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectamazon}`
      : this.helpCenterDomain;
  }

  get googleCloudUrl() {
    return this.helpCenterDomain &&
      this.helpCenterEntries?.connectgooglecloudstorage
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectgooglecloudstorage}`
      : this.helpCenterDomain;
  }

  get rackspaceUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.connectrackspace
      ? `${this.helpCenterDomain}${this.helpCenterEntries.connectrackspace}`
      : this.helpCenterDomain;
  }

  get languageAndTimeZoneSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.language
      ? `${this.helpCenterDomain}${this.helpCenterEntries.language}`
      : this.helpCenterDomain;
  }

  get welcomePageSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.welcomepage
      ? `${this.helpCenterDomain}${this.helpCenterEntries.welcomepage}`
      : this.helpCenterDomain;
  }

  get dnsSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.alternativeurl
      ? `${this.helpCenterDomain}${this.helpCenterEntries.alternativeurl}`
      : this.helpCenterDomain;
  }

  get aiSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.aisettings
      ? `${this.helpCenterDomain}${this.helpCenterEntries.aisettings}`
      : null;
  }

  get aiProviderSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.aiprovidersettings
      ? `${this.helpCenterDomain}${this.helpCenterEntries.aiprovidersettings}`
      : null;
  }

  get mcpServersSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.mcpserverssettings
      ? `${this.helpCenterDomain}${this.helpCenterEntries.mcpserverssettings}`
      : null;
  }

  get webSearchSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.websearchsettings
      ? `${this.helpCenterDomain}${this.helpCenterEntries.websearchsettings}`
      : null;
  }

  get knowledgeSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.knowledgesettings
      ? `${this.helpCenterDomain}${this.helpCenterEntries.knowledgesettings}`
      : null;
  }

  get configureDeepLinkUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.configureDeepLink
      ? `${this.helpCenterDomain}${this.helpCenterEntries.configureDeepLink}`
      : this.helpCenterDomain;
  }

  get invitationSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.invitationSettings
      ? `${this.helpCenterDomain}${this.helpCenterEntries.invitationSettings}`
      : this.helpCenterDomain;
  }

  get singleSignOnUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.singleSignOn
      ? `${this.helpCenterDomain}${this.helpCenterEntries.singleSignOn}`
      : this.helpCenterDomain;
  }

  get pluginsSdkUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.pluginsSdk
      ? `${this.helpCenterDomain}${this.helpCenterEntries.pluginsSdk}`
      : this.helpCenterDomain;
  }

  get smtpUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.smtp
      ? `${this.helpCenterDomain}${this.helpCenterEntries.smtp}`
      : this.helpCenterDomain;
  }

  get dataImportUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.dataImport
      ? `${this.helpCenterDomain}${this.helpCenterEntries.dataImport}`
      : this.helpCenterDomain;
  }

  get apiKeysUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.apikeys
      ? `${this.helpCenterDomain}${this.helpCenterEntries.apikeys}`
      : this.helpCenterDomain;
  }

  get renamingSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.renaming
      ? `${this.helpCenterDomain}${this.helpCenterEntries.renaming}`
      : this.helpCenterDomain;
  }

  get passwordStrengthSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.passwordstrength
      ? `${this.helpCenterDomain}${this.helpCenterEntries.passwordstrength}`
      : this.helpCenterDomain;
  }

  get tfaSettingsUrl() {
    return this.helpCenterDomain &&
      this.helpCenterEntries?.twofactorauthentication
      ? `${this.helpCenterDomain}${this.helpCenterEntries.twofactorauthentication}`
      : this.helpCenterDomain;
  }

  get trustedMailDomainSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.trusteddomain
      ? `${this.helpCenterDomain}${this.helpCenterEntries.trusteddomain}`
      : this.helpCenterDomain;
  }

  get ipSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.ipsecurity
      ? `${this.helpCenterDomain}${this.helpCenterEntries.ipsecurity}`
      : this.helpCenterDomain;
  }

  get bruteForceProtectionUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.login
      ? `${this.helpCenterDomain}${this.helpCenterEntries.login}`
      : this.helpCenterDomain;
  }

  get administratorMessageSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.administratormessage
      ? `${this.helpCenterDomain}${this.helpCenterEntries.administratormessage}`
      : this.helpCenterDomain;
  }

  get lifetimeSettingsUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.sessionlifetime
      ? `${this.helpCenterDomain}${this.helpCenterEntries.sessionlifetime}`
      : this.helpCenterDomain;
  }

  get dataBackupUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.creatingbackup
      ? `${this.helpCenterDomain}${this.helpCenterEntries.creatingbackup}`
      : this.helpCenterDomain;
  }

  get automaticBackupUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.autobackup
      ? `${this.helpCenterDomain}${this.helpCenterEntries.autobackup}`
      : this.helpCenterDomain;
  }

  get walletHelpUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.configuringsettings
      ? `${this.helpCenterDomain}${this.helpCenterEntries.configuringsettings}`
      : this.helpCenterDomain;
  }

  get webhooksGuideUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.administrationguides
      ? `${this.helpCenterDomain}${this.helpCenterEntries.administrationguides}`
      : this.helpCenterDomain;
  }

  get dataReassignmentUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.managingusers
      ? `${this.helpCenterDomain}${this.helpCenterEntries.managingusers}`
      : this.helpCenterDomain;
  }

  get installationGuidesUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.enterpriseinstall
      ? `${this.helpCenterDomain}${this.helpCenterEntries.enterpriseinstall}`
      : this.helpCenterDomain;
  }

  get apiOAuthLink() {
    return this.helpCenterDomain && this.helpCenterEntries?.oauth
      ? `${this.helpCenterDomain}${this.helpCenterEntries.oauth}`
      : this.helpCenterDomain;
  }

  get accessRightsLink() {
    return this.helpCenterDomain && this.helpCenterEntries?.accessrights
      ? `${this.helpCenterDomain}${this.helpCenterEntries.accessrights}`
      : this.helpCenterDomain;
  }

  get sdkLink() {
    return this.apiDomain && this.apiEntries?.["javascript-sdk"]
      ? `${this.apiDomain}${this.apiEntries["javascript-sdk"]}`
      : this.apiDomain;
  }

  get apiBasicLink() {
    return this.apiDomain && this.apiEntries?.docspace
      ? `${this.apiDomain}${this.apiEntries.docspace}`
      : this.apiDomain;
  }

  get apiPluginSDKLink() {
    return this.apiDomain && this.apiEntries?.["plugins-sdk"]
      ? `${this.apiDomain}${this.apiEntries["plugins-sdk"]}`
      : this.apiDomain;
  }

  get docsConnectUrl() {
    return this.apiDomain && this.apiEntries?.["docs-connect"]
      ? `${this.apiDomain}${this.apiEntries["docs-connect"]}`
      : this.apiDomain;
  }

  get forEnterprisesUrl() {
    return this.siteDomain && this.siteEntries?.forenterprises
      ? `${this.siteDomain}${this.siteEntries.forenterprises}`
      : this.siteDomain;
  }

  get docspacePricesUrl() {
    return this.siteDomain && this.siteEntries?.docspaceprices
      ? `${this.siteDomain}${this.siteEntries.docspaceprices}`
      : this.siteDomain;
  }

  get demoOrderUrl() {
    return this.siteDomain && this.siteEntries?.demoorder
      ? `${this.siteDomain}${this.siteEntries.demoorder}`
      : this.siteDomain;
  }

  get desktopUrl() {
    return this.siteDomain && this.siteEntries?.desktop
      ? `${this.siteDomain}${this.siteEntries.desktop}`
      : this.siteDomain;
  }

  get privateRoomsUrl() {
    return this.siteDomain && this.siteEntries?.privaterooms
      ? `${this.siteDomain}${this.siteEntries.privaterooms}`
      : this.siteDomain;
  }

  get allConnectorsUrl() {
    return this.siteDomain && this.siteEntries?.allconnectors
      ? `${this.siteDomain}${this.siteEntries.allconnectors}`
      : this.siteDomain;
  }

  get nextcloudUrl() {
    return this.siteDomain && this.siteEntries?.nextcloud
      ? `${this.siteDomain}${this.siteEntries.nextcloud}`
      : this.siteDomain;
  }

  get owncloudUrl() {
    return this.siteDomain && this.siteEntries?.owncloud
      ? `${this.siteDomain}${this.siteEntries.owncloud}`
      : this.siteDomain;
  }

  get confluenceUrl() {
    return this.siteDomain && this.siteEntries?.confluence
      ? `${this.siteDomain}${this.siteEntries.confluence}`
      : this.siteDomain;
  }

  get alfrescoUrl() {
    return this.siteDomain && this.siteEntries?.alfresco
      ? `${this.siteDomain}${this.siteEntries.alfresco}`
      : this.siteDomain;
  }

  get moodleUrl() {
    return this.siteDomain && this.siteEntries?.moodle
      ? `${this.siteDomain}${this.siteEntries.moodle}`
      : this.siteDomain;
  }

  get odooUrl() {
    return this.siteDomain && this.siteEntries?.odoo
      ? `${this.siteDomain}${this.siteEntries.odoo}`
      : this.siteDomain;
  }

  get storageManagementUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.storagemanagement
      ? `${this.helpCenterDomain}${this.helpCenterEntries.storagemanagement}`
      : this.helpCenterDomain;
  }

  get enterpriseInstallScriptUrl() {
    return this.helpCenterDomain &&
      this.helpCenterEntries?.enterpriseinstallscript
      ? `${this.helpCenterDomain}${this.helpCenterEntries.enterpriseinstallscript}`
      : this.helpCenterDomain;
  }

  get enterpriseInstallWindowsUrl() {
    return this.helpCenterDomain &&
      this.helpCenterEntries?.enterpriseinstallwindows
      ? `${this.helpCenterDomain}${this.helpCenterEntries.enterpriseinstallwindows}`
      : this.helpCenterDomain;
  }

  get downloaddesktopUrl() {
    return this.siteDomain && this.siteEntries?.downloaddesktop
      ? `${this.siteDomain}${this.siteEntries.downloaddesktop}`
      : null;
  }

  get officeforandroidUrl() {
    return this.siteDomain && this.siteEntries?.officeforandroid
      ? `${this.siteDomain}${this.siteEntries.officeforandroid}`
      : null;
  }

  get officeforiosUrl() {
    return this.siteDomain && this.siteEntries?.officeforios
      ? `${this.siteDomain}${this.siteEntries.officeforios}`
      : null;
  }

  get forumLinkUrl() {
    return this.externalResources?.forum?.domain;
  }

  get becometranslatorUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.becometranslator
      ? `${this.helpCenterDomain}${this.helpCenterEntries.becometranslator}`
      : this.helpCenterDomain;
  }

  get requestEntriesUrl() {
    return this.externalResources?.support?.entries?.request;
  }

  get requestSupportUrl() {
    return this.feedbackAndSupportUrl && this.requestEntriesUrl
      ? `${this.feedbackAndSupportUrl}${this.requestEntriesUrl}`
      : this.feedbackAndSupportUrl;
  }

  get documentationEmail() {
    return this.externalResources?.common?.entries?.documentationemail;
  }

  get bookTrainingEmail() {
    return this.externalResources?.common?.entries?.booktrainingemail;
  }

  get appearanceBlockHelpUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.appearance
      ? `${this.helpCenterDomain}${this.helpCenterEntries.appearance}`
      : this.helpCenterDomain;
  }

  get docspaceFaqUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.docspacefaq
      ? `${this.helpCenterDomain}${this.helpCenterEntries.docspacefaq}`
      : this.helpCenterDomain;
  }

  get limitedDevToolsBlockHelpUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.limiteddevtools
      ? `${this.helpCenterDomain}${this.helpCenterEntries.limiteddevtools}`
      : this.helpCenterDomain;
  }

  get encryptionBlockHelpUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.encryption
      ? `${this.helpCenterDomain}${this.helpCenterEntries.encryption}`
      : this.helpCenterDomain;
  }

  get customFilterHelpUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.customfilter
      ? `${this.helpCenterDomain}${this.helpCenterEntries.customfilter}`
      : this.helpCenterDomain;
  }

  /**
   * Help article about private rooms. Empty until the resources carry the
   * entry: the bare help-center domain explains nothing about them.
   */
  get privateRoomsHelpUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.privaterooms
      ? `${this.helpCenterDomain}${this.helpCenterEntries.privaterooms}`
      : undefined;
  }

  /** Administrator guide to the organization key; no fallback, as for the guide above. */
  get organizationKeyHelpUrl() {
    return this.helpCenterDomain && this.helpCenterEntries?.organizationkey
      ? `${this.helpCenterDomain}${this.helpCenterEntries.organizationkey}`
      : undefined;
  }

  get templateGalleryAvailable() {
    return !!(this.formGallery && this.formGallery.domain !== "");
  }

  setIsDesktopClientInit = (isDesktopClientInit: boolean) => {
    this.isDesktopClientInit = isDesktopClientInit;
  };

  setMainBarVisible = (visible: boolean) => {
    this.mainBarVisible = visible;
  };

  setValue = <T>(key: keyof SettingsStore, value: T) => {
    if (key in this)
      // @ts-expect-error is always writable property
      this[key] = value;
  };

  setCheckedMaintenance = (checkedMaintenance: boolean) => {
    this.checkedMaintenance = checkedMaintenance;
  };

  setMaintenanceExist = (maintenanceExist: boolean) => {
    this.maintenanceExist = maintenanceExist;
  };

  setSnackbarExist = (snackbar: boolean) => {
    this.snackbarExist = snackbar;
  };

  setDefaultFolderType = (folderType: FolderType) => {
    this.defaultFolderType = folderType;
  };

  setPortalDomain = (domain: string) => {
    this.baseDomain = domain;
  };

  setPortals = (portals: TPortals[]) => {
    this.portals = portals;
  };

  setGreetingSettings = (greetingSettings: string) => {
    this.greetingSettings = greetingSettings;
  };

  setCulture = (culture: string) => (this.culture = culture);

  setSettings = (settings: Partial<TSettings>) => {
    Object.keys(settings).forEach((forEachKey) => {
      const key = forEachKey as keyof TSettings;

      if (key in this && settings) {
        if (key === "socketUrl" && settings[key]) {
          this.setSocketUrl(settings[key]);
          return;
        }

        this.setValue(key as keyof SettingsStore, settings[key]);

        if (key === "culture") {
          if (settings?.wizardToken) return;
          const language = getCookie(LANGUAGE);
          if (!language || language === "undefined") {
            setCookie(LANGUAGE, settings[key]!, {
              "max-age": COOKIE_EXPIRATION_YEAR,
            });
          }
        }
      } else if (key === "passwordHash" && settings) {
        this.setValue("hashSettings", settings[key]);
      }
    });
  };

  getSettings = async () => {
    const settings: Nullable<TSettings> = await api.settings.getSettings(true);

    if (!settings) return;

    this.setSettings(settings);

    this.setGreetingSettings(settings.greetingSettings);

    if (settings.aiEnabled !== undefined) {
      this.aiServicesEnabled = settings.aiEnabled;
    }

    return settings;
  };

  getFolderPath = async (id: number) => {
    this.folderPath = await api.files.getFolderPath(id);
  };

  getCustomSchemaList = async () => {
    this.customSchemaList = await api.settings.getCustomSchemaList();
  };

  getPortalSettings = async () => {
    const origSettings = await this.getSettings().catch((err) => {
      if (err?.response?.status === 404) {
        // portal not found

        const wrongportalname =
          (typeof window !== "undefined" &&
            window.ClientConfig?.wrongPortalNameUrl) ||
          `https://www.onlyoffice.com/wrongportalname.aspx`;

        const url = new URL(wrongportalname);
        url.searchParams.append("url", window.location.hostname);
        url.searchParams.append("ref", window.location.href);

        // Claim the navigation before it starts: PrivateRoute and the request
        // layer both react to the same deletion by redirecting to the login
        // page, which would cancel it.
        claimPortalNotFoundRedirect();

        return window.location.replace(url);
      }

      if (err?.response?.status === 403) {
        // access to the portal is restricted
        window.DocSpace.navigate("/access-restricted", {
          state: { isRestrictionError: true },
          replace: true,
        });
      }
    });

    if (origSettings?.plugins?.enabled) {
      this.enablePlugins = origSettings.plugins.enabled;

      this.pluginOptions = {
        upload: origSettings.plugins.upload,
        delete: origSettings.plugins.delete,
        personal: !!origSettings.plugins.personal,
      };
    }

    if (origSettings?.tenantAlias) {
      this.setTenantAlias(origSettings.tenantAlias);
    }

    if (origSettings?.domainValidator) {
      this.domainValidator = origSettings.domainValidator;
    }

    if (origSettings?.tagManagerId) {
      if (origSettings?.ownerId) {
        insertDataLayer(origSettings.ownerId);
      }

      insertTagManager(origSettings.tagManagerId);
    }
  };

  getDebugInfo = async () => {
    let response = this.debugInfoData;
    try {
      if (response) return response;

      response = (await api.debuginfo.loadDebugInfo()) as string;
      this.debugInfoData = response;
    } catch (e) {
      console.error("getDebugInfo failed", (e as Error).message);
      response = `Debug info load failed (${(e as Error).message})`;
    }

    runInAction(() => {
      this.debugInfoData = response;
    });

    return response;
  };

  get isPortalDeactivate() {
    return this.tenantStatus === TenantStatus.PortalDeactivate;
  }

  // A portal blocked by the retention policy refuses every API request but
  // settings, the confirm-link check and its own unblocking, and nobody can
  // sign in to it, so the client treats it like a deactivated one.
  get isPortalBlocked() {
    return this.tenantStatus === TenantStatus.PortalBlocked;
  }

  get isPortalRestoring() {
    return this.tenantStatus === TenantStatus.PortalRestore;
  }

  init = async () => {
    this.setIsLoading(true);

    try {
      await Promise.all([this.getPortalSettings(), this.getAppearanceTheme()]);

      if (!this.isPortalDeactivate && !this.isPortalBlocked) {
        await this.getBuildVersionInfo();
      }
    } catch (error) {
      if (isRequestAborted(error)) return;

      console.error(error);
    } finally {
      this.setIsLoading(false);
      this.setIsLoaded(true);
      this.setIsFirstLoaded(true);
    }
  };

  setRoomsMode = (mode: boolean) => {
    this.roomsMode = mode;
  };

  setIsLoading = (isLoading: boolean) => {
    this.isLoading = isLoading;
  };

  setIsLoaded = (isLoaded: boolean) => {
    this.isLoaded = isLoaded;
  };

  setIsFirstLoaded = (isFirstLoaded: boolean) => {
    this.isFirstLoaded = isFirstLoaded;
  };

  setCultures = (cultures: string[]) => {
    this.cultures = cultures ?? [];
  };

  setAdditionalResourcesData = (data: TAdditionalResources) => {
    this.additionalResourcesData = data;
  };

  setAdditionalResourcesIsDefault = (additionalResourcesIsDefault: boolean) => {
    this.additionalResourcesIsDefault = additionalResourcesIsDefault;
  };

  getAdditionalResources = async () => {
    const res = await api.settings.getAdditionalResources();

    this.setAdditionalResourcesData(res);
    this.setAdditionalResourcesIsDefault(res.isDefault);

    if (!this.isFirstLoaded && !this.isLoading) {
      this.getSettings();
    }
  };

  getPortalCultures = async () => {
    const abortController = new AbortController();
    this.addAbortControllers(abortController);

    try {
      const cultures = await api.settings.getPortalCultures(
        abortController.signal,
      );
      this.setCultures(cultures);
    } catch (e) {
      if (axios.isCancel(e)) return;
      throw e;
    }
  };

  updateLegacyEncryptionKeys = (encryptionKeys: {
    [key: string]: string | boolean;
  }) => {
    this.legacyEncryptionKeys = encryptionKeys ?? {};
  };

  setLegacyEncryptionKeys = async (keys: {
    [key: string]: string | boolean;
  }) => {
    await api.files.setEncryptionKeys(keys);
    this.updateLegacyEncryptionKeys(keys);
  };

  setCompanyInfoSettingsData = (data: TCompanyInfo) => {
    this.companyInfoSettingsData = data;
  };

  setCompanyInfoSettingsIsDefault = (companyInfoSettingsIsDefault: boolean) => {
    this.companyInfoSettingsIsDefault = companyInfoSettingsIsDefault;
  };

  setLogoUrl = (url: ILogo[]) => {
    [this.logoUrl] = url;
  };

  setLogoUrls = (urls: ILogo[]) => {
    this.whiteLabelLogoUrls = urls;
  };

  getCompanyInfoSettings = async () => {
    const res = await api.settings.getCompanyInfoSettings();

    this.setCompanyInfoSettingsData(res);
    this.setCompanyInfoSettingsIsDefault(res.isDefault);
    this.getSettings();
  };

  getWhiteLabelLogoUrls = async () => {
    const abortController = new AbortController();
    this.addAbortControllers(abortController);

    try {
      const res = await api.settings.getLogoUrls(
        null,
        isManagement(),
        abortController.signal,
      );

      this.setLogoUrls(Object.values(res));
      this.setLogoUrl(Object.values(res));

      return res;
    } catch (e) {
      if (axios.isCancel(e)) return;

      throw e;
    }
  };

  getDomainName = async () => {
    const res = await api.management.getDomainName();
    const { settings } = res;
    this.setPortalDomain(settings);
    return settings;
  };

  getAllPortals = async () => {
    try {
      const res = await api.management.getAllPortals();
      this.setPortals(res.tenants);
      return res;
    } catch (e) {
      toastr.error(e as string);
    }
  };

  getPortals = async () => {
    await this.getAllPortals();
  };

  getLegacyEncryptionKeys = async () => {
    const encryptionKeys = await api.files.getEncryptionKeys();
    this.updateLegacyEncryptionKeys(encryptionKeys);
  };

  setModuleInfo = (homepage: string, productId: string) => {
    if (this.homepage === homepage || this.currentProductId === productId)
      return;

    // console.log(`setModuleInfo('${homepage}', '${productId}')`);

    this.homepage = homepage;
    this.setCurrentProductId(productId);

    const baseElm = document.getElementsByTagName("base");
    if (baseElm && baseElm.length === 1) {
      const baseUrl = homepage
        ? homepage[homepage.length - 1] === "/"
          ? homepage
          : `${homepage}/`
        : "/";

      baseElm[0].setAttribute("href", baseUrl);
    }
  };

  setCurrentProductId = (currentProductId: string) => {
    this.currentProductId = currentProductId;
  };

  setPortalOwner = (owner: TUser) => {
    this.owner = owner;
  };

  getPortalOwner = async () => {
    const abortController = new AbortController();
    this.addAbortControllers(abortController);

    try {
      const owner = await api.people.getUserById(
        this.ownerId,
        abortController.signal,
      );

      this.setPortalOwner(owner);
      return owner;
    } catch (e) {
      if (axios.isCancel(e)) return;
      throw e;
    }
  };

  setWizardComplete = () => {
    this.wizardToken = null;
  };

  setPasswordSettings = (passwordSettings: TPasswordSettings) => {
    this.passwordSettings = passwordSettings;
  };

  getPortalPasswordSettings = async (confirmKey = null) => {
    const abortController = new AbortController();
    this.addAbortControllers(abortController);

    try {
      const settings = await api.settings.getPortalPasswordSettings(
        confirmKey,
        abortController.signal,
      );
      this.setPasswordSettings(settings);
    } catch (e) {
      if (axios.isCancel(e)) return;
      throw e;
    }
  };

  setPortalPasswordSettings = async (
    minLength: number,
    upperCase: boolean,
    digits: boolean,
    specSymbols: boolean,
  ) => {
    const settings = await api.settings.setPortalPasswordSettings(
      minLength,
      upperCase,
      digits,
      specSymbols,
    );
    this.setPasswordSettings(settings);
  };

  setTimezones = (timezones: TTimeZone[]) => {
    this.timezones = timezones ?? [];
  };

  getPortalTimezones = async (token = undefined) => {
    const abortController = new AbortController();
    this.addAbortControllers(abortController);

    try {
      const timezones = await api.settings.getPortalTimezones(
        token,
        abortController.signal,
      );

      this.setTimezones(timezones);
      return timezones;
    } catch (e) {
      if (axios.isCancel(e)) return;
      throw e;
    }
  };

  setHeaderVisible = (isHeaderVisible: boolean) => {
    this.isHeaderVisible = isHeaderVisible;
  };

  setIsTabletView = (isTabletView: boolean) => {
    this.isTabletView = isTabletView;
  };

  setShowText = (showText: boolean) => {
    this.showText = showText;
  };

  toggleShowText = () => {
    const reverseValue = !this.showText;

    localStorage.setItem("showArticle", `${reverseValue}`);

    this.showText = reverseValue;
  };

  setArticleOpen = (articleOpen: boolean) => {
    this.articleOpen = articleOpen;
  };

  toggleArticleOpen = () => {
    this.articleOpen = !this.articleOpen;
  };

  setIsMobileArticle = (isMobileArticle: boolean) => {
    this.isMobileArticle = isMobileArticle;
  };

  get firebaseHelper() {
    window.firebaseHelper = new FirebaseHelper(this.firebase);
    return window.firebaseHelper;
  }

  setSocketUrl = (url: string) => {
    this.socketUrl = url;

    const socketUrl =
      isPublicRoom() && !this.publicRoomKey ? "" : this.socketUrl;

    void connectFrameSocket(socketUrl, this.publicRoomKey);
  };

  setPublicRoomKey = (key: string) => {
    this.publicRoomKey = key;

    const socketUrl = isPublicRoom() && !key ? "" : this.socketUrl;

    void connectFrameSocket(socketUrl, key);
  };

  getBuildVersionInfo = async () => {
    const versionInfo = await api.settings.getBuildVersion();
    this.setBuildVersionInfo(versionInfo);
  };

  setBuildVersionInfo = (versionInfo: TVersionBuild) => {
    // its release date 3.0.0 for SAAS version
    const saasV3ReleaseDate = "2024-11-23";

    let releaseDate = this.standalone
      ? localStorage.getItem(`${versionInfo.docSpace}-release-date`)
      : new Date(saasV3ReleaseDate).toString();

    if (!releaseDate) {
      releaseDate = new Date().toString();
      localStorage.setItem(`${versionInfo.docSpace}-release-date`, releaseDate);
    }

    this.buildVersionInfo = {
      ...this.buildVersionInfo,
      docspace: version,
      ...versionInfo,
      releaseDate,
    };

    if (!this.buildVersionInfo.documentServer)
      this.buildVersionInfo.documentServer = "6.4.1";
  };

  setTheme = (key: ThemeKeys) => {
    let theme: ThemeKeys.BaseStr | ThemeKeys.DarkStr = ThemeKeys.BaseStr;
    switch (key) {
      case ThemeKeys.Base:
      case ThemeKeys.BaseStr:
        theme = ThemeKeys.BaseStr;
        break;
      case ThemeKeys.Dark:
      case ThemeKeys.DarkStr:
        theme = ThemeKeys.DarkStr;
        break;
      case ThemeKeys.System:
      case ThemeKeys.SystemStr:
      default:
        theme = getSystemTheme();
    }

    this.theme = this.themePaint
      ? this.themePaint(themes[theme])
      : themes[theme];
  };

  setThemePaint = (paint: ((theme: TTheme) => TTheme) | null) => {
    this.themePaint = paint;
    this.setTheme(this.theme.isBase ? ThemeKeys.BaseStr : ThemeKeys.DarkStr);
  };

  setMailDomainSettings = async (data: TMailDomainSettings) => {
    const res = await api.settings.setMailDomainSettings(data);
    this.trustedDomainsType = data.type;
    this.trustedDomains = data.domains;
    return res;
  };

  setTenantAlias = (tenantAlias: string) => {
    this.tenantAlias = tenantAlias;
  };

  getIpRestrictions = async () => {
    const abortController = new AbortController();
    this.addAbortControllers(abortController);

    try {
      const res = await api.settings.getIpRestrictions(abortController.signal);
      this.ipRestrictions = res?.map((el) => el.ip);
    } catch (e) {
      if (axios.isCancel(e)) return;
      throw e;
    }
  };

  setIpRestrictions = async (ips: string[], enable: boolean) => {
    const data = {
      IpRestrictions: ips,
      enable,
    };
    const res = await api.settings.setIpRestrictions(data);

    this.ipRestrictions = res?.ipRestrictions.map((el) => el.ip);
    this.ipRestrictionEnable = res?.enable;
  };

  getIpRestrictionsEnable = async () => {
    const abortController = new AbortController();
    this.addAbortControllers(abortController);

    try {
      const res = await api.settings.getIpRestrictionsEnable(
        abortController.signal,
      );
      this.ipRestrictionEnable = res.enable;
    } catch (e) {
      if (axios.isCancel(e)) return;
      throw e;
    }
  };

  getInvitationSettings = async () => {
    const abortController = new AbortController();
    this.addAbortControllers(abortController);

    try {
      const res = await api.settings.getInvitationSettings(
        abortController.signal,
      );
      this.allowInvitingGuests = res.allowInvitingGuests;
      this.allowInvitingMembers = res.allowInvitingMembers;
    } catch (e) {
      if (axios.isCancel(e)) return;
      throw e;
    }
  };

  setInvitationSettings = async (
    allowInvitingGuests: boolean,
    allowInvitingMembers: boolean,
  ) => {
    const data = {
      allowInvitingGuests,
      allowInvitingMembers,
    };
    const res = await api.settings.setInvitationSettings(data);

    this.allowInvitingGuests = res.allowInvitingGuests;
    this.allowInvitingMembers = res.allowInvitingMembers;
  };

  setMessageSettings = async (turnOn: boolean) => {
    await api.settings.setMessageSettings(turnOn);
    this.enableAdmMess = turnOn;
  };

  getSessionLifetime = async () => {
    const abortController = new AbortController();
    this.addAbortControllers(abortController);

    try {
      const res = await api.settings.getCookieSettings(abortController.signal);
      this.enabledSessionLifetime = res.enabled;
      this.sessionLifetime = res.lifeTime;
    } catch (e) {
      if (axios.isCancel(e)) return;
      throw e;
    }
  };

  setSessionLifetimeSettings = async (lifeTime: number, enabled: boolean) => {
    const res = await api.settings.setCookieSettings(lifeTime, enabled);

    this.enabledSessionLifetime = enabled;
    this.sessionLifetime = lifeTime;

    return res;
  };

  setBruteForceProtectionSettings = (settings: TLoginSettings) => {
    this.numberAttempt = settings.attemptCount;
    this.blockingTime = settings.blockTime;
    this.checkPeriod = settings.checkPeriod;
    this.isDefaultPasswordProtection = settings.isDefault;
  };

  getBruteForceProtection = async () => {
    const abortController = new AbortController();
    this.addAbortControllers(abortController);

    try {
      const res = await api.settings.getBruteForceProtection(
        abortController.signal,
      );
      this.setBruteForceProtectionSettings(res);
    } catch (e) {
      if (axios.isCancel(e)) return;
      throw e;
    }
  };

  setIsBurgerLoading = (isBurgerLoading: boolean) => {
    this.isBurgerLoading = isBurgerLoading;
  };

  setHotkeyPanelVisible = (hotkeyPanelVisible: boolean) => {
    this.hotkeyPanelVisible = hotkeyPanelVisible;
  };

  setFrameCustomActions = (actions: Nullable<TFrameCustomActions>) => {
    this.frameCustomActions = actions ?? null;
  };

  setFrameConfig = async (frameConfig: TFrameConfig) => {
    runInAction(() => {
      this.frameConfig = frameConfig;
      this.frameCustomActions = frameConfig?.customActions ?? null;
    });

    applyCustomStyles(frameConfig?.stylesUrl);

    if (frameConfig) {
      frameCallEvent({
        event: "onAppReady",
        data: { frameId: frameConfig.frameId },
      });
    }
    return frameConfig;
  };

  get isFrame() {
    const isFrame = this.frameConfig
      ? window.name.includes(this.frameConfig?.name as string)
      : false;

    if (window.ClientConfig) window.ClientConfig.isFrame = isFrame;

    return isFrame;
  }

  setAppearanceTheme = (theme: TColorScheme[]) => {
    this.appearanceTheme = theme;
  };

  setSelectThemeId = (selected: number) => {
    this.selectedThemeId = selected;
  };

  setCurrentColorScheme = (currentColorScheme: TColorScheme) => {
    this.currentColorScheme = currentColorScheme;
  };

  getAppearanceTheme = async () => {
    const res: Nullable<TGetColorTheme> =
      await api.settings.getAppearanceTheme();

    const currentColorScheme = res.themes.find((theme) => {
      return res && res.selected === theme.id;
    });

    this.setAppearanceTheme(res.themes);
    this.setSelectThemeId(res.selected);

    if (currentColorScheme) this.setCurrentColorScheme(currentColorScheme);
  };

  getAIConfig = async () => {
    const res = await api.ai.getAIConfig();

    if (!res) return;

    this.setAIConfig(res);
  };

  // `null` is accepted so a caller that borrowed the config can hand back
  // exactly what it found, including "nothing was loaded yet" — the field's own
  // starting value, and the one state a non-null setter could not restore.
  setAIConfig = (config: Nullable<TAIConfig>) => {
    this.aiConfig = config;
  };

  setAiReady = (aiReady: Nullable<boolean>) => {
    this.aiReady = aiReady;
  };

  setInterfaceDirection = (direction: string) => {
    this.interfaceDirection = direction;
    localStorage.setItem("interfaceDirection", direction);
  };

  setCSPDomains = (domains: string[]) => {
    this.cspDomains = domains;
  };

  getCSPSettings = async () => {
    const abortController = new AbortController();
    this.addAbortControllers(abortController);

    try {
      const { domains } = await api.settings.getCSPSettings(
        abortController.signal,
      );

      this.setCSPDomains(domains || []);

      return domains;
    } catch (e) {
      if (axios.isCancel(e)) return;
      throw e;
    }
  };

  setCSPSettings = async (data: string[]) => {
    try {
      const { domains } = await api.settings.setCSPSettings(data);

      this.setCSPDomains(domains);

      return domains;
    } catch (e) {
      toastr.error(e as TData);

      throw e;
    }
  };

  setWindowAngle = (angle: number) => {
    this.windowAngle = angle;
  };

  setWindowWidth = (width: number) => {
    if (width <= deviceSize.mobile && this.windowWidth <= deviceSize.mobile)
      return;

    if (isTablet(width) && isTablet(this.windowWidth)) return;

    if (width > deviceSize.desktop && this.windowWidth > deviceSize.desktop)
      return;

    this.windowWidth = width;
  };

  get currentDeviceType() {
    return getDeviceTypeByWidth(this.windowWidth);
  }

  get deviceType() {
    const angleByRadians = (Math.PI / 180) * this.windowAngle;

    const width = Math.abs(
      Math.round(
        Math.sin(angleByRadians) * window.innerHeight +
          Math.cos(angleByRadians) * this.windowWidth,
      ),
    );

    return getDeviceTypeByWidth(width);
  }

  get enablePortalRename() {
    return (
      !this.standalone || (this.standalone && this.baseDomain !== "localhost")
    );
  }

  openUrl = (url: string, action: UrlActionType, replace: boolean = false) => {
    openUrl({
      url,
      action,
      replace,
      isFrame: this.isFrame,
      frameConfig: this.frameConfig,
    });
  };

  checkEnablePortalSettings = (isPaid: boolean) => {
    return isManagement() && this.portals?.length === 1 ? false : isPaid;
  };

  setIsBannerVisible = (visible: boolean) => {
    this.isBannerVisible = visible;
  };

  setDevToolsAccessSettings = async (enable: string) => {
    const boolEnable = enable === "true";
    await api.settings.setLimitedAccessForUsers(boolEnable);
    this.limitedAccessDevToolsForUsers = boolEnable;
  };

  get accessDevToolsForUsers() {
    return this.limitedAccessDevToolsForUsers.toString();
  }

  checkGuests = async () => {
    const filterDefault = Filter.getDefault();
    filterDefault.area = "guests";
    const res = await api.people.getUserList(filterDefault);
    this.hasGuests = !!res.total;
  };

  setScrollToSettings = (scrollToSettings: boolean) => {
    this.scrollToSettings = scrollToSettings;
  };

  setDisplayBanners = (displayBanners: boolean) => {
    this.displayBanners = displayBanners;
  };

  setAiServicesEnabled = (aiServicesEnabled: boolean) => {
    this.aiServicesEnabled = aiServicesEnabled;
  };

  updateDefaultFolderType = async (folderType: FolderType) => {
    try {
      const res = await api.settings.setDefaultFolderType(folderType);
      this.setDefaultFolderType(res);
    } catch (e) {
      toastr.error(e as TData);
    }
  };
}

export { SettingsStore };
