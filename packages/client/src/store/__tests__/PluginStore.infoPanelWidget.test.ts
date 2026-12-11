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

const Widget = () => null;

class WidgetPlugin {
  infoPanelWidgetItems = new Map<string, Record<string, unknown>>();

  enabled = true;

  constructor(public name: string) {}

  getInfoPanelWidgetItems() {
    return this.infoPanelWidgetItems;
  }
}

const createStore = (plugins: WidgetPlugin[]) => {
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

describe("PluginStore info panel widgets", () => {
  it("reads the widgets through the plugin's own method and tags them with its name", () => {
    const plugin = new WidgetPlugin("meetings");
    plugin.infoPanelWidgetItems.set("meeting-now", {
      key: "meeting-now",
      component: Widget,
    });
    const store = createStore([plugin]);

    store.updateInfoPanelWidgetItems(plugin.name);

    expect(store.infoPanelWidgetItemsList).toEqual([
      {
        key: "meeting-now",
        value: { key: "meeting-now", component: Widget, pluginName: "meetings" },
      },
    ]);
  });

  it("leaves out the widgets whose role, device or people filters exclude the user", () => {
    const plugin = new WidgetPlugin("filters");
    plugin.infoPanelWidgetItems.set("admins", {
      key: "admins",
      component: Widget,
      usersTypes: ["FullAdmin"],
    });
    plugin.infoPanelWidgetItems.set("phones", {
      key: "phones",
      component: Widget,
      devices: ["mobile"],
    });
    plugin.infoPanelWidgetItems.set("others", {
      key: "others",
      component: Widget,
      groups: ["another-group"],
    });
    plugin.infoPanelWidgetItems.set("everyone", {
      key: "everyone",
      component: Widget,
    });
    const store = createStore([plugin]);

    store.updateInfoPanelWidgetItems(plugin.name);

    expect(store.infoPanelWidgetItemsList.map(({ key }) => key)).toEqual([
      "everyone",
    ]);
  });

  it("redraws on the plugin's message and drops a widget it removed", () => {
    const plugin = new WidgetPlugin("removal");
    plugin.infoPanelWidgetItems.set("kept", { key: "kept", component: Widget });
    plugin.infoPanelWidgetItems.set("gone", { key: "gone", component: Widget });
    const store = createStore([plugin]);
    store.updateInfoPanelWidgetItems(plugin.name);

    plugin.infoPanelWidgetItems.delete("gone");
    store.dispatchMessage({
      message: { actions: [Actions.updateInfoPanelWidgetItems] },
      pluginName: plugin.name,
    });

    expect(store.infoPanelWidgetItemsList.map(({ key }) => key)).toEqual([
      "kept",
    ]);
  });
});
