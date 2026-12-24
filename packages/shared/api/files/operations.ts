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

// @ts-nocheck

import type { AxiosRequestConfig } from "axios";
import type { TFile } from "@onlyoffice/apps-ui-kit/types";

import type { TFileConvertId } from "../../dialogs/download-dialog/DownloadDialog.types";
import { ConflictResolveType, FolderType } from "../../enums";
import { toUrlParams } from "../../utils/common";
import { request } from "../client";
import type { TFolder, TOperation } from "./types";

/**
 * Empty the trash. Each root section (Files/Rooms/Forms/AI Agents) shows the
 * same trash folder scoped by the `folderType` filter, so the same scope must
 * be sent here — otherwise the whole trash is cleared and the other sections
 * lose their items too. Without a scope the server keeps clearing everything.
 */
export async function emptyTrash(folderType?: FolderType[] | null) {
  const scope =
    folderType && folderType.length > 0
      ? `&${toUrlParams({ folderType }, true)}`
      : "";

  const res = (await request({
    method: "put",
    url: `/files/fileops/emptytrash?single=true${scope}`,
  })) as TOperation[];
  return res;
}

export async function terminateOperation(id: string) {
  await request({
    method: "put",
    url: `/files/fileops/terminate/${id}`,
  });
}

export async function removeFiles(
  folderIds: number[],
  fileIds: number[],
  deleteAfter: boolean,
  immediately: boolean,
  returnSingleOperation: boolean = true,
) {
  const data = {
    folderIds,
    fileIds,
    deleteAfter,
    immediately,
    returnSingleOperation,
  };
  const res = (await request({
    method: "put",
    url: "/files/fileops/delete",
    data,
  })) as TOperation[];

  return res;
}

export async function downloadFiles(
  fileIds: number[] | TFileConvertId[],
  folderIds: number[],
  shareKey: string,
  returnSingleOperation: boolean = true,
) {
  const data = { fileIds, folderIds, returnSingleOperation };
  const share = shareKey ? `?share=${shareKey}` : "";

  const res = (await request({
    method: "put",
    url: `/files/fileops/bulkdownload${share}`,
    data,
  })) as TOperation[];

  return res;
}

export async function getProgress(id?: string) {
  const params = id ? `?id=${id}` : "";

  const res = (await request({
    method: "get",
    url: `/files/fileops${params}`,
  })) as TOperation[];
  return res;
}

export async function checkFileConflicts(
  destFolderId: number | string,
  folderIds: number[],
  fileIds: number[],
) {
  let paramsString =
    folderIds.length > 0 ? `&folderIds=${folderIds.join("&folderIds=")}` : "";
  paramsString +=
    fileIds.length > 0 ? `&fileIds=${fileIds.join("&fileIds=")}` : "";

  const res = (await request({
    method: "get",
    url: `/files/fileops/move?destFolderId=${destFolderId}${paramsString}`,
  })) as (TFile | TFolder)[];

  return res;
}

export async function copyToFolder(
  destFolderId: number,
  folderIds: number[],
  fileIds: number[],
  conflictResolveType: ConflictResolveType,
  deleteAfter: boolean,
  content = false,
  toFillOut = false,
  returnSingleOperation: boolean = true,
) {
  const data = {
    destFolderId,
    folderIds,
    fileIds,
    conflictResolveType,
    deleteAfter,
    content,
    toFillOut,
    returnSingleOperation,
  };

  const res = (await request({
    method: "put",
    url: "/files/fileops/copy",
    data,
  })) as TOperation[];

  return res;
}

export async function duplicate(
  folderIds: number[],
  fileIds: number[],
  returnSingleOperation: boolean = true,
) {
  const data = {
    folderIds,
    fileIds,
    returnSingleOperation,
  };

  const res = (await request({
    method: "put",
    url: "/files/fileops/duplicate",
    data,
  })) as TOperation[];

  return res;
}

export async function moveToFolder(
  destFolderId: number,
  folderIds: number[],
  fileIds: number[],
  conflictResolveType: ConflictResolveType,
  deleteAfter: boolean,
  toFillOut = false,
  returnSingleOperation: boolean = true,
) {
  const data = {
    destFolderId,
    folderIds,
    fileIds,
    conflictResolveType,
    deleteAfter,
    toFillOut,
    returnSingleOperation,
  };
  const res = (await request({
    method: "put",
    url: "/files/fileops/move",
    data,
  })) as TOperation[];

  return res;
}

export async function markAsRead(
  folderIds: number[],
  fileIds: number[],
  returnSingleOperation: boolean = true,
) {
  const data = { folderIds, fileIds, returnSingleOperation };
  const res = (await request({
    method: "put",
    url: "/files/fileops/markasread",
    data,
  })) as TOperation[];

  return res;
}

export async function markAsFavorite(fileIds: number[], folderIds: number[]) {
  const data = { fileIds, folderIds };
  const options: AxiosRequestConfig = {
    method: "post",
    url: "/files/favorites",
    data,
  };
  const res = (await request(options)) as boolean;
  return res;
}

export async function removeFromFavorite(
  fileIds: number[],
  folderIds: number[],
) {
  const data = { fileIds, folderIds };
  const options: AxiosRequestConfig = {
    method: "delete",
    url: "/files/favorites",
    data,
  };
  const res = (await request(options)) as boolean;
  return res;
}

// TODO: update res type
export async function convertFile(
  fileId: string | number | null,
  outputType: string | null = null,
  password: string | null = null,
  sync = false,
) {
  const data = { password, sync, outputType };

  const res = (await request({
    method: "put",
    url: `/files/file/${fileId}/checkconversion`,
    data,
  })) as {
    result: { webUrl: string; title: string };
    /** Conversion progress percent (0-100). */
    progress?: number;
    /** Conversion error text; empty when the conversion succeeded. */
    error?: string;
  }[];

  return res;
}

// TODO: update res type
export function getFileConversationProgress(fileId: number) {
  return request({
    method: "get",
    url: `/files/file/${fileId}/checkconversion`,
  });
}
