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

import { describe, it, expect } from "vitest";

import { FolderType } from "@docspace/shared/enums";

import {
  canRoomHaveBadges,
  getBadgeLabel,
  getRoomBadges,
} from "SRC_DIR/helpers/plugins/itemBadges";
import type { IItemBadgeItemClient } from "SRC_DIR/helpers/plugins/types";

const meeting = { icon: "camera.svg", label: 3, tooltip: "Meeting is running" };
const approval = { icon: "check.svg", tooltip: "Waiting for approval" };

const item = (
  pluginName: string,
  rooms: unknown,
): IItemBadgeItemClient =>
  ({ key: `${pluginName}-item`, pluginName, rooms }) as IItemBadgeItemClient;

describe("getRoomBadges", () => {
  it("collects the badges of one room and keeps the order of the items", () => {
    const items = [
      item("approvals", { 12: approval }),
      item("meet", { 12: meeting, 15: meeting }),
    ];

    expect(getRoomBadges(items, 12)).toEqual([
      { key: "approvals-item", pluginName: "approvals", badge: approval },
      { key: "meet-item", pluginName: "meet", badge: meeting },
    ]);
    expect(getRoomBadges(items, "15")).toHaveLength(1);
    expect(getRoomBadges(items, 99)).toEqual([]);
  });

  it("leaves out what cannot be drawn", () => {
    const items = [
      item("no-rooms", undefined),
      item("empty", { 12: null }),
      item("no-icon", { 12: { tooltip: "No icon" } }),
      item("no-tooltip", { 12: { icon: "camera.svg" } }),
      item("blank-icon", { 12: { ...meeting, icon: "" } }),
      item("blank-tooltip", { 12: { ...meeting, tooltip: " " } }),
      item("map", new Map([[12, meeting]])),
    ];

    expect(getRoomBadges(items, 12)).toEqual([]);
  });

  it("hands over the badge itself, so its callback keeps its this", () => {
    const badge = {
      ...meeting,
      onClick() {
        return this === badge ? undefined : Promise.reject(new Error("this"));
      },
    };

    expect(getRoomBadges([item("meet", { 12: badge })], 12)[0].badge).toBe(
      badge,
    );
  });
});

describe("getBadgeLabel", () => {
  it.each([
    [3, "3"],
    [0, "0"],
    ["Live", "Live"],
  ])("shows %j", (label, text) => {
    expect(getBadgeLabel(label)).toBe(text);
  });

  it.each([undefined, null, "", " ", Number.NaN, false, {}, Object.create(null)])(
    "shows no label for a value that is not a text or a number (case %#)",
    (label) => {
      expect(getBadgeLabel(label)).toBeUndefined();
    },
  );
});

describe("canRoomHaveBadges", () => {
  it("allows a room of the Rooms section only when it is not private", () => {
    const rootFolderType = FolderType.Rooms;

    expect(canRoomHaveBadges({ private: false, rootFolderType })).toBe(true);
    expect(canRoomHaveBadges({ private: true, rootFolderType })).toBe(false);
  });

  it.each([FolderType.Archive, FolderType.RoomTemplates, FolderType.AiHub])(
    "refuses a room of the root folder %s",
    (rootFolderType) => {
      expect(canRoomHaveBadges({ private: false, rootFolderType })).toBe(false);
    },
  );
});
