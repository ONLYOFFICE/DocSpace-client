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
import { Provider } from "mobx-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NewFilesBadge from "..";
import type { OpenedPanelProps } from "../NewFilesBadge.types";

vi.mock("../sub-components/NewFilesPanel", () => ({
  NewFilesPanel: ({ position }: OpenedPanelProps) => (
    <div data-testid="panel">{JSON.stringify(position)}</div>
  ),
}));

vi.mock("../sub-components/PluginNotifications/NotificationPanel", () => ({
  NotificationPanel: () => null,
}));

const renderBadge = (newFilesCount: number) =>
  render(
    <Provider
      dialogsStore={{
        newFilesPanelFolderId: null,
        setNewFilesPanelFolderId: vi.fn(),
      }}
    >
      <NewFilesBadge folderId={7} newFilesCount={newFilesCount} />
    </Provider>,
  );

describe("NewFilesBadge: the number on the badge", () => {
  it.each([
    ["no number for a file that is new by its status only", true as never, ""],
    ["the number of new files", 12, "12"],
    ["a cut number over 999", 1200, "999+"],
  ])("shows %s", (_, newFilesCount, text) => {
    renderBadge(newFilesCount);

    expect(screen.getByTestId("badge").textContent).toBe(text);
  });
});

describe("NewFilesBadge: where the panel opens and when hovering keeps it", () => {
  const badgeRects = { left: 191, right: 215, top: 410, bottom: 428, width: 24 };

  const stubWindow = (width: number, badge = badgeRects) => {
    vi.stubGlobal("innerWidth", width);
    vi.stubGlobal("innerHeight", 912);
    vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
      badge,
    ] as unknown as DOMRectList);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    stubWindow(630);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const openByHover = () => {
    renderBadge(12);

    fireEvent.mouseOver(screen.getByTestId("badge"));
    act(() => vi.advanceTimersByTime(1500));
  };

  it("opens the panel inside the window", () => {
    openByHover();

    const { left, top, maxHeight } = JSON.parse(
      screen.getByTestId("panel").textContent ?? "",
    );

    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + 400).toBeLessThanOrEqual(630);
    expect(top).toBeGreaterThanOrEqual(badgeRects.bottom);
    expect(top + maxHeight).toBeLessThanOrEqual(912);
  });

  it.each([
    ["over the badge", 193, 420],
    ["over the panel", 400, 600],
  ])("keeps a panel opened by hovering while the mouse is %s", (_, x, y) => {
    openByHover();

    fireEvent.mouseMove(document, { clientX: x, clientY: y });

    expect(screen.getByTestId("panel")).toBeTruthy();
  });

  it("keeps a panel beside a low badge while the mouse is over the badge", () => {
    stubWindow(1400, { ...badgeRects, top: 880, bottom: 898 });
    openByHover();

    fireEvent.mouseMove(document, { clientX: 200, clientY: 889 });

    expect(screen.getByTestId("panel")).toBeTruthy();
  });

  it("closes a panel opened by hovering when the mouse leaves it", () => {
    openByHover();

    fireEvent.mouseMove(document, { clientX: 20, clientY: 600 });

    expect(screen.queryByTestId("panel")).toBeNull();
  });
});
