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

import type {
  TAPIPlugin,
  TMemberPlugin,
} from "@docspace/shared/api/plugins/types";

import { PluginScopes } from "./enums";
import { getLocalizedText } from "./locale";
import {
  clashesWith,
  getPersonalPluginRows,
  type TShadowingPlugin,
} from "./personal";
import type { TPlugin } from "./types";

export type TPluginOwner = "workspace" | "me" | "member";

export type TPluginRow = {
  key: string;
  owner: TPluginOwner;
  name: string;
  title: string;
  description: string;
  version: string;
  compatible: boolean;
  image: string;
  url: string;
  system: boolean;
  author: string;
  homePage: string;
  scopes: string[];
  createBy?: TAPIPlugin["createBy"];
  createByType?: TMemberPlugin["createByType"];
  createByIsOwner?: boolean;
  createOn?: Date;
  enabled: boolean;
  cspDomains?: string;
  plugin?: TPlugin;
  shadowedBy?: TShadowingPlugin;
  isNotLoaded: boolean;
};

export type TPluginRowsSource = {
  loaded: TPlugin[];
  withWorkspace: boolean;
  own: TAPIPlugin[];
  members: TMemberPlugin[];
  reloadRequired: string[];
  userId?: string;
  language: string;
  isCompatible: (minDocSpaceVersion?: string) => boolean;
};

export type TPluginRowRights = {
  isAdmin: boolean;
  canDeleteWorkspace: boolean;
  canDeleteSystem: boolean;
};

const toScopes = (scopes: string | string[] = []) =>
  (Array.isArray(scopes) ? scopes : scopes.split(","))
    .map((scope) => scope.trim())
    .filter(Boolean);

const toCreateOn = (createOn?: Date) =>
  createOn && new Date(createOn).getTime() > 0 ? createOn : undefined;

const fromLoaded = (
  plugin: TPlugin,
  owner: TPluginOwner,
  isNotLoaded = false,
): TPluginRow => ({
  key: `${owner}:${plugin.name}`,
  owner,
  name: plugin.name,
  title: plugin.nameLocale || plugin.name,
  description: plugin.descriptionLocale,
  version: plugin.version,
  compatible: plugin.compatible,
  image: plugin.image,
  url: plugin.url,
  system: plugin.system,
  author: plugin.author,
  homePage: plugin.homePage,
  scopes: toScopes(plugin.scopes),
  createBy: plugin.createBy,
  createOn: toCreateOn(plugin.createOn),
  enabled: plugin.enabled,
  cspDomains: plugin.cspDomains,
  plugin,
  isNotLoaded,
});

const fromApi = (
  plugin: TAPIPlugin,
  owner: TPluginOwner,
  { language, isCompatible }: TPluginRowsSource,
): TPluginRow => ({
  key:
    owner === "member"
      ? `member:${plugin.createBy?.id}:${plugin.name}`
      : `${owner}:${plugin.name}`,
  owner,
  name: plugin.name,
  title: getLocalizedText(plugin.nameLocale, language, plugin.name),
  description: getLocalizedText(
    plugin.descriptionLocale,
    language,
    plugin.description,
  ),
  version: plugin.version,
  compatible: isCompatible(plugin.minDocSpaceVersion),
  image: plugin.image,
  url: plugin.url,
  system: plugin.system,
  author: plugin.author,
  homePage: plugin.homePage,
  scopes: toScopes(plugin.scopes),
  createBy: plugin.createBy,
  createOn: toCreateOn(plugin.createOn),
  enabled: plugin.enabled,
  cspDomains: plugin.cspDomains,
  isNotLoaded: false,
});

export const getPluginRows = (source: TPluginRowsSource): TPluginRow[] => {
  const { loaded, withWorkspace, own, members, reloadRequired, userId } =
    source;

  const ownRows = getPersonalPluginRows(own, loaded).map(
    ({ own: plugin, loaded: copy, shadowedBy }) =>
      copy
        ? fromLoaded(copy, "me", reloadRequired.includes(copy.name))
        : {
            ...fromApi(plugin, "me", source),
            shadowedBy,
            isNotLoaded: !shadowedBy,
          },
  );

  const unlistedOwn = loaded
    .filter((p) => p.personal && !ownRows.some((row) => row.name === p.name))
    .map((p) => fromLoaded(p, "me", reloadRequired.includes(p.name)));

  const memberRows = members
    .filter((p) => p.createBy?.id !== userId)
    .map((p) => ({
      ...fromApi(p, "member", source),
      createByType: p.createByType,
      createByIsOwner: p.createByIsOwner,
      shadowedBy: loaded.find((w) => !w.personal && clashesWith(p, w)),
    }));

  return [
    ...(withWorkspace ? loaded.filter((p) => !p.personal) : []).map((p) =>
      fromLoaded(p, "workspace"),
    ),
    ...ownRows,
    ...unlistedOwn,
    ...memberRows,
  ];
};

export const isPluginRowChecked = (row: TPluginRow) =>
  row.enabled && !row.shadowedBy;

export const canTogglePluginRow = (
  row: TPluginRow,
  { isAdmin }: Pick<TPluginRowRights, "isAdmin">,
) => {
  if (row.owner === "member") return isAdmin && !row.shadowedBy;
  if (row.plugin?.loadError && !row.enabled) return false;
  if (row.owner === "workspace") return isAdmin;

  return !!row.plugin && !row.shadowedBy;
};

export const hasPluginRowSettings = (
  row: TPluginRow,
  { isAdmin }: Pick<TPluginRowRights, "isAdmin">,
) => {
  if (row.owner === "member" || (row.owner === "workspace" && !isAdmin))
    return false;

  if (!row.plugin || !row.enabled || row.shadowedBy || row.plugin.loadError)
    return false;

  return row.plugin.scopes.includes(PluginScopes.Settings);
};

export const canDeletePluginRow = (
  row: TPluginRow,
  { isAdmin, canDeleteWorkspace, canDeleteSystem }: TPluginRowRights,
) => {
  if (row.owner === "me") return true;
  if (row.owner === "member") return isAdmin;

  return isAdmin && canDeleteWorkspace && (!row.system || canDeleteSystem);
};
