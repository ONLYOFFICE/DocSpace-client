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
  BackupApi,
  BackupPeriod,
  BackupStorageType,
} from "@onlyoffice/docspace-api-sdk";

import type { Nullable } from "../../types";
import { request } from "../client";
import { call, createSdkApi, requireEnum } from "../sdk";
import type {
  TBackupHistory,
  TBackupProgress,
  TBackupSchedule,
  TBackupStorageParam,
  TRestoreProgress,
} from "./types";

const backupApi = createSdkApi(BackupApi);

export async function startBackup(
  storageType: string,
  storageParams: Nullable<TBackupStorageParam[]>,
  dump = false,
) {
  return call(
    backupApi.startBackup({
      startBackupRequestDto: {
        storageType: requireEnum(BackupStorageType, storageType),
        storageParams,
        dump,
      },
    }),
  );
}

export function getBackupProgress(dump = false, signal?: AbortSignal) {
  return call<TBackupProgress | undefined>(
    backupApi.getBackupProgress({ dump }, { signal }),
  );
}

export function getBackupSchedule(dump = false, signal?: AbortSignal) {
  return call<TBackupSchedule>(
    backupApi.getBackupSchedule({ dump }, { signal }),
  );
}

export async function createBackupSchedule(
  storageType: string,
  storageParams: Nullable<TBackupStorageParam[]>,
  backupsStored: string,
  period: string,
  hour: string,
  day: Nullable<string> = null,
  dump = false,
) {
  return call(
    backupApi.createBackupSchedule({
      createBackupScheduleRequestDto: {
        storageType: requireEnum(BackupStorageType, storageType),
        storageParams,
        backupsStored: Number(backupsStored),
        cronParams: {
          period: requireEnum(BackupPeriod, period),
          hour: Number(hour),
          day: day ? Number(day) : null,
        },
        dump,
      },
    }),
  );
}

export function deleteBackupSchedule(dump = false) {
  return call(backupApi.deleteBackupSchedule({ dump }));
}

export function getBackupHistory(dump = false) {
  return call<TBackupHistory[]>(backupApi.getBackupHistory({ dump }));
}

export function deleteBackupHistory(dump = false) {
  return call(backupApi.deleteBackupHistory({ dump }));
}

export function deleteBackup(id: string) {
  return call(backupApi.deleteBackup({ id }));
}

export async function startRestore(
  backupId: string,
  storageType: string,
  storageParams: Nullable<TBackupStorageParam[]>,
  notify: boolean,
  dump = false,
) {
  return call(
    backupApi.startBackupRestore({
      startBackupRestoreRequestDto: {
        backupId,
        storageType: requireEnum(BackupStorageType, storageType),
        storageParams,
        notify,
        dump,
      },
    }),
  );
}

export async function getRestoreProgress() {
  return call<TRestoreProgress>(backupApi.getRestoreProgress());
}

export function enableRestore() {
  return request({ method: "get", url: "/portal/enablerestore" });
}

export function enableAutoBackup() {
  return request({ method: "get", url: "/portal/enableAutoBackup" });
}
