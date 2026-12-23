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

import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { Link, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import { RecoveryKeyDate } from "@docspace/shared/components/recovery-key-date";
import { useEncryption } from "@docspace/shared/context/encryption";
import { activateAsButton } from "@docspace/shared/dialogs/key-dialog-keys";
import { useRecoveryKeyTrustState } from "@docspace/shared/hooks/useRecoveryKeyTrust";
import { requestRecoveryKeyReview } from "@docspace/shared/services/encryption/recovery-key-trust";

import { FingerprintGroups } from "./FingerprintGroups";
import styles from "./KeysManagement.module.scss";

type RecoveryKeyBlockProps = {
  /** Fingerprint of the active recovery key of the files settings. */
  fingerprint?: string;
  /** When that key was created; absent when the portal does not say. */
  createdOn?: string;
};

/**
 * The organization's recovery key in Keys management: its fingerprint, and
 * while the personal key is unlocked the decision about existing files.
 * Spec: private-rooms/key-management, "Keys management shows the recovery key of the organization"
 */
export const RecoveryKeyBlock = ({ fingerprint, createdOn }: RecoveryKeyBlockProps) => {
  const { t } = useTranslation(["Common"]);
  const { isUnlocked } = useEncryption();
  const { outcome, decision } = useRecoveryKeyTrustState();

  if (!fingerprint) return null;

  // The decision is read from the record, which only an unlocked key opens.
  const showDecision =
    isUnlocked && (outcome === "trusted" || outcome === "changed");

  return (
    <div className={styles.recoverySection} data-testid="recovery_key_block">
      <div className={styles.sectionHead}>
        <Text fontSize="16px" fontWeight={700} lineHeight="22px">
          {t("Common:RecoveryKeyBlockTitle")}
        </Text>
        <Text as="p" className={styles.recoveryText}>
          {t("Common:RecoveryKeyBlockText")}
        </Text>
        <Text as="p" className={styles.recoveryText}>
          {t("Common:RecoveryKeyBlockLimits")}
        </Text>
      </div>
      <Text fontSize="13px" lineHeight="20px" className={styles.detailsLabel}>
        {t("Common:RecoveryKeyFingerprint")}
      </Text>
      <Text
        fontSize="13px"
        className={`${styles.monoValue} ${styles.fingerprintValue}`}
        dataTestId="recovery_key_block_fingerprint"
      >
        <FingerprintGroups fingerprint={fingerprint} />
      </Text>
      <RecoveryKeyDate createdOn={createdOn} />
      {createdOn ? (
        <Text as="p" className={styles.recoveryText}>
          {t("Common:RecoveryKeyCompareOnNewDevice")}
        </Text>
      ) : null}
      {isUnlocked && outcome === "withdrawn" ? (
        <Text as="p" className={styles.recoveryText} dataTestId="recovery_key_block_withdrawn">
          {t("Common:RecoveryKeyWithdrawnText")}
        </Text>
      ) : null}
      {showDecision ? (
        <div className={styles.deviceRow}>
          <Text fontSize="13px" dataTestId="recovery_key_block_decision">
            {decision === "allowed"
              ? t("Common:RecoveryKeyCoverageAllowed")
              : t("Common:RecoveryKeyCoverageNotAllowed")}
          </Text>
          <Link
            type={LinkType.action}
            fontWeight="600"
            fontSize="13px"
            isHovered
            onClick={requestRecoveryKeyReview}
            role="button"
            tabIndex={0}
            onKeyDown={activateAsButton}
            dataTestId="recovery_key_block_review"
          >
            {t("Common:RecoveryKeyReview")}
          </Link>
        </div>
      ) : null}
    </div>
  );
};

export default inject(({ filesSettingsStore }: TStore) => ({
  fingerprint: filesSettingsStore?.activeRecoveryKey?.fingerprint,
  createdOn: filesSettingsStore?.recoveryKey?.createdOn,
}))(observer(RecoveryKeyBlock));
