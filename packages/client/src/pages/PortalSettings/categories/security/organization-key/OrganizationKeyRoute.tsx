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

import { observer } from "mobx-react";
import { useEffect, useRef } from "react";
import { Navigate } from "react-router";

import { useStores } from "SRC_DIR/store/useStore";

import { ViewComponent } from "../../../View";
import { useOrganizationKeyTab } from "./useOrganizationKeyTab";

const View = ViewComponent as unknown as React.ComponentType;

export const OrganizationKeyRoute = observer(() => {
  const { isPending, isAvailable } = useOrganizationKeyTab();
  const { settingsStore, filesSettingsStore } = useStores();
  const isWaitingForSettings =
    settingsStore.standalone &&
    !filesSettingsStore.settingsIsLoaded &&
    !filesSettingsStore.isErrorSettings;

  useEffect(() => {
    if (isWaitingForSettings) filesSettingsStore.getFilesSettings();
  }, [isWaitingForSettings, filesSettingsStore]);

  // Spec: private-rooms/key-management, "The tab of the organization key stays open while the key changes elsewhere"
  const isShown = useRef(false);
  if (
    isPending ||
    isWaitingForSettings ||
    (filesSettingsStore.isRecoveryKeyPending && !isShown.current)
  )
    return null;
  isShown.current = isAvailable;
  if (isAvailable) return <View />;
  return <Navigate to="/portal-settings/security/access-portal" replace />;
});
