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

import {
  EmployeeType,
  FilesSelectorFilterTypes,
  RoomSearchArea,
  ShareAccessRights,
  Events,
} from "@docspace/shared/enums";
import type { FilterType, RoomsType } from "@docspace/shared/enums";
import { makeAutoObservable, runInAction } from "mobx";
import type { RefObject } from "react";

import TrashIconSvgUrl from "PUBLIC_DIR/images/delete.react.svg?url";
import PenSvgUrl from "PUBLIC_DIR/images/pencil.react.svg?url";
import UploadSvgUrl from "PUBLIC_DIR/images/actions.upload.react.svg?url";
import { CategoryType, ROOM_ACTION_KEYS } from "@docspace/shared/constants";
import RoomsFilter from "@docspace/shared/api/rooms/filter";
import {
  getRoomsRequestScope,
  withRoomsRequestScope,
} from "@docspace/shared/utils/rooms";

import {
  getRooms,
  getRoomCovers,
  setRoomCover,
  removeLogoFromRoom,
  createGroupRooms,
  getRoomGroups,
  getGroupById,
  updateGroupIcon,
  updateRoomGroup,
  deleteRoomGroup,
} from "@docspace/shared/api/rooms";

import type { TFile, TFolder } from "@docspace/shared/api/files/types";
import type { ExternalSyncDB, TRoom } from "@docspace/shared/api/rooms/types";
import type { TGroup } from "@docspace/shared/api/groups/types";
import type {
  BackupToPublicRoomOptionType,
  LinkParamsType,
  Nullable,
  ThirdPartyAccountType,
  TTranslation,
} from "@docspace/shared/types";
import type { AuthStore } from "@docspace/shared/store/AuthStore";

import type {
  ICover,
  ILogoCover,
  IRoomCoverDialogProps,
} from "SRC_DIR/components/dialogs/RoomLogoCoverDialog/RoomLogoCoverDialog.types";
import type {
  ICreateRoomGroup,
  IRoomGroup,
  IUpdateRoomGroup,
} from "SRC_DIR/components/dialogs/EditRoomGroupsDialog/EditRoomGroupsDialog.types";
import type { TConflictResolveDialogData } from "SRC_DIR/components/dialogs/ConflictResolveDialog/ConflictResolveDialog.types";
import type { TMetadataAIPanelData } from "SRC_DIR/components/panels/MetadataAIPanel/types";
import type { TRemoveUserReason } from "SRC_DIR/components/dialogs/RemoveUserConfirmationDialog/RemoveUserConfirmationDialog.types";
import type { TEncryptedTransferConfirm } from "./filesActionsStore/copyMove.helpers";
import type { TModel } from "@onlyoffice/apps-ui-kit/components/room-icon";

import type InfoPanelStore from "./InfoPanelStore";
import type SelectedFolderStore from "./SelectedFolderStore";
import type TreeFoldersStore from "./TreeFoldersStore";
import type VersionHistoryStore from "./VersionHistoryStore";

type TFilesStore = {
  hasSelection: boolean;
  hasBufferSelection: boolean;
  isPrivateRoomsSectionAvailable: boolean;
  setSelected: (selected: "none") => void;
};

export type TAiChatPageRequest = {
  page: "chat" | "history";
  afterLocationKey: Nullable<string>;
  /** The conversation to show on the chat page; a fresh or the open one without. */
  threadId?: string;
};

/** A conversation as the sidebar's Recent lists it. */
export type TAiChatRecentThread = {
  id: string;
  title: string;
};

type TConnectItem = Partial<Omit<ThirdPartyAccountType, "provider_id">> & {
  customer_title?: string;
  provider_id?: string | number;
  link?: string;
  token?: string;
};

type TDownloadItem = {
  id: number | string;
  checked?: boolean;
  fileExst?: Nullable<string>;
  contentLength?: number | string;
  format?: Nullable<string>;
  oldFormat?: Nullable<string>;
  viewUrl?: string;
  password?: string;
};

type TDownloadEntry = {
  key: number | string;
  value?: Nullable<string>;
  password?: string;
};

type TSortedDownloadFiles = {
  other?: TDownloadItem[];
  password?: TDownloadItem[];
  remove?: TDownloadItem[];
  original?: TDownloadItem[];
};

type TInviteItem = {
  id: number | string;
  access?: ShareAccessRights | EmployeeType;
  warning?: boolean;
};

type TInvitePanelOptions = {
  visible: boolean;
  hideSelector: boolean;
  defaultAccess: ShareAccessRights | EmployeeType;
  roomId?: number | string;
};

/**
 * Which plan limit the quota warning tells about. `aiAgents` refuses a new AI
 * section room (the limit is used up, or the server answered 402);
 * `aiAgentsAlmost` follows a created one while the limit is almost used up.
 */
export type TQuotaWarningKind = "rooms" | "aiAgents" | "aiAgentsAlmost";

type TEditRoomDialogProps = {
  visible: boolean;
  item: unknown;
  onClose: Nullable<VoidFunction>;
  cb?: unknown;
};

type TCreateRoomDialogProps = {
  title?: string;
  visible: boolean;
  onClose: Nullable<VoidFunction>;
  startRoomType?: RoomsType;
  isFormsCreate?: boolean;
  item?: unknown;
};

type TCreatePDFFormFileProps = {
  visible: boolean;
  file: Nullable<TFile>;
  localKey?: string;
  onClose: Nullable<VoidFunction>;
};

type TFormItem = {
  title: string;
  fileExst?: Nullable<string>;
};

type TCreateMasterFormPayload = {
  extension: string;
  id: number;
  title: string;
  templateId: number;
  withoutDialog?: boolean;
  preview?: boolean;
  edit: boolean;
  toForm: boolean;
};

class DialogsStore {
  authStore: AuthStore;

  treeFoldersStore: TreeFoldersStore;

  filesStore: TFilesStore;

  selectedFolderStore: SelectedFolderStore;

  versionHistoryStore: VersionHistoryStore;

  infoPanelStore: InfoPanelStore;

  moveToPanelVisible = false;

  restorePanelVisible = false;

  reorderDialogVisible = false;

  copyPanelVisible = false;

  deleteThirdPartyDialogVisible = false;

  connectDialogVisible = false;

  deleteDialogVisible = false;

  lifetimeDialogVisible = false;

  reducedRightsData: { visible: boolean; adminName: string } = {
    visible: false,
    adminName: "",
  };

  lifetimeDialogCB: Nullable<VoidFunction> | undefined = null;

  downloadDialogVisible = false;

  emptyTrashDialogVisible = false;

  editGroupMembersDialogVisible = false;

  conflictResolveDialogVisible = false;

  convertDialogVisible = false;

  convertDialogData: unknown = null;

  selectFileDialogVisible = false;

  selectFileFormRoomDialogVisible = false;

  selectFileKnowledgeRoomDialogVisible = false;

  /** The dialog that adds a public website to the open knowledge base. */
  addKnowledgeWebsiteDialogVisible = false;

  /** The skill file the "Edit skill" dialog is open on. */
  editSkillFile: Nullable<TFile> = null;

  /** The skill set the skill dialog creates a skill in: "New skill". */
  newSkillFolderId: Nullable<number | string> = null;

  /** The dialog only shows the skill's instructions: "View instructions". */
  editSkillReadOnly = false;

  /**
   * A Markdown file a skill set refused to take by copy or move, and that
   * set: the skill dialog opens on the file's text, to create the skill there.
   */
  fixSkillFile: Nullable<{ file: TFile; folderId: number | string }> = null;

  convertPasswordDialogVisible = false;

  inviteQuotaWarningDialogVisible = false;

  quotaWarningDialogKind: TQuotaWarningKind = "rooms";

  changeQuotaDialogVisible = false;

  moveToPublicRoomVisible = false;

  moveToPublicRoomData: unknown = null;

  encryptedTransferConfirm: TEncryptedTransferConfirm | null = null;

  backupToPublicRoomVisible = false;

  backupToPublicRoomData: Nullable<BackupToPublicRoomOptionType> = null;

  isFolderActions = false;

  roomCreation = false;

  culture: { key: string; label: string } = {
    key: "",
    label: "",
  };

  invitePanelOptions: TInvitePanelOptions = {
    visible: false,
    hideSelector: false,
    defaultAccess: ShareAccessRights.FullAccess,
  };

  restoreAllPanelVisible = false;

  archiveDialogVisible = false;

  restoreRoomDialogVisible = false;

  roomLogoCoverDialogVisible = false;

  eventDialogVisible = false;

  deleteLinkDialogVisible = false;

  removeItem: unknown = null;

  connectItem: Nullable<TConnectItem> = null;

  formItem: Nullable<TFormItem> = null;

  destFolderId: Nullable<number | string> = null;

  conflictResolveDialogData: Nullable<TConflictResolveDialogData> = null;

  conflictResolveDialogItems: Nullable<unknown[]> = null;

  removeMediaItem: unknown = null;

  unsubscribe: unknown = null;

  isRoomDelete = false;

  convertItem: unknown = null;

  formCreationInfo: unknown = null;

  saveThirdpartyResponse: unknown = null;

  inviteItems: TInviteItem[] = [];

  restoreAllArchive = false;

  isConnectDialogReconnect = false;

  saveAfterReconnectOAuth = false;

  createRoomDialogVisible = false;

  createRoomConfirmDialogVisible = false;

  editLinkPanelIsVisible = false;

  embeddingPanelData: { visible: boolean; item?: unknown } = {
    visible: false,
    item: null,
  };

  metadataAIPanelData: TMetadataAIPanelData = { visible: false };

  submitToGalleryDialogVisible = false;

  linkParams: Nullable<LinkParamsType> = null;

  leaveRoomDialogVisible = false;

  changeRoomOwnerIsVisible = false;

  editMembersGroup: Nullable<TGroup> = null;

  closeEditIndexDialogVisible = false;

  shareFolderDialogVisible = false;

  cancelUploadDialogVisible = false;

  passwordEntryDialogDate: {
    visible: boolean;
    item: Nullable<TRoom | TFolder | TFile>;
    isDownload: boolean;
  } = {
    visible: false,
    item: null,
    isDownload: false,
  };

  createRoomTemplateDialogVisible = false;

  // The room a knowledge base is being made from, while its dialog is open.
  createKnowledgeBaseFromRoomDialog: {
    visible: boolean;
    room: Nullable<TRoom>;
  } = { visible: false, room: null };

  templateAccessSettingsVisible = false;

  templateEventVisible = false;

  selectFileFormRoomFilterParam: FilesSelectorFilterTypes | FilterType =
    FilesSelectorFilterTypes.DOCX;

  selectFileFormRoomOpenRoot = false;

  fillPDFDialogData: { visible: boolean; data: Nullable<TFile> } = {
    visible: false,
    data: null,
  };

  warningQuotaDialogVisible = false;

  isNewQuotaItemsByCurrentUser = false;

  // isNewRoomByCurrentUser/isNewUserByCurrentUser are never
  // initialized in the class body or constructor — only assigned later via
  // their setters (so they are not observable). `declare` keeps that exact
  // runtime shape (no own property until the setter runs).
  declare isNewRoomByCurrentUser?: boolean;

  declare isNewUserByCurrentUser?: boolean;

  // The same for an AI section room (agent, skill set, knowledge base),
  // which counts against the `aiagent` plan limit, not the rooms one.
  declare isNewAIAgentByCurrentUser?: boolean;

  covers: Nullable<ICover[]> = null;

  cover: Nullable<ILogoCover> = null;

  coverSelection: Nullable<TRoom | TFile | TFolder> = null;

  roomCoverDialogProps: IRoomCoverDialogProps = {
    icon: null,
    color: null,
    title: null,
    withoutIcon: true,
    withSelection: true,
    customColor: null,
  };

  editRoomDialogProps: TEditRoomDialogProps = {
    visible: false,
    item: null,
    onClose: null,
  };

  createRoomDialogProps: TCreateRoomDialogProps = {
    title: "",
    visible: false,
    onClose: null,
  };

  createPDFFormFileProps: TCreatePDFFormFileProps = {
    visible: false,
    file: null,
    localKey: "",
    onClose: null,
  };

  // File waiting to be attached to the AI chat composer ("Ask AI"). The
  // attaching itself needs React hooks from the ai-chat providers, so the
  // store only records the request and AskAIChatBridge consumes it.
  askAIFile: Nullable<TFile> = null;

  // The request came from an entry point that is about the form's responses
  // ("Analyze responses"), so the chat attaches it as the subject of the
  // message. Kept beside the file rather than derived, because the results
  // folder's own button is that action by definition — the fields the
  // predicate reads may not survive the `getFileInfo` it goes through.
  askAIAnalyze = false;

  // The AI section's sidebar entries that are the chat itself (AI Chat,
  // Recent) open it fullscreen on one of its pages. Switching the page needs
  // the chat library's router, which only exists inside the ai-chat
  // providers, so the sidebar records the request and AiChatPageBridge
  // performs it. `afterLocationKey` is the location the click left when it
  // also navigated: the request waits until that navigation has landed, so
  // what closes the chat on the way (leaving an AI project, a section change
  // on a phone) cannot close it again behind the opening.
  aiChatPageRequest: Nullable<TAiChatPageRequest> = null;

  // The latest conversations and the one the chat shows, mirrored out of the
  // chat library's stores by AiChatPageBridge for the sidebar's Recent.
  aiChatRecentThreads: TAiChatRecentThread[] = [];

  // There are conversations past those: Recent offers Show more.
  aiChatHasMoreThreads = false;

  aiChatActiveThreadId = "";

  // The last conversation whose files may have changed, and a counter that
  // moves on every such change. The server announces no new artifact or
  // attachment over the socket, so the chat's round events (Shell's
  // callbacks to the chat) stand in for one; the Info panel's Content tab
  // reads its lists again when the counter moves for its conversation.
  aiChatThreadFilesChange = { threadId: "", seq: 0 };

  newFilesPanelFolderId: Nullable<number | string> = null;

  sortedDownloadFiles: TSortedDownloadFiles = {
    other: [],
    password: [],
    remove: [],
    original: [],
  };

  downloadItems: TDownloadItem[] = [];

  fillingStatusPanel = false;

  stopFillingDialogData: { visible: boolean; formId: Nullable<number> } = {
    visible: false,
    formId: null,
  };

  operationCancelVisible = false;

  removeUserConfirmation: {
    visible: boolean;
    callback: Nullable<() => Promise<void>> | undefined;
    reason: TRemoveUserReason;
  } = {
    visible: false,
    callback: null,
    reason: "formFilling",
  };

  isShareFormData: {
    visible: boolean;
    updateAccessLink?: Nullable<VoidFunction>;
    fileId?: Nullable<number>;
  } = { visible: false, updateAccessLink: null, fileId: null };

  assignRolesDialogData: {
    visible: boolean;
    roomName: string;
    file: Nullable<TFile>;
  } = {
    visible: false,
    roomName: "",
    file: null,
  };

  socialAuthWelcomeDialogVisible = false;

  connectAccountDialogVisible = false;

  disconnectAccountDialogVisible = false;

  editRoomGroupsDialogVisible = false;

  createGroupFromRoomIds: Nullable<(string | number)[]> = null;

  openInCreateMode = false;

  addRoomToGroupDialogVisible = false;

  addRoomToGroupId: Nullable<string> = null;

  pauseSubmissionsDialogVisible = false;

  pauseSubmissionsDialogCallback: Nullable<(res: boolean) => void> = null;

  roomGroups: IRoomGroup[] = [];

  roomGroupsArea: RoomSearchArea = RoomSearchArea.Active;

  private roomGroupsRequestId = 0;

  syncDbData: {
    operationId: Nullable<number>;
    forms: ExternalSyncDB["forms"];
  } = {
    operationId: null,
    forms: [],
  };

  isSyncDbPanelVisible = false;

  constructor(
    authStore: AuthStore,
    treeFoldersStore: TreeFoldersStore,
    filesStore: TFilesStore,
    selectedFolderStore: SelectedFolderStore,
    versionHistoryStore: VersionHistoryStore,
    infoPanelStore: InfoPanelStore,
  ) {
    makeAutoObservable(this);

    this.treeFoldersStore = treeFoldersStore;
    this.filesStore = filesStore;
    this.selectedFolderStore = selectedFolderStore;
    this.authStore = authStore;
    this.versionHistoryStore = versionHistoryStore;
    this.infoPanelStore = infoPanelStore;
  }

  setIsShareFormData = ({
    visible,
    updateAccessLink,
    fileId,
  }: {
    visible: boolean;
    updateAccessLink?: VoidFunction;
    fileId?: number;
  }) => {
    this.isShareFormData = { visible, updateAccessLink, fileId };
  };

  setNewFilesPanelFolderId = (folderId: Nullable<number | string>) => {
    this.newFilesPanelFolderId = folderId;
  };

  setAskAIFile = (file: Nullable<TFile>, analyze = false) => {
    this.askAIFile = file;
    this.askAIAnalyze = analyze;
  };

  // Read-and-clear: the same file can be asked about twice in a row (the
  // observable has to change back to null in between), and a double-invoked
  // effect must attach only once.
  consumeAskAIFile = () => {
    const file = this.askAIFile;
    const analyze = this.askAIAnalyze;
    this.askAIFile = null;
    this.askAIAnalyze = false;
    return { file, analyze };
  };

  requestAiChatPage = (
    page: TAiChatPageRequest["page"],
    afterLocationKey: Nullable<string> = null,
    threadId?: string,
  ) => {
    this.aiChatPageRequest = { page, afterLocationKey, threadId };
  };

  setAiChatRecentThreads = (
    threads: TAiChatRecentThread[],
    hasMore = false,
  ) => {
    // The same conversations read again (another agent opened, the chat's
    // list read anew) are not a new list: the sidebar would draw Recent again.
    const shown = this.aiChatRecentThreads;
    const isSame =
      shown.length === threads.length &&
      shown.every(
        (thread, i) =>
          thread.id === threads[i].id && thread.title === threads[i].title,
      );
    if (!isSame) this.aiChatRecentThreads = threads;
    this.aiChatHasMoreThreads = hasMore;
  };

  setAiChatActiveThreadId = (threadId: string) => {
    this.aiChatActiveThreadId = threadId;
  };

  notifyAiChatThreadFilesChanged = (threadId: string) => {
    // A chat not sent yet has no files on the server.
    if (!threadId) return;
    this.aiChatThreadFilesChange = {
      threadId,
      seq: this.aiChatThreadFilesChange.seq + 1,
    };
  };

  // Read-and-clear, as `consumeAskAIFile`: a double-invoked effect opens the
  // chat once, and the same entry can be clicked twice in a row.
  consumeAiChatPageRequest = () => {
    const request = this.aiChatPageRequest;
    this.aiChatPageRequest = null;
    return request;
  };

  setEditRoomDialogProps = (props: TEditRoomDialogProps) => {
    this.editRoomDialogProps = props;
  };

  setCreatePDFFormFile = (props: TCreatePDFFormFileProps) => {
    this.createPDFFormFileProps = props;
  };

  setCreateRoomDialogProps = (props: TCreateRoomDialogProps) => {
    this.createRoomDialogProps = props;
  };

  setInviteLanguage = (culture: { key: string; label: string }) => {
    this.culture = culture;
  };

  setIsRoomDelete = (isRoomDelete: boolean) => {
    this.isRoomDelete = isRoomDelete;
  };

  setRestoreAllArchive = (restoreAllArchive: boolean) => {
    this.restoreAllArchive = restoreAllArchive;
  };

  setArchiveDialogVisible = (visible: boolean) => {
    this.archiveDialogVisible = visible;
  };

  setRestoreRoomDialogVisible = (visible: boolean) => {
    this.restoreRoomDialogVisible = visible;
  };

  setIsFolderActions = (isFolderActions: boolean) => {
    this.isFolderActions = isFolderActions;
  };

  setOperationCancelVisible = (operationCancelVisible: boolean) => {
    this.operationCancelVisible = operationCancelVisible;
  };

  setMoveToPanelVisible = (visible: boolean) => {
    if (
      visible &&
      !this.filesStore.hasSelection &&
      !this.filesStore.hasBufferSelection &&
      !this.infoPanelStore.infoPanelSelection
    )
      return;

    this.moveToPanelVisible = visible;
  };

  setRestorePanelVisible = (visible: boolean) => {
    !visible && this.deselectActiveFiles();

    if (
      visible &&
      !this.filesStore.hasSelection &&
      !this.filesStore.hasBufferSelection
    )
      return;

    this.restorePanelVisible = visible;
  };

  setRestoreAllPanelVisible = (visible: boolean) => {
    this.restoreAllPanelVisible = visible;
  };

  setCopyPanelVisible = (visible: boolean) => {
    if (
      visible &&
      !this.filesStore.hasSelection &&
      !this.filesStore.hasBufferSelection &&
      !this.infoPanelStore.infoPanelSelection
    ) {
      console.log("No files selected");
      return;
    }

    this.copyPanelVisible = visible;
  };

  setRoomCreation = (roomCreation: boolean) => {
    this.roomCreation = roomCreation;
  };

  setSaveThirdpartyResponse = (saveThirdpartyResponse: unknown) => {
    this.saveThirdpartyResponse = saveThirdpartyResponse;
  };

  setConnectDialogVisible = (connectDialogVisible: boolean) => {
    if (!connectDialogVisible) this.setConnectItem(null);
    this.connectDialogVisible = connectDialogVisible;
    if (!this.connectDialogVisible) this.setRoomCreation(false);
  };

  setRemoveItem = (removeItem: unknown) => {
    this.removeItem = removeItem;
  };

  setDeleteThirdPartyDialogVisible = (
    deleteThirdPartyDialogVisible: boolean,
  ) => {
    this.deleteThirdPartyDialogVisible = deleteThirdPartyDialogVisible;
  };

  setDeleteDialogVisible = (deleteDialogVisible: boolean) => {
    this.deleteDialogVisible = deleteDialogVisible;
  };

  setLifetimeDialogVisible = (
    lifetimeDialogVisible: boolean,
    cb?: Nullable<VoidFunction>,
  ) => {
    this.lifetimeDialogVisible = lifetimeDialogVisible;
    this.lifetimeDialogCB = cb;
  };

  setReducedRightsData = (reducedRightsVisible: boolean, adminName = "") => {
    this.reducedRightsData = {
      visible: reducedRightsVisible,
      adminName,
    };
  };

  setEventDialogVisible = (eventDialogVisible: boolean) => {
    this.eventDialogVisible = eventDialogVisible;
  };

  setDownloadDialogVisible = (downloadDialogVisible: boolean) => {
    this.downloadDialogVisible = downloadDialogVisible;
  };

  getDownloadItems = (
    itemList: TDownloadItem[],
    t: TTranslation,
  ): [TDownloadEntry[], (number | string)[], Nullable<string>] => {
    const files: TDownloadEntry[] = [];
    const folders: (number | string)[] = [];
    let singleFileUrl: Nullable<string> = null;

    itemList.forEach((item) => {
      if (item.checked) {
        if (item.fileExst || item.contentLength) {
          const format =
            !item.format || item.format === t("Common:OriginalFormat")
              ? item.fileExst
              : item.format;
          if (!singleFileUrl) {
            // viewUrl is optional on the still-.js download
            // item view-model; the original code assigned it as-is.
            singleFileUrl = item.viewUrl!;
          }
          files.push({
            key: item.id,
            value: format,
            ...(item.password && { password: item.password }),
          });
        } else {
          folders.push(item.id);
        }
      }
    });

    return [files, folders, singleFileUrl];
  };

  setDownloadItems = (downloadItems: TDownloadItem[]) => {
    this.downloadItems = downloadItems;
  };

  get sortedPasswordFiles() {
    const original = this.sortedDownloadFiles.original ?? [];
    const other = this.sortedDownloadFiles.other ?? [];
    const password = this.sortedDownloadFiles.password ?? [];
    const remove = this.sortedDownloadFiles.remove ?? [];

    return [...other, ...original, ...password, ...remove];
  }

  updateDownloadedFilePassword = (
    id: number | string,
    password: string,
    type: keyof TSortedDownloadFiles,
  ) => {
    // the original .js assumed `sortedDownloadFiles[type]` and
    // `originItem` are always found; non-null assertions keep that exact
    // runtime behavior (crash on missing) without adding new guards.
    const currentType = this.sortedDownloadFiles[type]!;

    let originItem: TDownloadItem | undefined;
    const newArray = currentType.filter((item) => {
      if (item.id === id) {
        originItem = item;
        return false;
      }
      return true;
    });

    if (type === "remove")
      this.downloadItems.push({ ...originItem!, password });
    else
      this.downloadItems.forEach((item) => {
        if (item.id === id) {
          item.password = password;
          if (item.oldFormat) item.format = item.oldFormat;
        }
      });

    this.sortedDownloadFiles[type] = [...newArray];

    this.sortedDownloadFiles.password = [
      ...(this.sortedDownloadFiles.password ?? []),
      originItem!,
    ];
  };

  resetDownloadedFileFormat = (
    id: number | string,
    fileExst: Nullable<string>,
    type: keyof TSortedDownloadFiles,
  ) => {
    // same non-null assertions as in
    // updateDownloadedFilePassword — keeps the original .js runtime.
    const currentType = this.sortedDownloadFiles[type]!;

    let originItem: TDownloadItem | undefined;
    const newArray = currentType.filter((item) => {
      if (item.id === id) {
        originItem = item;
        return false;
      }
      return true;
    });

    if (type === "remove")
      this.downloadItems.push({
        ...originItem!,
        format: fileExst,
        oldFormat: originItem!.format,
      });
    else
      this.downloadItems.forEach((item) => {
        if (item.id === id) {
          item.oldFormat = item.format;
          item.format = fileExst;
        }
      });

    this.sortedDownloadFiles[type] = [...newArray];

    this.sortedDownloadFiles.original = [
      ...(this.sortedDownloadFiles.original ?? []),
      originItem!,
    ];
  };

  discardDownloadedFile = (
    id: number | string,
    type: keyof TSortedDownloadFiles,
  ) => {
    const newFileIds = this.downloadItems.filter((item) => item.id !== id);
    this.downloadItems = [...newFileIds];

    // same non-null assertions as in
    // updateDownloadedFilePassword — keeps the original .js runtime.
    const currentType = this.sortedDownloadFiles[type]!;

    let removedItem: Nullable<TDownloadItem> = null;
    const newArray = currentType.filter((item) => {
      if (item.id === id) {
        removedItem = item;
        return false;
      }
      return true;
    });

    this.sortedDownloadFiles[type] = [...newArray];

    this.sortedDownloadFiles.remove = [
      ...(this.sortedDownloadFiles.remove ?? []),
      removedItem!,
    ];
  };

  setSortedPasswordFiles = (object: TSortedDownloadFiles) => {
    this.sortedDownloadFiles = { ...object };
  };

  setEmptyTrashDialogVisible = (emptyTrashDialogVisible: boolean) => {
    this.emptyTrashDialogVisible = emptyTrashDialogVisible;
  };

  setConnectItem = (connectItem: Nullable<TConnectItem>) => {
    this.connectItem = connectItem;
  };

  setIsConnectDialogReconnect = (isConnectDialogReconnect: boolean) => {
    this.isConnectDialogReconnect = isConnectDialogReconnect;
  };

  setSaveAfterReconnectOAuth = (saveAfterReconnectOAuth: boolean) => {
    this.saveAfterReconnectOAuth = saveAfterReconnectOAuth;
  };

  setDestFolderId = (destFolderId: Nullable<number | string>) => {
    this.destFolderId = destFolderId;
  };

  setChangeQuotaDialogVisible = (changeQuotaDialogVisible: boolean) => {
    this.changeQuotaDialogVisible = changeQuotaDialogVisible;
  };

  setEditGroupMembersDialogVisible = (
    editGroupMembersDialogVisible: boolean,
  ) => {
    this.editGroupMembersDialogVisible = editGroupMembersDialogVisible;
  };

  setEditMembersGroup = (editMembersGroup: Nullable<TGroup>) => {
    this.editMembersGroup = editMembersGroup;
  };

  setConflictResolveDialogVisible = (conflictResolveDialogVisible: boolean) => {
    this.conflictResolveDialogVisible = conflictResolveDialogVisible;
  };

  setConflictResolveDialogData = (
    data: Nullable<TConflictResolveDialogData>,
  ) => {
    this.conflictResolveDialogData = data;
  };

  setConflictResolveDialogItems = (items: Nullable<unknown[]>) => {
    this.conflictResolveDialogItems = items;
  };

  setRemoveMediaItem = (removeMediaItem: unknown) => {
    this.removeMediaItem = removeMediaItem;
  };

  setUnsubscribe = (unsubscribe: unknown) => {
    this.unsubscribe = unsubscribe;
  };

  setConvertDialogVisible = (visible: boolean) => {
    this.convertDialogVisible = visible;
  };

  setConvertDialogData = (convertDialogData: unknown) => {
    this.convertDialogData = convertDialogData;
  };

  setConvertPasswordDialogVisible = (visible: boolean) => {
    this.convertPasswordDialogVisible = visible;
  };

  setFormCreationInfo = (item: unknown) => {
    this.formCreationInfo = item;
  };

  setConvertItem = (item: unknown) => {
    this.convertItem = item;
  };

  setSelectFileDialogVisible = (visible: boolean) => {
    this.selectFileDialogVisible = visible;
  };

  setSelectFileFormRoomDialogVisible = (
    visible: boolean,
    filterParam: FilesSelectorFilterTypes | FilterType = FilesSelectorFilterTypes.DOCX,
    openRoot = false,
  ) => {
    this.selectFileFormRoomDialogVisible = visible;
    this.selectFileFormRoomFilterParam = filterParam;
    this.selectFileFormRoomOpenRoot = openRoot;
  };

  /** The workspace picker that copies files into the current Knowledge room. */
  setSelectFileKnowledgeRoomDialogVisible = (visible: boolean) => {
    this.selectFileKnowledgeRoomDialogVisible = visible;
  };

  setAddKnowledgeWebsiteDialogVisible = (visible: boolean) => {
    this.addKnowledgeWebsiteDialogVisible = visible;
  };

  /** Opens the skill dialog empty, to create a skill in the skill set. */
  setNewSkillFolderId = (folderId: Nullable<number | string>) => {
    this.newSkillFolderId = folderId;
  };

  setEditSkillFile = (file: Nullable<TFile>, readOnly = false) => {
    this.editSkillFile = file;
    this.editSkillReadOnly = !!file && readOnly;
  };

  /** Opens the skill dialog on a file a skill set refused, to fix it into a skill of that set. */
  setFixSkillFile = (file: Nullable<TFile>, folderId?: number | string) => {
    this.fixSkillFile = file && folderId !== undefined ? { file, folderId } : null;
  };

  createMasterForm = async (
    fileInfo: TFile,
    options: {
      extension?: string;
      withoutDialog?: boolean;
      preview?: boolean;
    },
  ) => {
    const { extension = "pdf", withoutDialog, preview } = options;

    const newTitle = fileInfo.title;

    let lastIndex = newTitle.lastIndexOf(".");

    if (lastIndex === -1) {
      lastIndex = newTitle.length;
    }

    const title = newTitle.substring(0, lastIndex);

    const event: CustomEvent & { payload?: TCreateMasterFormPayload } =
      new CustomEvent(Events.CREATE, {
        detail: {
          parentId: this.selectedFolderStore.id,
          context: "dialog",
          extension,
        },
      });

    const payload = {
      extension,
      id: -1,
      title: withoutDialog ? title : `${title}.${extension}`,
      templateId: fileInfo.id,
      withoutDialog,
      preview,
      edit: true,
      toForm: true,
    };

    event.payload = payload;

    window.dispatchEvent(event);
  };

  setInvitePanelOptions = (invitePanelOptions: TInvitePanelOptions) => {
    this.invitePanelOptions = invitePanelOptions;
  };

  setInviteItems = (inviteItems: TInviteItem[]) => {
    this.inviteItems = inviteItems;
  };

  isPaidUserAccess = (selectedAccess: EmployeeType | ShareAccessRights) => {
    return (
      selectedAccess === EmployeeType.Admin ||
      selectedAccess === EmployeeType.RoomAdmin
    );
  };

  changeInviteItem = async (
    item: TInviteItem,
    addExisting?: boolean,
    oldId?: number | string,
  ) =>
    runInAction(() => {
      const index = this.inviteItems.findIndex((iItem) => {
        return iItem.id === (addExisting ? oldId : item.id);
      });

      const addFields = addExisting
        ? { access: this.inviteItems[index].access }
        : this.inviteItems[index];

      this.inviteItems[index] = {
        ...addFields,
        ...item,
        warning: false,
      };
    });

  /**
   * Opens the plan-limit warning. `aiAgents` is the limit of the AI section
   * rooms (agents, skill sets, knowledge bases), counted apart from the rooms.
   */
  setQuotaWarningDialogVisible = (
    inviteQuotaWarningDialogVisible: boolean,
    kind: TQuotaWarningKind = "rooms",
  ) => {
    this.inviteQuotaWarningDialogVisible = inviteQuotaWarningDialogVisible;
    if (inviteQuotaWarningDialogVisible) this.quotaWarningDialogKind = kind;
  };

  setIsNewAIAgentByCurrentUser = (value: boolean) => {
    this.isNewAIAgentByCurrentUser = value;
  };

  setIsNewRoomByCurrentUser = (value: boolean) => {
    this.isNewRoomByCurrentUser = value;
  };

  setIsNewUserByCurrentUser = (value: boolean) => {
    this.isNewUserByCurrentUser = value;
  };

  setCreateRoomDialogVisible = (createRoomDialogVisible: boolean) => {
    this.createRoomDialogVisible = createRoomDialogVisible;
  };

  setCreateRoomConfirmDialogVisible = (
    createRoomConfirmDialogVisible: boolean,
  ) => {
    this.createRoomConfirmDialogVisible = createRoomConfirmDialogVisible;
  };

  setSubmitToGalleryDialogVisible = (submitToGalleryDialogVisible: boolean) => {
    this.submitToGalleryDialogVisible = submitToGalleryDialogVisible;
  };

  setFormItem = (formItem: Nullable<TFormItem>) => {
    if (formItem && !formItem.fileExst) {
      const splitted = formItem.title.split(".");
      formItem.title = splitted.slice(0, -1).join(".");
      formItem.fileExst = splitted.length !== 1 ? `.${splitted.at(-1)}` : null;
    }
    this.formItem = formItem;
  };

  setLinkParams = (linkParams: Nullable<LinkParamsType>) => {
    this.linkParams = linkParams;
  };

  setEditLinkPanelIsVisible = (editLinkPanelIsVisible: boolean) => {
    this.editLinkPanelIsVisible = editLinkPanelIsVisible;
  };

  setLeaveRoomDialogVisible = (visible: boolean) => {
    this.leaveRoomDialogVisible = visible;
  };

  setChangeRoomOwnerIsVisible = (visible: boolean) => {
    this.changeRoomOwnerIsVisible = visible;
  };

  setDeleteLinkDialogVisible = (visible: boolean) => {
    this.deleteLinkDialogVisible = visible;
  };

  setEmbeddingPanelData = (embeddingPanelData: {
    visible: boolean;
    item?: unknown;
  }) => {
    this.embeddingPanelData = embeddingPanelData;
  };

  setMetadataAIPanelData = (metadataAIPanelData: TMetadataAIPanelData) => {
    this.metadataAIPanelData = metadataAIPanelData;
  };

  setMoveToPublicRoomVisible = (visible: boolean, data: unknown = null) => {
    this.moveToPublicRoomVisible = visible;
    this.moveToPublicRoomData = data;
  };

  setEncryptedTransferConfirm = (
    encryptedTransferConfirm: TEncryptedTransferConfirm | null,
  ) => {
    this.encryptedTransferConfirm = encryptedTransferConfirm;
  };

  setBackupToPublicRoomVisible = (
    visible: boolean,
    data: Nullable<BackupToPublicRoomOptionType> = null,
  ) => {
    this.backupToPublicRoomVisible = visible;
    this.backupToPublicRoomData = data;
  };

  deselectActiveFiles = () => {
    this.filesStore.setSelected("none");
  };

  setShareFolderDialogVisible = (visible: boolean) => {
    this.shareFolderDialogVisible = visible;
  };

  setPasswordEntryDialog = (
    visible = false,
    item: Nullable<TRoom | TFolder | TFile> = null,
    isDownload = false,
  ) => {
    this.passwordEntryDialogDate = {
      visible,
      item,
      isDownload,
    };
  };

  setCancelUploadDialogVisible = (visible: boolean) => {
    this.cancelUploadDialogVisible = visible;
  };

  setReorderDialogVisible = (visible: boolean) => {
    this.reorderDialogVisible = visible;
  };

  setFillPDFDialogData = (visible: boolean, data: Nullable<TFile> = null) => {
    this.fillPDFDialogData = {
      visible,
      data,
    };
  };

  setCreateKnowledgeBaseFromRoomDialog = (
    visible: boolean,
    room: Nullable<TRoom> = null,
  ) => {
    this.createKnowledgeBaseFromRoomDialog = {
      visible,
      room: visible ? room : null,
    };
  };

  setCreateRoomTemplateDialogVisible = (visible: boolean) => {
    this.createRoomTemplateDialogVisible = visible;
  };

  setTemplateAccessSettingsVisible = (isVisible: boolean) => {
    this.templateAccessSettingsVisible = isVisible;
  };

  setTemplateEventVisible = (isVisible: boolean) => {
    this.templateEventVisible = isVisible;
  };

  setWarningQuotaDialogVisible = (visible: boolean) => {
    this.warningQuotaDialogVisible = visible;
  };

  setRoomLogoCoverDialogVisible = (visible: boolean) => {
    this.roomLogoCoverDialogVisible = visible;
  };

  setCloseEditIndexDialogVisible = (visible: boolean) => {
    this.closeEditIndexDialogVisible = visible;
  };

  setCovers = (covers: Nullable<ICover[]>) => {
    this.covers = covers;
  };

  setRoomCoverDialogProps = (props: IRoomCoverDialogProps) => {
    this.roomCoverDialogProps = props;
  };

  clearCoverProps = () => {
    this.setRoomCoverDialogProps({
      icon: null,
      color: null,
      title: null,
      withoutIcon: true,
      withSelection: true,
      customColor: null,
    });
  };

  setCover = (color?: Nullable<string>, icon?: string | ICover) => {
    if (!color) {
      return (this.cover = null);
    }

    const newColor = color.replace("#", "");
    // the original .js read `icon.id` without a guard — every
    // caller passing a truthy color also passes an icon; `!` keeps that
    // runtime.
    const newIcon = typeof icon === "string" ? "" : icon!.id;
    this.cover = { color: newColor, cover: newIcon };

    this.setRoomCoverDialogProps({
      ...this.roomCoverDialogProps,
      icon: null,
      color: null,
      withoutIcon: true,
    });
  };

  setCoverSelection = (selection: Nullable<TRoom | TFile | TFolder>) => {
    runInAction(() => {
      this.coverSelection = selection;
    });
  };

  setRoomLogoCover = async (roomId?: number | string) => {
    await setRoomCover(roomId || this.coverSelection?.id, this.cover);

    this.setRoomCoverDialogProps({
      ...this.roomCoverDialogProps,
      withSelection: true,
    });
    this.setCover();
  };

  deleteRoomLogo = async () => {
    console.log(this.coverSelection);
    if (!this.coverSelection) return;

    await removeLogoFromRoom(this.coverSelection.id);
  };

  getLogoCoverModel = (
    t: TTranslation,
    // callers pass truthy strings (logo urls) as well as
    // booleans — only truthiness is used here; the union keeps the original
    // call sites type-checking without runtime change.
    hasImage: boolean | string | undefined,
    onDelete?: () => () => void,
  ): TModel[] => {
    return [
      {
        label: t("Common:UploadPicture"),
        icon: UploadSvgUrl,
        key: ROOM_ACTION_KEYS.CREATE_EDIT_ROOM_UPLOAD,
        // the original .js called `ref.current.click()`
        // without null guards; `!` keeps that runtime.
        onClick: (ref?: RefObject<Nullable<HTMLInputElement>>) =>
          ref!.current!.click(),
      },

      hasImage
        ? {
            label: t("Common:Delete"),
            icon: TrashIconSvgUrl,
            key: ROOM_ACTION_KEYS.CREATE_EDIT_ROOM_DELETE,
            onClick: onDelete ? onDelete() : () => this.deleteRoomLogo(),
          }
        : {
            label: t("Common:CustomizeCover"),
            icon: PenSvgUrl,
            key: ROOM_ACTION_KEYS.CREATE_EDIT_ROOM_CUSTOMIZE_COVER,
            onClick: () => this.setRoomLogoCoverDialogVisible(true),
          },
    ];
  };

  getCovers = async () => {
    const response = (await getRoomCovers()) as ICover[];

    this.setCovers(response);
  };

  setFillingStatusPanelVisible = (visible: boolean) => {
    this.fillingStatusPanel = visible;
  };

  setStopFillingDialogVisible = (
    visible: boolean,
    formId: Nullable<number> = null,
  ) => {
    this.stopFillingDialogData = {
      visible,
      formId,
    };
  };

  /**
   * The reason picks the warning the dialog shows. `formFilling` is the
   * default: the server refused a plain removal because the user takes part
   * in form filling.
   */
  setRemoveUserConfirmation = (
    visible: boolean,
    callback: Nullable<() => Promise<void>> = null,
    reason: TRemoveUserReason = "formFilling",
  ) => {
    this.removeUserConfirmation = {
      visible,
      callback,
      reason,
    };
  };

  setAssignRolesDialogData = (
    visible: boolean,
    roomName = "",
    file: Nullable<TFile> = null,
  ) => {
    this.assignRolesDialogData = { visible, roomName, file };
  };

  setSocialAuthWelcomeDialogVisible = (visible: boolean) => {
    this.socialAuthWelcomeDialogVisible = visible;
  };

  setConnectAccountDialogVisible = (visible: boolean) => {
    this.connectAccountDialogVisible = visible;
  };

  setDisconnectAccountDialogVisible = (visible: boolean) => {
    this.disconnectAccountDialogVisible = visible;
  };

  setEditRoomGroupsDialogVisible = (
    visible: boolean,
    roomIds: Nullable<(string | number)[]> = null,
    openInCreateMode = false,
  ) => {
    this.editRoomGroupsDialogVisible = visible;
    this.createGroupFromRoomIds = roomIds;
    this.openInCreateMode = openInCreateMode;
  };

  setAddRoomToGroupDialogVisible = (
    visible: boolean,
    groupId: Nullable<string> = null,
  ) => {
    this.addRoomToGroupDialogVisible = visible;
    this.addRoomToGroupId = groupId;
  };

  setPauseSubmissionsDialogVisible = (
    visible: boolean,
    callback: Nullable<(res: boolean) => void> = null,
  ) => {
    this.pauseSubmissionsDialogVisible = visible;
    this.pauseSubmissionsDialogCallback = callback;
  };

  setCreateGroupRooms = async (newGroup: ICreateRoomGroup) => {
    await createGroupRooms(newGroup);
  };

  setRoomGroups = (groups: IRoomGroup[], searchArea: RoomSearchArea) => {
    this.roomGroups = groups;
    this.roomGroupsArea = searchArea;
  };

  getAllRoomGroups = async (
    searchArea: RoomSearchArea = this.roomGroupsArea,
  ) => {
    if (searchArea !== this.roomGroupsArea) this.setRoomGroups([], searchArea);

    this.roomGroupsRequestId += 1;
    const requestId = this.roomGroupsRequestId;

    const response = (await getRoomGroups(searchArea)) as IRoomGroup[];

    if (requestId !== this.roomGroupsRequestId) return;

    this.setRoomGroups(response, searchArea);
  };

  getGroupById = async (groupId: string) => {
    const response = (await getGroupById(groupId)) as IRoomGroup;
    return response;
  };

  /**
   * The ids of the rooms the Private section lists, none while it is not
   * available. Spec: private-rooms/sidebar-section, "Rooms section never
   * lists private rooms"
   */
  getPrivateSectionRoomIds = async () => {
    const ids: number[] = [];
    if (!this.filesStore.isPrivateRoomsSectionAvailable) return ids;

    const filter = withRoomsRequestScope(
      RoomsFilter.getDefault(),
      getRoomsRequestScope(CategoryType.PrivateRooms, undefined),
    );
    filter.pageCount = 100;

    for (;;) {
      const { folders, total } = await getRooms(filter);
      ids.push(...folders.map((room) => room.id));
      if (folders.length < filter.pageCount || ids.length >= total) return ids;
      filter.page += 1;
    }
  };

  updateGroupIcon = async (groupId: string, icon: Nullable<string>) => {
    await updateGroupIcon(groupId, icon);
  };

  updateRoomGroup = async (groupId: string, data: IUpdateRoomGroup) => {
    await updateRoomGroup(groupId, data);
  };

  deleteRoomGroup = async (groupId: string) => {
    await deleteRoomGroup(groupId);
  };

  setSyncDbForms = (data: {
    operationId: Nullable<number>;
    forms: ExternalSyncDB["forms"];
  }) => {
    this.syncDbData = data;
  };

  setIsSyncDbPanelVisible = (visible: boolean) => {
    this.isSyncDbPanelVisible = visible;
  };
}

export default DialogsStore;
