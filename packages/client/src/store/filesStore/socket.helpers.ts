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

import { runInAction } from "mobx";
import api from "@docspace/shared/api";
import {
  AnalyticsEvents,
  FolderType,
  RoomPrivacyFilter,
  RoomSearchArea,
  RoomsType,
} from "@docspace/shared/enums";
import { getRoomsRequestScope } from "@docspace/shared/utils/rooms";
import {
  frameCallEvent,
  getCategoryType,
  getFileExtension,
  isPrivateRoomsRoute,
} from "@docspace/shared/utils/common";
import {
  CategoryType,
} from "@docspace/shared/constants";
import { getUserFilter } from "@docspace/shared/utils/userFilterUtils";
import { FILTER_DOCUMENTS } from "@docspace/shared/utils/filterConstants";
import { isRoom as isRoomUtil } from "@docspace/shared/utils/typeGuards";

import {
  getCategoryUrl,
  getCategoryTypeByFolderTypeInSection,
} from "SRC_DIR/helpers/utils";
import {
  refreshInfoPanel,
  setInfoPanelSelectedRoom,
} from "SRC_DIR/helpers/info-panel";
import {
  getAiWorkspaceListUrlOf,
  isRoomOfAiList,
} from "SRC_DIR/helpers/aiWorkspace";
import { showCreatedPDFFormDialog } from "SRC_DIR/components/dialogs/CreatedPDFFormDialog";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import i18n from "../../i18n";

import type { Nullable } from "@docspace/shared/types";
import type { TFile } from "@docspace/shared/api/files/types";
import type { TRoom } from "@docspace/shared/api/rooms/types";
import {
  toAiProject,
  type TAiProjectRoomDto,
} from "@docspace/shared/api/ai/projects";
import type { TPathParts } from "@docspace/shared/types";
import type { TOptSocket } from "@onlyoffice/apps-ui-kit/utils/socket";

import type { default as FilesStore } from "../FilesStore";

const { FilesFilter, RoomsFilter } = api;

// Socket / websocket event handlers extracted from FilesStore. Side-effectful
// actions (not computeds); moved verbatim into free functions over
// `self: FilesStore`. noImplicitThis guarantees the this->self rewrite.

export function onResolveNewFileImpl(
  self: FilesStore,
  { fileInfo }: { fileInfo?: TFile },
) {
  if (!fileInfo) return;

  // console.log("onResolveNewFiles", { fileInfo });

  if (self.files.findIndex((x) => x.id === fileInfo.id) > -1) return;

  if (
    self.selectedFolderStore.id !== fileInfo.folderId &&
    self.selectedFolderStore.rootFolderType !== FolderType.Recent &&
    self.selectedFolderStore.rootFolderType !== FolderType.Favorites
  )
    return;

  console.log("[WS] create new file", { fileInfo });

  const newFiles = [fileInfo, ...self.files];

  const newFilter = self.filter;
  newFilter.total += 1;

  runInAction(() => {
    self.setFilter(newFilter);
    self.setFiles(newFiles);
  });

  self.debouncefetchTreeFolders();
}

export async function wsModifyFolderCreateImpl(
  self: FilesStore,
  opt?: TOptSocket,
) {
  if (opt?.type === "file" && opt?.id) {
    const foundIndex = self.getFileIndex(opt?.id);

    // several socket payload reads below keep the old
    // unchecked-crash behavior via erased casts / non-null assertions
    // (JSON.parse of possibly-undefined data, user possibly null).
    const file = JSON.parse(opt?.data as string);

    // An agent keeps the files of its conversations to itself and is listed
    // as empty: the uploader's own create-file of a chat attachment is not
    // an item, a count or a created file of the Files views.
    if (
      self.selectedFolderStore.roomType === RoomsType.AiProjectRoom &&
      self.selectedFolderStore.id === file.folderId
    )
      return;

    if (self.selectedFolderStore.id !== file.folderId) {
      const movedToIndex = self.getFolderIndex(file.folderId);
      const movedTo = movedToIndex > -1 ? self.folders[movedToIndex] : null;
      if (
        movedTo &&
        !("roomType" in movedTo && movedTo.roomType === RoomsType.AiProjectRoom)
      )
        movedTo.filesCount++;
      return;
    }

    // To update a file version
    if (foundIndex > -1) {
      if (
        self.files[foundIndex].version !== file.version ||
        self.files[foundIndex].versionGroup !== file.versionGroup
      ) {
        self.files[foundIndex].version = file.version;
        self.files[foundIndex].versionGroup = file.versionGroup;
      }

      const oldFile = self.files[foundIndex];
      const newFile = await self.getFileInfo(
        file.id,
        file.requestToken ?? oldFile.requestToken,
        true,
      ).catch(() => ({ ...oldFile, ...file }));

      const [fileItem] = self.getFilesListItems([newFile]);

      self.checkSelection(fileItem);
    }

    if (foundIndex > -1) return;

    window.dataLayer = window.dataLayer || [];

    window.dataLayer.push({
      event: AnalyticsEvents.FileCreated,
      id: file.id,
      parentId: file.folderId,
      file_type: getFileExtension(file.title).replace(".", ""),
    });

    self.selectedFolderStore.countFileCreated(file.id);

    setTimeout(() => {
      if (self.getFileIndex(file.id) > -1) {
        // console.log("Skip in timeout");
        return null;
      }

      self.createNewFilesQueue.enqueue((() => {
        if (self.getFileIndex(file.id) > -1) {
          // console.log("Skip in queue");
          return null;
        }

        return api.files
          .getFileInfo(file.id, file.requestToken)
          .then((fileInfo) => ({
            fileInfo,
          }));
      }) as unknown as () => Promise<unknown>);
    }, 300);
  } else if (opt?.type === "folder" && opt?.id) {
    const folder = opt.data ? JSON.parse(opt.data) : null;

    // A form room is listed in Forms, not in the Rooms folder it belongs to.
    const isFormRoom = folder?.roomType === RoomsType.FormRoom;
    // Nor is a private room: the Private list is open under a root of its
    // own, while the room reports the Rooms folder as its parent. Which of
    // the two lists takes the room is decided below, by its private setting.
    const isRoomOfOpenPrivateList = (parentId: number | string) =>
      !!folder?.roomType &&
      !!self.treeFoldersStore.isPrivateRoomsFolder &&
      self.treeFoldersStore.roomsFolderId == parentId;
    // The Agents, the Skill sets and the Knowledge bases are one folder, the
    // root of the AI Chat section, narrowed to a room type: a room created
    // there is listed only in the list of its own kind.
    const isRoomOfAnotherAiList =
      !!folder?.roomType &&
      self.selectedFolderStore.rootFolderType === FolderType.AiHub &&
      !isRoomOfAiList(folder.roomType, self.roomsFilter.type);
    const isInSelectedFolder = (parentId: number | string) => {
      if (isFormRoom) return self.treeFoldersStore.isFormsFolder;
      if (isRoomOfAnotherAiList) return false;
      return (
        self.selectedFolderStore.id == parentId ||
        isRoomOfOpenPrivateList(parentId)
      );
    };

    // A new agent, created in another tab or shared with the user, joins the
    // sidebar's Agents while there is room for it, whatever list is on screen.
    if (folder?.roomType === RoomsType.AiProjectRoom)
      self.treeFoldersStore.syncAiHubRootProject(
        toAiProject(folder as TAiProjectRoomDto),
      );

    // the parent folders are subscribed too, so a folder created in one of
    // them must not be counted here; a folder is counted where it is listed,
    // as its deletion is
    const countsHere = !folder || isInSelectedFolder(folder.parentId);
    const countIt = () =>
      self.selectedFolderStore.setFoldersCount(
        self.selectedFolderStore.foldersCount + 1,
      );
    // Spec: private-rooms/sidebar-section, "Live updates respect the split"
    const isRoom = !!folder?.roomType;
    if (countsHere && !isRoom) countIt();
    let droppedByScope = false;

    const highlightNewRoom = (id: number | string) => {
      const room = self.folders.find((x) => x.id == id);
      if (room && "newRoom" in room && room.newRoom)
        self.setHighlightFile({ highlightFileId: id, isFileHasExst: true });
    };

    try {
      const foundIndex = self.folders.findIndex((x) => x.id == opt?.id);

      if (foundIndex > -1 && folder?.roomType) {
        await self.refreshFolder(folder.id, true);
        highlightNewRoom(folder.id);
      }

      if (foundIndex > -1 || !folder) return;

      if (self.selectedFolderStore.id != folder.parentId) {
        const movedToIndex = self.getFolderIndex(folder.parentId);
        if (movedToIndex > -1) self.folders[movedToIndex].foldersCount++;
      }

      if (
        !isInSelectedFolder(folder.parentId) ||
        (folder.roomType &&
          folder.createdBy.id === self.userStore.user!.id &&
          self.roomCreated)
      ) {
        return (self.roomCreated = false);
      }

      // Spec: private-rooms/sidebar-section, "Live updates skip rooms the user cannot read"
      const folderInfo = await api.files
        .getFolderInfo(folder.id, true)
        .catch(() => null);

      if (!folderInfo || !isInSelectedFolder(folderInfo.parentId)) {
        console.log("Skip UNSUBSCRIBED folder creation");
        return;
      }

      console.log("[WS] create new folder", folderInfo.id, folderInfo.title);

      // Spec: private-rooms/sidebar-section, "Live updates respect the split"
      if (folder.roomType) {
        const scope = getRoomsRequestScope(
          getCategoryType(window.DocSpace?.location ?? window.location),
          self.roomsFilter.searchArea,
        );
        const isPrivate = !!folderInfo.private;
        if (
          (scope?.lists === "private" && !isPrivate) ||
          (scope?.lists === "notPrivate" && isPrivate)
        ) {
          droppedByScope = true;
          return;
        }
      }

      const newFolders = [folderInfo, ...self.folders];

      const newFilter = self.filter;
      newFilter.total += 1;

      runInAction(() => {
        self.setFilter(newFilter);
        self.setFolders(newFolders);
      });

      highlightNewRoom(folderInfo.id);
    } finally {
      if (countsHere && isRoom && !droppedByScope) countIt();
    }
  }
}

// The counts above are kept up to date from socket events, which miss files
// outside the loaded page, a filter or a partly listed indexed folder, so the
// current folder's counts are re-read from the server once the events settle.
export async function syncSelectedFolderCountsImpl(self: FilesStore) {
  const { id } = self.selectedFolderStore;
  if (!id) return;

  const folder = await api.files.getFolderInfo(id, true).catch(() => null);

  if (
    !folder ||
    self.selectedFolderStore.id !== id ||
    typeof folder.filesCount !== "number" ||
    typeof folder.foldersCount !== "number"
  )
    return;

  runInAction(() => {
    self.selectedFolderStore.setFilesCount(folder.filesCount);
    self.selectedFolderStore.setFoldersCount(folder.foldersCount);
    // A knowledge base alone carries the number of its websites: the folder
    // read by its id is then the room.
    const { websitesCount } = folder as Partial<TRoom>;
    if (typeof websitesCount === "number")
      self.selectedFolderStore.setWebsitesCount(websitesCount);
  });
}

export async function wsModifyFolderUpdateImpl(
  self: FilesStore,
  opt?: TOptSocket,
) {
  if (opt?.type === "file" && opt?.data) {
    const file = JSON.parse(opt?.data);

    if (!file || !file.id) return;

    const fileInfo = await self.getFileInfo(file.id, file.requestToken); // self.setFile(file);
    console.log("[WS] update file", file.id, file.title);

    const [newFile] = self.getFilesListItems([fileInfo]);

    self.checkSelection(newFile);
  } else if (opt?.type === "folder" && opt?.data) {
    const folder = JSON.parse(opt?.data);
    if (!folder || !folder.id) return;

    // Spec: private-rooms/sidebar-section, "Live updates skip rooms the user cannot read"
    self.refreshFolder(folder.id, true);
  }
}

export function refreshFolderImpl(
  self: FilesStore,
  id: number | string,
  skipRedirect = false,
) {
  return api.files
    .getFolderInfo(id, skipRedirect)
    .then((response) => {
      const folderInfo = {
        isFolder: true,
        isRoom: isRoomUtil(response),
        ...response,
      };

      const [newFolder] = self.getFilesListItems([folderInfo]);

      console.log("[WS] update folder", newFolder.id, newFolder.title);

      if (self.selection?.length) {
        const foundIndex = self.selection?.findIndex(
          (x) => x.id === newFolder.id,
        );
        if (foundIndex > -1) {
          runInAction(() => {
            self.selection[foundIndex] = newFolder;
          });
        }
      }

      if (self.bufferSelection) {
        if (
          self.bufferSelection.id === newFolder.id &&
          (self.bufferSelection.isFolder || self.bufferSelection.isRoom)
        ) {
          self.setBufferSelection(newFolder);
        }
      }

      const navigationPath = [...self.selectedFolderStore.navigationPath];
      const pathParts = [...self.selectedFolderStore.pathParts];

      const idx = navigationPath.findIndex((p) => p.id === newFolder.id);

      if (idx !== -1) {
        navigationPath[idx].title = newFolder?.title as string;
      }

      if (folderInfo.id === self.selectedFolderStore.id) {
        self.selectedFolderStore.setSelectedFolder({
          ...folderInfo,
          navigationPath,
          pathParts,
        });

        setInfoPanelSelectedRoom(newFolder as TRoom, true);
      }

      self.setFolder(folderInfo);

      if (folderInfo.roomType === RoomsType.AiProjectRoom) {
        // Pinned, unpinned, renamed or given another logo, here or elsewhere:
        // the sidebar's list of agents follows.
        self.treeFoldersStore.syncAiHubRootProject(
          toAiProject(folderInfo as unknown as TAiProjectRoomDto),
        );
      }

      refreshInfoPanel();
    })
    .catch(() => {
      // console.log("Folder deleted")
    });
}

export function wsModifyFolderDeleteImpl(self: FilesStore, opt?: TOptSocket) {
  const { recentFolderId, favoritesFolderId } = self.treeFoldersStore;
  const data = opt?.data && JSON.parse(opt.data);

  // Skip when removing in recent or favorites but selected folder is not recent or favorites
  if (
    (data?.folderId === recentFolderId &&
      self.selectedFolderStore.id !== recentFolderId) ||
    (data?.folderId === favoritesFolderId &&
      self.selectedFolderStore.id !== favoritesFolderId) ||
    (data?.parentId === favoritesFolderId &&
      self.selectedFolderStore.id !== favoritesFolderId)
  ) {
    return;
  }

  const activeItems =
    opt?.type === "file" ? self.activeFiles : self.activeFolders;

  if (
    activeItems.some(
      (item) =>
        item.id === opt?.id &&
        !!item.destFolderId &&
        item.destFolderId === self.selectedFolderStore.id,
    )
  ) {
    return;
  }

  if (opt?.type === "file" && opt?.id) {
    const foundIndex = self.files.findIndex((x) => x.id === opt?.id);
    if (foundIndex == -1) return;

    const foundFile = self.files[foundIndex];

    self.selectedFolderStore.countFileDeleted(foundFile.id);

    console.log("[WS] delete file", foundFile.id, foundFile.title);

    // self.setFiles(
    //   self.files.filter((_, index) => {
    //     return index !== foundIndex;
    //   })
    // );

    // const newFilter = self.filter.clone();
    // newFilter.total -= 1;
    // self.setFilter(newFilter);

    const tempActionFilesIds = JSON.parse(
      JSON.stringify(self.tempActionFilesIds),
    );
    tempActionFilesIds.push(foundFile.id);

    self.setTempActionFilesIds(tempActionFilesIds);
    self.setTempActionFolderId(self.selectedFolderStore.id);

    self.removeStaleItemFromSelection(foundFile);
    self.debounceRemoveFiles();

    // Hide pagination when deleting files
    runInAction(() => {
      self.isHidePagination = true;
    });

    runInAction(() => {
      if (
        self.files.length === 0 &&
        self.folders.length === 0 &&
        self.pageItemsLength! > 1
      ) {
        self.isLoadingFilesFind = true;
      }
    });
  } else if (opt?.type === "folder" && opt?.id) {
    // A deleted agent leaves the sidebar, whatever list is on screen.
    self.treeFoldersStore.removeAiHubRootProject(opt.id);

    const { isRoom, isTemplate, pathParts, rootFolderType } =
      self.selectedFolderStore;
    const foundIndex = self.folders.findIndex((x) => x.id === opt?.id);

    if (foundIndex === -1) {
      if (self.selectedFolderStore.id === opt.id) {
        frameCallEvent({ event: "onNotFound" });
      }

      return self.redirectToParent(
        opt,
        pathParts,
        isRoom,
        isTemplate,
        rootFolderType,
      );
    }

    const foundFolder = self.folders[foundIndex];

    self.selectedFolderStore.setFoldersCount(
      self.selectedFolderStore.foldersCount - 1,
    );

    console.log("[WS] delete folder", foundFolder.id, foundFolder.title);

    const tempActionFoldersIds = JSON.parse(
      JSON.stringify(self.tempActionFoldersIds),
    );
    tempActionFoldersIds.push(foundFolder.id);

    self.setTempActionFoldersIds(tempActionFoldersIds);
    self.setTempActionFolderId(self.selectedFolderStore.id);
    self.removeStaleItemFromSelection(foundFolder);
    self.debounceRemoveFolders();

    runInAction(() => {
      self.isHidePagination = true;
    });

    runInAction(() => {
      if (
        self.files.length === 0 &&
        self.folders.length === 0 &&
        self.pageItemsLength! > 1
      ) {
        self.isLoadingFilesFind = true;
      }
    });
  }
}

export function wsCreatedPDFFormImpl(self: FilesStore, option: TOptSocket) {
  if (!option.data) return;

  const file = JSON.parse(option.data);

  if (self.selectedFolderStore.id !== file.folderId) return;

  showCreatedPDFFormDialog(file, self.userStore.user!.id);
}

export function wsChangeFolderAccessRightsImpl(
  self: FilesStore,
  option: TOptSocket,
) {
  if (!option.data || !option.id) return;

  const folderId = option.id;
  const memberAccess = JSON.parse(option.data);

  // The event names the room, while the user may be deep inside it: the
  // subfolders inherit the room's rights, so they are re-read just the same.
  const { id: selectedId, pathParts } = self.selectedFolderStore;
  const isInside =
    selectedId === folderId || !!pathParts?.some((p) => p.id === folderId);

  if (!isInside) return;
  if (!memberAccess[self.userStore.user!.id]) return;

  console.log("[WS] change folder access rights for current user", {
    folderId,
    memberAccess,
  });

  self.refreshFolder(selectedId!);
  self.refreshFiles();
}

/**
 * Vectorization or web search was set up or turned off on the portal: what
 * may be added to a knowledge base and indexed again depends on both, so the
 * open one is read again with its rights and those of its rows.
 */
export function wsChangeAiConfigImpl(self: FilesStore) {
  if (self.selectedFolderStore.roomType !== RoomsType.KnowledgeRoom) return;

  console.log("[WS] change ai config");

  self.refreshFiles().catch((e) => console.error(e));
}

/**
 * The portal's AI switch was turned off or on (by an admin, on any device).
 * The AI rooms root comes and goes with it in `@root`, so the tree is read
 * again; the AI rooms routes follow `aiServicesEnabled` and take a user who
 * is inside the section to their start page, with a toast saying why.
 */
export function wsChangeAiAccessSettingsImpl(
  self: FilesStore,
  data?: { enabled?: boolean },
) {
  if (typeof data?.enabled !== "boolean") return;
  const { enabled } = data;

  console.log("[WS] change ai access settings", { enabled });

  const isInAiRooms =
    self.selectedFolderStore.rootFolderType === FolderType.AiHub;

  self.settingsStore.setAiServicesEnabled(enabled);
  self.treeFoldersStore.fetchTreeFolders();

  if (!enabled && isInAiRooms) {
    toastr.warning(i18n.t("Common:AiRoomsTurnedOff"));
  }
}

export function redirectToParentImpl(
  self: FilesStore,
  opt: TOptSocket,
  pathParts: TPathParts[],
  isRoom: boolean,
  isTemplate: boolean,
  rootFolderType: Nullable<FolderType>,
) {
  const removedId = opt.id;

  const includePathPartIndex = pathParts.findIndex(
    ({ id }) => id === removedId,
  );

  if (includePathPartIndex === -1 || self.treeFoldersStore.isPersonalReadOnly)
    return;

  if (isRoom && isTemplate) {
    const isFormTemplate =
      self.selectedFolderStore.roomType === RoomsType.FormRoom;

    const newRoomsFilter = RoomsFilter.getDefault();
    newRoomsFilter.searchArea = isFormTemplate
      ? RoomSearchArea.FormTemplates
      : RoomSearchArea.Templates;

    const path = getCategoryUrl(
      isFormTemplate ? CategoryType.Forms : CategoryType.Shared,
    );

    return window.DocSpace.navigate(
      `${path}?${newRoomsFilter.toUrlParams()}`,
    );
  }
  const pathPart = pathParts[includePathPartIndex - 1];
  const { myFolderId, roomsFolderId } = self.treeFoldersStore;
  const userId = self.userStore.user && self.userStore.user.id;

  switch (rootFolderType) {
    case FolderType.AiHub: {
      // Back to the list of the room's kind: the Agents for an agent. The
      // path's only room is the one of the section.
      const roomType =
        pathParts.find((part) => part.roomType != null)?.roomType ??
        self.selectedFolderStore.roomType;

      return window.DocSpace.navigate(
        getAiWorkspaceListUrlOf(roomType, userId ?? undefined),
        { replace: true },
      );
    }
    case FolderType.Archive: {
      const archiveFilter = RoomsFilter.getDefault(
        userId as string,
        RoomSearchArea.Archive,
      );
      archiveFilter.searchArea = RoomSearchArea.Archive;
      const params = archiveFilter.toUrlParams(userId as string, true);
      // An archived private room may be open at its active-form /private address.
      const path = getCategoryUrl(
        isPrivateRoomsRoute(window.DocSpace.location.pathname)
          ? CategoryType.PrivateArchive
          : CategoryType.Archive,
      );

      return window.DocSpace.navigate(`${path}?${params}`);
    }
    default: {
      if (!pathPart) {
        return;
      }

      if (pathPart.id === roomsFolderId) {
        const categoryType = getCategoryType(window.DocSpace.location);
        const isForms = categoryType === CategoryType.Form;

        const isPrivateRoom = categoryType === CategoryType.PrivateRoom;

        const roomsFilter = RoomsFilter.getDefault();
        if (isForms) roomsFilter.searchArea = RoomSearchArea.Forms;
        if (isPrivateRoom) roomsFilter.searchArea = RoomSearchArea.PrivateRooms;

        const path = getCategoryUrl(
          isForms
            ? CategoryType.Forms
            : isPrivateRoom
              ? CategoryType.PrivateRooms
              : CategoryType.Shared,
        );

        return window.DocSpace.navigate(
          `${path}?${roomsFilter.toUrlParams(userId as string, true)}`,
          { replace: true },
        );
      }

      const filter = FilesFilter.getDefault();

      // FilesFilter.folder is typed `string` but numeric
      // folder ids are assigned at runtime; erased cast keeps the value.
      filter.folder = pathPart.id as unknown as string;

      if (userId) {
        const filterObj = getUserFilter(`${FILTER_DOCUMENTS}=${userId}`);

        if (myFolderId === pathPart.id) {
          if (filterObj?.sortBy) filter.sortBy = filterObj.sortBy;
          if (filterObj?.sortOrder) filter.sortOrder = filterObj.sortOrder;
        }
      }

      const isPublic = self.publicRoomStore.isPublicRoom;
      if (isPublic) {
        filter.key = self.publicRoomStore.publicRoomKey;
      }

      const params = filter.toUrlParams();

      const categoryType = isPublic
        ? CategoryType.PublicRoom
        : getCategoryTypeByFolderTypeInSection(rootFolderType, pathPart.id, {
            isPrivate:
              self.isPrivateRoomsSectionAvailable &&
              self.treeFoldersStore.isPrivacyFolder,
          });

      const path = getCategoryUrl(categoryType, pathPart.id);

      return window.DocSpace.navigate(`${path}?${params}`);
    }
  }
}
