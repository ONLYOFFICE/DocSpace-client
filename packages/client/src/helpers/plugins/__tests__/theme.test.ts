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


import { afterEach, describe, it, expect } from "vitest";
import type { IThemeItem } from "@onlyoffice/docspace-plugin-sdk";

import { ThemeKeys } from "@docspace/shared/enums";

import { PluginThemeBase } from "../enums";
import {
  buildPaletteCss,
  collectThemeRules,
  getAccountPluginTheme,
  getThemeBaseKey,
  paintPreviewVars,
  paintStockTheme,
  pickPalette,
  repaintColors,
  repaintTheme,
  resolvePluginTheme,
  toThemeItems,
} from "../theme";

const isColor = (value: string) => !value.includes("url(");

const nord = {
  background: "#2e3440",
  sidebar: "#282d38",
  divider: "#434c5e",
  text: "#eceff4",
  muted: "#8a96ad",
};

describe("pickPalette", () => {
  it("keeps the roles with color values", () => {
    expect(
      pickPalette({ background: "#f7f0e1", text: "rgb(67 53 42)" }, isColor),
    ).toEqual({ background: "#f7f0e1", text: "rgb(67 53 42)" });
  });

  it("drops unknown roles and values that are not colors", () => {
    expect(
      pickPalette(
        {
          accent: "#ff0000",
          "--background-color": "#ffffff",
          background: "url(https://example.com/a.png)",
          text: 12,
        },
        isColor,
      ),
    ).toEqual({});
  });

  it("returns nothing for a missing or non-object value", () => {
    expect(pickPalette(undefined, isColor)).toEqual({});
    expect(pickPalette("background: red", isColor)).toEqual({});
  });
});

describe("toThemeItems", () => {
  it("keys themes by plugin and theme key and drops invalid ones", () => {
    const items = toThemeItems(
      "theme-pack",
      new Map<string, IThemeItem>([
        [
          "nord",
          {
            key: "nord",
            label: "Nord",
            base: PluginThemeBase.dark,
            palette: { background: "#2e3440", sidebar: "url(x)" },
          },
        ],
        [
          "nolabel",
          { key: "nolabel", label: "", base: PluginThemeBase.dark, palette: {} },
        ],
        [
          "blanklabel",
          {
            key: "blanklabel",
            label: "   ",
            base: PluginThemeBase.dark,
            palette: {},
          },
        ],
        [
          "blankkey",
          {
            key: "   ",
            label: "Blank key",
            base: PluginThemeBase.dark,
            palette: {},
          },
        ],
        [
          "toolong",
          {
            key: "a".repeat(245),
            label: "Too long",
            base: PluginThemeBase.dark,
            palette: {},
          },
        ],
        [
          "nobase",
          {
            key: "nobase",
            label: "No base",
            base: "sepia" as PluginThemeBase,
            palette: {},
          },
        ],
      ]),
      isColor,
    );

    expect(Array.from(items.keys())).toEqual(["theme-pack:nord"]);
    expect(items.get("theme-pack:nord")).toEqual({
      key: "nord",
      label: "Nord",
      base: PluginThemeBase.dark,
      palette: { background: "#2e3440" },
      pluginName: "theme-pack",
      variant: "theme-pack:nord",
    });
  });
});

describe("getThemeBaseKey", () => {
  it("maps the plugin theme base to the portal theme", () => {
    expect(getThemeBaseKey(PluginThemeBase.light)).toBe(ThemeKeys.BaseStr);
    expect(getThemeBaseKey(PluginThemeBase.dark)).toBe(ThemeKeys.DarkStr);
  });
});

describe("repaintColors", () => {
  it("replaces each base color of a role, however it is written", () => {
    expect(repaintColors("#333333", PluginThemeBase.dark, nord)).toBe("#2e3440");
    expect(repaintColors("#FFF", PluginThemeBase.dark, nord)).toBe("#eceff4");
    expect(
      repaintColors("rgb(40, 40, 40)", PluginThemeBase.dark, nord),
    ).toBe("#282d38");
    expect(
      repaintColors("1px solid #474747", PluginThemeBase.dark, nord),
    ).toBe("1px solid #434c5e");
  });

  it("paints both base muted colors of the dark theme", () => {
    expect(
      repaintColors("#858585 #a3a9ae", PluginThemeBase.dark, nord),
    ).toBe("#8a96ad #8a96ad");
  });

  it("returns null when the value has no color of a role the palette sets", () => {
    expect(repaintColors("#4781d1", PluginThemeBase.dark, nord)).toBeNull();
    expect(repaintColors("#333333aa", PluginThemeBase.dark, nord)).toBeNull();
    expect(repaintColors("#3d3d3d", PluginThemeBase.dark, nord)).toBeNull();
    expect(repaintColors("4px", PluginThemeBase.dark, nord)).toBeNull();
  });

  it("reads the colors of the base the theme is drawn over", () => {
    expect(repaintColors("#333333", PluginThemeBase.light, nord)).toBe("#eceff4");
  });
});

describe("repaintTheme", () => {
  it("repaints every color of a nested theme and keeps the other values", () => {
    const theme = {
      isBase: false,
      backgroundColor: "#333333",
      fontSize: "13px",
      filesSection: {
        tableView: { row: { sideColor: "#858585", height: 48 } },
        borders: ["1px solid #474747", "1px solid #4781d1"],
      },
    };

    expect(repaintTheme(theme, PluginThemeBase.dark, nord)).toEqual({
      isBase: false,
      backgroundColor: "#2e3440",
      fontSize: "13px",
      filesSection: {
        tableView: { row: { sideColor: "#8a96ad", height: 48 } },
        borders: ["1px solid #434c5e", "1px solid #4781d1"],
      },
    });
    expect(theme.filesSection.tableView.row.sideColor).toBe("#858585");
  });
});

describe("collectThemeRules", () => {
  afterEach(() => {
    document.head.innerHTML = "";
  });

  const addStyle = (css: string) => {
    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
  };

  it("keeps the rules of the base that give a palette color, with their at-rules", () => {
    addStyle(`
      .dark { --background-color: #333333; --accent-main: #333333; --size: 4px; }
      .dark .button, .light .button, .other { --button-bg: #282828; }
      .darker .x { color: #333333; }
      .dark .y { color: #4781d1; }
      @media (max-width: 600px) { .dark .row { background-color: #474747; } }
    `);

    const rules = collectThemeRules(document.styleSheets, PluginThemeBase.dark);

    expect(rules.map(({ selector, conditions }) => [selector, conditions])).toEqual([
      [".dark", []],
      [".dark .button", []],
      [".dark .row", ["@media (max-width: 600px)"]],
    ]);
    expect(rules[0].declarations.map(([name]) => name)).toEqual([
      "--background-color",
    ]);
    expect(buildPaletteCss(rules, PluginThemeBase.dark, nord)).toBe(
      [
        ".dark { --background-color: #2e3440; }",
        ".dark .button { --button-bg: #282d38; }",
        "@media (max-width: 600px) { .dark .row { background-color: #434c5e; } }",
      ].join("\n"),
    );
  });

  it("takes the unscoped defaults of a component as the light base and leaves the dark overrides", () => {
    addStyle(`
      .input { --input-bg: #ffffff; }
      .dark .input, .input:hover { --input-border: #d0d5da; }
      .wrapper .dark .input { color: #333333; }
      .light .row { background-color: #eceef1; }
    `);

    expect(
      collectThemeRules(document.styleSheets, PluginThemeBase.light).map(
        ({ selector }) => selector,
      ),
    ).toEqual([".input", ".input:hover", ".light .row"]);
  });
});

describe("buildPaletteCss", () => {
  it("keeps the selectors and the importance, and skips declarations the palette leaves", () => {
    expect(
      buildPaletteCss(
        [
          {
            selector: ".dark .a, .dark .b",
            conditions: ["@supports (display: grid)"],
            declarations: [
              ["color", "#ffffff !important"],
              ["border-color", "#5c5c5c"],
            ],
          },
          { selector: ".dark .c", conditions: [], declarations: [["color", "#5c5c5c"]] },
        ],
        PluginThemeBase.dark,
        nord,
      ),
    ).toBe(
      "@supports (display: grid) { .dark .a, .dark .b { color: #eceff4 !important; } }",
    );
  });
});

describe("paintStockTheme", () => {
  const dark = { isBase: false, backgroundColor: "#333333" };
  const light = { isBase: true, backgroundColor: "#333333" };

  it("paints the theme of the plugin theme's base", () => {
    expect(paintStockTheme(dark, PluginThemeBase.dark, nord)).toEqual({
      isBase: false,
      backgroundColor: "#2e3440",
    });
  });

  it("leaves the other base as it is", () => {
    expect(paintStockTheme(light, PluginThemeBase.dark, nord)).toBe(light);
  });
});

describe("paintPreviewVars", () => {
  const buildVars = (accent: string) => ({
    "--preview-color": accent,
    "--preview-section-bg": "#333333",
    "--preview-loaders-theme-bg": "#858585",
  });

  it("paints the preview of the base with the palette", () => {
    expect(paintPreviewVars(buildVars, "Dark", "#4781d1", nord)).toEqual({
      "--preview-color": "#4781d1",
      "--preview-section-bg": "#2e3440",
      "--preview-loaders-theme-bg": "#8a96ad",
    });
  });

  it("keeps the accent even when it is a base color", () => {
    expect(paintPreviewVars(buildVars, "Dark", "#333333", nord)).toEqual({
      "--preview-color": "#333333",
      "--preview-section-bg": "#2e3440",
      "--preview-loaders-theme-bg": "#8a96ad",
    });
  });

  it("keeps the preview without a palette", () => {
    expect(paintPreviewVars(buildVars, "Dark", "#333333")).toEqual(
      buildVars("#333333"),
    );
  });
});

describe("resolvePluginTheme", () => {
  const css = ".dark { --background-color: #2e3440; }";

  it("applies and caches the css of the chosen theme", () => {
    expect(
      resolvePluginTheme({
        variant: "theme-pack:nord",
        css,
        isPending: false,
        cache: null,
      }),
    ).toEqual({ css, cache: { variant: "theme-pack:nord", css } });
  });

  it("uses the cache while the plugins are loading", () => {
    const cache = { variant: "theme-pack:nord", css };

    expect(
      resolvePluginTheme({
        variant: "theme-pack:nord",
        css: null,
        isPending: true,
        cache,
      }),
    ).toEqual({ css, cache });
  });

  it("ignores a cache of another theme while the plugins are loading", () => {
    const cache = { variant: "other:theme", css };

    expect(
      resolvePluginTheme({
        variant: "theme-pack:nord",
        css: null,
        isPending: true,
        cache,
      }),
    ).toEqual({ css: null, cache });
  });

  it("uses the cache while the account is loading", () => {
    const cache = { variant: "theme-pack:nord", css };

    expect(resolvePluginTheme({ css: null, isPending: true, cache })).toEqual({
      css,
      cache,
    });
  });

  it("draws no cached theme for an account without one while the plugins are loading", () => {
    const cache = { variant: "theme-pack:nord", css };

    expect(
      resolvePluginTheme({ variant: null, css: null, isPending: true, cache }),
    ).toEqual({ css: null, cache });
  });

  it("drops the theme once the plugins loaded without it", () => {
    expect(
      resolvePluginTheme({
        variant: "theme-pack:nord",
        css: null,
        isPending: false,
        cache: { variant: "theme-pack:nord", css },
      }),
    ).toEqual({ css: null, cache: null });
  });

  it("drops the theme when the account has none", () => {
    expect(
      resolvePluginTheme({ variant: null, css, isPending: false, cache: null }),
    ).toEqual({ css: null, cache: null });
  });
});

describe("getAccountPluginTheme", () => {
  it("is unknown while the account loads", () => {
    expect(getAccountPluginTheme(false, false, "sepia:paper")).toBeUndefined();
  });

  it("is the account's plugin theme once it has loaded", () => {
    expect(getAccountPluginTheme(false, true, "sepia:paper")).toBe("sepia:paper");
    expect(getAccountPluginTheme(false, true, undefined)).toBeNull();
  });

  it("is none in an Embed SDK frame, whose host picks the theme", () => {
    expect(getAccountPluginTheme(true, true, "sepia:paper")).toBeNull();
    expect(getAccountPluginTheme(true, false, undefined)).toBeNull();
  });
});
