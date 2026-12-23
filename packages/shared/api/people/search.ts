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

import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";
import { checkFilterInstance } from "../../utils/common";
import { AccountsSearchArea } from "../../enums";
import { request } from "../client";
import type { TGroup } from "../groups/types";
import Filter from "./filter";
import type { TGetUserList, TUser } from "./types";

export async function getUserList(
  filter = Filter.getDefault(),
  signal?: AbortSignal,
) {
  let params = "";

  if (filter) {
    checkFilterInstance(filter, Filter);

    const search = filter.toApiUrlParams();

    params = `/filter?${search}`;
  }

  const url = `/people${params}`;

  const res = (await request({
    method: "get",
    url,
    signal,
  })) as TGetUserList;

  res.items = res.items.map((user) => {
    if (user && user.displayName) {
      user.displayName = Encoder.htmlDecode(user.displayName);

      if ("createdBy" in user && user.createdBy?.displayName) {
        user.createdBy = {
          ...user.createdBy,
          displayName: Encoder.htmlDecode(user.createdBy.displayName),
        };
      }
    }
    return user;
  });

  return res;
}

export async function getMembersList(
  searchArea: AccountsSearchArea,
  roomId: string | number,
  filter = Filter.getDefault(),
  signal?: AbortSignal,
  targetEntityType: "file" | "folder" | "room" = "room",
) {
  let params = "";

  if (filter) {
    checkFilterInstance(filter, Filter);

    params = `?${filter.toApiUrlParams()}`;
  }

  // const excludeShared = filter.excludeShared ? filter.excludeShared : false;

  // if (params) {
  //   params += `&excludeShared=${excludeShared}`;
  // } else {
  //   params = `excludeShared=${excludeShared}`;
  // }

  let url = "";

  switch (searchArea) {
    case AccountsSearchArea.People:
      url = `people/${targetEntityType}/${roomId}${params}`;
      break;
    case AccountsSearchArea.Groups:
      url = `group/${targetEntityType}/${roomId}${params}`;
      break;
    default:
      url = `accounts/${targetEntityType}/${roomId}/search${params}`;
  }

  const res = (await request({
    method: "get",
    url,
    signal,
  })) as { items: (TUser | TGroup)[]; total: number };

  res.items = res.items.map((member) => {
    if (member && "displayName" in member && member.displayName) {
      member.displayName = Encoder.htmlDecode(member.displayName);
      if ("createdBy" in member && member.createdBy?.displayName) {
        member.createdBy = {
          ...member.createdBy,
          displayName: Encoder.htmlDecode(member.createdBy.displayName),
        };
      }
    }

    if ("membersCount" in member) {
      member.isGroup = true;
    }

    return member;
  });

  return res;
}

export function getListAdmins(filter = Filter.getDefault()) {
  const filterParams = filter.toApiUrlParams(
    "fields=id,displayName,groups,name,avatar,avatarSmall,isOwner,isAdmin,profileUrl,listAdminModules",
  );

  return request({
    method: "get",
    url: `/people/filter?isadministrator=true&${filterParams}`,
  });
}

export function getAdmins(isParams) {
  let params = "&fields";
  if (isParams) {
    params =
      "fields=id,displayName,groups,name,avatar,avatarSmall,isOwner,isAdmin,profileUrl,listAdminModules";
  }
  return request({
    method: "get",
    url: `/people/filter?isadministrator=true&${params}`,
  });
}

export function getSelectorUserList() {
  return request({
    method: "get",
    url: "/people/filter?fields=id,displayName,groups",
  });
}

export function getUsersByQuery(query) {
  return request({
    method: "get",
    url: `/people/search?query=${query}`,
  });
}
