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
  isFile as isFileUtil,
  isFolder as isFolderUtil,
  isRoom as isRoomUtil,
} from "@docspace/shared/utils/typeGuards";
import {
  getPluginGroupOptions,
  getPluginOptions,
} from "SRC_DIR/helpers/plugins/contextMenu";
import type { IContextMenuItemClient } from "SRC_DIR/helpers/plugins/types";
import type { TContextItem, TContextOption } from "./helpers";
import type ContextOptionsStore from "../ContextOptionsStore";
import type { TSelectionItem } from "./types";

type TPluginGroupItem = {
  id: number | string;
  itemType: "file" | "folder" | "room";
};

// the original .js returns undefined for unknown
// entries and passes it through to onGroupClick — the cast below
// keeps that behavior.
const resolveItemType = (
  item: TSelectionItem,
): "file" | "folder" | "room" | undefined => {
  if (isFileUtil(item)) return "file";
  if (isFolderUtil(item)) return "folder";
  if (isRoomUtil(item)) return "room";
};

const getContextMenuItems = (self: ContextOptionsStore) =>
  self.settingsStore.enablePlugins
    ? (self.pluginStore.contextMenuItemsList ?? []).map(({ value }) => value)
    : [];

const runOnFiles = async (
  self: ContextOptionsStore,
  { withActiveItem }: IContextMenuItemClient,
  ids: TSelectionItem["id"][],
  run: () => unknown,
) => {
  if (!withActiveItem) {
    run();
    return;
  }

  const { setActiveFiles } = self.filesStore;

  setActiveFiles(ids);

  await run();

  setActiveFiles([]);
};

export const onMultiLoadPluginsImpl = (
self: ContextOptionsStore,items: TSelectionItem[]
): TContextOption[]=> {
  self.setLoaderTimer(true);

  const groupItems = items.map((item) => ({
    id: item.id,
    itemType: resolveItemType(item),
  })) as TPluginGroupItem[];

  // the original .js called onGroupClick without a
  // presence check — the non-null assertion keeps that behavior.
  const pluginItems = getPluginGroupOptions(
    getContextMenuItems(self),
    (key) => items.every(({ contextOptions }) => contextOptions.includes(key)),
    (value) =>
      runOnFiles(
        self,
        value,
        items.map((item) => item.id),
        () => value.onGroupClick!(groupItems),
      ),
  );

  self.setLoaderTimer(false);

  return pluginItems;
};


export const onLoadPluginsImpl = (
self: ContextOptionsStore,item: TContextItem
): TContextOption[]=> {
  // callers always pass an item enriched with
  // contextOptions (see getFilesContextOptions) — the cast keeps the
  // original unchecked access.
  const { contextOptions } = item as TSelectionItem;

  self.setLoaderTimer(true);

  // the original .js called onClick without a
  // presence check — the non-null assertion keeps that behavior.
  const pluginItems = getPluginOptions(
    getContextMenuItems(self),
    (key) => contextOptions.includes(key),
    (value) =>
      runOnFiles(self, value, [item.id], () => value.onClick!(item.id)),
  );

  self.setLoaderTimer(false);

  return pluginItems;
};
