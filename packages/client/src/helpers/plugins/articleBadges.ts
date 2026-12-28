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

import type { IArticleBadgeItemClient } from "./types";

export type ArticleBadgeSection = IArticleBadgeItemClient["section"];

export const getSectionBadgeItems = (
  items: IArticleBadgeItemClient[],
  section: ArticleBadgeSection,
) => items.filter((item) => item.section === section && item.count > 0);

/**
 * The plugins' messages about one room, for the badge on its row: `rooms` of an item gives the number and the panel
 * lists only the messages with this `roomId`. The plugin's Mark as read answers for all of its messages, so a room's
 * panel goes without it.
 */
export const getRoomBadgeItems = (
  items: IArticleBadgeItemClient[],
  roomId: string | number,
): IArticleBadgeItemClient[] =>
  items.flatMap((item) => {
    const count = Number(item.rooms?.[roomId]);
    if (!(count > 0)) return [];

    return {
      ...item,
      count,
      notifications: {
        onLoad: async () => {
          const { notifications } = await item.notifications.onLoad();

          return {
            notifications: [...notifications].filter(
              (notification) => String(notification.roomId) === String(roomId),
            ),
          };
        },
      },
    };
  });

export const sumBadgeCounts = (items: IArticleBadgeItemClient[]) =>
  items.reduce((sum, { count }) => sum + Number(count), 0);
