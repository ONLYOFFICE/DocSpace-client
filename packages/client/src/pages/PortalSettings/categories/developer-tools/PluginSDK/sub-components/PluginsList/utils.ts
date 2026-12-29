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

import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";
import { getBrandName } from "@docspace/shared/constants/brands";
import { EmployeeType } from "@docspace/shared/enums";
import { getUserAvatarRoleByType } from "@docspace/shared/utils/common";
import type { TMemberPlugin } from "@docspace/shared/api/plugins/types";
import type { TTranslation } from "@docspace/shared/types";

import { getPluginErrorText } from "SRC_DIR/helpers/plugins/errors";
import { getShadowedNote } from "SRC_DIR/helpers/plugins/personal";
import type { TPluginRow } from "SRC_DIR/helpers/plugins/rows";
import { getPluginHash, getPluginUrl } from "SRC_DIR/helpers/plugins/utils";

export type TPluginsSortBy = "name" | "author" | "access" | "modified";

export type TPluginsSort = {
  sortBy: TPluginsSortBy;
  descending: boolean;
};

export const DEFAULT_PLUGINS_SORT: TPluginsSort = {
  sortBy: "name",
  descending: false,
};

export const HIDEABLE_COLUMNS = [
  "Description",
  "Author",
  "Access",
  "Scopes",
  "Modified",
  "Version",
] as const;

export type THideableColumn = (typeof HIDEABLE_COLUMNS)[number];

export const DEFAULT_HIDDEN_COLUMNS: THideableColumn[] = [
  "Description",
  "Scopes",
];

const MEMBER_TYPES: Record<TMemberPlugin["createByType"], EmployeeType> = {
  DocSpaceAdmin: EmployeeType.Admin,
  RoomAdmin: EmployeeType.RoomAdmin,
  User: EmployeeType.User,
  Guest: EmployeeType.Guest,
};

export const getAuthorAvatarRole = (
  row: Pick<TPluginRow, "createByType" | "createByIsOwner">,
) =>
  row.createByType
    ? getUserAvatarRoleByType(
        row.createByIsOwner
          ? EmployeeType.Owner
          : (MEMBER_TYPES[row.createByType] ?? EmployeeType.Guest),
      )
    : undefined;

export const getAuthorName = (row: Pick<TPluginRow, "system" | "createBy">) =>
  row.system
    ? getBrandName("OrganizationName")
    : Encoder.htmlDecode(row.createBy?.displayName ?? "");

export const isOwnPluginRow = (
  row: Pick<TPluginRow, "system" | "createBy">,
  userId?: string,
) => !row.system && row.createBy?.id === userId;

export const getPluginAccessName = (
  t: TTranslation,
  row: Pick<TPluginRow, "owner">,
) =>
  row.owner === "workspace"
    ? t("WebPlugins:AccessWorkspace")
    : t("WebPlugins:AccessPersonal");

export const getPluginRowDetails = (
  t: TTranslation,
  row: Pick<TPluginRow, "system" | "createBy" | "owner" | "version">,
  isMe: boolean,
) => {
  const authorName = getAuthorName(row);

  return [
    isMe ? `${authorName} (${t("Common:MeLabel")})` : authorName,
    getPluginAccessName(t, row),
    row.version,
  ]
    .filter(Boolean)
    .join(" | ");
};

export const getHomePageUrl = (homePage?: string) => {
  try {
    const url = new URL(homePage ?? "");

    return url.protocol === "http:" || url.protocol === "https:"
      ? homePage
      : null;
  } catch {
    return null;
  }
};

export const getPluginRowTestId = (
  row: Pick<TPluginRow, "owner" | "name" | "createBy">,
) => {
  if (row.owner === "member") return `user_plugin_${row.createBy?.id}_${row.name}`;

  return row.owner === "me" ? `personal_plugin_${row.name}` : `plugin_${row.name}`;
};

export const getPluginImageUrl = (
  row: Pick<TPluginRow, "owner" | "image" | "url" | "version">,
) =>
  row.owner !== "member" && row.image && row.url
    ? getPluginUrl(row.url, `/assets/${row.image}?hash=${getPluginHash(row)}`)
    : null;

export type TPluginRowNote = {
  kind: "load" | "init" | "shadowed" | "notLoaded";
  title: string;
  text: string;
};

export const getPluginRowNote = (
  t: TTranslation,
  row: Pick<TPluginRow, "plugin" | "shadowedBy" | "isNotLoaded">,
): TPluginRowNote | null => {
  const { loadError, initError } = row.plugin ?? {};

  if (loadError)
    return {
      kind: "load",
      title: t("WebPlugins:PluginLoadFailed"),
      text: getPluginErrorText(t, loadError),
    };

  if (initError)
    return {
      kind: "init",
      title: t("WebPlugins:PluginInitFailed"),
      text: getPluginErrorText(t, initError),
    };

  if (row.shadowedBy)
    return {
      kind: "shadowed",
      title: t("WebPlugins:PluginNotInUse"),
      text: getShadowedNote(t, row.shadowedBy),
    };

  if (row.isNotLoaded)
    return {
      kind: "notLoaded",
      title: t("WebPlugins:PluginNotLoaded"),
      text: t("WebPlugins:PersonalPluginNotLoaded"),
    };

  return null;
};

export const sortPluginRows = (
  rows: TPluginRow[],
  { sortBy, descending }: TPluginsSort,
  language: string,
) => {
  const collator = new Intl.Collator(language, {
    sensitivity: "base",
    numeric: true,
  });

  const modified = (row: TPluginRow) => new Date(row.createOn ?? 0).getTime() || 0;

  const byName = (a: TPluginRow, b: TPluginRow) =>
    collator.compare(a.title, b.title);
  const byAuthor = (a: TPluginRow, b: TPluginRow) =>
    collator.compare(getAuthorName(a), getAuthorName(b));
  const byAccess = (a: TPluginRow, b: TPluginRow) =>
    Number(a.owner !== "workspace") - Number(b.owner !== "workspace");

  const compare = {
    name: (a: TPluginRow, b: TPluginRow) => byName(a, b) || byAuthor(a, b),
    author: (a: TPluginRow, b: TPluginRow) => byAuthor(a, b) || byName(a, b),
    access: (a: TPluginRow, b: TPluginRow) =>
      byAccess(a, b) || byName(a, b) || byAuthor(a, b),
    modified: (a: TPluginRow, b: TPluginRow) =>
      modified(a) - modified(b) || byName(a, b),
  }[sortBy];

  return [...rows].sort((a, b) => (descending ? compare(b, a) : compare(a, b)));
};

export const readHiddenColumns = (storageName: string): THideableColumn[] => {
  try {
    const value = localStorage.getItem(storageName);

    if (value === null) return DEFAULT_HIDDEN_COLUMNS;

    const stored: unknown = JSON.parse(value);

    return Array.isArray(stored)
      ? HIDEABLE_COLUMNS.filter((key) => stored.includes(key))
      : DEFAULT_HIDDEN_COLUMNS;
  } catch {
    return DEFAULT_HIDDEN_COLUMNS;
  }
};

export const saveHiddenColumns = (
  storageName: string,
  hidden: THideableColumn[],
) => {
  try {
    localStorage.setItem(storageName, JSON.stringify(hidden));
    return true;
  } catch {
    return false;
  }
};
