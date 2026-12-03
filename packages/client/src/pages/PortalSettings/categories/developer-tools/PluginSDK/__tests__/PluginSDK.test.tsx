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

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { strToU8, zipSync } from "fflate";
import { observable } from "mobx";
import { Provider } from "mobx-react";
import { describe, expect, it, vi } from "vitest";

import type { TSectionDrop } from "../../useSectionDrop";

vi.mock("@onlyoffice/apps-ui-kit/components/rows", () => ({
  RowsSkeleton: () => <div data-testid="rows-skeleton" />,
  RowContainer: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  RowContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  Row: ({
    children,
    contextOptions,
    dataTestId,
  }: {
    children: React.ReactNode;
    contextOptions: { key: string; onClick?: () => void }[];
    dataTestId?: string;
  }) => (
    <div data-testid={dataTestId}>
      {children}
      {contextOptions.map((option) => (
        <button
          key={option.key}
          type="button"
          data-testid={option.key}
          onClick={option.onClick}
        />
      ))}
    </div>
  ),
}));

const socket = vi.hoisted(() => ({
  emit: vi.fn(),
  on: vi.fn(),
  off: vi.fn(),
  onReconnect: vi.fn(),
  offReconnect: vi.fn(),
}));

vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (importOriginal) => ({
  ...((await importOriginal()) as Record<string, unknown>),
  default: socket,
}));

const toastError = vi.hoisted(() => vi.fn());

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: toastError, success: vi.fn() },
}));

const pluginAiChat = vi.hoisted(() => ({ available: false }));

vi.mock("../hooks/usePluginAiChat", () => ({
  default: () => pluginAiChat.available,
}));

vi.mock("../sub-components/CreateWithAiButton", () => ({
  default: () =>
    pluginAiChat.available ? (
      <button type="button" data-testid="create_plugin_with_ai_button" />
    ) : null,
}));

vi.mock("../sub-components/PluginInfoDialog", () => ({
  default: ({ row }: { row: { title: string } }) => (
    <div data-testid="plugin-info-dialog">{row.title}</div>
  ),
}));

const PluginSDK = (await import("../index")).default;
const { SectionDropContext } = await import("../../useSectionDrop");

const ME = "me";

const workspacePlugin = {
  name: "drawio",
  pluginName: "DrawIo",
  nameLocale: "draw.io",
  descriptionLocale: "Diagrams",
  version: "1.4.0",
  enabled: true,
  compatible: true,
  system: true,
  personal: false,
  scopes: [],
  createBy: { id: "admin" },
};

const ownPlugin = {
  name: "mine",
  pluginName: "Mine",
  nameLocale: { en: "My plugin" },
  description: "",
  version: "0.1.0",
  enabled: true,
  personal: true,
  createBy: { id: ME, displayName: "Me" },
};

const memberPlugin = (name: string, userId: string, enabled = true) => ({
  name,
  pluginName: name.toUpperCase(),
  nameLocale: { en: `${name} title` },
  description: "",
  version: "1.0.0",
  enabled,
  personal: true,
  createOn: "2026-11-24T10:12:00Z",
  createBy: { id: userId, displayName: `User ${userId}`, avatarSmall: "" },
  createByType: "User",
  createByIsOwner: false,
});

type TRenderOptions = {
  isAdmin?: boolean;
  personal?: boolean;
  upload?: boolean;
  aiServicesEnabled?: boolean;
  pluginStore?: Record<string, unknown>;
};

const renderPage = ({
  isAdmin = true,
  personal = true,
  upload = true,
  aiServicesEnabled = false,
  pluginStore: overrides = {},
}: TRenderOptions = {}) => {
  const pluginStore = {
    pluginList: [workspacePlugin],
    personalPlugins: [ownPlugin],
    usersPlugins: [],
    reloadRequiredPlugins: [],
    isLoaded: true,
    isPersonalLoaded: true,
    isUsersPluginsLoaded: true,
    fetchPersonalPlugins: vi.fn(async () => true),
    fetchUsersPlugins: vi.fn(async () => {}),
    setIsUsersPluginsLoaded: vi.fn(),
    addPlugin: vi.fn(async () => undefined),
    updatePlugin: vi.fn(async () => undefined),
    updateUserPlugin: vi.fn(async () => {}),
    checkPluginCompatibility: () => true,
    setSettingsPluginDialogVisible: vi.fn(),
    setCurrentSettingsDialogPlugin: vi.fn(),
    setDeletePluginDialogProps: vi.fn(),
    setDeletePluginDialogVisible: vi.fn(),
    ...overrides,
  };

  let sectionDrop: TSectionDrop | null = null;

  const { unmount } = render(
    <Provider
      pluginStore={pluginStore}
      settingsStore={{
        pluginOptions: { upload, delete: true, personal },
        enablePlugins: true,
        aiServicesEnabled,
        standalone: false,
        culture: "en",
        currentDeviceType: "mobile",
        apiPluginSDKLink: "https://api.test/plugins",
      }}
      userStore={{
        user: { id: ME, isAdmin, isOwner: false, isVisitor: false },
      }}
      setup={{ viewAs: "row", setViewAs: vi.fn() }}
    >
      <SectionDropContext.Provider
        value={(drop) => {
          sectionDrop = drop;
        }}
      >
        <PluginSDK />
      </SectionDropContext.Provider>
    </Provider>,
  );

  return Object.assign(pluginStore, { unmount, sectionDrop: () => sectionDrop });
};

const pluginArchive = () =>
  new File(
    [
      zipSync({
        "config.json": strToU8(
          JSON.stringify({ name: "invoice-parser", version: "0.3.2" }),
        ),
      }),
    ],
    "plugin.zip",
  );

const pickFile = (file: File) =>
  act(async () => {
    fireEvent.change(screen.getByTestId("upload_plugin_input"), {
      target: { files: [file] },
    });
  });

const rowIds = () =>
  screen
    .getAllByTestId(/^(plugin|personal_plugin|user_plugin_[a-z0-9]+)_[a-z]+$/)
    .map((row) => row.getAttribute("data-testid"));

describe("Plugin SDK page", () => {
  it("shows an administrator the workspace plugins, their own and the members'", () => {
    renderPage({
      pluginStore: {
        usersPlugins: [memberPlugin("theirs", "u2"), memberPlugin("mine", ME)],
      },
    });

    expect(rowIds()).toEqual([
      "plugin_drawio",
      "personal_plugin_mine",
      "user_plugin_u2_theirs",
    ]);
  });

  it("shows a user only their own plugins, not the workspace ones", () => {
    const pluginStore = renderPage({ isAdmin: false });

    expect(rowIds()).toEqual(["personal_plugin_mine"]);
    expect(pluginStore.fetchUsersPlugins).not.toHaveBeenCalled();
  });

  it("reads the personal plugins and, for an administrator, the members' ones and forgets them when left", () => {
    const pluginStore = renderPage();

    expect(pluginStore.fetchPersonalPlugins).toHaveBeenCalledTimes(1);
    expect(pluginStore.fetchUsersPlugins).toHaveBeenCalledTimes(1);

    pluginStore.unmount();

    expect(pluginStore.setIsUsersPluginsLoaded).toHaveBeenCalledWith(false);
  });

  it("reads no personal plugins while the installation has them off", () => {
    const pluginStore = renderPage({ personal: false });

    expect(pluginStore.fetchPersonalPlugins).not.toHaveBeenCalled();
    expect(pluginStore.fetchUsersPlugins).not.toHaveBeenCalled();
    expect(rowIds()).toEqual(["plugin_drawio"]);
  });

  it("reads the members' plugins again when the portal says one changed, and stops listening when left", () => {
    const pluginStore = renderPage();

    expect(socket.emit).toHaveBeenCalledWith("subscribe", {
      roomParts: "members-webplugins",
    });

    const [, onChange] = socket.on.mock.calls.find(
      ([event]) => event === "s:change-members-web-plugin",
    )!;

    act(() => {
      onChange({ userId: "u2", webPluginName: "theirs", enabled: false });
    });

    expect(pluginStore.fetchUsersPlugins).toHaveBeenCalledTimes(2);
    expect(pluginStore.fetchUsersPlugins).toHaveBeenLastCalledWith(false);

    pluginStore.unmount();

    expect(socket.off).toHaveBeenCalledWith("s:change-members-web-plugin", onChange);
    expect(socket.emit).toHaveBeenCalledWith("unsubscribe", {
      roomParts: "members-webplugins",
    });
  });

  it("reads nothing again for its own change, re-reads a member's change the list already shows and after a reconnect", () => {
    const pluginStore = renderPage({
      pluginStore: { usersPlugins: [memberPlugin("theirs", "u2", false)] },
    });

    const [, onChange] = socket.on.mock.calls.find(
      ([event]) => event === "s:change-members-web-plugin",
    )!;

    act(() => {
      onChange({ userId: ME, webPluginName: "mine", enabled: false });
    });

    expect(pluginStore.fetchUsersPlugins).toHaveBeenCalledTimes(1);

    act(() => {
      onChange({ userId: "u2", webPluginName: "theirs", enabled: false });
    });

    expect(pluginStore.fetchUsersPlugins).toHaveBeenCalledTimes(2);
    expect(pluginStore.fetchUsersPlugins).toHaveBeenLastCalledWith(false);

    const [onReconnect] = socket.onReconnect.mock.calls[0];

    act(() => {
      onReconnect();
    });

    expect(pluginStore.fetchUsersPlugins).toHaveBeenCalledTimes(3);
  });

  it("listens to no members' changes for a user", () => {
    renderPage({ isAdmin: false });

    expect(socket.on).not.toHaveBeenCalledWith(
      "s:change-members-web-plugin",
      expect.anything(),
    );
  });

  it("keeps the loader until the members' plugins are read", () => {
    renderPage({ pluginStore: { isUsersPluginsLoaded: false } });

    expect(screen.getByTestId("rows-skeleton")).toBeInTheDocument();
  });

  it("keeps the description and the button behind the loader while the list is read", () => {
    renderPage({ pluginStore: { isLoaded: false } });

    expect(screen.getByTestId("rows-skeleton")).toBeInTheDocument();
    expect(screen.getAllByTestId("rectangle-skeleton")).toHaveLength(3);
    expect(screen.queryByText("PluginSDKAdminDescription")).toBeNull();
    expect(screen.queryByTestId("upload_plugin_button")).toBeNull();
  });

  it("keeps the list behind the loader while the AI service is asked", () => {
    renderPage({
      aiServicesEnabled: true,
      pluginStore: { aiPluginAgentChecked: false, checkAiPluginAgent: vi.fn() },
    });

    expect(screen.getByTestId("rows-skeleton")).toBeInTheDocument();
    expect(screen.queryByTestId("plugin_drawio")).toBeNull();
  });

  it("leaves the button out of the loader for a user who cannot upload", () => {
    renderPage({ upload: false, pluginStore: { isLoaded: false } });

    expect(screen.getAllByTestId("rectangle-skeleton")).toHaveLength(2);
  });

  it("asks an administrator who can use the plugin, the workspace unless Personal is chosen", async () => {
    const pluginStore = renderPage();

    await pickFile(pluginArchive());

    const dialog = await screen.findByTestId("plugin-upload-dialog");
    expect(dialog).toHaveTextContent("UploadPluginAccessDescription");
    expect(pluginStore.addPlugin).not.toHaveBeenCalled();

    await act(async () =>
      fireEvent.click(screen.getByTestId("plugin_upload_confirm_button")),
    );
    expect(pluginStore.addPlugin).toHaveBeenLastCalledWith(
      expect.any(FormData),
      false,
    );
    expect(screen.queryByTestId("plugin-upload-dialog")).toBeNull();

    await pickFile(pluginArchive());
    await screen.findByTestId("plugin-upload-dialog");
    fireEvent.click(screen.getByLabelText("AccessPersonal"));
    await act(async () =>
      fireEvent.click(screen.getByTestId("plugin_upload_confirm_button")),
    );
    expect(pluginStore.addPlugin).toHaveBeenLastCalledWith(
      expect.any(FormData),
      true,
    );
  });

  it("uploads nothing when the administrator cancels the choice", async () => {
    const pluginStore = renderPage();

    await pickFile(pluginArchive());
    fireEvent.click(await screen.findByTestId("plugin_upload_cancel_button"));

    expect(screen.queryByTestId("plugin-upload-dialog")).toBeNull();
    expect(pluginStore.addPlugin).not.toHaveBeenCalled();
  });

  it("takes an archive dropped on the section as a picked one", async () => {
    const pluginStore = renderPage();
    const drop = pluginStore.sectionDrop();

    expect(drop?.label).toBe("Common:Plugins");

    await act(async () => drop?.onDrop([pluginArchive()]));

    expect(await screen.findByTestId("plugin-upload-dialog")).toHaveTextContent(
      "UploadPluginAccessDescription",
    );
    expect(pluginStore.addPlugin).not.toHaveBeenCalled();
  });

  it("takes the archive among other dropped files", async () => {
    const pluginStore = renderPage();
    const drop = pluginStore.sectionDrop();

    await act(async () =>
      drop?.onDrop([new File(["movie"], "movie.mp4"), pluginArchive()]),
    );

    expect(await screen.findByTestId("plugin-upload-dialog")).toBeInTheDocument();
    expect(toastError).not.toHaveBeenCalled();
  });

  it("refuses dropped files with no archive among them", async () => {
    const pluginStore = renderPage();
    const drop = pluginStore.sectionDrop();

    await act(async () => drop?.onDrop([new File(["movie"], "movie.mp4")]));

    expect(toastError).toHaveBeenCalledWith("Common:NotSupportedFormat");
    expect(pluginStore.addPlugin).not.toHaveBeenCalled();
    expect(screen.queryByTestId("plugin-upload-dialog")).toBeNull();
  });

  it("refuses a picked file that is no archive, as a dropped one", async () => {
    const store = renderPage();

    await pickFile(new File(["x"], "plugin.txt"));

    expect(toastError).toHaveBeenCalledWith("Common:NotSupportedFormat");
    expect(store.addPlugin).not.toHaveBeenCalled();
  });

  it("offers the section no drop to a user who cannot upload", () => {
    const pluginStore = renderPage({ isAdmin: false, personal: false });

    expect(pluginStore.sectionDrop()).toBeNull();
  });

  it("tells an administrator who cannot upload to enable a plugin from the list", () => {
    renderPage({ upload: false });

    expect(screen.getByText("PluginSDKListDescription")).toBeInTheDocument();
    expect(screen.queryByTestId("upload_plugin_button")).toBeNull();
  });

  it("tells a user who can upload that the plugin works only for them", () => {
    renderPage({ isAdmin: false });

    expect(screen.getByText("PluginSDKUserDescription")).toBeInTheDocument();
  });

  it("reloads the page when it is left after a workspace plugin change", () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });

    try {
      const pluginStore = renderPage({ pluginStore: { needPageReload: true } });

      pluginStore.unmount();

      expect(reload).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("tells a user who cannot upload nothing about uploading", () => {
    renderPage({ isAdmin: false, personal: false });

    expect(screen.getByText("PluginSDKNoUploadDescription")).toBeInTheDocument();
    expect(screen.queryByTestId("upload_plugin_button")).toBeNull();
  });

  it("asks nothing about an archive without a readable config.json and leaves it to the server", async () => {
    const pluginStore = renderPage();

    await pickFile(new File(["dummy zip data"], "plugin.zip"));

    await waitFor(() =>
      expect(pluginStore.addPlugin).toHaveBeenLastCalledWith(
        expect.any(FormData),
        false,
      ),
    );
    expect(screen.queryByTestId("plugin-upload-dialog")).toBeNull();
  });

  it("uploads for the workspace with no choice while personal plugins are off", async () => {
    const pluginStore = renderPage({ personal: false });

    await pickFile(pluginArchive());

    expect(screen.queryByTestId("plugin-upload-dialog")).toBeNull();
    expect(pluginStore.addPlugin).toHaveBeenLastCalledWith(
      expect.any(FormData),
      false,
    );
  });

  it("offers Create with AI instead of the upload button where the chat can build a plugin", () => {
    pluginAiChat.available = true;

    try {
      renderPage();

      expect(
        screen.getByTestId("create_plugin_with_ai_button"),
      ).toBeInTheDocument();
      expect(screen.getByText("PluginSDKAiDescription")).toBeInTheDocument();
      expect(screen.queryByText("UploadPlugin")).toBeNull();
    } finally {
      pluginAiChat.available = false;
    }
  });

  it("shows a skeleton for the description, the instructions and the button until the AI service says whether the chat can build a plugin", () => {
    const checkAiPluginAgent = vi.fn();

    renderPage({
      aiServicesEnabled: true,
      pluginStore: { aiPluginAgentChecked: false, checkAiPluginAgent },
    });

    expect(checkAiPluginAgent).toHaveBeenCalledTimes(1);
    expect(screen.getAllByTestId("rectangle-skeleton")).toHaveLength(3);
    expect(screen.queryByTestId("upload_plugin_button")).toBeNull();
    expect(screen.queryByText("PluginSDKAdminDescription")).toBeNull();
    expect(screen.queryByText("PluginSDKInstruction")).toBeNull();
  });

  it("offers the upload button once the AI service has said the chat cannot build a plugin", () => {
    renderPage({
      aiServicesEnabled: true,
      pluginStore: { aiPluginAgentChecked: true, checkAiPluginAgent: vi.fn() },
    });

    expect(screen.queryByTestId("rectangle-skeleton")).toBeNull();
    expect(screen.getByText("PluginSDKAdminDescription")).toBeInTheDocument();
    expect(screen.getByTestId("upload_plugin_button")).toHaveTextContent(
      "UploadPlugin",
    );
  });

  it("offers the upload button alone where the chat cannot build a plugin", () => {
    renderPage();

    expect(screen.queryByTestId("create_plugin_with_ai_button")).toBeNull();
    expect(screen.getByText("PluginSDKAdminDescription")).toBeInTheDocument();
    expect(screen.getByTestId("upload_plugin_button")).toHaveTextContent(
      "UploadPlugin",
    );
  });

  it("uploads a user's plugin for them alone, with no choice to make", async () => {
    const pluginStore = renderPage({ isAdmin: false });

    await pickFile(pluginArchive());

    expect(screen.queryByTestId("plugin-upload-dialog")).toBeNull();
    expect(pluginStore.addPlugin).toHaveBeenLastCalledWith(
      expect.any(FormData),
      true,
    );
  });

  it("switches a member's plugin off for its user, one request at a time", async () => {
    let finish: () => void = () => {};
    const pluginStore = renderPage({
      pluginStore: {
        usersPlugins: [memberPlugin("theirs", "u2")],
        updateUserPlugin: vi.fn(
          () =>
            new Promise<void>((resolve) => {
              finish = resolve;
            }),
        ),
      },
    });

    const toggle = within(
      within(screen.getByTestId("user_plugin_u2_theirs")).getByTestId(
        "enable_plugin_toggle_button",
      ),
    ).getByTestId("toggle-button-input");

    fireEvent.click(toggle);
    expect(
      screen.getByText("DisableUserPluginDescription"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("confirm_toggle_plugin_button"));
    fireEvent.click(toggle);

    expect(screen.queryByTestId("confirm_toggle_plugin_button")).toBeNull();
    expect(pluginStore.updateUserPlugin).toHaveBeenCalledTimes(1);
    expect(pluginStore.updateUserPlugin).toHaveBeenCalledWith(
      "u2",
      "theirs",
      false,
      expect.any(Function),
    );

    await act(async () => finish());
  });

  it("switches a workspace plugin through the store once the switch is confirmed", () => {
    const pluginStore = renderPage();

    fireEvent.click(
      within(screen.getByTestId("plugin_drawio")).getByTestId(
        "plugin-disable",
      ),
    );

    expect(pluginStore.updatePlugin).not.toHaveBeenCalled();
    expect(
      screen.getByText("DisableWorkspacePluginDescription"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("confirm_toggle_plugin_button"));

    expect(pluginStore.updatePlugin).toHaveBeenCalledWith(
      "drawio",
      false,
      undefined,
      expect.any(Function),
    );
  });

  it("leaves a workspace plugin as it is when the switch is cancelled", () => {
    const pluginStore = renderPage();

    fireEvent.click(
      within(screen.getByTestId("plugin_drawio")).getByTestId(
        "plugin-disable",
      ),
    );
    fireEvent.click(screen.getByTestId("cancel_toggle_plugin_button"));

    expect(pluginStore.updatePlugin).not.toHaveBeenCalled();
    expect(screen.queryByTestId("confirm_toggle_plugin_button")).toBeNull();
  });

  it("switches one's own plugin with no confirmation", () => {
    const pluginStore = renderPage({ isAdmin: false });

    fireEvent.click(
      within(
        within(screen.getByTestId("personal_plugin_mine")).getByTestId(
          "enable_plugin_toggle_button",
        ),
      ).getByTestId("toggle-button-input"),
    );

    expect(screen.queryByTestId("confirm_toggle_plugin_button")).toBeNull();
    expect(pluginStore.updatePlugin).toHaveBeenCalledWith(
      "mine",
      expect.any(Boolean),
      undefined,
      expect.any(Function),
    );
  });

  it("asks to confirm the deletion of a member's plugin with the user's name", () => {
    const pluginStore = renderPage({
      pluginStore: { usersPlugins: [memberPlugin("theirs", "u2")] },
    });

    fireEvent.click(
      within(screen.getByTestId("user_plugin_u2_theirs")).getByTestId(
        "plugin-delete",
      ),
    );

    expect(pluginStore.setDeletePluginDialogProps).toHaveBeenCalledWith({
      pluginName: "theirs",
      member: true,
      userId: "u2",
      userName: "User u2",
      pluginTitle: "theirs title",
    });
    expect(pluginStore.setDeletePluginDialogVisible).toHaveBeenCalledWith(true);
  });

  it("deletes one's own plugin as a personal one", () => {
    const pluginStore = renderPage({ isAdmin: false });

    fireEvent.click(
      within(screen.getByTestId("personal_plugin_mine")).getByTestId(
        "plugin-delete",
      ),
    );

    expect(pluginStore.setDeletePluginDialogProps).toHaveBeenCalledWith({
      pluginName: "mine",
      personal: true,
    });
  });

  it("opens the information about a plugin", () => {
    renderPage();

    fireEvent.click(
      within(screen.getByTestId("personal_plugin_mine")).getByTestId("plugin-info"),
    );

    expect(screen.getByTestId("plugin-info-dialog")).toHaveTextContent(
      "My plugin",
    );
  });

  it("marks an incompatible plugin in the rows of a phone too", () => {
    renderPage({ pluginStore: { checkPluginCompatibility: () => false } });

    expect(
      within(screen.getByTestId("personal_plugin_mine")).getByTestId(
        "plugin_incompatible_mine_icon",
      ),
    ).toBeInTheDocument();
  });

  it("does not reopen the information of a plugin deleted and uploaded again", () => {
    const own = observable.array([ownPlugin]);
    renderPage({ pluginStore: { personalPlugins: own } });

    fireEvent.click(
      within(screen.getByTestId("personal_plugin_mine")).getByTestId("plugin-info"),
    );
    act(() => {
      own.clear();
    });
    act(() => {
      own.push(ownPlugin);
    });

    expect(screen.getByTestId("personal_plugin_mine")).toBeInTheDocument();
    expect(screen.queryByTestId("plugin-info-dialog")).toBeNull();
  });
});
