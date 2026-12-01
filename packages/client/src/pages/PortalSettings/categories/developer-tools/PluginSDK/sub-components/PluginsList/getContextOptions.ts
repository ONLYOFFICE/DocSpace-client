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

import CatalogTrashReactSvgUrl from "PUBLIC_DIR/images/icons/16/catalog.trash.react.svg?url";
import EnableReactSvgUrl from "PUBLIC_DIR/images/enable.react.svg?url";
import DisableReactSvgUrl from "PUBLIC_DIR/images/disable.react.svg?url";
import InfoOutlineReactSvgUrl from "PUBLIC_DIR/images/info.outline.react.svg?url";
import PluginSettingsReactSvgUrl from "PUBLIC_DIR/images/plugin.settings.react.svg?url";

import type { TFunction } from "i18next";

import type { ContextMenuModel } from "@onlyoffice/apps-ui-kit/components/context-menu";

import {
  canDeletePluginRow,
  canTogglePluginRow,
  hasPluginRowSettings,
  isPluginRowChecked,
  type TPluginRow,
  type TPluginRowRights,
} from "SRC_DIR/helpers/plugins/rows";

import type { TPluginRowActions } from "../../PluginSDK.types";

export const getContextOptions = (
  t: TFunction,
  row: TPluginRow,
  rights: TPluginRowRights,
  actions: TPluginRowActions,
): ContextMenuModel[] => {
  const options: ContextMenuModel[] = [];
  const checked = isPluginRowChecked(row);

  if (canTogglePluginRow(row, rights)) {
    options.push({
      key: checked ? "plugin-disable" : "plugin-enable",
      label: checked ? t("Common:Disable") : t("Common:Enable"),
      icon: checked ? DisableReactSvgUrl : EnableReactSvgUrl,
      disabled: actions.isSwitching(row),
      onClick: () => actions.onToggle(row),
    });
  }

  options.push({
    key: "plugin-info",
    label: t("Common:Info"),
    icon: InfoOutlineReactSvgUrl,
    onClick: () => actions.onInfo(row),
  });

  if (hasPluginRowSettings(row, rights)) {
    options.push({
      key: "plugin-settings",
      label: t("Common:Settings"),
      icon: PluginSettingsReactSvgUrl,
      onClick: () => actions.onSettings(row),
    });
  }

  if (canDeletePluginRow(row, rights)) {
    options.push(
      { key: "plugin-separator", isSeparator: true },
      {
        key: "plugin-delete",
        label: t("Common:Delete"),
        icon: CatalogTrashReactSvgUrl,
        onClick: () => actions.onDelete(row),
      },
    );
  }

  return options;
};
