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
  FileEntryType,
  FilesApi,
  FilterType,
  FoldersApi,
  RoomsApi,
} from "@onlyoffice/docspace-api-sdk";

import { FolderType, RoomsType } from "../../enums";
import {
  checkFilterInstance,
  decodeDisplayName,
  getFolderClassNameByType,
  sortInDisplayOrder,
} from "../../utils/common";
import { request } from "../client";
import type { TNewFiles } from "../rooms/types";
import { call, createSdkApi, requireEnum, sdkOptions } from "../sdk";
import FilesFilter from "./filter";
import type {
  TDocumentBuilderTask,
  TFolder,
  TFolderLogReportDateRange,
  TGetFolder,
  TGetFolderPath,
  TIndexItems,
  TOperation,
} from "./types";

const filesApi = createSdkApi(FilesApi);
const foldersApi = createSdkApi(FoldersApi);
const roomsApi = createSdkApi(RoomsApi);

const getShareOptions = (share?: string) =>
  share ? { headers: { "Request-Token": share } } : {};

export function getFolderInfo(
  folderId: number | string,
  skipRedirect = false,
  share?: string,
  signal?: AbortSignal,
) {
  return call<TFolder>(
    foldersApi.getFolderInfo(
      { folderId },
      sdkOptions({ ...getShareOptions(share), skipRedirect, signal }),
    ),
  );
}

export function getFolderPath(folderId: number | string) {
  return call<TGetFolderPath>(foldersApi.getFolderPath({ folderId }));
}

export async function getFolder(
  folderIdParam: string | number,
  filter: FilesFilter,
  signal?: AbortSignal,
  share?: string,
) {
  const folderId =
    typeof folderIdParam === "string"
      ? folderIdParam.replace(/\\\\/g, "\\")
      : folderIdParam;

  if (filter) checkFilterInstance(filter, FilesFilter);

  const res = await call<TGetFolder>(
    foldersApi.getFolderByFolderId(
      { ...filter?.toApiParams(), folderId },
      sdkOptions({ ...getShareOptions(share), skipRedirect: true, signal }),
    ),
  );

  res.files = decodeDisplayName(res.files);
  res.folders = decodeDisplayName(res.folders);

  res.current.isArchive =
    !!res.current.roomType && res.current.rootFolderType === FolderType.Archive;

  return res;
}

export async function getFoldersTree() {
  const res = await call<TGetFolder[]>(
    foldersApi.getRootFolders({ filterType: FilterType.FoldersOnly, count: 1 }),
  );

  const folders = sortInDisplayOrder(res);

  return folders.map((data, index) => {
    const { new: newItems, pathParts, current } = data;

    const {
      parentId,
      title,
      id,
      rootFolderType,
      security,
      foldersCount,
      filesCount,
    } = current;

    const type = +rootFolderType;

    const name = getFolderClassNameByType(type);

    // Forms and Private are anchors with no children of their own: the
    // server writes their count to the root itself, the top-level one is 0.
    const newCount =
      type === FolderType.Forms || type === FolderType.PrivateRooms
        ? current.new
        : newItems;

    return {
      ...current,
      id,
      key: `0-${index}`,
      parentId,
      title,
      rootFolderType: type,
      folderClassName: name,
      folders: null,
      pathParts,
      foldersCount,
      filesCount,
      newItems: newCount,
      security,
      new: newCount,
      // The AI rooms section lists up to five AI projects the caller
      // created or was invited to, whatever `count` asks for: the pinned
      // ones first, then the others, each group newest first. A server
      // older than that listing answers the first room of the section
      // instead, of any type, so only the projects are kept.
      ...(type === FolderType.AiHub
        ? {
            aiHubRootProjects: (data.folders ?? []).filter(
              (room) => room.roomType === RoomsType.AiProjectRoom,
            ),
          }
        : {}),
    } as TFolder;
  });
}

export async function getPersonalFolderTree() {
  const res = await call<TGetFolder>(foldersApi.getMyFolder());

  return [
    {
      id: res.current.id,
      parentId: res.current.parentId,
      title: res.current.title,
      rootFolderType: +res.current.rootFolderType,
      rootFolderName: "@my",
      pathParts: res.pathParts,
      foldersCount: res.current.foldersCount,
      newItems: res.new,
      security: res.current.security,
    },
  ];
}

export async function getCommonFoldersTree() {
  const index = 1;
  const res = (await request({
    method: "get",
    url: "/files/@common",
  })) as TGetFolder;

  return [
    {
      id: res.current.id,
      key: `0-${index}`,
      parentId: res.current.parentId,
      title: res.current.title,
      rootFolderType: +res.current.rootFolderType,
      rootFolderName: "@common",
      pathParts: res.pathParts,
      foldersCount: res.current.foldersCount,
      newItems: res.new,
    },
  ];
}

export function getFavoritesFolderList() {
  return call<TGetFolder>(foldersApi.getFavoritesFolder());
}

export function getTrashFolderList() {
  return call<TGetFolder>(foldersApi.getTrashFolder());
}

export function createFolder(parentFolderId: number | string, title: string) {
  return call<TFolder>(
    foldersApi.createFolder({
      folderId: parentFolderId,
      createFolderRequest: { title },
    }),
  );
}

export function renameFolder(folderId: number | string, title: string) {
  return call<TFolder>(
    foldersApi.renameFolder({ folderId, createFolderRequest: { title } }),
  );
}

export function deleteFolder(
  folderId: number,
  deleteAfter: boolean,
  immediately: boolean,
) {
  return call<TOperation[]>(
    foldersApi.deleteFolder({
      folderId,
      deleteFolderRequest: { deleteAfter, immediately },
    }),
  );
}

export function getSubfolders(folderId: number | string) {
  return call<TFolder[]>(foldersApi.getFolders({ folderId }));
}

export function getNewFiles(folderId: number | string) {
  return call<TNewFiles[]>(foldersApi.getNewFolderItems({ folderId }));
}

export function getNewFolderFiles(folderId: number | string) {
  return call<TNewFiles[]>(roomsApi.getNewRoomItems({ id: folderId }));
}

export function startFolderLogReport(
  folderId: number | string,
  dateRange?: TFolderLogReportDateRange,
) {
  return call<TDocumentBuilderTask>(
    foldersApi.createReportFolderHistory({
      folderId: Number(folderId),
      ...dateRange,
    }),
  );
}

export function getFolderLogReportStatus(folderId: number | string) {
  return call<TDocumentBuilderTask | null>(
    foldersApi.getReportFolderHistory({ folderId: Number(folderId) }),
  );
}

export function changeIndex(items: TIndexItems[]) {
  return call(
    filesApi.setFilesOrder({
      ordersRequestDto: {
        items: items.map(({ order, entryType, entryId }) => ({
          order: Number(order),
          entryType: requireEnum(FileEntryType, entryType),
          entryId,
        })),
      },
    }),
  );
}

export function reorderIndex(id: number | string) {
  return call(roomsApi.reorderRoom({ id }));
}

export function checkIsFileExist(
  folderId: number | string,
  filesTitle: string[],
) {
  return call<string[]>(
    foldersApi.checkUpload(
      { folderId, checkUploadRequest: { filesTitle } },
      sdkOptions({ skipRedirect: true }),
    ),
  );
}
