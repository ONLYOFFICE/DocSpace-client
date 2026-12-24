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

import axios from "axios";
import { SSOApi } from "@onlyoffice/docspace-api-sdk";

import { call, createSdkApi } from "../sdk";
import type { TGetSsoSettings } from "./types";

const ssoApi = createSdkApi(SSOApi);

export async function getCurrentSsoSettings(signal?: AbortSignal) {
  return call<TGetSsoSettings>(ssoApi.getSsoSettingsV2({ signal }));
}

export function submitSsoForm({
  serializeSettings,
}: {
  serializeSettings: string;
}) {
  return call<TGetSsoSettings>(
    ssoApi.saveSsoSettingsV2({ ssoSettingsRequestDto: { serializeSettings } }),
  );
}

export function resetSsoForm() {
  return call<TGetSsoSettings>(ssoApi.resetSsoSettingsV2());
}

export function loadXmlMetadata(data: object) {
  return axios.post("/sso/loadmetadata", data);
}

export function uploadXmlMetadata(data: object) {
  return axios.post("/sso/uploadmetadata", data);
}

export function validateCerts(data: object) {
  return axios.post("/sso/validatecerts", data);
}

export function generateCerts() {
  return axios.get("/sso/generatecert");
}

export function getMetadata() {
  return axios.get("/sso/metadata");
}
