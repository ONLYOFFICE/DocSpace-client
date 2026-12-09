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

import { useEffect } from "react";
import { Navigate, useLocation } from "react-router";
import type { TTabItem } from "@onlyoffice/apps-ui-kit/components/tabs";

import PluginWrappedComponent from "SRC_DIR/components/plugins/PluginWrappedComponent";
import { SettingsSection } from "SRC_DIR/helpers/plugins/enums";
import {
  getPluginTabId,
  getPluginTabIdFromPath,
  usePluginTabWaitOver,
} from "SRC_DIR/helpers/plugins/tabs";
import { setDocumentTitle } from "SRC_DIR/helpers/utils";
import { useStores } from "SRC_DIR/store/useStore";

import LoaderTabs from "../categories/common/sub-components/loaderTabs";

import styles from "./pluginSettingsTabs.module.scss";

const SECTION_PATH: Record<SettingsSection, string> = {
  [SettingsSection.Customization]: "/portal-settings/customization",
  [SettingsSection.Security]: "/portal-settings/security",
  [SettingsSection.Backup]: "/portal-settings/backup",
  [SettingsSection.Integration]: "/portal-settings/integration",
  [SettingsSection.AI]: "/portal-settings/ai-settings",
};

export const usePluginSettingsTabs = (section: SettingsSection) => {
  const { pluginStore, settingsStore } = useStores();
  const { pathname } = useLocation();

  const arePluginsPending =
    settingsStore.enablePlugins && !pluginStore.isLoaded;
  const isWaitOver = usePluginTabWaitOver(arePluginsPending);

  const items = pluginStore.settingsTabItemsList.filter(
    ({ value }) => value.section === section,
  );

  const tabs: TTabItem[] = items.map(({ key, value }) => ({
    id: getPluginTabId(key),
    name: value.label,
    content: (
      <div className={styles.pluginTab}>
        <PluginWrappedComponent
          pluginName={value.pluginName}
          component={value.component}
        />
      </div>
    ),
    onClick: () => {},
  }));

  const tabId = getPluginTabIdFromPath(pathname);
  const currentItem = items.find(({ key }) => getPluginTabId(key) === tabId);
  const isMissing = !!tabId && !currentItem;
  const currentTabName = currentItem?.value.label;

  useEffect(() => {
    if (!currentTabName) return;
    const previousTitle = document.title;
    setDocumentTitle(currentTabName);
    return () => {
      document.title = previousTitle;
    };
  }, [currentTabName]);

  let fallback = null;

  if (isMissing) {
    fallback =
      arePluginsPending && !isWaitOver ? (
        <LoaderTabs />
      ) : (
        <Navigate to={SECTION_PATH[section]} replace />
      );
  }

  return { tabs, tabId, fallback };
};
