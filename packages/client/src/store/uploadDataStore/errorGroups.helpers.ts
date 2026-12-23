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

import type { TUploadFile } from "./helpers";

export type TUploadErrorGroup = "password" | "storage" | "failed" | "size";

export type TUploadPanelView = "list" | "errors" | TUploadErrorGroup;

export type TUploadErrorGroupFiles = {
  group: TUploadErrorGroup;
  files: TUploadFile[];
};

export type TUploadHistorySplit = {
  groups: TUploadErrorGroupFiles[];
  listFiles: TUploadFile[];
  errorsCount: number;
  total: number;
  uploaded: number;
  converting: number;
  notUploaded: number;
};

export type TUploadSummary = {
  total: number;
  uploaded: number;
  inProgress: number;
  waiting: number;
  percent: number;
  notUploaded: number;
};

const GROUP_ORDER: TUploadErrorGroup[] = [
  "password",
  "storage",
  "failed",
  "size",
];

const isDone = (file: TUploadFile) =>
  file.action === "uploaded" || file.action === "converted";

export const getUploadErrorGroup = (
  file: TUploadFile,
): TUploadErrorGroup | null => {
  if (file.error) {
    if (file.needPassword) return "password";
    if (file.isTooLarge) return "size";

    return file.isQuotaError ? "storage" : "failed";
  }

  if (isDone(file)) return null;

  if (file.action === "convert" && file.needPassword) return "password";

  return file.retryGroup ?? null;
};

export const countUploadErrors = (history: TUploadFile[]) =>
  history.filter((file) => file.error).length;

export const getUploadAlert = (history: TUploadFile[]) => {
  const errorCount = countUploadErrors(history);

  return { alert: errorCount > 0, errorCount };
};

export const isPasswordError = (error?: string | null) =>
  !!error && error.indexOf("password") !== -1;

export const isConversionFailure = (file: TUploadFile) =>
  file.action === "convert" || file.action === "converted";

export const rememberFailure = (file: TUploadFile) => {
  if (!file.error) return;

  file.failure = {
    action: isConversionFailure(file) ? "convert" : "upload",
    error: file.error,
    isQuotaError: file.isQuotaError,
    errorShown: file.errorShown,
    percent: file.percent,
    inAction: file.inAction,
    passwordTried: file.passwordTried,
  };
};

export const restoreFailure = (file: TUploadFile): TUploadFile => {
  const { failure } = file;
  const isStoppedRetry =
    failure &&
    !file.error &&
    !file.inConversion &&
    file.action === failure.action;

  return isStoppedRetry ? { ...file, ...failure } : file;
};

export const splitUploadHistory = (
  history: TUploadFile[],
): TUploadHistorySplit => {
  const byGroup: Record<TUploadErrorGroup, TUploadFile[]> = {
    password: [],
    storage: [],
    failed: [],
    size: [],
  };
  const split = {
    listFiles: new Array<TUploadFile>(),
    errorsCount: 0,
    total: 0,
    uploaded: 0,
    converting: 0,
    notUploaded: 0,
  };

  history.forEach((file) => {
    const group = getUploadErrorGroup(file);

    if (group) {
      byGroup[group].push(file);
      split.errorsCount += 1;
    } else split.listFiles.push(file);

    if (file.error) {
      if (!file.fileId) split.notUploaded += 1;
      return;
    }

    if (group === "password") return;

    split.total += 1;
    if (isDone(file)) split.uploaded += 1;
    else if (file.action === "convert") split.converting += 1;
  });

  const groups = GROUP_ORDER.map((group) => ({
    group,
    files: byGroup[group],
  })).filter(({ files }) => files.length > 0);

  return { ...split, groups };
};

export const getUploadSummary = (
  { total, uploaded, converting, notUploaded }: TUploadHistorySplit,
  files: TUploadFile[],
): TUploadSummary => {
  const uploading = files.filter(
    (file) =>
      file.inAction && file.action === "upload" && !file.error && !file.cancel,
  ).length;
  const inProgress = uploading + converting;
  const percent =
    uploaded === total ? 100 : Math.min(99, Math.round((uploaded / total) * 100));

  return {
    total,
    uploaded,
    inProgress,
    waiting: Math.max(0, total - uploaded - inProgress),
    percent,
    notUploaded,
  };
};
