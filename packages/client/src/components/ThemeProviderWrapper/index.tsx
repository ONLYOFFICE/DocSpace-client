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

import React, { PropsWithChildren, useMemo } from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import { ThemeProviderComponent } from "@onlyoffice/apps-ui-kit/components/theme-provider";
import type { ThemeProviderProps } from "@onlyoffice/apps-ui-kit/components/theme-provider";
import { getFontFamilyDependingOnLanguage } from "@onlyoffice/apps-ui-kit/providers/theme/rtl-utils";
import { getFrameInitialTheme } from "@docspace/shared/utils/common";

import { getAccountPluginTheme } from "SRC_DIR/helpers/plugins/theme";

import usePluginTheme, {
  type TPluginTheme,
  type TSetThemePaint,
} from "./usePluginTheme";

type ThemeProviderWrapperProps = PropsWithChildren<
  Partial<Omit<ThemeProviderProps, "children">>
> & {
  pluginTheme?: string | null;
  pluginThemeItem?: TPluginTheme;
  isPluginThemePending?: boolean;
  setThemePaint?: TSetThemePaint;
};

const ThemeProviderWrapper = ({
  children,
  theme,
  currentColorScheme,
  pluginTheme,
  pluginThemeItem,
  isPluginThemePending = false,
  setThemePaint,
}: ThemeProviderWrapperProps) => {
  const { i18n } = useTranslation();

  usePluginTheme(
    pluginTheme,
    pluginThemeItem,
    isPluginThemePending,
    setThemePaint,
  );

  const currentLang = i18n.language;
  const interfaceDirection = i18n.dir(currentLang);
  const fontFamily = getFontFamilyDependingOnLanguage(currentLang);

  const themeWrapper = useMemo(() => {
    return {
      ...(theme! ?? {}),
      interfaceDirection,
      fontFamily,
    };
  }, [theme, interfaceDirection, fontFamily]);

  return (
    <ThemeProviderComponent
      theme={themeWrapper}
      currentColorScheme={currentColorScheme}
    >
      {children}
    </ThemeProviderComponent>
  );
};

const ThemeProviderInjectWrapper = inject<TStore>(
  ({ settingsStore, userStore, pluginStore }) => {
    const {
      theme,
      timezone,
      currentColorScheme,
      enablePlugins,
      isLoaded,
      isFrame,
      setThemePaint,
    } = settingsStore;

    const pluginTheme = getAccountPluginTheme(
      isFrame || !!getFrameInitialTheme(),
      userStore.isLoaded,
      userStore.user?.pluginTheme,
    );

    window.theme = theme;
    window.timezone = timezone;

    return {
      theme,
      currentColorScheme,
      timezone,
      pluginTheme,
      pluginThemeItem: pluginTheme
        ? pluginStore.themeItems.get(pluginTheme)
        : undefined,
      isPluginThemePending:
        !isLoaded ||
        !userStore.isLoaded ||
        (enablePlugins && !pluginStore.isLoaded),
      setThemePaint,
    };
  },
)(observer(ThemeProviderWrapper));

export default ThemeProviderInjectWrapper;
