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

import React, { startTransition, useOptimistic } from "react";
import { useTranslation } from "react-i18next";
import { inject, observer } from "mobx-react";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { RadioButtonGroup } from "@onlyoffice/apps-ui-kit/components/radio-button-group";
import { getBrandName } from "@docspace/shared/constants/brands";
import { DeepLinkType } from "@docspace/shared/enums";

import type { SettingsStore } from "@docspace/shared/store/SettingsStore";

import type CommonStore from "SRC_DIR/store/CommonStore";
import type FilesSettingsStore from "SRC_DIR/store/FilesSettingsStore";

import styles from "../FileManagement.module.scss";

type Props = {
  deepLinkHandlingMode?: FilesSettingsStore["deepLinkHandlingMode"];
  setDeepLinkHandlingMode?: FilesSettingsStore["setDeepLinkHandlingMode"];
  deepLink?: SettingsStore["deepLink"];
  deepLinkSettings?: CommonStore["deepLinkSettings"];
  getDeepLinkSettings?: CommonStore["getDeepLinkSettings"];
};

// The personal choice only matters while the portal leaves it to the user:
// once an admin forces web or app (Settings -> Customization), the block is
// hidden. Until the portal mode is known it stays hidden too, so a forced
// portal never flashes the setting.
const usePortalLeavesChoice = (
  deepLinkSettings: Props["deepLinkSettings"],
  getDeepLinkSettings: Props["getDeepLinkSettings"],
) => {
  const [isLoaded, setIsLoaded] = React.useState(false);

  React.useEffect(() => {
    if (!getDeepLinkSettings) return;

    let isActive = true;
    getDeepLinkSettings()
      .then(() => {
        if (isActive) setIsLoaded(true);
      })
      .catch(() => {});

    return () => {
      isActive = false;
    };
  }, [getDeepLinkSettings]);

  return (
    isLoaded && (deepLinkSettings ?? DeepLinkType.Choice) === DeepLinkType.Choice
  );
};

const DeepLinkSettingComponent = ({
  deepLinkHandlingMode,
  setDeepLinkHandlingMode,
  deepLink,
  deepLinkSettings,
  getDeepLinkSettings,
}: Props) => {
  const { t } = useTranslation(["FilesSettings", "Common"]);
  const isAvailable = usePortalLeavesChoice(
    deepLinkSettings,
    getDeepLinkSettings,
  );

  const [optimisticMode, setOptimisticMode] = useOptimistic<DeepLinkType>(
    deepLinkHandlingMode ?? DeepLinkType.Choice,
  );

  // The editor hands a document to the app only when the portal names the app
  // in full (see useDeepLink in doceditor); without that it never asks, so the
  // choice would change nothing.
  const isAppConfigured =
    !!deepLink?.androidPackageName && !!deepLink.iosPackageId && !!deepLink.url;

  if (!isAvailable || !isAppConfigured) return null;

  const onSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const mode = Number(e.target.value) as DeepLinkType;
    if (mode === optimisticMode) return;

    startTransition(async () => {
      setOptimisticMode(mode);
      await setDeepLinkHandlingMode?.(mode);
    });
  };

  return (
    <div
      className={styles.deepLinkSetting}
      data-testid="profile-deep-link-setting"
    >
      <Text lineHeight="20px" fontWeight={600}>
        {t("Common:ConfigureFileOpening")}
      </Text>
      <Text className={styles.description}>
        {t("FilesSettings:ConfigureFileOpeningDescription")}
      </Text>
      <RadioButtonGroup
        className={styles.radioGroup}
        orientation="vertical"
        spacing="8px"
        fontWeight={400}
        dataTestId="profile_deep_link_radio-button"
        options={[
          {
            id: "profile-deep-link-choice",
            label: t("Common:DeepLinkAlwaysAsk"),
            value: DeepLinkType.Choice,
            dataTestId: "profile_deep_link_choice",
          },
          {
            id: "profile-deep-link-web",
            label: t("Common:DeepLinkStayInBrowser", {
              productName: getBrandName("ProductName"),
            }),
            value: DeepLinkType.Web,
            dataTestId: "profile_deep_link_web",
          },
          {
            id: "profile-deep-link-app",
            label: t("Common:DeepLinkMobileApp"),
            value: DeepLinkType.App,
            dataTestId: "profile_deep_link_app",
          },
        ]}
        selected={optimisticMode}
        onClick={onSelect}
      />
    </div>
  );
};

export const DeepLinkSetting = inject(
  ({ filesSettingsStore, settingsStore, common }: TStore) => {
    const { deepLinkHandlingMode, setDeepLinkHandlingMode } =
      filesSettingsStore;

    return {
      deepLinkHandlingMode,
      setDeepLinkHandlingMode,
      deepLink: settingsStore.deepLink,
      deepLinkSettings: common.deepLinkSettings,
      getDeepLinkSettings: common.getDeepLinkSettings,
    };
  },
)(observer(DeepLinkSettingComponent));
