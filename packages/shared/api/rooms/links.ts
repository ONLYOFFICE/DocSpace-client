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

import type { DateTime } from "luxon";
import { ShareAccessRights, ShareLinkType } from "../../enums";
import { request } from "../client";
import type { TFileLink } from "../files/types";
import type { TPublicRoomPassword, TValidateShareRoom } from "./types";

export const setInvitationLinks = async (
  roomId,
  title,
  access,
  linkId,
  expirationDate,
  maxUseCount,
) => {
  const options = {
    method: "put",
    url: `/files/rooms/${roomId}/links`,
    data: {
      linkId,
      title,
      access,
      expirationDate,
      maxUseCount,
    },
  };
  const skipRedirect = true;
  const res = await request(options, skipRedirect);

  return res;
};

export function editExternalLink(
  roomId: number | string,
  linkId: number | string,
  title: string,
  access: ShareAccessRights,
  expirationDate: DateTime | string | string | null,
  linkType: number,
  password: string | undefined,
  disabled: boolean,
  denyDownload: boolean,
  internal: boolean,
) {
  const skipRedirect = true;

  return request<TFileLink>(
    {
      method: "put",

      url: `/files/rooms/${roomId}/links`,
      data: {
        linkId,
        title,
        access,
        expirationDate,
        linkType,
        password,
        disabled,
        denyDownload,
        internal,
      },
    },
    skipRedirect,
  );
}

export function createExternalLink(
  roomId: number | string,
  link: Partial<{
    title: string;
    access: ShareAccessRights;
    expirationDate: DateTime | string | string | null;
    linkType: number;
    password: string | undefined;
    denyDownload: boolean;
    internal: boolean;
  }> = {},
) {
  const skipRedirect = true;

  const data = {
    internal: false,
    linkType: ShareLinkType.External,
    access: ShareAccessRights.ReadOnly,
    ...link,
  };

  return request(
    {
      method: "put",
      url: `/files/rooms/${roomId}/links`,
      data,
    },
    skipRedirect,
  ) as Promise<TFileLink>;
}

export function getExternalLinks(roomId, type) {
  const linkType = `?type=${type}`;

  return request({
    method: "get",
    url: `files/rooms/${roomId}/links${linkType}`,
  });
}

export function getPrimaryLink(roomId: number | string) {
  return request(
    {
      method: "get",
      url: `files/rooms/${roomId}/link`,
    },
    true,
  ) as Promise<TFileLink>;
}

export function validatePublicRoomKey(
  key: string,
  searchParams?: URLSearchParams,
) {
  return request<TValidateShareRoom>({
    method: "get",
    url: `files/share/${key}${searchParams && searchParams.size > 0 ? `?${searchParams.toString()}` : ""}`,
  });
}

export async function validatePublicRoomPassword(
  key: string,
  passwordHash: string,
  signal?: AbortSignal,
) {
  const res = (await request({
    method: "post",
    url: `files/share/${key}/password`,
    data: { password: passwordHash },
    signal,
  })) as TPublicRoomPassword;

  return res;
}
