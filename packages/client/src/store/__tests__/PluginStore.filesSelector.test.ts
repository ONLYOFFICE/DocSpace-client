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
import { Actions } from "@onlyoffice/docspace-plugin-sdk";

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

const getItems = async () => ({ items: [] });
const onCopy = () => {};

const sectionItem = (key: string, extra: Record<string, unknown> = {}) => ({
  key,
  label: "CRM",
  icon: "crm.svg",
  getItems,
  onCopy,
  ...extra,
});

class SectionPlugin {
  filesSelectorItems = new Map<string, ReturnType<typeof sectionItem>>();

  enabled = true;

  scopes = ["FilesSelector"];

  constructor(
    public name: string,
    items: ReturnType<typeof sectionItem>[],
  ) {
    items.forEach((item) => this.filesSelectorItems.set(item.key, item));
  }

  getFilesSelectorItems() {
    return this.filesSelectorItems;
  }
}

const createStore = (plugins: SectionPlugin[]) => {
  const store = new PluginStore(
    { culture: "en", currentDeviceType: "desktop" } as unknown as SettingsStore,
    {} as unknown as SelectedFolderStore,
    { user: { id: "user", isOwner: true } } as unknown as UserStore,
    {} as unknown as CurrentTariffStatusStore,
  );

  runInAction(() => {
    store.plugins = plugins as unknown as TPlugin[];
  });

  return store;
};

describe("PluginStore file selector sections", () => {
  it("lists the sections by plugin name and tags each with its plugin", () => {
    const store = createStore([
      new SectionPlugin("storage", [sectionItem("disk")]),
      new SectionPlugin("crm", [sectionItem("deals")]),
    ]);

    store.updateFilesSelectorItems("storage");
    store.updateFilesSelectorItems("crm");

    expect(store.filesSelectorItemsList).toEqual([
      { ...sectionItem("deals"), pluginName: "crm" },
      { ...sectionItem("disk"), pluginName: "storage" },
    ]);
  });

  it("leaves out the sections whose role, device or people filters exclude the user", () => {
    const store = createStore([
      new SectionPlugin("filters", [
        sectionItem("admins", { usersTypes: ["FullAdmin"] }),
        sectionItem("phones", { devices: ["mobile"] }),
        sectionItem("others", { users: ["another-user"] }),
        sectionItem("me", { users: ["user"] }),
        sectionItem("everyone"),
      ]),
    ]);

    store.updateFilesSelectorItems("filters");

    expect(store.filesSelectorItemsList.map(({ key }) => key)).toEqual([
      "me",
      "everyone",
    ]);
  });

  it("takes a changed section on the plugin's message and drops one it removed", () => {
    const plugin = new SectionPlugin("crm", [
      sectionItem("deals"),
      sectionItem("contacts"),
    ]);
    const store = createStore([plugin]);
    store.updateFilesSelectorItems(plugin.name);

    plugin.filesSelectorItems.set(
      "deals",
      sectionItem("deals", { label: "Deals" }),
    );
    plugin.filesSelectorItems.delete("contacts");
    store.dispatchMessage({
      message: { actions: [Actions.updateFilesSelectorItems] },
      pluginName: plugin.name,
    });

    expect(
      store.filesSelectorItemsList.map(({ key, label }) => [key, label]),
    ).toEqual([["deals", "Deals"]]);
  });

  it("drops the sections of a plugin that is switched off", async () => {
    const store = createStore([
      new SectionPlugin("storage", [sectionItem("disk")]),
      new SectionPlugin("crm", [sectionItem("deals")]),
    ]);
    store.updateFilesSelectorItems("storage");
    store.updateFilesSelectorItems("crm");

    await store.deactivatePlugin("crm");

    expect(store.filesSelectorItemsList.map(({ key }) => key)).toEqual([
      "disk",
    ]);
  });
});
