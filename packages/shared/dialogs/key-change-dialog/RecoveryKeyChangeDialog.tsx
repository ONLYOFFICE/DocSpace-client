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

import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import { RecoveryKeyDate } from "../../components/recovery-key-date";
import { getPublicKeyFingerprint } from "../../services/encryption/identity";
import { formatFingerprint } from "../../services/encryption/fingerprint";
import { LATIN_NUMBERING_SYSTEM } from "../../utils/latin-digits";
import { KEY_DIALOG_DISPLAY_TYPE } from "../key-dialog-display";

import styles from "./KeyChangeDialog.module.scss";

export type RecoveryKeyChangeDialogProps = {
  visible: boolean;
  /** Base64 public key known before: the device's pin, or the record's. */
  knownPublicKey: string | null;
  /** When the device first and last saw the known key; absent when only a record named it. */
  knownFirstSeenAt?: number;
  knownLastSeenAt?: number;
  /** Base64 public key of the recovery key of the settings. */
  newPublicKey: string;
  /** When that key was created; absent when the portal does not say. */
  newCreatedOn?: string;
  /** When the device last saw the new key, if the organization used it before the known one. */
  returnedLastSeenAt?: number;
  /** The user allowed recovery of the files made before. */
  coversExisting: boolean;
  isLoading?: boolean;
  onAccept: () => void;
  /** Not trusted, or closed. */
  onRefuse: () => void;
};

const dateOf = (ts: number, locale: string) => {
  try {
    return new Date(ts).toLocaleString(locale, {
      numberingSystem: LATIN_NUMBERING_SYSTEM,
    });
  } catch {
    return "—";
  }
};

const useFingerprint = (publicKey: string | null) => {
  const [fingerprint, setFingerprint] = useState("");
  useEffect(() => {
    if (!publicKey) return undefined;
    let cancelled = false;
    void getPublicKeyFingerprint(publicKey).then((hex) => {
      if (!cancelled) setFingerprint(formatFingerprint(hex));
    });
    return () => {
      cancelled = true;
    };
  }, [publicKey]);
  return fingerprint;
};

/**
 * The recovery key of the organization is not the one the user saw before.
 * It names no user and requests no profile.
 * Spec: private-rooms/key-management, "Recovery-key change dialog"
 */
const RecoveryKeyChangeDialog = ({
  visible,
  knownPublicKey,
  knownFirstSeenAt,
  knownLastSeenAt,
  newPublicKey,
  newCreatedOn,
  returnedLastSeenAt,
  coversExisting,
  isLoading = false,
  onAccept,
  onRefuse,
}: RecoveryKeyChangeDialogProps) => {
  const { t, ready, i18n } = useTranslation(["Common"]);
  const titleId = useId();
  const knownFp = useFingerprint(knownPublicKey);
  const newFp = useFingerprint(newPublicKey);

  return (
    <ModalDialog
      visible={visible}
      onClose={onRefuse}
      displayType={ModalDialogType.modal}
      displayTypeDetailed={KEY_DIALOG_DISPLAY_TYPE}
      closeOnBackdropClick={false}
      aria-labelledby={titleId}
      isLoading={!ready}
      autoMaxHeight
    >
      <ModalDialog.Header>
        <span id={titleId}>{t("Common:RecoveryKeyChangedTitle")}</span>
      </ModalDialog.Header>

      <ModalDialog.Body>
        <div className={styles.container}>
          <Text className={styles.description}>
            {t("Common:RecoveryKeyChangedDescription")}
          </Text>

          <div className={styles.warningBox}>
            <Text fontSize="13px" fontWeight={600}>
              {t("Common:RecoveryKeyChangedWarning")}
            </Text>
            {returnedLastSeenAt !== undefined ? (
              <Text fontSize="13px" dataTestId="recovery_key_returned">
                {t("Common:RecoveryKeyChangedReturned", {
                  date: dateOf(returnedLastSeenAt, i18n.language),
                })}
              </Text>
            ) : null}
          </div>

          <div className={styles.fingerprintsTable}>
            {knownPublicKey ? (
              <div className={styles.fingerprintRow}>
                <Text fontSize="12px" className={styles.fingerprintLabel}>
                  {t("Common:KeyChangedKnownFingerprint")}
                </Text>
                <Text className={styles.fingerprintValue}>{knownFp || "..."}</Text>
                {knownFirstSeenAt !== undefined && knownLastSeenAt !== undefined ? (
                  <Text className={styles.metaLine} dataTestId="recovery_key_known_dates">
                    {t("Common:KeyChangedFirstSeen", {
                      date: dateOf(knownFirstSeenAt, i18n.language),
                    })}
                    <br />
                    {t("Common:KeyChangedLastSeen", {
                      date: dateOf(knownLastSeenAt, i18n.language),
                    })}
                  </Text>
                ) : null}
              </div>
            ) : null}
            <div className={styles.fingerprintRow}>
              <Text fontSize="12px" className={styles.fingerprintLabel}>
                {t("Common:KeyChangedNewFingerprint")}
              </Text>
              <Text className={styles.fingerprintValue}>{newFp || "..."}</Text>
              <RecoveryKeyDate createdOn={newCreatedOn} className={styles.metaLine} />
            </div>
          </div>

          {coversExisting ? (
            <Text fontSize="12px">
              {t("Common:RecoveryKeyChangedCoversExisting")}
            </Text>
          ) : null}
          <Text fontSize="12px">{t("Common:RecoveryKeyChangedVerify")}</Text>
        </div>
      </ModalDialog.Body>

      <ModalDialog.Footer>
        <div className={styles.buttons}>
          <Button
            scale
            primary
            onClick={onAccept}
            size={ButtonSize.normal}
            label={t("Common:KeyChangedAccept")}
            isLoading={isLoading}
          />
          <Button
            scale
            onClick={onRefuse}
            size={ButtonSize.normal}
            label={t("Common:KeyChangedRefuse")}
            isDisabled={isLoading}
          />
        </div>
      </ModalDialog.Footer>
    </ModalDialog>
  );
};

export default RecoveryKeyChangeDialog;
