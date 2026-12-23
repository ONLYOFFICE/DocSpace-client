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
  EmailApi,
  PasswordApi,
  ThirdPartyAccountsApi,
  UserDataApi,
} from "@onlyoffice/docspace-api-sdk";

import type { RecaptchaType } from "../../enums";
import type { Nullable } from "../../types";
import { call, createSdkApi } from "../sdk";
import { confirmOptions } from "./helpers";
import { pickEmployeeType } from "./sdkEnums";
import type { TSignupAccount, TTaskProgress, TUser } from "./types";

const emailApi = createSdkApi(EmailApi);
const passwordApi = createSdkApi(PasswordApi);
const thirdPartyAccountsApi = createSdkApi(ThirdPartyAccountsApi);
const userDataApi = createSdkApi(UserDataApi);

export function changePassword(
  userId: string,
  passwordHash: string | undefined,
  key?: Nullable<string>,
) {
  return call<TUser>(
    passwordApi.changeUserPassword(
      { userId, changePasswordRequest: { passwordHash } },
      confirmOptions(key),
    ),
  );
}

export function sendInstructionsToChangePassword(
  email: string,
  recaptchaResponse: string | null | undefined = "",
  recaptchaType?: RecaptchaType,
) {
  return call<string>(
    passwordApi.sendUserPassword({
      emailMemberRequestDto: { email, recaptchaResponse, recaptchaType },
    }),
  );
}

export async function changeEmail(
  userId: string,
  email: string,
  encemail: string,
  confirmKey: string,
) {
  return call<TUser>(
    emailApi.changeUserEmail(
      {
        userId,
        changeEmailRequest: encemail ? { encEmail: encemail } : { email },
      },
      confirmOptions(confirmKey),
    ),
  );
}

export function sendInstructionsToChangeEmail(userId: string, email: string) {
  return call<string>(
    emailApi.sendEmailChangeInstructions({
      updateMemberRequestDto: { userId, email },
    }),
  );
}

export function sendInstructionsToDelete() {
  return call<string>(userDataApi.sendInstructionsToDelete());
}

export function linkOAuth(serializedProfile: string) {
  return call(
    thirdPartyAccountsApi.linkThirdPartyAccount({
      linkAccountRequestDto: { serializedProfile },
    }),
  );
}

export function signupOAuth(
  { serializedProfile, key = null, employeeType, culture }: TSignupAccount,
  confirmKey?: Nullable<string>,
) {
  return call<TUser | null>(
    thirdPartyAccountsApi.signupThirdPartyAccount(
      {
        signupAccountRequestDto: {
          serializedProfile,
          key,
          culture,
          employeeType: pickEmployeeType(employeeType),
        },
      },
      confirmOptions(confirmKey),
    ),
  );
}

export function unlinkOAuth(provider: string) {
  return call(thirdPartyAccountsApi.unlinkThirdPartyAccount({ provider }));
}

export async function startEmptyPersonal() {
  return call<TTaskProgress | undefined>(
    userDataApi.startDeletePersonalFolder(),
  );
}

export async function getEmptyPersonalProgress() {
  return call<TTaskProgress | undefined>(
    userDataApi.getDeletePersonalFolderProgress(),
  );
}
