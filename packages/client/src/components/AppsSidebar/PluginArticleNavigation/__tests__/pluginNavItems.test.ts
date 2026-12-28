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

vi.mock("SRC_DIR/components/NewFilesBadge", () => ({
  default: () => null,
}));

import { Section } from "SRC_DIR/helpers/plugins/enums";

import {
  buildPluginNavItems,
  type PluginNavigationItems,
} from "../pluginNavItems";

const entry = (
  key: string,
  extra: {
    parentKey?: string;
    appears?: Section[];
    badge?: number | string | null;
    notifications?: object;
  } = {},
) => ({
  key,
  value: { key, label: key, icon: `${key}.svg`, pluginName: "demo", ...extra },
});

const build = (entries: ReturnType<typeof entry>[], pathname = "/rooms") => {
  const navigate = vi.fn();
  const result = buildPluginNavItems(
    Section.Files,
    entries as unknown as PluginNavigationItems,
    pathname,
    navigate,
  );

  return { ...result, navigate };
};

const tree = (navItems: ReturnType<typeof build>["navItems"]) =>
  navItems.map(({ id, children }) => ({
    id,
    children: children?.map((child) => child.id),
  }));

const notifications = { onLoad: async () => ({ notifications: [] }) };

describe("buildPluginNavItems", () => {
  it("draws the sub-items under their item in the order the plugin gave them", () => {
    const { navItems } = build([
      entry("chat"),
      entry("meetings"),
      entry("meetings-history", { parentKey: "meetings" }),
      entry("meetings-rooms", { parentKey: "meetings" }),
    ]);

    expect(tree(navItems)).toEqual([
      { id: "plugin-navigation-chat", children: undefined },
      {
        id: "plugin-navigation-meetings",
        children: [
          "plugin-navigation-meetings-history",
          "plugin-navigation-meetings-rooms",
        ],
      },
    ]);
  });

  it("drops a sub-item whose item is not in the section", () => {
    const { navItems } = build([
      entry("meetings", { appears: [Section.Settings] }),
      entry("meetings-history", {
        parentKey: "meetings",
        appears: [Section.Files],
      }),
    ]);

    expect(navItems).toEqual([]);
  });

  it("drops a sub-item whose item is gone", () => {
    const { navItems } = build([
      entry("chat"),
      entry("meetings-history", { parentKey: "meetings" }),
    ]);

    expect(tree(navItems)).toEqual([
      { id: "plugin-navigation-chat", children: undefined },
    ]);
  });

  it("opens the sub-item's own page and shows its badge", () => {
    const { navItems, navigate } = build([
      entry("meetings"),
      entry("meetings-history", { parentKey: "meetings", badge: 4 }),
    ]);

    const [subItem] = navItems[0].children ?? [];
    subItem.onClick?.(subItem);

    expect(navigate).toHaveBeenCalledWith("/p/meetings-history");
    expect(subItem).toMatchObject({ showBadge: true, labelBadge: 4 });
  });

  it("opens the panel from the badge of an item with notifications", () => {
    const { navItems } = build([entry("chat", { badge: 3, notifications })]);

    expect(navItems[0]).toMatchObject({
      showBadge: true,
      badgeComponent: {
        props: {
          folderId: "plugin-navigation-chat",
          pluginBadge: {
            label: 3,
            source: { key: "chat", pluginName: "demo", notifications },
          },
        },
      },
    });
  });

  it("keeps a plain counter without notifications", () => {
    const { navItems } = build([entry("chat", { badge: 3 })]);

    expect(navItems[0]).toMatchObject({ showBadge: true, labelBadge: 3 });
    expect(navItems[0].badgeComponent).toBeUndefined();
  });

  it("opens the panel of a sub-item with its own messages", () => {
    const { navItems } = build([
      entry("chat", { badge: 3, notifications }),
      entry("chat-threads", {
        parentKey: "chat",
        badge: "new",
        notifications: { onLoad: vi.fn() },
      }),
    ]);

    expect(navItems[0].children?.[0]).toMatchObject({
      showBadge: true,
      badgeComponent: {
        props: {
          folderId: "plugin-navigation-chat-threads",
          pluginBadge: {
            label: "new",
            source: { key: "chat-threads", label: "chat-threads" },
          },
        },
      },
    });
  });

  it.each([0, "0", "", null, undefined])("shows nothing for the badge %j", (badge) => {
    const { navItems } = build([entry("chat", { badge, notifications })]);

    expect(navItems[0].showBadge).toBe(false);
    expect(navItems[0].badgeComponent).toBeUndefined();
  });

  it("marks the open sub-item, not its item", () => {
    const entries = [
      entry("meetings"),
      entry("meetings-history", { parentKey: "meetings" }),
    ];

    expect(build(entries, "/p/meetings-history").activeItemId).toBe(
      "plugin-navigation-meetings-history",
    );
    expect(build(entries, "/p/meetings").activeItemId).toBe(
      "plugin-navigation-meetings",
    );
  });

  it("marks nothing for an open sub-item that is not drawn", () => {
    const { activeItemId } = build(
      [entry("meetings-history", { parentKey: "meetings" })],
      "/p/meetings-history",
    );

    expect(activeItemId).toBeUndefined();
  });
});
