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
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import type { TPluginRow } from "SRC_DIR/helpers/plugins/rows";

import { IncompatibleNote, RowNote } from "../cells";

vi.mock("@onlyoffice/apps-ui-kit/components/tooltip", () => ({
  Tooltip: ({ id, getContent }: { id: string; getContent: () => ReactNode }) => (
    <div data-testid="note-tooltip" id={id}>
      {getContent()}
    </div>
  ),
}));

const row = (overrides: Partial<TPluginRow>) =>
  ({
    name: "weather",
    compatible: true,
    isNotLoaded: false,
    ...overrides,
  }) as unknown as TPluginRow;

const expectTooltipOf = (testId: string, ...texts: string[]) => {
  const icon = screen.getByTestId(testId);

  expect(icon).toHaveAttribute("tabindex", "0");
  expect(screen.queryByTestId("note-tooltip")).toBeNull();
  expect(icon).not.toHaveAttribute("aria-describedby");

  fireEvent.mouseEnter(icon);
  const tooltip = screen.getByTestId("note-tooltip");
  expect(icon).toHaveAttribute("data-tooltip-id", tooltip.id);
  expect(icon).toHaveAttribute("aria-describedby", tooltip.id);
  for (const text of texts) expect(tooltip).toHaveTextContent(text);

  fireEvent.mouseLeave(icon);
  expect(screen.queryByTestId("note-tooltip")).toBeNull();
};

describe("plugin row notes", () => {
  it("names on hover why a personal plugin is not loaded yet", () => {
    render(<RowNote row={row({ isNotLoaded: true })} />);

    expectTooltipOf(
      "plugin_not_loaded_weather_icon",
      "WebPlugins:PluginNotLoaded",
      "WebPlugins:PersonalPluginNotLoaded",
    );
  });

  it("shows and hides the note tooltip on keyboard focus and blur", () => {
    render(<RowNote row={row({ isNotLoaded: true })} />);

    const icon = screen.getByTestId("plugin_not_loaded_weather_icon");

    fireEvent.focus(icon);
    const tooltip = screen.getByTestId("note-tooltip");
    expect(icon).toHaveAttribute("aria-describedby", tooltip.id);
    expect(tooltip).toHaveTextContent("WebPlugins:PluginNotLoaded");
    expect(tooltip).toHaveTextContent("WebPlugins:PersonalPluginNotLoaded");

    fireEvent.blur(icon);
    expect(screen.queryByTestId("note-tooltip")).toBeNull();
    expect(icon).not.toHaveAttribute("aria-describedby");
  });

  it("heads the reason of a failed load with the failure", () => {
    render(
      <RowNote
        row={row({
          plugin: { loadError: { kind: "no-default-export" } },
        } as Partial<TPluginRow>)}
      />,
    );

    expectTooltipOf(
      "plugin_load_error_weather_icon",
      "WebPlugins:PluginLoadFailed",
      "WebPlugins:PluginNoDefaultExport",
    );
  });

  it("names on hover why a plugin is not compatible", () => {
    render(<IncompatibleNote row={row({ compatible: false })} />);

    expectTooltipOf("plugin_incompatible_weather_icon", "PluginIsNotCompatible");
  });
});
