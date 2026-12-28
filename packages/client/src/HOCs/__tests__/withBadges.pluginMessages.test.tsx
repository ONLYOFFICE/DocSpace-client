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

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FolderType, RoomsType } from "@docspace/shared/enums";

vi.mock("mobx-react", () => ({
  inject: () => (component: unknown) => component,
  observer: (component: unknown) => component,
}));

// The row's badges, reduced to the new files badge.
vi.mock("@docspace/shared/components/badges", () => ({
  default: ({
    showNew,
    newFilesBadge,
  }: {
    showNew: boolean;
    newFilesBadge: React.ReactNode;
  }) => (showNew ? newFilesBadge : null),
}));

vi.mock("SRC_DIR/components/NewFilesBadge", () => ({
  default: ({
    newFilesCount,
    pluginItems,
  }: {
    newFilesCount: number;
    pluginItems: { count: number }[];
  }) => (
    <span data-testid="new_files_badge">
      {[newFilesCount, ...pluginItems.map(({ count }) => count)].join("+")}
    </span>
  ),
}));

vi.mock("SRC_DIR/components/EditorsTooltip", () => ({ default: () => null }));
vi.mock("SRC_DIR/components/PluginItemBadges", () => ({ default: () => null }));

const { default: withBadges } = await import("../withBadges");

const Row = ({ badgesComponent }: { badgesComponent: React.ReactNode }) => (
  <div>{badgesComponent}</div>
);
const RowWithBadges = withBadges(Row) as unknown as React.FC<
  Record<string, unknown>
>;

const room = {
  id: 10,
  title: "Contracts",
  isRoom: true,
  roomType: RoomsType.CustomRoom,
  private: false,
  new: 0,
};

const articleBadgeItems = [
  {
    key: "room-chats",
    section: "rooms",
    label: "Room chat",
    count: 1,
    rooms: { 10: 3 },
    pluginName: "chat",
    notifications: { onLoad: async () => ({ notifications: [] }) },
  },
];

const renderRow = (props: Record<string, unknown> = {}) =>
  render(
    <RowWithBadges
      t={(key: string) => key}
      item={room}
      articleBadgeItems={articleBadgeItems}
      {...props}
    />,
  );

const badge = () => screen.queryByTestId("new_files_badge");

describe("withBadges: plugin messages on a room in the list", () => {
  it("shows the plugin's number on a room without new files", () => {
    renderRow();
    expect(badge()).toHaveTextContent("0+3");
  });

  it("leaves the plugin's number out on a private room and keeps its new files", () => {
    const { unmount } = renderRow({ item: { ...room, private: true } });
    expect(badge()).toBeNull();
    unmount();

    renderRow({ item: { ...room, private: true, new: 2 } });
    expect(badge()).toHaveTextContent(/^2$/);
  });

  it.each([
    ["a template", FolderType.RoomTemplates],
    ["an archived room", FolderType.Archive],
    ["an AI Chat room", FolderType.AiHub],
  ])("shows no plugin's number on %s and keeps its new files", (_, rootFolderType) => {
    const { unmount } = renderRow({ item: { ...room, rootFolderType } });
    expect(badge()).toBeNull();
    unmount();

    renderRow({ item: { ...room, rootFolderType, new: 2 } });
    expect(badge()).toHaveTextContent(/^2$/);
  });

  it("shows no badge in a public room opened by link", () => {
    renderRow({ isPublicRoom: true });
    expect(badge()).toBeNull();
  });

  it("shows no plugin's number on a folder with the id of a room", () => {
    renderRow({ item: { ...room, isRoom: false, roomType: undefined } });
    expect(badge()).toBeNull();
  });
});
