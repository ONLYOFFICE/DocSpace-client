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

import type { DateTime } from "luxon";
import {
  FilesApi,
  FoldersApi,
  SharingApi,
  type ActionLinkRequest,
  type FileLinkRequest,
  type FolderLinkRequest,
} from "@onlyoffice/docspace-api-sdk";

import { SHARED_MEMBERS_COUNT } from "../../constants";
import type { ShareAccessRights } from "../../enums";
import type { RoomMember, TGetRoomMembers } from "../rooms/types";
import { call, createSdkApi, sdkOptions } from "../sdk";
import type {
  TFileLink,
  TFolder,
  TSendEditorNotify,
  TShareToUser,
  TSharedUsers,
} from "./types";

type TLinkDate = DateTime | string | null;

const filesApi = createSdkApi(FilesApi);
const foldersApi = createSdkApi(FoldersApi);
const sharingApi = createSdkApi(SharingApi);

const setFileLink = (
  id: number | string,
  link: FileLinkRequest,
  rest: object,
) =>
  call<TFileLink>(
    filesApi.setFileExternalLink({
      id,
      fileLinkRequest: { ...link, ...rest },
    }),
  );

const setFolderLink = (
  id: number | string,
  link: FolderLinkRequest,
  rest: object,
) =>
  call<TFileLink>(
    foldersApi.setFolderPrimaryExternalLink({
      id,
      folderLinkRequest: { ...link, ...rest },
    }),
  );

export async function setFileOwner(
  userId: string,
  folderIds: Array<number | string>,
) {
  return call<TFolder[]>(
    sharingApi.changeFileOwner(
      { changeOwnerRequestDto: { userId, folderIds } },
      sdkOptions({ skipRedirect: true }),
    ),
  );
}

export async function getSharedUsers(fileId: number | string) {
  return call<TSharedUsers[]>(sharingApi.getSharedUsers({ fileId }));
}

export async function getProtectUsers(fileId: number | string) {
  return call<TSharedUsers[]>(filesApi.getProtectedFileUsers({ fileId }));
}

export async function sendEditorNotify(
  fileId: number | string,
  actionLink: ActionLinkRequest | string,
  emails: string[],
  message: string,
) {
  const link: object = { actionLink };

  return call<TSendEditorNotify>(
    sharingApi.sendEditorNotify({
      fileId,
      mentionMessageRequest: { ...link, emails, message },
    }),
  );
}

export async function getFileLink(fileId: number | string) {
  return call<TFileLink>(filesApi.getFilePrimaryExternalLink({ id: fileId }));
}

export async function getFolderLink(folderId: number | string) {
  return call<TFileLink>(
    foldersApi.getFolderPrimaryExternalLink({ id: folderId }),
  );
}

export async function getExternalLinks(
  fileId: number | string,
  startIndex = 0,
  count = 50,
  signal?: AbortSignal,
) {
  return call<{ items: TFileLink[] }>(
    filesApi.getFileLinks({ id: fileId, count, startIndex }, { signal }),
  );
}

export async function getExternalFolderLinks(
  folderId: number | string,
  _startIndex?: number,
  _count?: number,
  signal?: AbortSignal,
) {
  const items = await call<TFileLink[]>(
    foldersApi.getFolderLinks({ id: folderId }, { signal }),
  );

  return { items };
}

export async function getPrimaryLink(fileId: number | string) {
  return getFileLink(fileId);
}

export async function getPrimaryLinkIfNotExistCreate(
  fileId: number | string,
  access: ShareAccessRights,
  internal: boolean,
  expirationDate: TLinkDate,
) {
  const rest: object = { expirationDate };

  return call<TFileLink>(
    filesApi.createFilePrimaryExternalLink(
      { id: fileId, fileLinkRequest: { access, internal, ...rest } },
      sdkOptions({ skipRedirect: true }),
    ),
  );
}

export async function getOrCreatePrimaryFolderLink(
  folderId: number | string,
  access?: ShareAccessRights,
  internal?: boolean,
  expirationDate?: TLinkDate,
) {
  const rest: object = { expirationDate };

  return call<TFileLink>(
    foldersApi.createFolderPrimaryExternalLink(
      { id: folderId, folderLinkRequest: { access, internal, ...rest } },
      sdkOptions({ skipRedirect: true }),
    ),
  );
}

export async function getPrimaryFolderLink(folderId: number | string) {
  return getFolderLink(folderId);
}

export async function editExternalLink(
  fileId: number | string,
  linkId: string,
  access: ShareAccessRights,
  primary: boolean,
  internal: boolean,
  expirationDate: TLinkDate,
  title: string,
  password?: string,
  denyDownload?: boolean,
) {
  return setFileLink(
    fileId,
    { linkId, access, primary, internal, password, denyDownload, title },
    { expirationDate },
  );
}

export async function editExternalFolderLink(
  folderId: number | string,
  linkId: string,
  access: ShareAccessRights,
  primary: boolean,
  internal: boolean,
  expirationDate: TLinkDate,
  title: string,
  password?: string,
  denyDownload?: boolean,
) {
  return setFolderLink(
    folderId,
    { linkId, access, primary, internal, password, denyDownload, title },
    { expirationDate },
  );
}

export async function addExternalLink(
  fileId: number | string,
  access: ShareAccessRights,
  primary: boolean,
  internal: boolean,
  expirationDate?: TLinkDate,
) {
  return setFileLink(fileId, { access, primary, internal }, { expirationDate });
}

export async function addExternalFolderLink(
  folderId: number | string,
  access: ShareAccessRights,
  primary: boolean,
  internal: boolean,
  expirationDate?: TLinkDate,
) {
  return setFolderLink(
    folderId,
    { access, primary, internal },
    { expirationDate },
  );
}

export async function getFileSharedUsers(
  id: string | number,
  startIndex = 0,
  count = SHARED_MEMBERS_COUNT,
  signal?: AbortSignal,
) {
  return call<TGetRoomMembers>(
    sharingApi.getFileSecurityInfo({ id, count, startIndex }, { signal }),
  );
}

export async function getFolderSharedUsers(
  id: string | number,
  startIndex = 0,
  count = SHARED_MEMBERS_COUNT,
  signal?: AbortSignal,
) {
  return call<TGetRoomMembers>(
    sharingApi.getFolderSecurityInfo({ id, count, startIndex }, { signal }),
  );
}

export async function shareFolderToUsers(
  folderId: string | number,
  share: TShareToUser[],
) {
  return call<RoomMember[]>(
    sharingApi.setFolderSecurityInfo({
      id: folderId,
      securityInfoSimpleRequestDto: { share, notify: true },
    }),
  );
}

export async function shareFileToUsers(
  fileId: string | number,
  share: TShareToUser[],
) {
  return call<RoomMember[]>(
    sharingApi.setFileSecurityInfo({
      id: fileId,
      securityInfoSimpleRequestDto: { share, notify: true },
    }),
  );
}

export async function removeSharedFolderOrFile(
  folderIds: Array<string | number> = [],
  fileIds: Array<string | number> = [],
) {
  return call<boolean>(
    sharingApi.removeSecurityInfo({
      baseBatchRequestDto: { folderIds, fileIds },
    }),
  );
}
