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

import { describe, expect, it, vi } from "vitest";

import { getRoomBadgeItems } from "../articleBadges";
import type { IArticleBadgeItemClient } from "../types";

const message = (id: string, roomId?: string | number) => ({
  id,
  roomId,
  date: "2026-12-22T09:30:00Z",
  title: id,
});

const item = (
  extra: Partial<IArticleBadgeItemClient> = {},
): IArticleBadgeItemClient => ({
  key: "chats",
  section: "rooms",
  label: "Chats",
  count: 2,
  pluginName: "messenger",
  notifications: {
    onLoad: async () => ({
      notifications: [message("a", 7), message("b", "7"), message("c", 8), message("d")],
    }),
    onMarkAsRead: vi.fn(),
  },
  ...extra,
});

describe("getRoomBadgeItems", () => {
  it("takes the number of the room, whatever the number of the section is", () => {
    const items = [
      item({ rooms: { 7: 5 }, count: 0 }),
      item({ rooms: { 7: 0, 8: 1 } }),
      item(),
    ];

    expect(getRoomBadgeItems(items, 7).map(({ count }) => count)).toEqual([5]);
    expect(getRoomBadgeItems(items, 9)).toEqual([]);
  });

  it("lists the messages of the room only, and leaves Mark as read out", async () => {
    const [{ notifications }] = getRoomBadgeItems([item({ rooms: { 7: 2 } })], 7);
    const loaded = await notifications.onLoad();

    expect(loaded.notifications.map(({ id }) => id)).toEqual(["a", "b"]);
    expect(notifications.onMarkAsRead).toBeUndefined();
  });

  it("lets a failure of the plugin through", async () => {
    const failing = item({
      rooms: { 7: 1 },
      notifications: { onLoad: () => Promise.reject(new Error("offline")) },
    });

    await expect(
      getRoomBadgeItems([failing], 7)[0].notifications.onLoad(),
    ).rejects.toThrow("offline");
  });
});
