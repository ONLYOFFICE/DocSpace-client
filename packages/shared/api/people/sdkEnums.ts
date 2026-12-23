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
  AccountLoginType as SdkAccountLoginType,
  AccountSearchArea,
  DarkThemeSettingsType,
  EmployeeStatus as SdkEmployeeStatus,
  EmployeeType as SdkEmployeeType,
  Payments,
  QuotaFilter,
  SearchUsersByExtendedFilterEmployeeTypesEnum,
} from "@onlyoffice/docspace-api-sdk";

import { EmployeeType, ThemeKeys } from "../../enums";

export type TAssignableEmployeeType = Exclude<EmployeeType, EmployeeType.Owner>;

const EMPLOYEE_TYPES = {
  [EmployeeType.RoomAdmin]: SdkEmployeeType.RoomAdmin,
  [EmployeeType.Guest]: SdkEmployeeType.Guest,
  [EmployeeType.Admin]: SdkEmployeeType.DocSpaceAdmin,
  [EmployeeType.User]: SdkEmployeeType.User,
};

const THEMES = {
  [ThemeKeys.Base]: DarkThemeSettingsType.Base,
  [ThemeKeys.BaseStr]: DarkThemeSettingsType.Base,
  [ThemeKeys.Dark]: DarkThemeSettingsType.Dark,
  [ThemeKeys.DarkStr]: DarkThemeSettingsType.Dark,
  [ThemeKeys.System]: DarkThemeSettingsType.System,
  [ThemeKeys.SystemStr]: DarkThemeSettingsType.System,
};

const pick = <T>(values: Record<string, T>, wanted: unknown): T | undefined => {
  const key = String(wanted).toLowerCase();

  return Object.entries(values).find(
    ([name, value]) =>
      name.toLowerCase() === key || String(value).toLowerCase() === key,
  )?.[1];
};

const pickEach = <T>(values: Record<string, T>, wanted: unknown[]): T[] =>
  wanted.flatMap((item) => pick(values, item) ?? []);

export const toSdkEmployeeType = (type: TAssignableEmployeeType) =>
  EMPLOYEE_TYPES[type];

export const toSdkTheme = (theme: ThemeKeys) => THEMES[theme];

export const pickEmployeeType = (type: unknown) => pick(EMPLOYEE_TYPES, type);

export const pickEmployeeTypes = (types: unknown[]) =>
  pickEach(EMPLOYEE_TYPES, types);

export const pickEmployeeTypeNumbers = (types: unknown[]) =>
  pickEach(SearchUsersByExtendedFilterEmployeeTypesEnum, types);

export const pickEmployeeStatus = (status: unknown) =>
  pick(SdkEmployeeStatus, status);

export const pickPayments = (payments: unknown) => pick(Payments, payments);

export const pickAccountLoginType = (type: unknown) =>
  pick(SdkAccountLoginType, type);

export const pickQuotaFilter = (filter: unknown) => pick(QuotaFilter, filter);

export const pickArea = (area: unknown) => pick(AccountSearchArea, area);
