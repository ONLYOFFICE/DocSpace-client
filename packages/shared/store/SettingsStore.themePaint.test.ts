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


import { describe, expect, it, vi } from "vitest";

vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  default: { on: vi.fn(), off: vi.fn(), emit: vi.fn() },
}));

vi.mock("@onlyoffice/apps-ui-kit/utils/get-system-theme", () => ({
  getSystemTheme: vi.fn(() => "Base"),
}));

import { ThemeKeys } from "@onlyoffice/apps-ui-kit/enums";
import type { TTheme } from "@onlyoffice/apps-ui-kit/providers/theme";

import { SettingsStore } from "./SettingsStore";

const paint = (theme: TTheme) => ({ ...theme, painted: true }) as TTheme;

const isPainted = (theme: TTheme) =>
  (theme as TTheme & { painted?: boolean }).painted === true;

describe("SettingsStore.setThemePaint", () => {
  it("paints the current theme and every theme set after it", () => {
    const store = new SettingsStore();
    store.setTheme(ThemeKeys.DarkStr);

    store.setThemePaint(paint);

    expect(store.theme.isBase).toBe(false);
    expect(isPainted(store.theme)).toBe(true);

    store.setTheme(ThemeKeys.BaseStr);

    expect(store.theme.isBase).toBe(true);
    expect(isPainted(store.theme)).toBe(true);
  });

  it("brings back the stock theme when the paint is removed", () => {
    const store = new SettingsStore();
    store.setTheme(ThemeKeys.DarkStr);

    store.setThemePaint(paint);
    store.setThemePaint(null);

    expect(store.theme.isBase).toBe(false);
    expect(isPainted(store.theme)).toBe(false);
  });
});
