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

import type { TCreatedBy } from "@docspace/shared/types";
import type { TModuleEvents } from "./react/socket";
import type {
  TFile,
  TFileSecurity,
  TFolderSecurity,
} from "@docspace/shared/api/files/types";
import type { TRoomSecurity } from "@docspace/shared/api/rooms/types";

// Import types from SDK
import type {
  IBox,
  IContextMenuItem,
  IEventListenerItem,
  IFileItem,
  IInfoPanelItem,
  IInfoPanelSubMenu,
  IMainButtonItem,
  IProfileMenuItem,
  IArticleButtonItem,
  IArticleNavigationItem,
  IDashboardWidgetItem,
  IArticleWidgetItem,
  IProfileTabItem,
  IProfileFieldItem,
  IInfoPanelWidgetItem,
  IArticleBadgeItem,
  IItemBadgeItem,
  IFilesSelectorItem,
  IThemeItem,
  ISettingsTabItem,
  ISettings,
  IMessage,
  IPostMessage,
  IFrame,
  IImage,
  ICreateDialog,
  IModalDialog,
  IContextMenuPlugin,
  IEventListenerPlugin,
  IFilePlugin,
  IInfoPanelPlugin,
  IMainButtonPlugin,
  IProfileMenuPlugin,
  IArticleButtonPlugin,
  IArticleNavigationPlugin,
  IDashboardWidgetPlugin,
  IArticleWidgetPlugin,
  IProfileTabPlugin,
  IProfileFieldPlugin,
  IInfoPanelWidgetPlugin,
  IArticleBadgePlugin,
  IItemBadgePlugin,
  IFilesSelectorPlugin,
  IThemePlugin,
  ISettingsTabPlugin,
  IPlugin,
  IApiPlugin,
  ISettingsPlugin,
  ButtonGroup,
  IFloatingOperationsButton,
  INotificationCard,
  IPostMessageCallbackMessage,
  IPostMessagePlugin,
  IMediaViewer,
  RoomsType as PluginRoomsType,
} from "@onlyoffice/docspace-plugin-sdk";

import type {
  TCurrentContact,
  TCurrentFile,
} from "@onlyoffice/docspace-plugin-sdk/react";

import type PluginStore from "SRC_DIR/store/PluginStore";

import type {
  PluginContactType,
  PluginDevices,
  PluginFileType,
  PluginScopes,
  PluginUserRole,
} from "./enums";

// Re-export SDK types for backward compatibility
export type {
  ISettings,
  IMessage,
  IPostMessageCallbackMessage,
  IPostMessage,
  IFrame,
  IImage,
  ICreateDialog,
  IModalDialog,
  ButtonGroup as TButtonGroup,
};

// items
export type {
  IContextMenuItem,
  IEventListenerItem,
  IFileItem,
  IInfoPanelItem,
  IMainButtonItem,
  IProfileMenuItem,
  IArticleButtonItem,
  IArticleNavigationItem,
  IDashboardWidgetItem,
};

//Extended client-side types
export interface IFloatingOperationsButtonClient
  extends IFloatingOperationsButton {
  pluginName: string;
}

export interface INotificationCardClient extends INotificationCard {
  pluginName: string;
}

type TModalDialogEventListener = NonNullable<
  IModalDialog["eventListeners"]
>[number];

export interface IModalDialogClient
  extends Omit<IModalDialog, "eventListeners"> {
  pluginName: string;
  eventListeners?: (Omit<TModalDialogEventListener, "onAction"> & {
    onAction: (
      event: Event,
    ) => Promise<IMessage> | Promise<void> | IMessage | void;
  })[];
}

export interface IContextMenuItemClient
  extends Omit<IContextMenuItem, "onClick"> {
  pluginName: string;
  items?: Omit<IContextMenuItemClient, "items">[];
  onClick?: (
    id: number | string,
  ) => Promise<IMessage> | Promise<void> | IMessage | void;
}

export interface IMainButtonItemClient extends IMainButtonItem {
  pluginName: string;
  items?: Omit<IMainButtonItemClient, "items">[];
}

export interface IProfileMenuItemClient extends IProfileMenuItem {
  pluginName: string;
}

export interface IEventListenerItemClient extends IEventListenerItem {
  pluginName: string;
}

interface IInfoPanelItemSubMenuClient
  extends Omit<IInfoPanelSubMenu, "onClick"> {
  onClick: (id: number) => Promise<IMessage | void>;
}

export interface IInfoPanelItemClient extends Omit<IInfoPanelItem, "subMenu"> {
  subMenu: IInfoPanelItemSubMenuClient;
  pluginName: string;
}

export interface IFileItemClient extends Omit<IFileItem, "onClick"> {
  onClick: (item: TFile) => Promise<IMessage> | Promise<void> | void | IMessage;
  fileIcon?: string;
  fileIconTile?: string;
  pluginName: string;
}

export interface IArticleButtonItemClient extends IArticleButtonItem {
  pluginName: string;
}

export interface IArticleNavigationItemClient
  extends Omit<IArticleNavigationItem, "component" | "items"> {
  pluginName: string;
  /**
   * React section, optional on the client side: plugins built against the
   * pre-React SDK describe their section with the IBox fields below.
   */
  component?: IArticleNavigationItem["component"];
  /**
   * IBox-based section and its loader. The React SDK no longer declares them,
   * so they are typed on the client side while both plugin generations are
   * supported.
   */
  section?: IBox;
  onLoad?: () => Promise<{ section: IBox }>;
  parentKey?: string;
}

export interface IDashboardWidgetItemClient
  extends Required<Pick<IDashboardWidgetItem, "title">>,
    Omit<IDashboardWidgetItem, "title"> {
  pluginName: string;
}

export interface IArticleWidgetItemClient extends IArticleWidgetItem {
  pluginName: string;
  label: string;
}

export interface IProfileTabItemClient extends IProfileTabItem {
  pluginName: string;
}

export interface IThemeItemClient extends IThemeItem {
  pluginName: string;
  variant: string;
}

export interface IProfileFieldItemClient extends IProfileFieldItem {
  pluginName: string;
}

export interface IInfoPanelWidgetItemClient extends IInfoPanelWidgetItem {
  pluginName: string;
}

export interface ISettingsTabItemClient extends ISettingsTabItem {
  pluginName: string;
}

export interface IArticleBadgeItemClient extends IArticleBadgeItem {
  pluginName: string;
}

export interface IItemBadgeItemClient extends IItemBadgeItem {
  pluginName: string;
}

export interface IFilesSelectorItemClient extends IFilesSelectorItem {
  pluginName: string;
}

export interface IMediaViewerClient extends IMediaViewer {
  pluginName: string;
}

export interface IContextMenuItemValidation {
  type?: PluginFileType;
  /** Set for the menu of a person or a group in Contacts, where `type` is not. */
  contactType?: PluginContactType;
  fileExst?: string | null;
  userRole?: PluginUserRole;
  device?: PluginDevices;
  security?:
    | TRoomSecurity
    | TFolderSecurity
    | Partial<TRoomSecurity & TFolderSecurity>
    | null;
  itemSecurity?:
    | TFileSecurity
    | TRoomSecurity
    | TFolderSecurity
    | Partial<TFileSecurity & TRoomSecurity & TFolderSecurity>;
  itemId?: number | string;
  roomType?: PluginRoomsType;
}

// Client-specific window interface
export interface IframeWindow extends Window {
  Plugins: { [key: string]: TPlugin };
}

export type TPluginError =
  | { kind: "script"; url: string }
  | { kind: "unregistered"; pluginName: string }
  | { kind: "http"; status: number; url: string }
  | { kind: "no-default-export" }
  | {
      kind: "unresolved-imports";
      sdkRoot?: string;
      missing: string[];
      provided: string[];
    }
  | { kind: "thrown"; message: string };

export type TPlugin = {
  name: string;
  /**
   * Receives the portal's socket for integration-module events, bound to this plugin. Not in the SDK typings
   * yet; a portal without the feature never calls it, which is how a plugin detects it.
   */
  setModuleEvents?: (events: TModuleEvents) => void;
  nameLocaleMap?: { [key: string]: string };
  version: string;
  minDocSpaceVersion?: string;
  description: string;
  descriptionLocaleMap?: { [key: string]: string };
  nameLocale: string;
  descriptionLocale: string;
  compatible: boolean;
  license: string;
  author: string;
  homePage: string;
  pluginName: string;
  scopes: PluginScopes | PluginScopes[];
  image: string;
  createBy: TCreatedBy;
  createOn: Date;
  enabled: boolean;
  system: boolean;
  personal?: boolean;
  url: string;
  cssUrl?: string;
  cspDomains?: string;
  settings: string;
  iconUrl: string;
  loadError?: TPluginError;
  initError?: TPluginError;
  setLanguage?: (locale: string) => void;
  getLanguage?: () => string;
} & IPlugin &
  Partial<IApiPlugin> &
  Partial<IContextMenuPlugin> &
  Partial<IEventListenerPlugin> &
  Partial<IFilePlugin> &
  Partial<IInfoPanelPlugin> &
  Partial<IMainButtonPlugin> &
  Partial<IProfileMenuPlugin> &
  Partial<ISettingsPlugin> &
  Partial<IPostMessagePlugin> &
  Partial<IArticleButtonPlugin> &
  Partial<IArticleNavigationPlugin> &
  Partial<IDashboardWidgetPlugin> &
  Partial<IArticleWidgetPlugin> &
  Partial<IProfileTabPlugin> &
  Partial<IProfileFieldPlugin> &
  Partial<IInfoPanelWidgetPlugin> &
  Partial<IThemePlugin> &
  Partial<ISettingsTabPlugin> &
  Partial<IArticleBadgePlugin> &
  Partial<IItemBadgePlugin> &
  Partial<IFilesSelectorPlugin>;

export interface TMessageActionsParams {
  message: IMessage;
  pluginName: string;
  setElementProps?: (props: NonNullable<IMessage["newProps"]>) => void;
  updatePropsContext?: (
    contextProps: NonNullable<IMessage["contextProps"]>,
  ) => void;
  updateCreateDialogProps?: (
    props: NonNullable<IMessage["createDialogProps"]>,
  ) => void;
  setSettingsPluginDialogVisible?: PluginStore["setSettingsPluginDialogVisible"];
  updatePluginStatus?: PluginStore["updatePluginStatus"];
  setPluginDialogVisible?: PluginStore["setPluginDialogVisible"];
  setPluginDialogProps?: PluginStore["setPluginDialogProps"];
  setPluginSelectorVisible?: PluginStore["setPluginSelectorVisible"];
  setPluginSelectorProps?: PluginStore["setPluginSelectorProps"];
  addPluginFloatingOperations?: PluginStore["addPluginFloatingOperations"];
  removePluginFloatingOperations?: PluginStore["removePluginFloatingOperations"];
  updatePluginFloatingOperations?: PluginStore["updatePluginFloatingOperations"];
  showNotificationCard?: PluginStore["showNotificationCard"];
  closeNotificationCard?: PluginStore["closeNotificationCard"];
  updateContextMenuItems?: PluginStore["updateContextMenuItems"];
  updateInfoPanelItems?: PluginStore["updateInfoPanelItems"];
  updateMainButtonItems?: PluginStore["updateMainButtonItems"];
  updateProfileMenuItems?: PluginStore["updateProfileMenuItems"];
  updateEventListenerItems?: PluginStore["updateEventListenerItems"];
  updateArticleButtonItems?: PluginStore["updateArticleButtonItems"];
  updateArticleNavigationItems?: PluginStore["updateArticleNavigationItems"];
  updateDashboardWidgetItems?: PluginStore["updateDashboardWidgetItems"];
  updateArticleWidgetItem?: PluginStore["updateArticleWidgetItem"];
  updateProfileTabItems?: PluginStore["updateProfileTabItems"];
  updateProfileFieldItems?: PluginStore["updateProfileFieldItems"];
  updateInfoPanelWidgetItems?: PluginStore["updateInfoPanelWidgetItems"];
  updateSettingsTabItems?: PluginStore["updateSettingsTabItems"];
  updateArticleBadgeItems?: PluginStore["updateArticleBadgeItems"];
  updateItemBadgeItems?: PluginStore["updateItemBadgeItems"];
  updateFilesSelectorItems?: PluginStore["updateFilesSelectorItems"];
  closeMobileArticle?: PluginStore["closeMobileArticle"];
  updateFileItems?: PluginStore["updateFileItems"];
  updatePlugin?: PluginStore["updatePlugin"];
  setPluginMediaViewerVisible?: PluginStore["setPluginMediaViewerVisible"];
  setPluginMediaViewerProps?: PluginStore["setPluginMediaViewerProps"];
  setReactPluginModalState?: PluginStore["setReactPluginModalState"];
  reactPluginCurrentFile?: TCurrentFile | null;
  reactPluginCurrentContact?: TCurrentContact | null;
}
