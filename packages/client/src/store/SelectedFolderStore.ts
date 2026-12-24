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

import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
// From the leaves, not the folder's barrel: that one re-exports the component.
import {
  applyTagChangeToRoomTags,
  isSharedTagChange,
} from "@docspace/shared/components/tag-management/TagManagement.utils";
import type { TagChange } from "@docspace/shared/components/tag-management/TagManagement.types";
import SocketHelper, {
  SocketCommands,
} from "@onlyoffice/apps-ui-kit/utils/socket";
import {
  FolderType,
  RoomsType,
  ShareAccessRights,
  VectorizationStatus,
} from "@docspace/shared/enums";
import type {
  NonFunctionProperties,
  NonFunctionPropertyNames,
  Nullable,
  TAvailableShareRights,
  TCreatedBy,
  TPathParts,
  // TTranslation,
} from "@docspace/shared/types";
import {
  TFolder,
  TFolderSecurity,
  TShareSettings,
} from "@docspace/shared/api/files/types";
import {
  TAiSummary,
  TRoom,
  TRoomLifetime,
  TRoomSecurity,
  TWatermark,
} from "@docspace/shared/api/rooms/types";
import type { TLogo } from "@onlyoffice/apps-ui-kit/types";

import { setDocumentTitle } from "../helpers/utils";

export type TNavigationPath = {
  id: number | string;
  title: string;
  isRoom: boolean;
  /** Optional: FilesStore builds path entries for plain folders where the
   * fetched info has no roomType. */
  roomType?: RoomsType;
  isRootRoom: boolean;
  /** Optional: only resolved for the room level (idx 1) in FilesStore. */
  shared?: boolean;
  quotaLimit?: number;
  usedSpace?: number;
  private?: boolean;
  /** Set by FilesStore.fetchFiles for external (shared-with-me) rooms. */
  external?: boolean;
  /** Set by FilesStore.fetchFiles for the room-templates root entry. */
  isRootTemplates?: boolean;
  /** Set by the .js FilesStore for template folders; read by
   * FilesActionsStore.moveToRoomsPage. */
  isTemplatesFolder?: boolean;
};

type ExcludeTypes = SettingsStore | CallableFunction;

export type TSelectedFolder = NonFunctionProperties<
  SelectedFolderStore,
  ExcludeTypes
>;

export type TSetSelectedFolder = {
  [
    key in NonFunctionPropertyNames<SelectedFolderStore, ExcludeTypes>
  ]?: TSelectedFolder[key];
};

class SelectedFolderStore {
  // Rooms/agents listings store TRoom entries here (FilesStore.fetchRooms /
  // fetchAgents pass data.folders through setSelectedFolder).
  folders: (TFolder | TRoom)[] | null = null;

  parentId = 0;

  filesCount = 0;

  private countedCreatedFileIds = new Set<number | string>();

  foldersCount = 0;

  isShareable = false;

  new = 0;

  id: number | string | null = null;

  title: string = "";

  access: ShareAccessRights | null = null;

  shared = false;

  // The files API returns ISO strings; some callers set Date objects.
  created: Date | string | null = null;

  createdBy: TCreatedBy | null = null;

  updated: Date | string | null = null;

  updatedBy: TCreatedBy | null = null;

  ownedBy: TCreatedBy | null = null;

  sharedBy: TCreatedBy | null = null;

  rootFolderType: FolderType | null = null;

  pathParts: TPathParts[] = [];

  navigationPath: TNavigationPath[] = [];

  providerItem: Nullable<boolean> = null;

  providerKey: Nullable<string> = null;

  providerId: Nullable<number> = null;

  roomType: RoomsType | null = null;

  pinned = false;

  isRoom = false;

  isTemplate = false;

  isArchive = false;

  logo: TLogo | null = null;

  tags: string[] = [];

  rootFolderId: number = 0;

  // The Partial variant covers FilesStore's merged AI room/sub-folder
  // security view-model.
  security:
    | TFolderSecurity
    | TRoomSecurity
    | Partial<TFolderSecurity & TRoomSecurity>
    | null = null;

  type: Nullable<FolderType> = null;

  inRoom = false;

  isFolder = true;

  mute = false;

  private = false;

  canShare = false;

  indexing = false;

  parentRoomType: Nullable<FolderType> = null;

  lifetime: TRoomLifetime | null = null;

  watermark: TWatermark | null = null;

  denyDownload: boolean | undefined;

  usedSpace: number | undefined;

  quotaLimit: number | undefined;

  isCustomQuota: boolean | undefined;

  changeDocumentsTabs = false;

  order: Nullable<string> = null;

  external: boolean = false;

  passwordProtected: boolean = false;

  rootRoomType: Nullable<RoomsType> = null;

  rootRoomId: number | string = "";

  shareSettings: TShareSettings | null = null;

  availableShareRights: Nullable<TAvailableShareRights> = null;

  parentShared: boolean = false;

  sendFormToExternalDB: boolean = false;

  saveFormAsXLSX: boolean = false;

  originalFormId: Nullable<number> = null;

  vectorizationStatus: VectorizationStatus | null = null;

  /** The websites of an open knowledge base; null for any other folder. */
  websitesCount: number | null = null;

  aiSummary: TAiSummary | undefined;

  constructor(protected settingsStore: SettingsStore) {
    makeAutoObservable(this);
  }

  // The room the user is standing in keeps its own tags here, beside the copy
  // in the rooms list, so a tag bound from inside the room has to reach both.
  // A rename or a removal names no room and reaches this one like any other -
  // if it carries the tag, which the helper decides.
  applyTagChange = (change: TagChange) => {
    if (!isSharedTagChange(change) && String(change.roomId) !== String(this.id))
      return;

    const next = applyTagChangeToRoomTags(this.tags, change);

    if (next !== this.tags) this.tags = next;
  };

  getSelectedFolder: () => TSelectedFolder = () => {
    return {
      folders: this.folders,
      parentId: this.parentId,
      filesCount: this.filesCount,
      foldersCount: this.foldersCount,
      isShareable: this.isShareable,
      new: this.new,
      id: this.id,
      title: this.title,
      access: this.access,
      shared: this.shared,
      created: this.created,
      createdBy: this.createdBy,
      updated: this.updated,
      updatedBy: this.updatedBy,
      rootFolderType: this.rootFolderType,
      pathParts: this.pathParts,
      navigationPath: this.navigationPath,
      providerItem: this.providerItem,
      providerKey: this.providerKey,
      providerId: this.providerId,
      roomType: this.roomType,
      pinned: this.pinned,
      isRoom: this.isRoom,
      isTemplate: this.isTemplate,
      logo: this.logo,
      tags: this.tags,
      rootFolderId: this.rootFolderId,
      security: this.security,
      inRoom: this.inRoom,
      isFolder: this.isFolder,
      mute: this.mute,
      private: this.private,
      canShare: this.canShare,
      isArchive: this.isArchive,
      type: this.type,
      isRootFolder: this.isRootFolder,
      parentRoomType: this.parentRoomType,
      lifetime: this.lifetime,
      indexing: this.indexing,
      denyDownload: this.denyDownload,
      usedSpace: this.usedSpace,
      quotaLimit: this.quotaLimit,
      isCustomQuota: this.isCustomQuota,
      order: this.order,
      watermark: this.watermark,
      passwordProtected: this.passwordProtected,
      external: this.external,
      changeDocumentsTabs: this.changeDocumentsTabs,
      isIndexedFolder: this.isIndexedFolder,
      rootRoomType: this.rootRoomType,
      rootRoomId: this.rootRoomId,
      shareSettings: this.shareSettings,
      availableShareRights: this.availableShareRights,
      parentShared: this.parentShared,
      ownedBy: this.ownedBy,
      sharedBy: this.sharedBy,
      isThirdPartyStorage: this.isThirdPartyStorage,
      aiHubRoomKind: this.aiHubRoomKind,
      isRoomStorageQuotaExceeded: this.isRoomStorageQuotaExceeded,
      roomUsedSpace: this.roomUsedSpace,
      roomQuotaLimit: this.roomQuotaLimit,
      sendFormToExternalDB: this.sendFormToExternalDB,
      saveFormAsXLSX: this.saveFormAsXLSX,
      originalFormId: this.originalFormId,
      vectorizationStatus: this.vectorizationStatus,
      websitesCount: this.websitesCount,
      aiSummary: this.aiSummary,
    };
  };

  get isIndexedFolder() {
    return !!(this.indexing || this.order);
  }

  get isRootFolder() {
    return (
      this.id === this.rootFolderId ||
      (this.pathParts && this.pathParts.length <= 1)
    );
  }

  toDefault = () => {
    this.folders = null;
    this.parentId = 0;
    this.filesCount = 0;
    this.countedCreatedFileIds = new Set();
    this.foldersCount = 0;
    this.isShareable = false;
    this.new = 0;
    this.id = 0;
    this.title = "";
    this.access = null;
    this.shared = false;
    this.created = null;
    this.createdBy = null;
    this.updated = null;
    this.updatedBy = null;
    this.rootFolderType = null;
    this.pathParts = [];
    this.navigationPath = [];
    this.providerItem = null;
    this.providerKey = null;
    this.providerId = null;
    this.roomType = null;
    this.pinned = false;
    this.isRoom = false;
    this.isTemplate = false;
    this.logo = null;
    this.tags = [];
    this.rootFolderId = 0;
    this.security = null;
    this.type = null;
    this.inRoom = false;
    this.private = false;
    this.parentRoomType = null;
    this.lifetime = null;
    this.indexing = false;
    this.denyDownload = false;
    this.usedSpace = undefined;
    this.quotaLimit = undefined;
    this.isCustomQuota = undefined;
    this.order = null;
    this.watermark = null;
    this.passwordProtected = false;
    this.external = false;
    this.rootRoomType = null;
    this.rootRoomId = "";
    this.shareSettings = null;
    this.availableShareRights = null;
    this.parentShared = false;
    this.ownedBy = null;
    this.sharedBy = null;
    this.sendFormToExternalDB = false;
    this.saveFormAsXLSX = false;
    this.originalFormId = null;
    this.vectorizationStatus = null;
    this.websitesCount = null;
    this.aiSummary = undefined;
  };

  setFilesCount = (filesCount: number) => {
    this.filesCount = filesCount;
  };

  // An uploaded file reaches the folder twice - through the upload finish and
  // through the socket "create" event - in either order, so each id may raise
  // the count only once until the folder is loaded again.
  countFileCreated = (fileId: number | string) => {
    if (this.countedCreatedFileIds.has(fileId)) return;

    this.countedCreatedFileIds.add(fileId);
    this.filesCount += 1;
  };

  // A file restored from the trash or moved back keeps its id, so it has to
  // be countable again once it is gone.
  countFileDeleted = (fileId: number | string) => {
    this.countedCreatedFileIds.delete(fileId);
    this.filesCount -= 1;
  };

  setWebsitesCount = (websitesCount: number | null) => {
    this.websitesCount = websitesCount;
  };

  /** A website was added to the open knowledge base, or some were deleted. */
  changeWebsitesCount = (delta: number) => {
    if (this.websitesCount === null) return;

    this.websitesCount = Math.max(this.websitesCount + delta, 0);
  };

  setFoldersCount = (foldersCount: number) => {
    this.foldersCount = foldersCount;
  };

  setParentId = (parentId: number) => {
    this.parentId = parentId;
  };

  setRoomType = (roomType: RoomsType) => {
    this.roomType = roomType;
  };

  setCreatedBy = (createdBy: TCreatedBy) => {
    this.createdBy = createdBy;
  };

  setNavigationPath = (navigationPath: TNavigationPath[]) => {
    this.navigationPath = navigationPath;
  };

  setShared = (shared: boolean) => {
    this.shared = shared;
  };

  setChangeDocumentsTabs = (changeDocumentsTabs: boolean) => {
    this.changeDocumentsTabs = changeDocumentsTabs;
  };

  setSecurity = (security: TFolderSecurity | TRoomSecurity) => {
    this.security = security;
  };

  setAccess = (access: ShareAccessRights) => {
    this.access = access;
  };

  updateEditedSelectedRoom: (selectedFolder: TSetSelectedFolder) => void = (
    selectedFolder,
  ) => {
    Object.entries(selectedFolder).forEach(([key, item]) => {
      if (key in this) {
        // @ts-expect-error its always be good
        this[key] = item;
      }
    });
  };

  setInRoom = (inRoom: boolean) => {
    this.inRoom = inRoom;
  };

  // addDefaultLogoPaths = () => {
  //   const cachebreaker = new Date().getTime();
  //   this.logo = {
  //     small: `/storage/room_logos/root/${this.id}_small.png?${cachebreaker}`,
  //     medium: `/storage/room_logos/root/${this.id}_medium.png?${cachebreaker}`,
  //     large: `/storage/room_logos/root/${this.id}_large.png?${cachebreaker}`,
  //     original: `/storage/room_logos/root/${this.id}_original.png?${cachebreaker}`,
  //   };
  // };

  // removeLogoPaths = () => {
  //   this.logo = {
  //     small: "",
  //     medium: "",
  //     large: "",
  //     original: "",
  //   };
  // };

  // updateLogoPathsCacheBreaker = () => {
  //   if (!this.logo?.original) return;

  //   const cachebreaker = new Date().getTime();
  //   this.logo = {
  //     small: `${this.logo.small.split("?")[0]}?${cachebreaker}`,
  //     medium: `${this.logo.medium.split("?")[0]}?${cachebreaker}`,
  //     large: `${this.logo.large.split("?")[0]}?${cachebreaker}`,
  //     original: `${this.logo.original.split("?")[0]}?${cachebreaker}`,
  //   };
  // };

  updateNavigationPath = (navigationPath: TNavigationPath[]) => {
    this.navigationPath = navigationPath;
  };

  setSelectedFolder: (selectedFolder: TSetSelectedFolder | null) => void = (
    selectedFolder,
  ) => {
    const currentId = this.id;
    const isCurrentRecent = this.rootFolderType === FolderType.Recent;
    const isNewRecent = selectedFolder?.rootFolderType === FolderType.Recent;
    const navPath = [{ id: currentId }, ...this.navigationPath];

    this.toDefault();

    const socketUnsub = selectedFolder
      ? navPath.filter((p, index) => {
          return (
            !selectedFolder?.navigationPath?.some((np) => np.id === p.id) &&
            !selectedFolder?.folders?.some((np) => np.id === p.id) &&
            SocketHelper?.socketSubscribers.has(`DIR-${p.id}`) &&
            selectedFolder?.id !== p.id &&
            index !== navPath.length - 1
          );
        })
      : navPath.filter((p, index) => index !== navPath.length - 1);

    // if (
    //   currentId !== null &&
    //   SocketHelper?.socketSubscribers.has(`DIR-${currentId}`) &&
    //   !selectedFolder?.navigationPath?.some((np) => np.id === currentId) &&
    //   !selectedFolder?.folders?.some((np) => np.id === currentId) &&
    //   !isRoot
    // ) {
    //   socketUnsub.push({
    //     id: currentId,
    //   } as TNavigationPath);
    // }

    const socketSub = selectedFolder
      ? (selectedFolder.navigationPath
          ?.map((p) => `DIR-${p.id}`)
          .filter((p) => !SocketHelper?.socketSubscribers.has(p)) ?? [])
      : [];

    if (
      selectedFolder &&
      !SocketHelper?.socketSubscribers.has(`DIR-${selectedFolder.id}`)
    )
      socketSub.push(`DIR-${selectedFolder.id}`);

    if (socketUnsub.length > 0) {
      SocketHelper?.emit(SocketCommands.Unsubscribe, {
        roomParts: socketUnsub.map((p) => `DIR-${p.id}`),
        individual: true,
      });
    }

    if (isCurrentRecent && !isNewRecent) {
      SocketHelper?.emit(SocketCommands.Unsubscribe, {
        roomParts: `DIR-${currentId}`,
        individual: true,
      });
    }

    if (socketSub.length > 0) {
      SocketHelper?.emit(SocketCommands.Subscribe, {
        roomParts: socketSub,
        individual: true,
      });
    }

    if (selectedFolder) {
      const selectedFolderItems = Object.keys(selectedFolder);

      if (!selectedFolderItems.includes("roomType")) this.roomType = null;

      setDocumentTitle(selectedFolder.title);

      Object.entries(selectedFolder).forEach(([key, item]) => {
        if (key in this) {
          // @ts-expect-error its always be good
          this[key] = item;
        }
      });

      this.setChangeDocumentsTabs(false);
    }
  };

  get roomQuotaLimit() {
    const { navigationPath } = this;
    return navigationPath.length >= 2
      ? navigationPath[navigationPath.length - 2].quotaLimit
      : this.quotaLimit;
  }

  get roomUsedSpace() {
    const { navigationPath } = this;
    return navigationPath.length >= 2
      ? navigationPath[navigationPath.length - 2].usedSpace
      : this.usedSpace;
  }

  get isThirdPartyStorage() {
    return !!(this.providerItem || this.providerKey);
  }

  /**
   * The AI section room the folder is in, by its room type or, for a folder
   * inside it, by the parent's folder type: its storage warning names it.
   */
  get aiHubRoomKind(): "skillSet" | "knowledgeBase" | "agent" | null {
    if (this.rootFolderType !== FolderType.AiHub) return null;

    if (
      this.roomType === RoomsType.InstructionsRoom ||
      this.parentRoomType === FolderType.InstructionsRoom
    )
      return "skillSet";

    if (
      this.roomType === RoomsType.KnowledgeRoom ||
      this.parentRoomType === FolderType.KnowledgeRoom
    )
      return "knowledgeBase";

    // An agent takes its storage quota from the same AI Chat setting.
    if (
      this.roomType === RoomsType.AiProjectRoom ||
      this.parentRoomType === FolderType.AiProjectRoom
    )
      return "agent";

    return null;
  }

  get isRoomStorageQuotaExceeded() {
    // A skill set, a knowledge base and an agent have a storage quota as a
    // room does (the AI Chat quota setting).
    if (this.rootFolderType !== FolderType.Rooms && !this.aiHubRoomKind)
      return false;

    if (this.isThirdPartyStorage) return false;

    const { roomQuotaLimit, roomUsedSpace } = this;

    if (roomQuotaLimit === undefined || roomQuotaLimit === -1) return false;

    if (roomUsedSpace === undefined) return false;

    return roomUsedSpace >= roomQuotaLimit;
  }
}

export default SelectedFolderStore;

