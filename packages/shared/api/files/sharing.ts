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
import type { DateTime } from "luxon";

import { SHARED_MEMBERS_COUNT } from "../../constants";
import { ShareAccessRights } from "../../enums";
import { request } from "../client";
import type { RoomMember, TGetRoomMembers } from "../rooms/types";
import type {
  TFileLink,
  TFolder,
  TSendEditorNotify,
  TShareToUser,
  TSharedUsers,
} from "./types";

export async function setFileOwner(userId: string, folderIds: number[]) {
  const data = { userId, folderIds };

  const skipRedirect = true;

  const res = (await request(
    {
      method: "post",
      url: "/files/owner",
      data,
    },
    skipRedirect,
  )) as TFolder[];

  return res;
}

export async function getSharedUsers(fileId: number) {
  const options: AxiosRequestConfig = {
    method: "get",
    url: `/files/file/${fileId}/sharedusers`,
  };

  const res = (await request(options)) as TSharedUsers[];

  return res;
}

export async function getProtectUsers(fileId: number) {
  const options: AxiosRequestConfig = {
    method: "get",
    url: `/files/file/${fileId}/protectusers`,
  };

  const res = (await request(options)) as TSharedUsers[];

  return res;
}

export async function sendEditorNotify(
  fileId: number | string,
  actionLink: string,
  emails: string[],
  message: string,
) {
  const res = (await request({
    method: "post",
    url: `files/file/${fileId}/sendeditornotify`,
    data: {
      actionLink,
      emails,
      message,
    },
  })) as TSendEditorNotify;

  return res;
}

export async function getFileLink(fileId: number) {
  const res = (await request({
    method: "get",
    url: `/files/file/${fileId}/link`,
  })) as TFileLink;

  return res;
}

export async function getFolderLink(fileId: number) {
  const res = (await request({
    method: "get",
    url: `/files/folder/${fileId}/link`,
  })) as TFileLink;

  return res;
}

export async function getExternalLinks(
  fileId: number | string,
  startIndex = 0,
  count = 50,
  signal?: AbortSignal,
) {
  const linkParams = `?startIndex=${startIndex}&count=${count}`;

  const res = (await request({
    method: "get",
    url: `files/file/${fileId}/links${linkParams}`,
    signal,
  })) as { items: TFileLink[] };

  return res;
}

export async function getExternalFolderLinks(
  fileId: number | string,
  startIndex = 0,
  count = 50,
  signal?: AbortSignal,
) {
  const linkParams = `?startIndex=${startIndex}&count=${count}`;

  const res = await request<TFileLink[]>({
    method: "get",
    url: `files/folder/${fileId}/links${linkParams}`,
    signal,
  });

  return { items: res! };
}

export async function getPrimaryLink(fileId: number) {
  const res = (await request({
    method: "get",
    url: `files/file/${fileId}/link`,
  })) as TFileLink;

  return res;
}

export async function getPrimaryLinkIfNotExistCreate(
  fileId: number | string,
  access: ShareAccessRights,
  internal: boolean,
  expirationDate: DateTime | string | null,
) {
  const res = (await request(
    {
      method: "post",
      url: `/files/file/${fileId}/link`,
      data: { access, internal, expirationDate },
    },
    true,
  )) as TFileLink;

  return res;
}

export async function getOrCreatePrimaryFolderLink(
  folderId: number | string,
  access?: ShareAccessRights,
  internal?: boolean,
  expirationDate?: DateTime | string | null,
) {
  const res = (await request(
    {
      method: "post",
      url: `/files/folder/${folderId}/link`,
      data: { access, internal, expirationDate },
    },
    true,
  )) as TFileLink;

  return res;
}

export async function getPrimaryFolderLink(fileId: number | string) {
  const res = (await request({
    method: "get",
    url: `/files/folder/${fileId}/link`,
  })) as TFileLink;

  return res;
}

export async function editExternalLink(
  fileId: number | string,
  linkId: number | string,
  access: ShareAccessRights,
  primary: boolean,
  internal: boolean,
  expirationDate: DateTime | string | string | null,
  title: string,
  password?: string,
  denyDownload?: boolean,
) {
  const res = (await request({
    method: "put",
    url: `/files/file/${fileId}/links`,
    data: {
      linkId,
      access,
      primary,
      internal,
      expirationDate,
      password,
      denyDownload,
      title,
    },
  })) as TFileLink;

  return res;
}

export async function editExternalFolderLink(
  fileId: number | string,
  linkId: number | string,
  access: ShareAccessRights,
  primary: boolean,
  internal: boolean,
  expirationDate: DateTime | string | string | null,
  title: string,
  password?: string,
  denyDownload?: boolean,
) {
  const res = (await request({
    method: "put",
    url: `/files/folder/${fileId}/links`,
    data: {
      linkId,
      access,
      primary,
      internal,
      expirationDate,
      password,
      denyDownload,
      title,
    },
  })) as TFileLink;

  return res;
}

export async function addExternalLink(
  fileId: number | string,
  access: ShareAccessRights,
  primary: boolean,
  internal: boolean,
  expirationDate?: DateTime | string | null,
) {
  const res = (await request({
    method: "put",
    url: `/files/file/${fileId}/links`,
    data: { access, primary, internal, expirationDate },
  })) as TFileLink;

  return res;
}

export async function addExternalFolderLink(
  fileId: number | string,
  access: ShareAccessRights,
  primary: boolean,
  internal: boolean,
  expirationDate?: DateTime | string | null,
) {
  const res = (await request({
    method: "put",
    url: `/files/folder/${fileId}/links`,
    data: { access, primary, internal, expirationDate },
  })) as TFileLink;

  return res;
}

export async function getFileSharedUsers(
  id: string | number,
  startIndex = 0,
  count = SHARED_MEMBERS_COUNT,
  signal?: AbortSignal,
) {
  const linkParams = `?startIndex=${startIndex}&count=${count}`;

  const res = (await request({
    method: "get",
    url: `/files/file/${id}/share${linkParams}`,
    signal,
  })) as TGetRoomMembers;

  return res;
}

export async function getFolderSharedUsers(
  id: string | number,
  startIndex = 0,
  count = SHARED_MEMBERS_COUNT,
  signal?: AbortSignal,
) {
  const linkParams = `?startIndex=${startIndex}&count=${count}`;

  const res = (await request({
    method: "get",
    url: `/files/folder/${id}/share${linkParams}`,
    signal,
  })) as TGetRoomMembers;

  return res;
}

export async function shareFolderToUsers(
  folderId: string | number,
  share: TShareToUser[],
) {
  const res = (await request({
    method: "put",
    url: `/files/folder/${folderId}/share`,
    data: {
      share,
      notify: true,
    },
  })) as RoomMember[];

  return res;
}

export async function shareFileToUsers(
  fileId: string | number,
  share: TShareToUser[],
) {
  const res = (await request({
    method: "put",
    url: `/files/file/${fileId}/share`,
    data: {
      share,
      notify: true,
    },
  })) as RoomMember[];

  return res;
}

export async function removeSharedFolderOrFile(
  folderIds: Array<string | number> = [],
  fileIds: Array<string | number> = [],
) {
  return request({
    method: "delete",
    url: `/files/share`,
    data: {
      folderIds,
      fileIds,
    },
  });
}
