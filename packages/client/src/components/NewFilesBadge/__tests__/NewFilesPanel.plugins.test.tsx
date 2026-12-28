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

import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { INotificationPanel } from "@onlyoffice/docspace-plugin-sdk";

import PluginDefaultLogoUrl from "PUBLIC_DIR/images/plugin.default-logo.png";

const { getNewFiles, getNewFolderFiles, toastError } = vi.hoisted(() => ({
  getNewFiles: vi.fn(),
  getNewFolderFiles: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@docspace/shared/api", () => ({
  default: { files: { getNewFiles, getNewFolderFiles } },
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: toastError },
}));

vi.mock("react-i18next", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  Trans: ({ components }: { components: Record<number, React.ReactNode> }) =>
    components[1],
}));

vi.mock("../sub-components/NewFilesPanelItem", () => ({
  NewFilesPanelItem: () => <div data-testid="new-files" />,
}));

vi.mock("../sub-components/NewFilesPanelLoader", () => ({
  NewFilesPanelLoader: ({ isFirst }: { isFirst: boolean }) => (
    <div data-testid="new-files-loader">{String(isFirst)}</div>
  ),
}));

import { NewFilesPanelComponent } from "../sub-components/NewFilesPanel";

const message = (id: string, day = 21) => ({
  id,
  date: `2026-12-${day}T09:30:00`,
  title: `Message ${id}`,
});

const loaded = (...ids: string[]): INotificationPanel => ({
  onLoad: async () => ({ notifications: ids.map((id) => message(id)) }),
});

const pluginItem = (
  key: string,
  notifications: INotificationPanel,
  count = 1,
) => ({
  key,
  section: "files" as const,
  label: `Label of ${key}`,
  count,
  notifications,
  pluginName: `plugin-${key}`,
});

const renderPanel = (
  pluginItems: ReturnType<typeof pluginItem>[],
  hasNewFiles = true,
  folderId: string | number = 7,
  isRoom = false,
) => {
  const markAsRead = vi.fn();
  const onClose = vi.fn();
  const dispatchMessage = vi.fn();

  const pluginStore = {
    dispatchMessage,
    getPluginIconUrl: (name: string, icon: string) => `/${name}/${icon}`,
    getPluginImageUrl: (name: string) =>
      name === "plugin-bare" ? undefined : `/${name}/logo.svg`,
  };

  const panelWith = (items: typeof pluginItems) => (
    <Provider pluginStore={pluginStore}>
      <NewFilesPanelComponent
        position={{ top: 0, left: 0, maxHeight: 400 }}
        folderId={folderId}
        isRoom={isRoom}
        hasNewFiles={hasNewFiles}
        pluginItems={items}
        onClose={onClose}
        culture="en"
        markAsRead={markAsRead}
        openRoomId={null}
      />
    </Provider>
  );
  const { rerender } = render(panelWith(pluginItems));
  const changeItems = (items: typeof pluginItems) => rerender(panelWith(items));

  return { markAsRead, onClose, dispatchMessage, changeItems };
};

const groups = () => screen.getAllByTestId("plugin_notifications_group");

const markAsReadButton = () => screen.getByTestId("mark_as_read_button");

describe("NewFilesPanel: plugin messages above the new files", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    getNewFolderFiles.mockResolvedValue([{ date: "2026-12-21", items: [] }]);
  });

  it("lists a group per plugin first, with the plugin's own image on its rows", async () => {
    renderPanel([
      pluginItem("chats", loaded("a")),
      pluginItem("tasks", loaded("b")),
    ]);

    const files = await screen.findByTestId("new-files");
    const row = await screen.findByTestId("plugin_notification_a");

    expect(groups().map((group) => group.getAttribute("aria-label"))).toEqual([
      "Label of chats",
      "Label of tasks",
    ]);
    expect(row.querySelector("img")).toHaveAttribute(
      "src",
      "/plugin-chats/logo.svg",
    );
    expect(
      groups()[1].compareDocumentPosition(files) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it.each([
    ["a row per message", 2, false, 2],
    ["three rows and the link's line for more messages", 5, false, 4],
    ["one row in a room, whose number may count something else", 5, true, 1],
  ])("draws %s while they load", (_, count, isRoom, lines) => {
    renderPanel(
      [pluginItem("chats", { onLoad: () => new Promise(() => {}) }, count)],
      true,
      7,
      isRoom,
    );

    expect(
      screen.getByTestId("plugin_notifications_loader").children,
    ).toHaveLength(lines);
  });

  it.each([
    ["under the messages", [pluginItem("chats", loaded("a"))], "false"],
    ["alone", [], "true"],
  ])("draws the files' placeholder %s as their list", (_, items, isFirst) => {
    getNewFolderFiles.mockReturnValue(new Promise(() => {}));

    renderPanel(items);

    expect(screen.getByTestId("new-files-loader").textContent).toBe(isFirst);
  });

  it("shows the three newest messages and the rest on the link", async () => {
    const days = [18, 21, 19, 20];
    renderPanel([
      pluginItem("chats", {
        onLoad: async () => ({
          notifications: days.map((day) => message(`${day}`, day)),
        }),
      }),
    ]);
    await screen.findByTestId("plugin_notification_21");
    const titles = () =>
      screen.getAllByText(/^Message/).map((node) => node.textContent);

    expect(titles()).toEqual(["Message 21", "Message 20", "Message 19"]);

    await userEvent.click(groups()[0].querySelector(".more-items__link")!);

    expect(titles()).toHaveLength(4);
  });

  it("leaves a plugin that fails out with an error toast, and keeps the files and the other plugins", async () => {
    const { onClose } = renderPanel([
      pluginItem("broken", { onLoad: () => Promise.reject(new Error("off")) }),
      pluginItem("chats", loaded("a")),
    ]);

    expect(await screen.findByTestId("new-files")).toBeInTheDocument();
    expect(
      await screen.findByTestId("plugin_notification_a"),
    ).toBeInTheDocument();
    expect(groups().map((group) => group.getAttribute("aria-label"))).toEqual([
      "Label of chats",
    ]);
    expect(toastError.mock.calls).toEqual([
      ["Common:SomethingWentWrong", "Label of broken"],
    ]);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("leaves a plugin whose messages cannot be drawn out, and keeps the files", async () => {
    const { onClose } = renderPanel([
      pluginItem("broken", {
        onLoad: async () => ({ notifications: [null] }) as never,
      }),
    ]);

    await waitFor(() =>
      expect(toastError.mock.calls).toEqual([
        ["Common:SomethingWentWrong", "Label of broken"],
      ]),
    );

    expect(await screen.findByTestId("new-files")).toBeInTheDocument();
    expect(screen.queryByTestId("plugin_notifications_group")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("names the plugin in the error toast when its label is no text", async () => {
    renderPanel([
      {
        ...pluginItem("broken", loaded("a")),
        label: { en: "Approvals" } as never,
      },
    ]);

    await waitFor(() =>
      expect(toastError.mock.calls).toEqual([
        ["Common:SomethingWentWrong", "plugin-broken"],
      ]),
    );
    expect(await screen.findByTestId("new-files")).toBeInTheDocument();
  });

  it("offers no marking of the rooms' files until they are listed", async () => {
    let answer = (_: unknown) => {};
    getNewFiles.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const { markAsRead } = renderPanel(
      [pluginItem("chats", { ...loaded("a"), onMarkAsRead: vi.fn() })],
      true,
      "rooms",
    );
    await screen.findByTestId("plugin_notification_a");

    expect(markAsReadButton()).toBeDisabled();
    await userEvent.keyboard("{Enter}");
    expect(markAsRead).not.toHaveBeenCalled();

    await act(async () =>
      answer([{ date: "2026-12-21", items: [{ room: { id: 5 }, items: [] }] }]),
    );
    await userEvent.click(markAsReadButton());

    expect(markAsRead).toHaveBeenCalledWith([5], []);
  });

  it("keeps the messages when the files fail to load, and marks only them", async () => {
    getNewFolderFiles.mockRejectedValue("offline");
    const onMarkAsRead = vi.fn();
    const { markAsRead, onClose } = renderPanel([
      pluginItem("chats", { ...loaded("a"), onMarkAsRead }),
    ]);

    await screen.findByTestId("plugin_notification_a");
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("offline"));
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(markAsReadButton());

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onMarkAsRead).toHaveBeenCalledOnce();
    expect(markAsRead).not.toHaveBeenCalled();
    expect(getNewFolderFiles).toHaveBeenCalledOnce();
  });

  it.each([
    ["the section has only files", []],
    [
      "the plugin fails too",
      [pluginItem("broken", { onLoad: () => Promise.reject(new Error("off")) })],
    ],
  ])("closes when the files fail to load and %s", async (_, pluginItems) => {
    getNewFolderFiles.mockRejectedValue("offline");
    const { onClose } = renderPanel(pluginItems);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toastError).toHaveBeenCalledWith("offline");
  });

  it.each([
    [true, 0],
    [false, 1],
  ])("closes after the only plugin fails unless the section has files (%s)", async (hasNewFiles, closed) => {
    const { onClose } = renderPanel(
      [pluginItem("broken", { onLoad: () => Promise.reject(new Error("off")) })],
      hasNewFiles,
    );

    await waitFor(() => expect(toastError).toHaveBeenCalledOnce());
    await waitFor(() =>
      expect(screen.queryByTestId("plugin_notifications_group")).toBeNull(),
    );

    expect(onClose).toHaveBeenCalledTimes(closed);
  });

  it("asks for no files when the section has none, and offers no marking the plugin lacks", async () => {
    renderPanel([pluginItem("chats", loaded("a"))], false);

    await screen.findByTestId("plugin_notification_a");

    expect(getNewFolderFiles).not.toHaveBeenCalled();
    expect(screen.queryByTestId("mark_as_read_button")).toBeNull();
  });

  it("marks the files and every loaded plugin's messages with one button", async () => {
    const { onLoad } = loaded("a");
    const onChatsLoad = vi.fn(onLoad);
    const onMarkAsRead = vi.fn();
    const onBrokenMarkAsRead = vi.fn();
    const { markAsRead, onClose } = renderPanel([
      pluginItem("chats", { onLoad: onChatsLoad, onMarkAsRead }),
      pluginItem("broken", {
        onLoad: () => Promise.reject(new Error("off")),
        onMarkAsRead: onBrokenMarkAsRead,
      }),
    ]);
    await screen.findByTestId("plugin_notification_a");
    await screen.findByTestId("new-files");

    await userEvent.click(markAsReadButton());

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(markAsRead).toHaveBeenCalledWith([7], []);
    expect(onChatsLoad.mock.calls).toEqual([[]]);
    expect(onMarkAsRead.mock.calls).toEqual([[]]);
    expect(onBrokenMarkAsRead).not.toHaveBeenCalled();
  });

  it("closes once the files are marked even when a plugin cannot mark its own", async () => {
    const { markAsRead, onClose } = renderPanel([
      pluginItem("chats", {
        ...loaded("a"),
        onMarkAsRead: async (): Promise<void> => {
          throw new Error("offline");
        },
      }),
    ]);
    await screen.findByTestId("plugin_notification_a");
    await screen.findByTestId("new-files");

    await userEvent.click(markAsReadButton());

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(markAsRead).toHaveBeenCalledWith([7], []);
    expect(toastError).toHaveBeenCalledWith(
      "Common:SomethingWentWrong",
      "Label of chats",
    );
  });

  it("closes when the files fail to load and the plugin added its messages after the opening", async () => {
    let fail = (_: unknown) => {};
    getNewFolderFiles.mockReturnValue(
      new Promise((_, reject) => {
        fail = reject;
      }),
    );
    const { onClose, changeItems } = renderPanel([]);

    changeItems([pluginItem("late", loaded("a"))]);
    await act(async () => fail("offline"));

    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByTestId("plugin_notifications_group")).toBeNull();
  });

  it("shows the default plugin logo on the rows of a plugin without an image", async () => {
    renderPanel([pluginItem("bare", loaded("a"))], false);

    const row = await screen.findByTestId("plugin_notification_a");

    expect(PluginDefaultLogoUrl).toBeTruthy();
    expect(row.querySelector("img")).toHaveAttribute(
      "src",
      PluginDefaultLogoUrl,
    );
  });
});
