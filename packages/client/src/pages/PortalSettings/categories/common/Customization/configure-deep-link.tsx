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

import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import styles from "./configure-deep-link.module.scss";
import { useNavigate, useLocation } from "react-router";
import { inject, observer } from "mobx-react";
import isEqual from "lodash/isEqual";

import withLoading from "SRC_DIR/HOCs/withLoading";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { RadioButtonGroup } from "@onlyoffice/apps-ui-kit/components/radio-button-group";
import { SaveCancelButtons } from "@docspace/shared/components/save-cancel-buttons";
import { Link, LinkTarget } from "@onlyoffice/apps-ui-kit/components/link";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { TColorScheme } from "@onlyoffice/apps-ui-kit/providers/theme/themes";
import { DeviceType, DeepLinkType } from "@docspace/shared/enums";
import { saveDeepLinkSettings } from "@docspace/shared/api/settings";
import { getBrandName } from "@docspace/shared/constants/brands";

import { saveToSessionStorage } from "@docspace/shared/utils/saveToSessionStorage";
import { getFromSessionStorage } from "@docspace/shared/utils/getFromSessionStorage";

import CommonStore from "SRC_DIR/store/CommonStore";
import { SettingsStore } from "@docspace/shared/store/SettingsStore";

import useCommon from "../useCommon";
import { createDefaultHookSettingsProps } from "../../../utils/createDefaultHookSettingsProps";
import LoaderCustomization from "../sub-components/loaderCustomization";

interface Props {
  isMobileView: boolean;
  deepLinkSettings: DeepLinkType;
  loadBaseInfo: (page: string) => Promise<void>;
  common: CommonStore;
  settingsStore: SettingsStore;
  isLoaded: boolean;
  isLoadedPage: boolean;
  setIsLoadedConfigureDeepLink: (value: boolean) => void;
  configureDeepLinkUrl: string;
  currentColorScheme: TColorScheme;
}

const ConfigureDeepLinkComponent = (props: Props) => {
  const {
    isMobileView,
    deepLinkSettings,
    loadBaseInfo,
    common,
    settingsStore,
    isLoaded,
    isLoadedPage,
    setIsLoadedConfigureDeepLink,
    configureDeepLinkUrl,
    currentColorScheme,
  } = props;

  const { t, ready } = useTranslation(["Settings", "Common"]);
  const navigate = useNavigate();
  const location = useLocation();

  const defaultProps = createDefaultHookSettingsProps({
    loadBaseInfo,
    isMobileView,
    settingsStore,
    common,
  });

  const { getCommonInitialValue } = useCommon(defaultProps.common);

  const [type, setType] = useState(0);
  const [showReminder, setShowReminder] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const isLoadedSetting = isLoaded && ready;

  const getSettings = () => {
    const currentSettings = getFromSessionStorage("currentConfigureDeepLink");
    saveToSessionStorage("defaultConfigureDeepLink", deepLinkSettings);

    if (currentSettings) {
      setType(currentSettings);
    } else {
      setType(deepLinkSettings);
    }
  };

  const checkWidth = () => {
    if (!isMobileView && location.pathname.includes("configure-deep-link")) {
      navigate("/portal-settings/customization/general");
    }
  };

  useEffect(() => {
    const defaultSettings = getFromSessionStorage("defaultConfigureDeepLink");

    if (isEqual(Number(defaultSettings), type)) {
      setShowReminder(false);
    } else {
      setShowReminder(true);
    }
  }, [type]);

  useEffect(() => {
    checkWidth();
    window.addEventListener("resize", checkWidth);
    return () => window.removeEventListener("resize", checkWidth);
  }, []);

  useEffect(() => {
    if (isLoadedSetting) setIsLoadedConfigureDeepLink(isLoadedSetting);
  }, [isLoadedSetting]);

  useEffect(() => {
    if (isMobileView) getCommonInitialValue();
  }, []);

  useEffect(() => {
    if (!deepLinkSettings) return;
    getSettings();
  }, [deepLinkSettings]);

  const onSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (type !== Number(e.target.value)) {
      saveToSessionStorage("currentConfigureDeepLink", Number(e.target.value));
      setType(Number(e.target.value));
    }
  };

  const onSave = async () => {
    try {
      setIsSaving(true);
      await saveDeepLinkSettings(type);
      setShowReminder(false);
      saveToSessionStorage("defaultConfigureDeepLink", type);
      saveToSessionStorage("currentConfigureDeepLink", type);
      toastr.success(t("Common:SuccessfullySaveSettingsMessage"));
    } catch (e) {
      toastr.error(e!);
    } finally {
      setIsSaving(false);
    }
  };

  const onCancel = () => {
    const defaultSettings = getFromSessionStorage("defaultConfigureDeepLink");
    const defaultType = defaultSettings || DeepLinkType.Choice;
    setType(Number(defaultType));
    saveToSessionStorage("currentConfigureDeepLink", defaultType);
    setShowReminder(false);
  };

  if (!isLoadedPage) return <LoaderCustomization deepLink />;

  return (
    <div className={styles.wrapper}>
      {!isMobileView ? (
        <Text fontSize="16px" fontWeight={700}>
          {t("Common:ConfigureFileOpening")}
        </Text>
      ) : null}
      <Text>{t("ConfigureFileOpeningPortalDescription")}</Text>
      {configureDeepLinkUrl ? (
        <Link
          className="link-learn-more"
          color={currentColorScheme?.main?.accent ?? undefined}
          target={LinkTarget.blank}
          isHovered
          href={configureDeepLinkUrl}
          fontWeight={600}
        >
          {t("Common:LearnMore")}
        </Link>
      ) : null}
      <RadioButtonGroup
        className="radio-button-group"
        fontSize="13px"
        fontWeight={400}
        dataTestId="configure_deep_link_radio-button"
        orientation="vertical"
        spacing="8px"
        options={[
          {
            id: "provide-a-choice",
            label: t("Common:DeepLinkAlwaysAsk"),
            value: DeepLinkType.Choice,
            dataTestId: "deep_link_provide-a-choice",
          },
          {
            id: "by-web",
            label: t("Common:DeepLinkStayInBrowser", {
              productName: getBrandName("ProductName"),
            }),
            value: DeepLinkType.Web,
            dataTestId: "deep_link_by-web",
          },
          {
            id: "by-app",
            label: t("Common:DeepLinkMobileApp"),
            value: DeepLinkType.App,
            dataTestId: "deep_link_by-app",
          },
        ]}
        selected={type}
        onClick={onSelect}
      />
      <SaveCancelButtons
        className="save-cancel-buttons"
        onSaveClick={onSave}
        onCancelClick={onCancel}
        showReminder={showReminder}
        reminderText={t("Common:YouHaveUnsavedChanges")}
        saveButtonLabel={t("Common:SaveButton")}
        cancelButtonLabel={t("Common:CancelButton")}
        displaySettings
        hasScroll={false}
        isSaving={isSaving}
        saveButtonDataTestId="configure_deep_link_save_button"
        cancelButtonDataTestId="configure_deep_link_cancel_button"
      />
    </div>
  );
};

export const ConfigureDeepLink = inject<TStore>(({ settingsStore, common }) => {
  const isMobileView = settingsStore.deviceType === DeviceType.mobile;
  const {
    deepLinkSettings,
    initSettings,
    isLoaded,
    setIsLoadedConfigureDeepLink,
  } = common;
  return {
    isMobileView,
    deepLinkSettings,
    common,
    settingsStore,
    configureDeepLinkUrl: settingsStore.configureDeepLinkUrl,
    currentColorScheme: settingsStore.currentColorScheme,
    loadBaseInfo: async (page: string) => {
      await initSettings(page);
    },
    isLoaded,
    setIsLoadedConfigureDeepLink,
  };
})(withLoading(observer(ConfigureDeepLinkComponent)));
