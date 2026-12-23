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

import { Portal } from "@onlyoffice/apps-ui-kit/components/portal";

import PluginDefaultLogoUrl from "PUBLIC_DIR/images/plugin.default-logo.png";

import { PluginErrorBoundary } from "SRC_DIR/components/plugins/PluginErrorBoundary";
import type { INotificationCardClient } from "SRC_DIR/helpers/plugins/types";
import { useStore } from "SRC_DIR/store/useStore";

import {
  MAX_VISIBLE_CARDS,
  publishCardsHeight,
} from "./PluginNotificationCards.utils";
import { NotificationCard } from "./sub-components/NotificationCard";
import { useCardCallback } from "./useCardCallback";

import styles from "./PluginNotificationCards.module.scss";

export const PluginNotificationCards = observer(() => {
  const {
    notificationCardsArray,
    closeNotificationCard,
    getPluginIconUrl,
    getPluginImageUrl,
  } = useStore("pluginStore");
  const closeCard = useCardCallback();

  const getIconUrl = ({ pluginName, icon }: INotificationCardClient) =>
    (icon ? getPluginIconUrl(pluginName, icon) : getPluginImageUrl(pluginName)) ||
    PluginDefaultLogoUrl;

  const cards = (
    <div ref={publishCardsHeight} className={styles.cards} aria-live="polite">
      {notificationCardsArray.map((card, index) => (
        <PluginErrorBoundary
          key={`${card.pluginName}_${card.id}`}
          pluginName={card.pluginName}
          onError={() => closeNotificationCard(card.pluginName, card.id)}
        >
          <NotificationCard
            card={card}
            hidden={index >= MAX_VISIBLE_CARDS}
            icon={<img src={getIconUrl(card)} alt="" />}
            onClose={(callback) => closeCard(card, callback)}
          />
        </PluginErrorBoundary>
      ))}
    </div>
  );

  return (
    <Portal element={cards} appendTo={document.getElementById("root")} visible />
  );
});
