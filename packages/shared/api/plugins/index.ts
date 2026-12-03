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

import { request } from "../client";
import { TAPIPlugin, TMemberPlugin } from "./types";

const personalQuery = (personal?: boolean) =>
  personal ? "?personal=true" : "";

export const getPlugins = async (
  enabled: null | boolean,
) => {
  const url = enabled
    ? `/settings/webplugins?enabled=${enabled}`
    : `/settings/webplugins`;

  const res = (await request({
    method: "GET",
    url,
  })) as TAPIPlugin[];

  return res;
};

export const getPersonalPlugins = async () => {
  const res = (await request({
    method: "GET",
    url: `/settings/webplugins${personalQuery(true)}`,
  })) as TAPIPlugin[];

  return res;
};

export const addPlugin = async (data: FormData, personal?: boolean) => {
  const res = (await request({
    method: "POST",
    url: `/settings/webplugins${personalQuery(personal)}`,
    data,
  })) as TAPIPlugin;

  return res;
};

export const getPlugin = async (name: string) => {
  return (await request({
    method: "GET",
    url: `/settings/webplugins/${name}`,
  })) as TAPIPlugin;
};

export const updatePlugin = async (
  name: string,
  enabled: boolean,
  settings: unknown = "",
  personal?: boolean,
) => {
  return request({
    method: "PUT",
    url: `/settings/webplugins/${name}${personalQuery(personal)}`,
    data: { enabled, settings },
  });
};

export const deletePlugin = async (name: string, personal?: boolean) => {
  return request({
    method: "DELETE",
    url: `/settings/webplugins/${name}${personalQuery(personal)}`,
  });
};

const MEMBERS_PLUGINS_PAGE_SIZE = 100;

export const MEMBERS_PLUGINS_MAX_PAGES = 1000;

export const getMembersPlugins = async () => {
  const plugins = new Map<string, TMemberPlugin>();
  let read = 0;
  let total = Number.POSITIVE_INFINITY;

  for (
    let pages = 0;
    read < total && pages < MEMBERS_PLUGINS_MAX_PAGES;
    pages += 1
  ) {
    const page = (await request({
      method: "GET",
      url: `/settings/personalwebplugins/plugins`,
      params: { startIndex: read, count: MEMBERS_PLUGINS_PAGE_SIZE },
    })) as { items: TMemberPlugin[]; total: number };

    if (!page.items.length) break;

    for (const plugin of page.items)
      plugins.set(`${plugin.createBy?.id}:${plugin.name}`, plugin);

    read += page.items.length;
    total = page.total;
  }

  return [...plugins.values()];
};

export const updateMemberPlugin = async (
  userId: string,
  name: string,
  enabled: boolean,
) => {
  return request({
    method: "PUT",
    url: `/settings/personalwebplugins/plugins/${userId}/${name}`,
    data: { enabled },
  }) as Promise<TMemberPlugin>;
};

export const deleteMemberPlugin = async (userId: string, name: string) => {
  return request({
    method: "DELETE",
    url: `/settings/personalwebplugins/plugins/${userId}/${name}`,
  });
};
