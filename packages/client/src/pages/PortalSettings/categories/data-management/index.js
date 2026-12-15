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

import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router";
import { withTranslation, Trans } from "react-i18next";
import { inject, observer } from "mobx-react";
import { useInterfaceDirection } from "@onlyoffice/apps-ui-kit/context/InterfaceDirectionContext";

import HelpReactSvgUrl from "PUBLIC_DIR/images/help.react.svg?url";

import { Tabs } from "@onlyoffice/apps-ui-kit/components/tabs";
import { Link } from "@onlyoffice/apps-ui-kit/components/link";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { HelpButton } from "@onlyoffice/apps-ui-kit/components/help-button";

import { DeviceType } from "@docspace/shared/enums";
import { combineUrl } from "@docspace/shared/utils/combineUrl";
import { isManagement } from "@docspace/shared/utils/common";
import { SECTION_HEADER_HEIGHT } from "@onlyoffice/apps-ui-kit/components/section/Section.constants";
import SocketHelper, {
  SocketCommands,
  SocketEvents,
} from "@onlyoffice/apps-ui-kit/utils/socket";

import config from "../../../../../package.json";

import ManualBackup from "./backup/manual-backup";
import AutoBackup from "./backup/auto-backup";
import useBackup from "./backup/useBackup";
import { SettingsSection } from "SRC_DIR/helpers/plugins/enums";
import { getPluginTabPath } from "SRC_DIR/helpers/plugins/tabs";
import { createDefaultHookSettingsProps } from "../../utils/createDefaultHookSettingsProps";
import { usePluginSettingsTabs } from "../../utils/usePluginSettingsTabs";

const DataManagementWrapper = (props) => {
  const {
    dataBackupUrl,
    automaticBackupUrl,
    buttonSize,
    t,

    currentDeviceType,
    standalone,

    backup,
    authStore,
    currentQuotaStore,
    paymentStore,
    currentTariffStatusStore,
    settingsStore,
    clearAbortControllerArr,
    isNotPaidPeriod,
  } = props;

  const navigate = useNavigate();
  const location = useLocation();

  const [currentTabId, setCurrentTabId] = useState();

  const { interfaceDirection } = useInterfaceDirection();
  const directionTooltip = interfaceDirection === "rtl" ? "left" : "right";

  const defaultProps = createDefaultHookSettingsProps({
    backupStore: backup,
    authStore,
    currentQuotaStore,
    paymentStore,
    currentTariffStatusStore,
    settingsStore,
  });

  const { getManualBackupData, getAutoBackupData } = useBackup(
    defaultProps.backup,
  );

  const backupPluginTabs = usePluginSettingsTabs(SettingsSection.Backup);
  const pluginTabs = isManagement()
    ? { tabs: [], tabId: null, fallback: null }
    : backupPluginTabs;

  const renderTooltip = (helpInfo, className) => {
    const isAutoBackupPage = window.location.pathname.includes(
      "portal-settings/backup/auto-backup",
    );

    return (
      <HelpButton
        size={12}
        place={directionTooltip}
        className={className}
        tooltipContent={
          <Text fontSize="12px">
            <Trans t={t} i18nKey={`${helpInfo}`} ns="Settings">
              {helpInfo}
            </Trans>
            <span style={{ margin: "10px 0 0" }}>
              {(isAutoBackupPage ? automaticBackupUrl : dataBackupUrl) ? (
                <Link
                  id="link-tooltip"
                  fontSize="13px"
                  href={isAutoBackupPage ? automaticBackupUrl : dataBackupUrl}
                  target="_blank"
                  isBold
                  isHovered
                >
                  {t("Common:LearnMore")}
                </Link>
              ) : null}
            </span>
          </Text>
        }
      />
    );
  };

  const data = [
    {
      id: "data-backup",
      name: t("Common:DataBackup"),
      content: (
        <ManualBackup buttonSize={buttonSize} renderTooltip={renderTooltip} />
      ),
      onClick: async () => {
        clearAbortControllerArr();
        await getManualBackupData();
      },
    },
    {
      id: "auto-backup",
      name: t("Common:AutoBackup"),
      content: (
        <AutoBackup buttonSize={buttonSize} renderTooltip={renderTooltip} />
      ),
      onClick: async () => {
        clearAbortControllerArr();
        await getAutoBackupData();
      },
    },
    ...pluginTabs.tabs,
  ];

  useEffect(() => {
    const path = location.pathname;
    const currentTab =
      pluginTabs.tabId ?? data.find((item) => path.includes(item.id))?.id;
    if (currentTab) setCurrentTabId(currentTab);
  }, [location.pathname]);

  useEffect(() => {
    const { socketSubscribers } = SocketHelper;

    if (!socketSubscribers.has("backup")) {
      if (!isManagement()) {
        SocketHelper?.emit(SocketCommands.Subscribe, {
          roomParts: "backup",
        });
      }

      if (standalone && isManagement()) {
        SocketHelper?.emit(SocketCommands.SubscribeInSpaces, {
          roomParts: "backup",
        });
      }
    }

    return () => {
      SocketHelper?.off(SocketEvents.BackupProgress);

      if (!isManagement()) {
        SocketHelper?.emit(SocketCommands.Unsubscribe, {
          roomParts: "backup",
        });
      }

      if (standalone && isManagement()) {
        SocketHelper?.emit(SocketCommands.UnsubscribeInSpaces, {
          roomParts: "backup",
        });
      }
    };
  }, []);

  const onSelect = (e) => {
    const url = isManagement()
      ? `/management/settings/backup/${e.id}`
      : `/portal-settings/backup/${getPluginTabPath(e.id)}`;

    navigate(
      combineUrl(window.DocSpaceConfig?.proxy?.url, config.homepage, url),
    );
    setCurrentTabId(e.id);
  };

  if (isNotPaidPeriod)
    return (
      <ManualBackup buttonSize={buttonSize} renderTooltip={renderTooltip} />
    );

  if (pluginTabs.fallback) return pluginTabs.fallback;

  return (
    <Tabs
      items={data}
      selectedItemId={currentTabId}
      onSelect={(e) => onSelect(e)}
      stickyTop={SECTION_HEADER_HEIGHT[currentDeviceType]}
      withAnimation
    />
  );
};

export const Component = inject(
  ({
    settingsStore,
    paymentStore,
    currentTariffStatusStore,
    currentQuotaStore,
    backup,
    authStore,
  }) => {
    const {
      dataBackupUrl,
      automaticBackupUrl,

      currentDeviceType,
      standalone,
      clearAbortControllerArr,
    } = settingsStore;

    const buttonSize =
      currentDeviceType !== DeviceType.desktop ? "normal" : "small";
    const { isNotPaidPeriod } = currentTariffStatusStore;
    return {
      dataBackupUrl,
      automaticBackupUrl,
      buttonSize,

      currentDeviceType,
      standalone,

      backup,
      authStore,
      currentQuotaStore,
      paymentStore,
      currentTariffStatusStore,
      settingsStore,
      clearAbortControllerArr,
      isNotPaidPeriod,
    };
  },
)(withTranslation(["Settings", "Common"])(observer(DataManagementWrapper)));
