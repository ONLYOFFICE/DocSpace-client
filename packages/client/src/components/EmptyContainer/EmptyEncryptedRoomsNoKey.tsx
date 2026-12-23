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

import { useCallback } from "react";
import { useTranslation } from "react-i18next";

import { useTheme } from "@onlyoffice/apps-ui-kit/context/ThemeContext";
import { EmptyView } from "@docspace/shared/components/empty-view";
import { useGenerateKeyFlow } from "@docspace/shared/dialogs/key-generation";
import { getEncryptionKeys } from "@docspace/shared/api/privacy";
import { useRecoveryKeyOpensFiles } from "@docspace/shared/context/recovery-key";
import type { TEncryptionKeyPair } from "@docspace/shared/api/privacy/types";

import styles from "./EmptyPrivateRoomView.module.scss";

import EmptyPrivateRoomLightIcon from "PUBLIC_DIR/images/emptyview/empty.private.room.light.svg";
import EmptyPrivateRoomDarkIcon from "PUBLIC_DIR/images/emptyview/empty.private.room.dark.svg";

// Spec: private-rooms/sidebar-section, "An empty section invites a user without a key to create one"
export const showsNoKeyEmptyState = ({
  isPrivateRoomsRoot,
  isRootEmptyPage,
  encryptionKeys,
  isGuest,
}: {
  isPrivateRoomsRoot: boolean;
  isRootEmptyPage: boolean;
  /** The user's keys; not an array while the list is not known. */
  encryptionKeys?: TEncryptionKeyPair[] | null;
  isGuest?: boolean;
}) =>
  isPrivateRoomsRoot &&
  isRootEmptyPage &&
  !isGuest &&
  Array.isArray(encryptionKeys) &&
  encryptionKeys.length === 0;

type EmptyEncryptedRoomsNoKeyProps = {
  userId?: string;
  userEmail?: string;
  setUserEncryptionKeys?: (keys: TEncryptionKeyPair[]) => void;
};

const EmptyEncryptedRoomsNoKey = ({
  userId,
  userEmail,
  setUserEncryptionKeys,
}: EmptyEncryptedRoomsNoKeyProps) => {
  const { t } = useTranslation(["Common"]);
  const { isBase } = useTheme();
  const hasRecoveryKey = useRecoveryKeyOpensFiles();

  const refreshKeysFromServer = useCallback(async () => {
    try {
      const fresh = await getEncryptionKeys();
      setUserEncryptionKeys?.(fresh ?? []);
    } catch (error) {
      console.error("Failed to refresh keys:", error);
    }
  }, [setUserEncryptionKeys]);

  const generate = useGenerateKeyFlow({
    userId,
    accountLabel: userEmail,
    hasExistingKeys: false,
    refreshKeysFromServer,
  });

  return (
    <>
      <div className={styles.noKeyView}>
        <EmptyView
          icon={
            isBase ? (
              <EmptyPrivateRoomLightIcon aria-hidden="true" />
            ) : (
              <EmptyPrivateRoomDarkIcon aria-hidden="true" />
            )
          }
          title={t("Common:EncryptedRoomsNoKeyTitle")}
          description={
            <span className={styles.noKeyDescription}>
              {hasRecoveryKey
                ? t("Common:EncryptedRoomsNoKeyDescriptionWithRecoveryKey")
                : t("Common:EncryptedRoomsNoKeyDescription")}
              <span className={styles.noKeyStart}>
                {t("Common:EncryptedRoomsNoKeyStart")}
              </span>
            </span>
          }
          options={[
            {
              type: "button",
              key: "create-encryption-key",
              title: t("Common:KeySetupTitle"),
              onClick: generate.request,
              isLoading: generate.isPending,
            },
          ]}
        />
      </div>
      {generate.modals}
    </>
  );
};

export default EmptyEncryptedRoomsNoKey;
