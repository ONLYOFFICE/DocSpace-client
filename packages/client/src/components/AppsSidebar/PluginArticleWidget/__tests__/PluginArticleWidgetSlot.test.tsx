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


import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router";
import { describe, expect, it, vi } from "vitest";

vi.mock("SRC_DIR/components/plugins/PluginWrappedComponent", () => ({
  default: () => <p data-testid="widget">widget</p>,
}));

import PluginArticleWidgetSlot from "../PluginArticleWidgetSlot";
import type { IArticleWidgetItemClient } from "SRC_DIR/helpers/plugins/types";

const item = (icon?: string): IArticleWidgetItemClient => ({
  component: () => null,
  icon,
  label: "File search",
  pluginName: "search",
});

const GoElsewhere = () => {
  const navigate = useNavigate();

  return (
    <button type="button" onClick={() => navigate("/p/results")}>
      go
    </button>
  );
};

const renderSlot = (slotItem: IArticleWidgetItemClient, showText: boolean) =>
  render(
    <MemoryRouter initialEntries={["/rooms/shared"]}>
      <PluginArticleWidgetSlot item={slotItem} showText={showText} />
      <GoElsewhere />
    </MemoryRouter>,
  );

describe("PluginArticleWidgetSlot", () => {
  it("renders the widget in the expanded sidebar", () => {
    renderSlot(item(), true);

    expect(screen.getByTestId("widget")).toBeInTheDocument();
  });

  it("leaves a collapsed sidebar alone when the widget has no icon", () => {
    renderSlot(item(), false);

    expect(screen.queryByTestId("article-plugin-widget")).toBeNull();
  });

  it("opens the widget from the icon and closes it once the page changes", () => {
    renderSlot(item("https://portal.test/search.svg"), false);

    expect(screen.queryByTestId("widget")).toBeNull();

    fireEvent.click(screen.getByText("File search"));

    expect(screen.getByTestId("widget")).toBeInTheDocument();

    act(() => {
      fireEvent.click(screen.getByText("go"));
    });

    expect(screen.queryByTestId("widget")).toBeNull();
  });
});
