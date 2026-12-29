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

import equal from "fast-deep-equal";
import { makeAutoObservable, reaction, runInAction } from "mobx";

import api from "@docspace/shared/api";
import {
  FilterType,
  FolderType,
  FileStatus,
  RoomsType,
} from "@docspace/shared/enums";
import SocketHelper, {
  SocketCommands,
  SocketEvents,
} from "@onlyoffice/apps-ui-kit/utils/socket";

import { RoomsTypes, isDesktop } from "@docspace/shared/utils";
import { getOrderIndex } from "@docspace/shared/utils/getOrderIndex";
import { getViewForCurrentRoom } from "@docspace/shared/utils/getViewForCurrentRoom";
import { isSameEntity } from "@docspace/shared/utils/isSameEntity";
// From the leaves rather than the folder's barrel: that one re-exports the
// TagManagement component, and a store must not drag a component - with its
// SCSS and its icons - in behind it.
import {
  applyTagChangeToRoomTags,
  isSharedTagChange,
} from "@docspace/shared/components/tag-management/TagManagement.utils";
import type { TagChange } from "@docspace/shared/components/tag-management/TagManagement.types";

import { getCategoryType } from "@docspace/shared/utils/common";
import {
  subscribeFilenameCache,
  isReplacedKeyFile,
  getCachedEncryptedFilename,
} from "@docspace/shared/services/encryption/filename-cache";
import {
  ensureDecryptedFilename,
  recoverEncryptedFilenames,
} from "@docspace/shared/services/private-room/encrypted-filename-recovery";

import { LOADER_TIMEOUT, EMPTY_ARRAY } from "@docspace/shared/constants";

import {
  getCategoryUrl,
  getCategoryTypeByFolderType,
} from "SRC_DIR/helpers/utils";

import debounce from "lodash.debounce";
import Queue from "queue-promise";
import { mappingActiveItems } from "SRC_DIR/helpers/filesUtils";
import { isTooLargeToConvert } from "SRC_DIR/helpers/convertSizeLimit";
import {
  getUserFilter,
  setUserFilter,
} from "@docspace/shared/utils/userFilterUtils";
import {
  FILTER_ARCHIVE_DOCUMENTS,
  FILTER_ARCHIVE_ROOM,
  FILTER_DOCUMENTS,
  FILTER_RECENT,
  FILTER_FAVORITES,
  FILTER_ROOM_DOCUMENTS,
  FILTER_SHARE,
  FILTER_SHARED_ROOM,
  FILTER_TEMPLATES_ROOM,
  FILTER_TRASH,
} from "@docspace/shared/utils/filterConstants";

import type { Nullable, TViewAs } from "@docspace/shared/types";
import type {
  TFile,
  TFolder,
  TKnowledgeWebsite,
} from "@docspace/shared/api/files/types";
import type {
  TCreateRoomData,
  TRoom,
} from "@docspace/shared/api/rooms/types";
import type { TPathParts } from "@docspace/shared/types";
import type { VectorizationStatus } from "@docspace/shared/enums";
import type {
  TOptSocket,
  TUnmappedSocketListener,
} from "@onlyoffice/apps-ui-kit/utils/socket";
import type { default as TFilesFilter } from "@docspace/shared/api/files/filter";
import type { default as TRoomsFilter } from "@docspace/shared/api/rooms/filter";
import type { AuthStore } from "@docspace/shared/store/AuthStore";
import type { UserStore } from "@docspace/shared/store/UserStore";
import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { CurrentTariffStatusStore } from "@docspace/shared/store/CurrentTariffStatusStore";

import type SelectedFolderStore from "./SelectedFolderStore";
import type TreeFoldersStore from "./TreeFoldersStore";
import type FilesSettingsStore from "./FilesSettingsStore";
import type { ThirdPartyStore } from "./ThirdPartyStore";
import type AccessRightsStore from "./AccessRightsStore";
import type ClientLoadingStore from "./ClientLoadingStore";
import type PluginStore from "./PluginStore";
import type PublicRoomStore from "./PublicRoomStore";
import type AppsStore from "./AppsStore";
import type IndexingStore from "./IndexingStore";
import type DialogsStore from "./DialogsStore";
import type AiProjectsStore from "./AiProjectsStore";

import {
  PersistenceKeys,
  getPersistedString,
  setPersistedString,
} from "./utils/persistence";

import {
  NotFoundHttpCode,
  ForbiddenHttpCode,
  PaymentRequiredHttpCode,
  UnauthorizedHttpCode,
  THUMBNAILS_CACHE,
} from "./filesStore/constants";
import type {
  TActiveItem,
  TCreatedItem,
  THighlightFile,
  TItem,
  TRemovedRoomsTypes,
} from "./filesStore/types";
import { buildFilesListItems } from "./filesStore/filesList.helpers";
import {
  buildWebsiteItems,
  fetchShiftedItems,
  removeDeletedWebsitesImpl,
  getWebsiteInsertIndex,
  getWebsiteItemId,
  withoutWebsites,
  withVectorizationStatus,
  type TKnowledgeWebsiteEvent,
  wsModifyKnowledgeWebsiteImpl,
} from "./filesStore/knowledgeWebsites.helpers";
import { buildContextOptions } from "./filesStore/contextOptions.helpers";
import {
  isFileChecked,
  filterFilesBySelected,
} from "./filesStore/selection.helpers";
import { getItemUrl as buildItemUrl } from "./filesStore/itemUrl.helpers";
import {
  fetchFilesImpl,
  fetchRoomsImpl,
  fetchMoreFilesImpl,
  refetchRoomsListOnSectionChangeImpl,
  refreshRoomsAfterQuotaChangeImpl,
} from "./filesStore/fetch.helpers";
import {
  onResolveNewFileImpl,
  wsModifyFolderCreateImpl,
  wsModifyFolderUpdateImpl,
  refreshFolderImpl,
  wsModifyFolderDeleteImpl,
  wsCreatedPDFFormImpl,
  wsChangeFolderAccessRightsImpl,
  wsChangeAiAccessSettingsImpl,
  wsChangeAiConfigImpl,
  redirectToParentImpl,
  syncSelectedFolderCountsImpl,
} from "./filesStore/socket.helpers";
import { removeFilesImpl } from "./filesStore/mutations.helpers";
import {
  recoverEncryptedFilenamesForCurrentViewImpl,
  ensureEncryptedFilenameForFileImpl,
  syncEncryptedRoomImpl,
  maybeBackfillEncryptedRoomImpl,
} from "./filesStore/encryption.helpers";
import {
  setClientSearchQueryImpl,
  clearClientSearchImpl,
  applyClientSearchImpl,
} from "./filesStore/clientSearch.helpers";
import {
  setFilesFilterImpl,
  setRoomsFilterImpl,
} from "./filesStore/filter.helpers";
import {
  updateSelectionImpl,
  setSelectionsImpl,
  withCtrlSelectImpl,
  withShiftSelectImpl,
} from "./filesStore/selection.helpers";
import {
  initFilesImpl,
  openDocEditorImpl,
  createThumbnailsImpl,
  createThumbnailImpl,
  scrollToTopImpl,
  getIsEmptyTrashImpl,
} from "./filesStore/actions.helpers";

export type { TItem, TItemSecurity } from "./filesStore/types";

const { FilesFilter, RoomsFilter } = api;
const storageViewAs = getPersistedString(PersistenceKeys.viewAs);

/**
 * The lists of the AI section that keep a view of their own, apart from the
 * rest of Files: the agents, shown as tiles until another view is picked
 * there, and the skill sets and knowledge bases - their lists and what is
 * inside them - shown as rows.
 */
type TAiViewContext = "agents" | "sources";

const AI_VIEW_KEYS: Record<TAiViewContext, string> = {
  agents: "viewAs_aiAgents",
  sources: "viewAs_aiSources",
};

/** A stored view as this device can show it: no table off the desktop. */
const toDeviceView = (view: string | null, fallback: TViewAs): TViewAs => {
  const stored = (view || fallback) as TViewAs;
  return !isDesktop() && stored !== "tile" ? "row" : stored;
};

const readAiView = (context: TAiViewContext): TViewAs =>
  toDeviceView(getPersistedString(AI_VIEW_KEYS[context]), context === "agents" ? "tile" : "table");

let timerId: ReturnType<typeof setTimeout> | null;

class FilesStore {
  authStore: AuthStore;

  userStore: UserStore;

  currentTariffStatusStore: CurrentTariffStatusStore;

  selectedFolderStore: SelectedFolderStore;

  treeFoldersStore: TreeFoldersStore;

  filesSettingsStore: FilesSettingsStore;

  thirdPartyStore: ThirdPartyStore;

  clientLoadingStore: ClientLoadingStore;

  accessRightsStore: AccessRightsStore;

  publicRoomStore: PublicRoomStore;

  settingsStore: SettingsStore;

  indexingStore: IndexingStore;

  pluginStore: PluginStore;

  // MobX dependency for getFilesListItems so a cache write triggers re-render.
  encryptedFilenameCacheVersion = 0;

  // Client-side search over decrypted names in private rooms (the query is
  // never sent to the server). See docs/private-room-client-search.md.
  clientSearchQuery: Nullable<string> = null;

  clientSearchLoading = false;

  clientSearchCapped = false;

  clientSearchGeneration = 0;

  pendingClientSearch: Nullable<{
    folderId: number | string;
    query: string;
  }> = null;

  // the persisted view value is trusted to be a valid TViewAs
  // (it is only ever written via setViewAs).
  privateViewAs = (!isDesktop() && storageViewAs !== "tile"
    ? "row"
    : storageViewAs || "table") as TViewAs;

  dragging = false;

  isInit = false;

  isUpdatingRowItem = false;

  passwordEntryProcess = false;

  tooltipPageX = 0;

  tooltipPageY = 0;

  startDrag = false;

  // True while a drag started in the file list hovers the AI chat panel, which
  // attaches the dragged files to the composer instead of moving them.
  isChatDropTarget = false;

  alreadyFetchingRooms = false;

  files: TFile[] = EMPTY_ARRAY;

  folders: (TFolder | TRoom)[] = EMPTY_ARRAY;

  /** The websites of the open knowledge base, listed before its files. */
  websites: TKnowledgeWebsite[] = EMPTY_ARRAY;

  _countedWebsiteIds = new Set<number>();

  _selection: TItem[] = [];

  bufferSelection: Nullable<TItem> = null;

  selected = "close";

  filter = FilesFilter.getDefault({ pageCount: 100 });

  roomsFilter = RoomsFilter.getDefault();

  categoryType = getCategoryType(window.location);

  loadTimeout = null;

  hotkeyCaret: Nullable<TItem> = null;

  hotkeyCaretStart: Nullable<TItem> = null;

  activeFiles: TActiveItem[] = EMPTY_ARRAY;

  activeFolders: TActiveItem[] = EMPTY_ARRAY;

  firstElemChecked = false;

  headerBorder = false;

  enabledHotkeys = true;

  createdItem: TCreatedItem = null;

  scrollToItem: TCreatedItem = null;

  roomCreated = false;

  isLoadingFilesFind = false;

  pageItemsLength: Nullable<number> = null;

  isHidePagination = false;

  trashIsEmpty = false;

  mainButtonMobileVisible = true;

  filesIsLoading = false;

  isEmptyPage = true;

  isLoadedFetchFiles = false;

  tempActionFilesIds: (number | string)[] = EMPTY_ARRAY;

  tempActionFoldersIds: (number | string)[] = EMPTY_ARRAY;

  tempActionFolderId: Nullable<number | string> = null;

  isErrorRoomNotAvailable = false;

  roomsController: Nullable<AbortController> = null;

  filesController: Nullable<AbortController> = null;

  clearSearch = false;

  isLoadedEmptyPage = false;

  isMuteCurrentRoomNotifications = false;

  isPreview = false;

  tempFilter: Nullable<TFilesFilter> = null;

  highlightFile: THighlightFile = {};

  thumbnails: Set<string> = new Set();

  _backfilledEncryptedRooms: Set<number | string> = new Set();

  movingInProgress = false;

  createNewFilesQueue = new Queue({
    concurrent: 5,
    interval: 500,
    start: true,
  });

  hotkeysClipboard: TItem[] = EMPTY_ARRAY;

  mainButtonVisible = false;

  // Narrow interface (Track F): attached post-construction in
  // store/index.ts (mutual reference); only `roomGroups` is read here.
  dialogsStore: Nullable<Pick<DialogsStore, "roomGroups">> = null;

  // Attached post-construction in store/index.ts with
  // watchPrivateRoomsSection; read for the Private section's request scope
  // and address.
  appsStore: Nullable<
    Pick<AppsStore, "isPrivateRoomsSectionAvailable" | "isInstalled"> &
      Partial<Pick<AppsStore, "waitForFrameOptIn">>
  > = null;

  arrRoomGroups: unknown[] = [];

  // Attached post-construction in store/index.ts, not observable: the
  // agents' cards read the portal's chat model again with the list.
  declare aiProjectsStore?: Pick<AiProjectsStore, "markAgentsListRead">;

  // created by a constructor assignment before
  // makeAutoObservable in the old JS (never a class field) — `declare`
  // keeps that runtime shape.
  declare isEditor: boolean;

  constructor(
    authStore: AuthStore,
    selectedFolderStore: SelectedFolderStore,
    treeFoldersStore: TreeFoldersStore,
    filesSettingsStore: FilesSettingsStore,
    thirdPartyStore: ThirdPartyStore,
    accessRightsStore: AccessRightsStore,
    clientLoadingStore: ClientLoadingStore,
    pluginStore: PluginStore,
    publicRoomStore: PublicRoomStore,
    userStore: UserStore,
    currentTariffStatusStore: CurrentTariffStatusStore,
    settingsStore: SettingsStore,
    indexingStore: IndexingStore,
  ) {
    const pathname = window.location.pathname.toLowerCase();
    this.isEditor = pathname.indexOf("doceditor") !== -1;

    makeAutoObservable(this);
    this.authStore = authStore;
    this.userStore = userStore;
    this.selectedFolderStore = selectedFolderStore;
    this.treeFoldersStore = treeFoldersStore;
    this.filesSettingsStore = filesSettingsStore;
    this.thirdPartyStore = thirdPartyStore;
    this.accessRightsStore = accessRightsStore;
    this.clientLoadingStore = clientLoadingStore;
    this.pluginStore = pluginStore;
    this.publicRoomStore = publicRoomStore;
    this.currentTariffStatusStore = currentTariffStatusStore;
    this.settingsStore = settingsStore;
    this.indexingStore = indexingStore;

    // Singleton lifetime; never unsubscribed.
    subscribeFilenameCache(() => {
      runInAction(() => {
        this.encryptedFilenameCacheVersion += 1;
      });
    });

    SocketHelper?.on(SocketEvents.ChangedQuotaUsedValue, (res) => {
      const { isFrame } = this.settingsStore;

      if (res && res.featureId === "room" && isFrame) {
        this.fetchFiles(
          this.selectedFolderStore.id,
          this.filter,
          false,
          false,
          false,
        );
      }
    });

    SocketHelper?.on(SocketEvents.ModifyFolder, async (opt) => {
      const { socketSubscribers } = SocketHelper!;

      const data = opt?.data ? JSON.parse(opt.data) : null;

      if (data) {
        const pathParts = data.folderId
          ? `DIR-${data.folderId}`
          : `DIR-${data.parentId}`;

        if (
          !socketSubscribers.has(pathParts) &&
          !socketSubscribers.has(`DIR-${data.id}`)
        ) {
          console.log("[WS] s:modify-folder: SKIP UNSUBSCRIBED", { data });
          return;
        }
      }

      console.log("[WS] s:modify-folder", opt);

      // the event may concern a parent folder, which is subscribed too
      if (opt?.cmd === "create" || opt?.cmd === "delete") {
        const parentId = data?.folderId ?? data?.parentId;

        if (
          parentId === undefined ||
          String(parentId) === String(this.selectedFolderStore.id)
        ) {
          this.debounceSyncSelectedFolderCounts();
        }
      }

      if (opt?.cmd === "create" && !this.showNewFilesInList) {
        const newFilter = this.filter;
        newFilter.total += 1;
        this.setFilter(newFilter);
        return;
      }

      if (!this.clientLoadingStore.isLoading)
        switch (opt?.cmd) {
          case "create":
            this.wsModifyFolderCreate(opt);
            break;
          case "update":
            this.wsModifyFolderUpdate(opt);
            break;
          case "delete":
            this.wsModifyFolderDelete(opt);
            break;
          default:
            break;
        }

      this.treeFoldersStore.updateTreeFoldersItem(opt);
    });

    SocketHelper?.on(SocketEvents.MarkAsNewFolder, ({ folderId, count }) => {
      const { socketSubscribers } = SocketHelper!;
      const pathParts = `DIR-${folderId}`;

      if (!socketSubscribers.has(pathParts)) return;

      console.log(`[WS] markasnew-folder ${folderId}:${count}`);

      const foundIndex = (folderId &&
        this.folders.findIndex((x) => x.id === folderId)) as number;

      const treeFoundIndex = (folderId &&
        this.treeFoldersStore.treeFolders.findIndex(
          (x) => x.id === folderId,
        )) as number;
      if (foundIndex === -1 && treeFoundIndex === -1) return;

      runInAction(() => {
        if (foundIndex > -1)
          this.folders[foundIndex].new = count >= 0 ? count : 0;
        if (treeFoundIndex > -1) this.treeFoldersStore.fetchTreeFolders();
      });
    });

    SocketHelper?.on(SocketEvents.MarkAsNewFile, ({ fileId, count }) => {
      const { socketSubscribers } = SocketHelper!;
      const pathParts = `FILE-${fileId}`;

      if (!socketSubscribers.has(pathParts)) return;

      console.log(`[WS] markasnew-file ${fileId}:${count}`);

      const foundIndex = (fileId &&
        this.files.findIndex((x) => x.id === fileId)) as number;

      this.treeFoldersStore.fetchTreeFolders();

      if (foundIndex == -1) return;

      this.updateFileStatus(
        foundIndex,
        count > 0
          ? this.files[foundIndex].fileStatus | FileStatus.IsNew
          : this.files[foundIndex].fileStatus & ~FileStatus.IsNew,
      );
    });

    // WAIT FOR RESPONSES OF EDITING FILE
    SocketHelper?.on(SocketEvents.StartEditFile, (data) => {
      const fileId = typeof data === "object" ? data.fileId : data;
      const editingBy = typeof data === "object" ? data.editingBy : undefined;

      const { socketSubscribers } = SocketHelper!;
      const pathParts = `FILE-${fileId}`;

      if (!socketSubscribers.has(pathParts)) return;

      const foundIndex = this.files.findIndex((x) => x.id === fileId);
      if (foundIndex == -1) return;

      console.log(
        `[WS] s:start-edit-file`,
        fileId,
        this.files[foundIndex].title,
      );

      this.updateSelectionStatus(
        fileId,
        this.files[foundIndex].fileStatus | FileStatus.IsEditing,
        true,
      );

      this.updateFileStatus(
        foundIndex,
        this.files[foundIndex].fileStatus | FileStatus.IsEditing,
      );

      this.updateFileLiveEditingBy(foundIndex, editingBy);
    });

    // The websites of a knowledge base have an event of their own: a website
    // is neither a file nor a folder, and its id may repeat one of theirs.
    // The event is not in the ui-kit SocketEvents enum (ui-kit is a separate
    // repository), hence the erased casts.
    SocketHelper?.on(
      "s:modify-knowledge-website" as unknown as SocketEvents,
      ((opt?: TKnowledgeWebsiteEvent) =>
        wsModifyKnowledgeWebsiteImpl(this, opt)) as never,
    );

    SocketHelper?.on(SocketEvents.ModifyRoom, (option) => {
      // the ui-kit TOptSocket.cmd union does not include
      // "create-form" (ui-kit is a separate repository); the erased cast
      // keeps the original switch.
      switch (option.cmd as string) {
        case "create-form":
          setTimeout(() => this.wsCreatedPDFForm(option), LOADER_TIMEOUT * 2);
          break;

        default:
          break;
      }
    });

    SocketHelper?.on(
      SocketEvents.ChaneFolderAccessRights,
      // ChaneFolderAccessRights is not mapped in the ui-kit
      // TListenEventCallbackMap (falls back to a zero-arg listener type);
      // the erased cast keeps the original payload-taking callback.
      ((option: TOptSocket) => {
        this.wsChangeFolderAccessRights(option);
      }) as unknown as TUnmappedSocketListener,
    );

    SocketHelper?.on(SocketEvents.ChangeAiConfig, () => {
      this.wsChangeAiConfig();
    });

    SocketHelper?.on(
      SocketEvents.ChangeAiAccessSettings,
      // The ui-kit maps this event to a zero-arg listener, while the server
      // sends `{ enabled }`; the erased cast takes the payload.
      ((data?: { enabled?: boolean }) => {
        this.wsChangeAiAccessSettings(data);
      }) as unknown as () => void,
    );

    SocketHelper?.on(SocketEvents.StopEditFile, (data) => {
      const fileId = typeof data === "object" ? data.fileId : data;

      const { socketSubscribers } = SocketHelper!;
      const pathParts = `FILE-${fileId}`;

      if (!socketSubscribers.has(pathParts)) return;

      const foundIndex = this.files.findIndex((x) => x.id === fileId);

      if (foundIndex == -1) return;
      const foundFile = this.files[foundIndex];

      console.log(`[WS] s:stop-edit-file`, fileId, foundFile.title);

      this.updateSelectionStatus(
        fileId,
        foundFile.fileStatus & ~FileStatus.IsEditing,
        false,
      );

      this.updateFileStatus(
        foundIndex,
        foundFile.fileStatus & ~FileStatus.IsEditing,
      );

      this.updateFileLiveEditingBy(foundIndex, undefined);

      this.getFileInfo(fileId, foundFile.requestToken);
      this.createThumbnail(foundFile);
    });

    this.createNewFilesQueue.on("resolve", this.onResolveNewFile);
  }

  // Spec: private-rooms/file-operations, "A private room names the files wrapped for a key the user no longer holds"
  get replacedKeyFilesCount() {
    void this.encryptedFilenameCacheVersion;
    return this.files.filter((f) => f.encrypted && isReplacedKeyFile(f.id))
      .length;
  }

  get selection() {
    return this._selection;
  }

  set selection(value: TItem[]) {
    if (equal(value, this._selection)) return;

    this._selection = value;
  }

  onResolveNewFile = (data: { fileInfo?: TFile }) =>
    onResolveNewFileImpl(this, data);

  debouncefetchTreeFolders = debounce(() => {
    this.treeFoldersStore.fetchTreeFolders();
  }, 1000);

  debounceRemoveFiles = debounce(() => {
    if (this.tempActionFolderId !== this.selectedFolderStore.id) {
      this.setTempActionFilesIds(EMPTY_ARRAY);
      return;
    }

    this.removeFiles(this.tempActionFilesIds);
  }, 1000);

  debounceRemoveFolders = debounce(() => {
    if (this.tempActionFolderId !== this.selectedFolderStore.id) {
      this.setTempActionFoldersIds(EMPTY_ARRAY);
      return;
    }

    this.removeFiles(null, this.tempActionFoldersIds);
  }, 1000);

  debounceRemoveWebsites = debounce(() => {
    removeDeletedWebsitesImpl(this);
  }, 1000);

  debounceSyncSelectedFolderCounts = debounce(() => {
    syncSelectedFolderCountsImpl(this);
  }, 1000);

  wsModifyFolderCreate = async (opt?: TOptSocket) =>
    wsModifyFolderCreateImpl(this, opt);

  wsModifyFolderUpdate = async (opt?: TOptSocket) =>
    wsModifyFolderUpdateImpl(this, opt);

  refreshFolder = (id: number | string, skipRedirect = false) =>
    refreshFolderImpl(this, id, skipRedirect);

  wsModifyFolderDelete = (opt?: TOptSocket) =>
    wsModifyFolderDeleteImpl(this, opt);

  wsCreatedPDFForm = (option: TOptSocket) => wsCreatedPDFFormImpl(this, option);

  wsChangeFolderAccessRights = (option: TOptSocket) =>
    wsChangeFolderAccessRightsImpl(this, option);

  wsChangeAiConfig = () => wsChangeAiConfigImpl(this);

  wsChangeAiAccessSettings = (data?: { enabled?: boolean }) =>
    wsChangeAiAccessSettingsImpl(this, data);

  redirectToParent = (
    opt: TOptSocket,
    pathParts: TPathParts[],
    isRoom: boolean,
    isTemplate: boolean,
    rootFolderType: Nullable<FolderType>,
  ) =>
    redirectToParentImpl(
      this,
      opt,
      pathParts,
      isRoom,
      isTemplate,
      rootFolderType,
    );

  setIsErrorRoomNotAvailable = (state: boolean) => {
    this.isErrorRoomNotAvailable = state;
  };

  setTempActionFilesIds = (tempActionFilesIds: (number | string)[]) => {
    this.tempActionFilesIds = tempActionFilesIds;
  };

  setTempActionFoldersIds = (tempActionFoldersIds: (number | string)[]) => {
    this.tempActionFoldersIds = tempActionFoldersIds;
  };

  setTempActionFolderId = (tempActionFolderId: Nullable<number | string>) => {
    this.tempActionFolderId = tempActionFolderId;
  };

  setClearSearch = (clearSearch: boolean) => {
    this.clearSearch = clearSearch;
  };

  setIsPreview = (predicate: boolean) => {
    this.isPreview = predicate;
  };

  setTempFilter = (filter: Nullable<TFilesFilter>) => {
    this.tempFilter = filter;
  };

  setHighlightFile = (highlightFile: {
    highlightFileId?: number | string;
    isFileHasExst?: boolean;
  }) => {
    const { highlightFileId, isFileHasExst } = highlightFile;

    runInAction(() => {
      this.highlightFile = {
        id: highlightFileId,
        isExst: isFileHasExst,
      };
    });

    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }

    if (Object.keys(highlightFile).length === 0) return;

    timerId = setTimeout(() => {
      runInAction(() => {
        this.highlightFile = {};
      });
    }, 1000);
  };

  checkSelection = (file: TItem) => {
    if (this.selection) {
      // isSameEntity is typed for raw TFile/TFolder/TRoom
      // entities while this store passes filesList view-model items; the
      // erased casts keep the calls unchanged.
      const foundIndex = this.selection?.findIndex((x) =>
        isSameEntity(x as TFile, file as TFile),
      );
      if (foundIndex > -1) {
        runInAction(() => {
          this.selection[foundIndex] = file;
        });
      }
    }

    if (isSameEntity(this.bufferSelection as TFile, file as TFile)) {
      runInAction(() => {
        this.bufferSelection = file;
      });
    }
  };

  updateSelectionStatus = (
    id: number | string,
    status: FileStatus,
    isEditing: boolean,
  ) => {
    const index = this.selection.findIndex((x) => x.id === id);

    if (index !== -1) {
      this.selection[index].fileStatus = status;
      this.selection[index].isEditing = isEditing;
    }
  };

  removeActiveItem = (file: { id?: number | string }) => {
    this.activeFiles =
      this.activeFiles?.filter((item) => item.id !== file.id) ?? EMPTY_ARRAY;
  };

  addActiveItems = (
    files?: Nullable<(number | string)[]>,
    folders?: Nullable<(number | string)[]>,
    destFolderId?: Nullable<number | string>,
  ) => {
    if (folders && folders.length) {
      if (!this.activeFolders.length) {
        this.setActiveFolders(folders, destFolderId);
      } else {
        folders.map((item) =>
          this.activeFolders.push({ id: item, destFolderId }),
        );
      }
    }

    if (files && files.length) {
      if (!this.activeFiles.length) {
        this.setActiveFiles(files, destFolderId);
      } else {
        files.map((item) => this.activeFiles.push({ id: item, destFolderId }));
      }
    }
  };

  updateActiveFiles = (items: TActiveItem[]) => {
    this.activeFiles = items;
  };

  updateActiveFolders = (items: TActiveItem[]) => {
    this.activeFolders = items;
  };

  clearFiles = () => {
    this.setFolders(EMPTY_ARRAY);
    this.setFiles(EMPTY_ARRAY);
    this.setWebsites(EMPTY_ARRAY);

    this.selectedFolderStore.setSelectedFolder(null);
  };

  setActiveFiles = (
    activeFiles: ((number | string) | TActiveItem)[],
    destFolderId?: Nullable<number | string>,
  ) => {
    const arrayFormation = mappingActiveItems(activeFiles, destFolderId);

    this.activeFiles = arrayFormation;
  };

  setActiveFolders = (
    activeFolders: ((number | string) | TActiveItem)[],
    destFolderId?: Nullable<number | string>,
  ) => {
    const arrayFormation = mappingActiveItems(activeFolders, destFolderId);

    this.activeFolders = arrayFormation;
  };

  /** The views of the AI section's own lists (`TAiViewContext`). */
  aiViews: Record<TAiViewContext, TViewAs> = {
    agents: readAiView("agents"),
    sources: readAiView("sources"),
  };

  /** Which of the AI section's own lists is open, or `null` for any other folder. */
  get aiViewContext(): TAiViewContext | null {
    const { rootFolderType, isRootFolder, roomType, parentRoomType } = this.selectedFolderStore;
    if (rootFolderType !== FolderType.AiHub) return null;
    if (isRootFolder) {
      const { type } = this.roomsFilter;
      const types = (Array.isArray(type) ? type : type != null ? [type] : []).map(Number);
      if (types.length === 1 && (types[0] === RoomsType.InstructionsRoom || types[0] === RoomsType.KnowledgeRoom))
        return "sources";
      // The section's root lists the agents unless a type says otherwise.
      return types.length === 0 || types.includes(RoomsType.AiProjectRoom) ? "agents" : null;
    }
    if (
      roomType === RoomsType.InstructionsRoom ||
      roomType === RoomsType.KnowledgeRoom ||
      parentRoomType === FolderType.InstructionsRoom ||
      parentRoomType === FolderType.KnowledgeRoom
    )
      return "sources";
    return null;
  }

  setViewAs = (viewAs: TViewAs) => {
    const context = this.aiViewContext;
    if (context) {
      this.aiViews[context] = viewAs;
      setPersistedString(AI_VIEW_KEYS[context], viewAs);
    } else {
      this.privateViewAs = viewAs;
      setPersistedString(PersistenceKeys.viewAs, viewAs);
    }
    viewAs === "tile" && this.createThumbnails();
  };

  get viewAs() {
    const context = this.aiViewContext;
    const view = context ? this.aiViews[context] : this.privateViewAs;

    const { parentRoomType, roomType, isIndexedFolder } =
      this.selectedFolderStore;
    const currentDeviceType = this.settingsStore.currentDeviceType;

    // getViewForCurrentRoom accepts only "row"|"table"|"tile"
    // while the persisted value is the wider TViewAs; the erased cast keeps
    // the original pass-through.
    return getViewForCurrentRoom(view as "row" | "table" | "tile", {
      currentDeviceType,
      parentRoomType,
      roomType,
      indexing: isIndexedFolder,
    });
  }

  get selections() {
    if (Array.isArray(this.selection) && this.selection.length !== 0) {
      return this.selection;
    }

    if (this.bufferSelection) {
      return [this.bufferSelection];
    }

    return EMPTY_ARRAY;
  }

  setPageItemsLength = (pageItemsLength: number) => {
    this.pageItemsLength = pageItemsLength;
  };

  setDragging = (dragging: boolean) => {
    this.dragging = dragging;
  };

  setIsChatDropTarget = (isChatDropTarget: boolean) => {
    if (this.isChatDropTarget === isChatDropTarget) return;
    this.isChatDropTarget = isChatDropTarget;
  };

  setTooltipPosition = (tooltipPageX: number, tooltipPageY: number) => {
    this.tooltipPageX = tooltipPageX;
    this.tooltipPageY = tooltipPageY;
  };

  setStartDrag = (startDrag: boolean) => {
    this.setSelection(
      this.selection.filter((x) => !x.providerKey || x.id !== x.rootFolderId), // removed root thirdparty folders
    );
    this.startDrag = startDrag;
  };

  setIsEmptyPage = (isEmptyPage: boolean) => {
    this.isEmptyPage = isEmptyPage;
  };

  setIsLoadedEmptyPage = (isLoadedEmptyPage: boolean) => {
    this.isLoadedEmptyPage = isLoadedEmptyPage;
  };

  get tooltipOptions() {
    if (!this.dragging) return null;

    const selectionLength = this.selection.length;
    const elementTitle = selectionLength && this.selection[0].title;
    const singleElement = selectionLength === 1;
    const filesCount = singleElement ? elementTitle : selectionLength;
    const { isSharedWithMeFolder, isCommonFolder } = this.treeFoldersStore;

    let operationName;

    if (this.authStore.isAdmin && isSharedWithMeFolder) {
      operationName = "copy";
    } else if (
      !this.authStore.isAdmin &&
      (isSharedWithMeFolder || isCommonFolder)
    ) {
      operationName = "copy";
    } else {
      operationName = "move";
    }

    return {
      filesCount,
      operationName,
    };
  }

  initFiles = () => initFilesImpl(this);

  setIsInit = (isInit: boolean) => {
    this.isInit = isInit;
  };

  reset = () => {
    this.isInit = false;
    this.clientLoadingStore.setIsLoaded(false);
    this.clientLoadingStore.setIsSectionHeaderLoading(true);
    this.clientLoadingStore.setIsSectionFilterLoading(true);
    this.clientLoadingStore.setIsSectionBodyLoading(true);
    this.clientLoadingStore.setIsArticleLoading(true);
    this.clientLoadingStore.setFirstLoad(true);

    this.alreadyFetchingRooms = false;

    this.files = EMPTY_ARRAY;
    this.folders = EMPTY_ARRAY;

    this.selection = EMPTY_ARRAY;
    this.bufferSelection = null;
    this.selected = "close";
  };

  resetSelections = () => {
    this.setSelection(EMPTY_ARRAY);
    this.setBufferSelection(null);
  };

  setFiles = (files: TFile[]) => {
    if (files.length === 0 && this.files.length === 0) return;

    const roomPartsToUnsub = this.files
      .filter(
        (f) =>
          !files.some((nf) => nf.id === f.id) &&
          SocketHelper?.socketSubscribers.has(`FILE-${f.id}`),
      )
      .map((f) => `FILE-${f.id}`);

    const roomPartsToSub = files
      .map((f) => `FILE-${f.id}`)
      .filter((f) => !SocketHelper?.socketSubscribers.has(f));

    if (roomPartsToUnsub.length > 0) {
      SocketHelper?.emit(SocketCommands.Unsubscribe, {
        roomParts: roomPartsToUnsub,
        individual: true,
      });
    }

    this.files = files;

    this.recoverEncryptedFilenamesForCurrentView();

    if (roomPartsToSub.length > 0) {
      SocketHelper?.emit(SocketCommands.Subscribe, {
        roomParts: roomPartsToSub,
        individual: true,
      });

      // this.files?.forEach((file) =>
      //   console.log("[WS] subscribe to file's changes", file.id, file.title)
      // );
    }

    this.createThumbnails();
  };

  setWebsites = (websites: TKnowledgeWebsite[]) => {
    if (websites.length === 0 && this.websites.length === 0) return;

    this.websites = websites;
  };

  /**
   * A website added to the open knowledge base, by this client or reported
   * by the socket: it takes its place in the list's order and counts in the
   * total. When that place is past the loaded websites and more of them are
   * still to come, the row is left to the page that holds it.
   */
  addWebsite = (website: TKnowledgeWebsite) => {
    if (this.websites.some((w) => w.id === website.id)) return;
    if (this._countedWebsiteIds.has(website.id)) return;

    this._countedWebsiteIds.add(website.id);
    this.selectedFolderStore.changeWebsitesCount(1);
    // The socket reports the website too and has the number read from the
    // server: when that read is back before this row is added, the number
    // already counts the website. It is read once more after the row.
    this.debounceSyncSelectedFolderCounts();

    const newFilter = this.filter.clone();
    newFilter.total += 1;

    const index = getWebsiteInsertIndex(
      this.websites,
      website,
      this.filter.sortBy,
      this.filter.sortOrder,
    );
    // The websites come before the files: once a file or a folder is loaded,
    // every website is.
    const allWebsitesLoaded =
      this.files.length + this.folders.length > 0 ||
      this.websites.length >= this.filter.total;

    if (index < this.websites.length || allWebsitesLoaded) {
      this.websites = [
        ...this.websites.slice(0, index),
        website,
        ...this.websites.slice(index),
      ];
    }
    this.setFilter(newFilter);
    this.setIsEmptyPage(false);
  };

  /** The indexing of a website of the open knowledge base started or ended. */
  updateWebsiteVectorizationStatus = (
    websiteId: number,
    status: VectorizationStatus,
    title?: string,
  ) => {
    const index = this.websites.findIndex((w) => w.id === websiteId);
    if (index < 0) return;

    this.websites = this.websites.map((website, i) =>
      i === index
        ? withVectorizationStatus(
            website,
            status,
            !!this.selectedFolderStore.security?.CreateWebsite,
            title,
          )
        : website,
    );
    this.updateSelection(this.websiteItems[index]);
  };

  /** Websites deleted from the open knowledge base, by this client or another. */
  removeWebsites = (websiteIds: number[]) => {
    const removed = this.websites.filter((w) => websiteIds.includes(w.id));
    if (removed.length === 0) return;

    const itemIds = removed.map((w) => getWebsiteItemId(w.id));

    const newFilter = this.filter.clone();
    newFilter.total = Math.max(newFilter.total - removed.length, 0);

    this.websites = this.websites.filter((w) => !websiteIds.includes(w.id));
    this.setFilter(newFilter);
    this.selectedFolderStore.changeWebsitesCount(-removed.length);

    if (this.selection.some((item) => itemIds.includes(item.id as string))) {
      this.setSelection(
        this.selection.filter((item) => !itemIds.includes(item.id as string)),
      );
    }

    if (
      this.bufferSelection &&
      itemIds.includes(this.bufferSelection.id as string)
    ) {
      this.setBufferSelection(null);
    }

    const loaded =
      this.websites.length + this.files.length + this.folders.length;

    if (!this.isFiltered && loaded === 0) {
      this.setIsEmptyPage(true);
    }

    // The server shifted the rest of the list up: the items that moved into
    // the loaded range would be skipped by the next page, so they are read
    // now, as removing files does.
    if (newFilter.total > loaded) {
      fetchShiftedItems(this, loaded, removed.length);
    }
  };

  /** The rows of the websites, as `filesList` shows them before the files. */
  get websiteItems(): TItem[] {
    if (this.websites.length === 0) return EMPTY_ARRAY;

    return buildWebsiteItems(this.websites, {
      roomId: this.selectedFolderStore.id,
      userId: this.userStore.user?.id,
      canEditRoom: !!this.selectedFolderStore.security?.EditRoom,
      canCreate: !!this.selectedFolderStore.security?.Create,
    });
  }

  setFolders = (folders: (TFolder | TRoom)[]) => {
    if (folders.length === 0 && this.folders.length === 0) return;

    const roomPartsToUnsub = this.folders
      .filter(
        (f) =>
          !folders.some((nf) => nf.id === f.id) &&
          SocketHelper?.socketSubscribers.has(`DIR-${f.id}`) &&
          this.selectedFolderStore.id !== f.id,
      )
      .map((f) => `DIR-${f.id}`);

    const roomPartsToSub = folders
      .map((f) => `DIR-${f.id}`)
      .filter((f) => !SocketHelper?.socketSubscribers.has(f));

    if (roomPartsToUnsub.length > 0) {
      SocketHelper?.emit(SocketCommands.Unsubscribe, {
        roomParts: roomPartsToUnsub,
        individual: true,
      });
    }

    this.folders = folders;

    if (roomPartsToSub.length > 0) {
      SocketHelper?.emit(SocketCommands.Subscribe, {
        roomParts: roomPartsToSub,
        individual: true,
      });
    }
  };

  getFileIndex = (id: number | string) => {
    const index = this.files.findIndex((x) => x.id === id);
    return index;
  };

  updateFileStatus = (index: number, status: FileStatus) => {
    if (index < 0) return;

    this.files[index].fileStatus = status;
  };

  updateFileLiveEditingBy = (
    index: number,
    activeEditors?: Record<string, string>,
  ) => {
    if (index < 0) return;

    this.files[index].activeEditors = activeEditors;
  };

  updateFileVectorizationStatus = (
    fileId: number | string,
    status: VectorizationStatus,
  ) => {
    const foundIndex = this.files.findIndex((file) => file.id === fileId);
    if (foundIndex < 0) return;

    this.files[foundIndex].vectorizationStatus = status;
  };

  updateRoomMute = (index: number, status: boolean) => {
    this.folders[index].mute = status;
    this.updateSelection(this.folders[index]);
  };

  // The rooms on screen after a tag change, patched from the change itself
  // rather than fetched again.
  //
  // How far it reaches is what the change says: binding a tag, unbinding it
  // and creating one are sent for one room and touch only that room, while
  // renaming or removing a tag changes the tag itself - and every room that
  // carries it. Rooms the change leaves alone are not written back at all, so
  // nothing observing them re-renders.
  applyTagChange = (change: TagChange) => {
    const roomId = isSharedTagChange(change) ? undefined : change.roomId;

    const patched: (TFolder | TRoom)[] = [];

    const next = this.folders.map((folder) => {
      if (roomId !== undefined && String(folder.id) !== String(roomId)) {
        return folder;
      }

      const tags = "tags" in folder ? folder.tags : undefined;

      if (!Array.isArray(tags)) return folder;

      const tagsNext = applyTagChangeToRoomTags(tags, change);

      if (tagsNext === tags) return folder;

      const updated = { ...folder, tags: tagsNext };

      patched.push(updated);

      return updated;
    });

    if (patched.length === 0) return;

    // One write rather than one per room. `updateFolder` would do a write and
    // a selection pass each time, and every write to the list invalidates the
    // computed the selection pass reads - so a rename across many rooms paid
    // for the whole list again per room. The rooms themselves are the same
    // ones, so nothing needs re-subscribing.
    this.folders = next;

    // Selection and buffer selection hold the objects that were just replaced,
    // so they are re-pointed at the new ones. Only the rooms they actually
    // hold: `updateSelection` writes to both of them and scans the computed
    // list, and doing that for a room nobody selected is a render for nothing.
    const selectedIds = new Set<number | string | undefined>(
      this.selection.map((item) => item.id),
    );

    selectedIds.add(this.bufferSelection?.id);

    patched.forEach((folder) => {
      if (selectedIds.has(folder.id)) this.updateSelection(folder);
    });
  };

  setFile = (file: TFile) => {
    const index = this.files.findIndex((x) => x.id === file.id);

    if (index !== -1) {
      this.files[index] = file;
      this.createThumbnail(file);
      this.updateSelection(file);
    }
  };

  removeStaleItemFromSelection = (item: TItem) => {
    if (!item.parentId) {
      if (this.activeFiles.some((elem) => elem.id === item.id)) return;
    } else if (this.activeFolders.some((elem) => elem.id === item.id)) return;

    if (
      this.bufferSelection?.id === item.id &&
      this.bufferSelection?.fileType === item.fileType
    ) {
      return this.setBufferSelection(null);
    }

    const newSelection = this.selection.filter(
      (select) => !(select.id === item.id && select.fileType === item.fileType),
    );
    this.setSelection(newSelection);
  };

  updateSelection = (item: TItem) => updateSelectionImpl(this, item);

  getFolderIndex = (id: number | string) => {
    const index = this.folders.findIndex((x) => x.id === id);
    return index;
  };

  updateFolder = (index: number, folder: TFolder | TRoom) => {
    if (index !== -1) this.folders[index] = folder;

    this.updateSelection(folder);
  };

  setFolder = (folder: TFolder | TRoom) => {
    const index = this.getFolderIndex(folder.id);

    this.updateFolder(index, folder);
  };

  getFilesChecked = (file: TItem, selected: string) =>
    isFileChecked(file, selected, {
      activeFiles: this.activeFiles,
      activeFolders: this.activeFolders,
    });

  getFilesBySelected = (files: TItem[], selected: string) =>
    filterFilesBySelected(files, selected, {
      activeFiles: this.activeFiles,
      activeFolders: this.activeFolders,
    });

  setSelected = (selected: string, clearBuffer = true) => {
    if (selected === "close" || selected === "none") {
      clearBuffer && this.setBufferSelection(null);

      if (this.hotkeyCaret) this.setHotkeyCaretStart(this.hotkeyCaret);
    }

    this.selected = selected;
    const files = this.filesList;
    this.setSelection(this.getFilesBySelected(files, selected));
  };

  setHotkeyCaret = (hotkeyCaret: Nullable<TItem>) => {
    if (hotkeyCaret || this.hotkeyCaret) {
      this.hotkeyCaret = hotkeyCaret;
    }
  };

  setHotkeyCaretStart = (hotkeyCaretStart: Nullable<TItem>) => {
    this.hotkeyCaretStart = hotkeyCaretStart;
  };

  setSelection = (selection: TItem[]) => {
    this.selection = selection;
  };

  getSelection = () => {
    return this.selection;
  };

  setSelections = (added: Element[], removed: Element[], clear = false) =>
    setSelectionsImpl(this, added, removed, clear);

  setBufferSelection = (bufferSelection: Nullable<TItem>) => {
    // console.log("setBufferSelection", bufferSelection);
    this.bufferSelection = bufferSelection;
  };

  setIsLoadedFetchFiles = (isLoadedFetchFiles: boolean) => {
    this.isLoadedFetchFiles = isLoadedFetchFiles;
  };

  setFilesFilter = (
    filter: TFilesFilter,
    folderId: Nullable<number | string> = null,
  ) => setFilesFilterImpl(this, filter, folderId);

  resetUrl = () => {
    // tempFilter may still be null here (old JS passed it
    // through unchecked); the erased cast keeps the same runtime value.
    this.setFilesFilter(this.tempFilter as TFilesFilter);
  };

  setRoomsFilter = (filter: TRoomsFilter) => setRoomsFilterImpl(this, filter);

  setFilter = (filter: TFilesFilter) => {
    filter.pageCount = 100;
    this.filter = filter;
  };

  // A 403 inside a room usually means the user's role in it was lowered while
  // the tab missed the socket event. Re-reading the open folder brings its
  // rights up to date, or shows the "room not available" page if access is
  // gone. fetchFiles reads the folder with skipRedirect, so this cannot
  // trigger the 403 handler again.
  refreshRightsAfterForbidden = () => {
    if (this.selectedFolderStore.isRootFolder) return;

    this.refreshFiles().catch((e) => console.error(e));
  };

  refreshFiles = async () => {
    const res = await this.fetchFiles(this.selectedFolderStore.id, this.filter);
    return res;
  };

  fetchFiles = (
    folderId: Nullable<number | string>,
    filter?: Nullable<TFilesFilter>,
    clearFilter = true,
    withSubfolders = false,
    clearSelection = true,
  ): Promise<unknown> =>
    fetchFilesImpl(
      this,
      folderId,
      filter,
      clearFilter,
      withSubfolders,
      clearSelection,
    );

  watchPrivateRoomsSection = (
    appsStore: Pick<AppsStore, "isPrivateRoomsSectionAvailable" | "isInstalled">,
  ) => {
    this.appsStore = appsStore;

    reaction(
      () => appsStore.isPrivateRoomsSectionAvailable,
      () => {
        // Spec: private-rooms/sidebar-section, "The folder tree follows a switch of the E2E rooms app"
        Promise.resolve(this.treeFoldersStore.fetchTreeFolders()).catch(
          () => {},
        );
        refetchRoomsListOnSectionChangeImpl(this);
      },
    );
  };

  fetchRooms = (
    folderId: Nullable<number | string>,
    filter?: Nullable<TRoomsFilter>,
    clearFilter = true,
    withSubfolders = false,
    clearSelection = true,
  ): Promise<unknown> =>
    fetchRoomsImpl(
      this,
      folderId,
      filter,
      clearFilter,
      withSubfolders,
      clearSelection,
    );

  setCustomRoomQuota = async (
    itemsIDs: (number | string)[],
    quotaSize: number | string,
    inRoom = false,
  ) => {
    const { href } = window.location;
    // rooms quota endpoints are typed with numeric ids;
    // string ids pass through unchanged at runtime.
    const rooms = await api.rooms.setCustomRoomQuota(
      itemsIDs as number[],
      +quotaSize,
    );

    if (!inRoom) await refreshRoomsAfterQuotaChangeImpl(this, href);

    return rooms;
  };

  resetRoomQuota = async (itemsIDs: (number | string)[], inRoom = false) => {
    const { href } = window.location;
    const rooms = await api.rooms.resetRoomQuota(itemsIDs as number[]);

    if (!inRoom) await refreshRoomsAfterQuotaChangeImpl(this, href);

    return rooms;
  };

  setAlreadyFetchingRooms = (alreadyFetchingRooms: boolean) => {
    this.alreadyFetchingRooms = alreadyFetchingRooms;
  };

  isFileSelected = (fileId?: number | string, parentId?: number | string) => {
    const item = this.selection.find(
      (x) => x.id === fileId && x.parentId === parentId,
    );

    return item !== undefined;
  };

  selectFile = (file: TItem) => {
    const { id, parentId } = file;
    const isFileSelected = this.isFileSelected(id, parentId);
    if (!isFileSelected) this.selection = [...this.selection, file];
  };

  deselectFile = (file: TItem) => {
    const { id, parentId } = file;
    const isFileSelected = this.isFileSelected(id, parentId);
    if (isFileSelected) {
      const selectionIndex = this.selection.findIndex(
        (x) => x.parentId === parentId && x.id === id,
      );

      if (selectionIndex !== -1) {
        this.setSelection(
          this.selection.filter((x, index) => index !== selectionIndex),
        );
      }
    }
  };

  getFilesContextOptions = (item: TItem, optionsToRemove: string[] = []) =>
    buildContextOptions(item, optionsToRemove, {
      treeFoldersStore: this.treeFoldersStore,
      selectedFolderStore: this.selectedFolderStore,
      settingsStore: this.settingsStore,
      accessRightsStore: this.accessRightsStore,
      publicRoomStore: this.publicRoomStore,
      pluginStore: this.pluginStore,
      userStore: this.userStore,
      filesSettingsStore: this.filesSettingsStore,
      dialogsStore: this.dialogsStore,
      roomsFilter: this.roomsFilter,
      filterType: this.filterType,
      filterSearch: this.filterSearch,
      filter: this.filter,
      isRoomsSectionOff: this.isRoomsSectionOff,
    });

  createFile = async (
    folderId: number | string,
    title: string,
    templateId?: number,
    formUrl?: string,
    formId?: number,
  ) => {
    return api.files.createFile(folderId, title, templateId, formUrl, formId);
  };

  setRoomCreated = (roomCreated: boolean) => {
    this.roomCreated = roomCreated;
  };

  createRoom = (roomParams: TCreateRoomData) => {
    this.roomCreated = true;
    return api.rooms.createRoom(roomParams);
  };

  updateRoomPin = (item: number | string) => {
    const idx = this.folders.findIndex((folder) => folder.id === item);

    if (idx === -1) return;
    this.folders[idx].pinned = !this.folders[idx].pinned;
  };

  scrollToTop = () => scrollToTopImpl(this);

  removeFiles = (
    fileIds?: Nullable<(number | string)[]>,
    folderIds?: Nullable<(number | string)[]>,
    showToast?: Nullable<() => void>,
    destFolderId?: Nullable<number | string>,
  ) => removeFilesImpl(this, fileIds, folderIds, showToast, destFolderId);

  updateFile = (fileId: number | string, title: string) => {
    return api.files
      .updateFile(fileId, title)
      .then((file) => this.setFile(file));
  };

  recoverEncryptedFilenamesForCurrentView = () =>
    recoverEncryptedFilenamesForCurrentViewImpl(this);

  setClientSearchQuery = (query: Nullable<string>) =>
    setClientSearchQueryImpl(this, query);

  clearClientSearch = () => clearClientSearchImpl(this);

  setPendingClientSearch = (
    pending: Nullable<{ folderId: number | string; query: string }>,
  ) => {
    this.pendingClientSearch = pending;
  };

  ensureEncryptedFilenameForFile = (file: TFile) =>
    ensureEncryptedFilenameForFileImpl(this, file);

  syncEncryptedRoom = () => syncEncryptedRoomImpl(this);

  maybeBackfillEncryptedRoom = (
    roomId: Nullable<number | string>,
    security?: Nullable<{ EditRoom?: boolean }>,
  ) => maybeBackfillEncryptedRoomImpl(this, roomId, security);

  renameFolder = (folderId: number | string, title: string) => {
    // api.files.renameFolder is typed with a numeric
    // folderId; the erased cast keeps the runtime pass-through of string ids.
    return api.files.renameFolder(folderId as number, title).then((folder) => {
      this.setFolder(folder);
    });
  };

  getFilesCount = () => {
    const { filesCount, foldersCount } = this.selectedFolderStore;
    return filesCount + this.folders.length > 0
      ? this.folders.length
      : foldersCount;
  };

  getServiceFilesCount = () => {
    const filesLength = this.files ? this.files.length : 0;
    const foldersLength = this.folders ? this.folders.length : 0;
    return filesLength + foldersLength;
  };

  get canShare() {
    const folderType = this.selectedFolderStore.rootFolderType;
    const isVisitor =
      (this.userStore.user && this.userStore.user.isVisitor) || false;

    if (isVisitor) {
      return false;
    }

    switch (folderType) {
      case FolderType.USER:
        return true;
      case FolderType.SHARE:
        return true;
      case FolderType.COMMON:
        return this.authStore.isAdmin;
      case FolderType.TRASH:
        return false;
      case FolderType.Favorites:
        return true; // false;
      case FolderType.Recent:
        return true; // false;
      case FolderType.Privacy:
        return true;
      default:
        return false;
    }
  }

  get currentFilesCount() {
    const serviceFilesCount = this.getServiceFilesCount();
    const filesCount = this.getFilesCount();
    return this.selectedFolderStore.providerItem
      ? serviceFilesCount
      : filesCount;
  }

  get iconOfDraggedFile() {
    const { getIcon } = this.filesSettingsStore;

    if (this.selection.length === 1) {
      return getIcon(
        32,
        this.selection[0].fileExst,
        this.selection[0].providerKey,
      );
    }
    return null;
  }

  get isHeaderVisible() {
    return this.selection.length > 0;
  }

  // The websites of a knowledge base are rows of the list as well, and
  // "select all" takes them, so they count here.
  get isHeaderIndeterminate() {
    const itemsCount =
      this.files.length + this.folders.length + this.websites.length;
    return this.isHeaderVisible && this.selection.length
      ? this.selection.length < itemsCount
      : false;
  }

  get isHeaderChecked() {
    const itemsCount =
      this.files.length + this.folders.length + this.websites.length;
    return this.isHeaderVisible && this.selection.length === itemsCount;
  }

  get hasCommonFolder() {
    return (
      this.treeFoldersStore.commonFolder &&
      this.selectedFolderStore.pathParts &&
      this.treeFoldersStore.commonFolder.id ===
        this.selectedFolderStore.pathParts[0].id
    );
  }

  setFirsElemChecked = (checked: boolean) => {
    this.firstElemChecked = checked;
  };

  setHeaderBorder = (headerBorder: boolean) => {
    this.headerBorder = headerBorder;
  };

  get canCreate() {
    switch (this.selectedFolderStore.rootFolderType) {
      case FolderType.USER:
      case FolderType.Rooms:
      case FolderType.PrivateRooms:
        return true;
      case FolderType.SHARE: {
        const canCreateInSharedFolder = this.selectedFolderStore.access === 1;
        return (
          !this.selectedFolderStore.isRootFolder && canCreateInSharedFolder
        );
      }
      case FolderType.COMMON:
        return this.authStore.isAdmin;
      case FolderType.Privacy:
      case FolderType.Archive:
      case FolderType.TRASH:
      default:
        return false;
    }
  }

  get filterType() {
    return this.filter.filterType;
  }

  get filterSearch() {
    return this.filter.search;
  }

  getItemUrl = (
    id: number | string | undefined,
    isFolder: boolean | undefined,
    needConvert: boolean | undefined,
    canOpenPlayer: boolean | undefined,
    shareKey?: string,
  ) => {
    return buildItemUrl(
      id,
      isFolder,
      needConvert,
      canOpenPlayer,
      {
        categoryType: this.categoryType,
        publicRoomStore: this.publicRoomStore,
      },
      shareKey,
    );
  };

  getFilesListItems = (items: TItem[]): TItem[] =>
    buildFilesListItems(items, {
      fileItemsList: this.pluginStore.fileItemsList,
      enablePlugins: this.settingsStore.enablePlugins,
      getIcon: this.filesSettingsStore.getIcon,
      getThirdPartyIcon: this.thirdPartyStore.getThirdPartyIcon,
      getItemUrl: this.getItemUrl,
      getFilesContextOptions: this.getFilesContextOptions,
      folders: this.folders,
      isRecycleBinFolder: this.treeFoldersStore.isRecycleBinFolder,
      encryptedFilenameCacheVersion: this.encryptedFilenameCacheVersion,
    });

  get filesList() {
    // return [...this.folders, ...this.files];

    const newFolders = [...this.folders];
    const orderItems = [...this.folders, ...this.files].filter(
      (x: TItem) => x.order,
    );

    const { isVDRRoomRoot, isRoot, isSharedWithMeFolderRoot } =
      this.treeFoldersStore;

    if (
      (isVDRRoomRoot || (isSharedWithMeFolderRoot && !isRoot)) &&
      orderItems.length > 0
    ) {
      this.isEmptyPage && this.setIsEmptyPage(false);

      // `order` is guaranteed by the `.filter((x) => x.order)`
      // above; the non-null assertions keep the same unchecked access.
      orderItems.sort((a: TItem, b: TItem) => {
        if (a.order!.includes(".")) {
          return getOrderIndex(a.order!) - getOrderIndex(b.order!);
        }

        return Number(a.order) - Number(b.order);
      });

      return applyClientSearchImpl(this, this.getFilesListItems(orderItems));
    }

    newFolders.sort((a, b) => {
      const firstValue = a.pinned ? 1 : 0;
      const secondValue = b.pinned ? 1 : 0;

      return secondValue - firstValue;
    });

    const items = [...newFolders, ...this.files];

    if (items.length + this.websites.length > 0 && this.isEmptyPage) {
      this.setIsEmptyPage(false);
    }

    // The websites of a knowledge base come first, as the server pages them.
    return applyClientSearchImpl(this, [
      ...this.websiteItems,
      ...this.getFilesListItems(items),
    ]);
  }

  // Progress of decrypted-name recovery for the loaded folder, used by the
  // client-search UI ("Decrypting names… N/M").
  get clientSearchProgress() {
    // register the MobX dependency on filename-cache writes
    void this.encryptedFilenameCacheVersion;
    const encryptedFiles = this.files.filter((f) => f.encrypted && f.id);
    const decrypted = encryptedFiles.filter((f) =>
      getCachedEncryptedFilename(f.id),
    ).length;
    return { total: encryptedFiles.length, decrypted };
  }

  get cbMenuItems() {
    const { isDocument, isPresentation, isSpreadsheet, isArchive, isDiagram } =
      this.filesSettingsStore;
    const { isRecentFolder } = this.treeFoldersStore;

    let cbMenu: (string | FilterType)[] = ["all"];
    const filesItems: TItem[] = [...this.files, ...this.folders];

    if (this.folders.length) {
      this.folders.forEach((item) => {
        if (item.roomType && RoomsTypes[item.roomType]) {
          cbMenu.push(`room-${RoomsTypes[item.roomType]}`);
        } else {
          cbMenu.push(FilterType.FoldersOnly);
        }
      });
    }

    filesItems.forEach((item) => {
      if (isDocument(item.fileExst!)) cbMenu.push(FilterType.DocumentsOnly);
      else if (isPresentation(item.fileExst!))
        cbMenu.push(FilterType.PresentationsOnly);
      else if (isSpreadsheet(item.fileExst!))
        cbMenu.push(FilterType.SpreadsheetsOnly);
      else if (item.viewAccessibility?.ImageView)
        cbMenu.push(FilterType.ImagesOnly);
      else if (item.viewAccessibility?.MediaView)
        cbMenu.push(FilterType.MediaOnly);
      else if (isArchive(item.fileExst!)) cbMenu.push(FilterType.ArchiveOnly);
      else if (isDiagram(item.fileExst!)) cbMenu.push(FilterType.DiagramsOnly);
    });

    const hasFiles = cbMenu.some(
      (elem) =>
        elem !== "all" &&
        elem !== `room-${FilterType.FoldersOnly}` &&
        elem !== `room-${(RoomsType as TRemovedRoomsTypes).FillingFormsRoom}` &&
        elem !== `room-${RoomsType.CustomRoom}` &&
        elem !== `room-${RoomsType.EditingRoom}` &&
        elem !== `room-${(RoomsType as TRemovedRoomsTypes).ReviewRoom}` &&
        elem !== `room-${RoomsType.FormRoom}` &&
        elem !== `room-${(RoomsType as TRemovedRoomsTypes).ReadOnlyRoom}` &&
        elem !== `room-${RoomsType.PublicRoom}` &&
        elem !== `room-${RoomsType.VirtualDataRoom}`,
    );

    if (hasFiles && !isRecentFolder) cbMenu.push(FilterType.FilesOnly);

    cbMenu = cbMenu.filter((item, index) => cbMenu.indexOf(item) === index);

    return cbMenu;
  }

  get sortedFiles() {
    const {
      isDiagram,
      isDocument,
      isMasterFormExtension,
      isPresentation,
      isSpreadsheet,
    } = this.filesSettingsStore;

    const sortedFiles: {
      documents: TItem[];
      spreadsheets: TItem[];
      presentations: TItem[];
      masterForms: TItem[];
      pdfForms: TItem[];
      diagrams: TItem[];
      other: TItem[];
    } = {
      documents: [],
      spreadsheets: [],
      presentations: [],
      masterForms: [],
      pdfForms: [],
      diagrams: [],
      other: [],
    };

    let selection: TItem[] = this.selection.length
      ? this.selection
      : this.bufferSelection
        ? [this.bufferSelection]
        : EMPTY_ARRAY;

    // A website of a knowledge base is not downloaded: it has no place in
    // the groups of "Download as", where it would pass for a folder.
    selection = JSON.parse(JSON.stringify(withoutWebsites(selection)));

    selection.forEach((item) => {
      item.checked = true;
      item.format = null;

      if (
        item.fileExst &&
        item.viewAccessibility?.CanConvert &&
        !isTooLargeToConvert(item)
      ) {
        if (isSpreadsheet(item.fileExst)) {
          sortedFiles.spreadsheets.push(item);
        } else if (isPresentation(item.fileExst)) {
          sortedFiles.presentations.push(item);
        } else if (isMasterFormExtension(item.fileExst)) {
          sortedFiles.masterForms.push(item);
        } else if (isDiagram(item.fileExst)) {
          sortedFiles.diagrams.push(item);
        } else if (!item.isPDFForm && isDocument(item.fileExst)) {
          sortedFiles.documents.push(item);
        } else if (item.isPDFForm) {
          sortedFiles.pdfForms.push(item);
        } else {
          sortedFiles.other.push(item);
        }
      } else {
        sortedFiles.other.push(item);
      }
    });

    return sortedFiles;
  }

  get userAccess() {
    switch (this.selectedFolderStore.rootFolderType) {
      case FolderType.USER:
        return true;
      case FolderType.SHARE:
        return false;
      case FolderType.COMMON:
        return (
          this.authStore.isAdmin ||
          this.selection.some((x) => x.access === 0 || x.access === 1)
        );
      case FolderType.Privacy:
        return true;
      case FolderType.TRASH:
        return true;
      default:
        return false;
    }
  }

  get isAccessedSelected() {
    return (
      this.selection.length &&
      this.selection.every((x) => x.access === 1 || x.access === 0)
    );
  }

  // get isThirdPartyRootSelection() {
  //   const withProvider = this.selection.find((x) => x.providerKey);
  //   return withProvider && withProvider.rootFolderId === withProvider.id;
  // }

  get isThirdPartySelection() {
    const withProvider = this.selection.find((x) => x.providerKey);
    return !!withProvider;
  }

  get canConvertSelected() {
    const selection = this.selection.length
      ? this.selection
      : this.bufferSelection
        ? [this.bufferSelection]
        : EMPTY_ARRAY;

    return selection.some((selected) => {
      if (
        selected.isFolder === true ||
        !selected.fileExst ||
        !selected.viewAccessibility
      )
        return false;

      if (isTooLargeToConvert(selected)) return false;

      return selected.viewAccessibility?.CanConvert;
    });
  }

  get isViewedSelected() {
    return this.selection.some((selected) => {
      if (selected.isFolder === true || !selected.fileExst) return false;
      return selected.viewAccessibility?.WebView;
    });
  }

  get isMediaSelected() {
    return this.selection.some((selected) => {
      if (selected.isFolder === true || !selected.fileExst) return false;
      return (
        selected.viewAccessibility?.ImageView ||
        selected.viewAccessibility?.MediaView
      );
    });
  }

  get selectionTitle() {
    if (this.selection.length === 0 && this.bufferSelection) {
      return this.bufferSelection.title;
    }

    return this.selection.find((el) => el.title)?.title || null;
  }

  get hasRoomsToResetQuota() {
    const canResetCustomQuota = (item: TItem) => {
      const { isDefaultQuotaSetForRoomType } =
        this.authStore.currentQuotaStore;

      if (!isDefaultQuotaSetForRoomType(item.roomType)) return false;

      if (item.providerKey) return false;

      return item.security?.EditRoom && item.isCustomQuota;
    };

    if (this.hasOneSelection && this.isThirdPartySelection) return false;

    const rooms = this.selection.filter((x) => canResetCustomQuota(x));

    return rooms.length > 0;
  }

  get hasRoomsToDisableQuota() {
    const { isDefaultQuotaSetForRoomType } = this.authStore.currentQuotaStore;

    // A room of the AI section follows the AI Chat quota setting.
    const canDisableQuota = (item: TItem) => {
      if (!isDefaultQuotaSetForRoomType(item.roomType)) return false;

      return item.security?.EditRoom;
    };

    if (this.hasOneSelection && this.isThirdPartySelection) return false;

    const rooms = this.selection.filter((x) => canDisableQuota(x));

    return rooms.length > 0;
  }

  get hasRoomsToChangeQuota() {
    const { isDefaultQuotaSetForRoomType } = this.authStore.currentQuotaStore;

    const canChangeQuota = (item: TItem) => {
      if (!isDefaultQuotaSetForRoomType(item.roomType)) return false;

      return item.security?.EditRoom;
    };

    if (this.hasOneSelection && this.isThirdPartySelection) return false;

    const rooms = this.selection.filter((x) => canChangeQuota(x));

    return rooms.length > 0;
  }

  get hasOneSelection() {
    return this.selection.length === 1;
  }

  get hasSelection() {
    return !!this.selection.length;
  }

  get hasBufferSelection() {
    return !!this.bufferSelection;
  }

  /**
   * Items the current drag carries. A buffer selection wins over the checkbox
   * selection — dragging an unselected row by its name sets it (see
   * `withFileActions.onMouseDown`), and both `moveDragItems` and the drag
   * tooltip resolve the payload the same way.
   */
  get draggedItems(): TItem[] {
    return this.bufferSelection ? [this.bufferSelection] : this.selection;
  }

  /** Dragged files only — folders are not attachable to the AI chat. */
  get draggedFiles(): TItem[] {
    return this.draggedItems.filter((item) => !item.isFolder);
  }

  get isEmptyFilesList() {
    // A client-side search empties the *derived* list, not the raw arrays.
    // While the search warm-up runs, the list is not "empty" yet — a match
    // may still be undecrypted.
    if (this.clientSearchQuery) {
      return !this.clientSearchLoading && this.filesList.length <= 0;
    }

    const filesList = [...this.files, ...this.folders];
    return filesList.length + this.websites.length <= 0;
  }

  get hasNew() {
    const newFiles = [...this.files, ...this.folders].filter(
      (item: TItem) =>
        (item.fileStatus! & FileStatus.IsNew) === FileStatus.IsNew,
    );
    return newFiles.length > 0;
  }

  get allFilesIsEditing() {
    const hasFolders = this.selection.find(
      (x) => !x.fileExst || !x.contentLength,
    );
    if (!hasFolders) {
      return this.selection.every((x) => x.isEditing);
    }
    return false;
  }

  getFileInfo = async (
    id: number | string,
    share?: string,
    skipRedirect?: boolean,
  ) => {
    const fileInfo = await api.files.getFileInfo(id, share, skipRedirect);
    this.setFile(fileInfo);

    return fileInfo;
  };

  getFolderInfo = async (id: number | string, skipRedirect?: boolean) => {
    const folderInfo = await api.files.getFolderInfo(id, skipRedirect);
    this.setFolder(folderInfo);
    return folderInfo;
  };

  openDocEditor = (
    id: number | string,
    preview = false,
    shareKey: Nullable<string> = null,
    editForm = false,
    fillForm = false,
    targetWindow: Nullable<Window> = null,
  ) =>
    openDocEditorImpl(
      this,
      id,
      preview,
      shareKey,
      editForm,
      fillForm,
      targetWindow,
    );

  createThumbnails = async (files: Nullable<TFile[]> = null) =>
    createThumbnailsImpl(this, files);

  createThumbnail = async (file?: TFile) => createThumbnailImpl(this, file);

  setIsUpdatingRowItem = (updating: boolean) => {
    this.isUpdatingRowItem = updating;
  };

  setPasswordEntryProcess = (process: boolean) => {
    this.passwordEntryProcess = process;
  };

  setEnabledHotkeys = (enabledHotkeys: boolean) => {
    this.enabledHotkeys = enabledHotkeys;
  };

  setCreatedItem = (createdItem: TCreatedItem) => {
    this.createdItem = createdItem;

    // if (createdItem?.type == "file") {
    //   console.log(
    //     "[WS] subscribe to file's changes",
    //     createdItem.id,
    //     createdItem.title
    //   );

    //   SocketHelper?.emit({
    //     command: "subscribe",
    //     data: { roomParts: `FILE-${createdItem.id}`, individual: true },
    //   });
    // }
  };

  setScrollToItem = (item: TCreatedItem) => {
    this.scrollToItem = item;
  };

  getIsEmptyTrash = async () => getIsEmptyTrashImpl(this);

  setTrashIsEmpty = (isEmpty: boolean) => {
    this.trashIsEmpty = isEmpty;
  };

  setMainButtonMobileVisible = (visible: boolean) => {
    this.mainButtonMobileVisible = visible;
  };

  get indexColumnSize() {
    if (!this.selectedFolderStore.isIndexedFolder) return 0;

    const minWidth = 33;
    const maxIndexLength = 5;

    const lastFile = this.filesList[this.filesList.length - 1];

    const orderLength = lastFile?.order?.length ?? 0;

    if (orderLength > maxIndexLength) {
      return minWidth + maxIndexLength * 3;
    }

    return minWidth + orderLength * 2;
  }

  get isPrivateRoomsSectionAvailable() {
    return !!this.appsStore?.isPrivateRoomsSectionAvailable;
  }

  // The Rooms app is switched off (Settings -> Apps, standalone only). The
  // server still grants CreateRoomFrom then, so every "Create room" entry
  // point checks this too: a room created from a file would land in a section
  // nobody can open, and take the file with it.
  get isRoomsSectionOff() {
    return !!this.appsStore && !this.appsStore.isInstalled("ai-rooms");
  }

  get hasMoreFiles() {
    const {
      isRoomsFolder,
      isArchiveFolder,
      isTemplatesFolder,
      isRecentFolder,
      isFormsFolder,
      isAiSectionFolder,
    } = this.treeFoldersStore;

    // Only 100 files on recent page should be shown
    if (isRecentFolder) return false;

    // During client-side search the list is client-owned: pages are loaded by
    // the search loop, not by infinite scroll.
    if (this.clientSearchQuery) return false;

    // The Forms section is a rooms listing (served via searchArea=Forms), so
    // its pagination total lives on roomsFilter, not the files filter.
    const isRooms =
      isRoomsFolder || isArchiveFolder || isTemplatesFolder || isFormsFolder || isAiSectionFolder;
    const filterTotal = isRooms ? this.roomsFilter.total : this.filter.total;

    if (this.clientLoadingStore.isLoading) return false;
    return this.filesList.length < filterTotal;
  }

  setFilesIsLoading = (filesIsLoading: boolean) => {
    this.filesIsLoading = filesIsLoading;
  };

  fetchMoreFiles = async () => fetchMoreFilesImpl(this);

  withCtrlSelect = (item: TItem) => withCtrlSelectImpl(this, item);

  withShiftSelect = (item: TItem) => withShiftSelectImpl(this, item);

  get disableDrag() {
    const {
      isRecycleBinFolder,
      isRoomsFolder,
      isArchiveFolder,
      isFavoritesFolder,
      isRecentFolder,
      isAiSectionFolder,
    } = this.treeFoldersStore;

    return (
      isRecycleBinFolder ||
      isRoomsFolder ||
      isArchiveFolder ||
      isFavoritesFolder ||
      isRecentFolder ||
      isAiSectionFolder
    );
  }

  get roomsForRestore() {
    return this.folders.filter((f) => f.security.Move);
  }

  get roomsForDelete() {
    return this.folders.filter((f) => f.security.Delete);
  }

  getRooms = async (filter: Partial<TRoomsFilter>) => {
    const userId = this.userStore.user && this.userStore.user.id;
    // RoomsFilter.getDefault types userId as
    // `string | undefined` but the old JS passes `null` when there is no
    // user; the erased cast keeps the exact runtime value.
    const newFilter = RoomsFilter.getDefault(userId as string);
    Object.assign(newFilter, filter);

    return api.rooms.getRooms(newFilter);
  };

  setHotkeysClipboard = (hotkeysClipboard?: TItem[]) => {
    this.hotkeysClipboard = hotkeysClipboard || this.selection;
  };

  getPrimaryLink = async (roomId: number | string) => {
    const link = await api.rooms.getPrimaryLink(roomId);
    return link;
  };

  setInRoomFolder = (roomId: number | string, inRoom: boolean) => {
    const newFolders = this.folders;
    const folderIndex = newFolders.findIndex((r) => r.id === roomId);

    const isRoot = this.selectedFolderStore.isRootFolder;

    if (!isRoot) {
      this.selectedFolderStore.setInRoom(true);
    } else if (folderIndex > -1) {
      newFolders[folderIndex].inRoom = inRoom;
      this.setFolders(newFolders);

      if (
        this.bufferSelection &&
        this.bufferSelection.id === newFolders[folderIndex].id
      ) {
        const newBufferSelection = { ...this.bufferSelection };
        newBufferSelection.inRoom = inRoom;
        this.setBufferSelection(newBufferSelection);
      }
    }
  };

  updateRoom = (oldRoom: TItem, newRoom: TFolder | TRoom) => {
    // After rename of room with providerKey, it's id value changes too
    if (oldRoom.providerKey) {
      let index = this.getFolderIndex(oldRoom.id!);

      if (index === -1) {
        index = this.getFolderIndex(newRoom.id);
      }

      return this.updateFolder(index, newRoom);
    }

    this.setFolder(newRoom);
  };

  get isFiltered() {
    // An active client-side search (private rooms) is a filter, even though
    // it never touches FilesFilter — the "no results" empty view depends on
    // this.
    if (this.clientSearchQuery) return true;

    const {
      isRoomsFolder,
      isArchiveFolder,
      isFormsFolder,
      isAiSectionFolder,
      isTemplatesFolder,
    } = this.treeFoldersStore;

    const {
      subjectId,
      subjectOwnerId,
      filterValue,
      withSubfolders: withRoomsSubfolders,
      searchInContent: searchInContentRooms,
      tags,
      withoutTags,
      quotaFilter,
      provider,
    } = this.roomsFilter;

    const {
      authorType,
      roomId,
      search,
      withSubfolders,
      filterType,
      searchInContent,
      sharedBy,
    } = this.filter;

    const isFiltered =
      isRoomsFolder ||
      isArchiveFolder ||
      isFormsFolder ||
      isAiSectionFolder ||
      isTemplatesFolder
        ? filterValue ||
          this.roomsFilter.hasTypeFilter() ||
          provider ||
          withRoomsSubfolders ||
          searchInContentRooms ||
          subjectId ||
          subjectOwnerId ||
          tags ||
          withoutTags ||
          quotaFilter ||
          this.roomsFilter.hasMetadataFilter()
        : authorType ||
          roomId ||
          search ||
          withSubfolders ||
          filterType ||
          searchInContent ||
          sharedBy ||
          this.filter.hasMetadataFilter();

    return isFiltered;
  }

  get needResetFilesSelection() {
    return this.selection.length > 1;
  }

  get showNewFilesInList() {
    if (
      this.selectedFolderStore.isIndexedFolder &&
      this.filesList.length < this.filter.total
    ) {
      return false;
    }

    return true;
  }

  setMainButtonVisible = (mainButtonVisible: boolean) => {
    this.mainButtonVisible = mainButtonVisible;
  };

  clearActiveOperations = (
    fileIds: Nullable<(number | string)[]> = EMPTY_ARRAY,
    folderIds: Nullable<(number | string)[]> = EMPTY_ARRAY,
  ) => {
    const newActiveFiles = this.activeFiles.filter(
      (el) => !fileIds?.includes(el.id),
    );
    const newActiveFolders = this.activeFolders.filter(
      (el) => !folderIds?.includes(el.id),
    );

    this.setActiveFiles(newActiveFiles);
    this.setActiveFolders(newActiveFolders);
  };
}

export default FilesStore;
