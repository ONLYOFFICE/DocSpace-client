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

import { AuthenticationApi } from "@onlyoffice/docspace-api-sdk";

import type { RecaptchaType } from "../../enums";
import { setWithCredentialsStatus } from "../client";
import { call, createSdkApi, sdkOptions } from "../sdk";
import type { TAuthResult, TConfirmKeyData } from "./types";

const authenticationApi = createSdkApi(AuthenticationApi);

export function login(
  userName: string,
  passwordHash?: string | null,
  password?: string | null,
  session?: boolean,
  recaptchaResponse?: string | null,
  recaptchaType?: RecaptchaType,
  culture?: string,
) {
  return call<TAuthResult>(
    authenticationApi.authenticateMe(
      {
        authRequestDto: {
          userName,
          passwordHash,
          password,
          session,
          recaptchaResponse,
          recaptchaType,
          culture,
        },
      },
      sdkOptions({ skipLogout: true }),
    ),
  );
}

export function thirdPartyLogin(serializedProfile: string, culture?: string) {
  return call<TAuthResult>(
    authenticationApi.authenticateMe(
      { authRequestDto: { serializedProfile, culture } },
      sdkOptions({ skipLogout: true }),
    ),
  );
}

export function logout() {
  return call<string | undefined>(authenticationApi.logout());
}

export function checkConfirmLink(data: object) {
  return call<unknown>(
    authenticationApi.checkConfirm({ checkConfirmRequestDto: { ...data } }),
  );
}

export async function checkIsAuthenticated() {
  const state = await call<boolean>(
    authenticationApi.getIsAuthentificated({ withCredentials: true }),
  );

  setWithCredentialsStatus(state);

  return state;
}

export function loginWithTfaCode(
  userName: string,
  passwordHash: string,
  code: string,
) {
  return call<TAuthResult>(
    authenticationApi.authenticateMeFromBodyWithCode(
      { code, authWithCodeRequestDto: { userName, passwordHash, code } },
      sdkOptions({ skipLogout: true }),
    ),
  );
}

export function loginWithConfirmKey({
  ConfirmData: { Email: email, Key: key, First: first },
}: TConfirmKeyData) {
  return call<TAuthResult>(
    authenticationApi.authenticateMe(
      { authRequestDto: { confirmData: { email, key, first } } },
      sdkOptions({ skipLogout: true }),
    ),
  );
}
