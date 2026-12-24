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
import { EmployeeType, MigrationApi } from "@onlyoffice/docspace-api-sdk";

import { call, createSdkApi, requireEnum } from "../sdk";
import type {
  TMigrationData,
  TMigrationUser,
  TSendWelcomeEmailData,
  TWorkspaceService,
  TWorkspaceStatusResponse,
} from "./types";

const migrationApi = createSdkApi(MigrationApi);

const toMigratingUser = ({
  key,
  email,
  displayName,
  firstName,
  lastName,
  userType,
  migratingFiles,
  shouldImport,
}: TMigrationUser) => ({
  key,
  email,
  displayName,
  firstName,
  lastName,
  userType: requireEnum(EmployeeType, userType),
  migratingFiles,
  shouldImport,
});

export async function migrationList(signal?: AbortSignal) {
  return call<TWorkspaceService[]>(migrationApi.listMigrations({ signal }));
}

export function initMigration(name: TWorkspaceService) {
  return call(
    migrationApi.uploadAndInitializeMigration({ migratorName: name }),
  );
}

export async function migrationStatus(signal?: AbortSignal) {
  return call<TWorkspaceStatusResponse>(
    migrationApi.getMigrationStatus({ signal }),
  );
}

export async function migrateFile({ users, ...options }: TMigrationData) {
  return call(
    migrationApi.startMigration({
      migrationApiInfo: { ...options, users: users.map(toMigratingUser) },
    }),
  );
}

export function migrationCancel() {
  return call(migrationApi.cancelMigration());
}

export function migrationClear() {
  return call(migrationApi.clearMigration());
}

export async function migrationLog() {
  const response = await axios.get<string>("/api/2.0/migration/logs");
  if (!response || !response.data) return null;
  return response.data;
}

export function migrationFinish({ isSendWelcomeEmail }: TSendWelcomeEmailData) {
  return call(
    migrationApi.finishMigration({ finishDto: { isSendWelcomeEmail } }),
  );
}
