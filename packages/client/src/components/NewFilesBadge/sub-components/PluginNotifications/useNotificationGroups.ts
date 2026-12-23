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

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type {
  INotification,
  INotificationPanel,
} from "@onlyoffice/docspace-plugin-sdk";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { useEventCallback } from "@docspace/shared/hooks/useEventCallback";
import type { Nullable } from "@docspace/shared/types";

import { settleWithin } from "SRC_DIR/helpers/plugins/utils";
import { useStore } from "SRC_DIR/store/useStore";

import type {
  NotificationAction,
  NotificationSource,
} from "./PluginNotifications.types";

const loadNotifications = async (panel: INotificationPanel) => {
  const loaded: INotification[][] = [];

  try {
    await settleWithin(
      (async () => {
        const { notifications } = await panel.onLoad();

        loaded.push([...notifications]);
      })(),
    );
  } catch (e) {
    console.error("[Plugins] Failed to load notifications:", e);
  }

  return loaded[0] ?? null;
};

export const useNotificationGroups = <T extends NotificationSource>(
  sources: T[],
  onClose: VoidFunction,
  hasOtherContent = false,
) => {
  const { t } = useTranslation(["Common"]);
  const pluginStore = useStore("pluginStore");

  const [openedSources] = useState(sources);
  const [loaded, setLoaded] = useState<
    Partial<Record<string, Nullable<INotification[]>>>
  >({});

  const showError = useEventCallback(
    ({ label, pluginName }: NotificationSource) => {
      toastr.error(
        t("Common:SomethingWentWrong"),
        typeof label === "string" ? label : pluginName,
      );
    },
  );

  const leaveOut = useEventCallback((source: NotificationSource) => {
    showError(source);
    setLoaded((prev) => ({ ...prev, [source.key]: null }));
  });

  useEffect(() => {
    let isClosed = false;

    openedSources.forEach(async (source) => {
      const notifications = await loadNotifications(source.notifications);

      if (isClosed) return;

      if (!notifications) {
        leaveOut(source);
        return;
      }

      setLoaded((prev) => ({ ...prev, [source.key]: notifications }));
    });

    return () => {
      isClosed = true;
    };
  }, [openedSources, leaveOut]);

  const groups = openedSources.flatMap((source) => {
    const notifications = loaded[source.key];

    return notifications === null ? [] : [{ source, notifications }];
  });

  const isNothingLeft =
    openedSources.length > 0 && groups.length === 0 && !hasOtherContent;

  useEffect(() => {
    if (isNothingLeft) onClose();
  }, [isNothingLeft, onClose]);

  const runCallback = async (
    source: NotificationSource,
    callback: NotificationAction,
  ) => {
    try {
      const message = await callback();

      if (message)
        pluginStore.dispatchMessage({ message, pluginName: source.pluginName });
    } catch (e) {
      console.error("[Plugins] Notification callback failed:", e);
      showError(source);
    }
  };

  const markable = groups.filter(
    ({ source }) => source.notifications?.onMarkAsRead,
  );
  const loadedMarkable = markable.filter(({ notifications }) => notifications);

  const markSourceAsRead = async (source: NotificationSource) => {
    let isAnswered = false;

    await settleWithin(
      runCallback(source, () => source.notifications.onMarkAsRead?.()).then(
        () => {
          isAnswered = true;
        },
      ),
    );

    if (!isAnswered) showError(source);
  };

  const markAsRead = () =>
    Promise.all(loadedMarkable.map(({ source }) => markSourceAsRead(source)));

  const runAction = (source: NotificationSource, action: NotificationAction) => {
    onClose();
    runCallback(source, action);
  };

  return {
    groups,
    markAsRead,
    hasMarkAsRead: markable.length > 0,
    isMarkAsReadReady: loadedMarkable.length > 0,
    runAction,
    leaveOut,
  };
};
