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
import type {
  EmployeeActivationStatus,
  EmployeeStatus,
  EmployeeType,
} from "../../enums";
import { request } from "../client";
import type { TTaskProgress, TUser } from "./types";

export async function updateActivationStatus(
  activationStatus: EmployeeActivationStatus,
  userId: string,
  key: string,
) {
  const res = (await request({
    method: "put",
    url: `/people/activationstatus/${activationStatus}`,
    data: { userIds: [userId] },
    headers: { confirm: key },
  })) as TUser[];

  return res;
}

export async function updateUserStatus(
  status: EmployeeStatus,
  userIds: string[],
) {
  const users = (await request({
    method: "put",
    url: `/people/status/${status}`,
    data: { userIds },
  })) as TUser[];

  const res = users.map((user) => {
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

export async function updateUserType(type: EmployeeType, userIds: string[]) {
  const users = (await request({
    method: "put",
    url: `/people/type/${type}`,
    data: { userIds },
  })) as TUser[];

  const res = users.map((user) => {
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

export async function downgradeUserType(
  type: EmployeeType,
  userId: number | string,
  reassignUserId?: number | string,
) {
  return request({
    method: "post",
    url: "people/type",
    data: { type, userId, reassignUserId },
  });
}

export async function getReassignmentProgress(userId: number | string) {
  return request({
    method: "get",
    url: `people/type/progress/${userId}`,
  }) as Promise<TTaskProgress | null>;
}

export async function terminateReassignment(userId: number | string) {
  return request({
    method: "put",
    url: `people/type/terminate`,
    data: { userId },
  });
}

export async function reassignmentNecessary(
  userId: number | string,
  type: EmployeeType,
) {
  return request({
    method: "get",
    url: "people/reassign/necessary",
    params: { userId, type },
  });
}

export function changeProductAdmin(userId, productId, administrator) {
  return request({
    method: "put",
    url: "/settings/security/administrator",
    data: {
      productId,
      userId,
      administrator,
    },
  });
}
