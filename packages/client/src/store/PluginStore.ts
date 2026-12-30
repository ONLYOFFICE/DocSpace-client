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

import { makeAutoObservable, observable, runInAction } from "mobx";

import { getAiPluginAgentAvailable } from "@docspace/shared/api/ai/pluginAgent";
import cloneDeep from "lodash/cloneDeep";
import isEqual from "lodash/isEqual";

import type React from "react";
import type {
  PluginRuntime,
  TCurrentContact,
  TCurrentFile,
} from "@onlyoffice/docspace-plugin-sdk/react";
import { Actions } from "@onlyoffice/docspace-plugin-sdk";
import type {
  ButtonGroup,
  IModalDialog,
  TSelector,
  IMediaViewer,
  IHtmlFrame,
  IFloatingOperationsButton,
  INotificationCard,
} from "@onlyoffice/docspace-plugin-sdk";

import api from "@docspace/shared/api";
import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { UserStore } from "@docspace/shared/store/UserStore";
import type { CurrentTariffStatusStore } from "@docspace/shared/store/CurrentTariffStatusStore";
import type { TRoomSecurity } from "@docspace/shared/api/rooms/types";
import { TData, toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import type {
  TFile,
  TFileSecurity,
  TFolderSecurity,
} from "@docspace/shared/api/files/types";
import type {
  TAPIPlugin,
  TMemberPlugin,
} from "@docspace/shared/api/plugins/types";

import type { TTranslation } from "@docspace/shared/types";
import { LANGUAGE } from "@docspace/shared/constants";
import { getCookie } from "@onlyoffice/apps-ui-kit/utils/cookie";
import SocketHelper, {
  SocketEvents,
  TChangeWebPluginData,
  SocketCommands,
} from "@onlyoffice/apps-ui-kit/utils/socket";

import defaultConfig from "PUBLIC_DIR/scripts/config.json";

import type {
  IFloatingOperationsButtonClient,
  INotificationCardClient,
  IContextMenuItem,
  IContextMenuItemClient,
  IContextMenuItemValidation,
  IEventListenerItem,
  IEventListenerItemClient,
  IFileItem,
  IFileItemClient,
  IInfoPanelItem,
  IInfoPanelItemClient,
  IMainButtonItem,
  IMainButtonItemClient,
  IMessage,
  IProfileMenuItem,
  IProfileMenuItemClient,
  IArticleButtonItem,
  IArticleButtonItemClient,
  IArticleNavigationItem,
  IArticleNavigationItemClient,
  IDashboardWidgetItemClient,
  IArticleWidgetItemClient,
  IProfileTabItemClient,
  IProfileFieldItemClient,
  IInfoPanelWidgetItemClient,
  IThemeItemClient,
  ISettingsTabItemClient,
  IArticleBadgeItemClient,
  IItemBadgeItemClient,
  IFilesSelectorItemClient,
  IframeWindow,
  TPlugin,
  TPluginError,
  IPostMessageCallbackMessage,
  IMediaViewerClient,
  IModalDialogClient,
  TMessageActionsParams,
} from "SRC_DIR/helpers/plugins/types";

import {
  getPluginHash,
  getPluginUrl,
  messageActions,
  PLUGIN_WAIT_MS,
  settleWithin,
} from "../helpers/plugins/utils";
import { PluginLoadError, toPluginError } from "../helpers/plugins/errors";
import { matchesUserAccess, matchesUserRole } from "../helpers/plugins/roles";
import { appearsInSection } from "../helpers/plugins/navigation";
import {
  getPluginGroupOptions,
  getPluginOptions,
} from "../helpers/plugins/contextMenu";
import {
  clashesWith,
  getPluginLoadKey,
  hasCspDomains,
  isUserPlugin,
  type TSettingsDialogRequest,
} from "../helpers/plugins/personal";
import { getLocalizedText } from "../helpers/plugins/locale";
import { toThemeItems } from "../helpers/plugins/theme";
import {
  isSupersededPluginItem,
  MARKDOWN_EXTENSION,
} from "../helpers/plugins/markdown";
import { createPluginApi } from "../helpers/plugins/react/api";
import {
  createModuleEvents,
  releaseModuleEvents,
  setModuleEventDispatcher,
} from "../helpers/plugins/react/socket";
import { DeviceType, type RoomsType } from "@docspace/shared/enums";
import { pluginRoomTypes, toCurrentUser } from "../helpers/plugins/react/utils";
import {
  PluginFileType,
  PluginScopes,
  PluginUserRole,
  PluginStatus,
  type PluginDevices,
} from "../helpers/plugins/enums";

import type SelectedFolderStore from "./SelectedFolderStore";
import type { TContextOption } from "./contextOptionsStore/helpers";
import type { TSelectorProps } from "SRC_DIR/components/PluginSelector/types";
import { TUser } from "@docspace/shared/api/people/types";

const { api: apiConf, proxy: proxyConf } = defaultConfig;
const { origin: apiOrigin, prefix: apiPrefix } = apiConf;
const { url: proxyURL } = proxyConf;

const origin =
  window.ClientConfig?.api?.origin || apiOrigin || window.location.origin;
const proxy = window.ClientConfig?.proxy?.url || proxyURL;
const prefix = window.ClientConfig?.api?.prefix || apiPrefix;

// One client for every plugin: it holds no per-plugin state, and a plugin that
// lists `api` in a dependency array must not see a new object on every render.
const pluginApi = createPluginApi();

// Plugins load in parallel and each adds its items once its bundle has loaded, so a map holds them in the order the
// downloads happened to finish - a different order after every reload. Sorting by plugin name gives a stable order
// that an administrator can arrange by naming the plugins (numeric parts compare as numbers); the sort is stable,
// so the items of one plugin keep the order the plugin gave them.
const listByPluginName = <T extends { pluginName: string }>(
  items: Map<string, T>,
) =>
  Array.from(items, ([key, value]) => ({ key, value: { ...value } })).sort(
    (a, b) =>
      a.value.pluginName.localeCompare(b.value.pluginName, "en", {
        numeric: true,
      }),
  );

type TDispatchMessage = Pick<
  TMessageActionsParams,
  | "pluginName"
  | "setElementProps"
  | "updateCreateDialogProps"
  | "updatePropsContext"
> & {
  message: IMessage | void;
  currentFile?: TCurrentFile | null;
  currentContact?: TCurrentContact | null;
};

class PluginStore {
  private settingsStore: SettingsStore = {} as SettingsStore;

  private selectedFolderStore: SelectedFolderStore = {} as SelectedFolderStore;

  private userStore: UserStore = {} as UserStore;

  private currentTariffStatusStore: CurrentTariffStatusStore | null = null;

  plugins: TPlugin[] = [];

  contextMenuItems: Map<string, IContextMenuItemClient> = new Map();

  infoPanelItems: Map<string, IInfoPanelItemClient> = new Map();

  mainButtonItems: Map<string, IMainButtonItemClient> = new Map();

  profileMenuItems: Map<string, IProfileMenuItemClient> = new Map();

  eventListenerItems: Map<string, IEventListenerItemClient> = new Map();

  fileItems: Map<string, IFileItemClient> = new Map();

  articleButtonItems: Map<string, IArticleButtonItemClient> = new Map();

  articleNavigationItems: Map<string, IArticleNavigationItemClient> = new Map();

  dashboardWidgetItems: Map<string, IDashboardWidgetItemClient> = new Map();

  articleWidgetItems: Map<string, IArticleWidgetItemClient> = new Map();

  profileTabItems: Map<string, IProfileTabItemClient> = new Map();

  profileFieldItems: Map<string, IProfileFieldItemClient> = new Map();

  infoPanelWidgetItems: Map<string, IInfoPanelWidgetItemClient> = new Map();

  themeItems: Map<string, IThemeItemClient> = new Map();

  settingsTabItems: Map<string, ISettingsTabItemClient> = new Map();

  articleBadgeItems: Map<string, IArticleBadgeItemClient> = new Map();

  itemBadgeItems: Map<string, IItemBadgeItemClient> = new Map();

  filesSelectorItems: Map<string, IFilesSelectorItemClient> = new Map();

  pluginFrame: HTMLIFrameElement | null = null;

  isInit = false;

  isLoaded = false;

  isPersonalLoaded = false;

  settingsPluginDialogVisible = false;

  currentSettingsDialogPlugin: null | TSettingsDialogRequest = null;

  pluginDialogVisible = false;

  pluginSelectorVisible = false;

  pluginFloatingOperationsButtons: Map<
    string,
    IFloatingOperationsButtonClient
  > = new Map();

  loadedFloatingOperations = new Set<string>();

  notificationCards: Map<string, INotificationCardClient> = new Map();

  pluginDialogProps: null | IModalDialogClient = null;

  pluginSelectorProps: null | TSelectorProps = null;

  deletePluginDialogVisible = false;

  deletePluginDialogProps: null | {
    pluginName: string;
    personal?: boolean;
    member?: boolean;
    userId?: string;
    userName?: string;
    pluginTitle?: string;
  } = null;

  personalPlugins: TAPIPlugin[] = [];

  usersPlugins: TMemberPlugin[] = [];

  isUsersPluginsLoaded = false;

  reloadRequiredPlugins: string[] = [];

  pendingPersonalUploads = 0;

  personalReads = 0;

  appliedPersonalRead = 0;

  usersPluginsVersion = 0;

  usersPluginsReads = 0;

  deferredPersonalChanges = new Set<string>();

  personalChanges: Promise<void> = Promise.resolve();

  personalEpoch = 0;

  activatingPlugins = new Set<string>();

  restartingPlugins = new Set<string>();

  /**
   * The AI chat can build a plugin for the user (the server's plugin agent
   * is set up and offered to them); false until the plugins page has asked.
   */
  aiPluginAgentAvailable = false;

  aiPluginAgentChecked = false;

  needPageReload = false;

  pluginMediaViewerVisible = false;

  pluginMediaViewerProps: null | IMediaViewerClient = null;

  reactSettingsSaveButtonState: null | {
    pluginName: string;
    button: ButtonGroup;
  } = null;

  reactPluginModalState: null | {
    pluginName: string;
    component: React.ComponentType<object>;
    options?: Omit<Partial<IModalDialog>, "dialogBodyComponent">;
    currentFile: TCurrentFile | null;
    currentContact: TCurrentContact | null;
  } = null;

  constructor(
    settingsStore: SettingsStore,
    selectedFolderStore: SelectedFolderStore,
    userStore: UserStore,
    currentTariffStatusStore: CurrentTariffStatusStore,
  ) {
    this.settingsStore = settingsStore;
    this.selectedFolderStore = selectedFolderStore;
    this.userStore = userStore;
    this.currentTariffStatusStore = currentTariffStatusStore;

    // messages returned by plugins' socket handlers go through the same dispatcher as any callback
    setModuleEventDispatcher(({ message, pluginName }) =>
      this.dispatchMessage({ message, pluginName }),
    );

    makeAutoObservable<this, "pluginLoads">(this, {
      pluginLoads: false,
      loadedFloatingOperations: false,
      reactPluginModalState: observable.ref,
      reactSettingsSaveButtonState: observable.ref,
      articleWidgetItems: observable.shallow,
      profileTabItems: observable.shallow,
      profileFieldItems: observable.shallow,
      infoPanelWidgetItems: observable.shallow,
      themeItems: observable.shallow,
      settingsTabItems: observable.shallow,
      articleBadgeItems: observable.shallow,
      notificationCards: observable.shallow,
      itemBadgeItems: observable.shallow,
      filesSelectorItems: observable.shallow,
      pendingPersonalUploads: false,
      personalReads: false,
      appliedPersonalRead: false,
      usersPluginsVersion: false,
      usersPluginsReads: false,
      deferredPersonalChanges: false,
      personalChanges: false,
      personalEpoch: false,
      activatingPlugins: false,
      restartingPlugins: false,
    });

    // Subscribe to plugin state changes via WebSocket
    this.wsChangeWebPlugin();
  }

  wsChangeWebPlugin = () => {
    SocketHelper?.emit(SocketCommands.Subscribe, {
      roomParts: "change-web-plugin",
    });

    SocketHelper?.on(
      SocketEvents.ChangeWebPlugin,
      this.handlePluginStateChange,
    );

    SocketHelper?.on(
      SocketEvents.ChangePersonalWebPlugin,
      this.handlePersonalPluginStateChange,
    );
  };

  private enqueue = (
    work: () => unknown,
    failure: string,
    ms = PLUGIN_WAIT_MS,
  ) => {
    this.personalChanges = this.personalChanges
      .then(() => {
        this.personalEpoch += 1;

        return settleWithin(Promise.resolve(work()), ms);
      })
      .catch((e) => {
        console.error(failure, e);
      });

    return this.personalChanges;
  };

  handlePersonalPluginStateChange = ({
    webPluginName,
  }: TChangeWebPluginData) => {
    if (!this.isInit) return this.personalChanges;

    if (this.pendingPersonalUploads) {
      this.deferredPersonalChanges.add(webPluginName);

      return this.personalChanges;
    }

    return this.queuePersonalChange(webPluginName);
  };

  private queuePersonalChange = (name: string, retried = false) =>
    this.enqueue(
      () => this.applyPersonalChange(name, retried),
      `[Plugin: ${name}] Personal plugin change failed:`,
    );

  private finishPersonalUpload = () => {
    this.pendingPersonalUploads -= 1;

    if (this.pendingPersonalUploads) return;

    const names = [...this.deferredPersonalChanges];

    this.deferredPersonalChanges.clear();

    for (const name of names) this.queuePersonalChange(name);
  };

  private applyPersonalChange = async (name: string, retried = false) => {
    if (this.settingsStore.pluginOptions?.personal === false) {
      runInAction(() => {
        this.personalPlugins = [];
      });

      await this.syncPersonalPlugin(name);
      return;
    }

    const read = await this.fetchPersonalPlugins(false);

    if (read === "superseded") {
      this.queuePersonalChange(name, retried);
      return;
    }

    if (read === "failed") {
      if (!retried)
        setTimeout(() => this.queuePersonalChange(name, true), PLUGIN_WAIT_MS);

      return;
    }

    if (this.pendingPersonalUploads) {
      this.deferredPersonalChanges.add(name);
      return;
    }

    await this.syncSessionCsp(
      this.personalPlugins.filter((p) => p.name === name),
    );

    await this.syncPersonalPlugin(name);
  };

  private syncSessionCsp = async (plugins: TAPIPlugin[]) => {
    const needsCsp = plugins.some(
      (own) =>
        own.enabled &&
        hasCspDomains(own) &&
        !this.reloadRequiredPlugins.includes(own.name) &&
        !this.plugins.some(
          (p) =>
            p.personal && p.name === own.name && p.enabled && p.url === own.url,
        ),
    );

    if (!needsCsp) return;

    try {
      await api.plugins.getPlugins(null);
    } catch (e) {
      console.error("[Plugins] Session CSP sync failed:", e);
    }
  };

  private syncPersonalPlugin = async (name: string) => {
    const epoch = this.personalEpoch;

    await this.applyPersonalState(name);

    if (epoch !== this.personalEpoch) this.queuePersonalChange(name);
  };

  private applyPersonalState = async (name: string): Promise<void> => {
    const loadKey = getPluginLoadKey(name, true);
    const running = this.pluginLoads.get(loadKey);

    if (running) {
      await running.catch(() => undefined);

      return this.applyPersonalState(name);
    }

    const loaded = this.plugins.find((p) => p.personal && p.name === name);
    const own = this.personalPlugins.find((p) => p.name === name);

    if (!own) {
      if (!loaded) return;

      if (loaded.enabled) await this.deactivatePlugin(name);

      runInAction(() => {
        this.plugins = this.plugins.filter((p) => p !== loaded);
      });

      return;
    }

    if (!own.enabled && loaded) {
      if (loaded.enabled) await this.deactivatePlugin(name);

      return;
    }

    if (
      this.isNotPaidPeriod ||
      this.plugins.some((p) => !p.personal && clashesWith(own, p))
    )
      return;

    if (!own.enabled) {
      await this.trackPluginLoad(loadKey, this.loadPlugin(own)).catch(
        (e) => {
          console.error(`[Plugin: ${name}] Plugin initialization failed:`, e);
        },
      );

      return;
    }

    if (loaded && loaded.url === own.url) {
      if (loaded.settings !== own.settings) {
        runInAction(() => {
          loaded.settings = own.settings;
        });

        if (loaded.enabled && loaded.scopes.includes(PluginScopes.Settings)) {
          loaded.setAdminPluginSettingsValue?.(own.settings || null);
          this.updatePluginStatus(name);
        }
      }

      if (!loaded.enabled) await this.activatePlugin(name);
      return;
    }

    try {
      await this.trackPluginLoad(loadKey, this.loadPlugin(own));
    } catch (e) {
      console.error(`[Plugin: ${name}] Plugin initialization failed:`, e);

      this.setInitError(name, toPluginError(e), true);
    }

    this.markReloadRequired(own);
  };

  private applyLocalPersonalChange = (
    update: (plugins: TAPIPlugin[]) => TAPIPlugin[],
  ) => {
    runInAction(() => {
      this.personalPlugins = update(this.personalPlugins);
    });

    this.personalReads += 1;
    this.appliedPersonalRead = this.personalReads;
  };

  private markReloadRequired = (
    plugin: Pick<TAPIPlugin, "name" | "personal" | "cspDomains">,
  ) => {
    if (
      !plugin.personal ||
      !hasCspDomains(plugin) ||
      this.reloadRequiredPlugins.includes(plugin.name)
    )
      return;

    runInAction(() => {
      this.reloadRequiredPlugins = [...this.reloadRequiredPlugins, plugin.name];
    });
  };

  private loadPlugin = async (plugin: TAPIPlugin) => {
    if (plugin.runtime === "module") await this.initModulePlugin(plugin);
    else await this.initPlugin(plugin);
  };

  // The portal sends change-web-plugin on every save of a plugin: a toggle, a settings save, and an upload - including
  // one made outside this tab (another session, an AI agent calling the API). A plugin this tab holds is only switched
  // on or off, and dropped when a switch-off turns out to be its deletion; one it does not hold yet, and is not loading
  // already, is read from the portal and loaded.
  handlePluginStateChange = async (data: TChangeWebPluginData) => {
    const { webPluginName, enabled } = data;

    const plugin = this.plugins.find(
      (p) => p.name === webPluginName && !p.personal,
    );

    if (plugin) {
      if (plugin.enabled !== enabled)
        await (enabled
          ? this.activatePlugin(webPluginName)
          : this.deactivatePlugin(webPluginName));

      if (!enabled) await this.dropDeletedPortalPlugin(plugin);

      return;
    }

    const loadKey = getPluginLoadKey(webPluginName, false);

    // already being loaded - by addPlugin or updatePlugins of this tab, or by an earlier event
    if (!enabled || this.isNotPaidPeriod || this.pluginLoads.has(loadKey))
      return;

    await this.trackPluginLoad(
      loadKey,
      this.loadPluginFromPortal(webPluginName),
    );
  };

  // load key (the name, or the name of a personal plugin under its own prefix) -> the load in progress, so the socket
  // event, an upload in this tab and a list refresh never load one plugin twice (a second load appends a second script
  // to the frame and registers its items again). An entry lives only while its load runs.
  private pluginLoads = new Map<string, Promise<unknown>>();

  private unloadedPlugins = new Map<string, TAPIPlugin>();

  private trackPluginLoad = async <T>(name: string, load: Promise<T>) => {
    this.pluginLoads.set(name, load);

    try {
      return await load;
    } finally {
      this.pluginLoads.delete(name);
    }
  };

  private dropDeletedPortalPlugin = async (plugin: TPlugin) => {
    try {
      await api.plugins.getPlugin(plugin.name);

      return;
    } catch (e) {
      if ((e as { response?: { status?: number } })?.response?.status !== 404)
        return;
    }

    if (plugin.enabled || !this.plugins.includes(plugin)) return;

    runInAction(() => {
      this.plugins = this.plugins.filter((p) => p !== plugin);
    });

    if (
      this.settingsStore.pluginOptions?.personal === false ||
      this.userStore.user?.isVisitor
    )
      return;

    await this.enqueue(async () => {
      if ((await this.fetchPersonalPlugins(false)) === "failed") return;

      for (const own of this.personalPlugins)
        if (clashesWith(own, plugin)) this.queuePersonalChange(own.name);
    }, `[Plugin: ${plugin.name}] Personal plugin change failed:`);
  };

  private loadPluginFromPortal = async (name: string) => {
    try {
      const apiPlugin = await api.plugins.getPlugin(name);

      // disabled meanwhile, or loaded by a list refresh while the request was out
      if (
        !apiPlugin?.enabled ||
        this.plugins.some((p) => p.name === name && !p.personal)
      )
        return;

      this.setNeedPageReload(true);

      if (apiPlugin.runtime === "module") {
        await this.initModulePlugin(apiPlugin);
      } else {
        await this.initPlugin(apiPlugin);
      }
    } catch (e) {
      console.error(`[Plugin: ${name}] Failed to load the plugin:`, e);
    }
  };

  dispatchMessage = ({
    message,
    pluginName,
    setElementProps,
    updateCreateDialogProps,
    updatePropsContext,
    currentFile,
    currentContact,
  }: TDispatchMessage) => {
    if (!message) return;

    messageActions({
      message,
      pluginName,
      setElementProps,
      setSettingsPluginDialogVisible: this.setSettingsPluginDialogVisible,
      updatePluginStatus: this.updatePluginStatus,
      updatePropsContext: updatePropsContext,
      setPluginDialogVisible: this.setPluginDialogVisible,
      setPluginDialogProps: this.setPluginDialogProps,
      updateContextMenuItems: this.updateContextMenuItems,
      updateInfoPanelItems: this.updateInfoPanelItems,
      updateMainButtonItems: this.updateMainButtonItems,
      updateProfileMenuItems: this.updateProfileMenuItems,
      updateEventListenerItems: this.updateEventListenerItems,
      updateArticleButtonItems: this.updateArticleButtonItems,
      updateArticleNavigationItems: this.updateArticleNavigationItems,
      updateDashboardWidgetItems: this.updateDashboardWidgetItems,
      updateArticleWidgetItem: this.updateArticleWidgetItem,
      updateProfileTabItems: this.updateProfileTabItems,
      updateProfileFieldItems: this.updateProfileFieldItems,
      updateInfoPanelWidgetItems: this.updateInfoPanelWidgetItems,
      updateSettingsTabItems: this.updateSettingsTabItems,
      updateArticleBadgeItems: this.updateArticleBadgeItems,
      updateItemBadgeItems: this.updateItemBadgeItems,
      updateFilesSelectorItems: this.updateFilesSelectorItems,
      updateFileItems: this.updateFileItems,
      updateCreateDialogProps: updateCreateDialogProps,
      updatePlugin: this.updatePlugin,
      setPluginSelectorVisible: this.setPluginSelectorVisible,
      setPluginSelectorProps: this.setPluginSelectorProps,
      addPluginFloatingOperations: this.addPluginFloatingOperations,
      removePluginFloatingOperations: this.removePluginFloatingOperations,
      updatePluginFloatingOperations: this.updatePluginFloatingOperations,
      showNotificationCard: this.showNotificationCard,
      closeNotificationCard: this.closeNotificationCard,
      setPluginMediaViewerVisible: this.setPluginMediaViewerVisible,
      setPluginMediaViewerProps: this.setPluginMediaViewerProps,
      setReactPluginModalState: this.setReactPluginModalState,
      reactPluginCurrentFile: currentFile,
      reactPluginCurrentContact: currentContact,
      closeMobileArticle: this.closeMobileArticle,
    });
  };

  closeMobileArticle = () => {
    if (this.settingsStore.currentDeviceType === DeviceType.mobile) {
      this.settingsStore.setArticleOpen(false);
    }
  };

  setReactPluginModalState = (
    value: PluginStore["reactPluginModalState"],
  ): void => {
    this.reactPluginModalState = value;
  };

  setReactSettingsSaveButtonState = (
    pluginName: string,
    button: ButtonGroup | null,
  ): void => {
    this.reactSettingsSaveButtonState = button ? { pluginName, button } : null;
  };

  setNeedPageReload = (value: boolean) => {
    this.needPageReload = value;
  };

  /** Asks the AI service whether it offers the user its plugin agent. */
  checkAiPluginAgent = async () => {
    const available = await getAiPluginAgentAvailable();
    runInAction(() => {
      this.aiPluginAgentAvailable = available;
      this.aiPluginAgentChecked = true;
    });
  };

  setCurrentSettingsDialogPlugin = (value: null | TSettingsDialogRequest) => {
    this.currentSettingsDialogPlugin = value;
    this.reactSettingsSaveButtonState = null;
  };

  setSettingsPluginDialogVisible = (value: boolean) => {
    this.settingsPluginDialogVisible = value;
  };

  setPluginDialogVisible = (value: boolean) => {
    this.pluginDialogVisible = value;
  };

  setPluginSelectorVisible = (value: boolean) => {
    this.pluginSelectorVisible = value;
  };

  setPluginSelectorProps = (value: null | TSelectorProps) => {
    this.pluginSelectorProps = value;
  };

  setPluginDialogProps = (value: null | IModalDialogClient) => {
    this.pluginDialogProps = value;
  };

  setDeletePluginDialogVisible = (value: boolean) => {
    this.deletePluginDialogVisible = value;
  };

  setDeletePluginDialogProps = (value: PluginStore["deletePluginDialogProps"]) => {
    this.deletePluginDialogProps = value;
  };

  addPluginFloatingOperations = (value: IFloatingOperationsButtonClient) => {
    if (this.pluginFloatingOperationsButtons.has(value.id)) return;
    this.pluginFloatingOperationsButtons.set(value.id, value);
  };

  updatePluginFloatingOperations = (value: IFloatingOperationsButtonClient) => {
    if (!this.pluginFloatingOperationsButtons.has(value.id)) return;
    this.pluginFloatingOperationsButtons.set(value.id, value);
  };

  removePluginFloatingOperations = (id: string) => {
    this.pluginFloatingOperationsButtons.delete(id);
    this.loadedFloatingOperations.delete(id);
  };

  showNotificationCard = (card: INotificationCardClient) => {
    const plugin = this.plugins.find((p) => p.name === card.pluginName);

    if (!plugin?.enabled || plugin.status === PluginStatus.hide) return;

    this.notificationCards.set(card.pluginName, card);
  };

  closeNotificationCard = (pluginName: string, id: string) => {
    if (this.notificationCards.get(pluginName)?.id === id)
      this.notificationCards.delete(pluginName);
  };

  markFloatingOperationsLoaded = (id: string) => {
    if (this.loadedFloatingOperations.has(id)) return false;
    this.loadedFloatingOperations.add(id);
    return true;
  };

  setPluginMediaViewerVisible = (value: boolean) => {
    this.pluginMediaViewerVisible = value;
  };

  setPluginMediaViewerProps = (value: null | IMediaViewerClient) => {
    this.pluginMediaViewerProps = value;
  };

  get isNotPaidPeriod() {
    return this.currentTariffStatusStore?.isNotPaidPeriod;
  }

  get notificationCardsArray(): INotificationCardClient[] {
    return Array.from(this.notificationCards.values());
  }

  get pluginFloatingOperationsArray(): IFloatingOperationsButtonClient[] {
    return Array.from(this.pluginFloatingOperationsButtons.values());
  }

  updatePluginStatus = (name: string) => {
    const pluginIdx = this.plugins.findIndex((p) => p.name === name);

    if (pluginIdx === -1) return;

    const plugin = this.plugins[pluginIdx];

    // A plugin that reports no status of its own is always shown.
    const newStatus = plugin.getStatus?.() || PluginStatus.active;

    plugin.status = newStatus;

    if (!plugin.enabled) return;

    if (newStatus === PluginStatus.active) {
      this.installPluginCss(plugin);
      this.registerPluginItems(plugin);

      return;
    }

    this.uninstallPluginCss(plugin);
    this.unregisterPluginItems(plugin);
  };

  setPluginFrame = (frame: HTMLIFrameElement) => {
    this.pluginFrame = frame;

    const iWindow = this.pluginFrame?.contentWindow as IframeWindow;

    if (this.pluginFrame && iWindow) iWindow.Plugins = {};
  };

  setIsInit = (isInit: boolean) => {
    this.isInit = isInit;
  };

  setIsLoaded = (isLoaded: boolean) => {
    this.isLoaded = isLoaded;
  };

  setIsPersonalLoaded = (isPersonalLoaded: boolean) => {
    this.isPersonalLoaded = isPersonalLoaded;
  };

  initPlugins = async () => {
    if (this.isNotPaidPeriod) {
      this.setIsLoaded(true);
      return;
    }

    const frame = document.createElement("iframe");
    frame.id = "plugin-iframe";
    frame.width = "0px";
    frame.height = "0px";
    frame.style.display = "none";
    // frame.sandbox = "allow-same-origin allow-scripts";

    document.body.appendChild(frame);

    this.setPluginFrame(frame);

    this.updatePlugins();

    this.setIsInit(true);
  };

  updatePlugins = () => {
    if (this.isNotPaidPeriod) {
      this.setIsLoaded(true);
      return Promise.resolve();
    }

    this.setIsLoaded(false);

    return this.enqueue(
      () => this.loadPluginList(),
      "[Plugins] Plugin list load failed:",
      PLUGIN_WAIT_MS * 2,
    );
  };

  private loadPluginList = async () => {
    const epoch = this.personalEpoch;

    this.setIsLoaded(false);

    try {
      runInAction(() => {
        this.plugins = [];
        // a card left here would keep the callbacks of the plugin instance that is dropped
        this.notificationCards.clear();
      });

      const plugins = await api.plugins.getPlugins(null);

      await Promise.allSettled(
        plugins.map((plugin) => {
          // the list was cleared above: a plugin in it now was loaded meanwhile by the socket event, and one the
          // event is loading right now is waited for - neither is loaded a second time
          if (this.plugins.some((p) => p.name === plugin.name))
            return Promise.resolve();

          const loadKey = getPluginLoadKey(plugin.name, plugin.personal);

          return settleWithin(
            this.pluginLoads.get(loadKey) ??
              this.trackPluginLoad(loadKey, this.loadPlugin(plugin)),
          );
        }),
      );

      if (epoch !== this.personalEpoch) {
        for (const plugin of this.plugins.filter((p) => p.personal)) {
          this.queuePersonalChange(plugin.name);
        }
      }
    } catch (e) {
      console.log(e);
    } finally {
      this.setIsLoaded(true);
    }
  };

  checkPluginCompatibility = (minDocSpaceVersion?: string): boolean => {
    if (!minDocSpaceVersion) return false;

    const currentDocspaceVersion = this.settingsStore.buildVersionInfo.docspace;

    const parts1 = minDocSpaceVersion.split(".").map(Number);
    const parts2 = currentDocspaceVersion.split(".").map(Number);

    const len = Math.max(parts1.length, parts2.length);

    for (let i = 0; i < len; i++) {
      const num1 = parts1[i] ?? 0;
      const num2 = parts2[i] ?? 0;

      if (num1 < num2) return true;
      if (num1 > num2) return false;
    }

    return true;
  };

  setIsUsersPluginsLoaded = (isUsersPluginsLoaded: boolean) => {
    if (!isUsersPluginsLoaded) this.usersPluginsVersion += 1;

    this.isUsersPluginsLoaded = isUsersPluginsLoaded;
  };

  private setUsersPlugins = (plugins: TMemberPlugin[]) => {
    const reading = this.usersPluginsReads > 0;

    this.usersPluginsVersion += 1;
    this.usersPlugins = plugins;

    if (reading) this.fetchUsersPlugins(false);
  };

  fetchUsersPlugins = async (notifyError = true) => {
    this.usersPluginsVersion += 1;

    const version = this.usersPluginsVersion;

    this.usersPluginsReads += 1;

    try {
      const plugins = await api.plugins.getMembersPlugins();

      if (version === this.usersPluginsVersion)
        runInAction(() => {
          this.usersPlugins = plugins;
          this.isUsersPluginsLoaded = true;
        });
    } catch (e) {
      if (notifyError) toastr.error(e as TData);

      if (version === this.usersPluginsVersion)
        runInAction(() => {
          this.isUsersPluginsLoaded = true;
        });
    } finally {
      this.usersPluginsReads -= 1;
    }
  };

  updateUserPlugin = async (
    userId: string,
    name: string,
    enabled: boolean,
    t?: TTranslation,
  ) => {
    try {
      await api.plugins.updateMemberPlugin(userId, name, enabled);

      runInAction(() => {
        this.setUsersPlugins(
          this.usersPlugins.map((p) =>
            isUserPlugin(p, userId, name) ? { ...p, enabled } : p,
          ),
        );
      });

      if (t)
        toastr.success(
          enabled ? t("Common:PluginEnabled") : t("Common:PluginDisabled"),
        );
    } catch (e) {
      toastr.error(e as TData);

      await this.fetchUsersPlugins(false);
    }
  };

  deleteUserPlugin = async (userId: string, name: string, t: TTranslation) => {
    try {
      await api.plugins.deleteMemberPlugin(userId, name);

      runInAction(() => {
        this.setUsersPlugins(
          this.usersPlugins.filter((p) => !isUserPlugin(p, userId, name)),
        );
      });

      toastr.success(t("PluginDeletedSuccessfully"));
    } catch (e) {
      toastr.error(e as TData);

      await this.fetchUsersPlugins(false);
    }
  };

  fetchPersonalPlugins = async (notifyError = true) => {
    this.personalReads += 1;

    const read = this.personalReads;

    try {
      const plugins = await api.plugins.getPersonalPlugins();

      if (read <= this.appliedPersonalRead) return "superseded";

      this.appliedPersonalRead = read;

      runInAction(() => {
        this.personalPlugins = plugins;
      });

      return "applied";
    } catch (e) {
      console.error("[Plugins] Reading the personal plugins failed:", e);

      if (notifyError) toastr.error(e as TData);

      return "failed";
    } finally {
      this.setIsPersonalLoaded(true);
    }
  };

  addPlugin = async (data: FormData, personal = false) => {
    if (personal) this.pendingPersonalUploads += 1;

    try {
      const plugin = await api.plugins.addPlugin(data, personal);

      const isPluginCompatible = this.checkPluginCompatibility(
        plugin.minDocSpaceVersion,
      );

      if (!personal) this.setNeedPageReload(true);

      let thrownInitError: TPluginError | undefined;

      try {
        const loadKey = getPluginLoadKey(plugin.name, personal);

        // the portal's change-web-plugin event may have come first and already be loading this plugin
        await settleWithin(
          this.pluginLoads.get(loadKey) ??
            this.trackPluginLoad(loadKey, this.loadPlugin(plugin)),
        );
      } catch (e) {
        console.error(
          `[Plugin: ${plugin.name}] Plugin initialization failed:`,
          e,
        );

        thrownInitError = toPluginError(e);
      }

      if (personal) this.fetchPersonalPlugins(false);

      this.markReloadRequired(plugin);

      const storedPlugin = this.plugins.find(
        (p) => p.name === plugin.name && !!p.personal === personal,
      );

      return {
        isPluginCompatible,
        loadError: storedPlugin?.loadError,
        initError: storedPlugin?.initError ?? thrownInitError,
        needsReload: this.reloadRequiredPlugins.includes(plugin.name),
      };
    } catch (e) {
      toastr.error(e as TData);

      if (personal) this.fetchPersonalPlugins(false);
    } finally {
      if (personal) this.finishPersonalUpload();
    }
  };

  uninstallPlugin = async (name: string, t: TTranslation, personal = false) => {
    try {
      await api.plugins.deletePlugin(name, personal);

      const pluginIdx = this.plugins.findIndex(
        (p) => p.name === name && !!p.personal === personal,
      );
      const removed = pluginIdx === -1 ? undefined : this.plugins[pluginIdx];

      if (pluginIdx !== -1) {
        this.deactivatePlugin(name);

        runInAction(() => {
          this.plugins.splice(pluginIdx, 1);
        });
      }

      if (personal) {
        this.applyLocalPersonalChange((plugins) =>
          plugins.filter((p) => p.name !== name),
        );

        this.fetchPersonalPlugins(false);
      } else {
        this.personalPlugins
          .filter((own) =>
            removed
              ? clashesWith(own, removed)
              : own.name.toLowerCase() === name.toLowerCase(),
          )
          .forEach((own) => {
            this.queuePersonalChange(own.name);
          });
      }

      toastr.success(t("PluginDeletedSuccessfully"));
    } catch (e) {
      toastr.error(e as TData);
      console.log(e);

      if (personal) this.fetchPersonalPlugins(false);
    }
  };

  initLocalePlugin = (plugin: TPlugin) => {
    const culture = this.settingsStore.culture;
    const currentLanguage = (getCookie(LANGUAGE) || culture) as string;
    plugin.setLanguage?.(currentLanguage);

    const language = plugin.getLanguage?.() ?? currentLanguage;

    plugin.nameLocale = getLocalizedText(
      plugin.nameLocaleMap,
      language,
      plugin.name,
    );

    plugin.descriptionLocale = getLocalizedText(
      plugin.descriptionLocaleMap,
      language,
      plugin.description,
    );
  };

  initPlugin = (plugin: TAPIPlugin, callback?: (plugin: TPlugin) => void) => {
    if (!plugin.enabled) return this.installUnloadedPlugin(plugin);

    this.unloadedPlugins.delete(
      getPluginLoadKey(plugin.name, plugin.personal),
    );

    return new Promise((resolve, reject) => {
      const iWindow = this.pluginFrame?.contentWindow as
        IframeWindow | undefined;
      const scriptUrl = new URL(plugin.url, window.location.href).href;

      let scriptError: unknown;

      const onScriptError = (event: ErrorEvent) => {
        if (event.filename !== scriptUrl) return;

        scriptError =
          event.error instanceof Error ? event.error : new Error(event.message);
      };

      if (iWindow?.Plugins) delete iWindow.Plugins[plugin.pluginName];

      iWindow?.addEventListener?.("error", onScriptError);

      const stopListening = () =>
        iWindow?.removeEventListener?.("error", onScriptError);

      const onLoad = async () => {
        stopListening();

        const registered = iWindow?.Plugins?.[plugin.pluginName];

        if (!registered) {
          const error: TPluginError = scriptError
            ? toPluginError(scriptError)
            : { kind: "unregistered", pluginName: plugin.pluginName };

          console.error(
            `[Plugin: ${plugin.name}] Failed to load plugin:`,
            scriptError ?? error,
          );

          resolve(this.installBrokenPlugin(plugin, error));
          return;
        }

        try {
          const newPlugin: TPlugin = cloneDeep({
            ...plugin,
            nameLocaleMap: plugin.nameLocale,
            descriptionLocaleMap: plugin.descriptionLocale,
            ...registered,
            nameLocale: plugin.name,
            descriptionLocale: plugin.description,
          });

          newPlugin.scopes =
            typeof newPlugin.scopes === "string"
              ? (newPlugin.scopes.split(",") as PluginScopes[])
              : newPlugin.scopes;

          newPlugin.iconUrl = getPluginUrl(newPlugin.url, "");

          newPlugin.compatible = this.checkPluginCompatibility(
            plugin.minDocSpaceVersion,
          );

          const storedPlugin = await this.runPluginInit(
            newPlugin,
            plugin.settings || null,
          );

          callback?.(storedPlugin);
          resolve(storedPlugin);
        } catch (error) {
          console.error(
            `[Plugin: ${plugin.name}] Plugin initialization failed:`,
            error,
          );

          this.setInitError(plugin.name, toPluginError(error), plugin.personal);

          reject(error);
        }
      };

      const onError = () => {
        stopListening();

        const error: TPluginError = { kind: "script", url: plugin.url };

        console.error(`[Plugin: ${plugin.name}] Failed to load plugin:`, error);

        resolve(this.installBrokenPlugin(plugin, error));
      };

      const frameDoc = this.pluginFrame?.contentDocument;
      const script = frameDoc?.createElement("script");

      if (script) {
        script.setAttribute("type", "text/javascript");
        script.setAttribute("id", `${plugin.name}`);

        script.onload = onLoad.bind(this);
        script.onerror = onError.bind(this);

        script.src = plugin.url;
        script.async = true;

        frameDoc?.body.appendChild(script);
      } else {
        stopListening();

        reject(new Error("Failed to create script element"));
      }
    });
  };

  installPluginCss = async (plugin: TPlugin) => {
    if (!plugin.cssUrl) return;

    const linkId = `plugin-styles-${plugin.pluginName}`;
    const existingLink = document.getElementById(linkId) as HTMLLinkElement;

    if (existingLink) {
      // update existing link
      existingLink.href = plugin.cssUrl;
      return;
    }

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.type = "text/css";
    link.href = plugin.cssUrl;
    link.id = linkId;
    document.head.appendChild(link);
  };

  uninstallPluginCss = (plugin: TPlugin) => {
    const linkId = `plugin-styles-${plugin.pluginName}`;
    const link = document.getElementById(linkId) as HTMLLinkElement;

    if (link) {
      link.remove();
    }
  };

  /** Publishes every item the plugin's scopes provide to the portal. */
  private registerPluginItems = (plugin: TPlugin) => {
    const { name, scopes } = plugin;

    if (scopes.includes(PluginScopes.ContextMenu)) {
      this.updateContextMenuItems(name);
    }

    if (scopes.includes(PluginScopes.InfoPanel)) {
      this.updateInfoPanelItems(name);
    }

    if (scopes.includes(PluginScopes.MainButton)) {
      this.updateMainButtonItems(name);
    }

    if (scopes.includes(PluginScopes.ProfileMenu)) {
      this.updateProfileMenuItems(name);
    }

    if (scopes.includes(PluginScopes.EventListener)) {
      this.updateEventListenerItems(name);
    }

    if (scopes.includes(PluginScopes.File)) {
      this.updateFileItems(name);
    }

    if (scopes.includes(PluginScopes.ArticleButton)) {
      this.updateArticleButtonItems(name);
    }

    if (scopes.includes(PluginScopes.ArticleNavigation)) {
      this.updateArticleNavigationItems(name);
    }

    if (scopes.includes(PluginScopes.DashboardWidget)) {
      this.updateDashboardWidgetItems(name);
    }

    if (scopes.includes(PluginScopes.ArticleWidget)) {
      this.updateArticleWidgetItem(name);
    }

    if (scopes.includes(PluginScopes.ProfileTab)) {
      this.updateProfileTabItems(name);
    }

    if (scopes.includes(PluginScopes.ProfileField)) {
      this.updateProfileFieldItems(name);
    }

    if (scopes.includes(PluginScopes.InfoPanelWidget)) {
      this.updateInfoPanelWidgetItems(name);
    }

    if (scopes.includes(PluginScopes.Theme)) {
      this.updateThemeItems(name);
    }

    if (scopes.includes(PluginScopes.SettingsTab)) {
      this.updateSettingsTabItems(name);
    }

    if (scopes.includes(PluginScopes.ArticleBadge)) {
      this.updateArticleBadgeItems(name);
    }

    if (scopes.includes(PluginScopes.ItemBadge)) {
      this.updateItemBadgeItems(name);
    }

    if (scopes.includes(PluginScopes.FilesSelector)) {
      this.updateFilesSelectorItems(name);
    }
  };

  /** Takes back everything `registerPluginItems` published. */
  private unregisterPluginItems = (plugin: TPlugin) => {
    const { scopes } = plugin;

    this.notificationCards.delete(plugin.name);

    if (scopes.includes(PluginScopes.ContextMenu)) {
      this.deactivateContextMenuItems(plugin);
    }

    if (scopes.includes(PluginScopes.InfoPanel)) {
      this.deactivateInfoPanelItems(plugin);
    }

    if (scopes.includes(PluginScopes.ProfileMenu)) {
      this.deactivateProfileMenuItems(plugin);
    }

    if (scopes.includes(PluginScopes.MainButton)) {
      this.deactivateMainButtonItems(plugin);
    }

    if (scopes.includes(PluginScopes.EventListener)) {
      this.deactivateEventListenerItems(plugin);
    }

    if (scopes.includes(PluginScopes.File)) {
      this.deactivateFileItems(plugin);
    }

    if (scopes.includes(PluginScopes.ArticleButton)) {
      this.deactivateArticleButtonItems(plugin);
    }

    if (scopes.includes(PluginScopes.ArticleNavigation)) {
      this.deactivateArticleNavigationItems(plugin);
    }

    if (scopes.includes(PluginScopes.DashboardWidget)) {
      this.deactivateDashboardWidgetItems(plugin);
    }

    if (scopes.includes(PluginScopes.ArticleWidget)) {
      this.articleWidgetItems.delete(plugin.name);
    }

    if (scopes.includes(PluginScopes.ProfileTab)) {
      this.deactivateProfileTabItems(plugin);
    }

    if (scopes.includes(PluginScopes.ProfileField)) {
      this.deactivateProfileFieldItems(plugin);
    }

    if (scopes.includes(PluginScopes.InfoPanelWidget)) {
      this.removeMissingItems(
        this.infoPanelWidgetItems,
        plugin.name,
        new Set(),
      );
    }

    if (scopes.includes(PluginScopes.Theme)) {
      this.deactivateThemeItems(plugin);
    }

    if (scopes.includes(PluginScopes.SettingsTab)) {
      this.removeMissingItems(this.settingsTabItems, plugin.name, new Set());
    }

    if (scopes.includes(PluginScopes.ArticleBadge)) {
      this.removeMissingItems(this.articleBadgeItems, plugin.name, new Set());
    }

    if (scopes.includes(PluginScopes.ItemBadge)) {
      this.removeMissingItems(this.itemBadgeItems, plugin.name, new Set());
    }

    if (scopes.includes(PluginScopes.FilesSelector)) {
      this.removeMissingItems(this.filesSelectorItems, plugin.name, new Set());
    }
  };

  private unloadShadowedPersonalPlugins = (plugin: TPlugin) => {
    const shadowed = this.plugins.filter(
      (p) => p.personal && clashesWith(p, plugin),
    );

    if (!shadowed.length) return;

    shadowed.forEach((p) => {
      p.enabled = false;
      this.uninstallPluginCss(p);
      this.unregisterPluginItems(p);
      releaseModuleEvents(p.name);
    });

    runInAction(() => {
      this.plugins = this.plugins.filter((p) => !shadowed.includes(p));
      this.reloadRequiredPlugins = this.reloadRequiredPlugins.filter(
        (name) => !shadowed.some((p) => p.name === name),
      );
    });
  };

  private addToPluginList = (plugin: TPlugin) => {
    if (!plugin.personal) {
      this.unloadShadowedPersonalPlugins(plugin);
    } else if (this.plugins.some((p) => !p.personal && clashesWith(plugin, p))) {
      return plugin;
    }

    const idx = this.plugins.findIndex(
      (p) => p.name === plugin.name && !!p.personal === !!plugin.personal,
    );

    if (idx === -1) {
      runInAction(() => {
        this.plugins = [plugin, ...this.plugins];
      });

      return this.plugins[0];
    }

    const previous = this.plugins[idx];

    if (previous !== plugin && previous.enabled) {
      try {
        this.uninstallPluginCss(previous);
        this.unregisterPluginItems(previous);
      } catch (e) {
        console.error(`[Plugin: ${plugin.name}] Failed to unregister:`, e);
      } finally {
        releaseModuleEvents(previous.name);
      }
    }

    runInAction(() => {
      this.plugins[idx] = plugin;
    });

    return this.plugins[idx];
  };

  private setInitError = (
    name: string,
    initError: TPluginError | undefined,
    personal: boolean | undefined,
  ) => {
    const idx = this.plugins.findIndex(
      (p) => p.name === name && !!p.personal === !!personal,
    );

    if (idx === -1) return;

    runInAction(() => {
      this.plugins[idx].initError = initError;
      this.plugins.splice(idx, 1, this.plugins[idx]);
    });
  };

  private installBrokenPlugin = (plugin: TAPIPlugin, error: TPluginError) =>
    this.installPluginWithoutCode(plugin, error);

  private installUnloadedPlugin = (plugin: TAPIPlugin) => {
    this.unloadedPlugins.set(
      getPluginLoadKey(plugin.name, plugin.personal),
      plugin,
    );

    return this.installPluginWithoutCode(plugin);
  };

  private installPluginWithoutCode = (
    plugin: TAPIPlugin,
    error?: TPluginError,
  ) => {
    const scopes =
      typeof plugin.scopes === "string"
        ? (plugin.scopes.split(",") as PluginScopes[])
        : plugin.scopes;

    const listedPlugin = {
      ...plugin,
      nameLocaleMap: plugin.nameLocale,
      descriptionLocaleMap: plugin.descriptionLocale,
      scopes,
      iconUrl: getPluginUrl(plugin.url, ""),
      compatible: this.checkPluginCompatibility(plugin.minDocSpaceVersion),
      loadError: error,
    } as unknown as TPlugin;

    const previous = this.plugins.find(
      (p) => p.name === plugin.name && !!p.personal === !!plugin.personal,
    );

    if (previous) {
      try {
        this.uninstallPluginCss(previous);
        this.unregisterPluginItems(previous);
        releaseModuleEvents(previous.name);
      } catch (e) {
        console.error(`[Plugin: ${plugin.name}] Failed to unregister:`, e);
      }
    }

    this.initLocalePlugin(listedPlugin);

    return this.addToPluginList(listedPlugin);
  };

  private runPluginInit = async (
    plugin: TPlugin,
    settings: string | null,
    addToList = true,
  ) => {
    const storedPlugin = addToList ? this.addToPluginList(plugin) : plugin;

    if (addToList && !this.plugins.includes(storedPlugin)) return storedPlugin;

    this.initLocalePlugin(storedPlugin);

    await this.installPlugin(storedPlugin);

    if (storedPlugin.loadError) return storedPlugin;

    if (storedPlugin.scopes.includes(PluginScopes.Settings)) {
      storedPlugin.setAdminPluginSettingsValue?.(settings);
      this.updatePluginStatus(storedPlugin.name);
    }

    return storedPlugin;
  };

  installPlugin = async (plugin: TPlugin) => {
    if (!plugin || !plugin.enabled || plugin.loadError) return;

    if (plugin.scopes.includes(PluginScopes.API)) {
      plugin.setAPI?.(origin, proxy, prefix);
    }

    // the portal's socket for integration-module events, bound to this plugin; before onLoadCallback, like
    // setAPI, so the plugin can subscribe while it registers its items
    plugin.setModuleEvents?.(createModuleEvents(plugin.name));

    const { name } = plugin;

    if (plugin.onLoadCallback) {
      await plugin.onLoadCallback();

      this.updatePluginStatus(name);
    }

    if (!plugin.enabled || plugin.status === PluginStatus.hide) return;

    this.installPluginCss(plugin);

    this.registerPluginItems(plugin);

    if (plugin.scopes.includes(PluginScopes.PostMessage)) {
      this.initPostMessagePlugin(plugin);
    }
  };

  updatePlugin = async (
    name: string,
    status: boolean | null,
    settings?: string | null,
    t?: TTranslation,
  ) => {
    try {
      const oldPlugin = this.pluginList.find((p) => p.name === name);

      const currentSettings = settings ?? oldPlugin?.settings ?? "";

      const currentStatus =
        typeof status === "boolean" ? status : (oldPlugin?.enabled ?? false);

      const plugin = await api.plugins.updatePlugin(
        name,
        currentStatus,
        currentSettings,
        oldPlugin?.personal,
      );

      if (oldPlugin)
        runInAction(() => {
          oldPlugin.settings = currentSettings;
        });

      if (oldPlugin?.personal)
        this.applyLocalPersonalChange((plugins) =>
          plugins.map((p) =>
            p.name === name
              ? { ...p, enabled: currentStatus, settings: currentSettings }
              : p,
          ),
        );

      if (typeof status !== "boolean") return plugin;

      if (status) {
        if (t) toastr.success(t("Common:PluginEnabled"));
        this.activatePlugin(name);
      } else {
        if (t) toastr.success(t("Common:PluginDisabled"));
        this.deactivatePlugin(name);
      }

      return plugin;
    } catch (e) {
      toastr.error(e as TData);
      console.log(e);

      if (
        status === true &&
        this.pluginList.find((p) => p.name === name)?.personal &&
        (await this.fetchPersonalPlugins(false)) !== "failed" &&
        this.personalPlugins.some((p) => p.name === name && p.enabled)
      ) {
        this.activatePlugin(name);
      }
    }
  };

  activatePlugin = async (name: string) => {
    const idx = this.plugins.findIndex((p) => p.name === name);

    if (idx === -1) return;

    if (this.activatingPlugins.has(name)) {
      if (!this.plugins[idx].enabled) this.restartingPlugins.add(name);

      return;
    }

    if (this.plugins[idx].enabled && !this.plugins[idx].initError) return;

    this.markReloadRequired(this.plugins[idx]);

    runInAction(() => {
      this.plugins[idx].enabled = true;
      this.plugins.splice(idx, 1, this.plugins[idx]);
    });

    const plugin = this.plugins[idx];

    if (!plugin.personal) this.setNeedPageReload(true);

    this.activatingPlugins.add(name);

    const loadKey = getPluginLoadKey(name, plugin.personal);
    const unloaded = this.unloadedPlugins.get(loadKey);

    try {
      if (unloaded) {
        await this.trackPluginLoad(
          loadKey,
          this.loadPlugin({
            ...unloaded,
            enabled: true,
            settings: plugin.settings,
          }),
        );

        if (!plugin.enabled && !this.restartingPlugins.has(name))
          await this.deactivatePlugin(name);
      } else {
        await this.runPluginInit(plugin, plugin.settings || null, false);
      }

      this.setInitError(name, undefined, plugin.personal);
    } catch (e) {
      console.error(`[Plugin: ${name}] Plugin initialization failed:`, e);

      this.setInitError(name, toPluginError(e), plugin.personal);
    } finally {
      this.activatingPlugins.delete(name);
    }

    if (this.restartingPlugins.delete(name)) await this.activatePlugin(name);
  };

  deactivatePlugin = async (name: string) => {
    const idx = this.plugins.findIndex((p) => p.name === name);

    this.restartingPlugins.delete(name);

    if (idx === -1) return;

    runInAction(() => {
      this.plugins[idx].enabled = false;
      this.plugins.splice(idx, 1, this.plugins[idx]);
      this.reloadRequiredPlugins = this.reloadRequiredPlugins.filter(
        (n) => n !== name,
      );
    });

    const plugin = this.plugins[idx];

    try {
      this.uninstallPluginCss(plugin);

      this.unregisterPluginItems(plugin);
    } catch (e) {
      console.error(`[Plugin: ${name}] Failed to unregister:`, e);
    } finally {
      // a disabled plugin keeps no socket listeners or module rooms behind
      releaseModuleEvents(plugin.name);
    }
  };

  getUserRole = () => {
    const { user } = this.userStore;

    if (!user) return PluginUserRole.guest;

    const { isOwner, isAdmin, isCollaborator, isVisitor } = user;

    const userRole = isOwner
      ? PluginUserRole.owner
      : isAdmin
        ? PluginUserRole.fullAdmin
        : isCollaborator
          ? PluginUserRole.user
          : isVisitor
            ? PluginUserRole.guest
            : PluginUserRole.roomAdmin;

    return userRole;
  };

  getCurrentDevice = () => {
    const currentDeviceType = this.settingsStore.currentDeviceType as unknown;

    return currentDeviceType as PluginDevices;
  };

  getValidContextMenuItemKeys = (
    item: IContextMenuItemClient,
    ctx: IContextMenuItemValidation,
  ) => {
    const keys: string[] = [];
    const {
      type,
      contactType,
      fileExst,
      userRole,
      device,
      security,
      itemSecurity,
      itemId,
      roomType,
    } = ctx;

    if (contactType && !item.contactTypes?.includes(contactType)) return;

    // Without `fileType`, an item that lists contacts is only for them.
    if (
      type &&
      (item.fileType ? !item.fileType.includes(type) : item.contactTypes)
    )
      return;

    if (
      type === PluginFileType.room &&
      item.roomType &&
      !(roomType && item.roomType.includes(roomType))
    )
      return;

    if (fileExst && item.fileExt && !item.fileExt.includes(fileExst)) return;

    if (userRole && !matchesUserRole(item.usersTypes, userRole)) return;

    if (device && item.devices && !item.devices.includes(device)) return;

    if (
      security &&
      item.security &&
      !item.security.every((key) => security[key as keyof typeof security])
    )
      return;

    if (
      itemSecurity &&
      item.itemSecurity &&
      !item.itemSecurity.every(
        (key) => itemSecurity[key as keyof typeof itemSecurity],
      )
    )
      return;

    if (
      itemId !== undefined &&
      item.itemId &&
      !item.itemId.some((id) => String(id) === String(itemId))
    )
      return;

    if (item.items && item.items.length > 0) {
      item.items.forEach((subItem) => {
        const validContextMenuItemKeys = this.getValidContextMenuItemKeys(
          contactType && !subItem.contactTypes && !subItem.fileType?.length
            ? { ...subItem, contactTypes: item.contactTypes }
            : subItem,
          ctx,
        );

        validContextMenuItemKeys &&
          keys.push(item.key, ...validContextMenuItemKeys);
      });
    } else {
      keys.push(item.key);
    }

    return Array.from(new Set(keys));
  };

  getContextMenuKeysByType = (
    type: PluginFileType,
    fileExst?: string | null,
    security?:
      | TRoomSecurity
      | TFolderSecurity
      | Partial<TRoomSecurity & TFolderSecurity>
      | null,
    itemSecurity?:
      | TFileSecurity
      | TRoomSecurity
      | TFolderSecurity
      | Partial<TFileSecurity & TRoomSecurity & TFolderSecurity>,
    itemId?: number | string,
    roomType?: RoomsType,
  ) => {
    if (this.contextMenuItems.size === 0) return;

    const userRole = this.getUserRole();
    const device = this.getCurrentDevice();

    const items = Array.from(this.contextMenuItems.values());
    const keys: string[] = [];

    switch (type) {
      case PluginFileType.file:
        items.forEach((item) => {
          const validKeys = this.getValidContextMenuItemKeys(item, {
            type,
            fileExst,
            userRole,
            device,
            security,
            itemSecurity,
            itemId,
          });

          if (validKeys) keys.push(...validKeys);
        });

        break;
      case PluginFileType.folder:
        items.forEach((item) => {
          const validKeys = this.getValidContextMenuItemKeys(item, {
            type,
            userRole,
            device,
            security,
            itemSecurity,
            itemId,
          });

          if (validKeys) keys.push(...validKeys);
        });
        break;
      case PluginFileType.room:
        items.forEach((item) => {
          const validKeys = this.getValidContextMenuItemKeys(item, {
            type,
            userRole,
            device,
            security,
            itemSecurity,
            itemId,
            roomType:
              roomType === undefined ? undefined : pluginRoomTypes[roomType],
          });

          if (validKeys) keys.push(...validKeys);
        });
        break;
      case PluginFileType.image:
        items.forEach((item) => {
          const validKeys = this.getValidContextMenuItemKeys(item, {
            type,
            userRole,
            device,
            fileExst,
            security,
            itemSecurity,
            itemId,
          });

          if (validKeys) keys.push(...validKeys);
        });
        break;
      case PluginFileType.video:
        items.forEach((item) => {
          const validKeys = this.getValidContextMenuItemKeys(item, {
            type,
            userRole,
            device,
            security,
            fileExst,
            itemSecurity,
            itemId,
          });

          if (validKeys) keys.push(...validKeys);
        });
        break;
      default:
    }

    if (keys.length === 0) return null;

    return keys;
  };

  /** The plugin items in the menu of a person or a group in Contacts, or of several selected ones. */
  getContactContextMenuOptions = (
    contacts: TCurrentContact[],
  ): TContextOption[] => {
    if (!this.settingsStore.enablePlugins || !contacts.length) return [];

    const items = Array.from(this.contextMenuItems.values()).filter(
      ({ contactTypes }) => contactTypes,
    );
    const userRole = this.getUserRole();
    const device = this.getCurrentDevice();

    const contactKeys = contacts.map(({ id, type }) =>
      items.flatMap(
        (item) =>
          this.getValidContextMenuItemKeys(item, {
            contactType: type,
            userRole,
            device,
            itemId: id,
          }) ?? [],
      ),
    );
    const isShown = (key: string) =>
      contactKeys.every((keys) => keys.includes(key));

    if (contacts.length > 1) {
      const groupItems = contacts.map(({ id, type }) => ({
        id,
        itemType: `${type}` as const,
      }));

      return getPluginGroupOptions(items, isShown, (item) =>
        item.onGroupClick?.(groupItems),
      );
    }

    const [{ id }] = contacts;

    return getPluginOptions(items, isShown, (item) => item.onClick?.(id)).map(
      (option) => ({ ...option, placement: option.placement ?? "topLast" }),
    );
  };

  getPluginIconUrl = (pluginName: string, icon: string) => {
    const plugin = this.plugins.find((p) => p.name === pluginName);

    if (!plugin) return;

    return `${plugin.iconUrl}/assets/${icon}?hash=${getPluginHash(plugin)}`;
  };

  getPluginImageUrl = (pluginName: string) => {
    const image = this.plugins.find((p) => p.name === pluginName)?.image;

    return image ? this.getPluginIconUrl(pluginName, image) : undefined;
  };

  /** Drops this plugin's items that the finished `update*Items` pass did not produce. */
  private removeMissingItems = <T extends { pluginName: string }>(
    items: Map<string, T>,
    pluginName: string,
    actualKeys: Set<string>,
  ) => {
    Array.from(items).forEach(([key, value]) => {
      if (value.pluginName === pluginName && !actualKeys.has(key)) {
        items.delete(key);
      }
    });
  };

  updateContextMenuItems = (name: string) => {
    const plugin = this.plugins.find((p) => p.name === name);

    if (!plugin || !plugin.enabled) return;

    const items: Map<string, IContextMenuItem> | undefined =
      plugin.getContextMenuItems?.();

    if (!items) return;

    const maxDepth = 2;
    let currentDepth = 1;

    // Helper function to recursively process context menu items
    const processContextMenuItem = (
      value: IContextMenuItem,
    ): IContextMenuItemClient => {
      const onClick: IContextMenuItemClient["onClick"] = async (fileId) => {
        // Support both new onItemClick and deprecated onClick for backward compatibility
        const onClickCallback = value.onItemClick || value.onClick;

        if (!onClickCallback || value.items) return;

        let message: IMessage | void;

        if (value.onItemClick) {
          message = await value.onItemClick(fileId);
        } else {
          message = await value.onClick?.(fileId as number);
        }

        this.dispatchMessage({ message, pluginName: plugin.name });
      };

      const onGroupClick: IContextMenuItemClient["onGroupClick"] = async (
        items,
      ) => {
        if (!value.onGroupClick || !value.isGroupAction || value.items) return;

        const message = await value.onGroupClick(items);

        this.dispatchMessage({ message, pluginName: plugin.name });
      };

      const { items, ...rest } = value;

      // Create processed result object
      const processedItem: IContextMenuItemClient = {
        ...rest,
        onClick,
        onGroupClick,
        pluginName: plugin.name,
        icon: `${plugin.iconUrl}/assets/${value.icon}?hash=${getPluginHash(plugin)}`,
      };

      // Recursively process nested items if they exist
      if (items && items.length > 0 && currentDepth < maxDepth) {
        processedItem.items = items.map((nestedItem) => {
          return processContextMenuItem(nestedItem);
        });
        currentDepth += 1;
      }

      return processedItem;
    };

    const actualKeys = new Set<string>();

    // Process all top-level items
    Array.from(items).forEach(([key, value]: [string, IContextMenuItem]) => {
      if (isSupersededPluginItem(plugin, key)) return;

      const contextMenuItem = processContextMenuItem(value);
      this.contextMenuItems.set(key, contextMenuItem);
      actualKeys.add(key);
      currentDepth = 1;
    });

    this.removeMissingItems(this.contextMenuItems, plugin.name, actualKeys);
  };

  deactivateContextMenuItems = (plugin: TPlugin) => {
    if (!plugin) return;

    this.removeMissingItems(this.contextMenuItems, plugin.name, new Set());
  };

  updateInfoPanelItems = (name: string) => {
    const plugin = this.plugins.find((p) => p.name === name);

    if (!plugin || !plugin.enabled) return;

    const items: Map<string, IInfoPanelItem> | undefined =
      plugin.getInfoPanelItems?.();

    if (!items) return;

    const userRole = this.getUserRole();
    const device = this.getCurrentDevice();

    const actualKeys = new Set<string>();

    Array.from(items).forEach(([key, value]: [string, IInfoPanelItem]) => {
      const correctUserType = matchesUserRole(value.usersTypes, userRole);

      const correctDevice = value.devices
        ? value.devices.includes(device)
        : true;

      if (!correctUserType || !correctDevice) return;

      const onClick = async (id: number) => {
        if (!value.subMenu?.onClick) return;

        const message = await value.subMenu.onClick(id);

        this.dispatchMessage({ message, pluginName: plugin.name });

        return message;
      };

      this.infoPanelItems.set(key, {
        ...value,
        isHeaderVisible: value.isHeaderVisible ?? true,
        subMenu: { ...value.subMenu, onClick },
        pluginName: plugin.name,
      });
      actualKeys.add(key);
    });

    this.removeMissingItems(this.infoPanelItems, plugin.name, actualKeys);
  };

  deactivateInfoPanelItems = (plugin: TPlugin) => {
    if (!plugin) return;

    this.removeMissingItems(this.infoPanelItems, plugin.name, new Set());
  };

  updateMainButtonItems = (name: string) => {
    const plugin = this.plugins.find((p) => p.name === name);

    if (!plugin || !plugin.enabled) return;

    const items: Map<string, IMainButtonItem> | undefined =
      plugin.getMainButtonItems?.();

    if (!items) return;

    const userRole = this.getUserRole();
    const device = this.getCurrentDevice();

    const actualKeys = new Set<string>();

    Array.from(items).forEach(([key, value]) => {
      const correctUserType = matchesUserRole(value.usersType, userRole);

      const correctDevice = value.devices
        ? value.devices.includes(device)
        : true;

      if (!correctUserType || !correctDevice) return;

      if (isSupersededPluginItem(plugin, key)) return;

      const newItems: IMainButtonItemClient[] = [];

      const createMainButtonClickHandler = (
        item: IMainButtonItem,
        pluginName: string,
      ) => {
        return async () => {
          const storeId = this.selectedFolderStore.id;
          // Support both new onItemClick and deprecated onClick for backward compatibility
          const onClickCallback = item.onItemClick || item.onClick;

          if (!onClickCallback) return;

          if (!storeId) return;

          let message: IMessage | void;

          if (item.onItemClick) {
            message = await item.onItemClick(storeId);
          } else {
            message = await item.onClick?.(storeId as number);
          }

          this.dispatchMessage({ message, pluginName });
        };
      };

      if (value.items) {
        value.items.forEach((i) => {
          const onClick = createMainButtonClickHandler(i, plugin.name);

          const { items: _, ...rest } = i;

          newItems.push({
            ...rest,
            onClick,
            icon: `${plugin.iconUrl}/assets/${i.icon}?hash=${getPluginHash(plugin)}`,
            pluginName: plugin.name,
          });
        });
      }

      const onClick = createMainButtonClickHandler(value, plugin.name);

      this.mainButtonItems.set(key, {
        ...value,
        onClick,
        pluginName: plugin.name,
        icon: `${plugin.iconUrl}/assets/${value.icon}?hash=${getPluginHash(plugin)}`,
        items: newItems.length > 0 ? newItems : undefined,
      });
      actualKeys.add(key);
    });

    this.removeMissingItems(this.mainButtonItems, plugin.name, actualKeys);
  };

  deactivateMainButtonItems = (plugin: TPlugin) => {
    if (!plugin) return;

    this.removeMissingItems(this.mainButtonItems, plugin.name, new Set());
  };

  updateProfileMenuItems = (name: string) => {
    const plugin = this.plugins.find((p) => p.name === name);

    if (!plugin || !plugin.enabled) return;

    const items: Map<string, IProfileMenuItem> | undefined =
      plugin.getProfileMenuItems?.();

    if (!items) return;

    const userRole = this.getUserRole();
    const device = this.getCurrentDevice();

    const actualKeys = new Set<string>();

    Array.from(items).forEach(([key, value]) => {
      const correctUserType = matchesUserRole(value.usersType, userRole);

      const correctDevice = value.devices
        ? value.devices.includes(device)
        : true;

      if (!correctUserType || !correctDevice) return;

      const onClick = async () => {
        if (!value.onClick) return;

        const message = await value.onClick();

        this.dispatchMessage({ message, pluginName: plugin.name });
      };

      this.profileMenuItems.set(key, {
        ...value,
        onClick,
        pluginName: plugin.name,
        icon: `${plugin.iconUrl}/assets/${value.icon}?hash=${getPluginHash(plugin)}`,
      });
      actualKeys.add(key);
    });

    this.removeMissingItems(this.profileMenuItems, plugin.name, actualKeys);
  };

  deactivateProfileMenuItems = (plugin: TPlugin) => {
    if (!plugin) return;

    this.removeMissingItems(this.profileMenuItems, plugin.name, new Set());
  };

  updateEventListenerItems = (name: string) => {
    const plugin = this.plugins.find((p) => p.name === name);

    if (!plugin || !plugin.enabled) return;

    const items: Map<string, IEventListenerItem> | undefined =
      plugin.getEventListenerItems?.();

    if (!items) return;

    const userRole = this.getUserRole();
    const device = this.getCurrentDevice();

    const actualKeys = new Set<string>();

    Array.from(items).forEach(([key, value]) => {
      const correctUserType = matchesUserRole(value.usersTypes, userRole);

      const correctDevice = value.devices
        ? value.devices.includes(device)
        : true;

      if (!correctUserType || !correctDevice) return;
      const eventHandler = async () => {
        if (!value.eventHandler) return;

        const message = await value.eventHandler();

        this.dispatchMessage({ message, pluginName: plugin.name });
      };

      this.eventListenerItems.set(key, {
        ...value,
        eventHandler,
        pluginName: plugin.name,
      });
      actualKeys.add(key);
    });

    this.removeMissingItems(this.eventListenerItems, plugin.name, actualKeys);
  };

  deactivateEventListenerItems = (plugin: TPlugin) => {
    if (!plugin) return;

    this.removeMissingItems(this.eventListenerItems, plugin.name, new Set());
  };

  updateFileItems = (name: string) => {
    const plugin = this.plugins.find((p) => p.name === name);

    if (!plugin || !plugin.enabled) return;

    const items: Map<string, IFileItem> | undefined = plugin.getFileItems?.();

    if (!items) return;

    const userRole = this.getUserRole();

    const actualKeys = new Set<string>();

    Array.from(items).forEach(([key, value]) => {
      const correctUserType = matchesUserRole(value.usersType, userRole);

      if (!correctUserType) return;

      const fileIcon = value.fileRowIcon
        ? `${plugin.iconUrl}/assets/${value.fileRowIcon}?hash=${getPluginHash(plugin)}`
        : undefined;
      const fileIconTile = value.fileTileIcon
        ? `${plugin.iconUrl}/assets/${value.fileTileIcon}?hash=${getPluginHash(plugin)}`
        : fileIcon;

      const onClick = async (item: TFile) => {
        const device = this.getCurrentDevice();
        const correctDevice = value.devices
          ? value.devices.includes(device)
          : true;

        const { security } = this.selectedFolderStore;

        const correctSecurity = value.security
          ? value.security.every(
              (sKey) => security?.[sKey as keyof typeof security],
            )
          : true;

        const correctFileSecurity = value.fileSecurity
          ? value.fileSecurity.every(
              (sKey) => item.security[sKey as keyof typeof item.security],
            )
          : true;

        if (
          !value.onClick ||
          !correctDevice ||
          !correctSecurity ||
          !correctFileSecurity
        )
          return;

        const message = await value.onClick(item);

        this.dispatchMessage({ message, pluginName: plugin.name });
      };

      this.fileItems.set(key, {
        ...value,
        onClick,
        fileIcon,
        fileIconTile,
        pluginName: plugin.name,
      });
      actualKeys.add(key);
    });

    this.removeMissingItems(this.fileItems, plugin.name, actualKeys);
  };

  deactivateFileItems = (plugin: TPlugin) => {
    if (!plugin) return;

    this.removeMissingItems(this.fileItems, plugin.name, new Set());
  };

  initPostMessagePlugin = (plugin: TPlugin) => {
    const callback = (message: IPostMessageCallbackMessage) => {
      this.dispatchMessage({ message, pluginName: plugin.name });
    };

    plugin.setPostMessageCallback?.(callback);
  };

  updateArticleButtonItems = async (name: string) => {
    const plugin = this.plugins.find((p) => p.name === name);

    if (!plugin || !plugin.enabled) return;

    const items: Map<string, IArticleButtonItem> | undefined =
      plugin.getArticleButtonItems && plugin.getArticleButtonItems();

    if (!items) return;

    const userRole = this.getUserRole();
    const device = this.getCurrentDevice();

    const actualKeys = new Set<string>();

    for (const [key, value] of Array.from(items)) {
      const correctUserType = matchesUserRole(value.usersTypes, userRole);

      const correctDevice = value.devices
        ? value.devices.includes(device)
        : true;

      if (!correctUserType || !correctDevice) continue;

      this.articleButtonItems.set(key, {
        ...value,
        pluginName: plugin.name,
      });
      actualKeys.add(key);
    }

    this.removeMissingItems(this.articleButtonItems, plugin.name, actualKeys);
  };

  updateArticleNavigationItems = async (name: string) => {
    const plugin = this.plugins.find((p) => p.name === name);

    if (!plugin || !plugin.enabled) return;

    const items: Map<string, IArticleNavigationItem> | undefined =
      plugin.getArticleNavigationItems && plugin.getArticleNavigationItems();

    if (!items) return;

    const userRole = this.getUserRole();
    const device = this.getCurrentDevice();
    const { user } = this.userStore;

    const actualItems = new Map<string, IArticleNavigationItemClient>();

    const isShown = (value: IArticleNavigationItem) =>
      matchesUserRole(value.usersTypes, userRole) &&
      (value.devices ? value.devices.includes(device) : true) &&
      matchesUserAccess(value, user);

    const toClientItem = (
      { items: _subItems, ...value }: IArticleNavigationItem,
      parentKey?: string,
    ): IArticleNavigationItemClient => ({
      ...value,
      icon: `${plugin.iconUrl}/assets/${value.icon}?hash=${getPluginHash(plugin)}`,
      pluginName: plugin.name,
      parentKey,
      dashboardCard: value.dashboardCard && {
        ...value.dashboardCard,
        description: value.dashboardCard.description ?? plugin.descriptionLocale,
      },
      developerToolsCard: value.developerToolsCard && {
        ...value.developerToolsCard,
        description:
          value.developerToolsCard.description ?? plugin.descriptionLocale,
      },
    });

    for (const [key, value] of Array.from(items)) {
      if (!isShown(value)) continue;

      actualItems.set(key, toClientItem(value));

      for (const subItem of Array.isArray(value.items) ? value.items : []) {
        if (
          typeof subItem?.key !== "string" ||
          items.has(subItem.key) ||
          actualItems.has(subItem.key) ||
          !isShown(subItem)
        )
          continue;

        actualItems.set(
          subItem.key,
          toClientItem(
            {
              ...subItem,
              appears:
                subItem.appears?.filter((section) =>
                  appearsInSection(value.appears, section),
                ) ?? value.appears,
            },
            key,
          ),
        );
      }
    }

    this.removeMissingItems(this.articleNavigationItems, plugin.name, new Set());

    actualItems.forEach((value, key) => {
      this.articleNavigationItems.set(key, value);
    });
  };

  updateDashboardWidgetItems = (name: string) => {
    const plugin = this.plugins.find((p) => p.name === name);

    if (!plugin || !plugin.enabled) return;

    const items = plugin.getDashboardWidgetItems?.();

    if (!items) return;

    const userRole = this.getUserRole();
    const { user } = this.userStore;

    const actualItems = new Map<string, IDashboardWidgetItemClient>();

    items.forEach((item, key) => {
      if (
        !matchesUserRole(item.usersTypes, userRole) ||
        !matchesUserAccess(item, user)
      )
        return;

      actualItems.set(key, {
        ...item,
        title: item.title ?? plugin.nameLocale,
        pluginName: plugin.name,
      });
    });

    this.removeMissingItems(
      this.dashboardWidgetItems,
      plugin.name,
      new Set(actualItems.keys()),
    );

    actualItems.forEach((value, key) =>
      this.dashboardWidgetItems.set(key, value),
    );
  };

  updateArticleWidgetItem = (name: string) => {
    const plugin = this.plugins.find((p) => p.name === name);

    if (!plugin || !plugin.enabled) return;

    const item = plugin.getArticleWidgetItem?.();

    if (
      item &&
      matchesUserRole(item.usersTypes, this.getUserRole()) &&
      (!item.devices || item.devices.includes(this.getCurrentDevice())) &&
      matchesUserAccess(item, this.userStore.user)
    ) {
      this.articleWidgetItems.set(name, {
        ...item,
        icon: item.icon && this.getPluginIconUrl(name, item.icon),
        label: plugin.nameLocale,
        pluginName: name,
      });
    } else {
      this.articleWidgetItems.delete(name);
    }
  };

  updateProfileTabItems = (name: string) => {
    this.syncAccessFilteredItems(this.profileTabItems, name, (plugin) =>
      plugin.getProfileTabItems?.(),
    );
  };

  updateProfileFieldItems = (name: string) => {
    this.syncAccessFilteredItems(this.profileFieldItems, name, (plugin) =>
      plugin.getProfileFieldItems?.(),
    );
  };

  updateInfoPanelWidgetItems = (name: string) => {
    this.syncAccessFilteredItems(this.infoPanelWidgetItems, name, (plugin) =>
      plugin.getInfoPanelWidgetItems?.(),
    );
  };

  updateThemeItems = (name: string) => {
    const plugin = this.plugins.find((p) => p.name === name);

    if (!plugin || !plugin.enabled) return;

    const items = plugin.getThemeItems?.();

    if (!items) return;

    const actualItems = toThemeItems(name, items);

    this.removeMissingItems(this.themeItems, name, new Set(actualItems.keys()));

    actualItems.forEach((value, key) => {
      if (!isEqual(this.themeItems.get(key), value)) this.themeItems.set(key, value);
    });
  };

  updateSettingsTabItems = (name: string) => {
    this.syncAccessFilteredItems(this.settingsTabItems, name, (plugin) =>
      plugin.personal ? undefined : plugin.getSettingsTabItems?.(),
    );
  };

  updateArticleBadgeItems = (name: string) => {
    this.syncAccessFilteredItems(this.articleBadgeItems, name, (plugin) =>
      plugin.getArticleBadgeItems?.(),
    );
  };

  updateItemBadgeItems = (name: string) => {
    this.syncAccessFilteredItems(this.itemBadgeItems, name, (plugin) =>
      plugin.getItemBadgeItems?.(),
    );
  };

  updateFilesSelectorItems = (name: string) => {
    this.syncAccessFilteredItems(this.filesSelectorItems, name, (plugin) =>
      plugin.getFilesSelectorItems?.(),
    );
  };

  private syncAccessFilteredItems = <
    T extends
      | IProfileTabItemClient
      | IProfileFieldItemClient
      | IInfoPanelWidgetItemClient
      | ISettingsTabItemClient
      | IArticleBadgeItemClient
      | IItemBadgeItemClient
      | IFilesSelectorItemClient,
  >(
    target: Map<string, T>,
    name: string,
    getItems: (plugin: TPlugin) => Map<string, Omit<T, "pluginName">> | undefined,
  ) => {
    const plugin = this.plugins.find((p) => p.name === name);

    if (!plugin || !plugin.enabled) return;

    const items = getItems(plugin);

    if (!items) return;

    const userRole = this.getUserRole();
    const device = this.getCurrentDevice();
    const { user } = this.userStore;

    const actualItems = new Map<string, T>();

    items.forEach((item, key) => {
      if (
        matchesUserRole(item.usersTypes, userRole) &&
        (!item.devices || item.devices.includes(device)) &&
        matchesUserAccess(item, user)
      ) {
        actualItems.set(key, { ...item, pluginName: name } as T);
      }
    });

    this.removeMissingItems(target, name, new Set(actualItems.keys()));

    actualItems.forEach((value, key) => target.set(key, value));
  };

  deactivateDashboardWidgetItems = (plugin: TPlugin) => {
    if (!plugin) return;

    this.removeMissingItems(this.dashboardWidgetItems, plugin.name, new Set());
  };

  deactivateProfileTabItems = (plugin: TPlugin) => {
    if (!plugin) return;

    this.removeMissingItems(this.profileTabItems, plugin.name, new Set());
  };

  deactivateProfileFieldItems = (plugin: TPlugin) => {
    if (!plugin) return;

    this.removeMissingItems(this.profileFieldItems, plugin.name, new Set());
  };

  deactivateThemeItems = (plugin: TPlugin) => {
    if (!plugin) return;

    this.removeMissingItems(this.themeItems, plugin.name, new Set());
  };

  deactivateArticleNavigationItems = (plugin: TPlugin) => {
    if (!plugin) return;

    Array.from(this.articleNavigationItems).forEach(([key, value]) => {
      if (value.pluginName === plugin.name) {
        this.articleNavigationItems.delete(key);
      }
    });
  };

  deactivateArticleButtonItems = (plugin: TPlugin) => {
    if (!plugin) return;

    this.removeMissingItems(this.articleButtonItems, plugin.name, new Set());
  };

  get pluginList() {
    return this.plugins;
  }

  get enabledPluginList() {
    return this.plugins.filter((p) => p.enabled);
  }

  get systemPluginList() {
    return this.plugins.filter((p) => p.system);
  }

  get contextMenuItemsList() {
    const items: { key: string; value: IContextMenuItemClient }[] = Array.from(
      this.contextMenuItems,
      ([key, value]) => {
        return { key, value: { ...value } };
      },
    );

    if (items.length > 0) {
      // items.sort((a, b) => a.value.position < b.value.position);

      return items;
    }

    return null;
  }

  get infoPanelItemsList() {
    const items = Array.from(this.infoPanelItems, ([key, value]) => {
      return { key, value: { ...value } };
    });

    return items;
  }

  get profileMenuItemsList() {
    const items = listByPluginName(this.profileMenuItems);

    return items.length > 0 ? items : null;
  }

  get mainButtonItemsList() {
    const items = Array.from(this.mainButtonItems, ([key, value]) => {
      return {
        key,
        value: {
          ...value,
        },
      };
    });

    if (items.length > 0) {
      // items.sort((a, b) => a.value.position < b.value.position);

      return items;
    }

    return null;
  }

  get eventListenerItemsList() {
    const items = Array.from(this.eventListenerItems, ([key, value]) => {
      return {
        key,
        value: {
          ...value,
        },
      };
    });

    if (items.length > 0) {
      return items;
    }

    return null;
  }

  /**
   * The enabled plugin item that opens `.md` files, or null: Markdown is
   * edited and created only through it (see helpers/plugins/markdown).
   */
  get markdownFileItem() {
    if (!this.settingsStore.enablePlugins) return null;

    return this.fileItems.get(MARKDOWN_EXTENSION) ?? null;
  }

  get isMarkdownEditorAvailable() {
    return !!this.markdownFileItem;
  }

  /** Opens a `.md` file in the Markdown plugin, for editing when allowed. */
  openMarkdownFile = (file: TFile) => this.markdownFileItem?.onClick(file);

  get fileItemsList() {
    const items = Array.from(this.fileItems, ([key, value]) => {
      return {
        key,
        value: {
          ...value,
        },
      };
    });

    if (items.length > 0) {
      return items;
    }

    return null;
  }

  get articleButtonItemsList() {
    const items = Array.from(this.articleButtonItems, ([key, value]) => {
      return {
        key,
        value: {
          ...value,
        },
      };
    });

    if (items.length > 0) {
      return items;
    }

    return null;
  }

  closeReactPluginModal = (): void => {
    this.reactPluginModalState = null;
  };

  buildReactPluginRuntime = (
    pluginName: string,
    currentFile: TCurrentFile | null,
    user: TUser | null,
    currentContact: TCurrentContact | null = null,
  ): PluginRuntime => {
    // Bare redraw requests: the plugin has already mutated its own item, and the
    // message only tells the portal to re-read the collection.
    const redraw = (action: Actions) => () =>
      this.dispatchMessage({ message: { actions: [action] }, pluginName });

    return {
      currentFile,
      currentContact,
      currentUser: user ? toCurrentUser(user) : null,
      actions: {
        showToast: (props) =>
          this.dispatchMessage({
            message: { actions: [Actions.showToast], toastProps: [props] },
            pluginName,
          }),
        showModal: (props) =>
          this.dispatchMessage({
            message: {
              actions: [Actions.showModal],
              modalDialogProps: props,
            },
            pluginName,
            currentFile,
            currentContact,
          }),
        closeModal: () =>
          this.dispatchMessage({
            message: { actions: [Actions.closeModal] },
            pluginName,
          }),
        showSelector: (props: TSelector) =>
          this.dispatchMessage({
            message: { actions: [Actions.showSelector], selectorProps: props },
            pluginName,
          }),
        updateSelector: (props: TSelector) =>
          this.dispatchMessage({
            message: {
              actions: [Actions.updateSelector],
              selectorProps: props,
            },
            pluginName,
          }),
        closeSelector: () =>
          this.dispatchMessage({
            message: { actions: [Actions.closeSelector] },
            pluginName,
          }),
        navigate: (path: string) =>
          this.dispatchMessage({
            message: { actions: [Actions.navigate], navigatePath: path },
            pluginName,
          }),
        openInfoPanel: (tab) =>
          this.dispatchMessage({
            message: { actions: [Actions.openInfoPanel], infoPanelTab: tab },
            pluginName,
          }),
        showCreateDialog: (props) =>
          this.dispatchMessage({
            message: {
              actions: [Actions.showCreateDialogModal],
              createDialogProps: props,
            },
            pluginName,
          }),
        showMediaViewer: (props: IMediaViewer) =>
          this.dispatchMessage({
            message: {
              actions: [Actions.showMediaViewer],
              mediaViewerProps: props,
            },
            pluginName,
          }),
        closeMediaViewer: () =>
          this.dispatchMessage({
            message: { actions: [Actions.closeMediaViewer] },
            pluginName,
          }),
        showHtmlInFrame: (props: IHtmlFrame) =>
          this.dispatchMessage({
            message: {
              actions: [Actions.showHtmlInFrame],
              htmlFrameProps: props,
            },
            pluginName,
          }),
        updateMediaViewer: (props: IMediaViewer) =>
          this.dispatchMessage({
            message: {
              actions: [Actions.updateMediaViewer],
              mediaViewerProps: props,
            },
            pluginName,
          }),
        addFloatingOperationsButton: (props: IFloatingOperationsButton) =>
          this.dispatchMessage({
            message: {
              actions: [Actions.addFloatingOperationsButton],
              floatingOperationsButtonProps: props,
            },
            pluginName,
          }),
        removeFloatingOperationsButton: (id: string) =>
          this.dispatchMessage({
            message: {
              actions: [Actions.removeFloatingOperationsButton],
              floatingOperationsButtonPropsId: id,
            },
            pluginName,
          }),
        updateFloatingOperationsButton: (props: IFloatingOperationsButton) =>
          this.dispatchMessage({
            message: {
              actions: [Actions.updateFloatingOperationsButton],
              floatingOperationsButtonProps: props,
            },
            pluginName,
          }),
        showNotificationCard: (props: INotificationCard) =>
          this.dispatchMessage({
            message: {
              actions: [Actions.showNotificationCard],
              notificationCardProps: props,
            },
            pluginName,
          }),
        closeNotificationCard: (id: string) =>
          this.dispatchMessage({
            message: {
              actions: [Actions.closeNotificationCard],
              notificationCardId: id,
            },
            pluginName,
          }),
        updateContextMenuItems: redraw(Actions.updateContextMenuItems),
        updateInfoPanelItems: redraw(Actions.updateInfoPanelItems),
        updateMainButtonItems: redraw(Actions.updateMainButtonItems),
        updateProfileMenuItems: redraw(Actions.updateProfileMenuItems),
        updateFileItems: redraw(Actions.updateFileItems),
        updateEventListenerItems: redraw(Actions.updateEventListenerItems),
        updateArticleButtonItems: redraw(Actions.updateArticleButtonItems),
        updateArticleNavigationItems: redraw(
          Actions.updateArticleNavigationItems,
        ),
        updateDashboardWidgetItems: redraw(Actions.updateDashboardWidgetItems),
        updateArticleWidgetItem: redraw(Actions.updateArticleWidgetItem),
        updateProfileTabItems: redraw(Actions.updateProfileTabItems),
        updateProfileFieldItems: redraw(Actions.updateProfileFieldItems),
        updateInfoPanelWidgetItems: redraw(Actions.updateInfoPanelWidgetItems),
        updateSettingsTabItems: redraw(Actions.updateSettingsTabItems),
        updateArticleBadgeItems: redraw(Actions.updateArticleBadgeItems),
        updateItemBadgeItems: redraw(Actions.updateItemBadgeItems),
        updateFilesSelectorItems: redraw(Actions.updateFilesSelectorItems),
      },
      api: pluginApi,
      settings: {
        load: () => {
          const entry = this.plugins.find((p) => p.name === pluginName);
          if (!entry?.settings) return null;
          try {
            return JSON.parse(entry.settings);
          } catch {
            return null;
          }
        },
        save: async (data: Record<string, unknown>) => {
          const entry = this.plugins.find((p) => p.name === pluginName);
          if (!entry) return;
          const settingsStr = JSON.stringify(data);
          await api.plugins.updatePlugin(
            pluginName,
            entry.enabled,
            settingsStr,
            entry.personal,
          );
          runInAction(() => {
            entry.settings = settingsStr;
          });
          entry.setAdminPluginSettingsValue?.(settingsStr);

          this.updatePluginStatus(pluginName);
        },
        setSaveButton: (props: ButtonGroup) => {
          this.setReactSettingsSaveButtonState(pluginName, props);
        },
      },
    };
  };

  private loadModulePlugin = async (
    plugin: TAPIPlugin,
  ): Promise<Partial<TPlugin>> => {
    const res = await fetch(plugin.url);
    if (!res.ok) {
      throw new PluginLoadError({
        kind: "http",
        status: res.status,
        url: plugin.url,
      });
    }

    const rawCode = await res.text();

    const { rewritePluginImports } =
      await import("../helpers/plugins/react/shim");

    const code = rewritePluginImports(rawCode);
    const blob = new Blob([code], { type: "application/javascript" });
    const blobUrl = URL.createObjectURL(blob);

    let mod: { default?: Partial<TPlugin> };
    try {
      mod = await import(/* @vite-ignore */ blobUrl);
    } finally {
      URL.revokeObjectURL(blobUrl);
    }

    const exported = mod?.default;
    if (!exported) throw new PluginLoadError({ kind: "no-default-export" });

    return exported;
  };

  initLoadedModulePlugin = async (
    plugin: TAPIPlugin,
    exported: Partial<TPlugin>,
    callback?: (plugin: TPlugin) => void,
  ): Promise<TPlugin> => {
    const scopes =
      typeof plugin.scopes === "string"
        ? (plugin.scopes.split(",") as PluginScopes[])
        : plugin.scopes;

    const newPlugin = Object.assign(exported as TPlugin, {
      ...plugin,
      nameLocaleMap: plugin.nameLocale,
      descriptionLocaleMap: plugin.descriptionLocale,
      nameLocale: plugin.name,
      descriptionLocale: plugin.description,
      scopes,
      iconUrl: getPluginUrl(plugin.url, ""),
      compatible: this.checkPluginCompatibility(plugin.minDocSpaceVersion),
    });

    try {
      const storedPlugin = await this.runPluginInit(
        newPlugin,
        plugin.settings || null,
      );

      callback?.(storedPlugin);

      return storedPlugin;
    } catch (e) {
      console.error(
        `[Plugin: ${plugin.name}] Plugin initialization failed:`,
        e,
      );

      this.setInitError(plugin.name, toPluginError(e), plugin.personal);

      throw e;
    }
  };

  initModulePlugin = async (
    plugin: TAPIPlugin,
    callback?: (plugin: TPlugin) => void,
  ): Promise<void> => {
    if (!plugin.enabled) {
      this.installUnloadedPlugin(plugin);
      return;
    }

    this.unloadedPlugins.delete(
      getPluginLoadKey(plugin.name, plugin.personal),
    );

    let exported: Partial<TPlugin>;

    try {
      exported = await this.loadModulePlugin(plugin);
    } catch (e) {
      console.error(
        `[Plugin: ${plugin.name}] Failed to load module plugin:`,
        e,
      );

      this.installBrokenPlugin(plugin, toPluginError(e));
      return;
    }

    await this.initLoadedModulePlugin(plugin, exported, callback);
  };

  get articleNavigationItemsList() {
    const items = listByPluginName(this.articleNavigationItems);

    if (items.length > 0) {
      return items;
    }

    return null;
  }

  get dashboardWidgetItemsList() {
    return listByPluginName(this.dashboardWidgetItems);
  }

  get articleWidgetItemsList() {
    return listByPluginName(this.articleWidgetItems);
  }

  get profileTabItemsList() {
    return listByPluginName(this.profileTabItems);
  }

  get profileFieldItemsList() {
    return listByPluginName(this.profileFieldItems);
  }

  get infoPanelWidgetItemsList() {
    return listByPluginName(this.infoPanelWidgetItems);
  }

  get themeItemsList() {
    return listByPluginName(this.themeItems);
  }

  get portalThemeItemsList() {
    return this.themeItemsList.filter(({ value }) =>
      this.plugins.some((p) => p.name === value.pluginName && !p.personal),
    );
  }

  get settingsTabItemsList() {
    return listByPluginName(this.settingsTabItems);
  }

  get articleBadgeItemsList() {
    return listByPluginName(this.articleBadgeItems).map(({ value }) => value);
  }

  get itemBadgeItemsList() {
    return listByPluginName(this.itemBadgeItems).map(({ value }) => value);
  }

  get filesSelectorItemsList() {
    return listByPluginName(this.filesSelectorItems).map(({ value }) => value);
  }
}

export default PluginStore;
