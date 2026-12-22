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

import { useCallback, useState } from "react";
import { observer } from "mobx-react";
import { ReactSVG } from "react-svg";

import { PluginErrorBoundary } from "SRC_DIR/components/plugins/PluginErrorBoundary";
import { useStore } from "SRC_DIR/store/useStore";

import { PanelFrame } from "../PanelFrame";

import { NotificationList } from "./NotificationList";
import type { NotificationPanelProps } from "./PluginNotifications.types";
import { useNotificationGroups } from "./useNotificationGroups";

export const NotificationPanel = observer(
  ({ position, onClose, source, icon }: NotificationPanelProps) => {
    const { culture } = useStore("settingsStore");
    const { getPluginIconUrl } = useStore("pluginStore");
    const [isMarkAsReadRunning, setIsMarkAsReadRunning] = useState(false);

    const {
      groups,
      markAsRead,
      hasMarkAsRead,
      isMarkAsReadReady,
      runAction,
      leaveOut,
    } = useNotificationGroups([source], onClose);

    const onMarkAsRead = useCallback(async () => {
      if (isMarkAsReadRunning) return;

      setIsMarkAsReadRunning(true);
      await markAsRead();
      setIsMarkAsReadRunning(false);

      onClose();
    }, [isMarkAsReadRunning, markAsRead, onClose]);

    return (
      <PanelFrame
        position={position}
        onClose={onClose}
        title={source.label}
        onMarkAsRead={hasMarkAsRead ? onMarkAsRead : undefined}
        isMarkAsReadRunning={isMarkAsReadRunning}
        isMarkAsReadDisabled={!isMarkAsReadReady}
      >
        {groups.map(({ notifications }) => (
          <PluginErrorBoundary
            key={source.key}
            pluginName={source.pluginName}
            onError={() => leaveOut(source)}
          >
            <NotificationList
              notifications={notifications}
              fallbackIcon={<ReactSVG src={icon} />}
              getIconUrl={(name) => getPluginIconUrl(source.pluginName, name)}
              onAction={(action) => runAction(source, action)}
              culture={culture}
            />
          </PluginErrorBoundary>
        ))}
      </PanelFrame>
    );
  },
);
