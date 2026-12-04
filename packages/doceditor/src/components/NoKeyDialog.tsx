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

"use client";

import React from "react";
import { useTranslation } from "react-i18next";

import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { useGenerateKeyFlow } from "@docspace/shared/dialogs/key-generation";

import KeyIcon from "PUBLIC_DIR/images/icons/16/catalog.devtools-api-keys.react.svg";

import { useEncryptionKeysData } from "./EncryptionProviderWrapper";

import styles from "./NoKeyDialog.module.scss";

type NoKeyDialogProps = {
  /** The label of the account in the recovery kit. */
  accountLabel?: string;
};

/**
 * The dialog of an encrypted file opened by a user without a key: it says
 * why the file does not open and starts key setup. Once a key is registered
 * the key list of the page is read again, which runs the key flow of the
 * file again.
 * Spec: private-rooms/editor-integration, "Key setup from the editor leads back to the key flow"
 */
const NoKeyDialog = ({ accountLabel }: NoKeyDialogProps) => {
  const { t } = useTranslation(["Common"]);
  const { userId, refreshKeysFromServer } = useEncryptionKeysData();
  const [visible, setVisible] = React.useState(true);
  const titleId = React.useId();

  const generate = useGenerateKeyFlow({
    userId,
    accountLabel,
    hasExistingKeys: false,
    refreshKeysFromServer,
  });

  const onClose = () => setVisible(false);
  const onCreate = () => {
    setVisible(false);
    generate.request();
  };

  return (
    <>
      <ModalDialog
        visible={visible}
        onClose={onClose}
        displayType={ModalDialogType.modal}
        aria-labelledby={titleId}
        autoMaxHeight
      >
        <ModalDialog.Body>
          <div className={styles.body}>
            <span className={styles.icon} aria-hidden="true">
              <KeyIcon />
            </span>
            <Text
              id={titleId}
              as="h2"
              fontSize="18px"
              fontWeight={700}
              lineHeight="24px"
              textAlign="center"
              noSelect
            >
              {t("Common:EncryptedFileNoKeyTitle")}
            </Text>
            <Text textAlign="center">
              {t("Common:EncryptedFileNoKeyText")}
            </Text>
          </div>
        </ModalDialog.Body>
        <ModalDialog.Footer>
          <Button
            scale
            primary
            key="CreateKeyButton"
            size={ButtonSize.normal}
            label={t("Common:GenerateNewKey")}
            onClick={onCreate}
            testId="no_key_dialog_create"
          />
          <Button
            scale
            key="CloseButton"
            size={ButtonSize.normal}
            label={t("Common:CloseButton")}
            onClick={onClose}
            testId="no_key_dialog_close"
          />
        </ModalDialog.Footer>
      </ModalDialog>
      {generate.modals}
    </>
  );
};

export default NoKeyDialog;
