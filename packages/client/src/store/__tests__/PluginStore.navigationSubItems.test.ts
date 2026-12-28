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

import { describe, it, expect, vi } from "vitest";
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

import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { UserStore } from "@docspace/shared/store/UserStore";
import type { CurrentTariffStatusStore } from "@docspace/shared/store/CurrentTariffStatusStore";

import PluginStore from "../PluginStore";
import type SelectedFolderStore from "../SelectedFolderStore";
import type { TPlugin } from "../../helpers/plugins/types";
import { Section } from "../../helpers/plugins/enums";

type TestItem = {
  key: string;
  appears?: Section[];
  users?: string[];
  items?: TestItem[];
};

const item = (key: string, extra: Omit<TestItem, "key"> = {}) => ({
  key,
  label: key,
  icon: `${key}.svg`,
  ...extra,
});

const createLoader = (userId = "employee") => {
  const store = new PluginStore(
    { culture: "en" } as unknown as SettingsStore,
    {} as unknown as SelectedFolderStore,
    { user: { id: userId } } as unknown as UserStore,
    {} as unknown as CurrentTariffStatusStore,
  );

  let current: TestItem[] = [];

  const plugin = {
    name: "demo",
    enabled: true,
    version: "1.0.0",
    iconUrl: "https://portal.test/plugins/demo",
    getArticleNavigationItems: () =>
      new Map(current.map((value) => [value.key, value])),
  };

  runInAction(() => {
    store.plugins = [plugin] as unknown as TPlugin[];
  });

  return (items: TestItem[]) => {
    current = items;
    store.updateArticleNavigationItems(plugin.name);

    return store.articleNavigationItemsList ?? [];
  };
};

const loadItems = (items: TestItem[]) => createLoader()(items);

describe("PluginStore article navigation sub-items", () => {
  it("lists the sub-items after their item, marked with its key", () => {
    const list = loadItems([
      item("meetings", {
        items: [item("meetings-history"), item("meetings-rooms")],
      }),
      item("chat"),
    ]);

    expect(
      list.map(({ key, value }) => [key, value.parentKey, value.pluginName]),
    ).toEqual([
      ["meetings", undefined, "demo"],
      ["meetings-history", "meetings", "demo"],
      ["meetings-rooms", "meetings", "demo"],
      ["chat", undefined, "demo"],
    ]);
    expect(list[0].value).not.toHaveProperty("items");
    expect(list[1].value.icon).toMatch(
      /^https:\/\/portal\.test\/plugins\/demo\/assets\/meetings-history\.svg\?hash=/,
    );
  });

  it("keeps a sub-item to the sections of its item", () => {
    const list = loadItems([
      item("meetings", {
        appears: [Section.Files, Section.Settings],
        items: [
          item("meetings-history"),
          item("meetings-admin", {
            appears: [Section.Settings, Section.Accounts],
          }),
          item("meetings-tools", { appears: [Section.DeveloperTools] }),
        ],
      }),
    ]);

    expect(list.map(({ key, value }) => [key, value.appears])).toEqual([
      ["meetings", [Section.Files, Section.Settings]],
      ["meetings-history", [Section.Files, Section.Settings]],
      ["meetings-admin", [Section.Settings]],
      ["meetings-tools", []],
    ]);
  });

  it("keeps a sub-item of an item without sections out of Developer Tools", () => {
    const list = loadItems([
      item("meetings", {
        items: [item("meetings-tools", { appears: [Section.DeveloperTools, Section.Files] })],
      }),
    ]);

    expect(list[1].value.appears).toEqual([Section.Files]);
  });

  it("drops the sub-items of an item the user does not see", () => {
    const list = loadItems([
      item("meetings", {
        users: ["director"],
        items: [item("meetings-history")],
      }),
      item("chat"),
    ]);

    expect(list.map(({ key }) => key)).toEqual(["chat"]);
  });

  it("drops a sub-item the user does not see and keeps its item", () => {
    const list = loadItems([
      item("meetings", {
        items: [
          item("meetings-history"),
          item("meetings-admin", { users: ["director"] }),
        ],
      }),
    ]);

    expect(list.map(({ key }) => key)).toEqual(["meetings", "meetings-history"]);
  });

  it("does not go deeper than one level", () => {
    const list = loadItems([
      item("meetings", {
        items: [item("meetings-history", { items: [item("history-week")] })],
      }),
    ]);

    expect(list.map(({ key }) => key)).toEqual(["meetings", "meetings-history"]);
    expect(list[1].value).not.toHaveProperty("items");
  });

  it("skips an entry of items that is not an item and keeps the rest", () => {
    const list = loadItems([
      item("meetings", {
        items: [null, false, item("meetings-history")] as unknown as TestItem[],
      }),
      item("chat", { items: {} as unknown as TestItem[] }),
    ]);

    expect(list.map(({ key, value }) => [key, value.parentKey])).toEqual([
      ["meetings", undefined],
      ["meetings-history", "meetings"],
      ["chat", undefined],
    ]);
  });

  it("skips a sub-item without a key", () => {
    const list = loadItems([
      item("meetings", {
        items: [
          { label: "No key" },
          item("meetings-history"),
        ] as unknown as TestItem[],
      }),
    ]);

    expect(list.map(({ key }) => key)).toEqual(["meetings", "meetings-history"]);
  });

  it("keeps an item whose own sub-item repeats its key, with the rest of its sub-items", () => {
    const list = loadItems([
      item("meetings", {
        items: [item("meetings"), item("meetings-history")],
      }),
    ]);

    expect(list.map(({ key, value }) => [key, value.parentKey])).toEqual([
      ["meetings", undefined],
      ["meetings-history", "meetings"],
    ]);
  });

  it("keeps the items whose keys a sub-item of another item repeats", () => {
    const list = loadItems([
      item("chat"),
      item("meetings", { items: [item("chat"), item("calendar")] }),
      item("calendar"),
    ]);

    expect(list.map(({ key, value }) => [key, value.parentKey])).toEqual([
      ["chat", undefined],
      ["meetings", undefined],
      ["calendar", undefined],
    ]);
  });

  it("keeps the first of the sub-items that share a key", () => {
    const list = loadItems([
      item("meetings", { items: [item("history")] }),
      item("chat", { items: [item("history")] }),
    ]);

    expect(list.map(({ key, value }) => [key, value.parentKey])).toEqual([
      ["meetings", undefined],
      ["history", "meetings"],
      ["chat", undefined],
    ]);
  });

  it("redraws the sub-items in the order of an update", () => {
    const load = createLoader();

    load([item("meetings", { items: [item("history"), item("rooms")] })]);

    const list = load([
      item("meetings", {
        items: [item("rooms"), item("calendar"), item("history")],
      }),
    ]);

    expect(list.map(({ key }) => key)).toEqual([
      "meetings",
      "rooms",
      "calendar",
      "history",
    ]);
  });
});
