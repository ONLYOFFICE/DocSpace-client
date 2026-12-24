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

import type { Nullable } from "../../types";
import { request } from "../client";

export function getLdapSettings(signal?: AbortSignal) {
  const options = {
    method: "get",
    url: "/settings/ldap",
    signal,
  };

  return request(options);
}

export function saveLdapSettings(settings: object) {
  return request({
    method: "post",
    url: `/settings/ldap`,
    data: settings,
  });
}

export function getLdapStatus() {
  const options = {
    method: "get",
    url: "/settings/ldap/status",
  };

  return request(options);
}

export function getLdapDefaultSettings(signal?: AbortSignal) {
  const options = {
    method: "get",
    url: "/settings/ldap/default",
    signal,
  };

  return request(options);
}

export function syncLdap() {
  const options = {
    method: "get",
    url: "/settings/ldap/sync",
  };

  return request(options);
}

export function saveCronLdap(cron: Nullable<string>) {
  const options = {
    method: "post",
    url: "/settings/ldap/cron",
    data: { Cron: cron },
  };

  return request(options);
}

export function getCronLdap(signal?: AbortSignal) {
  const options = {
    method: "get",
    url: "/settings/ldap/cron",
    signal,
  };

  return request(options);
}
