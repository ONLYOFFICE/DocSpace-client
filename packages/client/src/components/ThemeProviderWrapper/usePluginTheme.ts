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


import { useEffect, useLayoutEffect, useState } from "react";

import type { TTheme } from "@onlyoffice/apps-ui-kit/providers/theme/themes";
import type { IThemePalette } from "@onlyoffice/docspace-plugin-sdk";

import { PLUGIN_THEME_STORAGE_KEY as CACHE_KEY } from "@docspace/shared/constants";

import type { PluginThemeBase } from "SRC_DIR/helpers/plugins/enums";
import {
  buildPaletteCss,
  collectThemeRules,
  paintStockTheme,
  resolvePluginTheme,
  type TPluginThemeCache,
} from "SRC_DIR/helpers/plugins/theme";

export type TPluginTheme = { base: PluginThemeBase; palette: IThemePalette };

export type TSetThemePaint = (paint: ((theme: TTheme) => TTheme) | null) => void;

const STYLE_ID = "plugin-theme-palette";

const readCache = (): TPluginThemeCache | null => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
  } catch {
    return null;
  }
};

const writeCache = (cache: TPluginThemeCache | null) => {
  const value = cache && JSON.stringify(cache);

  try {
    if (localStorage.getItem(CACHE_KEY) === value) return;

    if (value) localStorage.setItem(CACHE_KEY, value);
    else localStorage.removeItem(CACHE_KEY);
  } catch {}
};

const isOwn = (node: Node | null): boolean =>
  !!node && (node instanceof Element ? node.id === STYLE_ID : isOwn(node.parentNode));

const isStylesheetLink = (node: EventTarget | Node | null) =>
  node instanceof HTMLLinkElement && node.relList.contains("stylesheet");

const isSheet = (node: Node | null) =>
  (node instanceof HTMLStyleElement || isStylesheetLink(node)) && !isOwn(node);

export const changesStylesheets = (record: MutationRecord) =>
  isSheet(record.target) ||
  isSheet(record.target.parentNode) ||
  [...record.addedNodes, ...record.removedNodes].some(isSheet);

const readThemeRules = (base: PluginThemeBase) =>
  collectThemeRules(
    Array.from(document.styleSheets).filter(
      (sheet) => !isOwn(sheet.ownerNode),
    ),
    base,
  );

const applyCss = (css: string | null) => {
  const current = document.getElementById(STYLE_ID);

  if (!css) {
    current?.remove();
    return;
  }

  const style = current ?? document.createElement("style");

  style.id = STYLE_ID;

  if (style.textContent !== css) style.textContent = css;

  if (document.head.lastElementChild !== style) document.head.appendChild(style);
};

const useStylesheetChanges = (isWatching: boolean) => {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!isWatching) return;

    let frame = 0;

    const bump = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setVersion((value) => value + 1));
    };

    const observer = new MutationObserver((records) => {
      if (records.some(changesStylesheets)) bump();
    });

    const onLoad = (event: Event) => {
      if (isStylesheetLink(event.target)) bump();
    };

    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    document.head.addEventListener("load", onLoad, true);

    return () => {
      observer.disconnect();
      document.head.removeEventListener("load", onLoad, true);
      cancelAnimationFrame(frame);
    };
  }, [isWatching]);

  return version;
};

const usePluginTheme = (
  variant: string | null | undefined,
  theme: TPluginTheme | undefined,
  isPending: boolean,
  setThemePaint?: TSetThemePaint,
) => {
  const stylesheets = useStylesheetChanges(!!variant);

  useLayoutEffect(() => {
    if (!theme || !setThemePaint) return;

    const { base, palette } = theme;

    setThemePaint((stock) => paintStockTheme(stock, base, palette));

    return () => setThemePaint(null);
  }, [theme, setThemePaint]);

  useLayoutEffect(() => {
    const css =
      variant && theme
        ? buildPaletteCss(readThemeRules(theme.base), theme.base, theme.palette)
        : null;

    const result = resolvePluginTheme({
      variant,
      css,
      isPending,
      cache: readCache(),
    });

    applyCss(result.css);
    writeCache(result.cache);
  }, [variant, theme, isPending, stylesheets]);
};

export default usePluginTheme;
