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

import { useId } from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { useEncryption } from "@docspace/shared/context/encryption";
import { useRecoveryKeyTrustState } from "@docspace/shared/hooks/useRecoveryKeyTrust";
import { requestRecoveryKeyReview } from "@docspace/shared/services/encryption/recovery-key-trust";

import PadlockIcon from "PUBLIC_DIR/images/icons/16/padlock.react.svg";

import styles from "./PrivateRoomLockedBlock.module.scss";

type PrivateRoomRecoveryKeyBlockProps = {
  /** The open folder is a private room or lies inside one. */
  isPrivate: boolean;
};

/**
 * The bar above the file list of a private room while a changed recovery key
 * waits for the user; it opens the change dialog again.
 * Spec: private-rooms/key-management, "A recovery-key change that waits is reported by a block in a private room"
 * Spec: private-rooms/key-management, "A recovery key that is not accepted is reported with what to do"
 */
export const PrivateRoomRecoveryKeyBlock = ({
  isPrivate,
}: PrivateRoomRecoveryKeyBlockProps) => {
  const { t } = useTranslation(["Common"]);
  const titleId = useId();
  const { isUnlocked } = useEncryption();
  const { outcome, key } = useRecoveryKeyTrustState();
  const isWithdrawn = outcome === "withdrawn" && !key?.disabled;

  if (!isPrivate || !isUnlocked || (outcome !== "changed" && !isWithdrawn)) return null;

  return (
    <section
      className={styles.block}
      aria-labelledby={titleId}
      data-testid="private_room_recovery_key_block"
    >
      <span className={styles.icon} aria-hidden="true">
        <PadlockIcon />
      </span>
      <div className={styles.body}>
        <Text as="h2" id={titleId} fontSize="13px" fontWeight={600}>
          {isWithdrawn
            ? t("Common:RecoveryKeyWithdrawnTitle")
            : t("Common:RecoveryKeyChangedTitle")}
        </Text>
        <Text fontSize="12px" className={styles.text}>
          {isWithdrawn
            ? t("Common:RecoveryKeyWithdrawnText")
            : t("Common:RecoveryKeyChangedBarText")}
        </Text>
      </div>
      {isWithdrawn ? null : (
        <Button
          primary
          size={ButtonSize.small}
          label={t("Common:RecoveryKeyReview")}
          onClick={requestRecoveryKeyReview}
          testId="private_room_recovery_key_block_review"
        />
      )}
    </section>
  );
};

export default inject(({ treeFoldersStore }: TStore) => ({
  // A folder inside a private room is not private itself; its room is.
  isPrivate: !!treeFoldersStore.isPrivacyFolder,
}))(observer(PrivateRoomRecoveryKeyBlock));
