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

vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  default: {
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
    socketSubscribers: new Set<string>(),
  },
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

import type { TCurrentContact } from "@onlyoffice/docspace-plugin-sdk/react";

import ContactsContextOptionsStore from "../ContactsContextOptionsStore";
import GroupsStore from "../GroupsStore";

type TPeopleArgs = ConstructorParameters<typeof ContactsContextOptionsStore>;
type TGroupsArgs = ConstructorParameters<typeof GroupsStore>;
type TPerson = Parameters<ContactsContextOptionsStore["getModel"]>[0];
type TGroupItem = Parameters<GroupsStore["getModel"]>[1];

const t = ((key: string) => key) as unknown as Parameters<
  GroupsStore["getModel"]
>[0];

const pluginStoreWith = (placement: "top" | "topLast" = "topLast") => ({
  getContactContextMenuOptions: vi.fn((contacts: TCurrentContact[]) =>
    contacts.length
      ? [{ key: "plugin-call", label: "Call", placement, onClick: vi.fn() }]
      : [],
  ),
});
type TPluginStore = ReturnType<typeof pluginStoreWith>;

const withoutPlugins = () => {
  const pluginStore = pluginStoreWith();
  pluginStore.getContactContextMenuOptions.mockReturnValue([]);
  return pluginStore;
};

const person = (id: string, value: Partial<TPerson> = {}) =>
  ({
    id,
    displayName: `Name ${id}`,
    email: `${id}@example.com`,
    isVisitor: false,
    options: ["details", "room-list", "separator-1", "disable"],
    ...value,
  }) as TPerson;

const peopleMenu = (
  item: TPerson,
  pluginStore: TPluginStore,
  selection: TPerson[] = [item],
) => {
  const store = new ContactsContextOptionsStore(
    ...([
      {},
      { user: { id: "me", isAdmin: true } },
      {},
      { allowInvitingMembers: false },
      { selection, selectionUsersRights: {} },
      {},
      {},
      {},
      {},
      {},
      pluginStore,
    ] as unknown as TPeopleArgs),
  );

  return store.getModel(item, t).map((option) => option.key);
};

const group = (id: string, value: Partial<TGroupItem> = {}) =>
  ({ id, name: `Group ${id}`, isLDAP: false, ...value }) as TGroupItem;

const groupsStoreWith = (pluginStore: TPluginStore, isRoomAdmin = false) =>
  new GroupsStore(
    ...([
      { pluginStore },
      {},
      { user: { id: "me", isRoomAdmin } },
      {},
      {},
    ] as unknown as TGroupsArgs),
  );

const keysOf = (options: ContextMenuModel[]) => options.map(({ key }) => key);

describe("Plugin items in the menu of a person", () => {
  it("One person: at the end of the first block, or first when the item asks for it", () => {
    const pluginStore = pluginStoreWith();

    expect(peopleMenu(person("1"), pluginStore)).toEqual([
      "details",
      "room-list",
      "plugin-call",
      "separator-1",
      "disable",
    ]);
    expect(pluginStore.getContactContextMenuOptions).toHaveBeenCalledWith([
      {
        id: "1",
        displayName: "Name 1",
        email: "1@example.com",
        type: "member",
      },
    ]);
    expect(peopleMenu(person("1"), pluginStoreWith("top"))[0]).toBe(
      "plugin-call",
    );
  });

  it("One person whose invitation cannot be resent: the empty entry of the menu is left out", () => {
    const item = person("1", { options: ["invite-again", "details"] });

    expect(peopleMenu(item, pluginStoreWith())).toEqual([
      "details",
      "plugin-call",
    ]);
  });

  it("Several people: after Info, for all of them at once", () => {
    const people = [person("1"), person("2", { isVisitor: true })];
    const pluginStore = pluginStoreWith();

    expect(peopleMenu(people[0], pluginStore, people).slice(0, 4)).toEqual([
      "cm-change-type",
      "cm-info",
      "plugin-call",
      "cm-invite",
    ]);
    expect(
      pluginStore.getContactContextMenuOptions.mock.calls[0][0].map(
        ({ id, type }) => [id, type],
      ),
    ).toEqual([
      ["1", "member"],
      ["2", "guest"],
    ]);
  });
});

describe("Plugin items in the menu of a group", () => {
  it("One group: before the separator of Delete", () => {
    const pluginStore = pluginStoreWith();
    const store = groupsStoreWith(pluginStore);

    expect(keysOf(store.getModel(t, group("1")))).toEqual([
      "edit-group",
      "group-info",
      "plugin-call",
      "separator",
      "delete-group",
    ]);
    expect(pluginStore.getContactContextMenuOptions).toHaveBeenCalledWith([
      { id: "1", displayName: "Group 1", type: "group" },
    ]);
  });

  it.each([
    ["a room admin", true, group("1")],
    ["an LDAP group", false, group("1", { isLDAP: true })],
  ])("Info panel without actions of the portal, %s: the plugin item or nothing", (_, isRoomAdmin, item) => {
    const forInfoPanel = (pluginStore: TPluginStore) =>
      keysOf(
        groupsStoreWith(pluginStore, isRoomAdmin).getGroupContextOptions(
          t,
          item,
          true,
        ),
      );

    expect(forInfoPanel(pluginStoreWith())).toEqual(["plugin-call"]);
    expect(forInfoPanel(withoutPlugins())).toEqual([]);
  });

  it("Several groups: after Info", () => {
    const store = groupsStoreWith(pluginStoreWith());
    store.setSelection([group("1"), group("2")]);

    expect(keysOf(store.getModel(t, group("1")))).toEqual([
      "group-info",
      "plugin-call",
      "separator",
      "delete-group",
    ]);
  });

  it("Page of a group that is still loading: the menu without plugin items", () => {
    const store = groupsStoreWith(pluginStoreWith());

    expect(
      keysOf(
        store.getGroupContextOptions(
          t,
          null as unknown as TGroupItem,
          false,
          true,
        ),
      ),
    ).toEqual(["edit-group", "group-info", "separator", "delete-group"]);
  });
});
