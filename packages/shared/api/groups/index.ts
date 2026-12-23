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

import { GroupApi, SharingApi } from "@onlyoffice/docspace-api-sdk";
import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";

import { checkFilterInstance } from "../../utils/common";
import { request } from "../client";
import { call, createSdkApi } from "../sdk";
import Filter from "./filter";
import type {
  TGetGroupList,
  TGetGroupMembersInRoom,
  TGetGroupMembersInRoomFilter,
  TGroup,
} from "./types";

const groupApi = createSdkApi(GroupApi);
const sharingApi = createSdkApi(SharingApi);

const decodeGroup = (group: TGroup) => {
  const newGroup = { ...group };
  if (newGroup.manager)
    newGroup.manager = {
      ...newGroup.manager,
      displayName: Encoder.htmlDecode(newGroup.manager?.displayName ?? ""),
    };

  if (newGroup.members)
    newGroup.members = newGroup.members.map((m) => ({
      ...m,
      displayName: Encoder.htmlDecode(m.displayName),
    }));

  return newGroup;
};

const decodeGroups = (groups: TGroup[]) => {
  return groups.map((group) => decodeGroup(group));
};

// * Create

export const createGroup = async (
  groupName: string,
  groupManager: string | undefined,
  members: string[],
) => {
  const res = await call<TGroup>(
    groupApi.addGroup({ groupRequestDto: { groupName, groupManager, members } }),
  );

  return decodeGroup(res);
};

// * Read

export const getGroups = async (
  filter = Filter.getDefault(),
  signal?: AbortSignal,
) => {
  if (filter) checkFilterInstance(filter, Filter);

  const res = await call<TGetGroupList>(
    groupApi.getGroups(filter?.toApiParams(), { signal }),
  );

  res.items = decodeGroups(res.items);

  return res;
};

export const getGroupById = async (
  groupId: string,
  includeMembers: boolean = false,
  signal?: AbortSignal,
) => {
  const res = await call<TGroup>(
    groupApi.getGroup({ id: groupId, includeMembers }, { signal }),
  );

  return decodeGroup(res);
};

export const getGroupsByName = async (
  groupName: string,
  startIndex = 0,
  pageCount = 100,
) => {
  const res = await call<TGetGroupList>(
    groupApi.getGroups({ filterValue: groupName, startIndex, count: pageCount }),
  );

  res.items = decodeGroups(res.items);

  return res;
};

export const getGroupsFull = () => {
  return request({
    method: "get",
    url: `/group/full`,
  });
};

export const getGroupsByUserId = (userId: string) => {
  return call<TGroup[]>(groupApi.getGroupByUserId({ userId }));
};

export const getGroupMembersInRoom = async (
  folderId: string | number,
  groupId: string,
  filter: TGetGroupMembersInRoomFilter,
) => {
  return call<TGetGroupMembersInRoom>(
    sharingApi.getGroupsMembersWithFolderSecurity({
      folderId,
      groupId,
      ...filter,
    }),
  );
};

export const getGroupMembersShareFile = async (
  fileId: string | number,
  groupId: string,
  filter: TGetGroupMembersInRoomFilter,
) => {
  return call<TGetGroupMembersInRoom>(
    sharingApi.getGroupsMembersWithFileSecurity({ fileId, groupId, ...filter }),
  );
};

// * Update

export const updateGroup = async (
  groupId: string,
  groupName: string,
  groupManager: string | undefined,
  membersToAdd: string[],
  membersToRemove: string[],
) => {
  const res = await call<TGroup>(
    groupApi.updateGroup({
      id: groupId,
      updateGroupRequest: {
        groupName,
        groupManager,
        membersToAdd,
        membersToRemove,
      },
    }),
  );

  return decodeGroup(res);
};

export const addGroupMembers = (groupId: string, members: string[]) => {
  return call<TGroup>(
    groupApi.addMembersTo({ id: groupId, membersRequest: { members } }),
  );
};

export const removeGroupMembers = (groupId: string, membersIds: string[]) => {
  return call<TGroup>(
    groupApi.removeMembersFrom({
      id: groupId,
      membersRequest: { members: membersIds },
    }),
  );
};

// * Delete

export const deleteGroup = (groupId: string) => {
  return call<unknown>(groupApi.deleteGroup({ id: groupId }));
};
