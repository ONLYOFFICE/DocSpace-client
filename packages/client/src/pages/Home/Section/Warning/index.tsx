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

import React from "react";
import { useTranslation } from "react-i18next";
import { inject, observer } from "mobx-react";

import WarningComponent from "@onlyoffice/apps-ui-kit/components/navigation/sub-components/WarningComponent";
import { DeviceType } from "@docspace/shared/enums";
import WarningQuotaExceededUrl from "PUBLIC_DIR/images/warning.quota-exceeded.react.svg?url";
import { getWarningText } from "../getWarningText";

type InjectedProps = {
  isPersonalReadOnly: boolean;
  isRecycleBinFolder: boolean;
  currentDeviceType: DeviceType;
  isRoomStorageQuotaExceeded: boolean;
  selectedFolderUsedSpace?: number;
  selectedFolderQuotaLimit?: number;
  aiHubRoomKind?: "skillSet" | "knowledgeBase" | "agent" | null;
  showHeaderLoader?: boolean;
};

const Warning = ({
  isPersonalReadOnly = false,
  isRecycleBinFolder = false,
  currentDeviceType = DeviceType.desktop,
  isRoomStorageQuotaExceeded,
  selectedFolderUsedSpace,
  selectedFolderQuotaLimit,
  aiHubRoomKind,
  showHeaderLoader,
}: InjectedProps) => {
  const { t } = useTranslation(["Files", "Common"]);

  if (currentDeviceType === DeviceType.desktop) return null;

  const warningText = getWarningText({
    t,
    isRecycleBinFolder,
    isPersonalReadOnly,
    isRoomStorageQuotaExceeded,
    roomUsedSpace: selectedFolderUsedSpace,
    roomQuotaLimit: selectedFolderQuotaLimit,
    aiHubRoomKind,
  });

  if (showHeaderLoader || !warningText) return null;

  return (
    <WarningComponent
      title={warningText}
      icon={isRoomStorageQuotaExceeded ? WarningQuotaExceededUrl : undefined}
    />
  );
};

export default inject(
  ({
    treeFoldersStore,
    settingsStore,
    selectedFolderStore,
    clientLoadingStore,
  }: TStore) => {
    const { isRecycleBinFolder, isPersonalReadOnly } = treeFoldersStore;
    const { currentDeviceType } = settingsStore;
    const {
      isRoomStorageQuotaExceeded,
      roomUsedSpace,
      roomQuotaLimit,
      aiHubRoomKind,
    } = selectedFolderStore;

    const { showHeaderLoader } = clientLoadingStore;

    return {
      isPersonalReadOnly,
      isRecycleBinFolder,
      currentDeviceType,
      isRoomStorageQuotaExceeded,
      selectedFolderUsedSpace: roomUsedSpace,
      selectedFolderQuotaLimit: roomQuotaLimit,
      aiHubRoomKind,
      showHeaderLoader,
    };
  },
)(observer(Warning));
