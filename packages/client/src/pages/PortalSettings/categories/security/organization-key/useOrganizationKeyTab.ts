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

import { isOAuthFrame } from "@docspace/shared/utils/oauthToken";

import { isOrganizationKeyTabAvailable } from "SRC_DIR/helpers/privateRoomsSection";
import { useStores } from "SRC_DIR/store/useStore";

// The mark sits in the key when there is one, at the top of the settings otherwise.
export const isRecoveryAdminOf = (filesSettingsStore: {
  isRecoveryAdmin?: boolean;
  recoveryKey?: { isRecoveryAdmin?: boolean } | null;
}) => !!filesSettingsStore.isRecoveryAdmin || !!filesSettingsStore.recoveryKey?.isRecoveryAdmin;

export const useOrganizationKeyTab = () => {
  const { settingsStore, appsStore, userStore, filesSettingsStore } =
    useStores();
  const { standalone } = settingsStore;
  const isOwner = !!userStore.user?.isOwner;
  const isAdmin = !!userStore.user?.isAdmin;
  const hasRecoveryKey =
    !!filesSettingsStore.activeRecoveryKey ||
    (filesSettingsStore.isRecoveryKeyPending &&
      filesSettingsStore.recoveryKey?.state === "active");
  const isRecoveryAdmin = isRecoveryAdminOf(filesSettingsStore);
  const inOAuthFrame = isOAuthFrame();

  // Spec: private-rooms/encryption-core, "Nothing changes on a portal without a recovery key"
  const isCandidate =
    !inOAuthFrame &&
    standalone &&
    (isOwner || isRecoveryAdmin || (isAdmin && hasRecoveryKey));

  useEffect(() => {
    if (isCandidate) appsStore.ensureLoaded();
  }, [isCandidate, appsStore]);

  const isPending =
    (isCandidate && !appsStore.isLoaded && !appsStore.isLoadFailed) ||
    (!inOAuthFrame &&
      standalone &&
      !isOwner &&
      isAdmin &&
      !filesSettingsStore.settingsIsLoaded &&
      !filesSettingsStore.isErrorSettings);

  const isAvailable =
    !isPending &&
    appsStore.isLoaded &&
    isOrganizationKeyTabAvailable({
      standalone,
      isSectionAvailable: appsStore.isPrivateRoomsSectionAvailable,
      isOwner,
      isAdmin,
      hasRecoveryKey,
      isRecoveryAdmin,
      isOAuthFrame: inOAuthFrame,
    });

  return { isPending, isAvailable };
};
