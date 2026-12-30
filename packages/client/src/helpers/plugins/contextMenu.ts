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

import type { TContextOption } from "SRC_DIR/store/contextOptionsStore/helpers";

import type { IContextMenuItemClient } from "./types";

type TOnClick = (item: IContextMenuItemClient) => unknown;

const toOption = (
  item: IContextMenuItemClient,
  onClick: TOnClick,
): TContextOption => ({
  key: item.key,
  id: item.key,
  label: item.label,
  icon: item.icon,
  onClick: () => onClick(item),
});

/** The plugin items in the menu of one element. A submenu left without items is not shown. */
export const getPluginOptions = (
  items: IContextMenuItemClient[],
  isShown: (key: string) => boolean,
  onClick: TOnClick,
): TContextOption[] =>
  items.flatMap((item) => {
    if (item.isGroupAction || !isShown(item.key)) return [];

    const option = { ...toOption(item, onClick), placement: item.placement };

    if (!item.items?.length) return [option];

    const nested = getPluginOptions(item.items, isShown, onClick);

    return nested.length ? [{ ...option, items: nested }] : [];
  });

/** The plugin items in the menu of several selected elements, taken out of their submenus. */
export const getPluginGroupOptions = (
  items: IContextMenuItemClient[],
  isShown: (key: string) => boolean,
  onClick: TOnClick,
): TContextOption[] =>
  items
    .flatMap((item) => (item.items?.length ? item.items : [item]))
    .filter((item) => item.isGroupAction && isShown(item.key))
    .map((item) => ({ ...toOption(item, onClick), disabled: false }));
