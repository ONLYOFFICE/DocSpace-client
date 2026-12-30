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
import { runInAction } from "mobx";

vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (importOriginal) => ({
  ...((await importOriginal()) as Record<string, unknown>),
  default: { emit: vi.fn(), on: vi.fn() },
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock("@docspace/shared/api", () => ({
  default: { plugins: { updatePlugin: vi.fn() } },
}));

import {
  FilesExst,
  FilesSecurity,
  RoomsType,
  Security,
} from "@onlyoffice/docspace-plugin-sdk";
import type { TCurrentContact } from "@onlyoffice/docspace-plugin-sdk/react";
import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { UserStore } from "@docspace/shared/store/UserStore";
import type { CurrentTariffStatusStore } from "@docspace/shared/store/CurrentTariffStatusStore";

import PluginStore from "../PluginStore";
import type SelectedFolderStore from "../SelectedFolderStore";
import {
  PluginContactType,
  PluginDevices,
  PluginFileType,
  PluginUserRole,
} from "../../helpers/plugins/enums";
import type { IContextMenuItem, TPlugin } from "../../helpers/plugins/types";

const { member, guest, group } = PluginContactType;

const contact = (type: PluginContactType, id: string = type) =>
  ({ id, displayName: id, type }) as TCurrentContact;

const storeWith = (
  items: (Partial<IContextMenuItem> & { key: string })[],
  settings: Partial<SettingsStore> = {},
) => {
  const store = new PluginStore(
    {
      culture: "en",
      enablePlugins: true,
      currentDeviceType: PluginDevices.desktop,
      ...settings,
    } as unknown as SettingsStore,
    {} as unknown as SelectedFolderStore,
    { user: { isAdmin: true } } as unknown as UserStore,
    {} as unknown as CurrentTariffStatusStore,
  );

  runInAction(() => {
    store.plugins = [
      {
        name: "Calls",
        enabled: true,
        iconUrl: "",
        getContextMenuItems: () =>
          new Map(items.map((item) => [item.key, item])),
      } as unknown as TPlugin,
    ];
  });
  store.updateContextMenuItems("Calls");

  return store;
};

const keysFor = (store: PluginStore, ...contacts: TCurrentContact[]) =>
  store.getContactContextMenuOptions(contacts).map(({ key }) => key);

const nestedFor = (store: PluginStore, type: PluginContactType) =>
  store
    .getContactContextMenuOptions([contact(type)])
    .map(({ key, items }) => [key, items?.map((item) => item.key)]);

describe("PluginStore: plugin items in the menus of Contacts", () => {
  it("Item for the types it lists", () => {
    const store = storeWith([
      { key: "call", contactTypes: [member, guest] },
      { key: "announce", contactTypes: [group] },
    ]);

    expect(keysFor(store, contact(member))).toEqual(["call"]);
    expect(keysFor(store, contact(guest))).toEqual(["call"]);
    expect(keysFor(store, contact(group))).toEqual(["announce"]);
  });

  it("Item without contactTypes stays out of Contacts", () => {
    const store = storeWith([
      { key: "convert", fileType: [PluginFileType.file] },
      { key: "everywhere" },
    ]);

    expect(keysFor(store, contact(member))).toEqual([]);
    expect(keysFor(store, contact(group))).toEqual([]);
  });

  it("Item with contactTypes alone stays out of the files and rooms", () => {
    const store = storeWith([
      { key: "call", contactTypes: [member] },
      { key: "everywhere" },
    ]);

    Object.values(PluginFileType).forEach((type) => {
      expect(store.getContextMenuKeysByType(type)).toEqual(["everywhere"]);
    });
  });

  it("Item for both answers by its own list in each place", () => {
    const store = storeWith([
      {
        key: "call",
        fileType: [PluginFileType.room],
        contactTypes: [member],
      },
    ]);

    expect(store.getContextMenuKeysByType(PluginFileType.room)).toEqual([
      "call",
    ]);
    expect(store.getContextMenuKeysByType(PluginFileType.file)).toBeNull();
    expect(keysFor(store, contact(member))).toEqual(["call"]);
    expect(keysFor(store, contact(guest))).toEqual([]);
  });

  it.each([
    ["the user type", { usersTypes: [PluginUserRole.owner] }],
    ["the device", { devices: [PluginDevices.mobile] }],
    ["the id", { itemId: ["another"] }],
  ])("hides the item by %s", (_, filter) => {
    const item = { key: "call", contactTypes: [member] };

    expect(keysFor(storeWith([item]), contact(member))).toEqual(["call"]);
    expect(
      keysFor(storeWith([{ ...item, ...filter }]), contact(member)),
    ).toEqual([]);
  });

  it("does not check a person against the filters of files and rooms", () => {
    const store = storeWith([
      {
        key: "call",
        contactTypes: [member],
        fileExt: [FilesExst.docx],
        roomType: [RoomsType.CustomRoom],
        security: [Security.Create],
        itemSecurity: [FilesSecurity.Edit],
      },
    ]);

    expect(keysFor(store, contact(member))).toEqual(["call"]);
  });

  it("Nested item without lists of its own follows the parent", () => {
    const store = storeWith([
      {
        key: "chat",
        contactTypes: [member, group],
        items: [
          { key: "write", label: "Write", icon: "" },
          {
            key: "announce",
            label: "Announce",
            icon: "",
            contactTypes: [group],
          },
        ],
      },
      {
        key: "files",
        items: [
          { key: "send", label: "Send", icon: "", contactTypes: [member] },
        ],
      },
    ]);

    expect(nestedFor(store, member)).toEqual([["chat", ["write"]]]);
    expect(nestedFor(store, group)).toEqual([["chat", ["write", "announce"]]]);
    expect(nestedFor(store, guest)).toEqual([]);
  });

  it("Nested item for files alone stays out of Contacts in a submenu for both", () => {
    const nested = { label: "", icon: "" };
    const store = storeWith([
      {
        key: "share",
        fileType: [PluginFileType.file],
        contactTypes: [member],
        items: [
          { ...nested, key: "both" },
          { ...nested, key: "file", fileType: [PluginFileType.file] },
          { ...nested, key: "person", fileType: [] },
        ],
      },
    ]);

    expect(nestedFor(store, member)).toEqual([["share", ["both", "person"]]]);
    expect(store.getContextMenuKeysByType(PluginFileType.file)).toEqual([
      "share",
      "both",
      "file",
    ]);
  });

  it("Item for files alone stays out of Contacts next to a nested one with the same key", () => {
    const item = { label: "", icon: "", key: "chat", isGroupAction: true };
    const store = storeWith([
      { ...item, isGroupAction: false, fileType: [PluginFileType.file] },
      { key: "one", contactTypes: [member], items: [{ label: "", icon: "", key: "chat" }] },
    ]);
    const storeForSeveral = storeWith([
      { ...item, fileType: [PluginFileType.file] },
      { key: "several", contactTypes: [member], items: [item] },
    ]);

    expect(keysFor(store, contact(member))).toEqual(["one"]);
    expect(
      keysFor(storeForSeveral, contact(member, "1"), contact(member, "2")),
    ).toEqual(["chat"]);
  });

  it("gives the click the id, and a place before the first separator by default", () => {
    const onItemClick = vi.fn();
    const store = storeWith([
      { key: "call", contactTypes: [member], onItemClick },
      { key: "write", contactTypes: [member], placement: "top" },
    ]);

    const options = store.getContactContextMenuOptions([
      contact(member, "user-1"),
    ]);

    expect(options.map(({ placement }) => placement)).toEqual([
      "topLast",
      "top",
    ]);

    options[0].onClick?.();
    expect(onItemClick).toHaveBeenCalledWith("user-1");
  });

  it("Several selected: only a group action that is for each of them", () => {
    const onGroupClick = vi.fn();
    const store = storeWith([
      { key: "call", contactTypes: [member, guest] },
      {
        key: "call-all",
        contactTypes: [member, guest],
        isGroupAction: true,
        onGroupClick,
      },
      { key: "members", contactTypes: [member], isGroupAction: true },
      { key: "files", isGroupAction: true },
    ]);
    const people = [contact(member, "user-1"), contact(guest, "user-2")];

    expect(keysFor(store, people[0])).toEqual(["call"]);
    expect(keysFor(store, ...people)).toEqual(["call-all"]);

    store.getContactContextMenuOptions(people)[0].onClick?.();
    expect(onGroupClick).toHaveBeenCalledWith([
      { id: "user-1", itemType: "member" },
      { id: "user-2", itemType: "guest" },
    ]);
  });

  it("gives nothing with plugins off or nobody selected", () => {
    const items = [
      { key: "call", contactTypes: [member] },
      { key: "call-all", contactTypes: [member], isGroupAction: true },
    ];

    expect(
      keysFor(storeWith(items, { enablePlugins: false }), contact(member)),
    ).toEqual([]);
    expect(keysFor(storeWith(items))).toEqual([]);
  });
});
