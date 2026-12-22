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
  RoomsApi,
  SharingApi,
  type FileShare,
  type LinkType,
  type RoomLinkRequest,
} from "@onlyoffice/docspace-api-sdk";

import { ShareAccessRights, ShareLinkType } from "../../enums";
import type { TFileLink } from "../files/types";
import { call, createSdkApi, sdkOptions } from "../sdk";
import type { TPublicRoomPassword, TValidateShareRoom } from "./types";

type TLinkDate = DateTime | string | null;

const roomsApi = createSdkApi(RoomsApi);
const sharingApi = createSdkApi(SharingApi);

const setRoomLink = <T>(
  id: number | string,
  link: RoomLinkRequest,
  rest: object,
) =>
  call<T>(
    roomsApi.setRoomLink(
      { id, roomLinkRequest: { ...link, ...rest } },
      sdkOptions({ skipRedirect: true }),
    ),
  );

export const setInvitationLinks = async (
  roomId: number | string,
  title: string,
  access: number,
  linkId?: string | null,
  expirationDate?: TLinkDate,
  maxUseCount?: number | null,
) => {
  return setRoomLink(
    roomId,
    { title, maxUseCount },
    { linkId, access, expirationDate },
  );
};

export async function editExternalLink(
  roomId: number | string,
  linkId: string,
  title: string,
  access: FileShare,
  expirationDate: TLinkDate,
  linkType: LinkType,
  password: string | undefined,
  disabled: boolean,
  denyDownload: boolean,
  internal: boolean,
) {
  return setRoomLink<TFileLink>(
    roomId,
    { linkId, title, access, linkType, password, denyDownload, internal },
    { expirationDate, disabled },
  );
}

export async function createExternalLink(
  roomId: number | string,
  link: Partial<{
    title: string;
    access: FileShare;
    expirationDate: TLinkDate;
    linkType: LinkType;
    password: string | undefined;
    denyDownload: boolean;
    internal: boolean;
  }> = {},
) {
  return setRoomLink<TFileLink>(
    roomId,
    {
      internal: false,
      linkType: ShareLinkType.External,
      access: ShareAccessRights.ReadOnly,
    },
    link,
  );
}

export async function getExternalLinks(id: number | string, type?: LinkType) {
  return call(roomsApi.getRoomLinks({ id, type }));
}

export async function getPrimaryLink(roomId: number | string) {
  return call<TFileLink>(
    roomsApi.getRoomsPrimaryExternalLink(
      { id: roomId },
      sdkOptions({ skipRedirect: true }),
    ),
  );
}

export async function validatePublicRoomKey(
  key: string,
  searchParams?: URLSearchParams,
) {
  return call<TValidateShareRoom>(
    sharingApi.getExternalShareData({
      key,
      fileId: searchParams?.get("fileId") ?? undefined,
      folderId: searchParams?.get("folderId") ?? undefined,
    }),
  );
}

export async function validatePublicRoomPassword(
  key: string,
  passwordHash: string,
  signal?: AbortSignal,
) {
  return call<TPublicRoomPassword>(
    sharingApi.applyExternalSharePassword(
      { key, externalShareRequestParam: { password: passwordHash } },
      { signal },
    ),
  );
}
