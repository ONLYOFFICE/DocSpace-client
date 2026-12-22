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

import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { ModalDialog } from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { RadioButton } from "@onlyoffice/apps-ui-kit/components/radio-button";
import { StatusMessage } from "@onlyoffice/apps-ui-kit/components/status-message";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import type { TPluginManifest } from "SRC_DIR/helpers/plugins/manifest";

import styles from "../PluginSDK.module.scss";

type PluginUploadDialogProps = {
  manifest: TPluginManifest;
  pluginTitle: string;
  onUpload: (personal: boolean) => void;
  onClose: () => void;
};

const PluginUploadDialog = ({
  manifest,
  pluginTitle,
  onUpload,
  onClose,
}: PluginUploadDialogProps) => {
  const { t } = useTranslation(["WebPlugins", "Common"]);
  const [personal, setPersonal] = useState(false);

  const options = [
    {
      personal: false,
      label: t("AccessWorkspace"),
      description: t("AccessWorkspaceDescription"),
      testId: "plugin_upload_access_workspace",
    },
    {
      personal: true,
      label: t("AccessPersonal"),
      description: t("AccessPersonalDescription"),
      testId: "plugin_upload_access_personal",
    },
  ];

  return (
    <ModalDialog
      visible
      autoMaxHeight
      onClose={onClose}
      dataTestId="plugin-upload-dialog"
    >
      <ModalDialog.Header>{t("UploadPlugin")}</ModalDialog.Header>
      <ModalDialog.Body>
        <div className={styles.uploadDialog}>
          <Text fontSize="13px" lineHeight="20px">
            {manifest.version ? (
              <Trans
                ns="WebPlugins"
                t={t}
                i18nKey="UploadPluginAccessDescription"
                values={{
                  pluginName: pluginTitle,
                  version: manifest.version,
                }}
                components={{ 1: <strong /> }}
              />
            ) : (
              <Trans
                ns="WebPlugins"
                t={t}
                i18nKey="UploadPluginAccessDescriptionNoVersion"
                values={{ pluginName: pluginTitle }}
                components={{ 1: <strong /> }}
              />
            )}
          </Text>
          <div
            className={styles.uploadAccess}
            role="radiogroup"
            aria-label={t("PluginAccess")}
          >
            {options.map((option) => (
              <div key={option.testId} className={styles.uploadAccessOption}>
                <RadioButton
                  name="plugin-upload-access"
                  value={option.testId}
                  label={option.label}
                  fontSize="13px"
                  fontWeight={600}
                  isChecked={personal === option.personal}
                  onChange={() => setPersonal(option.personal)}
                  testId={option.testId}
                />
                <Text
                  className={styles.uploadAccessDescription}
                  fontSize="12px"
                  lineHeight="16px"
                >
                  {option.description}
                </Text>
              </div>
            ))}
          </div>
          <StatusMessage isWarning message={t("UploadPluginAccessWarning")} />
        </div>
      </ModalDialog.Body>
      <ModalDialog.Footer>
        <Button
          label={t("Common:Upload")}
          size={ButtonSize.normal}
          scale
          primary
          onClick={() => onUpload(personal)}
          testId="plugin_upload_confirm_button"
        />
        <Button
          label={t("Common:CancelButton")}
          size={ButtonSize.normal}
          scale
          onClick={onClose}
          testId="plugin_upload_cancel_button"
        />
      </ModalDialog.Footer>
    </ModalDialog>
  );
};

export default PluginUploadDialog;
