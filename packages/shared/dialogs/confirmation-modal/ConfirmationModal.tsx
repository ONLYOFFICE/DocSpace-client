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

import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import styles from "./ConfirmationModal.module.scss";

export type ConfirmationModalProps = {
  visible: boolean;
  title: string;
  message: string;
  /** Shown under the message. */
  details?: React.ReactNode;
  /** Holds the confirm action until what the dialog shows is ready. */
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  confirmLabel?: string;
  zIndex?: number;
};

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  visible,
  title,
  message,
  details,
  isLoading,
  onConfirm,
  onCancel,
  confirmLabel,
  zIndex,
}) => {
  const { t } = useTranslation(["Common"]);

  return (
    <ModalDialog
      visible={visible}
      onClose={onCancel}
      displayType={ModalDialogType.modal}
      zIndex={zIndex}
      autoMaxHeight
    >
      <ModalDialog.Header>{title}</ModalDialog.Header>
      <ModalDialog.Body>
        <div className={styles.body}>
          <Text fontSize="13px">{message}</Text>
          {details ? (
            <div className={styles.details} tabIndex={0}>
              {details}
            </div>
          ) : null}
        </div>
      </ModalDialog.Body>
      <ModalDialog.Footer>
        <Button
          primary
          size={ButtonSize.normal}
          label={confirmLabel ?? t("Common:Confirm")}
          onClick={onConfirm}
          isLoading={isLoading}
          isDisabled={isLoading}
        />
        <Button
          size={ButtonSize.normal}
          label={t("Common:CancelButton")}
          onClick={onCancel}
        />
      </ModalDialog.Footer>
    </ModalDialog>
  );
};

export default ConfirmationModal;
