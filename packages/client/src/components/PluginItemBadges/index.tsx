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

import { observer } from "mobx-react";

import { getRoomBadges } from "SRC_DIR/helpers/plugins/itemBadges";
import { useStore } from "SRC_DIR/store/useStore";

import { ItemBadge } from "./sub-components/ItemBadge";
import { MoreItemBadges } from "./sub-components/MoreItemBadges";
import { useItemBadges } from "./useItemBadges";

import styles from "./PluginItemBadges.module.scss";

type PluginItemBadgesProps = {
  roomId: number | string;
  isTile: boolean;
};

const PluginItemBadges = observer(
  ({ roomId, isTile }: PluginItemBadgesProps) => {
    const { itemBadgeItemsList } = useStore("pluginStore");
    const [badge, ...hiddenBadges] = useItemBadges(
      getRoomBadges(itemBadgeItemsList, roomId),
    );

    if (!badge) return null;

    return (
      <div
        className={styles.badges}
        onDoubleClick={(e) => e.stopPropagation()}
        data-testid="plugin_item_badges"
      >
        <ItemBadge
          badge={badge}
          withLabel={!isTile || badge.isNumericLabel}
        />
        {hiddenBadges.length > 0 ? (
          <MoreItemBadges badges={hiddenBadges} />
        ) : null}
      </div>
    );
  },
);

export default PluginItemBadges;
