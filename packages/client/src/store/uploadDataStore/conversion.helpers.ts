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
import { convertFile, getFolderInfo } from "@docspace/shared/api/files";
import { hasOwnProperty } from "@docspace/shared/utils/object";
import { OPERATIONS_NAME } from "@docspace/shared/constants";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { resolveDisplayTitle } from "@docspace/shared/services/encryption/filename-cache";

import type { TFile } from "@docspace/shared/api/files/types";
import type { TTranslation } from "@docspace/shared/types";

import { getConversationProgress, removeDuplicate } from "./helpers";
import type { TConversionProgress, TUploadFile } from "./helpers";
import { countUploadErrors, rememberFailure } from "./errorGroups.helpers";
import type {
  default as UploadDataStore,
  TConversionFile,
} from "../UploadDataStore";

const toastFileCreatedIn = (
  t: TTranslation,
  folderId: number | string,
  fileTitle: string,
) =>
  getFolderInfo(folderId).then((folderInfo) =>
    toastr.success(
      t("ConvertDialog:InfoCreateFileIn", {
        fileTitle,
        folderTitle: folderInfo.title,
      }),
    ),
  );

export function convertFileFromFilesImpl(
  self: UploadDataStore,
  file: TConversionFile,
  t: TTranslation,
  isOpen?: boolean,
) {
  self.dialogsStore.setConvertItem(null);
  const fileIndex =
    file.index ??
    self.displayedConversionFiles.findIndex((el) => el.fileId === file.fileId);

  if (fileIndex > -1 && self.displayedConversionFiles[fileIndex].inConversion)
    return;

  const secondConvertingWithPassword =
    hasOwnProperty(file, "password") || fileIndex > -1;
  const conversionPositionIndex =
    hasOwnProperty(file, "index") || fileIndex > -1;

  self.primaryProgressDataStore.setPrimaryProgressBarData({
    operation: OPERATIONS_NAME.convert,
    alert: false,
    completed: (!self.activeConversionQueue.length as unknown) === 0,
    showPanel: self.setConversionPanelVisible,
    withoutProgress: true,
  });

  const isFirstConversion = !self.activeConversionQueue.length;
  self.activeConversionQueue.push(file);

  const shouldUpdateExistingFile =
    secondConvertingWithPassword && conversionPositionIndex;

  if (shouldUpdateExistingFile) {
    const updatedFile = self.displayedConversionFiles[fileIndex];

    updatedFile.fileInfo!.fileExst = file.fileInfo!.fileExst;

    self.displayedConversionFiles[fileIndex].action = "convert";
    self.displayedConversionFiles[fileIndex].error = null;
    self.displayedConversionFiles[fileIndex].errorShown = false;
  } else {
    self.displayedConversionFiles.push(file);
  }

  if (isFirstConversion) {
    self.startConversionFromFiles(t, isOpen);
  }
}

export function setConversionPercentImpl(
  self: UploadDataStore,
  percent: number,
  alert?: boolean,
) {
  const data = {
    operation: OPERATIONS_NAME.upload,
    percent,
    completed: false,
  };

  if (self.uploaded) {
    self.primaryProgressDataStore.setPrimaryProgressBarData(
      alert
        ? {
            ...data,
            alert,
            errorCount: countUploadErrors(self.uploadedFilesHistory),
          }
        : data,
    );
  }
}

export async function startConversionFromFilesImpl(
  self: UploadDataStore,
  t: TTranslation,
  isOpen = false,
) {
  const operationName = OPERATIONS_NAME.convert;

  runInAction(() => (self.convertedFromFiles = false));

  let index = 0;
  self.activeConversionQueue = removeDuplicate(self.activeConversionQueue);
  const filesToConversion = self.activeConversionQueue;

  while (index < filesToConversion.length) {
    const conversionItem = filesToConversion[index];
    const { fileId, password, format } = conversionItem;
    const itemPassword = password || null;

    const historyFile = self.displayedConversionFiles.find(
      (f) => f.fileId === fileId,
    );
    const fileIndex = self.displayedConversionFiles.findIndex(
      (f) => f.fileId === fileId,
    );

    if (fileIndex === -1) break;

    runInAction(() => (historyFile!.inConversion = true));

    const res = convertFile(fileId, format, itemPassword).catch(() => {
      const error = t("Common:FailedToConvert");

      runInAction(() => {
        historyFile!.error = error;
      });

      if (self.convertedFromFiles) {
        self.primaryProgressDataStore.setPrimaryProgressBarData({
          operation: operationName,
          alert: true,
        });
      }

      return null;
    });

    const data = await res;
    if (!data || !data[0]) {
      index++;
      break;
    }

    let progress: number | undefined = data[0].progress;
    let fileInfo: TFile | "password" | null | undefined = null;
    let error: string | null | undefined = null;

    while ((progress ?? 100) < 100) {
      const response = await getConversationProgress(fileId);
      progress = response?.[0]?.progress;
      fileInfo = response?.[0]?.result;

      historyFile!.convertProgress = progress;

      error = response && response[0] && response[0].error;

      if (error?.length) {
        self.primaryProgressDataStore.setPrimaryProgressBarData({
          operation: operationName,
          alert: true,
        });

        runInAction(() => {
          historyFile!.error = error;
          historyFile!.inConversion = false;
          historyFile!.needPassword = fileInfo === "password";
        });

        break;
      }
    }

    if (progress === 100) {
      if (!error) error = data[0].error;

      if (!error && isOpen && data && data[0]) {
        self.filesStore.openDocEditor((fileInfo as TFile).id);
      }

      runInAction(() => {
        historyFile!.error = error;
        historyFile!.convertProgress = progress;
        historyFile!.inConversion = false;

        if (error!.indexOf("password") !== -1) {
          historyFile!.needPassword = true;
        } else historyFile!.action = "converted";

        if (fileInfo && fileInfo !== "password") {
          historyFile!.fileInfo = fileInfo;
        }
      });

      if (!historyFile?.error && (historyFile?.fileInfo?.version ?? 0) > 2) {
        self.filesStore.setHighlightFile({
          highlightFileId: historyFile!.fileInfo!.id,
          isFileHasExst: !historyFile!.fileInfo!.fileExst,
        });
      }

      const converted = historyFile?.fileInfo;
      if (
        !historyFile?.error &&
        fileInfo &&
        fileInfo !== "password" &&
        converted?.folderId &&
        String(converted.folderId) !== String(self.selectedFolderStore.id)
      ) {
        const fileTitle = resolveDisplayTitle({
          id: converted.id,
          title: converted.title,
          encrypted: converted.encrypted,
        });

        toastFileCreatedIn(t, converted.folderId, fileTitle).catch(() => {});
      }
    }

    index++;
  }

  self.primaryProgressDataStore.setPrimaryProgressBarData({
    operation: operationName,
    completed: true,
  });

  runInAction(() => {
    self.convertedFromFiles = true;

    if (self.convertedFromFiles) {
      self.activeConversionQueue = [];
    }
  });
}

export function retryConvertFilesImpl(
  self: UploadDataStore,
  t: TTranslation,
  fileId: number,
) {
  const fileIndex = self.files.findIndex((f) => f.fileId === fileId);
  const fileConversionInxex = self.displayedConversionFiles.findIndex(
    (f) => f.fileId === fileId,
  );

  if (fileIndex > -1) {
    const retryFile = self.files[fileIndex];
    retryFile.inConversion = false;
  }

  if (fileConversionInxex === -1) return;

  const retryFileConversion =
    self.displayedConversionFiles[fileConversionInxex];

  retryFileConversion.inConversion = false;

  self.convertFileFromFiles(retryFileConversion, t);
}

export function cancelConversionImpl(self: UploadDataStore) {
  const newFiles = [];

  for (let i = 0; i < self.files.length; i++) {
    const file = self.files[i];
    if (file.action === "converted" || file.error || file.inConversion) {
      newFiles.push(self.files[i]);
    }
  }

  const newUploadData = {
    files: newFiles,
    filesToConversion: [],
    filesSize: self.filesSize,
    uploadedFiles: self.uploadedFiles,
    percent: 100,
    uploaded: true,
    converted: true,
  };

  if (newUploadData.files.length === 0) self.setUploadPanelVisible(false);
  self.setUploadData(newUploadData);
}

export function cancelCurrentFileConversionImpl(
  self: UploadDataStore,
  fileId: string,
) {
  const { convertItem, setConvertItem } = self.dialogsStore;
  convertItem && setConvertItem(null);

  const files = self.files.filter((el) => `${el.fileId}` !== fileId);
  const filesToConversion = self.filesToConversion.filter(
    (el) => `${el.fileId}` !== fileId,
  );

  const newUploadData = {
    files,
    filesToConversion,
    filesSize: self.filesSize,
    uploadedFiles: self.uploadedFiles,
    percent: self.percent,
  };

  self.setUploadData(newUploadData);
}

export function convertFileImpl(
  self: UploadDataStore,
  file: TUploadFile,
  t: TTranslation,
  isOpen?: boolean,
) {
  self.dialogsStore.setConvertItem(null);

  const fileHistoryIndex = self.uploadedFilesHistory.findIndex(
    (el) => el.fileId === file.fileId,
  );
  const secondConverting = fileHistoryIndex > -1;

  if (
    secondConverting &&
    self.uploadedFilesHistory[fileHistoryIndex].inConversion
  )
    return;

  if (self.converted) {
    self.filesToConversion = [];
    self.convertFilesSize = 0;
  }

  const operationName = OPERATIONS_NAME.upload;
  self.primaryProgressDataStore.setPrimaryProgressBarData({
    operation: operationName,
    alert: false,
  });

  rememberFailure(self.uploadedFilesHistory[fileHistoryIndex]);
  self.uploadedFilesHistory[fileHistoryIndex].action = "convert";
  self.uploadedFilesHistory[fileHistoryIndex].error = null;
  self.uploadedFilesHistory[fileHistoryIndex].errorShown = false;

  if (!self.filesToConversion.length) {
    self.filesToConversion.push(file);

    self.startConversion(t, isOpen);
  } else {
    self.filesToConversion.push(file);
  }
}

export function submitUploadPasswordImpl(
  self: UploadDataStore,
  t: TTranslation,
  uniqueId: string,
  password: string,
) {
  const index = self.uploadedFilesHistory.findIndex(
    (f) => f.uniqueId === uniqueId,
  );
  if (index === -1) return;

  const file = self.uploadedFilesHistory[index];

  self.convertFile({ ...file, action: "convert", password, index }, t);
  file.passwordTried = true;
}

export async function startConversionImpl(
  self: UploadDataStore,
  t: TTranslation,
  isOpen = false,
) {
  const { isRecentFolder, isFavoritesFolder, isSharedWithMeFolder } =
    self.treeFoldersStore;

  if (!self.converted) return;

  const { storeOriginalFiles } = self.filesSettingsStore;

  const isSortedFolder =
    isRecentFolder || isFavoritesFolder || isSharedWithMeFolder;
  const needToRefreshFilesList = !isSortedFolder || !storeOriginalFiles;

  runInAction(() => (self.converted = false));

  self.setConversionPercent(0, false);

  let index = 0;
  let len = self.filesToConversion.length;
  self.filesToConversion = removeDuplicate(self.filesToConversion);
  let filesToConversion = self.filesToConversion;

  while (index < len) {
    const conversionItem = filesToConversion[index];
    const { fileId, password, format } = conversionItem;
    const itemPassword = password || null;
    const file = self.files.find((f) => f.fileId === fileId);
    if (file) runInAction(() => (file.inConversion = true));

    const historyFile = self.uploadedFilesHistory.find(
      (f) => f.fileId === fileId,
    );
    if (historyFile) runInAction(() => (historyFile.inConversion = true));

    const numberFiles = self.files.filter((f) => f.needConvert).length;
    const isCleared = () =>
      ![...self.files, ...self.uploadedFilesHistory].some(
        (f) => f.fileId === fileId,
      );

    const res = convertFile(fileId, format, itemPassword).catch(() => {
      if (isCleared()) return null;

      const error = t("Common:FailedToConvert");

      runInAction(() => {
        if (file) {
          file.error = error;
          file.inConversion = false;
        }
        if (historyFile) {
          historyFile.error = error;
          historyFile.inConversion = false;
        }
      });

      if (self.uploaded) {
        const primaryProgressData = {
          operation: OPERATIONS_NAME.upload,
          alert: true,
          errorCount: countUploadErrors(self.uploadedFilesHistory),
        };

        self.primaryProgressDataStore.setPrimaryProgressBarData(
          numberFiles === 1
            ? { ...primaryProgressData, ...{ percent: 100, completed: true } }
            : primaryProgressData,
        );
      }

      return null;
    });

    const data = await res;

    if (isCleared()) return;

    if (data && data[0]) {
      let progress: number | undefined = data[0].progress;
      let fileInfo: TFile | "password" | null | undefined = null;
      let error: string | null | undefined = null;

      while ((progress ?? 100) < 100) {
        let response: TConversionProgress[] | null = null;
        try {
          response = await getConversationProgress(fileId);
          progress = response?.[0]?.progress;
          fileInfo = response?.[0]?.result;
        } catch (err) {
          const conversionError =
            (err as Error).message || t("Common:FailedToConvert");

          runInAction(() => {
            if (file) {
              file.error = conversionError;
              file.inConversion = false;
            }
            if (historyFile) {
              historyFile.error = conversionError;
              historyFile.inConversion = false;
            }
          });

          break;
        }

        if (isCleared()) return;

        runInAction(() => {
          const currentFile = self.files.find((f) => f.fileId === fileId);
          if (currentFile) currentFile.convertProgress = progress;

          const hFile = self.uploadedFilesHistory.find(
            (f) => f.fileId === fileId,
          );
          if (hFile) hFile.convertProgress = progress;
        });

        error = response && response[0] && response[0].error;

        if (error?.length) {
          runInAction(() => {
            const newFile = self.files.find((f) => f.fileId === fileId);
            if (newFile) {
              newFile.error = error;
              newFile.inConversion = false;
              if (fileInfo === "password") {
                newFile.needPassword = true;
              }
            }

            const hFile = self.uploadedFilesHistory.find(
              (f) => f.fileId === fileId,
            );
            const fileIndex = self.uploadedFilesHistory.findIndex(
              (f) => f.fileId === fileId,
            );

            if (hFile) {
              hFile.error = error;
              hFile.inConversion = false;
              if (fileInfo === "password") hFile.needPassword = true;

              const operationObject = self.uploadedFilesHistory[fileIndex];
              Object.assign(operationObject, hFile);
            }
          });

          self.setConversionPercent(
            self.getConversationPercent(index + 1),
            true,
          );

          if (fileInfo === "password") {
            self.primaryProgressDataStore.setPrimaryProgressBarData({
              operation: OPERATIONS_NAME.upload,
              alert: true,
              errorCount: countUploadErrors(self.uploadedFilesHistory),
            });
          }

          break;
        }

        const percent = self.getConversationPercent(index + 1);

        self.setConversionPercent(percent, false);
      }

      if (isCleared()) return;

      if (progress === 100) {
        if (!error) error = data[0].error;

        if (!error && isOpen && data && data[0]) {
          self.filesStore.openDocEditor((fileInfo as TFile).id);
        }

        runInAction(() => {
          const currentFile = self.files.find((f) => f.fileId === fileId);

          if (currentFile) {
            currentFile.error = error;
            currentFile.convertProgress = progress;
            currentFile.inConversion = false;
            if (fileInfo) currentFile.fileInfo = fileInfo as TFile;

            if (error!.indexOf("password") !== -1) {
              currentFile.needPassword = true;
            } else currentFile.action = "converted";
          }

          const hFile = self.uploadedFilesHistory.find(
            (f) => f.fileId === fileId,
          );

          if (hFile) {
            hFile.error = error;
            hFile.convertProgress = progress;
            hFile.inConversion = false;

            if (error!.indexOf("password") !== -1) {
              hFile.needPassword = true;

              self.primaryProgressDataStore.setPrimaryProgressBarData({
                operation: OPERATIONS_NAME.upload,
                alert: true,
                errorCount: countUploadErrors(self.uploadedFilesHistory),
              });
            } else hFile.action = "converted";
          }
        });

        storeOriginalFiles &&
          fileInfo &&
          fileInfo !== "password" &&
          self.refreshFiles(file);

        if (file && fileInfo && fileInfo !== "password") {
          file.fileInfo = fileInfo;
          if (historyFile) historyFile.fileInfo = fileInfo;
          needToRefreshFilesList && self.refreshFiles(file);
        }

        if (file && isSortedFolder) {
          const folderId = file.fileInfo?.folderId;
          const fileTitle = resolveDisplayTitle({
            id: file.fileInfo?.id,
            title: file.fileInfo?.title,
            encrypted: file.encrypted ?? file.fileInfo?.encrypted,
          });

          folderId &&
            toastFileCreatedIn(t, folderId, fileTitle).catch((err) =>
              toastr.error(err as string),
            );
        }
        const percent = self.getConversationPercent(index + 1);
        self.setConversionPercent(percent, !!error);

        if (!file?.error && (file?.fileInfo?.version ?? 0) > 2) {
          self.filesStore.setHighlightFile({
            highlightFileId: file!.fileInfo!.id,
            isFileHasExst: !file!.fileInfo!.fileExst,
          });
        }
      }
    }

    index++;
    filesToConversion = self.filesToConversion;
    len = filesToConversion.length;
  }

  const allFilesIsUploaded =
    self.files.findIndex(
      (f) =>
        f.action !== "uploaded" &&
        f.action !== "convert" &&
        f.action !== "converted" &&
        !f.error,
    ) === -1;

  if (self.uploaded || allFilesIsUploaded) {
    self.setConversionPercent(100, false);
    self.finishUploadFiles(t, false);
  } else {
    runInAction(() => {
      self.converted = true;
      self.filesToConversion = [];
      self.conversionPercent = 0;
    });
  }
}

export function convertUploadedFilesImpl(
  self: UploadDataStore,
  t: TTranslation,
  createNewIfExist = true,
) {
  self.files = [...self.files, ...self.tempConversionFiles];

  if (!self.uploaded) {
    const notUploadedFiles = self.tempConversionFiles.filter(
      (f) => !f.inAction,
    );
    self.parallelUploading(notUploadedFiles, t);
  }

  self.tempConversionFiles = [];

  if (self.uploaded) {
    const newUploadData = {
      filesSize: self.convertFilesSize,
      uploadedFiles: self.uploadedFiles,
      percent: self.percent,
      uploaded: false,
    };

    self.setUploadData(newUploadData);
    self.startUploadFiles(t, createNewIfExist);
  }
}
