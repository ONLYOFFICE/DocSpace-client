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

import axios from "axios";

import { request } from "../client";
import type {
  TMigrationData,
  TSendWelcomeEmailData,
  TWorkspaceService,
  TWorkspaceStatusResponse,
} from "./types";

export async function migrationList(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: `/migration/list`,
    signal,
  })) as TWorkspaceService[];
  return res;
}

export function initMigration(name: TWorkspaceService) {
  return request({
    method: "post",
    url: `/migration/init/${name}`,
  });
}

export async function migrationStatus(signal?: AbortSignal) {
  const res = (await request({
    method: "get",
    url: `/migration/status`,
    signal,
  })) as TWorkspaceStatusResponse;
  return res;
}

export function migrateFile(data: TMigrationData) {
  return request({
    method: "post",
    url: `/migration/migrate`,
    data,
  });
}

export function migrationCancel() {
  return request({
    method: "post",
    url: `/migration/cancel`,
  });
}

export function migrationClear() {
  return request({
    method: "post",
    url: `/migration/clear`,
  });
}

export async function migrationLog() {
  const response = await axios.get("/api/2.0/migration/logs");
  if (!response || !response.data) return null;
  return response.data as string;
}

export function migrationFinish(data: TSendWelcomeEmailData) {
  return request({
    method: "post",
    url: `/migration/finish`,
    data,
  });
}
