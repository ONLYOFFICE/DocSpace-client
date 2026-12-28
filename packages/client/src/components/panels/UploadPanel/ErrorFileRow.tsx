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

import { useEffect, useRef } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import { Link, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import { Loader, LoaderTypes } from "@onlyoffice/apps-ui-kit/components/loader";
import { ProgressBar } from "@onlyoffice/apps-ui-kit/components/progress-bar";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { SimulatePassword } from "@docspace/shared/components/simulate-password";
import { getConvertedQuota } from "@docspace/shared/utils/common";

import CloseSvgUrl from "PUBLIC_DIR/images/icons/16/cross.react.svg?url";

import type { TUploadFile } from "SRC_DIR/store/UploadDataStore";
import { isPasswordError } from "SRC_DIR/store/uploadDataStore/errorGroups.helpers";
import type { TUploadErrorGroup } from "SRC_DIR/store/uploadDataStore/errorGroups.helpers";
import { useStores } from "SRC_DIR/store/useStore";

import { getUploadFileName } from "./uploadFileName";
import styles from "./UploadPanel.module.scss";

type ErrorFileRowProps = {
  item: TUploadFile;
  group: TUploadErrorGroup;
  withSize?: boolean;
};

const PasswordForm = observer(({ item }: { item: TUploadFile }) => {
  const { t } = useTranslation(["UploadPanel", "Common"]);
  const { uploadDataStore } = useStores();
  const inputRef = useRef<HTMLInputElement>(null);

  const password = item.passwordDraft ?? "";
  const isChecking = !item.error;
  const isWrong = !!item.passwordTried && isPasswordError(item.error);
  const failure = item.passwordTried && !isWrong ? item.error : "";
  const message = isWrong ? t("Common:IncorrectPassword") : failure;

  useEffect(() => {
    if (isWrong) inputRef.current?.focus({ preventScroll: true });
  }, [isWrong]);

  const onSubmit = () => {
    if (!password.trim()) return;

    uploadDataStore.submitUploadPassword(t, item.uniqueId, password);
  };

  return (
    <div className={styles.passwordForm}>
      <div className={styles.passwordInput}>
        <SimulatePassword
          inputValue={password}
          onChange={(value) =>
            uploadDataStore.setPasswordDraft(item.uniqueId, value)
          }
          onKeyDown={(e) => {
            if (e.key === "Enter") onSubmit();
          }}
          hasError={isWrong}
          isDisabled={isChecking}
          forwardedRef={inputRef}
        />
        <Button
          size={ButtonSize.small}
          primary
          label={t("Ready")}
          onClick={onSubmit}
          isDisabled={isChecking || !password.trim()}
          testId="upload_error_password_submit"
        />
      </div>
      {message ? (
        <Text
          className={styles.passwordError}
          fontSize="12px"
          lineHeight="16px"
          role="alert"
          title={message}
          truncate
        >
          {message}
        </Text>
      ) : null}
    </div>
  );
});

const ErrorFileRow = observer(
  ({ item, group, withSize = false }: ErrorFileRowProps) => {
    const { t } = useTranslation(["UploadPanel", "Common"]);
    const { uploadDataStore, filesSettingsStore } = useStores();

    const { name, ext } = getUploadFileName(item);
    const isRetrying = !item.error;
    const isPassword = group === "password";
    const isPasswordVisible = isPassword && !!item.passwordInputVisible;
    const isUploading = isRetrying && item.action === "upload";
    const reason = group === "failed" && item.error ? item.error : "";

    return (
      <div className={styles.errorFile} data-testid="upload_error_file">
        <div className={styles.errorFileMain}>
          <img
            className={styles.fileIcon}
            src={filesSettingsStore.getIconSrc(ext, 24)}
            alt=""
          />
          <div className={styles.fileInfo}>
            <Text fontSize="13px" lineHeight="20px" fontWeight={600} truncate>
              {name}
              <span className={styles.secondary}>{ext}</span>
            </Text>
            {reason ? (
              <Text
                className={styles.secondary}
                fontSize="12px"
                lineHeight="16px"
                title={reason}
                truncate
              >
                {reason}
              </Text>
            ) : null}
          </div>

          {isPassword && !isRetrying ? (
            <Link
              type={LinkType.action}
              color="accent"
              fontSize="13px"
              fontWeight={600}
              className={styles.nowrap}
              dataTestId="upload_error_enter_password"
              onClick={() =>
                uploadDataStore.setPasswordInputVisible(
                  item.uniqueId,
                  !isPasswordVisible,
                )
              }
            >
              {isPasswordVisible ? t("HideInput") : t("Common:EnterPassword")}
            </Link>
          ) : null}

          {isUploading ? (
            <>
              <Text
                className={styles.secondary}
                fontSize="12px"
                lineHeight="16px"
              >
                {Math.trunc(item.percent)}&#37;
              </Text>
              <IconButton
                iconName={CloseSvgUrl}
                size={16}
                title={t("Common:CancelButton")}
                onClick={() =>
                  uploadDataStore.cancelCurrentUpload(item.uniqueId, t)
                }
              />
            </>
          ) : isRetrying ? (
            <Loader type={LoaderTypes.track} size="16px" />
          ) : withSize && item.file ? (
            <Text
              className={styles.secondary}
              fontSize="12px"
              lineHeight="16px"
              noSelect
            >
              {getConvertedQuota(t, item.file.size)}
            </Text>
          ) : null}
        </div>

        {isUploading ? (
          <div className={styles.fileProgress}>
            <ProgressBar percent={item.percent} />
          </div>
        ) : null}

        {isPasswordVisible ? <PasswordForm item={item} /> : null}
      </div>
    );
  },
);

export default ErrorFileRow;
