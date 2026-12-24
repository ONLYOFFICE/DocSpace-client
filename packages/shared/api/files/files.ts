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

import { EditorType, FilesApi } from "@onlyoffice/docspace-api-sdk";
import type { TFile } from "@onlyoffice/apps-ui-kit/types";

import { call, createSdkApi, requireEnum, sdkOptions } from "../sdk";
import type {
  TGetReferenceData,
  TGetReferenceDataRequest,
  TOpenEditRequest,
  TOperation,
  TPresignedUri,
} from "./types";

const filesApi = createSdkApi(FilesApi);

export async function openEdit(
  fileId: number | string,
  version?: string | number,
  _doc?: string,
  headers?: Record<string, string>,
  shareKey?: string,
  editorType?: string | number,
  action?: string,
) {
  const res = await call<TOpenEditRequest>(
    filesApi.openEditFile(
      {
        fileId,
        version: version ? Number(version) : undefined,
        editorType: editorType
          ? requireEnum(EditorType, editorType)
          : undefined,
        view: action === "view" || undefined,
        edit: action === "edit" || undefined,
        fill: action === "fill" || undefined,
      },
      sdkOptions({ headers, params: { share: shareKey || undefined } }),
    ),
  );

  if (action === "view") {
    res.editorConfig.mode = "view";
  }

  return res;
}

export function getReferenceData({
  fileKey,
  instanceId,
  sourceFileId,
  path,
  link,
}: TGetReferenceData) {
  return call<TGetReferenceDataRequest>(
    filesApi.getReferenceData({
      getReferenceDataDto: {
        fileKey: String(fileKey),
        instanceId,
        sourceFileId,
        path,
        link,
      },
    }),
  );
}

export function createFile(
  folderId: number | string,
  title: string,
  templateId?: number | string,
  formUrl?: string,
  formId?: number,
) {
  const formSource: object = { formUrl };

  return call<TFile>(
    filesApi.createFile({
      folderId,
      createFileRequest: { title, templateId, formId, ...formSource },
    }),
  );
}

// The API client settles some calls with no answer: `undefined` for a 401 on
// its way to the login page, `null` for an empty body. Only `true` and `false`
// are answers of the server.
export function getTemplateGalleryAvailable() {
  return call<boolean | null | undefined>(
    filesApi.getTemplateGalleryAvailable(),
  );
}

export function getFileInfo(
  fileId: number | string,
  share?: string,
  skipRedirect = false,
) {
  return call<TFile>(
    filesApi.getFileInfo(
      { fileId },
      sdkOptions({
        skipRedirect,
        headers: share ? { "Request-Token": share } : undefined,
      }),
    ),
  );
}

export function updateFile(
  fileId: string | number,
  title: string,
  lastVersion?: number,
) {
  return call<TFile>(
    filesApi.updateFile({ fileId, updateFileRequest: { title, lastVersion } }),
  );
}

export async function addFileToRecentlyViewed(fileId: number | string) {
  await call(filesApi.addFileToRecent({ fileId }));
}

export function deleteFilesFromRecent(fileIds: (number | string)[]) {
  return call(filesApi.deleteRecent({ baseBatchRequestDto: { fileIds } }));
}

export function deleteFile(
  fileId: number | string,
  deleteAfter: boolean,
  immediately: boolean,
) {
  return call<TOperation[]>(
    filesApi.deleteFile({
      fileId,
      deleteFileRequest: { deleteAfter, immediately },
    }),
  );
}

export function enableCustomFilter(fileId: number | string, enabled: boolean) {
  return call<TFile>(
    filesApi.setCustomFilterTag({ fileId, customFilterRequest: { enabled } }),
  );
}

export function lockFile(fileId: number | string, lock: boolean) {
  return call<TFile>(
    filesApi.lockFile(
      { fileId, lockFileRequest: { lockFile: lock } },
      sdkOptions({ skipRedirect: true }),
    ),
  );
}

export function createThumbnails(fileIds: (number | string)[]) {
  return call<number[]>(
    filesApi.createThumbnails({ baseBatchRequestDto: { fileIds } }),
  );
}

export function getPresignedUri(fileId: number | string) {
  return call<TPresignedUri>(filesApi.getPresignedFileUri({ fileId }));
}

export function fileCopyAs(
  fileId: number | string,
  destTitle: string,
  destFolderId: number | string,
  enableExternalExt?: boolean,
  password?: string,
) {
  return call<TFile>(
    filesApi.copyFileAs({
      fileId,
      copyAsRequest: { destTitle, destFolderId, enableExternalExt, password },
    }),
  );
}
