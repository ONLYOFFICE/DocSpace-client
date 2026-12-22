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
import { useTranslation } from "react-i18next";

import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import { RecoveryKeyDate } from "../../components/recovery-key-date";
import { formatFingerprint } from "../../services/encryption/fingerprint";
import { KEY_DIALOG_DISPLAY_TYPE } from "../key-dialog-display";

import styles from "../recovery-key-coverage/RecoveryKeyCoverageDialog.module.scss";

export type OrganizationFileTrustDialogProps = {
  visible: boolean;
  fingerprint: string;
  /** When the key was created; absent when the portal does not say. */
  createdOn?: string;
  isLoading?: boolean;
  onAccept: () => void;
  onRefuse: () => void;
};

// Spec: private-rooms/key-management, "An issued file on a device without a pin is settled in one dialog"
const OrganizationFileTrustDialog = ({
  visible,
  fingerprint,
  createdOn,
  isLoading = false,
  onAccept,
  onRefuse,
}: OrganizationFileTrustDialogProps) => {
  const { t, ready } = useTranslation(["Common"]);
  const titleId = useId();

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
        <span id={titleId}>{t("Common:RecoveryKeyIssuedFileTitle")}</span>
      </ModalDialog.Header>

      <ModalDialog.Body>
        <div className={styles.container}>
          <Text>{t("Common:RecoveryKeyIssuedFileConfirmText")}</Text>
          <div>
            <Text fontSize="12px" className={styles.label}>
              {t("Common:RecoveryKeyFingerprint")}
            </Text>
            <Text className={styles.fingerprint} dataTestId="recovery_key_fingerprint">
              {formatFingerprint(fingerprint)}
            </Text>
            <RecoveryKeyDate createdOn={createdOn} className={styles.label} />
          </div>
        </div>
      </ModalDialog.Body>

      <ModalDialog.Footer>
        <Button
          scale
          primary
          onClick={onAccept}
          size={ButtonSize.normal}
          label={t("Common:RecoveryKeyIssuedFileAccept")}
          isLoading={isLoading}
        />
        <Button
          scale
          onClick={onRefuse}
          size={ButtonSize.normal}
          label={t("Common:KeyChangedRefuse")}
          isDisabled={isLoading}
        />
      </ModalDialog.Footer>
    </ModalDialog>
  );
};

export default OrganizationFileTrustDialog;
