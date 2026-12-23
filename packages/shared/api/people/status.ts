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
  SecurityApi,
  UserDataApi,
  UserStatusApi,
  UserTypeApi,
} from "@onlyoffice/docspace-api-sdk";

import type { EmployeeActivationStatus, EmployeeStatus } from "../../enums";
import { call, createSdkApi } from "../sdk";
import { confirmOptions, decodeUser } from "./helpers";
import { type TAssignableEmployeeType, toSdkEmployeeType } from "./sdkEnums";
import type { TTaskProgress, TUser } from "./types";

const securityApi = createSdkApi(SecurityApi);
const userDataApi = createSdkApi(UserDataApi);
const userStatusApi = createSdkApi(UserStatusApi);
const userTypeApi = createSdkApi(UserTypeApi);

export async function updateActivationStatus(
  activationStatus: EmployeeActivationStatus,
  userId: string,
  key: string,
) {
  return call<TUser[]>(
    userStatusApi.updateUserActivationStatus(
      { activationStatus, updateMembersRequestDto: { userIds: [userId] } },
      confirmOptions(key),
    ),
  );
}

export async function updateUserStatus(
  status: EmployeeStatus,
  userIds: string[],
) {
  const users = await call<TUser[]>(
    userStatusApi.updateUserStatus({
      status,
      updateMembersRequestDto: { userIds },
    }),
  );

  return users.map(decodeUser);
}

export async function updateUserType(
  type: TAssignableEmployeeType,
  userIds: string[],
) {
  const users = await call<TUser[]>(
    userTypeApi.updateUserType({
      type: toSdkEmployeeType(type),
      updateMembersRequestDto: { userIds },
    }),
  );

  return users.map(decodeUser);
}

export async function downgradeUserType(
  type: TAssignableEmployeeType,
  userId: string,
  reassignUserId?: string,
) {
  return call<TTaskProgress>(
    userTypeApi.startUserTypeUpdate({
      startUpdateUserTypeDto: {
        type: toSdkEmployeeType(type),
        userId,
        reassignUserId,
      },
    }),
  );
}

export async function getReassignmentProgress(userId: string) {
  return call<TTaskProgress | null>(
    userTypeApi.getUserTypeUpdateProgress({ userId }),
  );
}

export async function terminateReassignment(userId: string) {
  return call(
    userTypeApi.terminateUserTypeUpdate({ terminateRequestDto: { userId } }),
  );
}

export async function reassignmentNecessary(
  userId: string,
  type: TAssignableEmployeeType,
) {
  return call<boolean>(
    userDataApi.necessaryReassign({ userId, type: toSdkEmployeeType(type) }),
  );
}

export function changeProductAdmin(
  userId: string,
  productId: string,
  administrator: boolean,
) {
  return call(
    securityApi.setProductAdministrator({
      securityRequestDto: { productId, userId, administrator },
    }),
  );
}
