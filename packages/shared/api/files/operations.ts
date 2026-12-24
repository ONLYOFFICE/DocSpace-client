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
  EmptyTrashFolderTypeEnum,
  OperationsApi,
} from "@onlyoffice/docspace-api-sdk";
import type { TFile } from "@onlyoffice/apps-ui-kit/types";

import type { TFileConvertId } from "../../dialogs/download-dialog/DownloadDialog.types";
import type { ConflictResolveType, FolderType } from "../../enums";
import { call, createSdkApi, requireEnum, sdkOptions } from "../sdk";
import type { TFolder, TOperation } from "./types";

type TItemId = number | string;

const operationsApi = createSdkApi(OperationsApi);

/**
 * Empty the trash. Each root section (Files/Rooms/Forms/AI Agents) shows the
 * same trash folder scoped by the `folderType` filter, so the same scope must
 * be sent here — otherwise the whole trash is cleared and the other sections
 * lose their items too. Without a scope the server keeps clearing everything.
 */
export async function emptyTrash(folderType?: FolderType[] | null) {
  return call<TOperation[]>(
    operationsApi.emptyTrash({
      single: true,
      folderType: folderType?.map((type) =>
        requireEnum(EmptyTrashFolderTypeEnum, type),
      ),
    }),
  );
}

export async function terminateOperation(id: string) {
  await call(operationsApi.terminateTasks({ id }));
}

export function removeFiles(
  folderIds: TItemId[],
  fileIds: TItemId[],
  deleteAfter: boolean,
  immediately: boolean,
  returnSingleOperation: boolean = true,
) {
  return call<TOperation[]>(
    operationsApi.deleteBatchItems({
      deleteBatchRequestDto: {
        folderIds,
        fileIds,
        deleteAfter,
        immediately,
        returnSingleOperation,
      },
    }),
  );
}

export function downloadFiles(
  fileIds: TItemId[] | TFileConvertId[],
  folderIds: TItemId[],
  shareKey?: string | null,
  returnSingleOperation: boolean = true,
) {
  return call<TOperation[]>(
    operationsApi.bulkDownload(
      { downloadRequestDto: { fileIds, folderIds, returnSingleOperation } },
      sdkOptions({ params: { share: shareKey || undefined } }),
    ),
  );
}

export function getProgress(id?: string) {
  return call<TOperation[]>(
    operationsApi.getOperationStatuses({ id: id || undefined }),
  );
}

export function checkFileConflicts(
  destFolderId: TItemId,
  folderIds: TItemId[],
  fileIds: TItemId[],
) {
  return call<(TFile | TFolder)[]>(
    operationsApi.checkMoveOrCopyBatchItems({
      destFolderId: String(destFolderId),
      folderIds: folderIds.map(String),
      fileIds: fileIds.map(String),
    }),
  );
}

export function copyToFolder(
  destFolderId: TItemId,
  folderIds: TItemId[],
  fileIds: TItemId[],
  conflictResolveType: ConflictResolveType,
  deleteAfter: boolean,
  content = false,
  toFillOut = false,
  returnSingleOperation: boolean = true,
) {
  const conflictSet: object = { conflictResolveType };

  return call<TOperation[]>(
    operationsApi.copyBatchItems({
      batchRequestDto: {
        destFolderId,
        folderIds,
        fileIds,
        deleteAfter,
        content,
        toFillOut,
        returnSingleOperation,
        ...conflictSet,
      },
    }),
  );
}

export function duplicate(
  folderIds: TItemId[],
  fileIds: TItemId[],
  returnSingleOperation: boolean = true,
) {
  return call<TOperation[]>(
    operationsApi.duplicateBatchItems({
      duplicateRequestDto: { folderIds, fileIds, returnSingleOperation },
    }),
  );
}

export function moveToFolder(
  destFolderId: TItemId,
  folderIds: TItemId[],
  fileIds: TItemId[],
  conflictResolveType: ConflictResolveType,
  deleteAfter: boolean,
  toFillOut = false,
  returnSingleOperation: boolean = true,
) {
  const conflictSet: object = { conflictResolveType };

  return call<TOperation[]>(
    operationsApi.moveBatchItems({
      batchRequestDto: {
        destFolderId,
        folderIds,
        fileIds,
        deleteAfter,
        toFillOut,
        returnSingleOperation,
        ...conflictSet,
      },
    }),
  );
}

export function markAsRead(
  folderIds: TItemId[],
  fileIds: TItemId[],
  returnSingleOperation: boolean = true,
) {
  return call<TOperation[]>(
    operationsApi.markAsRead({
      baseBatchRequestDto: { folderIds, fileIds, returnSingleOperation },
    }),
  );
}

export function markAsFavorite(fileIds: TItemId[], folderIds: TItemId[]) {
  return call<boolean>(
    operationsApi.addFavorites({ baseBatchRequestDto: { fileIds, folderIds } }),
  );
}

export function removeFromFavorite(fileIds: TItemId[], folderIds: TItemId[]) {
  return call<boolean>(
    operationsApi.deleteFavoritesFromBody({
      baseBatchRequestDto: { fileIds, folderIds },
    }),
  );
}

// TODO: update res type
export function convertFile(
  fileId: TItemId | null,
  outputType: string | null = null,
  password: string | null = null,
  sync = false,
) {
  return call<
    {
      result: { webUrl: string; title: string };
      /** Conversion progress percent (0-100). */
      progress?: number;
      /** Conversion error text; empty when the conversion succeeded. */
      error?: string;
    }[]
  >(
    operationsApi.startFileConversion({
      fileId: String(fileId),
      checkConversionRequestDto: { password, sync, outputType },
    }),
  );
}

// TODO: update res type
export function getFileConversationProgress(fileId: TItemId) {
  return call(operationsApi.checkConversionStatus({ fileId: String(fileId) }));
}
