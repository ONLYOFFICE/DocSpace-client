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


import { ThemeKeys } from "@docspace/shared/enums";
import { globalColors } from "@onlyoffice/apps-ui-kit/providers/theme/themes";
import type { IThemePalette } from "@onlyoffice/docspace-plugin-sdk";

import { PluginThemeBase } from "./enums";
import type { IThemeItemClient } from "./types";

type TThemeItem = Omit<IThemeItemClient, "pluginName" | "variant">;

type TPaletteRole = keyof IThemePalette;

export type TPluginThemeCache = { variant: string; css: string };

export type TThemeRule = {
  selector: string;
  conditions: string[];
  declarations: [string, string][];
};

const BASE_COLORS: Record<PluginThemeBase, Record<TPaletteRole, string[]>> = {
  [PluginThemeBase.light]: {
    background: [globalColors.white],
    sidebar: [globalColors.grayLight],
    hover: [globalColors.lightGrayHover],
    control: [globalColors.lightGraySelected],
    divider: [globalColors.grayLightMid],
    border: [globalColors.grayStrong],
    text: [globalColors.black],
    textSecondary: [globalColors.grayText],
    icon: [globalColors.lightGrayDark],
    muted: [globalColors.gray],
  },
  [PluginThemeBase.dark]: {
    background: [globalColors.black],
    sidebar: [globalColors.darkGrayLight],
    hover: [globalColors.lightDarkGrayHover],
    control: [globalColors.grayDarkMid],
    divider: [globalColors.grayDarkStrong],
    border: [globalColors.grayDarkText],
    text: [globalColors.white],
    textSecondary: [globalColors.darkGrayDark],
    icon: [globalColors.darkIcon],
    muted: [globalColors.grayDark, globalColors.gray],
  },
};

const PALETTE_ROLES = Object.keys(
  BASE_COLORS[PluginThemeBase.light],
) as TPaletteRole[];

const SCHEME_PROPERTY = /^--(accent|color-scheme)-/;

const DARK_SCOPE = /^\.dark(?![\w-])/;

const IN_DARK_SCOPE = /\.dark(?![\w-])/;

const COLOR =
  /#(?:[0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-f])|rgb\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*\)/gi;

const toHex = (color: string, ...rgb: (string | undefined)[]) => {
  if (rgb[0] !== undefined)
    return `#${rgb.map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;

  const hex = color.slice(1).toLowerCase();

  return `#${hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex}`;
};

const ROLE_BY_COLOR = Object.fromEntries(
  Object.values(PluginThemeBase).map((base) => [
    base,
    new Map(
      PALETTE_ROLES.flatMap((role) =>
        BASE_COLORS[base][role].map((color) => [toHex(color), role] as const),
      ),
    ),
  ]),
) as Record<PluginThemeBase, Map<string, TPaletteRole>>;

export const isCssColor = (value: string) =>
  typeof CSS !== "undefined" && CSS.supports("color", value);

export const getThemeVariant = (pluginName: string, key: string) =>
  `${pluginName}:${key}`;

export const getAccountPluginTheme = (
  isFrame: boolean,
  isUserLoaded: boolean,
  pluginTheme?: string | null,
) => {
  if (isFrame) return null;

  return isUserLoaded ? (pluginTheme ?? null) : undefined;
};

export const isDarkThemeBase = (base: PluginThemeBase) =>
  base === PluginThemeBase.dark;

export const getThemeBaseKey = (base: PluginThemeBase) =>
  isDarkThemeBase(base) ? ThemeKeys.DarkStr : ThemeKeys.BaseStr;

export const getThemePreview = (base: PluginThemeBase) =>
  isDarkThemeBase(base) ? "Dark" : "Light";

export const pickPalette = (
  palette: unknown,
  isColor: (value: string) => boolean = isCssColor,
): IThemePalette => {
  if (!palette || typeof palette !== "object") return {};

  const source = palette as Record<string, unknown>;

  return Object.fromEntries(
    PALETTE_ROLES.flatMap((role) => {
      const value = source[role];

      return typeof value === "string" && isColor(value) ? [[role, value]] : [];
    }),
  );
};

const MAX_PLUGIN_THEME_LENGTH = 255;

export const toThemeItems = (
  pluginName: string,
  items: Map<string, TThemeItem>,
  isColor: (value: string) => boolean = isCssColor,
) => {
  const result = new Map<string, IThemeItemClient>();

  items.forEach((item) => {
    if (
      typeof item?.key !== "string" ||
      !item.key.trim() ||
      typeof item.label !== "string" ||
      !item.label.trim() ||
      !Object.values(PluginThemeBase).includes(item.base)
    )
      return;

    const variant = getThemeVariant(pluginName, item.key);

    if (variant.length > MAX_PLUGIN_THEME_LENGTH) return;

    result.set(variant, {
      key: item.key,
      label: item.label,
      base: item.base,
      palette: pickPalette(item.palette, isColor),
      pluginName,
      variant,
    });
  });

  return result;
};

export const repaintColors = (
  value: string,
  base: PluginThemeBase,
  palette: IThemePalette,
) => {
  let changed = false;

  const result = value.replace(COLOR, (color, r, g, b) => {
    const role = ROLE_BY_COLOR[base].get(toHex(color, r, g, b));
    const replacement = role && palette[role];

    if (!replacement) return color;

    changed = true;

    return replacement;
  });

  return changed ? result : null;
};

export const repaintTheme = <T>(
  value: T,
  base: PluginThemeBase,
  palette: IThemePalette,
): T => {
  if (typeof value === "string")
    return (repaintColors(value, base, palette) ?? value) as T;

  if (Array.isArray(value))
    return value.map((item) => repaintTheme(item, base, palette)) as T;

  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        repaintTheme(item, base, palette),
      ]),
    ) as T;

  return value;
};

export const paintStockTheme = <T extends { isBase: boolean }>(
  stock: T,
  base: PluginThemeBase,
  palette: IThemePalette,
) =>
  stock.isBase === !isDarkThemeBase(base)
    ? repaintTheme(stock, base, palette)
    : stock;

const splitSelector = (selector: string) => {
  const parts: string[] = [];
  let depth = 0;
  let current = "";

  [...selector].forEach((char) => {
    if (char === "(" || char === "[") depth += 1;
    if (char === ")" || char === "]") depth -= 1;

    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else current += char;
  });

  parts.push(current.trim());

  return parts;
};

const collectRules = (
  rules: CSSRuleList,
  conditions: string[],
  base: PluginThemeBase,
  result: TThemeRule[],
) => {
  Array.from(rules).forEach((rule) => {
    if (rule instanceof CSSMediaRule) {
      collectRules(
        rule.cssRules,
        [...conditions, `@media ${rule.media.mediaText}`],
        base,
        result,
      );
      return;
    }

    if (typeof CSSSupportsRule !== "undefined" && rule instanceof CSSSupportsRule) {
      collectRules(
        rule.cssRules,
        [...conditions, `@supports ${rule.conditionText}`],
        base,
        result,
      );
      return;
    }

    if (
      typeof CSSLayerBlockRule !== "undefined" &&
      rule instanceof CSSLayerBlockRule
    ) {
      collectRules(rule.cssRules, conditions, base, result);
      return;
    }

    if (!(rule instanceof CSSStyleRule)) return;

    const parts = splitSelector(rule.selectorText).filter((part) =>
      isDarkThemeBase(base) ? DARK_SCOPE.test(part) : !IN_DARK_SCOPE.test(part),
    );

    if (!parts.length) return;

    const declarations: [string, string][] = [];

    for (let i = 0; i < rule.style.length; i += 1) {
      const name = rule.style.item(i);
      const value = rule.style.getPropertyValue(name);

      if (
        !SCHEME_PROPERTY.test(name) &&
        [...value.matchAll(COLOR)].some(([color, r, g, b]) =>
          ROLE_BY_COLOR[base].has(toHex(color, r, g, b)),
        )
      )
        declarations.push([
          name,
          rule.style.getPropertyPriority(name) ? `${value} !important` : value,
        ]);
    }

    if (declarations.length)
      result.push({ selector: parts.join(", "), conditions, declarations });
  });
};

export const collectThemeRules = (
  sheets: Iterable<CSSStyleSheet>,
  base: PluginThemeBase,
) => {
  const result: TThemeRule[] = [];

  Array.from(sheets).forEach((sheet) => {
    let rules: CSSRuleList;

    try {
      rules = sheet.cssRules;
    } catch {
      return;
    }

    collectRules(rules, [], base, result);
  });

  return result;
};

export const buildPaletteCss = (
  rules: TThemeRule[],
  base: PluginThemeBase,
  palette: IThemePalette,
) =>
  rules
    .flatMap(({ selector, conditions, declarations }) => {
      const painted = declarations.flatMap(([name, value]) => {
        const repainted = repaintColors(value, base, palette);

        return repainted === null ? [] : [`${name}: ${repainted};`];
      });

      if (!painted.length) return [];

      return [
        conditions.reduceRight(
          (body, condition) => `${condition} { ${body} }`,
          `${selector} { ${painted.join(" ")} }`,
        ),
      ];
    })
    .join("\n");

const PREVIEW_ACCENT = "preview-accent";

export const paintPreviewVars = (
  buildVars: (accent: string) => Record<string, string>,
  themePreview: string,
  accent: string,
  palette?: IThemePalette,
) => {
  if (!palette) return buildVars(accent);

  const base =
    themePreview === getThemePreview(PluginThemeBase.dark)
      ? PluginThemeBase.dark
      : PluginThemeBase.light;

  return Object.fromEntries(
    Object.entries(buildVars(PREVIEW_ACCENT)).map(([name, value]) => [
      name,
      value === PREVIEW_ACCENT ? accent : repaintTheme(value, base, palette),
    ]),
  );
};

export const resolvePluginTheme = ({
  variant,
  css,
  isPending,
  cache,
}: {
  variant?: string | null;
  css: string | null;
  isPending: boolean;
  cache: TPluginThemeCache | null;
}): { css: string | null; cache: TPluginThemeCache | null } => {
  if (variant && css !== null) return { css, cache: { variant, css } };

  if (isPending) {
    return {
      css:
        cache && (variant === undefined || cache.variant === variant)
          ? cache.css
          : null,
      cache,
    };
  }

  return { css: null, cache: null };
};
