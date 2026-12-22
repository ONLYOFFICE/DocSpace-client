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
  RoomsApi,
  SharingApi,
  type SecurityInfoSimpleRequestDto,
  type ShareFilterType,
} from "@onlyoffice/docspace-api-sdk";

import { MembersSubjectType, type RoomSecurityError } from "../../enums";
import { request } from "../client";
import { call, createSdkApi, sdkOptions } from "../sdk";
import type { RoomMember, TGetRoomMembers, TRoomInvitations } from "./types";

const roomsApi = createSdkApi(RoomsApi);
const sharingApi = createSdkApi(SharingApi);

const saveRoomSecurity = <T>(
  id: number | string,
  roomInvitationRequest: object,
  skipRedirect = false,
) =>
  call<T>(
    roomsApi.setRoomSecurity(
      { id, roomInvitationRequest },
      sdkOptions({ skipRedirect }),
    ),
  );

const markGroups = (members: RoomMember[]) => {
  members.forEach((item) => {
    if (item.subjectType === MembersSubjectType.Group) {
      Object.assign(item.sharedTo, { isGroup: true });
    }
  });
};

export async function getRoomMembers(
  id: string | number,
  filter: {
    filterType?: ShareFilterType;
    filterValue?: string;
    count?: number;
    startIndex?: number;
  },
  signal?: AbortSignal,
) {
  const res = await call<TGetRoomMembers>(
    roomsApi.getRoomSecurityInfo({ id, ...filter }, { signal }),
  );

  markGroups(res.items);

  return res;
}

export async function updateRoomMemberRole(
  id: number | string,
  data: TRoomInvitations,
) {
  return saveRoomSecurity<{ error?: RoomSecurityError }>(id, data);
}

export async function updateFileMemberAccess(
  id: number | string,
  data: SecurityInfoSimpleRequestDto,
) {
  return call<{ error?: RoomSecurityError }>(
    sharingApi.setFileSecurityInfo({ id, securityInfoSimpleRequestDto: data }),
  );
}

export const resendEmailInvitations = async (
  id: number | string,
  resendAll = true,
) => {
  return call(
    roomsApi.resendEmailInvitations({ id, userInvitation: { resendAll } }),
  );
};

export const getRoomSecurityInfo = async (id: number | string) => {
  return call(roomsApi.getRoomSecurityInfo({ id, filterType: 1 }));
};

export const setRoomSecurity = async (
  id: number | string,
  data: TRoomInvitations,
) => {
  const res = await saveRoomSecurity<{
    members: RoomMember[];
    warning?: string;
    error?: RoomSecurityError;
  }>(id, data, true);

  markGroups(res.members);

  return res;
};

export const acceptInvitationByLink = async () => {
  return request({ method: "post", url: "/files/rooms/accept" });
};
