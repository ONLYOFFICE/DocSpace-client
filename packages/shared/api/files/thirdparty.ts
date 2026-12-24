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
  FilesSettingsApi,
  LoginProvider,
  ThirdPartyApi,
  ThirdPartyIntegrationApi,
} from "@onlyoffice/docspace-api-sdk";

import type { Nullable } from "../../types";
import { call, createSdkApi, requireEnum, sdkOptions } from "../sdk";
import type {
  SettingsThirdPartyType,
  TConnectingStorages,
  TFolder,
  TThirdParties,
  TThirdPartyCapabilities,
} from "./types";

type TProviderId = Nullable<number | string>;

const filesSettingsApi = createSdkApi(FilesSettingsApi);
const thirdPartyApi = createSdkApi(ThirdPartyApi);
const thirdPartyIntegrationApi = createSdkApi(ThirdPartyIntegrationApi);

const hasProviderId = (providerId?: TProviderId) =>
  providerId !== undefined && providerId !== null && providerId !== "";

const toProviderId = (providerId?: TProviderId) => {
  const id = hasProviderId(providerId) ? Number(providerId) : Number.NaN;

  if (!Number.isInteger(id)) throw new Error(`Unknown value: ${providerId}`);

  return id;
};

export async function enableThirdParty(val: boolean) {
  return call<boolean>(
    filesSettingsApi.changeAccessToThirdparty({
      settingsRequestDto: { set: val },
    }),
  );
}

export async function getThirdPartyList() {
  return call<TThirdParties>(thirdPartyIntegrationApi.getThirdPartyAccounts());
}

export async function saveThirdParty(
  url: string,
  login: string,
  password: string,
  token: string,
  _isCorporate: boolean,
  customerTitle: string,
  providerKey: string,
  providerId?: TProviderId,
  _isRoomsStorage?: boolean,
) {
  return call<TFolder>(
    thirdPartyIntegrationApi.saveThirdParty(
      {
        thirdPartyRequestDto: {
          url,
          login,
          password,
          token,
          customerTitle,
          providerKey,
          providerId: hasProviderId(providerId)
            ? toProviderId(providerId)
            : undefined,
        },
      },
      sdkOptions({ skipRedirect: true }),
    ),
  );
}

export async function saveSettingsThirdParty(
  url: string,
  login: string,
  password: string,
  token: string,
  _isCorporate: boolean,
  customerTitle: string,
  providerKey: string,
  _providerId?: TProviderId,
) {
  return call<TFolder>(
    thirdPartyIntegrationApi.saveThirdPartyBackup({
      thirdPartyBackupRequestDto: {
        url,
        login,
        password,
        token,
        customerTitle,
        providerKey,
      },
    }),
  );
}

export async function getSettingsThirdParty(signal?: AbortSignal) {
  return call<SettingsThirdPartyType>(
    thirdPartyIntegrationApi.getBackupThirdPartyAccount({ signal }),
  );
}

export async function deleteThirdParty(providerId: number | string) {
  return call<string>(
    thirdPartyIntegrationApi.deleteThirdParty({
      providerId: toProviderId(providerId),
    }),
  );
}

export async function getThirdPartyCapabilities() {
  return call<TThirdPartyCapabilities>(
    thirdPartyIntegrationApi.getCapabilities(),
  );
}

export async function openConnectWindow(service: string) {
  return call<string>(
    thirdPartyApi.getThirdPartyCode({
      provider: requireEnum(LoginProvider, service),
    }),
  );
}

export async function getConnectingStorages(paramsString?: string) {
  const exclude = new URLSearchParams(paramsString).get("excludewebdav");

  return call<TConnectingStorages>(
    thirdPartyIntegrationApi.getAllProviders({
      excludewebdav: exclude === null ? undefined : exclude === "true",
    }),
  );
}
