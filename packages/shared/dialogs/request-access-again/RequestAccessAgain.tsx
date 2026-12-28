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

import { useId, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { deleteOwnFileEncryptionKey } from "../../api/files";
import { useEncryption } from "../../context/encryption";
import { useHasRecoveryKey } from "../../context/recovery-key";
import {
  forgetClosedEntryFile,
  getFilenameCacheVersion,
  isClosedEntryFile,
  subscribeFilenameCache,
} from "../../services/encryption/filename-cache";
import { answerOf } from "../../services/encryption/recovery-key-errors";
import { KEY_DIALOG_DISPLAY_TYPE } from "../key-dialog-display";

import styles from "./RequestAccessAgain.module.scss";

const FILES_SHOWN = 5;

type RequestAccessAgainProps = {
  /** The loaded items of the open folder. */
  items: { id?: number | string; title?: string; encrypted?: boolean }[];
  isArchived: boolean;
};

// Spec: private-rooms/key-management, "A user asks for access to a file again"
/** The files whose own entry does not open, each with the action to ask for access again. */
export const RequestAccessAgain = ({
  items,
  isArchived,
}: RequestAccessAgainProps) => {
  const { t } = useTranslation(["Common"]);
  const hasRecoveryKey = useHasRecoveryKey();
  const { isUnlocked } = useEncryption();
  const id = useId();
  const [askedId, setAskedId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefused, setIsRefused] = useState(false);
  const [areAllShown, setAreAllShown] = useState(false);
  useSyncExternalStore(
    subscribeFilenameCache,
    getFilenameCacheVersion,
    getFilenameCacheVersion,
  );

  if (!hasRecoveryKey || !isUnlocked || isArchived) return null;

  const files = items.filter(
    (item) => item.encrypted && item.id && isClosedEntryFile(item.id),
  );
  if (files.length === 0) return null;

  const shown = areAllShown ? files : files.slice(0, FILES_SHOWN);
  const asked = files.find((file) => Number(file.id) === askedId);

  const onClose = () => {
    if (isLoading) return;
    setAskedId(null);
    setIsRefused(false);
  };

  const onConfirm = async () => {
    if (askedId === null || isLoading) return;
    setIsLoading(true);
    try {
      await deleteOwnFileEncryptionKey(askedId);
      forgetClosedEntryFile(askedId);
      setAskedId(null);
    } catch (error) {
      // 409 has one meaning on this route: nothing is left to give the file key again from.
      if (answerOf(error)?.status === 409) {
        setIsRefused(true);
      } else {
        toastr.error(error as Error);
        setAskedId(null);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section
      className={styles.files}
      aria-labelledby={`${id}-title`}
      data-testid="request_access_again"
    >
      <Text as="h2" id={`${id}-title`} fontSize="16px" fontWeight={700}>
        {t("Common:PrivateRoomReplacedKeyBarTitle")}
      </Text>
      {shown.map((file) => (
        <div key={file.id} className={styles.file}>
          <Text id={`${id}-${file.id}`} className={styles.title} truncate>
            {file.title}
          </Text>
          <Button
            size={ButtonSize.extraSmall}
            label={t("Common:RequestAccessAgain")}
            aria-describedby={`${id}-${file.id}`}
            onClick={() => {
              setIsRefused(false);
              setAskedId(Number(file.id));
            }}
          />
        </div>
      ))}
      {files.length > shown.length ? (
        <Button
          className={styles.more}
          size={ButtonSize.extraSmall}
          label={t("Common:ShowMore")}
          onClick={() => setAreAllShown(true)}
        />
      ) : null}
      {asked ? (
        <ModalDialog
          visible
          onClose={onClose}
          displayType={ModalDialogType.modal}
          displayTypeDetailed={KEY_DIALOG_DISPLAY_TYPE}
          aria-labelledby={`${id}-dialog`}
          autoMaxHeight
        >
          <ModalDialog.Header>
            <span id={`${id}-dialog`}>{t("Common:RequestAccessAgain")}</span>
          </ModalDialog.Header>
          <ModalDialog.Body>
            <div className={styles.body}>
              <Text fontWeight={600} truncate>
                {asked.title}
              </Text>
              <Text role={isRefused ? "alert" : undefined}>
                {isRefused
                  ? t("Common:RequestAccessAgainRefused")
                  : t("Common:RequestAccessAgainText")}
              </Text>
            </div>
          </ModalDialog.Body>
          <ModalDialog.Footer>
            <div className={styles.buttons}>
              {isRefused ? null : (
                <Button
                  scale
                  primary
                  size={ButtonSize.normal}
                  label={t("Common:RequestAccessAgain")}
                  isLoading={isLoading}
                  onClick={onConfirm}
                />
              )}
              <Button
                scale
                size={ButtonSize.normal}
                label={isRefused ? t("Common:CloseButton") : t("Common:CancelButton")}
                isDisabled={isLoading}
                onClick={onClose}
              />
            </div>
          </ModalDialog.Footer>
        </ModalDialog>
      ) : null}
    </section>
  );
};
