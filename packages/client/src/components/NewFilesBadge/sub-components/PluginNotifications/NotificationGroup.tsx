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

import { useState } from "react";
import classNames from "classnames";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import { MoreItemsLink } from "../MoreItemsLink";
import panelStyles from "../../new-files-panel.module.scss";

import { sortByDate } from "./notifications.helpers";
import type {
  NotificationGroupProps,
  NotificationGroupRowsProps,
} from "./PluginNotifications.types";

import { NotificationLoaderRows } from "./NotificationLoader";
import { NotificationPlaceholder } from "./NotificationPlaceholder";
import { NotificationRow } from "./NotificationRow";

import styles from "./PluginNotifications.module.scss";

const SHORT_LIST_LENGTH = 3;

const NotificationGroupRows = ({
  count,
  notifications,
  ...rowProps
}: NotificationGroupRowsProps) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!notifications)
    return (
      <NotificationLoaderRows
        count={Math.min(count, SHORT_LIST_LENGTH)}
        hasMore={count > SHORT_LIST_LENGTH}
      />
    );

  if (notifications.length === 0) return <NotificationPlaceholder />;

  const sorted = sortByDate(notifications);
  const shown = isExpanded ? sorted : sorted.slice(0, SHORT_LIST_LENGTH);
  const hiddenCount = sorted.length - shown.length;

  return (
    <div className={styles.rows}>
      {shown.map((notification) => (
        <NotificationRow
          {...rowProps}
          key={notification.id}
          notification={notification}
        />
      ))}
      {hiddenCount > 0 ? (
        <MoreItemsLink
          count={hiddenCount}
          onClick={() => setIsExpanded(true)}
        />
      ) : null}
    </div>
  );
};

export const NotificationGroup = ({
  label,
  isFirst,
  ...rowsProps
}: NotificationGroupProps) => (
  <section
    className={classNames(panelStyles.item, styles.group, {
      [panelStyles.isFirst]: isFirst,
    })}
    aria-label={label}
    data-testid="plugin_notifications_group"
  >
    <Text
      className="date-item"
      fontSize="14px"
      lineHeight="16px"
      fontWeight={600}
      truncate
    >
      {label}
    </Text>
    <NotificationGroupRows {...rowsProps} />
  </section>
);
