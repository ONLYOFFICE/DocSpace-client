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

import { runInAction } from "mobx";
import { describe, expect, it, vi } from "vitest";

vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (importOriginal) => ({
  ...((await importOriginal()) as Record<string, unknown>),
  default: { emit: vi.fn(), on: vi.fn(), off: vi.fn() },
}));

import api from "@docspace/shared/api";
import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { UserStore } from "@docspace/shared/store/UserStore";
import type { CurrentTariffStatusStore } from "@docspace/shared/store/CurrentTariffStatusStore";

import { PluginStatus } from "SRC_DIR/helpers/plugins/enums";
import type { TPlugin } from "SRC_DIR/helpers/plugins/types";

import PluginStore from "../PluginStore";
import type SelectedFolderStore from "../SelectedFolderStore";

const createStore = (...names: string[]) => {
  const store = new PluginStore(
    { culture: "en", currentDeviceType: "desktop" } as unknown as SettingsStore,
    {} as unknown as SelectedFolderStore,
    { user: { id: "user" } } as unknown as UserStore,
    {} as unknown as CurrentTariffStatusStore,
  );

  runInAction(() => {
    store.plugins = names.map((name) => ({
      name,
      enabled: true,
      scopes: [],
    })) as unknown as TPlugin[];
  });

  return store;
};

const card = (pluginName: string, id: string, title = id) => ({
  pluginName,
  id,
  title,
});

describe("PluginStore notification cards", () => {
  it("keeps one card per plugin: the same id updates it, another one replaces it", () => {
    const store = createStore("calls", "tasks");

    store.showNotificationCard(card("calls", "1"));
    store.showNotificationCard(card("tasks", "1"));
    store.showNotificationCard(card("calls", "1", "Ringing"));

    expect(store.notificationCardsArray).toEqual([
      card("calls", "1", "Ringing"),
      card("tasks", "1"),
    ]);

    store.showNotificationCard(card("calls", "2"));

    expect(store.notificationCardsArray).toEqual([
      card("calls", "2"),
      card("tasks", "1"),
    ]);
  });

  it("closes only the plugin's own card with the given id", () => {
    const store = createStore("calls", "tasks");

    store.showNotificationCard(card("calls", "1"));
    store.showNotificationCard(card("tasks", "1"));

    store.closeNotificationCard("calls", "2");
    expect(store.notificationCardsArray).toHaveLength(2);

    store.closeNotificationCard("calls", "1");
    expect(store.notificationCardsArray).toEqual([card("tasks", "1")]);
  });

  it("takes the card away with the plugin and shows none for a plugin that is off", async () => {
    const store = createStore("calls");

    store.showNotificationCard(card("calls", "1"));
    await store.deactivatePlugin("calls");
    expect(store.notificationCardsArray).toEqual([]);

    store.showNotificationCard(card("calls", "2"));
    expect(store.notificationCardsArray).toEqual([]);
  });

  it("shows none for a plugin that hides itself", () => {
    const store = createStore("calls");

    store.showNotificationCard(card("calls", "1"));
    runInAction(() => {
      store.plugins[0].getStatus = () => PluginStatus.hide;
    });
    store.updatePluginStatus("calls");
    expect(store.notificationCardsArray).toEqual([]);

    store.showNotificationCard(card("calls", "2"));
    expect(store.notificationCardsArray).toEqual([]);
  });

  it("takes the cards away when the plugin list is loaded anew", async () => {
    vi.spyOn(api.plugins, "getPlugins").mockResolvedValue([]);
    const store = createStore("calls");

    store.showNotificationCard(card("calls", "1"));
    await store.updatePlugins();

    expect(store.notificationCardsArray).toEqual([]);
  });
});
