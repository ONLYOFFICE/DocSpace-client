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

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { observable, runInAction } from "mobx";
import { Provider } from "mobx-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Actions } from "@onlyoffice/docspace-plugin-sdk";

import type { INotificationCardClient } from "SRC_DIR/helpers/plugins/types";

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: toastError },
}));

import { PluginNotificationCards } from "..";
import { getCardTimeout } from "../PluginNotificationCards.utils";

const CARDS_HEIGHT = "--plugin-cards-height";

let publishSize: VoidFunction;

class ResizeObserverStub {
  constructor(callback: VoidFunction) {
    publishSize = callback;
  }

  observe = vi.fn();

  disconnect = vi.fn();
}

const card = (
  pluginName: string,
  extra: Partial<INotificationCardClient> = {},
): INotificationCardClient => ({
  pluginName,
  id: "1",
  title: `Title of ${pluginName}`,
  ...extra,
});

const renderCards = (...initial: INotificationCardClient[]) => {
  const cards = observable.map(
    initial.map((item) => [item.pluginName, item] as const),
    { deep: false },
  );
  const dispatchMessage = vi.fn();
  const closeNotificationCard = vi.fn((name: string) =>
    runInAction(() => cards.delete(name)),
  );

  const pluginStore = {
    get notificationCardsArray() {
      return Array.from(cards.values());
    },
    dispatchMessage,
    closeNotificationCard,
    getPluginIconUrl: (name: string, icon: string) => `/${name}/${icon}`,
    getPluginImageUrl: (name: string) => `/${name}/logo.svg`,
  };

  const view = render(
    <Provider pluginStore={pluginStore}>
      <PluginNotificationCards />
    </Provider>,
  );

  const show = (item: INotificationCardClient) =>
    act(() => runInAction(() => cards.set(item.pluginName, item)));

  return { ...view, show, dispatchMessage, closeNotificationCard };
};

const cardOf = (pluginName: string) =>
  screen.getByTestId(`plugin_notification_card_${pluginName}`);

const queryCard = (pluginName: string) =>
  screen.queryByTestId(`plugin_notification_card_${pluginName}`);

describe("PluginNotificationCards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("names the card by its title and text and takes no focus", () => {
    renderCards(card("calls", { title: "Alice is calling", text: "Video call" }));

    const group = screen.getByRole("group", { name: "Alice is calling" });

    expect(group).toHaveAccessibleDescription("Video call");
    expect(group.parentElement).toHaveAttribute("aria-live", "polite");
    expect(document.body).toHaveFocus();
  });

  it("draws the plugin's picture, the card's own icon or the person's initials", () => {
    renderCards(
      card("plain"),
      card("own", { icon: "phone.svg" }),
      card("person", { title: "Alice Sherman", avatar: "" }),
    );

    expect(cardOf("plain").querySelector("img")).toHaveAttribute(
      "src",
      "/plain/logo.svg",
    );
    expect(cardOf("own").querySelector("img")).toHaveAttribute(
      "src",
      "/own/phone.svg",
    );
    expect(within(cardOf("person")).getByText("AS")).toBeInTheDocument();
  });

  it("shows three cards at most and gives the freed place to the next one", async () => {
    renderCards(card("a"), card("b"), card("c"), card("d"));

    expect(cardOf("c")).toBeVisible();
    expect(cardOf("d")).not.toBeVisible();

    await userEvent.click(
      within(cardOf("a")).getByTestId("plugin_notification_card_close"),
    );

    expect(queryCard("a")).not.toBeInTheDocument();
    expect(cardOf("d")).toBeVisible();
  });

  it("closes the card on an answer and handles what the answer returns", async () => {
    const onClose = vi.fn();
    const message = { actions: [Actions.navigate], navigatePath: "/calls/1" };

    const { dispatchMessage } = renderCards(
      card("calls", {
        onClose,
        buttons: [
          { label: "Accept", primary: true, onClick: async () => message },
          { label: "Decline" },
          { label: "Third" },
        ],
      }),
    );

    expect(screen.queryByText("Third")).not.toBeInTheDocument();

    await userEvent.click(screen.getByText("Accept"));

    expect(queryCard("calls")).not.toBeInTheDocument();
    expect(dispatchMessage).toHaveBeenCalledWith({
      message,
      pluginName: "calls",
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("leaves out a card that cannot be drawn and keeps the others", () => {
    const { closeNotificationCard } = renderCards(
      card("broken", { title: {} as string }),
      card("calls", { buttons: null as unknown as undefined }),
    );

    expect(queryCard("broken")).not.toBeInTheDocument();
    expect(closeNotificationCard).toHaveBeenCalledWith("broken", "1");
    expect(cardOf("calls")).toBeInTheDocument();
  });

  it("tells the user when an answer fails", async () => {
    renderCards(
      card("calls", {
        buttons: [
          {
            label: "Accept",
            onClick: () => Promise.reject<void>(new Error("down")),
          },
        ],
      }),
    );

    await userEvent.click(screen.getByText("Accept"));

    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining("SomethingWentWrong"),
      "calls",
    );
  });

  it("reports a card closed with the cross or Escape, and keeps its keys from the page", async () => {
    const onClose = vi.fn();
    const onPageKey = vi.fn();
    document.addEventListener("keydown", onPageKey);

    const { show } = renderCards(card("calls", { onClose }));

    await userEvent.click(screen.getByTestId("plugin_notification_card_close"));
    expect(onClose).toHaveBeenCalledTimes(1);

    show(card("calls", { id: "2", onClose }));
    act(() => screen.getByTestId("plugin_notification_card_close").focus());
    await userEvent.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledTimes(2);
    expect(queryCard("calls")).not.toBeInTheDocument();
    expect(onPageKey).not.toHaveBeenCalled();

    document.removeEventListener("keydown", onPageKey);
  });

  it("closes the card after its timeout, counted anew from an update", () => {
    vi.useFakeTimers();
    const onClose = vi.fn();

    const { show } = renderCards(card("calls", { timeout: 1000, onClose }));

    act(() => vi.advanceTimersByTime(900));
    show(card("calls", { timeout: 1000, onClose, text: "Still ringing" }));
    act(() => vi.advanceTimersByTime(900));

    expect(cardOf("calls")).toHaveTextContent("Still ringing");
    expect(onClose).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(100));

    expect(queryCard("calls")).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("counts the timeout of a card that waits for a free place", () => {
    vi.useFakeTimers();
    const onClose = vi.fn();

    renderCards(
      card("a"),
      card("b"),
      card("c"),
      card("d", { timeout: 1000, onClose }),
    );
    act(() => vi.advanceTimersByTime(1000));

    expect(queryCard("d")).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("waits for an answer without a timeout, or with one no timer can hold", () => {
    expect(getCardTimeout()).toBeUndefined();
    expect(getCardTimeout(0)).toBeUndefined();
    expect(getCardTimeout(-5)).toBeUndefined();
    expect(getCardTimeout(Number.POSITIVE_INFINITY)).toBeUndefined();
    expect(getCardTimeout(30000)).toBe(30000);
  });

  it("publishes the height of the cards for the toasts under them", () => {
    const { unmount } = renderCards(card("calls"));
    const stack = cardOf("calls").parentElement as HTMLElement;
    vi.spyOn(stack, "offsetHeight", "get").mockReturnValue(148);

    publishSize();
    const { style } = document.documentElement;
    expect(style.getPropertyValue(CARDS_HEIGHT)).toBe("148px");

    unmount();
    expect(style.getPropertyValue(CARDS_HEIGHT)).toBe("");
  });
});
