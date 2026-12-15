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

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { runInAction } from "mobx";

vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (importOriginal) => ({
  ...((await importOriginal()) as Record<string, unknown>),
  default: { emit: vi.fn(), on: vi.fn() },
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock("@docspace/shared/api", () => ({
  default: {
    plugins: {
      updatePlugin: vi.fn(),
      getPlugin: vi.fn(),
      getPlugins: vi.fn(),
      addPlugin: vi.fn(),
    },
  },
}));

import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { UserStore } from "@docspace/shared/store/UserStore";
import type { CurrentTariffStatusStore } from "@docspace/shared/store/CurrentTariffStatusStore";
import type { TAPIPlugin } from "@docspace/shared/api/plugins/types";
import api from "@docspace/shared/api";

import PluginStore from "../PluginStore";
import type SelectedFolderStore from "../SelectedFolderStore";
import { PluginStatus } from "../../helpers/plugins/enums";

const PLUGIN = "Sample";
const ITEM_KEY = "convert-file-item";

class TokenGatedPlugin {
  status: PluginStatus = PluginStatus.hide;

  getStatus = () => this.status;

  updateStatus = (status: PluginStatus) => {
    this.status = status;
  };

  setAdminPluginSettingsValue = (token: string | null) => {
    this.updateStatus(token ? PluginStatus.active : PluginStatus.hide);
  };

  getContextMenuItems = () =>
    new Map([[ITEM_KEY, { key: ITEM_KEY, label: "Convert to PDF" }]]);
}

class TokenGatedPluginWithOnLoad extends TokenGatedPlugin {
  onLoadCallback = async () => {};
}

const apiPlugin = (settings: string | null, version = "1.0.0"): TAPIPlugin =>
  ({
    name: PLUGIN,
    pluginName: PLUGIN,
    enabled: true,
    settings,
    scopes: "Settings,ContextMenu",
    url: `https://portal.test/plugins/sample/plugin.js?hash=${version}`,
    version,
  }) as unknown as TAPIPlugin;

const withFrame = (plugin: TokenGatedPlugin) => {
  const store = new PluginStore(
    {
      culture: "en",
      addAbortControllers: () => {},
    } as unknown as SettingsStore,
    {} as unknown as SelectedFolderStore,
    { user: null } as unknown as UserStore,
    {} as unknown as CurrentTariffStatusStore,
  );

  const script: { onload?: () => void; setAttribute: () => void } = {
    setAttribute: () => {},
  };

  // The store observes pluginFrame deeply, so the registry has to be reached
  // through the store, the way a script running inside the frame would.
  const register = () => {
    const iWindow = store.pluginFrame?.contentWindow as unknown as {
      Plugins: Record<string, TokenGatedPlugin>;
    };
    iWindow.Plugins[PLUGIN] = plugin;
  };

  runInAction(() => {
    store.pluginFrame = {
      contentWindow: { Plugins: {} },
      contentDocument: {
        createElement: () => script,
        body: {
          appendChild: () => {
            register();
            script.onload?.();
          },
        },
      },
    } as unknown as HTMLIFrameElement;
  });

  return store;
};

describe.each([
  ["with onLoadCallback", () => new TokenGatedPluginWithOnLoad()],
  ["without onLoadCallback", () => new TokenGatedPlugin()],
])("PluginStore initPlugin with stored settings, %s", (_, createPlugin) => {
  it("registers items of a plugin whose status depends on its settings", async () => {
    const store = withFrame(createPlugin());

    await store.initPlugin(apiPlugin("api-token"));

    expect(store.plugins[0].status).toBe(PluginStatus.active);
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(true);
  });

  it("keeps the items hidden while the plugin has no settings", async () => {
    const store = withFrame(createPlugin());

    await store.initPlugin(apiPlugin(null));

    expect(store.plugins[0].status).toBe(PluginStatus.hide);
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(false);
  });

  // Clearing the settings is the same gate read backwards: the plugin hides
  // itself, and the item it registered has to go with it.
  it("takes the items back when the settings stop covering the plugin", async () => {
    const plugin = createPlugin();
    const store = withFrame(plugin);

    await store.initPlugin(apiPlugin("api-token"));

    plugin.setAdminPluginSettingsValue(null);
    store.updatePluginStatus(PLUGIN);

    expect(store.plugins[0].status).toBe(PluginStatus.hide);
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(false);
  });

  it("brings the items back when the settings cover the plugin again", async () => {
    const plugin = createPlugin();
    const store = withFrame(plugin);

    await store.initPlugin(apiPlugin(null));

    plugin.setAdminPluginSettingsValue("api-token");
    store.updatePluginStatus(PLUGIN);

    expect(store.plugins[0].status).toBe(PluginStatus.active);
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(true);
  });
});

describe("PluginStore theme drawn from the plugin settings", () => {
  class SettingsThemePlugin {
    background = "#f7f0e1";

    onLoadCallback = async () => {};

    setAdminPluginSettingsValue = (settings: string | null) => {
      this.background = settings ? JSON.parse(settings).background : "#f7f0e1";
    };

    getThemeItems = () =>
      new Map([
        [
          "custom",
          {
            key: "custom",
            label: "Custom",
            base: "light",
            palette: { background: this.background },
          },
        ],
      ]);
  }

  const themePlugin = (settings: string | null) =>
    ({ ...apiPlugin(settings), scopes: "Settings,Theme" }) as TAPIPlugin;

  const background = (store: PluginStore) =>
    store.themeItems.get(`${PLUGIN}:custom`)?.palette.background;

  beforeEach(() => {
    vi.stubGlobal("CSS", { supports: () => true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("takes the palette from the stored settings", async () => {
    const store = withFrame(
      new SettingsThemePlugin() as unknown as TokenGatedPlugin,
    );

    await store.initPlugin(themePlugin(JSON.stringify({ background: "#e5ecf6" })));

    expect(background(store)).toBe("#e5ecf6");
  });

  it("reads the palette again when the settings change", async () => {
    const plugin = new SettingsThemePlugin();
    const store = withFrame(plugin as unknown as TokenGatedPlugin);

    await store.initPlugin(themePlugin(null));

    expect(background(store)).toBe("#f7f0e1");

    plugin.setAdminPluginSettingsValue(JSON.stringify({ background: "#e5ecf6" }));
    store.updatePluginStatus(PLUGIN);

    expect(background(store)).toBe("#e5ecf6");
  });

  it("keeps the theme when a status update brings the same palette", async () => {
    const store = withFrame(
      new SettingsThemePlugin() as unknown as TokenGatedPlugin,
    );

    await store.initPlugin(themePlugin(null));

    const theme = store.themeItems.get(`${PLUGIN}:custom`);

    store.updatePluginStatus(PLUGIN);

    expect(store.themeItems.get(`${PLUGIN}:custom`)).toBe(theme);
  });

  it("previews only the themes of workspace plugins", () => {
    const store = withFrame(
      new SettingsThemePlugin() as unknown as TokenGatedPlugin,
    );
    const theme = (pluginName: string) => ({
      key: "custom",
      label: "Custom",
      base: "light",
      palette: {},
      pluginName,
      variant: `${pluginName}:custom`,
    });

    runInAction(() => {
      store.plugins = [
        { name: "shared", personal: false },
        { name: "mine", personal: true },
      ] as unknown as typeof store.plugins;
      store.themeItems.set("shared:custom", theme("shared") as never);
      store.themeItems.set("mine:custom", theme("mine") as never);
    });

    expect(store.themeItemsList.map(({ value }) => value.pluginName)).toEqual([
      "mine",
      "shared",
    ]);
    expect(
      store.portalThemeItemsList.map(({ value }) => value.pluginName),
    ).toEqual(["shared"]);
  });
});

// A plugin is free not to implement the status at all, and the portal then
// treats it as always shown — a status read that answers nothing must not be
// mistaken for a plugin asking to be hidden.
describe("PluginStore updatePluginStatus without a status of its own", () => {
  class StatelessPlugin {
    getContextMenuItems = () =>
      new Map([[ITEM_KEY, { key: ITEM_KEY, label: "Convert to PDF" }]]);
  }

  it("keeps the items of a plugin that reports no status", async () => {
    const store = withFrame(
      new StatelessPlugin() as unknown as TokenGatedPlugin,
    );

    await store.initPlugin(apiPlugin("api-token"));

    store.updatePluginStatus(PLUGIN);

    expect(store.plugins[0].status).toBe(PluginStatus.active);
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(true);
  });
});

// The portal answers every save of a plugin with a change-web-plugin socket
// event, settings-only saves included. The store still holds the settings it
// loaded when the event arrives, so re-running the plugin on it would hand the
// plugin its old settings back right after the plugin saved new ones.
describe("PluginStore change-web-plugin socket event", () => {
  class TokenPlugin extends TokenGatedPlugin {
    token: string | null = null;

    inits = 0;

    setAdminPluginSettingsValue = (token: string | null) => {
      this.inits += 1;
      this.token = token;
      this.updateStatus(token ? PluginStatus.active : PluginStatus.hide);
    };
  }

  const getPlugin = vi.mocked(api.plugins.getPlugin);
  const addPlugin = vi.mocked(api.plugins.addPlugin);
  const getPlugins = vi.mocked(api.plugins.getPlugins);

  beforeEach(() => {
    getPlugin.mockResolvedValue(apiPlugin("old-token"));
  });

  it("keeps the settings a plugin has just saved", async () => {
    const plugin = new TokenPlugin();
    const store = withFrame(plugin);

    await store.initPlugin(apiPlugin("old-token"));

    plugin.setAdminPluginSettingsValue("new-token");

    await store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: true,
    });

    expect(plugin.token).toBe("new-token");
  });

  it("switches a plugin off when another session disables it", async () => {
    const store = withFrame(new TokenPlugin());

    await store.initPlugin(apiPlugin("api-token"));

    await store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: false,
    });

    expect(store.plugins[0].enabled).toBe(false);
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(false);
  });

  it("switches a plugin back on when another session enables it", async () => {
    const plugin = new TokenPlugin();
    const store = withFrame(plugin);

    await store.initPlugin(apiPlugin("api-token"));
    await store.deactivatePlugin(PLUGIN);

    await store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: true,
    });

    expect(store.plugins[0].enabled).toBe(true);
    expect(plugin.token).toBe("api-token");
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(true);
  });

  // an upload made outside this tab (another session, an AI agent calling the API) reaches it only as this event
  it("loads a plugin installed outside this tab", async () => {
    const plugin = new TokenPlugin();
    const store = withFrame(plugin);

    getPlugin.mockResolvedValue(apiPlugin("api-token"));

    await store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: true,
    });

    expect(getPlugin).toHaveBeenCalledWith(PLUGIN);
    expect(store.plugins).toHaveLength(1);
    expect(store.plugins[0].enabled).toBe(true);
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(true);
  });

  it("does not request a plugin the tab already holds", async () => {
    const plugin = new TokenPlugin();
    const store = withFrame(plugin);

    await store.initPlugin(apiPlugin("api-token"));

    getPlugin.mockResolvedValue(apiPlugin("api-token", "2.0.0"));

    await store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: true,
    });

    expect(getPlugin).not.toHaveBeenCalled();
    expect(plugin.inits).toBe(1);
    expect(store.plugins[0].version).toBe("1.0.0");
  });

  it("does not reload a plugin whose settings were saved", async () => {
    const plugin = new TokenPlugin();
    const store = withFrame(plugin);

    await store.initPlugin(apiPlugin("old-token"));

    await store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: true,
    });

    expect(getPlugin).not.toHaveBeenCalled();
    expect(plugin.inits).toBe(1);
  });

  it("ignores a plugin installed disabled", async () => {
    const store = withFrame(new TokenPlugin());

    await store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: false,
    });

    expect(getPlugin).not.toHaveBeenCalled();
    expect(store.plugins).toHaveLength(0);
  });

  it("loads a plugin once when its upload in this tab and the event meet", async () => {
    const plugin = new TokenPlugin();
    const store = withFrame(plugin);

    getPlugin.mockResolvedValue(apiPlugin("api-token"));
    addPlugin.mockResolvedValue(apiPlugin("api-token"));

    const event = store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: true,
    });

    await store.addPlugin(new FormData());
    await event;

    expect(plugin.inits).toBe(1);
    expect(store.plugins).toHaveLength(1);
  });

  it("requests a plugin the event is already loading only once", async () => {
    const plugin = new TokenPlugin();
    const store = withFrame(plugin);

    getPlugin.mockResolvedValue(apiPlugin("api-token"));

    const first = store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: true,
    });
    const second = store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: true,
    });

    await Promise.all([first, second]);

    expect(getPlugin).toHaveBeenCalledTimes(1);
    expect(plugin.inits).toBe(1);
  });

  const deferred = <T,>() => {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((r) => {
      resolve = r;
    });
    return { promise, resolve };
  };

  it("keeps a plugin the event loaded while the list was being read", async () => {
    const plugin = new TokenPlugin();
    const store = withFrame(plugin);
    const list = deferred<TAPIPlugin[]>();

    getPlugin.mockResolvedValue(apiPlugin("api-token"));
    getPlugins.mockReturnValue(list.promise);

    const refresh = store.updatePlugins();

    await store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: true,
    });

    list.resolve([apiPlugin("api-token")]);
    await refresh;

    expect(plugin.inits).toBe(1);
    expect(store.plugins).toHaveLength(1);
  });

  it("loads a plugin once when the list arrives while the event reads it", async () => {
    const plugin = new TokenPlugin();
    const store = withFrame(plugin);
    const read = deferred<TAPIPlugin>();

    getPlugin.mockReturnValue(read.promise);
    getPlugins.mockResolvedValue([apiPlugin("api-token")]);

    const refresh = store.updatePlugins();
    const event = store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: true,
    });

    await new Promise((r) => setTimeout(r, 0));

    read.resolve(apiPlugin("api-token"));
    await Promise.all([refresh, event]);

    expect(plugin.inits).toBe(1);
    expect(store.plugins).toHaveLength(1);
  });

  it("forgets a finished load", async () => {
    const store = withFrame(new TokenPlugin());

    getPlugin.mockRejectedValueOnce(new Error("network"));

    await store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: true,
    });

    getPlugin.mockResolvedValue(apiPlugin("api-token"));

    await store.handlePluginStateChange({
      webPluginName: PLUGIN,
      enabled: true,
    });

    expect(getPlugin).toHaveBeenCalledTimes(2);
    expect(store.plugins).toHaveLength(1);
  });
});
