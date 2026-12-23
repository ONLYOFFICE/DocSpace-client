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
import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";
import type { TReqOption } from "../../utils/axiosClient";
import type { ThemeKeys } from "../../enums";
import type { Nullable } from "../../types";
import { request } from "../client";
import type { TChangeTheme, TUser, TUserExistsResponse } from "./types";

export async function getUser(userName = null, headers = null) {
  const options: AxiosRequestConfig & TReqOption = {
    method: "get",
    url: `/people/${userName || "@self"}`,
    skipUnauthorized: true,
  };

  if (headers) options.headers = headers;

  const user = (await request(options)) as TUser;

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
}

export async function getUserByEmail(
  userEmail: string,
  confirmKey: Nullable<string> = null,
  culture?: string,
) {
  const urlEmail = `/people/email?email=${userEmail}`;

  const url = culture ? `${urlEmail}&culture=${culture}` : urlEmail;

  const options = {
    method: "get",
    url,
  };

  if (confirmKey) options.headers = { confirm: confirmKey };

  const user = (await request(options)) as TUser;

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
}

export async function checkUserExists(
  userEmail: string,
  confirmKey: Nullable<string> = null,
  culture?: string,
) {
  const urlEmail = `/people/exists?email=${userEmail}`;

  const url = culture ? `${urlEmail}&culture=${culture}` : urlEmail;

  const options = {
    method: "get",
    url,
  };

  if (confirmKey) options.headers = { confirm: confirmKey };

  const res = await request(options);

  return res as TUserExistsResponse;
}

export function getUserFromConfirm(userId, confirmKey = null) {
  const options = {
    method: "get",
    url: `/people/${userId}`,
  };

  if (confirmKey) options.headers = { confirm: confirmKey };

  return request(options).then((user) => {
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
}

export async function getUserById(
  userId: string,
  signal?: AbortSignal,
  options?: Pick<TReqOption, "skipForbidden">,
) {
  const res = (await request({
    method: "get",
    url: `/people/${userId}`,
    signal,
    ...options,
  })) as TUser;

  res.displayName = Encoder.htmlDecode(res.displayName);

  if (res.createdBy?.displayName) {
    res.createdBy = {
      ...res.createdBy,
      displayName: Encoder.htmlDecode(res.createdBy.displayName),
    };
  }

  return res;
}

export function createUser(data, confirmKey: Nullable<string> = null) {
  const options = {
    method: "post",
    url: "/people",
    data,
  };

  if (confirmKey) options.headers = { confirm: confirmKey };

  return request(options).then((user) => {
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
}

export const inviteUsers = async (data) => {
  const options = {
    method: "post",
    url: "/people/invite",
    data,
  };

  const res = await request(options);

  return res;
};

export async function resendUserInvites(userIds: string[]) {
  await request({
    method: "put",
    url: "/people/invite",
    data: { userIds },
  });
}

export async function resendInvitesAgain() {
  await request({
    method: "put",
    url: "/people/invite",
    data: { userIds: [], resendAll: true },
  });
}

export function updateUser(data) {
  return request({
    method: "put",
    url: `/people/${data.id}`,
    data,
  }).then((user) => {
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
}

export function updateUserCulture(id, cultureName) {
  return request({
    method: "put",
    url: `/people/${id}/culture`,
    data: { cultureName },
  }).then((user) => {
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
}

export async function changeTheme(key: ThemeKeys, pluginTheme?: string) {
  const data = { Theme: key, PluginTheme: pluginTheme };

  const res = (await request({
    method: "put",
    url: `/people/theme`,
    data,
  })) as TChangeTheme;

  return res;
}

export function deleteSelf(key) {
  return request({
    method: "delete",
    url: "/people/@self",
    headers: { confirm: key },
  });
}

export async function deleteUser(userId: string) {
  await request({
    method: "delete",
    url: `/people/${userId}`,
  });
}

export function deleteUsers(userIds: string[]) {
  return request({
    method: "put",
    url: "/people/delete",
    data: { userIds },
  });
}
