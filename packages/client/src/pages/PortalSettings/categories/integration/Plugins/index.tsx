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
import { observer } from "mobx-react";
import { Trans, useTranslation } from "react-i18next";
import { useNavigate } from "react-router";

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Link, LinkTarget, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { useTheme } from "@onlyoffice/apps-ui-kit/context/ThemeContext";
import { RectangleSkeleton } from "@docspace/shared/skeletons";
import { getBrandName } from "@docspace/shared/constants/brands";

import GithubLight from "PUBLIC_DIR/images/thirdparties/github.light.react.svg";
import GithubDark from "PUBLIC_DIR/images/thirdparties/github.dark.react.svg";

import {
  getPluginHash,
  getPluginUrl,
  PLUGIN_SDK_PATH,
} from "SRC_DIR/helpers/plugins/utils";
import { setDocumentTitle } from "SRC_DIR/helpers/utils";
import { getHomePageUrl } from "SRC_DIR/pages/PortalSettings/categories/developer-tools/PluginSDK/sub-components/PluginsList/utils";
import { useStore } from "SRC_DIR/store/useStore";

import styles from "./Plugins.module.scss";

const SKELETONS = ["plugin-1", "plugin-2", "plugin-3"];

const PluginSamples = () => {
  const { t, ready } = useTranslation(["WebPlugins", "Common"]);
  const navigate = useNavigate();
  const { isBase } = useTheme();

  const { apiPluginSDKLink } = useStore("settingsStore");
  const { systemPluginList, isLoaded } = useStore("pluginStore");

  useEffect(() => {
    if (ready) setDocumentTitle(t("Common:Plugins"));
  }, [ready, t]);

  const renderSamples = () => {
    if (!isLoaded)
      return SKELETONS.map((key) => (
        <RectangleSkeleton
          key={key}
          width="100%"
          height="164px"
          borderRadius="6px"
        />
      ));

    return systemPluginList.map((plugin) => {
      const homePage = getHomePageUrl(plugin.homePage);

      return (
        <div
          key={plugin.name}
          className={styles.pluginListItem}
          data-testid={`plugin_sample_${plugin.name}`}
        >
          <div className={styles.pluginListItemInfo}>
            <img
              className={styles.pluginLogo}
              src={getPluginUrl(
                plugin.url,
                `/assets/${plugin.image}?hash=${getPluginHash(plugin)}`,
              )}
              alt=""
            />
            <div className={styles.pluginInfoContainer}>
              <Text>{plugin.nameLocale}</Text>
              <Text className={styles.description}>
                {t("Common:VersionShort")} {plugin.version}
              </Text>
            </div>
          </div>
          <Text
            className={styles.descriptionText}
            title={plugin.descriptionLocale}
          >
            {plugin.descriptionLocale}
          </Text>
          {homePage ? (
            <Button
              icon={isBase ? <GithubLight /> : <GithubDark />}
              onClick={() => window.open(homePage, "_blank", "noopener")}
              scale
              label={t("GoToRepo")}
              size={ButtonSize.small}
              testId={`${plugin.name}_go_to_repo_button`}
            />
          ) : null}
        </div>
      );
    });
  };

  return (
    <div className={styles.container}>
      <Text fontSize="16px" fontWeight={700} lineHeight="22px">
        {t("ExpandFunctionality")}
      </Text>
      <Text
        className={styles.description}
        fontSize="13px"
        fontWeight={400}
        lineHeight="20px"
      >
        <Trans
          ns="WebPlugins"
          t={t}
          i18nKey="PluginSDKDescription"
          values={{ github: getBrandName("GitHub") }}
          components={{ 1: <span /> }}
        />
      </Text>
      <Text
        className={styles.description}
        fontSize="13px"
        fontWeight={400}
        lineHeight="20px"
      >
        <Trans
          ns="WebPlugins"
          t={t}
          i18nKey="PluginSDKInstruction"
          components={{
            1: (
              <Link
                type={LinkType.page}
                target={LinkTarget.blank}
                href={apiPluginSDKLink}
                tag="a"
                color="accent"
                isHovered
                dataTestId="read_instructions_link"
              />
            ),
          }}
        />
      </Text>
      <Button
        className={styles.pluginSdkButton}
        label={t("Common:GoToSection", { sectionName: t("PluginSDK") })}
        size={ButtonSize.small}
        primary
        onClick={() => navigate(PLUGIN_SDK_PATH)}
        testId="plugin_sdk_page_button"
      />
      {!isLoaded || systemPluginList.length ? (
        <>
          <Text fontSize="16px" fontWeight={700} lineHeight="22px">
            {t("PluginSamples")}
          </Text>
          <div className={styles.pluginList}>{renderSamples()}</div>
        </>
      ) : null}
    </div>
  );
};

export default observer(PluginSamples);
