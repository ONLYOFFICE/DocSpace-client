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
  FilesApi,
  FilesSettingsApi,
  FoldersApi,
  QuotaApi,
  RoomsApi,
} from "@onlyoffice/docspace-api-sdk";

import { FolderType } from "../../enums";
import type { Nullable } from "../../types";
import { checkFilterInstance, decodeDisplayName } from "../../utils/common";
import { call, createSdkApi, sdkOptions } from "../sdk";
import RoomsFilter from "./filter";
import { toRoomRequest } from "./roomRequest";
import type {
  ExternalSyncDB,
  TCreateRoomData,
  TCreateThirdPartyRoomData,
  TEditRoomData,
  TExportRoomIndexTask,
  TFeed,
  TGetRooms,
  TRoom,
} from "./types";

const roomsApi = createSdkApi(RoomsApi);
const filesApi = createSdkApi(FilesApi);
const foldersApi = createSdkApi(FoldersApi);
const quotaApi = createSdkApi(QuotaApi);
const filesSettingsApi = createSdkApi(FilesSettingsApi);

export async function getRooms(filter: RoomsFilter, signal?: AbortSignal) {
  if (filter) checkFilterInstance(filter, RoomsFilter);

  const res = await call<TGetRooms>(
    roomsApi.getRoomsFolder(filter?.toApiParams(), { signal }),
  );

  res.files = decodeDisplayName(res.files);
  res.folders = decodeDisplayName(res.folders);

  if (res.current.rootFolderType === FolderType.Archive) {
    res.folders.forEach((room) => {
      room.isArchive = true;
    });
  }

  return res;
}

export async function getRoomInfo(id: number | string) {
  const res = await call<TRoom>(roomsApi.getRoomInfo({ id }));

  if (res.rootFolderType === FolderType.Archive) res.isArchive = true;

  return res;
}

export async function getHistory(
  selectionType: "file" | "folder",
  id: number | string,
  filter: {
    page: number;
    startIndex: number;
    count: number;
    fromDate?: string;
    toDate?: string;
  },
  signal: Nullable<AbortSignal> = null,
  requestToken?: string,
) {
  const { startIndex, count, fromDate, toDate } = filter;
  const params = { startIndex, count, fromDate, toDate };
  const options = {
    signal: signal ?? undefined,
    ...(requestToken && { headers: { "Request-Token": requestToken } }),
  };

  return call<TFeed>(
    selectionType === "file"
      ? filesApi.getFileHistory({ fileId: Number(id), ...params }, options)
      : foldersApi.getFolderHistory(
          { folderId: Number(id), ...params },
          options,
        ),
  );
}

export async function createRoom(data: TCreateRoomData) {
  return call<TRoom>(
    roomsApi.createRoom({ createRoomRequestDto: toRoomRequest(data) }),
  );
}

export async function createRoomInThirdpary(
  id: string,
  data: TCreateThirdPartyRoomData,
) {
  return call<TRoom>(
    roomsApi.createRoomThirdParty({
      id,
      createThirdPartyRoomRequest: toRoomRequest(data),
    }),
  );
}

export async function editRoom(id: number | string, data: TEditRoomData) {
  return call<TRoom>(
    roomsApi.updateRoom({ id, updateRoomRequest: toRoomRequest(data) }),
  );
}

export async function pinRoom(id: number | string) {
  return call<TRoom>(
    roomsApi.pinRoom({ id }, sdkOptions({ skipRedirect: true })),
  );
}

export async function unpinRoom(id: number | string) {
  return call<TRoom>(roomsApi.unpinRoom({ id }));
}

export async function deleteRoom(id: number | string, deleteAfter = false) {
  return call(roomsApi.deleteRoom({ id, deleteRoomRequest: { deleteAfter } }));
}

export async function archiveRoom(id: number | string, deleteAfter = false) {
  return call(
    roomsApi.archiveRoom({ id, archiveRoomRequest: { deleteAfter } }),
  );
}

export async function unarchiveRoom(id: number | string) {
  return call(
    roomsApi.unarchiveRoom({ id, archiveRoomRequest: { deleteAfter: false } }),
  );
}

export async function setCustomRoomQuota(
  roomIds: (number | string)[],
  quota: number,
) {
  return call(
    quotaApi.updateRoomsQuota({
      updateRoomsQuotaRequestDto: { roomIds, quota },
    }),
  );
}

export async function resetRoomQuota(roomIds: (number | string)[]) {
  return call(
    quotaApi.resetRoomQuota({ updateRoomsRoomIdsRequestDto: { roomIds } }),
  );
}

export async function exportRoomIndex(roomId: number) {
  return call<TExportRoomIndexTask>(
    roomsApi.startRoomIndexExport({ id: roomId }),
  );
}

export async function getExportRoomIndexProgress() {
  return call<TExportRoomIndexTask>(roomsApi.getRoomIndexExport());
}

export async function hideConfirmRoomLifetime(val: boolean) {
  return call(
    filesSettingsApi.hideConfirmRoomLifetime({
      settingsRequestDto: { set: val },
    }),
  );
}

export async function externalDbSync(itemId: string | number) {
  return call<ExternalSyncDB>(
    roomsApi.getExternalDbSyncStatus({ id: Number(itemId) }),
  );
}

export async function startDbSync(itemId: string | number) {
  return call<ExternalSyncDB>(
    roomsApi.startExternalDbSync({ id: Number(itemId) }),
  );
}
