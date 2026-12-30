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

import { FolderType } from "@docspace/shared/enums";
import { getAgentRights, type TAgentRightsSource } from "../agentRights";
import {
  isFile as isFileUtil,
  isRoom as isRoomUtil,
} from "@docspace/shared/utils/typeGuards";
import { isMetadataSupported } from "@docspace/shared/utils/metadata";
import type { TRoom } from "@docspace/shared/api/rooms/types";
import type { TFile, TFolder } from "@docspace/shared/api/files/types";
import type { TCurrentContact } from "@onlyoffice/docspace-plugin-sdk/react";

import { PluginFileType } from "SRC_DIR/helpers/plugins/enums";
import type {
  IInfoPanelItemClient,
  IInfoPanelWidgetItemClient,
} from "SRC_DIR/helpers/plugins/types";
import { pluginRoomTypes } from "SRC_DIR/helpers/plugins/react/utils";
import type { InfoPanelViewType } from "SRC_DIR/store/InfoPanelStore";
import { isAgent } from "SRC_DIR/helpers/aiWorkspace";

import { InfoPanelView } from "./index";

type TItem = TRoom | TFolder | TFile;

type TSelection = TItem | null | TItem[];

type TPluginItem = { key: string; value: IInfoPanelItemClient };

type TPluginWidget = { key: string; value: IInfoPanelWidgetItemClient };

type TPluginInfoPanelFilters = Pick<
  IInfoPanelItemClient,
  "filesType" | "filesExsts" | "roomType" | "itemSecurity" | "itemId"
>;

const isRoomTemplate = (selection: TItem) =>
  "rootFolderType" in selection &&
  selection.rootFolderType === FolderType.RoomTemplates;

const isPrivateSelection = (selection: TItem) =>
  ("private" in selection && selection.private === true) ||
  ("encrypted" in selection && selection.encrypted === true);

/**
 * Whether a plugin's info panel entry, a tab or a widget, is meant for this
 * file, folder or room: by the rights, ids, room types and file types it lists.
 */
export function matchesPluginInfoPanelSelection(
  filters: TPluginInfoPanelFilters,
  selection: TItem,
): boolean {
  const security = selection.security as
    | Partial<Record<string, boolean>>
    | undefined;

  if (
    filters.itemSecurity &&
    !filters.itemSecurity.every((key) => security?.[key])
  )
    return false;

  // A plugin may list a numeric id as a string.
  if (
    filters.itemId &&
    !filters.itemId.some((id) => String(id) === String(selection.id))
  )
    return false;

  if (isRoomUtil(selection)) {
    const roomType = pluginRoomTypes[selection.roomType];

    if (filters.roomType && !(roomType && filters.roomType.includes(roomType)))
      return false;

    return !filters.filesType || filters.filesType.includes(PluginFileType.room);
  }

  if (!filters.filesType) return true;

  const isFileSelection = isFileUtil(selection);

  const viewAccessibility =
    isFileSelection && "viewAccessibility" in selection
      ? selection.viewAccessibility
      : null;

  const isImage =
    !!viewAccessibility &&
    !viewAccessibility.MediaView &&
    viewAccessibility.ImageView;

  const isVideo =
    !!viewAccessibility &&
    viewAccessibility.MediaView &&
    !viewAccessibility.ImageView;

  if (isImage && filters.filesType.includes(PluginFileType.image)) return true;

  if (isVideo && filters.filesType.includes(PluginFileType.video)) return true;

  if (isFileSelection && filters.filesType.includes(PluginFileType.file)) {
    const fileExst = "fileExst" in selection ? (selection.fileExst ?? "") : "";

    return !filters.filesExsts || filters.filesExsts.includes(fileExst);
  }

  return !isFileSelection && filters.filesType.includes(PluginFileType.folder);
}

const widgetTabs: string[] = [
  InfoPanelView.infoMembers,
  InfoPanelView.infoHistory,
  InfoPanelView.infoDetails,
  InfoPanelView.infoShare,
  InfoPanelView.infoMetadata,
];

export type TGetInfoPanelPluginWidgetsParams = {
  selection: TSelection;
  /** The tab open in the panel. */
  view: InfoPanelViewType;
  isTrash: boolean;
  /** TreeFoldersStore.isPrivacyFolder: the open folder is in a private room. */
  isPrivacyFolder: boolean;
  enablePlugins: boolean;
  infoPanelWidgetItemsList: TPluginWidget[];
};

/** The plugin widgets the info panel shows under the title of the selection. */
export function getInfoPanelPluginWidgets({
  selection,
  view,
  isTrash,
  isPrivacyFolder,
  enablePlugins,
  infoPanelWidgetItemsList,
}: TGetInfoPanelPluginWidgetsParams): TPluginWidget[] {
  if (!enablePlugins || !selection || Array.isArray(selection) || isTrash)
    return [];

  if (!widgetTabs.includes(view)) return [];

  if (isRoomTemplate(selection) || isAgent(selection)) return [];

  // Spec: private-rooms/room-membership, "AI and plugin actions withheld"
  if (isPrivateSelection(selection) || isPrivacyFolder) return [];

  return infoPanelWidgetItemsList.filter(
    (item) =>
      (item.value.filesType || !item.value.contactTypes) &&
      (!Array.isArray(item.value.tabs) ||
        item.value.tabs.includes(view)) &&
      matchesPluginInfoPanelSelection(item.value, selection),
  );
}

/** The plugin widgets the info panel shows under the name of a person or a group in Contacts. */
export function getContactPluginWidgets(
  infoPanelWidgetItemsList: TPluginWidget[],
  { id, type }: TCurrentContact,
): TPluginWidget[] {
  return infoPanelWidgetItemsList.filter(
    ({ value }) =>
      value.contactTypes?.includes(type) &&
      (!value.itemId || value.itemId.some((itemId) => String(itemId) === id)),
  );
}

export type TGetAvailableInfoPanelTabsParams = {
  selection: TSelection;
  isTrash: boolean;
  // `undefined` is allowed because TreeFoldersStore.isRecentFolder is
  // `boolean | undefined`; the flag is only used for truthiness checks.
  isRecentFolder: boolean | undefined;
  /** TreeFoldersStore.isPrivacyFolder: the open folder is in a private room. */
  isPrivacyFolder: boolean;
  /**
   * The user manages the external links of the private room the selection
   * is in (`canManagePrivateLinks` of its room).
   */
  canManagePrivateLinks?: boolean;
  enablePlugins: boolean;
  infoPanelItemsList: TPluginItem[];
  /** The id of the agent whose page (its chat) is open: that agent gets the Content tab. */
  aiChatProjectId?: number | null;
  /**
   * A template of the Agents list's Templates tab is selected: the panel
   * shows it instead of the selection, which is the list's own folder there.
   */
  isAiTemplate?: boolean;
};

/**
 * Whether the caller may list, re-role and remove the members of an agent:
 * the right the server gives the owner and Agent managers to change the
 * room's members (`EditAccess`, the right "Share agent" goes by), held as
 * a member. A DocSpace admin who is not one is offered no member changes.
 *
 * It is the `share` right of `getAgentRights`.
 *
 * Spec: ai-agent-access, "What an Agent manager is offered"
 */
export const canManageAgentMembers = (selection: object): boolean => {
  const agent = selection as TAgentRightsSource;
  // A selection that does not say whether the caller is in the agent (no
  // `inRoom`) is one the caller opened as a member.
  return getAgentRights({ ...agent, inRoom: agent.inRoom !== false }).share;
};

export type TInfoPanelTabsResult = {
  tabs: InfoPanelViewType[];
  useRoomsView: boolean;
};

/**
 * Returns the ordered list of valid tab IDs for the current Info Panel context
 * and whether roomsView (true) or fileView (false) should be used as the raw
 * preferred tab. Callers validate the stored view against tabs[]:
 *   const raw = useRoomsView ? roomsView : fileView;
 *   const currentView = tabs.includes(raw) ? raw : tabs[0];
 */
export function getAvailableInfoPanelTabs({
  selection,
  isTrash,
  isRecentFolder,
  isPrivacyFolder,
  canManagePrivateLinks = false,
  enablePlugins,
  infoPanelItemsList,
  aiChatProjectId,
  isAiTemplate,
}: TGetAvailableInfoPanelTabsParams): TInfoPanelTabsResult {
  const detailsOnly: TInfoPanelTabsResult = {
    tabs: [InfoPanelView.infoDetails],
    useRoomsView: false,
  };

  // A template of an agent: what it is and what it brings, as an agent has.
  if (isAiTemplate)
    return {
      tabs: [InfoPanelView.infoDetails, InfoPanelView.infoContext],
      useRoomsView: true,
    };

  if (!selection || Array.isArray(selection)) return detailsOnly;

  if (isTrash) return detailsOnly;

  if (isRoomTemplate(selection)) {
    return {
      tabs: [InfoPanelView.infoMembers, InfoPanelView.infoDetails],
      useRoomsView: true,
    };
  }

  // An agent (an AI project): its details and what it draws on. The server
  // marks no room as one, so the room type decides for a selection of the
  // list or of the agent's page. On the agent's own page, where its chat is
  // open, the files of the conversation on screen follow. Those who may
  // change its members (the owner and Agent managers) get them last, on
  // the room's members list, where they are re-roled and removed.
  if (isAgent(selection)) {
    const tabs: InfoPanelViewType[] = [
      InfoPanelView.infoDetails,
      InfoPanelView.infoContext,
    ];
    if (aiChatProjectId != null && Number(selection.id) === aiChatProjectId)
      tabs.push(InfoPanelView.infoContent);
    if (canManageAgentMembers(selection)) tabs.push(InfoPanelView.infoMembers);
    return { tabs, useRoomsView: true };
  }

  const isRoomsType =
    !isRecentFolder &&
    isRoomUtil(selection) &&
    "rootFolderType" in selection &&
    (selection.rootFolderType === FolderType.Rooms ||
      selection.rootFolderType === FolderType.Archive ||
      selection.rootFolderType === FolderType.AiHub);

  const useRoomsView = isRoomsType;

  const tabs: InfoPanelViewType[] = [];

  const isPrivateItem = isPrivateSelection(selection);

  if (useRoomsView) {
    tabs.push(InfoPanelView.infoMembers);
  } else if (
    !isRoomUtil(selection) &&
    // Spec: private-rooms/room-membership, "Share tab hidden for private items":
    // an item of a private room reports no right to share, and its links are
    // for those who manage the links of the room.
    (isPrivateItem || isPrivacyFolder
      ? canManagePrivateLinks
      : "canShare" in selection && selection.canShare) &&
    // No external links to files in the AI rooms (the server refuses them).
    !(
      "rootFolderType" in selection &&
      selection.rootFolderType === FolderType.AiHub
    )
  ) {
    tabs.push(InfoPanelView.infoShare);
  }

  tabs.push(InfoPanelView.infoHistory, InfoPanelView.infoDetails);

  // Nothing of the AI section (its rooms, their folders and files) has a
  // Metadata tab.
  const isInAiSection =
    "rootFolderType" in selection &&
    selection.rootFolderType === FolderType.AiHub;

  if (isMetadataSupported(selection) && !isInAiSection) {
    tabs.push(InfoPanelView.infoMetadata);
  }

  // Spec: private-rooms/room-membership, "AI and plugin actions withheld"
  const pluginsWithheld = isPrivateItem || isPrivacyFolder;

  if (enablePlugins && !pluginsWithheld) {
    for (const item of infoPanelItemsList) {
      if (matchesPluginInfoPanelSelection(item.value, selection))
        tabs.push(`info_plugin-${item.key}`);
    }
  }

  return { tabs, useRoomsView };
}
