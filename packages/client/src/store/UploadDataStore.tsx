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

import { makeAutoObservable, runInAction } from "mobx";
import type { SkippedMemberKey } from "@docspace/shared/services/private-room/member-key-verification";
import { ConflictResolveType } from "@docspace/shared/enums";
import type { MoveSourceRef } from "@docspace/shared/services/private-room/encrypted-upload";
import { getFileInfo } from "@docspace/shared/api/files";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { OPERATIONS_NAME } from "@docspace/shared/constants";

import type {
  TFile,
  TFolder,
  TOperation,
} from "@docspace/shared/api/files/types";
import type FilesFilter from "@docspace/shared/api/files/filter";
import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { UserStore } from "@docspace/shared/store/UserStore";
import type { CurrentQuotasStore } from "@docspace/shared/store/CurrentQuotaStore";
import type { Nullable, TTranslation } from "@docspace/shared/types";
import type { TConflictResolveDialogData } from "SRC_DIR/components/dialogs/ConflictResolveDialog/ConflictResolveDialog.types";

import type {
  TUploadBrowserFile,
  TUploadFile,
  TUploadTarget,
} from "./uploadDataStore/helpers";
import { resolveOpenFolderTarget } from "./uploadDataStore/target.helpers";
import {
  getActiveUploadCountForRoomImpl,
  getConversationPercentImpl,
  getFilesPercentImpl,
  getNewPercentImpl,
  getUploadedFileImpl,
  getUserEncryptionKeysImpl,
  shouldEncryptCurrentUploadImpl,
  willEncryptItemImpl,
} from "./uploadDataStore/selectors.helpers";
import {
  clearActiveOperationsImpl,
  copyAsActionImpl,
  copyToActionImpl,
  itemOperationToFolderImpl,
  loopFilesOperationsImpl,
  moveToActionImpl,
  moveToCopyToImpl,
  navigateToNewFolderLocationImpl,
} from "./uploadDataStore/operations.helpers";
import {
  cancelConversionImpl,
  cancelCurrentFileConversionImpl,
  convertFileFromFilesImpl,
  convertFileImpl,
  convertUploadedFilesImpl,
  retryConvertFilesImpl,
  setConversionPercentImpl,
  startConversionFromFilesImpl,
  startConversionImpl,
  submitUploadPasswordImpl,
} from "./uploadDataStore/conversion.helpers";
import {
  getUploadSummary,
  splitUploadHistory,
} from "./uploadDataStore/errorGroups.helpers";
import type {
  TUploadErrorGroup,
  TUploadPanelView,
} from "./uploadDataStore/errorGroups.helpers";
import {
  cancelEncryptedBatchUploadImpl,
  deleteMovedEncryptedSourceImpl,
  reportSkippedMembersImpl,
  ensureEncryptionUnlockedForBatchImpl,
} from "./uploadDataStore/encryption.helpers";
import {
  cancelUploadActionImpl,
  cancelUploadImpl,
  cancelCurrentUploadImpl,
  handleFilesUploadImpl,
  handleUploadAndOptionalConversionImpl,
  handleUploadConflictsImpl,
  keepBothPrivateNamesImpl,
  retryQuotaFailedFilesImpl,
  retryUploadErrorsImpl,
  skipUploadErrorsImpl,
  retryUploadFilesImpl,
  setConflictDialogDataImpl,
  startUploadImpl,
  type TPrivateRename,
} from "./uploadDataStore/start.helpers";
import {
  asyncUploadImpl,
  checkChunkUploadImpl,
  parallelUploadingImpl,
  startSessionFuncImpl,
  startUploadFilesImpl,
  uploadFileChunksImpl,
} from "./uploadDataStore/chunkUpload.helpers";
import {
  finishUploadFilesImpl,
  refreshFilesImpl,
  showFinishUploadToastrImpl,
} from "./uploadDataStore/finish.helpers";

import type DialogsStore from "./DialogsStore";
import type FilesSettingsStore from "./FilesSettingsStore";
import type PrimaryProgressDataStore from "./PrimaryProgressDataStore";
import type SecondaryProgressDataStore from "./SecondaryProgressDataStore";
import type SelectedFolderStore from "./SelectedFolderStore";
import type TreeFoldersStore from "./TreeFoldersStore";
import type FilesStore from "./FilesStore";

export type { TUploadFile } from "./uploadDataStore/helpers";

type TOperationName = (typeof OPERATIONS_NAME)[keyof typeof OPERATIONS_NAME];

export type TConversionFile = {
  fileId: number | null;
  fileInfo: TFile | null;
  uniqueId?: string;
  action?: string;
  error?: string | null;
  errorShown?: boolean;
  inConversion?: boolean;
  needPassword?: boolean;
  convertProgress?: number;
  password?: string | null;
  format?: string | null;
  index?: number;
};

export type TUploadData = {
  files?: TUploadFile[];
  filesToConversion?: TUploadFile[];
  filesSize?: number;
  uploadedFiles?: number;
  percent?: number;
  uploaded?: boolean;
  converted?: boolean;
  currentUploadNumber?: number;
  conversionPercent?: number;
  totalErrorsCount?: number;
  uploadedFilesHistory?: TUploadFile[];
  newFilesWithoutConversion?: TUploadFile[];
  allNewFiles?: TUploadFile[];
  conversionFiles?: TUploadFile[];
};

export type TStartUploadData = TUploadData & {
  files: TUploadFile[];
  filesSize: number;
  uploadedFilesHistory: TUploadFile[];
  newFilesWithoutConversion: TUploadFile[];
  allNewFiles: TUploadFile[];
};

export type TChunkUploadResponse = {
  uploaded: boolean;
  id: number;
  file: TFile;
};

export type TUploadChunk = {
  isActive: boolean;
  isFinished: boolean;
  isFinalize: boolean;
  onUpload: () => Promise<unknown>;
};

export type TChunkData = {
  operationId: string;
  file: TUploadBrowserFile;
  attempt?: number;
  fileSize?: number;
  indexOfFile: number;
  path: number[];
  length: number;
};

export type TResolve = (value?: unknown) => void;

export type TCheckChunkUpload = {
  t: TTranslation;
  res: TChunkUploadResponse;
  index: number;
  indexOfFile: number;
  path: number[];
  chunksLength: number;
  resolve: TResolve;
  createNewIfExist?: boolean;
};

export type TPbData = {
  operation: TOperationName;
  operationId: string;
};

export type TItemOperationData = {
  destFolderId: number | string | null | undefined;
  destFolderInfo?: TFolder;
  folderIds: number[];
  fileIds: number[];
  deleteAfter: boolean;
  isCopy?: boolean;
  content?: boolean;
  title?: string;
  itemsCount?: number;
  isFolder?: boolean;
  toFillOut?: boolean;
  conflictResolveType?: ConflictResolveType;
  translations?: { [key: string]: string };
};

export type TAxiosLikeError = {
  response?: { data?: { error?: { message?: string } }; status?: number };
  statusText?: string;
  message?: string;
};

type TFilesStore = FilesStore;

class UploadDataStore {
  settingsStore: SettingsStore;

  treeFoldersStore: TreeFoldersStore;

  selectedFolderStore: SelectedFolderStore;

  filesStore: TFilesStore;

  secondaryProgressDataStore: SecondaryProgressDataStore;

  primaryProgressDataStore: PrimaryProgressDataStore;

  dialogsStore: DialogsStore;

  filesSettingsStore: FilesSettingsStore;

  userStore: UserStore;

  currentQuotaStore: CurrentQuotasStore;

  files: TUploadFile[] = [];

  /** Member key changes refused during this session (`userId:publicKey`). */
  memberKeyRefusals = new Set<string>();

  /** Members already reported as left out of an upload this session. */
  reportedSkippedMemberIds = new Set<string>();

  /** Member fan-outs run one at a time; this is the tail of the chain. */
  memberFanOutChain: Promise<void> = Promise.resolve();

  uploadedFilesHistory: TUploadFile[] = [];

  displayedConversionFiles: TConversionFile[] = [];

  filesSize = 0;

  tempConversionFiles: TUploadFile[] = [];

  filesToConversion: TUploadFile[] = [];

  activeConversionQueue: TConversionFile[] = [];

  convertFilesSize = 0;

  uploadedFiles = 0;

  percent = 0;

  conversionPercent = 0;

  uploaded = true;

  converted = true;

  convertedFromFiles = true;

  uploadPanelVisible = false;

  uploadPanelView: TUploadPanelView = "list";

  selectedUploadFile: TUploadFile[] = [];

  errors = 0;

  isUploading = false;

  isUploadingAndConversion = false;

  currentUploadNumber = 0;

  uploadedFilesSize = 0;

  asyncUploadObj: Record<string, { chunksArray: TUploadChunk[] }> = {};

  conversionVisible = false;

  totalErrorsCount = 0;

  finishUploadFilesCalled = false;

  quotaErrorRaised = false;

  quotaToastId: Nullable<ReturnType<typeof toastr.error>> = null;

  constructor(
    settingsStore: SettingsStore,
    treeFoldersStore: TreeFoldersStore,
    selectedFolderStore: SelectedFolderStore,
    filesStore: TFilesStore,
    secondaryProgressDataStore: SecondaryProgressDataStore,
    primaryProgressDataStore: PrimaryProgressDataStore,
    dialogsStore: DialogsStore,
    filesSettingsStore: FilesSettingsStore,
    userStore: UserStore,
    currentQuotaStore: CurrentQuotasStore,
  ) {
    makeAutoObservable(this, { memberFanOutChain: false });
    this.settingsStore = settingsStore;
    this.treeFoldersStore = treeFoldersStore;
    this.selectedFolderStore = selectedFolderStore;
    this.filesStore = filesStore;
    this.secondaryProgressDataStore = secondaryProgressDataStore;
    this.primaryProgressDataStore = primaryProgressDataStore;
    this.dialogsStore = dialogsStore;
    this.filesSettingsStore = filesSettingsStore;
    this.userStore = userStore;
    this.currentQuotaStore = currentQuotaStore;
  }

  deleteMovedEncryptedSource = (moveSource: MoveSourceRef) =>
    deleteMovedEncryptedSourceImpl(this, moveSource);

  reportSkippedMembers = (skipped: SkippedMemberKey[]) =>
    reportSkippedMembersImpl(this, skipped);

  /**
   * Runs the room fan-outs of parallel uploads one at a time, so a changed
   * member key is asked about once.
   * Spec: private-rooms/encryption-core, "File access list holds one wrap per member".
   */
  queueMemberFanOut = <T,>(fanOut: () => Promise<T>): Promise<T> => {
    const run = this.memberFanOutChain.then(fanOut, fanOut);
    this.memberFanOutChain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };

  getUserEncryptionKeys = (unlocked?: Uint8Array) =>
    getUserEncryptionKeysImpl(this, unlocked);

  /**
   * Whether the user's key list is not known and a new read of it fails. A
   * list that the read brings in is in the user store afterwards.
   * Spec: private-rooms/file-operations, "An unknown key list is read again before an action is refused"
   */
  isKeyListUnreadable = async () => {
    if (this.userStore?.encryptionKeys !== null) return false;

    return (await this.userStore.ensureEncryptionKeys()) === null;
  };

  shouldEncryptCurrentUpload = () => shouldEncryptCurrentUploadImpl(this);

  willEncryptItem = (item: TUploadFile | null | undefined) =>
    willEncryptItemImpl(this, item);

  ensureEncryptionUnlockedForBatch = (items?: TUploadFile[]) =>
    ensureEncryptionUnlockedForBatchImpl(this, items);

  cancelEncryptedBatchUpload = (items?: TUploadFile[]) =>
    cancelEncryptedBatchUploadImpl(this, items);

  removeFiles = (fileIds: number[]) => {
    fileIds.forEach((id) => {
      this.files = this.files?.filter(
        (file) => !(file.action === "converted" && file.fileInfo?.id === id),
      );
    });
  };

  getActiveUploadCountForRoom = (
    roomId: string | number | null | undefined,
  ) => getActiveUploadCountForRoomImpl(roomId, { files: this.files });

  selectUploadedFile = (file: TUploadFile[]) => {
    this.selectedUploadFile = file;
  };

  setUploadPanelVisible = (uploadPanelVisible: boolean) => {
    if (uploadPanelVisible && !this.uploadPanelVisible)
      this.uploadPanelView = this.uploadErrorsCount > 0 ? "errors" : "list";

    if (uploadPanelVisible) this.closeQuotaToast();

    this.uploadPanelVisible = uploadPanelVisible;
  };

  closeQuotaToast = () => {
    if (!this.quotaToastId) return;

    toastr.dismiss(this.quotaToastId);
    this.quotaToastId = null;
  };

  setUploadPanelView = (view: TUploadPanelView) => {
    this.uploadPanelView = view;
  };

  get uploadHistorySplit() {
    return splitUploadHistory(this.uploadedFilesHistory);
  }

  get uploadErrorGroups() {
    return this.uploadHistorySplit.groups;
  }

  get uploadErrorsCount() {
    return this.uploadHistorySplit.errorsCount;
  }

  get uploadListFiles() {
    return this.uploadHistorySplit.listFiles;
  }

  get uploadSummary() {
    return getUploadSummary(this.uploadHistorySplit, this.files);
  }

  get isUploadFinished() {
    const { total, uploaded } = this.uploadHistorySplit;

    return this.uploaded && (this.converted || uploaded === total);
  }

  setPasswordDraft = (uniqueId: string, password: string) => {
    const file = this.uploadedFilesHistory.find((f) => f.uniqueId === uniqueId);
    if (!file) return;

    file.passwordDraft = password;
    file.passwordTried = false;
  };

  setPasswordInputVisible = (uniqueId: string, visible: boolean) => {
    const file = this.uploadedFilesHistory.find((f) => f.uniqueId === uniqueId);

    if (file) file.passwordInputVisible = visible;
  };

  submitUploadPassword = (
    t: TTranslation,
    uniqueId: string,
    password: string,
  ) => submitUploadPasswordImpl(this, t, uniqueId, password);

  setConversionPanelVisible = (conversionVisible: boolean) => {
    this.conversionVisible = conversionVisible;
  };

  setUploadData = (uploadData: TUploadData) => {
    const uploadDataItems = Object.keys(uploadData);
    uploadDataItems.forEach((key) => {
      if (key in this) {
        (this as unknown as Record<string, unknown>)[key] = (
          uploadData as Record<string, unknown>
        )[key];
      }
    });
  };

  updateUploadedFile = (id: number | string, info: TFile) => {
    const files = this.files.map((file) =>
      file.fileId === id ? { ...file, fileInfo: info } : file,
    );
    this.files = files;
  };

  updateUploadedItem = async (id: number | string) => {
    const uploadedFileData = await getFileInfo(id);
    this.updateUploadedFile(id, uploadedFileData);
  };

  clearUploadData = () => {
    this.closeQuotaToast();
    this.files = [];
    this.filesToConversion = [];
    this.uploadedFilesHistory = [];
    this.filesSize = 0;
    this.uploadedFiles = 0;
    this.percent = 0;
    this.conversionPercent = 0;
    this.uploaded = true;
    this.converted = true;
    this.errors = 0;
    this.uploadedFilesSize = 0;

    this.isUploadingAndConversion = false;
    this.isUploading = false;
    this.asyncUploadObj = {};
    this.quotaErrorRaised = false;
  };

  clearUploadedFiles = () => {
    const uploadData = {
      filesSize: 0,
      uploadedFiles: 0,
      percent: 0,
      files: this.files.filter((x) => x.action !== "uploaded"),
    };

    this.isUploadingAndConversion = false;
    this.isUploading = false;

    this.setUploadData(uploadData);
  };

  getUploadedFile = (id: string) =>
    getUploadedFileImpl(id, { files: this.files });

  cancelUpload = () => cancelUploadImpl(this);

  cancelConversion = () => cancelConversionImpl(this);

  clearConversionData = () => {
    this.displayedConversionFiles = [];
    this.activeConversionQueue = [];
    this.convertedFromFiles = true;
  };

  cancelCurrentUpload = (id: string, t: TTranslation) =>
    cancelCurrentUploadImpl(this, id, t);

  cancelCurrentFileConversion = (fileId: string) =>
    cancelCurrentFileConversionImpl(this, fileId);

  convertFileFromFiles = (
    file: TConversionFile,
    t: TTranslation,
    isOpen?: boolean,
  ) => convertFileFromFilesImpl(this, file, t, isOpen);

  convertFile = (file: TUploadFile, t: TTranslation, isOpen?: boolean) =>
    convertFileImpl(this, file, t, isOpen);

  getNewPercent = (uploadedSize: number, indexOfFile: number) =>
    getNewPercentImpl(uploadedSize, indexOfFile, {
      files: this.files,
      uploaded: this.uploaded,
    });

  getFilesPercent = () =>
    getFilesPercentImpl({ uploadedFilesHistory: this.uploadedFilesHistory });

  setConversionPercent = (percent: number, alert?: boolean) =>
    setConversionPercentImpl(this, percent, alert);

  getConversationPercent = (fileIndex: number) =>
    getConversationPercentImpl(fileIndex, { files: this.files });

  startConversionFromFiles = (t: TTranslation, isOpen = false) =>
    startConversionFromFilesImpl(this, t, isOpen);

  startConversion = (t: TTranslation, isOpen = false) =>
    startConversionImpl(this, t, isOpen);

  parallelUploading = (
    notUploadedFiles: TUploadFile[],
    t: TTranslation,
    createNewIfExist?: boolean,
  ) => parallelUploadingImpl(this, notUploadedFiles, t, createNewIfExist);

  convertUploadedFiles = (t: TTranslation, createNewIfExist = true) =>
    convertUploadedFilesImpl(this, t, createNewIfExist);

  cancelUploadAction = (items?: { uniqueId: string }[]) =>
    cancelUploadActionImpl(this, items);

  setConflictDialogData = (
    conflicts: unknown[],
    operationData: Partial<TConflictResolveDialogData>,
  ) => setConflictDialogDataImpl(this, conflicts, operationData);

  handleFilesUpload = (
    newUploadData: TStartUploadData,
    t: TTranslation,
    createNewIfExist = true,
  ) => handleFilesUploadImpl(this, newUploadData, t, createNewIfExist);

  handleUploadAndOptionalConversion = (
    uploadData: TStartUploadData,
    t: TTranslation,
    createNewIfExist?: boolean,
  ) =>
    handleUploadAndOptionalConversionImpl(
      this,
      uploadData,
      t,
      createNewIfExist,
    );

  conflictDialogUploadHandler = (
    uploadData: TStartUploadData,
    t: TTranslation,
    createNewIfExist?: boolean,
    privateRenames?: TPrivateRename[],
  ) => {
    if (createNewIfExist && privateRenames) {
      keepBothPrivateNamesImpl(uploadData, privateRenames);
    }
    this.handleUploadAndOptionalConversion(uploadData, t, createNewIfExist);
  };

  handleUploadConflicts = (
    t: TTranslation,
    toFolderId: number | string | null,
    uploadData: TStartUploadData,
  ) => handleUploadConflictsImpl(this, t, toFolderId, uploadData);

  resolveOpenFolderTarget = () => resolveOpenFolderTarget(this);

  startUpload = (
    uploadFiles: Record<string, TUploadBrowserFile> | unknown[],
    target: TUploadTarget,
    t: TTranslation,
  ) => startUploadImpl(this, uploadFiles, target, t);

  refreshFiles = (currentFile?: TUploadFile) =>
    refreshFilesImpl(this, currentFile);

  checkChunkUpload = (chunkUploadObj: TCheckChunkUpload) =>
    checkChunkUploadImpl(this, chunkUploadObj);

  asyncUpload = (
    t: TTranslation,
    chunkData: TChunkData,
    resolve: TResolve,
    reject: (reason?: unknown) => void,
    createNewIfExist?: boolean,
  ) => asyncUploadImpl(this, t, chunkData, resolve, reject, createNewIfExist);

  uploadFileChunks = (
    sessionId: string,
    folderId: number | string,
    requestsDataArray: FormData[],
    fileSize: number,
    indexOfFile: number,
    file: TUploadBrowserFile,
    path: number[],
    t: TTranslation,
    operationId: string,
    toFolderId: number | string | null | undefined,
    createNewIfExist?: boolean,
  ) =>
    uploadFileChunksImpl(
      this,
      sessionId,
      folderId,
      requestsDataArray,
      fileSize,
      indexOfFile,
      file,
      path,
      t,
      operationId,
      toFolderId,
      createNewIfExist,
    );

  retryConvertFiles = (t: TTranslation, fileId: number) =>
    retryConvertFilesImpl(this, t, fileId);

  retryUploadFiles = (t: TTranslation, uniqueId: string) =>
    retryUploadFilesImpl(this, t, uniqueId);

  retryQuotaFailedFiles = (t: TTranslation) =>
    retryQuotaFailedFilesImpl(this, t);

  retryUploadErrors = (t: TTranslation, group: TUploadErrorGroup) =>
    retryUploadErrorsImpl(this, t, group);

  skipUploadErrors = (group: TUploadErrorGroup) =>
    skipUploadErrorsImpl(this, group);

  startUploadFiles = (t: TTranslation, createNewIfExist = true) =>
    startUploadFilesImpl(this, t, createNewIfExist);

  startSessionFunc = (
    indexOfFile: number,
    t: TTranslation,
    createNewIfExist = true,
  ) => startSessionFuncImpl(this, indexOfFile, t, createNewIfExist);

  showFinishUploadToastr = (
    t: TTranslation,
    totalErrorsCount: number,
    filesWithoutErrors: TUploadFile[],
    filesWithErrors: TUploadFile[],
    filesWithAllErrors: number,
  ) =>
    showFinishUploadToastrImpl(
      this,
      t,
      totalErrorsCount,
      filesWithoutErrors,
      filesWithErrors,
      filesWithAllErrors,
    );

  finishUploadFiles = (t: TTranslation, waitConversion?: boolean) =>
    finishUploadFilesImpl(this, t, waitConversion);

  copyToAction = (
    destFolderId: number | string | null | undefined,
    folderIds: number[],
    fileIds: number[],
    conflictResolveType: ConflictResolveType,
    deleteAfter: boolean,
    operationId: string,
    content?: boolean,
    toFillOut?: boolean,
  ) =>
    copyToActionImpl(
      this,
      destFolderId,
      folderIds,
      fileIds,
      conflictResolveType,
      deleteAfter,
      operationId,
      content,
      toFillOut,
    );

  moveToAction = (
    destFolderId: number | string | null | undefined,
    folderIds: number[],
    fileIds: number[],
    conflictResolveType: ConflictResolveType,
    deleteAfter: boolean,
    operationId: string,
    toFillOut?: boolean,
  ) =>
    moveToActionImpl(
      this,
      destFolderId,
      folderIds,
      fileIds,
      conflictResolveType,
      deleteAfter,
      operationId,
      toFillOut,
    );

  copyAsAction = (
    fileId: number,
    title: string,
    folderId: number,
    enableExternalExt?: boolean,
    password?: string,
  ) =>
    copyAsActionImpl(this, fileId, title, folderId, enableExternalExt, password);

  itemOperationToFolder = (data: TItemOperationData) =>
    itemOperationToFolderImpl(this, data);

  loopFilesOperations = (
    data: TOperation | null,
    pbData: TPbData,
  ): Promise<TOperation | undefined> =>
    loopFilesOperationsImpl(this, data, pbData);

  navigateToNewFolderLocation = (folderId: number | string | null) =>
    navigateToNewFolderLocationImpl(this, folderId);

  moveToCopyTo = (
    destFolderId: number | string | null | undefined,
    pbData: TPbData,
    isCopy: boolean,
    fileIds?: number[],
    folderIds?: number[],
  ) => moveToCopyToImpl(this, destFolderId, pbData, isCopy, fileIds, folderIds);

  clearActiveOperations = (
    fileIds: Nullable<number[]> = [],
    folderIds: Nullable<number[]> = [],
  ) => clearActiveOperationsImpl(this, fileIds, folderIds);
}

export default UploadDataStore;

