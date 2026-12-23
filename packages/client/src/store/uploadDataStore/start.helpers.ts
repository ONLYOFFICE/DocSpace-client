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
import uniqueid from "lodash/uniqueId";
import {
  checkIsFileExist,
  getFolder,
  getFolderInfo,
} from "@docspace/shared/api/files";
import FilesFilter from "@docspace/shared/api/files/filter";
import type { TFolder } from "@docspace/shared/api/files/types";

import { getVersionTarget } from "SRC_DIR/helpers/versionTarget";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { OPERATIONS_NAME } from "@docspace/shared/constants";
import {
  FileStatus,
  FilterType,
  RoomsType,
  SortByFieldName,
} from "@docspace/shared/enums";
import { requireUnlock } from "@docspace/shared/services/encryption/secret-storage";
import i18n from "../../i18n";
import {
  listDecryptedFileNames,
  nameUploadsForComparison,
  resolveNameClashes,
} from "@docspace/shared/services/private-room/encrypted-name-clash";

import type { TTranslation } from "@docspace/shared/types";
import type { TConflictResolveDialogData } from "SRC_DIR/components/dialogs/ConflictResolveDialog/ConflictResolveDialog.types";

import { releaseUploadAutoLockSuspension, removeDuplicate } from "./helpers";
import type { TUploadBrowserFile, TUploadFile, TUploadTarget } from "./helpers";
import { withItemUploadContext } from "./target.helpers";
import {
  countUploadErrors,
  getUploadAlert,
  getUploadErrorGroup,
  isConversionFailure,
  rememberFailure,
  restoreFailure,
} from "./errorGroups.helpers";
import type { TUploadErrorGroup } from "./errorGroups.helpers";
import {
  findNextFileIndex,
  finishUploadIfSettled,
  retryFinalizeImpl,
} from "./chunkUpload.helpers";
import type {
  default as UploadDataStore,
  TAxiosLikeError,
  TStartUploadData,
} from "../UploadDataStore";

export function cancelUploadImpl(self: UploadDataStore) {
  self.finishUploadFilesCalled = true;
  releaseUploadAutoLockSuspension();

  const newUploadData = {
    filesSize: self.filesSize,
    uploadedFiles: self.uploadedFiles,
    percent: 100,
    uploaded: true,
    converted: true,
    currentUploadNumber: 0,
  };

  const newHistory = self.uploadedFilesHistory.map(restoreFailure).filter(
    (el) =>
      el.action === "uploaded" ||
      el.action === "converted" ||
      (el.action === "upload" && el.error) ||
      (el.action === "convert" && el.error) ||
      (el.action === "convert" && el.inConversion),
  );
  self.filesToConversion = self.filesToConversion.filter(
    (el) => el.inConversion,
  );

  const shouldCancelFile = (file: TUploadFile) => {
    return (
      file.action === "upload" ||
      (file.action === "convert" && !file.inConversion)
    );
  };

  self.files = self.files.map((file) =>
    shouldCancelFile(file) ? { ...restoreFailure(file), cancel: true } : file,
  );

  self.setUploadData(newUploadData);
  self.uploadedFilesHistory = newHistory;
  self.quotaErrorRaised = false;

  self.primaryProgressDataStore.setPrimaryProgressBarData({
    operation: OPERATIONS_NAME.upload,
    completed: true,
    canceled: true,
    alert: true,
    errorCount: countUploadErrors(newHistory),
    label: window.i18n!.t!("Common:CanceledOperation", {
      operationName: window.i18n!.t!("Common:Uploading"),
    }),
  });

  toastr.info(window.i18n!.t!("Common:CancelUpload"));
}

export function cancelCurrentUploadImpl(
  self: UploadDataStore,
  id: string,
  t: TTranslation,
) {
  runInAction(() => {
    const uploadedFilesHistory = self.uploadedFilesHistory.filter(
      (el) => el.uniqueId !== id,
    );

    const canceledFile = self.files.find((f) => f.uniqueId === id)!;
    const newPercent = self.getFilesPercent();
    canceledFile.cancel = true;
    canceledFile.percent = 100;
    canceledFile.action = "uploaded";

    self.currentUploadNumber -= 1;
    self.uploadedFilesHistory = uploadedFilesHistory;
    self.percent = newPercent;
    const nextFileIndex = findNextFileIndex(self);

    if (nextFileIndex !== -1) {
      self.startSessionFunc(nextFileIndex, t);
    }
  });
}

export function cancelUploadActionImpl(
  self: UploadDataStore,
  items?: { uniqueId: string }[],
) {
  const files =
    items ??
    self.dialogsStore.conflictResolveDialogData!.newUploadData.allNewFiles!;

  let i = files.length;

  while (i !== 0) {
    self.uploadedFilesHistory = self.uploadedFilesHistory.filter(
      (f) => f.uniqueId !== files[i - 1].uniqueId,
    );
    self.files = self.files.filter(
      (f) => f.uniqueId !== files[i - 1].uniqueId,
    );
    self.tempConversionFiles = self.tempConversionFiles.filter(
      (f) => f.uniqueId !== files[i - 1].uniqueId,
    );
    i--;
  }

  if (self.uploaded) {
    self.primaryProgressDataStore.setPrimaryProgressBarData({
      operation: OPERATIONS_NAME.upload,
      completed: true,
      withoutStatus: self.uploadedFilesHistory.length === 0,
      ...(self.uploadedFilesHistory.length === 0 && { showPanel: null }),
    });
  }
}

export function setConflictDialogDataImpl(
  self: UploadDataStore,
  conflicts: unknown[],
  operationData: Partial<TConflictResolveDialogData>,
) {
  self.dialogsStore.setConflictResolveDialogItems(conflicts);
  self.dialogsStore.setConflictResolveDialogData(
    operationData as TConflictResolveDialogData,
  );
  self.dialogsStore.setConflictResolveDialogVisible(true);
}

export function handleFilesUploadImpl(
  self: UploadDataStore,
  newUploadData: TStartUploadData,
  t: TTranslation,
  createNewIfExist = true,
) {
  self.uploadedFilesHistory = newUploadData.uploadedFilesHistory;

  self.setUploadData(newUploadData);
  self.startUploadFiles(t, createNewIfExist);
}

export function handleUploadAndOptionalConversionImpl(
  self: UploadDataStore,
  uploadData: TStartUploadData,
  t: TTranslation,
  createNewIfExist?: boolean,
) {
  const newUploadData = { ...uploadData };

  const onlyConversion =
    !!self.tempConversionFiles.length &&
    newUploadData.newFilesWithoutConversion.length === 0;

  if (!onlyConversion) {
    self.handleFilesUpload(newUploadData, t, createNewIfExist);
  } else {
    if (self.uploaded) {
      newUploadData.uploaded = true;
      self.asyncUploadObj = {};
    }
    self.uploadedFilesHistory = newUploadData.uploadedFilesHistory;
  }

  if (self.tempConversionFiles.length) {
    if (self.filesSettingsStore.hideConfirmConvertSave) {
      self.convertUploadedFiles(t, createNewIfExist);
    } else {
      self.dialogsStore.setConvertDialogVisible(true);
      self.dialogsStore.setConvertDialogData({
        createNewIfExist,
        isUploadAction: true,
        files: uploadData.conversionFiles,
        // The dialog says the other files keep their formats (a PDF, a docx).
        hasFilesWithoutConversion:
          newUploadData.newFilesWithoutConversion.length > 0,
      });
    }
  }
}

/** A file of a private upload that is kept next to one of the same name. */
export type TPrivateRename = {
  uniqueId: string;
  /** The decrypted name both files have. */
  title: string;
  /** The name the new file takes. */
  name: string;
  /** A re-imported container, whose own name must stay for its recovery. */
  recovered: boolean;
};

/**
 * The files of the batch that would go encrypted into a folder already
 * holding a file of the same decrypted name. The comparison needs the
 * identity: when the unlock is declined, those files fail as for a declined
 * batch and nothing is compared.
 */
async function findPrivateNameClashes(
  self: UploadDataStore,
  items: TUploadFile[],
): Promise<TPrivateRename[]> {
  // Spec: private-rooms/file-operations, "The name comparison of a private upload is not skipped"
  if (await failPrivateItemsOnUnreadableKeyList(self, items)) return [];
  const privateItems = items.filter((f) => self.willEncryptItem(f));
  if (privateItems.length === 0) return [];

  const { userId } = self.getUserEncryptionKeys();
  const identity = await requireUnlock(String(userId));
  if (!identity) {
    self.cancelEncryptedBatchUpload(privateItems);
    return [];
  }

  const byFolder = new Map<string, TUploadFile[]>();
  for (const item of privateItems) {
    const folderId = String(item.toFolderId ?? item.target.folderId);
    byFolder.set(folderId, [...(byFolder.get(folderId) ?? []), item]);
  }

  const renames: TPrivateRename[] = [];
  for (const [folderId, folderItems] of byFolder) {
    const roomId = folderItems[0].target.encryptionRoomId;
    if (roomId === null) continue;

    let existingNames: string[];
    try {
      existingNames = await listDecryptedFileNames(
        folderId,
        roomId,
        String(userId),
        identity,
      );
    } catch {
      // Spec: private-rooms/file-operations, "The name comparison of a private upload is not skipped"
      failQueuedItems(
        self,
        folderItems,
        i18n.t("Common:EncryptedNameCheckFailed"),
      );
      continue;
    }
    const { named, failed } = await nameUploadsForComparison(
      folderItems,
      (item) => item.file,
      roomId,
      String(userId),
      identity,
    );
    failQueuedItems(
      self,
      failed.map(({ item }) => item),
      i18n.t("Common:EncryptionReimportFailed"),
    );
    const recovered = new Set(
      named.filter((n) => n.recovered).map((n) => n.item.uniqueId),
    );
    resolveNameClashes(named, existingNames).forEach(
      ({ item, name, renamed }) => {
        renames.push({
          uniqueId: item.uniqueId,
          title: name,
          name: renamed,
          recovered: recovered.has(item.uniqueId),
        });
      },
    );
  }
  return renames;
}

/**
 * Reads a key list that is not known yet, so that the files bound for a
 * private room are counted as the gate will count them; when the read fails,
 * those files fail as the gate would fail them. True when they failed.
 */
async function failPrivateItemsOnUnreadableKeyList(
  self: UploadDataStore,
  items: TUploadFile[],
) {
  if (!(await self.isKeyListUnreadable())) return false;

  failQueuedItems(
    self,
    items.filter((item) => item.target.isPrivate),
    i18n.t("Common:EncryptionKeysLoadFailed"),
  );
  return true;
}

/** Fails files before they are sent; the rows may not be queued yet. */
function failQueuedItems(
  self: UploadDataStore,
  items: TUploadFile[],
  errorMessage: string,
) {
  runInAction(() => {
    items.forEach((item) => {
      item.inAction = true;
      item.error = errorMessage;
      item.percent = 0;
      const historyItem = self.uploadedFilesHistory.find(
        (f) => f.uniqueId === item.uniqueId,
      );
      if (historyItem) {
        historyItem.error = errorMessage;
        historyItem.percent = 0;
      }
    });
  });
}

/** Keeps both files of a private clash: the new one takes its suffixed name. */
export function keepBothPrivateNamesImpl(
  uploadData: TStartUploadData,
  renames: TPrivateRename[],
) {
  const items = [
    ...uploadData.files,
    ...(uploadData.allNewFiles ?? []),
    ...(uploadData.uploadedFilesHistory ?? []),
  ];

  renames.forEach(({ uniqueId, name, recovered }) => {
    items
      .filter((item) => item.uniqueId === uniqueId)
      .forEach((item) => {
        if (recovered) {
          item.keepBothName = name;
          return;
        }
        const { file } = item;
        item.file = Object.assign(
          new File([file], name, {
            type: file.type,
            lastModified: file.lastModified,
          }),
          { ...file },
        );
      });
  });
}

async function findVersionTarget(
  folderId: number | string,
  title: string,
  folderInfo: TFolder,
) {
  if (folderInfo.providerItem || folderInfo.providerKey) return null;

  const filter = FilesFilter.getDefault({ pageCount: 100 });
  filter.search = title.replace(/\.[^.]+$/, "") || title;
  filter.filterType = FilterType.FilesOnly;
  filter.withSubfolders = false;
  filter.sortBy = SortByFieldName.CreationDate;
  filter.sortOrder = "ascending";

  try {
    const { files } = await getFolder(folderId, filter);
    return getVersionTarget(
      files.filter((f) => String(f.folderId) === String(folderId)),
      title,
    );
  } catch {
    return null;
  }
}

export async function handleUploadConflictsImpl(
  self: UploadDataStore,
  t: TTranslation,
  toFolderId: number | string | null,
  uploadData: TStartUploadData,
) {
  // Spec: private-rooms/encryption-core, "Opaque upload name with visible extension".
  const checkedFiles = uploadData.files.filter((f) => !f.target.isPrivate);
  const filesArray = checkedFiles.map((fileInfo) => fileInfo.file.name);

  const checkConflicts = checkedFiles.some((f) => f.toFolderId === toFolderId);

  try {
    let conflicts: (string | { title: string; isFile: boolean })[] =
      !checkConflicts
        ? []
        : ((await checkIsFileExist(
            toFolderId as number,
            filesArray,
          )) as string[]);
    const folderInfo = await getFolderInfo(toFolderId!);

    conflicts = conflicts.map((fileTitle) => ({
      title: fileTitle as string,
      isFile: true,
    }));

    const privateRenames = await findPrivateNameClashes(
      self,
      uploadData.allNewFiles,
    );
    privateRenames.forEach(({ title }) => {
      conflicts.push({ title, isFile: true });
    });

    const versionTarget =
      conflicts.length === 1 && privateRenames.length === 0
        ? await findVersionTarget(
            toFolderId!,
            (conflicts[0] as { title: string }).title,
            folderInfo,
          )
        : null;

    if (conflicts.length > 0) {
      const conflictTitles = new Set(
        conflicts.map((c) => (typeof c === "string" ? c : c.title)),
      );
      const editingTitles = (self.filesStore.files ?? [])
        .filter(
          (f) =>
            String(f.folderId) === String(toFolderId) &&
            conflictTitles.has(f.title) &&
            ((f.fileStatus ?? 0) & FileStatus.IsEditing) ===
              FileStatus.IsEditing,
        )
        .map((f) => f.title);

      self.setConflictDialogData(conflicts, {
        isUploadConflict: true,
        newUploadData: uploadData,
        folderTitle: folderInfo.title,
        ...(privateRenames.length > 0 && { privateRenames }),
        ...(editingTitles.length > 0 && { editingTitles }),
        ...(versionTarget && { versionTarget }),
      });
    } else {
      self.handleUploadAndOptionalConversion(uploadData, t, true);
    }
  } catch (err) {
    let errorMessage = "";

    if (typeof err === "object") {
      const axiosErr = err as TAxiosLikeError;
      errorMessage =
        axiosErr?.response?.data?.error?.message ||
        axiosErr?.statusText ||
        axiosErr?.message ||
        "";
    } else {
      errorMessage = err as string;
    }

    toastr.error(errorMessage, null, 0, true);

    if (self.uploaded) {
      self.primaryProgressDataStore.setPrimaryProgressBarData({
        operation: OPERATIONS_NAME.upload,
        completed: self.uploaded,
        alert: self.uploadedFilesHistory.length === 0,
        ...(self.uploadedFilesHistory.length === 0 && { showPanel: null }),
      });
    }
  }
}

export function startUploadImpl(
  self: UploadDataStore,
  uploadFiles: Record<string, TUploadBrowserFile> | unknown[],
  target: TUploadTarget,
  t: TTranslation,
) {
  const { canConvert } = self.filesSettingsStore;

  const toFolderId = target.folderId;

  if (self.uploaded) {
    self.files = self.files.filter((f) => f.action !== "upload" || f.error);
    self.filesSize = 0;
    self.percent = 0;
  }
  if (self.uploaded && self.converted) {
    self.files = self.files.filter((f) => f.error);
    self.filesToConversion = [];
    self.uploadedFilesSize = 0;
    self.asyncUploadObj = {};
  }

  const newFiles: TUploadFile[] = [];
  const allFiles: TUploadFile[] = [];
  let filesSize = 0;
  let convertSize = 0;

  const uploadFilesArray = Object.keys(uploadFiles);

  uploadFilesArray.forEach((index) => {
    const file = (uploadFiles as Record<string, TUploadBrowserFile>)[index];
    const itemTarget = withItemUploadContext(target, file.uploadContext);

    const parts = file.name.split(".");
    const ext = parts.length > 1 ? `.${parts.pop()}` : "";
    const needConvert = !itemTarget.isPrivate && canConvert(ext);

    const newFile: TUploadFile = {
      file,
      uniqueId: uniqueid("download_row-key_"),
      fileId: null,
      toFolderId: file.parentFolderId,
      target: itemTarget,
      action: "upload",
      error: null,
      fileInfo: null,
      cancel: false,
      needConvert,
      encrypted: file.encrypted,
      encryptionRoomId: itemTarget.encryptionRoomId,
      percent: 0,
    };

    if (needConvert) {
      self.tempConversionFiles.push(newFile);
    } else {
      newFiles.push(newFile);
    }

    allFiles.push(newFile);

    filesSize += file.size;
    convertSize += file.size;
  });

  const filesWithoutConversion = removeDuplicate([
    ...self.files,
    ...newFiles,
  ]);

  const countUploadingFiles = filesWithoutConversion.length;
  const countConversionFiles = self.tempConversionFiles.length;

  if (countUploadingFiles && !countConversionFiles) {
    self.isUploading = true;
  } else {
    self.isUploadingAndConversion = true;
  }
  self.convertFilesSize = convertSize;

  const clearArray = removeDuplicate([
    ...self.uploadedFilesHistory,
    ...allFiles,
  ]);

  const newUploadData = {
    newFilesWithoutConversion: newFiles,
    allNewFiles: allFiles,
    conversionFiles: removeDuplicate(self.tempConversionFiles),
    files: [...filesWithoutConversion],
    filesSize: filesSize + self.filesSize,
    uploadedFiles: self.uploadedFiles,
    percent: self.percent,
    uploaded: false,
    uploadedFilesHistory: clearArray,
  };

  if (countUploadingFiles || countConversionFiles) {
    self.handleUploadConflicts(t, toFolderId, newUploadData);
  }
}

/**
 * Returns the retried files to reset; the encrypted ones fail instead when the
 * unlock is declined.
 * Spec: private-rooms/file-operations, "Retry keeps the fixed target".
 */
async function unlockRetriedFiles(
  self: UploadDataStore,
  retryFiles: TUploadFile[],
) {
  if (await failPrivateItemsOnUnreadableKeyList(self, retryFiles)) {
    return retryFiles.filter((f) => !f.target.isPrivate);
  }
  if (await self.ensureEncryptionUnlockedForBatch(retryFiles)) {
    return retryFiles;
  }

  const plainFiles = retryFiles.filter((f) => !self.willEncryptItem(f));
  self.cancelEncryptedBatchUpload(
    retryFiles.filter((f) => !plainFiles.includes(f)),
  );
  return plainFiles;
}

function sendRetriedFiles(
  self: UploadDataStore,
  retryFiles: TUploadFile[],
  t: TTranslation,
) {
  const filesToSend = retryFiles.filter((f) => !f.error);
  if (filesToSend.length === 0) {
    finishUploadIfSettled(self, t);
    return;
  }
  self.parallelUploading(filesToSend, t);
}

const resetFailedFile = (file: TUploadFile) => {
  rememberFailure(file);
  file.action = "upload";
  file.error = "";
  file.isQuotaError = false;
  file.inAction = false;
  file.cancel = false;
  file.percent = 0;
  file.attempt = (file.attempt ?? 0) + 1;
};

const reportRemainingErrors = (self: UploadDataStore) =>
  self.primaryProgressDataStore.setPrimaryProgressBarData({
    operation: OPERATIONS_NAME.upload,
    ...getUploadAlert(self.uploadedFilesHistory),
  });

export async function retryUploadFilesImpl(
  self: UploadDataStore,
  t: TTranslation,
  uniqueId: string,
) {
  const fileIndex = self.files.findIndex((f) => f.uniqueId === uniqueId);
  const fileUploadedIndex = self.uploadedFilesHistory.findIndex(
    (f) => f.uniqueId === uniqueId,
  );
  const retryFile = self.files[fileIndex];
  const retryFileUploaded = self.uploadedFilesHistory[fileUploadedIndex];

  if (isConversionFailure(retryFileUploaded)) {
    retryFileUploaded.inConversion = false;
    retryFile.inConversion = false;
    self.convertFile(retryFileUploaded, t);
    return;
  }

  const [resetFile] = await unlockRetriedFiles(self, [retryFile]);

  self.quotaErrorRaised = false;
  self.finishUploadFilesCalled = false;

  if (!resetFile) {
    finishUploadIfSettled(self, t);
    return;
  }

  resetFailedFile(retryFile);
  resetFailedFile(retryFileUploaded);
  retryFileUploaded.errorShown = false;

  if (self.uploaded) {
    const newUploadData = {
      filesSize: self.convertFilesSize,
      uploadedFiles: self.uploadedFiles,
      percent: self.getFilesPercent(),
      uploaded: false,
    };

    self.setUploadData(newUploadData);
    const progressData = {
      completed: false,
      percent: self.percent,
      operation: OPERATIONS_NAME.upload,
      ...getUploadAlert(self.uploadedFilesHistory),
      canceled: false,
      showPanel: self.setUploadPanelVisible,
    };

    self.primaryProgressDataStore.setPrimaryProgressBarData(progressData);
  } else reportRemainingErrors(self);

  const { pendingFinalize } = retryFile;
  if (pendingFinalize) {
    await retryFinalizeImpl(self, uniqueId, pendingFinalize, t);
    return;
  }

  sendRetriedFiles(self, [retryFile], t);
}

export async function retryQuotaFailedFilesImpl(
  self: UploadDataStore,
  t: TTranslation,
) {
  await retryFilesTogether(
    self,
    self.files.filter((f) => f.isQuotaError),
    t,
  );
}

export async function retryUploadErrorsImpl(
  self: UploadDataStore,
  t: TTranslation,
  group: TUploadErrorGroup,
) {
  const failed = self.uploadedFilesHistory.filter(
    (f) => f.error && getUploadErrorGroup(f) === group,
  );
  const ids = new Set(failed.map((f) => f.uniqueId));

  runInAction(() => {
    failed.forEach((f) => {
      f.retryGroup = group;
    });
  });

  const toConvert = failed.filter(isConversionFailure);
  toConvert.forEach((f) => {
    ids.delete(f.uniqueId);
    void self.retryUploadFiles(t, f.uniqueId);
  });

  const toUpload = self.files.filter((f) => ids.has(f.uniqueId));
  const toFinalize = toUpload.filter((f) => f.pendingFinalize);

  runInAction(() => {
    toFinalize.forEach((f) => {
      f.cancel = false;
    });
  });

  await retryFilesTogether(
    self,
    toUpload.filter((f) => !f.pendingFinalize),
    t,
  );

  for (const { uniqueId } of toFinalize) {
    const row = self.files.find((f) => f.uniqueId === uniqueId);

    if (row?.error && !row.cancel) await self.retryUploadFiles(t, uniqueId);
  }
}

export function skipUploadErrorsImpl(
  self: UploadDataStore,
  group: TUploadErrorGroup,
) {
  const ids = new Set(
    self.uploadedFilesHistory
      .filter((f) => f.error && getUploadErrorGroup(f) === group)
      .map((f) => f.uniqueId),
  );

  self.files.forEach((f) => {
    if (!ids.has(f.uniqueId)) return;

    f.cancel = true;
    f.action = "uploaded";
    f.inAction = true;
    f.error = null;
    f.isQuotaError = false;
  });
  self.uploadedFilesHistory = self.uploadedFilesHistory.filter(
    (f) => !ids.has(f.uniqueId),
  );

  const isFinished = self.uploaded && self.converted;

  if (isFinished && self.uploadedFilesHistory.length === 0) {
    self.clearUploadData();
    self.primaryProgressDataStore.clearPrimaryProgressData(
      OPERATIONS_NAME.upload,
    );
    self.setUploadPanelVisible(false);
    return;
  }

  self.primaryProgressDataStore.setPrimaryProgressBarData({
    operation: OPERATIONS_NAME.upload,
    ...getUploadAlert(self.uploadedFilesHistory),
    ...(isFinished && { completed: true }),
  });
}

async function retryFilesTogether(
  self: UploadDataStore,
  failed: TUploadFile[],
  t: TTranslation,
) {
  if (failed.length === 0) return;

  const resetFiles = await unlockRetriedFiles(self, failed);

  self.quotaErrorRaised = false;
  self.finishUploadFilesCalled = false;

  const resetIds = new Set(resetFiles.map((f) => f.uniqueId));
  const retryFiles = self.files.filter((f) => resetIds.has(f.uniqueId));

  runInAction(() => {
    retryFiles.forEach(resetFailedFile);
    self.uploadedFilesHistory.forEach((f) => {
      if (!resetIds.has(f.uniqueId)) return;

      resetFailedFile(f);
      f.errorShown = false;
    });
  });

  if (self.uploaded && resetFiles.length > 0) {
    const newUploadData = {
      filesSize: self.convertFilesSize,
      uploadedFiles: self.uploadedFiles,
      percent: self.getFilesPercent(),
      uploaded: false,
    };
    self.setUploadData(newUploadData);
    self.primaryProgressDataStore.setPrimaryProgressBarData({
      completed: false,
      percent: self.percent,
      operation: OPERATIONS_NAME.upload,
      ...getUploadAlert(self.uploadedFilesHistory),
      canceled: false,
      showPanel: self.setUploadPanelVisible,
    });
  } else if (resetFiles.length > 0) reportRemainingErrors(self);

  sendRetriedFiles(self, retryFiles, t);
}
