// (c) Copyright Ascensio System SIA 2009-2026
//
// This program is a free software product.
// You can redistribute it and/or modify it under the terms
// of the GNU Affero General Public License (AGPL) version 3 as published by the Free Software
// Foundation. In accordance with Section 7(a) of the GNU AGPL its Section 15 shall be amended
// to the effect that Ascensio System SIA expressly excludes the warranty of non-infringement of
// any third-party rights.
//
// This program is distributed WITHOUT ANY WARRANTY, without even the implied warranty
// of MERCHANTABILITY or FITNESS FOR A PARTICULAR  PURPOSE. For details, see
// the GNU AGPL at: http://www.gnu.org/licenses/agpl-3.0.html
//
// You can contact Ascensio System SIA at Lubanas st. 125a-25, Riga, Latvia, EU, LV-1021.
//
// The  interactive user interfaces in modified source and object code versions of the Program must
// display Appropriate Legal Notices, as required under Section 5 of the GNU AGPL version 3.
//
// Pursuant to Section 7(b) of the License you must retain the original Product logo when
// distributing the program. Pursuant to Section 7(e) we decline to grant you any rights under
// trademark law for use of our trademarks.
//
// All the Product's GUI elements, including illustrations and icon sets, as well as technical writing
// content are licensed under the terms of the Creative Commons Attribution-ShareAlike 4.0
// International. See the License terms at http://creativecommons.org/licenses/by-sa/4.0/legalcode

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
const PLUGIN_URL = "https://portal.test/plugins/sample/plugin.js";
const ITEM_KEY = "sample-item";

class SamplePlugin {
  status: PluginStatus = PluginStatus.active;

  getStatus = () => this.status;

  updateStatus = (status: PluginStatus) => {
    this.status = status;
  };

  getContextMenuItems = () =>
    new Map([[ITEM_KEY, { key: ITEM_KEY, label: "Sample" }]]);
}

const apiPlugin = (overrides: Partial<TAPIPlugin> = {}): TAPIPlugin =>
  ({
    name: PLUGIN,
    pluginName: PLUGIN,
    enabled: false,
    settings: "",
    scopes: "ContextMenu",
    url: PLUGIN_URL,
    version: "1.0.0",
    ...overrides,
  }) as unknown as TAPIPlugin;

const createStore = ({ deferLoad = false } = {}) => {
  const store = new PluginStore(
    {
      culture: "en",
      addAbortControllers: () => {},
      buildVersionInfo: { docspace: "4.1.0" },
    } as unknown as SettingsStore,
    {} as unknown as SelectedFolderStore,
    { user: null } as unknown as UserStore,
    { isNotPaidPeriod: false } as unknown as CurrentTariffStatusStore,
  );

  const scripts: string[] = [];
  let finishLoad = () => {};
  const script: {
    src?: string;
    onload?: () => void;
    setAttribute: () => void;
  } = { setAttribute: () => {} };

  runInAction(() => {
    store.pluginFrame = {
      contentWindow: { Plugins: {} },
      contentDocument: {
        createElement: () => script,
        body: {
          appendChild: () => {
            scripts.push(script.src ?? "");

            const load = () => {
              const iWindow = store.pluginFrame?.contentWindow as unknown as {
                Plugins: Record<string, SamplePlugin>;
              };
              iWindow.Plugins[PLUGIN] = new SamplePlugin();

              script.onload?.();
            };

            if (deferLoad) finishLoad = load;
            else load();
          },
        },
      },
    } as unknown as HTMLIFrameElement;
  });

  return { store, scripts, finishLoad: () => finishLoad() };
};

const fetchNotFound = () =>
  vi.fn().mockResolvedValue({ ok: false, status: 404, text: async () => "" });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("PluginStore plugin that is off", () => {
  it("lists a plugin that is off without loading its script", async () => {
    const { store, scripts } = createStore();
    vi.mocked(api.plugins.getPlugins).mockResolvedValueOnce([apiPlugin()]);

    await store.updatePlugins();

    expect(scripts).toHaveLength(0);
    expect(store.plugins).toHaveLength(1);
    expect(store.plugins[0]).toMatchObject({
      name: PLUGIN,
      enabled: false,
      loadError: undefined,
    });
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(false);
  });

  it("lists a module plugin that is off without fetching its bundle", async () => {
    const fetch = fetchNotFound();
    vi.stubGlobal("fetch", fetch);

    const { store } = createStore();
    vi.mocked(api.plugins.getPlugins).mockResolvedValueOnce([
      apiPlugin({ runtime: "module" }),
    ]);

    await store.updatePlugins();

    expect(fetch).not.toHaveBeenCalled();
    expect(store.plugins[0]).toMatchObject({
      name: PLUGIN,
      enabled: false,
      loadError: undefined,
    });
  });

  it("loads the script and publishes the items once the plugin is switched on", async () => {
    const { store, scripts } = createStore();
    vi.mocked(api.plugins.getPlugins).mockResolvedValueOnce([apiPlugin()]);

    await store.updatePlugins();
    await store.activatePlugin(PLUGIN);

    expect(scripts).toEqual([PLUGIN_URL]);
    expect(store.plugins).toHaveLength(1);
    expect(store.plugins[0].enabled).toBe(true);
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(true);
  });

  it("fetches a module plugin's bundle only once it is switched on", async () => {
    const fetch = fetchNotFound();
    vi.stubGlobal("fetch", fetch);

    const { store } = createStore();
    vi.mocked(api.plugins.getPlugins).mockResolvedValueOnce([
      apiPlugin({ runtime: "module" }),
    ]);

    await store.updatePlugins();
    await store.activatePlugin(PLUGIN);

    expect(fetch).toHaveBeenCalledWith(PLUGIN_URL);
    expect(store.plugins[0]).toMatchObject({
      enabled: true,
      loadError: { kind: "http", status: 404, url: PLUGIN_URL },
    });
  });

  it("does not load the script again when a loaded plugin is switched off and on", async () => {
    const { store, scripts } = createStore();
    vi.mocked(api.plugins.getPlugins).mockResolvedValueOnce([
      apiPlugin({ enabled: true }),
    ]);

    await store.updatePlugins();
    await store.deactivatePlugin(PLUGIN);
    await store.activatePlugin(PLUGIN);

    expect(scripts).toEqual([PLUGIN_URL]);
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(true);
  });

  it("keeps a plugin off when it is switched off while its script loads", async () => {
    const { store, finishLoad } = createStore({ deferLoad: true });
    vi.mocked(api.plugins.getPlugins).mockResolvedValueOnce([apiPlugin()]);

    await store.updatePlugins();

    const activation = store.activatePlugin(PLUGIN);
    await store.deactivatePlugin(PLUGIN);

    finishLoad();
    await activation;

    expect(store.plugins).toHaveLength(1);
    expect(store.plugins[0].enabled).toBe(false);
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(false);
  });

  it("keeps a plugin on when it is switched off and back on while its script loads", async () => {
    const { store, scripts, finishLoad } = createStore({ deferLoad: true });
    vi.mocked(api.plugins.getPlugins).mockResolvedValueOnce([apiPlugin()]);

    await store.updatePlugins();

    const activation = store.activatePlugin(PLUGIN);
    await store.deactivatePlugin(PLUGIN);
    await store.activatePlugin(PLUGIN);

    finishLoad();
    await activation;

    expect(scripts).toEqual([PLUGIN_URL]);
    expect(store.plugins[0].enabled).toBe(true);
    expect(store.contextMenuItems.has(ITEM_KEY)).toBe(true);
  });

  it("lists a plugin uploaded switched off without loading its script", async () => {
    const { store, scripts } = createStore();
    vi.mocked(api.plugins.addPlugin).mockResolvedValueOnce(apiPlugin());

    await store.addPlugin(new FormData());

    expect(scripts).toHaveLength(0);
    expect(store.plugins[0]).toMatchObject({ name: PLUGIN, enabled: false });
  });
});
