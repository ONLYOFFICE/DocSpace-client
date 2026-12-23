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

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useId,
} from "react";
import { useTranslation } from "react-i18next";

import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { KEY_DIALOG_DISPLAY_TYPE } from "../key-dialog-display";
import { useKeyDialogCloseGuard } from "../key-dialog-close-guard";
import { submitOnEnter } from "../key-dialog-keys";
import { useRefocusAfterFailure } from "../key-dialog-refocus";
import { KeyDialogAnnouncement } from "../key-dialog-announcement";
import UnsavedChangesDialog from "../unsaved-changes-dialog";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { FieldContainer } from "@onlyoffice/apps-ui-kit/components/field-container";
import { Textarea } from "@onlyoffice/apps-ui-kit/components/textarea";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import {
  RECOVERY_PHRASE_WORD_COUNT,
  countMnemonicWords,
  findUnknownMnemonicWord,
  normalizeMnemonic,
  validateMnemonic,
} from "@docspace/shared/services/encryption/recovery";

import styles from "./RecoveryPhraseInputModal.module.scss";

type RecoveryPhraseInputModalProps = {
  visible: boolean;
  /** The input stays busy until a returned promise settles. */
  onSubmit: (mnemonic: string) => void | Promise<void>;
  onCancel: () => void;
  error?: string | null;
  isLoading?: boolean;
  title?: string;
  hint?: string;
  /** More than the typed words is lost on closing: every way out asks first. */
  asksBeforeCancel?: boolean;
  /** Shown between the hint and the field. */
  children?: React.ReactNode;
};

export const RecoveryPhraseInputModal: React.FC<
  RecoveryPhraseInputModalProps
> = ({
  visible,
  onSubmit,
  onCancel,
  error: externalError,
  isLoading = false,
  title,
  hint,
  asksBeforeCancel = false,
  children,
}) => {
  const { t, ready } = useTranslation(["Common"]);
  const titleId = useId();
  const hintId = useId();
  const wordCountId = useId();

  const [phrase, setPhrase] = useState("");
  const [localError, setLocalError] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Spec: private-rooms/key-management, "The secret can be checked in the tab"
  useEffect(() => {
    setPhrase("");
    setLocalError("");
  }, [visible]);

  const error = externalError || localError;

  const handleSubmit = useCallback(async () => {
    setLocalError("");
    const normalized = normalizeMnemonic(phrase);

    if (countMnemonicWords(phrase) !== RECOVERY_PHRASE_WORD_COUNT) {
      setLocalError(t("Common:RecoveryPhraseRequired"));
      return;
    }

    setIsValidating(true);
    try {
      const unknown = await findUnknownMnemonicWord(normalized);
      if (unknown) {
        setLocalError(
          t("Common:RecoveryPhraseUnknownWord", {
            word: unknown.word,
            position: unknown.position,
          }),
        );
        return;
      }

      const ok = await validateMnemonic(normalized);
      if (!ok) {
        setLocalError(t("Common:InvalidRecoveryPhrase"));
        return;
      }
    } catch (e) {
      console.error("Recovery phrase validation failed:", e);
      setLocalError(t("Common:InvalidRecoveryPhrase"));
      return;
    } finally {
      setIsValidating(false);
    }
    // Spec: private-rooms/key-management, "Confirmed twice"
    setIsSubmitting(true);
    try {
      await onSubmit(normalized);
    } finally {
      setIsSubmitting(false);
    }
  }, [phrase, onSubmit, t]);

  const handleCancel = useCallback(() => {
    setPhrase("");
    setLocalError("");
    onCancel();
  }, [onCancel]);

  const { requestClose, confirming, confirmation } = useKeyDialogCloseGuard({
    visible,
    dirty: asksBeforeCancel || phrase.trim() !== "",
    onCancel: handleCancel,
  });

  const isBusy = isLoading || isValidating || isSubmitting;
  const isDisabled = phrase.trim().length === 0 || isBusy;

  useRefocusAfterFailure(
    "recoveryPhraseInput",
    visible && !isBusy && !!error,
  );

  const handleKeyDown = useMemo(
    () =>
      submitOnEnter(() => {
        void handleSubmit();
      }, !isDisabled && !confirming),
    [handleSubmit, isDisabled, confirming],
  );

  return (
    <>
      <ModalDialog
        zIndex={410}
        visible={visible}
        onClose={requestClose}
        displayType={ModalDialogType.modal}
        displayTypeDetailed={KEY_DIALOG_DISPLAY_TYPE}
        closeOnBackdropClick={false}
        aria-labelledby={titleId}
        isLoading={!ready}
        autoMaxHeight
      >
        <ModalDialog.Header>
          <span id={titleId}>{title ?? t("Common:RecoverTitle")}</span>
        </ModalDialog.Header>

        <ModalDialog.Body>
          <div className={styles.container}>
            <div id={hintId}>
              <Text className={styles.description}>
                {hint ?? t("Common:RecoveryPhraseInputHint")}
              </Text>
            </div>
            {children}

            <div className={styles.field}>
              <FieldContainer
                isVertical
                labelFor="recoveryPhraseInput"
                removeMargin
                hasError={!!error}
                errorMessage={error ?? ""}
                errorMessageWidth="100%"
              >
                <Textarea
                  id="recoveryPhraseInput"
                  name="recoveryPhraseInput"
                  value={phrase}
                  onChange={(e) => {
                    setPhrase(e.target.value);
                    setLocalError("");
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={t("Common:RecoveryPhrasePlaceholder")}
                  aria-labelledby={hintId}
                  aria-describedby={wordCountId}
                  // Spec: private-rooms/key-management, "The recovery phrase input takes no input assistance"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="off"
                  autoComplete="off"
                  heightTextArea="120px"
                  isDisabled={isBusy}
                  hasError={!!error}
                  autoFocus
                  fontSize={13}
                />
              </FieldContainer>
              <Text
                id={wordCountId}
                className={styles.wordCount}
                fontSize="12px"
                dataTestId="recovery_phrase_word_count"
              >
                {t("Common:RecoveryPhraseWordCount", {
                  entered: countMnemonicWords(phrase),
                  total: RECOVERY_PHRASE_WORD_COUNT,
                })}
              </Text>
            </div>
          </div>
          <KeyDialogAnnouncement text={error ?? ""} />
        </ModalDialog.Body>

        <ModalDialog.Footer>
          <Button
            scale
            primary
            key="SubmitButton"
            onClick={handleSubmit}
            size={ButtonSize.normal}
            label={t("Common:ContinueButton")}
            isDisabled={isDisabled}
            isLoading={isBusy}
          />
          <Button
            scale
            key="CancelButton"
            onClick={asksBeforeCancel ? requestClose : handleCancel}
            size={ButtonSize.normal}
            label={t("Common:CancelButton")}
            isDisabled={isBusy}
          />
        </ModalDialog.Footer>
      </ModalDialog>
      <UnsavedChangesDialog
        {...confirmation}
        confirmLabel={t("Common:CloseButton")}
      />
    </>
  );
};
