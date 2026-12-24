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

import { PeopleProfilesApi, ThemeApi } from "@onlyoffice/docspace-api-sdk";

import type { ThemeKeys } from "../../enums";
import type { Nullable } from "../../types";
import type { TReqOption } from "../../utils/axiosClient";
import { call, confirmOptions, createSdkApi, sdkOptions } from "../sdk";
import { decodeUser } from "./helpers";
import { toSdkTheme } from "./sdkEnums";
import type { TChangeTheme, TUser, TUserExistsResponse } from "./types";

const peopleProfilesApi = createSdkApi(PeopleProfilesApi);
const themeApi = createSdkApi(ThemeApi);

export async function getUser(
  userName?: Nullable<string>,
  headers?: Nullable<Record<string, string>>,
) {
  const options = sdkOptions({
    skipUnauthorized: true,
    ...(headers && { headers }),
  });

  const user = await call<TUser>(
    userName
      ? peopleProfilesApi.getProfileByUserId({ userId: userName }, options)
      : peopleProfilesApi.getSelfProfile(options),
  );

  return decodeUser(user);
}

export async function getUserByEmail(
  userEmail: string,
  confirmKey?: Nullable<string>,
  culture?: string,
) {
  const user = await call<TUser>(
    peopleProfilesApi.getProfileByEmail(
      { email: userEmail, culture: culture || undefined },
      confirmOptions(confirmKey),
    ),
  );

  return decodeUser(user);
}

export async function checkUserExists(
  userEmail: string,
  confirmKey?: Nullable<string>,
  culture?: string,
) {
  return call<TUserExistsResponse>(
    peopleProfilesApi.checkUserExistsByEmail(
      { email: userEmail, culture: culture || undefined },
      confirmOptions(confirmKey),
    ),
  );
}

export async function getUserFromConfirm(
  userId: string,
  confirmKey?: Nullable<string>,
) {
  const user = await call<TUser>(
    peopleProfilesApi.getProfileByUserId(
      { userId },
      confirmOptions(confirmKey),
    ),
  );

  return decodeUser(user);
}

export async function getUserById(
  userId: string,
  signal?: AbortSignal,
  options?: Pick<TReqOption, "skipForbidden">,
) {
  const user = await call<TUser>(
    peopleProfilesApi.getProfileByUserId(
      { userId },
      sdkOptions({ signal, ...options }),
    ),
  );

  return decodeUser(user);
}

export async function createUser(data: object, confirmKey?: Nullable<string>) {
  const user = await call<TUser>(
    peopleProfilesApi.addMember(
      { memberRequestDto: { ...data } },
      confirmOptions(confirmKey),
    ),
  );

  return decodeUser(user);
}

export async function inviteUsers({
  invitations,
  ...data
}: {
  invitations: object[];
  culture?: string;
}) {
  return call<TUser[]>(
    peopleProfilesApi.inviteUsers({
      inviteUsersRequestDto: {
        ...data,
        invitations: invitations.map((invitation) => ({ ...invitation })),
      },
    }),
  );
}

export async function resendUserInvites(userIds: string[]) {
  await call(
    peopleProfilesApi.resendUserInvites({
      updateMembersRequestDto: { userIds },
    }),
  );
}

export async function resendInvitesAgain() {
  await call(
    peopleProfilesApi.resendUserInvites({
      updateMembersRequestDto: { userIds: [], resendAll: true },
    }),
  );
}

export async function updateUser<T extends { id: string }>(data: T) {
  const body: object = data;

  const user = await call<TUser>(
    peopleProfilesApi.updateMember({
      userId: data.id,
      updateMemberRequestDto: { ...body },
    }),
  );

  return decodeUser(user);
}

export async function updateUserCulture(id: string, cultureName: string) {
  const user = await call<TUser>(
    peopleProfilesApi.updateMemberCulture({
      userId: id,
      updateMemberCultureRequest: { cultureName },
    }),
  );

  return decodeUser(user);
}

export async function changeTheme(key: ThemeKeys, pluginTheme?: string) {
  return call<TChangeTheme>(
    themeApi.changePortalTheme({
      darkThemeSettingsRequestDto: {
        theme: toSdkTheme(key),
        ...{ pluginTheme },
      },
    }),
  );
}

export function deleteSelf(key?: Nullable<string>) {
  return call(peopleProfilesApi.deleteProfile(confirmOptions(key)));
}

export async function deleteUser(userId: string) {
  await call(peopleProfilesApi.deleteMember({ userId }));
}

export function deleteUsers(userIds: string[]) {
  return call<TUser[]>(
    peopleProfilesApi.removeUsers({ updateMembersRequestDto: { userIds } }),
  );
}
