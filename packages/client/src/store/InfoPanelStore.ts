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

import { makeAutoObservable, toJS } from "mobx";
import { getUserById } from "@docspace/shared/api/people";
import {
  getFolderLogReportStatus,
  startFolderLogReport,
} from "@docspace/shared/api/files";
import { combineUrl } from "@docspace/shared/utils/combineUrl";

import { FolderType, RoomsType } from "@docspace/shared/enums";
import Filter from "@docspace/shared/api/people/filter";
import { getTemplateAvailable } from "@docspace/shared/api/rooms";

import { UserStore } from "@docspace/shared/store/UserStore";
import { TUser } from "@docspace/shared/api/people/types";
import { TRoom } from "@docspace/shared/api/rooms/types";
import type { TLogo } from "@onlyoffice/apps-ui-kit/types";
import { Nullable, TCreatedBy } from "@docspace/shared/types";
import {
  TFile,
  TFolder,
  TFolderLogReportDateRange,
} from "@docspace/shared/api/files/types";
import { isFolder } from "@docspace/shared/utils/typeGuards";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";
import { getCookie } from "@onlyoffice/apps-ui-kit/utils/cookie";
import {
  getUserType,
  isPrivateRoomsRoute,
} from "@docspace/shared/utils/common";
import { LANGUAGE, SHARED_WITH_ME_PATH } from "@docspace/shared/constants";

import config from "PACKAGE_FILE";

import {
  showForcedInfoPanelLoader,
  InfoPanelView,
} from "SRC_DIR/helpers/info-panel";
import { infoPanelWidthStorage } from "SRC_DIR/helpers/info-panel/width";

import { getContactsView } from "../helpers/contacts";
import SelectedFolderStore from "./SelectedFolderStore";
import FilesSettingsStore from "./FilesSettingsStore";
import FilesStore from "./FilesStore";
import PeopleStore from "./contacts/PeopleStore";
import TreeFoldersStore from "./TreeFoldersStore";
import { isPluginPage } from "SRC_DIR/helpers/plugins/utils";
import { getFileIconKey } from "SRC_DIR/helpers/fileIconKey";
import { isSkillFile } from "@docspace/shared/utils/skillFile";
import DocumentBuilderReportStore, {
  ReportType,
} from "./DocumentBuilderReportStore";

export type InfoPanelViewType = InfoPanelView | `info_plugin-${string}`;

type TSelection =
  Nullable<TRoom | TFolder | TFile> | Array<TRoom | TFolder | TFile>;

class InfoPanelStore {
  isVisible = false;

  isMobileHidden = false;

  width = infoPanelWidthStorage.read();

  shownWidth = 0;

  roomsView: InfoPanelViewType = InfoPanelView.infoMembers;

  fileView: InfoPanelViewType = InfoPanelView.infoHistory;

  /**
   * The tab a skill (a skill file of a skill set) opens on: its Details,
   * until another tab is picked for a skill. Kept apart from `fileView`, so
   * a tab picked for a skill does not follow other files, nor theirs a skill.
   */
  skillView: InfoPanelViewType = InfoPanelView.infoDetails;

  /**
   * The tab an agent opens on: its Context, until another tab is picked for
   * an agent. Kept apart from `roomsView`, so a tab picked for an agent does
   * not follow the rooms, nor theirs an agent. Opening the panel puts it
   * back on Context.
   */
  agentView: InfoPanelViewType = InfoPanelView.infoContext;

  /**
   * The tab a skill set or a knowledge base opens on: its Details, kept
   * apart and put back as `agentView` is.
   */
  aiSourceRoomView: InfoPanelViewType = InfoPanelView.infoDetails;

  isScrollLocked = false;

  filesSettingsStore = {} as FilesSettingsStore;

  peopleStore = {} as PeopleStore;

  filesStore = {} as FilesStore;

  selectedFolderStore = {} as SelectedFolderStore;

  treeFoldersStore = {} as TreeFoldersStore;

  infoPanelRoom: Nullable<TRoom> = null;

  templateAvailableToEveryone = false;

  isMembersPanelUpdating = false;

  shareChanged = false;

  documentBuilderReportStore = {} as DocumentBuilderReportStore;

  constructor(public userStore: UserStore) {
    makeAutoObservable(this);
  }

  get isRoomHistoryReportBuilding() {
    return this.documentBuilderReportStore.isReportBuilding(
      ReportType.RoomHistory,
    );
  }

  getRoomHistoryReport = (
    folderId: number | string,
    dateRange?: TFolderLogReportDateRange,
  ) => {
    return this.documentBuilderReportStore.buildReport(ReportType.RoomHistory, {
      start: () => startFolderLogReport(folderId, dateRange),
      getStatus: () => getFolderLogReportStatus(folderId),
    });
  };

  setIsVisible = (visiable: boolean) => {
    const selectedFolderIsAgentOrFolderInAgent =
      this.selectedFolderStore?.parentRoomType ||
      this.selectedFolderStore?.roomType;

    const selectedFolderIsRoomOrFolderInRoom =
      this.selectedFolderStore &&
      !this.selectedFolderStore.isRootFolder &&
      this.selectedFolderStore?.parentRoomType;

    const archivedFolderIsRoomOrFolderInRoom =
      this.selectedFolderStore &&
      !this.selectedFolderStore.isRootFolder &&
      this.selectedFolderStore?.rootFolderType === FolderType.Archive;

    const isFolderOpenedThroughSectionHeader =
      (this.infoPanelSelection &&
        !Array.isArray(this.infoPanelSelection) &&
        this.infoPanelSelection.id === this.selectedFolderStore?.id) ||
      (this.infoPanelSelection &&
        Array.isArray(this.infoPanelSelection) &&
        this.infoPanelSelection.length === 0);

    // An agent keeps a tab of its own (`agentView`), which is put back on
    // Context below; its page is not opened on Members as a room is.
    const selectedFolderIsAgentPage =
      this.selectedFolderStore?.roomType === RoomsType.AiProjectRoom;

    if (
      !selectedFolderIsAgentPage &&
      (selectedFolderIsRoomOrFolderInRoom ||
        archivedFolderIsRoomOrFolderInRoom ||
        selectedFolderIsAgentOrFolderInAgent) &&
      isFolderOpenedThroughSectionHeader
    ) {
      this.setView(InfoPanelView.infoMembers);
    } else {
      this.setView(InfoPanelView.infoDetails);
    }

    // Whatever was picked for an agent, a skill set or a knowledge base
    // before, the panel opens them on their own first tab.
    this.agentView = InfoPanelView.infoContext;
    this.aiSourceRoomView = InfoPanelView.infoDetails;

    this.isVisible = visiable;
    this.isScrollLocked = false;
  };

  setWidth = (width: number) => {
    this.width = infoPanelWidthStorage.save(width);
  };

  setShownWidth = (width: number) => {
    this.shownWidth = width;
  };

  setTemplateAvailableToEveryone = (isAvailable: boolean) => {
    this.templateAvailableToEveryone = isAvailable;
  };

  setIsMembersPanelUpdating = (isMembersPanelUpdating: boolean) => {
    this.isMembersPanelUpdating = isMembersPanelUpdating;
  };

  updateInfoPanelMembers = async () => {
    if (
      !this.infoPanelRoomSelection ||
      this.currentRoomsView !== InfoPanelView.infoMembers
    ) {
      return;
    }

    const isTemplate =
      "isTemplate" in this.infoPanelRoomSelection &&
      this.infoPanelRoomSelection.isTemplate;

    if (isTemplate) {
      const templateAvailable = await getTemplateAvailable(
        Number(this.infoPanelRoomSelection.id),
      );
      this.setTemplateAvailableToEveryone(templateAvailable);
    }

    this.setIsMembersPanelUpdating(true);
  };

  openShareTab = () => {
    this.setView(InfoPanelView.infoShare);
    this.isVisible = true;
  };

  openMembersTab = () => {
    this.setView(InfoPanelView.infoMembers);
    this.isVisible = true;
  };

  openMetadataTab = () => {
    this.setView(InfoPanelView.infoMetadata);
    this.isVisible = true;
  };

  setInfoPanelRoom = (infoPanelRoom: Nullable<TRoom>, withCheck?: boolean) => {
    if (withCheck && infoPanelRoom?.id !== this.infoPanelRoom?.id) return;

    this.infoPanelRoom = infoPanelRoom;
  };

  refreshInfoPanel = () => {
    const selection = this.infoPanelSelection;

    if (!selection || Array.isArray(selection)) return;

    const isRoomSelection = "isRoom" in selection && Boolean(selection.isRoom);

    if (isRoomSelection) {
      if (
        this.currentRoomsView === InfoPanelView.infoMembers &&
        this.infoPanelRoomSelection?.id === selection.id
      ) {
        void this.updateInfoPanelMembers();
      }

      return;
    }

    if (this.isShareTabActive) {
      this.setShareChanged(true);
    }
  };

  openUser = async (user: TCreatedBy) => {
    if (user.id === this.userStore?.user?.id) {
      this.peopleStore.profileActionsStore.onProfileClick();
      return;
    }

    const fetchedUser: TUser = await getUserById(user.id);

    const path = [
      window.ClientConfig?.proxy?.url,
      config.homepage,
      fetchedUser.isVisitor ? "/accounts/guests" : "/accounts/people",
    ];

    const filter = Filter.getDefault();
    filter.page = 0;
    filter.search = fetchedUser.email;
    filter.selectUserId = fetchedUser.id;

    path.push(`filter?${filter.toUrlParams()}`);

    this.selectedFolderStore.setSelectedFolder(null);
    this.treeFoldersStore.setSelectedNode(["accounts"]);
    this.filesStore.resetSelections();

    const locale = getCookie(LANGUAGE) || "en";

    fetchedUser.registrationDate = getCorrectDate(
      locale,
      fetchedUser?.registrationDate || "",
    );

    const userRole = { role: getUserType(fetchedUser) };
    const stateUserItem = { ...fetchedUser, ...userRole };

    window.DocSpace.navigate(combineUrl(...path), {
      state: { user: toJS(stateUserItem) },
    });
  };

  getInfoPanelItemIcon = (
    item: TSelection,
    size: number,
  ): TLogo | string | undefined => {
    if (!item) return undefined;

    const isRoom = "isRoom" in item && item.isRoom;
    const roomType = "roomType" in item && item.roomType;

    const folderType = "type" in item && item.type;

    if ((isRoom || roomType) && "logo" in item)
      return item.logo?.cover ? item.logo : item.logo?.medium;

    if (isFolder(item))
      // type-only cast — `folderType` is
      // `false | FolderType | undefined` here and was passed to the untyped
      // .js store unchanged; getIconPathByFolderType falls back to the
      // default folder icon for non-FolderType values.
      return this.filesSettingsStore.getIconByFolderType(
        folderType as FolderType,
        size,
      );

    return this.filesSettingsStore.getIcon(
      size,
      getFileIconKey(item) || ".file",
    );
  };

  get infoPanelSelection(): TSelection {
    // FilesStore selection/bufferSelection are filesList
    // view-model items (TItem) and the fallback is a spread of the selected
    // folder store; the erased casts keep the old JS values while this
    // getter keeps its raw-entity TSelection facade.
    const selection = (this.filesStore.selection.length
      ? this.filesStore.selection.length === 1
        ? this.filesStore.selection[0]
        : this.filesStore.selection
      : (this.filesStore.bufferSelection ?? {
          ...this.selectedFolderStore,
        })) as unknown as TSelection;

    if (!selection) return null;

    if (Array.isArray(selection) && selection.length > 1) {
      return selection;
    }

    const icon = this.getInfoPanelItemIcon(selection, 32);

    return { ...selection, icon } as unknown as TSelection;
  }

  get infoPanelRoomSelection(): Nullable<TRoom> {
    if (
      this.infoPanelSelection &&
      !Array.isArray(this.infoPanelSelection) &&
      "isRoom" in this.infoPanelSelection &&
      this.infoPanelSelection.isRoom
    ) {
      return this.infoPanelSelection as TRoom;
    }

    return this.infoPanelRoom;
  }

  get historyWithFileList(): boolean {
    if (Array.isArray(this.infoPanelSelection) || !this.infoPanelSelection)
      return false;

    return (
      (("isRoom" in this.infoPanelSelection &&
        (this.infoPanelSelection.isRoom as boolean)) ||
        ("isFolder" in this.infoPanelSelection &&
          this.infoPanelSelection.isFolder)) ??
      false
    );
  }

  // Setters

  setIsMobileHidden = (mobileHidden: boolean) => {
    this.isMobileHidden = mobileHidden;
  };

  resetView = () => {
    this.roomsView = InfoPanelView.infoMembers;
    this.fileView = InfoPanelView.infoHistory;
    this.skillView = InfoPanelView.infoDetails;
    this.agentView = InfoPanelView.infoContext;
    this.aiSourceRoomView = InfoPanelView.infoDetails;
  };

  /**
   * Which room the panel shows keeps a tab of its own: an agent, or a skill
   * set or knowledge base; `null` for every other room and for files.
   */
  private get ownTabRoomKind(): "agent" | "aiSource" | null {
    const selection = this.infoPanelSelection;
    if (!selection || Array.isArray(selection)) return null;
    const { roomType } = selection as { roomType?: RoomsType };
    if (roomType === RoomsType.AiProjectRoom) return "agent";
    if (
      roomType === RoomsType.InstructionsRoom ||
      roomType === RoomsType.KnowledgeRoom
    )
      return "aiSource";
    return null;
  }

  /** The tab of a room as the panel shows it: an agent's or an AI source room's own, else `roomsView`. */
  get currentRoomsView(): InfoPanelViewType {
    if (this.ownTabRoomKind === "agent") return this.agentView;
    if (this.ownTabRoomKind === "aiSource") return this.aiSourceRoomView;
    return this.roomsView;
  }

  /** The panel shows a skill: a skill file of the selection or of the open skill set. */
  get isSkillSelected() {
    const selection = this.infoPanelSelection;
    if (!selection || Array.isArray(selection)) return false;
    return isSkillFile(selection as TFile, this.selectedFolderStore);
  }

  /** The tab of a file as the panel shows it: a skill's own, else `fileView`. */
  get currentFileView(): InfoPanelViewType {
    return this.isSkillSelected ? this.skillView : this.fileView;
  }

  setView = (view: InfoPanelViewType) => {
    if (this.isSkillSelected) {
      this.skillView = view;
      this.isScrollLocked = false;
      return;
    }
    // "Agent info" and its like name no tab: the room's own first one. A
    // room has Members where a file has Share, as below.
    const roomView =
      view === InfoPanelView.infoShare ? InfoPanelView.infoMembers : view;
    if (this.ownTabRoomKind === "agent") {
      this.agentView = roomView || InfoPanelView.infoContext;
      this.isScrollLocked = false;
      return;
    }
    if (this.ownTabRoomKind === "aiSource") {
      this.aiSourceRoomView = roomView || InfoPanelView.infoDetails;
      this.isScrollLocked = false;
      return;
    }
    this.roomsView =
      view === InfoPanelView.infoShare ? InfoPanelView.infoMembers : view;
    this.fileView =
      view === InfoPanelView.infoMembers ? InfoPanelView.infoShare : view;
    this.isScrollLocked = false;
  };

  setIsScrollLocked = (isScrollLocked: boolean) => {
    this.isScrollLocked = isScrollLocked;
  };

  // Routing helpers //

  getCanDisplay = () => {
    if (isPluginPage()) return false;

    const isFiles = this.getIsFiles();
    const isRooms = this.getIsRooms();
    const isForms = this.getIsForms();
    const isAccounts =
      this.peopleStore.usersStore.contactsTab !== false ||
      getContactsView(window.location) !== false;

    return isRooms || isFiles || isForms || isAccounts;
  };

  getIsForms = () => {
    const pathname = window.location.pathname.toLowerCase();
    return pathname.indexOf("forms") !== -1;
  };

  getIsFiles = () => {
    const pathname = window.location.pathname.toLowerCase();
    return (
      pathname.indexOf("files") !== -1 ||
      pathname.indexOf("personal") !== -1 ||
      pathname.indexOf("media") !== -1 ||
      pathname.indexOf("recent") !== -1 ||
      pathname.indexOf(SHARED_WITH_ME_PATH) !== -1
    );
  };

  getIsRooms = () => {
    const pathname = window.location.pathname.toLowerCase();
    return (
      (pathname.indexOf("rooms") !== -1 &&
        !(pathname.indexOf("personal") !== -1)) ||
      isPrivateRoomsRoute(pathname)
    );
  };

  getIsTrash = (givenPathName?: string) => {
    const pathname = givenPathName || window.location.pathname.toLowerCase();
    return pathname.indexOf("files/trash") !== -1;
  };

  // getPrimaryFileLink = async (file: TFile) => {
  //   if (!isFile(file)) return;

  //   const { getFileInfo } = this.filesStore;

  //   const res = ShareLinkService.getFilePrimaryLink(file);

  //   await getFileInfo(file.id);

  //   return res;
  // };

  // getPrimaryFolderLink = async (folder: TFolder) => {
  //   if (!isFolder(folder)) return;

  //   return ShareLinkService.getFolderPrimaryLink(folder);
  // };

  setShareChanged = (shareChanged: boolean) => {
    this.shareChanged = shareChanged;
  };

  showForcedInfoPanelLoader = (id: string | number) => {
    if (
      this.isShareTabActive &&
      !Array.isArray(this.infoPanelSelection) &&
      this.infoPanelSelection?.id === id
    ) {
      showForcedInfoPanelLoader();
    }
  };

  get isShareTabActive(): boolean {
    return (
      this.currentRoomsView === InfoPanelView.infoShare ||
      this.currentFileView === InfoPanelView.infoShare
    );
  }

  get isDetailsTabActive(): boolean {
    return (
      this.currentRoomsView === InfoPanelView.infoDetails ||
      this.currentFileView === InfoPanelView.infoDetails
    );
  }

  inRoom = (): boolean => {
    return (
      this.infoPanelSelection !== null &&
      "navigationPath" in this.infoPanelSelection &&
      !!this.infoPanelSelection.navigationPath
    );
  };
}

export default InfoPanelStore;
