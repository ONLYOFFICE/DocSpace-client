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

import { useTranslation } from "react-i18next";

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import {
  getBadgeLabel,
  type TRoomBadge,
} from "SRC_DIR/helpers/plugins/itemBadges";
import { useStore } from "SRC_DIR/store/useStore";

import type { ItemBadgeView } from "./PluginItemBadges.types";

export const useItemBadges = (badges: TRoomBadge[]): ItemBadgeView[] => {
  const { t } = useTranslation(["Common"]);
  const { getPluginIconUrl, dispatchMessage } = useStore("pluginStore");

  const runAction = async ({ badge, pluginName }: TRoomBadge) => {
    try {
      const message = await badge.onClick?.();

      if (message) dispatchMessage({ message, pluginName });
    } catch (e) {
      console.error("[Plugins] Item badge callback failed:", e);
      toastr.error(t("Common:SomethingWentWrong"), pluginName);
    }
  };

  return badges.map((roomBadge) => {
    const { key, pluginName, badge } = roomBadge;

    return {
      key,
      iconUrl: getPluginIconUrl(pluginName, badge.icon),
      label: getBadgeLabel(badge.label),
      isNumericLabel: typeof badge.label === "number",
      tooltip: badge.tooltip,
      onClick:
        typeof badge.onClick === "function"
          ? () => void runAction(roomBadge)
          : undefined,
    };
  });
};
