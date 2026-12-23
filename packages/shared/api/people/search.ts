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
  PeopleProfilesApi,
  PeopleSearchApi,
  SearchApi,
} from "@onlyoffice/docspace-api-sdk";

import { AccountsSearchArea } from "../../enums";
import { checkFilterInstance } from "../../utils/common";
import type { TGroup } from "../groups/types";
import { call, createSdkApi, sdkOptions } from "../sdk";
import Filter from "./filter";
import { decodeUser } from "./helpers";
import type { TGetUserList, TUser } from "./types";

const peopleSearchApi = createSdkApi(PeopleSearchApi);
const peopleProfilesApi = createSdkApi(PeopleProfilesApi);
const groupSearchApi = createSdkApi(SearchApi);

type TTargetEntity = "file" | "folder" | "room";

const ADMIN_FIELDS =
  "id,displayName,groups,name,avatar,avatarSmall,isOwner,isAdmin,profileUrl,listAdminModules";

export async function getUserList(
  filter: Filter | null = Filter.getDefault(),
  signal?: AbortSignal,
) {
  if (filter) checkFilterInstance(filter, Filter);

  const res = await call<TGetUserList>(
    filter
      ? peopleSearchApi.searchUsersByExtendedFilter(filter.toApiParams(), {
          signal,
        })
      : peopleProfilesApi.getAllProfiles({}, { signal }),
  );

  res.items = res.items.map(decodeUser);

  return res;
}

const findPeople = (
  id: string | number,
  filter: Filter | null,
  signal: AbortSignal | undefined,
  targetEntityType: TTargetEntity,
) => {
  const params = { id, ...filter?.toShareApiParams() };

  switch (targetEntityType) {
    case "file":
      return peopleSearchApi.getUsersWithFilesShared(params, { signal });
    case "folder":
      return peopleSearchApi.getUsersWithFoldersShared(params, { signal });
    default:
      return peopleSearchApi.getUsersWithRoomShared(params, { signal });
  }
};

const findGroups = (
  id: string | number,
  filter: Filter | null,
  signal: AbortSignal | undefined,
  targetEntityType: TTargetEntity,
) => {
  const params = { id, ...filter?.toGroupApiParams() };

  switch (targetEntityType) {
    case "file":
      return groupSearchApi.getGroupsWithFilesShared(params, { signal });
    case "folder":
      return groupSearchApi.getGroupsWithFoldersShared(params, { signal });
    default:
      return groupSearchApi.getGroupsWithRoomsShared(params, { signal });
  }
};

const findAccounts = (
  id: string | number,
  filter: Filter | null,
  signal: AbortSignal | undefined,
  targetEntityType: TTargetEntity,
) => {
  const params = { id, ...filter?.toShareApiParams() };

  switch (targetEntityType) {
    case "file":
      return peopleSearchApi.getAccountsEntriesWithFilesShared(params, {
        signal,
      });
    case "folder":
      return peopleSearchApi.getAccountsEntriesWithFoldersShared(params, {
        signal,
      });
    default:
      return peopleSearchApi.getAccountsEntriesWithRoomsShared(params, {
        signal,
      });
  }
};

const FIND_MEMBERS = {
  [AccountsSearchArea.People]: findPeople,
  [AccountsSearchArea.Groups]: findGroups,
  [AccountsSearchArea.Any]: findAccounts,
};

export async function getMembersList(
  searchArea: AccountsSearchArea,
  roomId: string | number,
  filter: Filter | null = Filter.getDefault(),
  signal?: AbortSignal,
  targetEntityType: TTargetEntity = "room",
) {
  if (filter) checkFilterInstance(filter, Filter);

  const res = await call<{ items: (TUser | TGroup)[]; total: number }>(
    FIND_MEMBERS[searchArea](roomId, filter, signal, targetEntityType),
  );

  res.items = res.items.map((member) =>
    "membersCount" in member
      ? { ...member, isGroup: true }
      : "displayName" in member
        ? decodeUser(member)
        : member,
  );

  return res;
}

export function getListAdmins(filter = Filter.getDefault()) {
  return call<TGetUserList>(
    peopleSearchApi.searchUsersByExtendedFilter({
      ...filter.toApiParams(),
      isAdministrator: true,
    }),
  );
}

export function getAdmins(isParams?: boolean) {
  return call<TGetUserList>(
    peopleSearchApi.searchUsersByExtendedFilter(
      { isAdministrator: true },
      sdkOptions(isParams ? { params: { fields: ADMIN_FIELDS } } : {}),
    ),
  );
}

export function getSelectorUserList() {
  return call<TGetUserList>(
    peopleSearchApi.searchUsersByExtendedFilter(
      {},
      sdkOptions({ params: { fields: "id,displayName,groups" } }),
    ),
  );
}

export function getUsersByQuery(query: string) {
  return call<TGetUserList>(peopleSearchApi.searchUsersByQuery({ query }));
}
