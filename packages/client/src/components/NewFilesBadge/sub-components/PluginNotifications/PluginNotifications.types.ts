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

import type { ReactNode } from "react";

import type {
  INotification,
  INotificationPanel,
} from "@onlyoffice/docspace-plugin-sdk";

import type { OpenedPanelProps } from "../../NewFilesBadge.types";

export type NotificationSource = {
  key: string;
  pluginName: string;
  label: string;
  notifications: INotificationPanel;
};

export type NotificationAction = NonNullable<INotification["onClick"]>;

export type PluginBadge = {
  label: number | string;
  source: NotificationSource;
  icon: string;
};

export type NotificationPanelProps = OpenedPanelProps & {
  source: NotificationSource;
  icon: string;
};

type NotificationRowBaseProps = {
  fallbackIcon: ReactNode;
  getIconUrl: (icon: string) => string | undefined;
  onAction: (action: NotificationAction) => void;
};

export type NotificationRowProps = NotificationRowBaseProps & {
  notification: INotification;
};

export type NotificationRowsProps = NotificationRowBaseProps & {
  /** Undefined while they load. */
  notifications?: INotification[];
};

export type NotificationListProps = NotificationRowsProps & {
  culture?: string;
};

export type NotificationGroupRowsProps = NotificationRowsProps & {
  /** The plugin's own number of messages, all that is known while they load. */
  count: number;
};

export type NotificationGroupProps = NotificationGroupRowsProps & {
  label: string;
  isFirst: boolean;
};
