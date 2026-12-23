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

import axios from "axios";
import { runInAction, when } from "mobx";
import { AnalyticsEvents, RoomsType } from "@docspace/shared/enums";
import {
  startUploadSession,
  uploadChunkSequential,
  uploadChunkParallel,
  finalizeUploadSession,
} from "@docspace/shared/api/files";
import {
  resolveUploadGate,
  sniffDse3Upload,
} from "@docspace/shared/services/private-room/encrypted-upload";
import {
  getEncryptedUploadErrorMessage,
  getEncryptedUploadRefusalMessage,
  uploadEncryptedFile,
} from "@docspace/shared/services/private-room/encrypted-upload-orchestrator";
import { requestDeviceSetupHint } from "@docspace/shared/services/encryption/device-setup-hint-notifier";
import { requireUnlock } from "@docspace/shared/services/encryption/secret-storage";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { isQuotaError } from "@docspace/shared/utils/uploadErrors";
import { OPERATIONS_NAME } from "@docspace/shared/constants";

import type { TFile } from "@docspace/shared/api/files/types";
import type { TTranslation } from "@docspace/shared/types";

import i18n from "../../i18n";

import { countUploadErrors, getUploadAlert } from "./errorGroups.helpers";
import { acquireUploadAutoLockSuspension } from "./helpers";
import type {
  TPendingFinalize,
  TUploadBrowserFile,
  TUploadFile,
} from "./helpers";
import type {
  default as UploadDataStore,
  TAxiosLikeError,
  TChunkData,
  TCheckChunkUpload,
  TChunkUploadResponse,
  TResolve,
  TUploadChunk,
} from "../UploadDataStore";

export const findNextFileIndex = (self: UploadDataStore) =>
  self.files.findIndex((f) => !f.inAction && !f.cancel);

export function parallelUploadingImpl(
  self: UploadDataStore,
  notUploadedFiles: TUploadFile[],
  t: TTranslation,
  createNewIfExist?: boolean,
) {
  const { maxUploadFilesCount } = self.filesSettingsStore;

  const countFiles =
    notUploadedFiles.length >= maxUploadFilesCount
      ? maxUploadFilesCount
      : notUploadedFiles.length;

  for (let i = 0; i < countFiles; i++) {
    if (self.currentUploadNumber <= maxUploadFilesCount) {
      const fileIndex = self.files.findIndex(
        (f) => f.uniqueId === notUploadedFiles[i].uniqueId,
      );

      if (fileIndex !== -1 && !self.files[fileIndex].inAction) {
        self.currentUploadNumber += 1;
        self.startSessionFunc(fileIndex, t, createNewIfExist);
      }
    }
  }
}

export function checkChunkUploadImpl(
  self: UploadDataStore,
  chunkUploadObj: TCheckChunkUpload,
) {
  const {
    t,
    res,
    index,
    indexOfFile,
    path,
    chunksLength,
    resolve,
    createNewIfExist,
  } = chunkUploadObj;

  const { uploaded, id: fileId, file: fileInfo } = res;

  const percentCurrentFile = (index / chunksLength) * 100;

  const fileIndex = self.uploadedFilesHistory.findIndex(
    (f) => f.uniqueId === self.files[indexOfFile].uniqueId,
  );

  if (fileIndex > -1) {
    if (self.uploadedFilesHistory[fileIndex].percent < percentCurrentFile)
      self.uploadedFilesHistory[fileIndex].percent = percentCurrentFile;
  }

  const newPercent = self.getFilesPercent();

  self.percent = newPercent;

  self.primaryProgressDataStore.setPrimaryProgressBarData({
    operation: OPERATIONS_NAME.upload,
    percent: newPercent,
  });

  if (uploaded) {
    runInAction(() => {
      self.files[indexOfFile].action = "uploaded";
      self.files[indexOfFile].fileId = fileId;
      self.files[indexOfFile].fileInfo = fileInfo;

      self.uploadedFilesHistory[fileIndex].action = "uploaded";
      self.uploadedFilesHistory[fileIndex].fileId = fileId;
      self.uploadedFilesHistory[fileIndex].fileInfo = fileInfo;

      self.currentUploadNumber -= 1;

      const nextFileIndex = findNextFileIndex(self);

      if (nextFileIndex !== -1) {
        self.startSessionFunc(nextFileIndex, t, createNewIfExist);
      }
    });

    const currentFileData = self.files[indexOfFile];
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: AnalyticsEvents.FileUploaded,
      id: fileInfo.id,
      parentId: fileInfo.folderId,
    });

    const moveSource = currentFileData?.file?.uploadContext?.moveSource;
    if (moveSource) void self.deleteMovedEncryptedSource(moveSource);

    if (fileInfo.version > 2) {
      self.filesStore.setHighlightFile({
        highlightFileId: fileInfo.id,
        isFileHasExst: !fileInfo.fileExst,
      });
    }
  }

  const currentFile = self.files[indexOfFile];

  if (!currentFile) return resolve();

  if (!currentFile.fileId) return;

  convertOrRefresh(self, currentFile, path, t);

  return resolve();
}

function convertOrRefresh(
  self: UploadDataStore,
  row: TUploadFile,
  path: number[],
  t: TTranslation,
) {
  row.path = path;

  if (row.fileInfo?.fileExst?.includes(".xml")) return;

  if (row.needConvert) {
    runInAction(() => {
      row.action = "convert";

      const history = self.uploadedFilesHistory.find(
        (f) => f.uniqueId === row.uniqueId,
      );
      if (history) history.action = "convert";
    });

    if (self.converted) self.filesToConversion = [];

    const shouldStart = !self.filesToConversion.length;
    self.filesToConversion.push(row);
    if (shouldStart) self.startConversion(t);
    return;
  }

  if (row.action === "uploaded") self.refreshFiles(row);
}

/**
 * The row an answer belongs to, or -1 when there is nothing left to apply.
 * The row is found by its file: a cancelled batch drops its rows on the next
 * drop, so an index taken before the request may belong to a new file.
 */
const findAnsweredRow = (
  self: UploadDataStore,
  file: TUploadBrowserFile,
  attempt: number | undefined,
  res?: TChunkUploadResponse,
) => {
  const rowIndex = self.files.findIndex((f) => f.file === file);
  const row = self.files[rowIndex];
  if (!row || row.attempt !== attempt) return -1;
  if (!row.cancel) return rowIndex;

  if (res?.uploaded) {
    restoreRowCancelledLate(self, row.uniqueId, {
      fileId: res.id,
      file: res.file,
    });
  }
  return -1;
};

const isAttemptStopped = (
  self: UploadDataStore,
  file: TUploadBrowserFile,
  attempt?: number,
) => {
  const row = self.files.find((f) => f.file === file);

  return self.uploaded || !row || !!row.cancel || row.attempt !== attempt;
};

export async function asyncUploadImpl(
  self: UploadDataStore,
  t: TTranslation,
  chunkData: TChunkData,
  resolve: TResolve,
  reject: (reason?: unknown) => void,
  createNewIfExist?: boolean,
) {
  const { operationId, file, attempt, indexOfFile, path, length } = chunkData;

  const isUploadStopped = () => isAttemptStopped(self, file, attempt);

  if (isUploadStopped()) {
    return resolve();
  }

  if (!self.asyncUploadObj[operationId]) {
    return reject();
  }
  const chunkObjIndex = self.asyncUploadObj[
    operationId
  ].chunksArray.findIndex((x) => !x.isActive && !x.isFinalize);

  if (chunkObjIndex !== -1) {
    self.asyncUploadObj[operationId].chunksArray[chunkObjIndex].isActive =
      true;

    try {
      const res =
        await self.asyncUploadObj[operationId].chunksArray[
          chunkObjIndex
        ].onUpload();

      if (self.asyncUploadObj[operationId]) {
        self.asyncUploadObj[operationId].chunksArray[
          chunkObjIndex
        ].isFinished = true;
      }

      if (isUploadStopped()) {
        return resolve();
      }

      self.asyncUpload(t, chunkData, resolve, reject, createNewIfExist);

      const activeLength = self.asyncUploadObj[operationId]
        ? self.asyncUploadObj[operationId].chunksArray.filter(
            (x) => x.isActive,
          ).length - 1
        : 0;

      self.checkChunkUpload({
        t,
        res: res as TChunkUploadResponse,
        index: activeLength,
        indexOfFile,
        path,
        chunksLength: length,
        resolve,
        createNewIfExist,
      });

      let finalizeChunk = -1;
      if (self.asyncUploadObj[operationId]) {
        finalizeChunk = self.asyncUploadObj[
          operationId
        ].chunksArray.findIndex((x) => !x.isFinished && !x.isFinalize);
      }

      if (finalizeChunk === -1) {
        const finalizeChunkIndex = self.asyncUploadObj[
          operationId
        ].chunksArray.findIndex((x) => x.isFinalize);

        if (finalizeChunkIndex > -1) {
          const finalizeIndex =
            self.asyncUploadObj[operationId].chunksArray.length - 1;

          const finalizeRes = (await self.asyncUploadObj[
            operationId
          ].chunksArray[finalizeChunkIndex].onUpload()) as TChunkUploadResponse;

          const rowIndex = findAnsweredRow(self, file, attempt, finalizeRes);
          if (rowIndex === -1) return resolve();

          self.checkChunkUpload({
            t,
            res: finalizeRes,
            index: finalizeIndex,
            indexOfFile: rowIndex,
            path,
            chunksLength: length,
            resolve,
            createNewIfExist,
          });
        }
      }
    } catch (error) {
      if (isUploadStopped()) {
        return resolve();
      }

      return reject(error);
    }
  }
}

function markPendingFinalize(
  self: UploadDataStore,
  file: TUploadBrowserFile,
  attempt: number | undefined,
  pendingFinalize: TPendingFinalize,
) {
  runInAction(() => {
    const row = self.files.find((f) => f.file === file);
    if (row && !row.cancel && row.attempt === attempt)
      row.pendingFinalize = pendingFinalize;
  });
}

const isChunkUploadResponse = (res: unknown): res is TChunkUploadResponse =>
  typeof res === "object" && res !== null && "uploaded" in res;

const isUploadSessionGone = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 404;

export async function retryFinalizeImpl(
  self: UploadDataStore,
  uniqueId: string,
  pendingFinalize: TPendingFinalize,
  t: TTranslation,
) {
  const findRowIndex = () =>
    self.files.findIndex((f) => f.uniqueId === uniqueId);

  const startedRow = self.files[findRowIndex()];
  if (!startedRow) return;
  const { attempt } = startedRow;

  runInAction(() => {
    startedRow.inAction = true;
    self.currentUploadNumber += 1;
  });

  try {
    const res = await finalizeUploadSession(
      startedRow.toFolderId!,
      pendingFinalize.sessionId,
    );
    if (!isChunkUploadResponse(res)) {
      throw new Error(t("Common:UnexpectedError"));
    }

    const indexOfFile = findRowIndex();
    const row = self.files[indexOfFile];
    if (!row) return;

    if (row.cancel) {
      if (res.uploaded) {
        restoreRowCancelledLate(self, uniqueId, {
          fileId: res.id,
          file: res.file,
        });
      }
      return;
    }

    if (row.action !== "upload") return;

    if (row.error) {
      if (res.uploaded) {
        restoreRowCancelledLate(self, uniqueId, {
          fileId: res.id,
          file: res.file,
        });
        self.primaryProgressDataStore.setPrimaryProgressBarData({
          operation: OPERATIONS_NAME.upload,
          ...getUploadAlert(self.uploadedFilesHistory),
          ...(self.uploaded && { completed: true }),
        });
        convertOrRefresh(self, row, pendingFinalize.path, t);
      }
      return;
    }

    if (row.pendingFinalize?.sessionId !== pendingFinalize.sessionId) return;

    runInAction(() => {
      row.pendingFinalize = null;
    });
    self.checkChunkUpload({
      t,
      res,
      index: 1,
      indexOfFile,
      path: pendingFinalize.path,
      chunksLength: 1,
      resolve: () => Promise.resolve(),
    });
  } catch (error) {
    const indexOfFile = findRowIndex();
    const row = self.files[indexOfFile];
    if (!row || row.cancel || row.attempt !== attempt) return;
    if (row.action !== "upload") return;

    if (isUploadSessionGone(error)) {
      runInAction(() => {
        row.pendingFinalize = null;
        row.inAction = false;
        self.currentUploadNumber -= 1;
      });
      self.parallelUploading([row], t);
      return;
    }

    failUploadSession(self, row.uniqueId, error, t, true);
  } finally {
    settleUploadQueue(self, t);
  }
}

export async function uploadFileChunksImpl(
  self: UploadDataStore,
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
) {
  const { uploadThreadCount } = self.filesSettingsStore;
  const length = requestsDataArray.length;
  const { attempt } = self.files[indexOfFile];

  const isThirdPartyFolder = typeof toFolderId === "string";
  if (!isThirdPartyFolder) {
    const { uniqueId } = self.files[indexOfFile];
    const controller = new AbortController();
    const stopWatchingCancel = when(
      () => isRowCancelled(self, uniqueId),
      () => controller.abort(),
    );

    const chunksArray: TUploadChunk[] = [];
    for (let index = 0; index < length; index++) {
      chunksArray.push({
        isActive: false,
        isFinished: false,
        isFinalize: false,
        onUpload: () =>
          uploadChunkParallel(
            folderId,
            sessionId,
            index + 1,
            requestsDataArray[index],
            controller.signal,
          ),
      });
    }
    chunksArray.push({
      isActive: false,
      isFinished: false,
      isFinalize: true,
      onUpload: () => finalizeUploadSession(folderId, sessionId),
    });

    if (!self.asyncUploadObj[operationId]) {
      self.asyncUploadObj[operationId] = { chunksArray: [] };
      self.asyncUploadObj[operationId].chunksArray = chunksArray;
    }

    const promise = new Promise<unknown>((resolve, reject) => {
      let i = length <= uploadThreadCount ? length : uploadThreadCount;
      while (i !== 0) {
        self.asyncUpload(
          t,
          { operationId, file, attempt, fileSize, indexOfFile, path, length },
          resolve,
          reject,
          createNewIfExist,
        );
        i--;
      }
    });

    try {
      await promise;
    } catch (error) {
      controller.abort();
      const sentChunks = self.asyncUploadObj[operationId]?.chunksArray;
      if (sentChunks?.every((x) => x.isFinalize || x.isFinished)) {
        markPendingFinalize(self, file, attempt, { sessionId, path });
      }
      throw error;
    } finally {
      stopWatchingCancel();
    }
  } else {
    for (let index = 0; index < length; index++) {
      if (isAttemptStopped(self, file, attempt)) return Promise.resolve();

      const res = (await uploadChunkSequential(
        folderId,
        sessionId,
        requestsDataArray[index],
      )) as TChunkUploadResponse;
      const rowIndex = findAnsweredRow(self, file, attempt, res);
      if (rowIndex === -1) return Promise.resolve();

      const resolve = (r?: unknown) => Promise.resolve(r);

      self.checkChunkUpload({
        t,
        res,
        index,
        indexOfFile: rowIndex,
        path,
        chunksLength: length,
        resolve,
        createNewIfExist,
      });
    }
  }
}

export async function startUploadFilesImpl(
  self: UploadDataStore,
  t: TTranslation,
  createNewIfExist = true,
) {
  self.finishUploadFilesCalled = false;
  self.quotaErrorRaised = false;

  const files = self.files;

  if (files.length === 0) {
    return self.finishUploadFiles(t);
  }

  const canProceed = await self.ensureEncryptionUnlockedForBatch();
  if (!canProceed) {
    self.cancelEncryptedBatchUpload();
  }

  const notUploadedFiles = self.files.filter(
    (f) => !f.inAction && !f.cancel && !f.error,
  );

  if (notUploadedFiles.length === 0) {
    runInAction(() => {
      self.uploaded = true;
      self.converted = true;
    });
    self.primaryProgressDataStore.setPrimaryProgressBarData({
      operation: OPERATIONS_NAME.upload,
      completed: true,
      withoutStatus: self.uploadedFilesHistory.length === 0,
      ...(self.uploadedFilesHistory.length === 0 && { showPanel: null }),
    });
    return;
  }

  const progressData = {
    completed: false,
    percent: self.percent,
    operation: OPERATIONS_NAME.upload,
    alert: false,
    canceled: false,
    showPanel: self.setUploadPanelVisible,
  };

  self.primaryProgressDataStore.setPrimaryProgressBarData(progressData);

  if (notUploadedFiles.some((f) => self.willEncryptItem(f))) {
    acquireUploadAutoLockSuspension();
  }

  self.parallelUploading(notUploadedFiles, t, createNewIfExist);
}

/** Fail a queued item before any byte was sent, free its slot, move the queue on. */
export function failUploadItem(
  self: UploadDataStore,
  uniqueId: string,
  errorMessage: string,
  t: TTranslation,
  createNewIfExist: boolean,
) {
  const indexOfFile = indexOfRow(self, uniqueId);
  if (isRowGoneOrCancelled(self, indexOfFile)) return;
  runInAction(() => {
    if (self.files[indexOfFile]) {
      self.files[indexOfFile].error = errorMessage;
      self.files[indexOfFile].percent = 0;
    }
    const historyIndex = self.uploadedFilesHistory.findIndex(
      (f) => f.uniqueId === self.files[indexOfFile]?.uniqueId,
    );
    if (historyIndex > -1) {
      self.uploadedFilesHistory[historyIndex].error = errorMessage;
      self.uploadedFilesHistory[historyIndex].percent = 0;
    }
  });
  const newPercent = self.getFilesPercent();
  self.percent = newPercent;
  self.primaryProgressDataStore.setPrimaryProgressBarData({
    operation: OPERATIONS_NAME.upload,
    percent: newPercent,
    alert: true,
    errorCount: countUploadErrors(self.uploadedFilesHistory),
  });
  self.currentUploadNumber -= 1;
  const nextFileIndex = findNextFileIndex(self);
  if (nextFileIndex !== -1) {
    self.startSessionFunc(nextFileIndex, t, createNewIfExist);
  } else {
    finishUploadIfSettled(self, t);
  }
}

/** Finish the upload once no file is left to send. */
export function finishUploadIfSettled(self: UploadDataStore, t: TTranslation) {
  const allFilesIsUploaded =
    self.files.findIndex(
      (f) =>
        f.action !== "uploaded" &&
        f.action !== "convert" &&
        f.action !== "converted" &&
        !f.error &&
        !f.cancel,
    ) === -1;
  if (allFilesIsUploaded && !self.finishUploadFilesCalled) {
    self.finishUploadFilesCalled = true;
    if (!self.filesToConversion.length) {
      self.finishUploadFiles(t, !!self.tempConversionFiles?.length);
    }
  }
}

export async function startSessionFuncImpl(
  self: UploadDataStore,
  indexOfFile: number,
  t: TTranslation,
  createNewIfExist = true,
) {
  if (!self.uploaded && self.files.length === 0) {
    self.uploaded = true;
    self.asyncUploadObj = {};
    return;
  }

  const item = self.files[indexOfFile];

  if (!item) {
    console.error("Empty files");
    return Promise.resolve();
  }

  if (item.inAction) return Promise.resolve();

  self.files[indexOfFile].inAction = true;

  if (
    item.action === "uploaded" ||
    item.action === "convert" ||
    item.action === "converted"
  ) {
    return Promise.resolve();
  }

  if (item.error) {
    return Promise.resolve();
  }

  const { chunkUploadSize } = self.filesSettingsStore;

  const { file, toFolderId } = item;
  const fileToUpload = file;
  const fileName = file.name;

  const readGate = () => {
    const { publicKey, userId } = self.getUserEncryptionKeys();
    return resolveUploadGate(
      {
        uploadContext: file.uploadContext,
        publicKey,
        userId,
      },
      item.target,
    );
  };

  let gate = readGate();
  let rowIndex = indexOfFile;

  // Spec: private-rooms/file-operations, "An unknown key list is read again before an action is refused"
  if (
    gate.action === "refuse" &&
    gate.reason === "no-key" &&
    self.userStore?.encryptionKeys === null
  ) {
    const unreadable = await self.isKeyListUnreadable();
    rowIndex = indexOfRow(self, item.uniqueId);
    if (rowIndex === -1) return;
    if (unreadable) {
      failUploadItem(
        self,
        item.uniqueId,
        i18n.t("Common:EncryptionKeysLoadFailed"),
        t,
        createNewIfExist,
      );
      return;
    }
    gate = readGate();
  }

  if (gate.action === "refuse") {
    // Spec: private-rooms/file-operations, "Uploads into a private room are encrypted on the client".
    if (gate.reason === "no-key") requestDeviceSetupHint();
    failUploadItem(
      self,
      item.uniqueId,
      gate.reason === "unsupported-room-type"
        ? i18n.t("Common:EncryptionPrepareFailed")
        : getEncryptedUploadRefusalMessage(i18n.t, gate.reason),
      t,
      createNewIfExist,
    );
    return;
  }

  if (gate.action === "encrypt") {
    return uploadEncryptedItem(self, rowIndex, t, createNewIfExist);
  }

  item.pendingFinalize = null;

  const { attempt } = item;
  const isRetriedAgain = () =>
    self.files[indexOfRow(self, item.uniqueId)]?.attempt !== attempt;

  const fileSize = fileToUpload.size;
  const chunks = fileSize === 0 ? 1 : Math.ceil(fileSize / chunkUploadSize);

  return startUploadSession(
    toFolderId!,
    fileName,
    fileSize,
    "",
    false,
    file.lastModifiedDate,
    createNewIfExist,
  )
    .then((res) => {
      const sessionId = res.id;
      const path = res.path;
      const operationId = res.id;
      const requestsDataArray = [];

      let chunk = 0;

      while (chunk < chunks) {
        const offset = chunk * chunkUploadSize;
        const formData = new FormData();
        formData.append(
          "file",
          fileToUpload.slice(offset, offset + chunkUploadSize),
        );
        requestsDataArray.push(formData);
        chunk++;
      }

      return {
        sessionId,
        folderId: toFolderId,
        requestsDataArray,
        path,
        operationId,
      };
    })
    .then(({ sessionId, folderId, requestsDataArray, path, operationId }) => {
      const currentIndex = indexOfRow(self, item.uniqueId);
      if (currentIndex === -1 || isRetriedAgain()) return;
      const fileIndex = self.uploadedFilesHistory.findIndex(
        (f) => f.uniqueId === item.uniqueId,
      );
      if (fileIndex > -1)
        self.uploadedFilesHistory[fileIndex].percent = chunks < 2 ? 50 : 0;

      return self.uploadFileChunks(
        sessionId,
        folderId!,
        requestsDataArray,
        fileSize,
        currentIndex,
        file,
        path,
        t,
        operationId,
        toFolderId,
        createNewIfExist,
      );
    })
    .catch((error: unknown) =>
      isRetriedAgain()
        ? undefined
        : failUploadSession(self, item.uniqueId, error, t, createNewIfExist),
    )
    .finally(() => settleUploadQueue(self, t));
}

const isOverFileSizeLimit = (self: UploadDataStore, size: number) => {
  const limit = self.currentQuotaStore.maxFileSizeByQuota;

  return !!limit && limit > 0 && size > limit;
};

/** Fails a file whose upload session or chunks were refused, quota included. */
function failUploadSession(
  self: UploadDataStore,
  uniqueId: string,
  error: unknown,
  t: TTranslation,
  createNewIfExist: boolean,
) {
  const indexOfFile = indexOfRow(self, uniqueId);
  if (isRowGoneOrCancelled(self, indexOfFile)) return Promise.resolve();
  let errorMessage = "";
  if (typeof error === "object") {
    const axiosErr = error as TAxiosLikeError;
    errorMessage =
      axiosErr?.response?.data?.error?.message ||
      axiosErr?.statusText ||
      axiosErr?.message ||
      "";
  } else {
    errorMessage = error as string;
  }

  const isRefusedByQuota = isQuotaError(error);
  const isTooLarge =
    isRefusedByQuota &&
    isOverFileSizeLimit(self, self.files[indexOfFile].file.size);
  const isQuota = isRefusedByQuota && !isTooLarge;

  runInAction(() => {
    self.files[indexOfFile].error = errorMessage;
    self.files[indexOfFile].isQuotaError = isQuota;
    self.files[indexOfFile].isTooLarge = isTooLarge;
    const fileIndex = self.uploadedFilesHistory.findIndex(
      (f) => f.uniqueId === self.files[indexOfFile].uniqueId,
    );
    if (fileIndex > -1) {
      self.uploadedFilesHistory[fileIndex].error = errorMessage;
      self.uploadedFilesHistory[fileIndex].isQuotaError = isQuota;
      self.uploadedFilesHistory[fileIndex].isTooLarge = isTooLarge;
    }

    if (isQuota && !self.quotaErrorRaised) {
      self.quotaErrorRaised = true;
      const currentUniqueId = self.files[indexOfFile].uniqueId;
      self.files.forEach((queued, idx) => {
        if (
          queued.uniqueId === currentUniqueId ||
          queued.inAction ||
          queued.error ||
          queued.cancel ||
          queued.action !== "upload"
        )
          return;

        const isQueuedTooLarge = isOverFileSizeLimit(self, queued.file.size);

        self.files[idx].error = errorMessage;
        self.files[idx].isQuotaError = !isQueuedTooLarge;
        self.files[idx].isTooLarge = isQueuedTooLarge;
        self.files[idx].inAction = true;
        const historyIndex = self.uploadedFilesHistory.findIndex(
          (h) => h.uniqueId === queued.uniqueId,
        );
        if (historyIndex > -1) {
          self.uploadedFilesHistory[historyIndex].error = errorMessage;
          self.uploadedFilesHistory[historyIndex].isQuotaError =
            !isQueuedTooLarge;
          self.uploadedFilesHistory[historyIndex].isTooLarge = isQueuedTooLarge;
        }
      });
    }
  });

  const newPercent = self.getFilesPercent();
  self.percent = newPercent;

  const allFilesIsUploaded =
    self.files.findIndex(
      (f) =>
        f.action !== "uploaded" &&
        f.action !== "convert" &&
        f.action !== "converted" &&
        !f.error &&
        !f.cancel,
    ) === -1;

  self.primaryProgressDataStore.setPrimaryProgressBarData({
    operation: OPERATIONS_NAME.upload,
    percent: newPercent,
    completed: allFilesIsUploaded,
    alert: true,
    errorCount: countUploadErrors(self.uploadedFilesHistory),
  });

  self.currentUploadNumber -= 1;

  if (!self.quotaErrorRaised) {
    const nextFileIndex = findNextFileIndex(self);

    if (nextFileIndex !== -1) {
      self.startSessionFunc(nextFileIndex, t, createNewIfExist);
    }
  }

  return Promise.resolve();
}

/** Finishes the upload once no file is left to send. */
function settleUploadQueue(self: UploadDataStore, t: TTranslation) {
  const allFilesIsUploaded =
    self.files.findIndex(
      (f) =>
        f.action !== "uploaded" &&
        f.action !== "convert" &&
        f.action !== "converted" &&
        !f.error &&
        !f.cancel,
    ) === -1;

  if (allFilesIsUploaded && !self.finishUploadFilesCalled) {
    self.finishUploadFilesCalled = true;

    if (!self.filesToConversion.length) {
      self.finishUploadFiles(t, !!self.tempConversionFiles.length);
    } else {
      runInAction(() => {
        self.uploaded = true;
        self.asyncUploadObj = {};
      });
    }
  }
}

/**
 * Sends an item the gate encrypts through the shared encrypted upload, under
 * the queue's own id, then hands the stored file to the queue as an upload.
 */
async function uploadEncryptedItem(
  self: UploadDataStore,
  indexOfFile: number,
  t: TTranslation,
  createNewIfExist: boolean,
) {
  const item = self.files[indexOfFile];
  const { uniqueId, file, toFolderId } = item;
  const { userId } = self.getUserEncryptionKeys();
  // After any await the row may be gone (a new drop after "cancel all"), or
  // stand at another index; the result goes to the row of this uniqueId only.
  const rowIndex = () => indexOfRow(self, uniqueId);
  const row = () => self.files[rowIndex()];

  const identity = await requireUnlock(String(userId));
  if (!identity) {
    // Spec: private-rooms/file-operations, "Re-import of a file downloaded without decryption".
    const isReimport = await sniffDse3Upload(file).then(
      (header) => !!header,
      () => true,
    );
    failUploadItem(
      self,
      uniqueId,
      isReimport
        ? i18n.t("Common:EncryptionReimportFailed")
        : getEncryptedUploadRefusalMessage(i18n.t, "locked"),
      t,
      createNewIfExist,
    );
    return;
  }
  if (rowIndex() === -1) return;
  runInAction(() => {
    row().encrypted = true;
  });
  // Spec: private-rooms/encryption-core, "The user's own entry is wrapped for the unlocked personal key"
  const { publicKey, publicKeyId } = self.getUserEncryptionKeys(identity.publicKey);

  const { chunkUploadSize, uploadThreadCount } = self.filesSettingsStore;
  const controller = new AbortController();
  // The batch cancel marks every running row, so the row's own mark is the
  // only signal; `uploaded` is also set by a later batch with nothing to start.
  const stopWatchingCancel = when(
    () => isRowCancelled(self, uniqueId),
    () => controller.abort(),
  );
  const setProgress = (percent: number, label?: string) => {
    runInAction(() => {
      const history = self.uploadedFilesHistory.find(
        (f) => f.uniqueId === uniqueId,
      );
      if (history && history.percent < percent) history.percent = percent;
      self.percent = self.getFilesPercent();
    });
    self.primaryProgressDataStore.setPrimaryProgressBarData({
      operation: OPERATIONS_NAME.upload,
      percent: self.percent,
      ...(label && { label }),
    });
  };

  try {
    const result = await uploadEncryptedFile(
      file,
      {
        folderId: toFolderId as number | string,
        roomId: item.encryptionRoomId as number | string,
        identity,
        userId: String(userId),
        publicKey: publicKey as string,
        publicKeyId: publicKeyId || "",
        chunkSize: chunkUploadSize,
        uploadThreads: typeof toFolderId === "string" ? 1 : uploadThreadCount,
        signal: controller.signal,
        memberKeyRefusals: self.memberKeyRefusals,
        serializeFanOut: self.queueMemberFanOut,
        name: item.keepBothName,
        uploadStore: {
          files: [],
          reportEncryptionProgress: (_uploadId, fraction) =>
            setProgress(Math.floor(fraction * 20), i18n.t("Files:Encrypting")),
          reportProgress: (_uploadId, percent) => setProgress(percent),
        },
      },
      uniqueId,
    );

    if (result.aborted) return;

    // Spec: file-operations, "Cancelling an encrypted upload"
    const storedAfterCancel =
      result.fileId !== undefined && isRowCancelled(self, uniqueId);
    if (storedAfterCancel) restoreRowCancelledLate(self, uniqueId, result);

    if (result.failedAt === "prepare") {
      runInAction(() => {
        const current = row();
        if (current) current.encrypted = false;
      });
    }

    const currentIndex = rowIndex();
    if (currentIndex === -1) return;

    if (result.fileId !== undefined && !storedAfterCancel) {
      self.checkChunkUpload({
        t,
        res: {
          uploaded: true,
          id: result.fileId,
          file: result.file,
        } as TChunkUploadResponse,
        index: 1,
        indexOfFile: currentIndex,
        path: (result.path ?? []) as number[],
        chunksLength: 1,
        resolve: () => Promise.resolve(),
        createNewIfExist,
      });
    }

    if (!result.ok) {
      const message = getEncryptedUploadErrorMessage(i18n.t, result.error);
      if (result.failedAt === "wrap" && result.fileId === undefined) {
        // Spec: file-operations, "A stored upload without the uploader's entry is not kept"
        failUploadItem(self, uniqueId, message, t, createNewIfExist);
      } else if (result.failedAt === "wrap") {
        markUploadedWithError(self, uniqueId, message);
        toastr.error(message);
      } else if (result.failedAt === "upload") {
        failUploadSession(self, uniqueId, result.error, t, createNewIfExist);
      } else {
        console.error("[ENCRYPTION] encrypted upload preparation failed", {
          uniqueId,
          message: (result.error as Error)?.message,
        });
        failUploadItem(self, uniqueId, message, t, createNewIfExist);
      }
      return;
    }

    if (result.skippedMembers?.length) {
      const skippedMembers = await self.reportSkippedMembers(
        result.skippedMembers,
      );
      runInAction(() => {
        const current = row();
        if (current) current.skippedMembers = skippedMembers;
        const history = self.uploadedFilesHistory.find(
          (f) => f.uniqueId === uniqueId,
        );
        if (history) history.skippedMembers = skippedMembers;
      });
    }

    // Spec: file-operations, "Uploads into a private room are encrypted on the client"
    if (result.shareFailed) {
      toastr.warning(
        i18n.t("Common:EncryptedUploadShareFailed", {
          names: result.originalName,
        }),
      );
    }
  } finally {
    stopWatchingCancel();
    settleUploadQueue(self, t);
  }
}

function indexOfRow(self: UploadDataStore, uniqueId: string) {
  return self.files.findIndex((f) => f.uniqueId === uniqueId);
}

/** The cancel already freed the slot of such a row and moved the queue on. */
function isRowGoneOrCancelled(self: UploadDataStore, indexOfFile: number) {
  return indexOfFile === -1 || !!self.files[indexOfFile].cancel;
}

function isRowCancelled(self: UploadDataStore, uniqueId: string) {
  return !!self.files.find((f) => f.uniqueId === uniqueId)?.cancel;
}

/**
 * A row cancelled after its file was stored: the cancel already freed the
 * row's slot and dropped it from the history, so it comes back as uploaded
 * without the queue bookkeeping of a finished upload.
 */
function restoreRowCancelledLate(
  self: UploadDataStore,
  uniqueId: string,
  result: { fileId?: number | string; file?: TFile },
) {
  runInAction(() => {
    const queued = self.files.find((f) => f.uniqueId === uniqueId);
    if (!queued) return;
    queued.cancel = false;
    queued.action = "uploaded";
    queued.error = null;
    queued.isQuotaError = false;
    queued.percent = 100;
    queued.fileId = result.fileId as number;
    queued.fileInfo = result.file ?? null;
    const history = self.uploadedFilesHistory.find(
      (f) => f.uniqueId === uniqueId,
    );
    if (history) {
      Object.assign(history, {
        cancel: false,
        action: "uploaded",
        error: null,
        isQuotaError: false,
        percent: 100,
        fileId: queued.fileId,
        fileInfo: queued.fileInfo,
      });
    } else {
      self.uploadedFilesHistory = [...self.uploadedFilesHistory, { ...queued }];
    }
  });
}

/** A stored file whose access list could not be written keeps the error. */
function markUploadedWithError(
  self: UploadDataStore,
  uniqueId: string,
  message: string,
) {
  runInAction(() => {
    const queued = self.files.find((f) => f.uniqueId === uniqueId);
    if (queued) queued.error = message;
    const history = self.uploadedFilesHistory.find(
      (f) => f.uniqueId === uniqueId,
    );
    if (history) history.error = message;
  });
}
