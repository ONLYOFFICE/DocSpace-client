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

import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { observable, runInAction } from "mobx";

const { toastError, pluginStore } = vi.hoisted(() => ({
  toastError: vi.fn(),
  pluginStore: {} as Record<string, unknown>,
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: toastError },
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("SRC_DIR/store/useStore", () => ({
  useStore: () => pluginStore,
}));

import type { IItemBadge } from "@onlyoffice/docspace-plugin-sdk";

import PluginItemBadges from "..";

const ROOM_ID = 12;

const itemOf = (pluginName: string, badge: Partial<IItemBadge>) => ({
  key: pluginName,
  pluginName,
  rooms: { [ROOM_ID]: { icon: "icon.svg", tooltip: pluginName, ...badge } },
});

const state = observable({ items: [] as unknown[] }, {}, { deep: false });

const dispatchMessage = vi.fn();

const setItems = (...items: ReturnType<typeof itemOf>[]) =>
  runInAction(() => {
    state.items = items;
  });

const renderBadges = (isTile = false) => {
  const onRowClick = vi.fn();
  const onRowDoubleClick = vi.fn();

  render(
    <div onClick={onRowClick} onDoubleClick={onRowDoubleClick}>
      <PluginItemBadges roomId={ROOM_ID} isTile={isTile} />
    </div>,
  );

  return { user: userEvent.setup(), onRowClick, onRowDoubleClick };
};

describe("<PluginItemBadges />", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setItems();

    Object.defineProperty(pluginStore, "itemBadgeItemsList", {
      configurable: true,
      get: () => state.items,
    });
    pluginStore.getPluginIconUrl = (name: string, icon: string) =>
      `/${name}/${icon}`;
    pluginStore.dispatchMessage = dispatchMessage;
  });

  it("draws nothing for a room without badges and shows one once it is set", async () => {
    renderBadges();
    expect(screen.queryByTestId("plugin_item_badges")).not.toBeInTheDocument();

    setItems(itemOf("meet", { label: 3, tooltip: "Meeting is running" }));

    const badge = await screen.findByRole("img", {
      name: "Meeting is running, 3",
    });
    expect(badge).toHaveTextContent("3");
  });

  it.each([
    ["a number, zero too, in the list", 0, false, "0"],
    ["a number, zero too, in a tile", 0, true, "0"],
    ["a text in the list", "draft", false, "draft"],
    ["no text in a tile", "draft", true, ""],
  ])("shows %s", (_, label, isTile, shown) => {
    setItems(itemOf("meet", { label }));
    renderBadges(isTile);

    expect(screen.getByTestId("plugin_item_badge").textContent).toBe(shown);
    expect(
      screen.getByRole("img", { name: `meet, ${label}` }),
    ).toBeInTheDocument();
  });

  it("runs the action of a badge once on a double click and keeps it from the row", async () => {
    const message = { actions: [] };
    setItems(itemOf("meet", { onClick: () => message }));
    const { user, onRowClick, onRowDoubleClick } = renderBadges();

    await user.dblClick(screen.getByRole("button", { name: "meet" }));

    expect(dispatchMessage).toHaveBeenCalledExactlyOnceWith({
      message,
      pluginName: "meet",
    });
    expect(onRowClick).not.toHaveBeenCalled();
    expect(onRowDoubleClick).not.toHaveBeenCalled();
  });

  it("takes a badge whose action is not a function for a mark", () => {
    setItems(itemOf("meet", { onClick: "open" as unknown as () => void }));
    renderBadges();

    expect(screen.getByRole("img", { name: "meet" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("keeps a double click on a mark from the row", async () => {
    setItems(itemOf("meet", {}));
    const { user, onRowDoubleClick } = renderBadges();

    await user.dblClick(screen.getByRole("img", { name: "meet" }));

    expect(onRowDoubleClick).not.toHaveBeenCalled();
  });

  it("tells about a failed action", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    setItems(
      itemOf("meet", {
        onClick: () => Promise.reject<void>(new Error("offline")),
      }),
    );
    const { user } = renderBadges();

    await user.click(screen.getByRole("button", { name: "meet" }));

    expect(toastError).toHaveBeenCalledWith(
      "Common:SomethingWentWrong",
      "meet",
    );
    expect(dispatchMessage).not.toHaveBeenCalled();
  });

  it("shows the first badge and opens the rest from the counter", async () => {
    const openApproval = vi.fn();
    setItems(
      itemOf("calls", {}),
      itemOf("approvals", { onClick: openApproval }),
      itemOf("tasks", {}),
    );
    const { user, onRowClick } = renderBadges();

    expect(screen.getAllByTestId("plugin_item_badge")).toHaveLength(1);

    const more = screen.getByTestId("plugin_item_badges_more");
    expect(more).toHaveTextContent("+2");
    expect(more).toHaveAccessibleName("+2, approvals, tasks");

    await user.click(more);
    await user.click(await screen.findByText("approvals"));

    expect(openApproval).toHaveBeenCalledOnce();
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("opens the rest with Enter without running the first of them", async () => {
    const openApproval = vi.fn();
    setItems(itemOf("calls", {}), itemOf("approvals", { onClick: openApproval }));
    const { user } = renderBadges();
    const more = screen.getByTestId("plugin_item_badges_more");
    more.focus();

    await user.keyboard("{Enter}");

    expect(await screen.findByText("approvals")).toBeInTheDocument();
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(openApproval).not.toHaveBeenCalled();

    await user.keyboard("{Enter}");

    expect(openApproval).toHaveBeenCalledOnce();
    expect(more).toHaveAttribute("aria-expanded", "false");
  });
});
