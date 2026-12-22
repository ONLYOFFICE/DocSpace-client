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

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Actions, type INotificationPanel } from "@onlyoffice/docspace-plugin-sdk";

const toastError = vi.hoisted(() => vi.fn());

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: toastError },
}));

import { PLUGIN_WAIT_MS } from "SRC_DIR/helpers/plugins/utils";

import { NotificationPanel } from "../NotificationPanel";

const MESSAGE = { actions: [Actions.updateArticleNavigationItems] };

const CHAT = {
  id: "chat",
  date: "2026-12-21T09:30:00",
  title: "Kate Morgan",
  text: "Can you look at the budget today?",
};

const renderPanel = (notifications: INotificationPanel) => {
  const dispatchMessage = vi.fn();
  const onClose = vi.fn();

  const { unmount } = render(
    <Provider
      settingsStore={{ culture: "en" }}
      pluginStore={{
        dispatchMessage,
        getPluginIconUrl: (name: string, icon: string) => `/${name}/${icon}`,
      }}
    >
      <NotificationPanel
        position={{ top: 0, left: 0, maxHeight: 400 }}
        onClose={onClose}
        source={{
          key: "chat",
          pluginName: "messenger",
          label: "Chat",
          notifications,
        }}
        icon="/messenger/item.svg"
      />
    </Provider>,
  );

  return { dispatchMessage, onClose, unmount };
};

const markAsReadButton = () => screen.getByTestId("mark_as_read_button");

const expectErrorOfChat = () =>
  expect(toastError.mock.calls).toEqual([
    ["Common:SomethingWentWrong", "Chat"],
  ]);

describe("NotificationPanel", () => {
  beforeEach(() => {
    toastError.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("lists the messages the plugin loads, with its icons and attachments", async () => {
    renderPanel({
      onLoad: async () => ({
        notifications: [
          { ...CHAT, attachments: [{ title: "Q4.xlsx" }] },
          { id: "ticket", date: CHAT.date, title: "Ticket", icon: "ticket.svg" },
        ],
      }),
    });

    const chat = await screen.findByTestId("plugin_notification_chat");
    expect(chat).toHaveTextContent("Kate Morgan");
    expect(chat).toHaveTextContent("Can you look at the budget today?");
    expect(chat).toHaveTextContent("Q4.xlsx");
    expect(within(chat).queryByRole("button")).toBeNull();
    expect(within(chat).getByTestId("mocked-react-svg")).toBeInTheDocument();
    expect(
      screen.getByTestId("plugin_notification_ticket").querySelector("img"),
    ).toHaveAttribute("src", "/messenger/ticket.svg");
    expect(screen.queryByTestId("mark_as_read_button")).toBeNull();
  });

  it("draws an avatar as a picture, an SVG one too", async () => {
    renderPanel({
      onLoad: async () => ({
        notifications: [{ ...CHAT, avatar: "https://chat.example/42.svg" }],
      }),
    });

    const chat = await screen.findByTestId("plugin_notification_chat");

    expect(chat.querySelector("img")).toHaveAttribute(
      "src",
      "https://chat.example/42.svg",
    );
    expect(within(chat).queryByTestId("mocked-react-svg")).toBeNull();
  });

  it("closes on a click and runs what the message returned for its plugin", async () => {
    const { dispatchMessage, onClose } = renderPanel({
      onLoad: async () => ({
        notifications: [{ ...CHAT, onClick: () => MESSAGE }],
      }),
    });

    await userEvent.click(await screen.findByRole("button"));

    expect(onClose).toHaveBeenCalledOnce();
    expect(dispatchMessage).toHaveBeenCalledWith({
      message: MESSAGE,
      pluginName: "messenger",
    });
  });

  it.each([
    ["file", "Q4.xlsx", "/p/viewer"],
    ["location", "Common:OpenLocation", "/rooms/shared/7"],
  ])("closes on a click on the attachment's %s and runs its own action", async (_, name, navigatePath) => {
    const to = (path: string) => () => ({
      actions: [Actions.navigate],
      navigatePath: path,
    });
    const { dispatchMessage, onClose } = renderPanel({
      onLoad: async () => ({
        notifications: [
          {
            ...CHAT,
            onClick: () => MESSAGE,
            attachments: [
              {
                title: "Q4.xlsx",
                onClick: to("/p/viewer"),
                onLocationClick: to("/rooms/shared/7"),
              },
            ],
          },
        ],
      }),
    });

    await userEvent.click(await screen.findByRole("button", { name }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(dispatchMessage.mock.calls).toEqual([
      [
        {
          message: { actions: [Actions.navigate], navigatePath },
          pluginName: "messenger",
        },
      ],
    ]);
  });

  it("marks as read once and closes when the plugin is done", async () => {
    const onMarkAsRead = vi.fn(async () => MESSAGE);
    const { dispatchMessage, onClose } = renderPanel({
      onLoad: async () => ({ notifications: [CHAT] }),
      onMarkAsRead,
    });
    await screen.findByTestId("plugin_notification_chat");

    markAsReadButton().focus();
    await userEvent.keyboard("{Enter}");

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onMarkAsRead).toHaveBeenCalledOnce();
    expect(dispatchMessage).toHaveBeenCalledWith({
      message: MESSAGE,
      pluginName: "messenger",
    });
  });

  it("leaves a panel opened later alone when the marking ends after its own was closed", async () => {
    let finish = () => {};
    const onMarkAsRead = () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      });
    const { onClose, unmount } = renderPanel({
      onLoad: async () => ({ notifications: [CHAT] }),
      onMarkAsRead,
    });
    await screen.findByTestId("plugin_notification_chat");
    await userEvent.click(markAsReadButton());

    unmount();
    await act(async () => finish());

    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes with an error toast when marking as read fails", async () => {
    const { onClose } = renderPanel({
      onLoad: async () => ({ notifications: [CHAT] }),
      onMarkAsRead: async (): Promise<void> => {
        throw new Error("offline");
      },
    });
    await screen.findByTestId("plugin_notification_chat");

    await userEvent.click(markAsReadButton());

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expectErrorOfChat();
  });

  it.each([
    ["rejects", () => Promise.reject(new Error("offline"))],
    ["returns no list", async () => ({}) as never],
    ["returns an empty entry", async () => ({ notifications: [null] }) as never],
    [
      "returns a title that is no text",
      async () => ({ notifications: [{ ...CHAT, title: {} }] }) as never,
    ],
  ])("closes with an error toast when the plugin %s", async (_, onLoad) => {
    const { onClose } = renderPanel({ onLoad, onMarkAsRead: vi.fn() });

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expectErrorOfChat();
  });

  it("calls the plugin's functions as methods of their objects", async () => {
    class Message {
      id = CHAT.id;

      date = CHAT.date;

      title = CHAT.title;

      message = MESSAGE;

      attachments = [
        {
          title: "Q4.xlsx",
          message: MESSAGE,
          onClick() {
            return this.message;
          },
          onLocationClick() {
            return this.message;
          },
        },
      ];

      onClick() {
        return this.message;
      }
    }

    class Chats implements INotificationPanel {
      private messages = [new Message()];

      async onLoad() {
        return { notifications: this.messages };
      }

      async onMarkAsRead() {
        return this.messages[0].message;
      }
    }

    const { dispatchMessage } = renderPanel(new Chats());
    const chat = await screen.findByTestId("plugin_notification_chat");

    for (const button of within(chat).getAllByRole("button"))
      await userEvent.click(button);
    await userEvent.click(markAsReadButton());

    await waitFor(() => expect(dispatchMessage).toHaveBeenCalledTimes(4));
    expect(toastError).not.toHaveBeenCalled();
  });

  it("stops waiting for a plugin that never answers", async () => {
    vi.useFakeTimers();
    const { onClose } = renderPanel({ onLoad: () => new Promise(() => {}) });
    expect(screen.getByTestId("plugin_notifications_loader")).toBeVisible();

    await act(() => vi.advanceTimersByTimeAsync(PLUGIN_WAIT_MS));

    expect(onClose).toHaveBeenCalledOnce();
    expectErrorOfChat();
  });

  it("closes with an error toast when the plugin never finishes marking", async () => {
    vi.useFakeTimers();
    const { onClose } = renderPanel({
      onLoad: async () => ({ notifications: [CHAT] }),
      onMarkAsRead: () => new Promise<void>(() => {}),
    });
    await act(() => vi.advanceTimersByTimeAsync(0));

    fireEvent.click(markAsReadButton());
    await act(() => vi.advanceTimersByTimeAsync(PLUGIN_WAIT_MS));

    expect(onClose).toHaveBeenCalledOnce();
    expectErrorOfChat();
  });
});
