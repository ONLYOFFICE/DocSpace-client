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

import { UsersApi } from "@onlyoffice/docspace-api-sdk";

import { EmployeeType } from "../../enums";
import type { Nullable } from "../../types";
import { request } from "../client";
import { toSdkEmployeeType } from "../people/sdkEnums";
import type { TAssignableEmployeeType } from "../people/types";
import { call, createSdkApi } from "../sdk";
import type { TInvitationLink } from "./types";

const usersApi = createSdkApi(UsersApi);

type TInvitationLinkLimits = {
  expiration?: Nullable<string>;
  maxUseCount?: Nullable<number>;
};

export async function getShortenedLink(link: string) {
  return request<string>({
    method: "put",
    url: "/portal/getshortenlink",
    data: { link },
  });
}

export async function getInvitationLink(type: TAssignableEmployeeType) {
  return call<string>(
    usersApi.getInvitationLink({ employeeType: toSdkEmployeeType(type) }),
  );
}

export async function getInvitationLinks() {
  const [userLink, guestLink, adminLink, collaboratorLink] = await Promise.all([
    getInvitationLink(EmployeeType.RoomAdmin),
    getInvitationLink(EmployeeType.Guest),
    getInvitationLink(EmployeeType.Admin),
    getInvitationLink(EmployeeType.User),
  ]);

  return { userLink, guestLink, adminLink, collaboratorLink };
}

export async function getInviteLink(employeeType: TAssignableEmployeeType) {
  return call<Nullable<TInvitationLink>>(
    usersApi.getInvitationLinkByEmployeeType({
      employeeType: toSdkEmployeeType(employeeType),
    }),
  );
}

export async function createInviteLink({
  employeeType,
  expiration,
  maxUseCount,
}: TInvitationLinkLimits & { employeeType: TAssignableEmployeeType }) {
  return call<TInvitationLink>(
    usersApi.createInvitationLink({
      invitationLinkCreateRequestDto: {
        employeeType: toSdkEmployeeType(employeeType),
        expiration,
        maxUseCount,
      },
    }),
  );
}

export async function updateInviteLink({
  id,
  expiration,
  maxUseCount,
}: TInvitationLinkLimits & { id: string }) {
  return call<TInvitationLink>(
    usersApi.updateInvitationLink({
      invitationLinkUpdateRequestDto: { id, expiration, maxUseCount },
    }),
  );
}

export async function deleteInviteLink(id: string) {
  return call(
    usersApi.deleteInvitationLink({ invitationLinkDeleteRequestDto: { id } }),
  );
}

export function getPortalUsersCount(signal?: AbortSignal) {
  return call<number>(usersApi.getPortalUsersCount({ signal }));
}
