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

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { TPluginRow } from "SRC_DIR/helpers/plugins/rows";

vi.mock("@onlyoffice/apps-ui-kit/components/table", () => ({
  TableRow: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  TableCell: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

// Rendered whenever mounted, whatever isOpen says: the row must unmount the
// tooltip to close it, since the real one can stay in the page after a fast
// focus and blur.
vi.mock("@onlyoffice/apps-ui-kit/components/tooltip", () => ({
  Tooltip: ({ getContent }: { getContent: () => React.ReactNode }) => (
    <div data-testid="description-tooltip">{getContent()}</div>
  ),
}));

const TableRow = (await import("../TableRow")).default;

const row = {
  key: "member:u1:weather-now",
  owner: "member",
  name: "weather-now",
  title: "Weather now",
  version: "1.0.0",
  compatible: true,
  enabled: true,
  description: "Shows the weather",
  createOn: new Date("2026-11-24T10:12:00Z"),
  scopes: ["ContextMenu"],
  createBy: { id: "u1", displayName: "Anna", avatarSmall: "" },
  createByType: "User",
  createByIsOwner: false,
  isNotLoaded: false,
} as unknown as TPluginRow;

const actions = {
  isSwitching: () => false,
  onToggle: vi.fn(),
  onInfo: vi.fn(),
  onSettings: vi.fn(),
  onDelete: vi.fn(),
};

const renderRow = (rights = { isAdmin: true }) =>
  render(
    <TableRow
      row={row}
      language="en"
      rights={{ canDeleteWorkspace: true, canDeleteSystem: false, ...rights }}
      isMe={false}
      hideColumns={false}
      hiddenColumns={[]}
      {...actions}
    />,
  );

describe("TableRow", () => {
  it("shows the description while the plugin name has keyboard focus", () => {
    renderRow();

    const title = screen.getByTestId("title_user_plugin_u1_weather-now");

    expect(screen.queryByTestId("description-tooltip")).toBeNull();

    fireEvent.focus(title);
    expect(screen.getByTestId("description-tooltip")).toHaveTextContent(
      "Shows the weather",
    );

    fireEvent.blur(title);
    expect(screen.queryByTestId("description-tooltip")).toBeNull();
  });

  it("shows the description while the pointer is over the plugin name", () => {
    renderRow();

    const title = screen.getByTestId("title_user_plugin_u1_weather-now");

    fireEvent.mouseEnter(title);
    expect(screen.getByTestId("description-tooltip")).toHaveTextContent(
      "Shows the weather",
    );

    fireEvent.mouseLeave(title);
    expect(screen.queryByTestId("description-tooltip")).toBeNull();
  });

  it("switches the plugin with its toggle", () => {
    renderRow();

    fireEvent.click(screen.getByTestId("toggle-button-input"));

    expect(actions.onToggle).toHaveBeenCalledWith(row);
  });

  it("names the plugin and its author for the toggle", () => {
    renderRow();

    expect(screen.getByLabelText("Weather now, Anna")).toBeInTheDocument();
  });
});
