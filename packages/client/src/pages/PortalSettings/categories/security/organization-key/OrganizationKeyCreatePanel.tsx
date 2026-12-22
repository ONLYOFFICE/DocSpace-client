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


import { observer } from "mobx-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { getRecoveryKeyRooms } from "@docspace/shared/api/privacy";
import {
  confirmRecoveryWords,
  generateRecoveryKey,
  registerRecoveryKey,
  replaceRecoveryKey,
  type RecoveryKeyDraft,
} from "@docspace/shared/services/encryption/recovery-key";
import {
  answerOf,
  RecoveryKeyPasswordBlockedError,
  RecoveryKeyPasswordRefusedError,
} from "@docspace/shared/services/encryption/recovery-key-errors";
import { createPasswordHash } from "@docspace/shared/utils/common";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { FieldContainer } from "@onlyoffice/apps-ui-kit/components/field-container";
import { ModalDialog } from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { PasswordInput } from "@onlyoffice/apps-ui-kit/components/password-input";
import { InputType, TextInput } from "@onlyoffice/apps-ui-kit/components/text-input";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { FingerprintGroups } from "SRC_DIR/pages/Profile/Section/Body/sub-components/keys-management/FingerprintGroups";
import { useStores } from "SRC_DIR/store/useStore";

import phraseStyles from "@docspace/shared/dialogs/key-generation/RecoveryPhraseDisplayModal.module.scss";

import styles from "./OrganizationKey.module.scss";
import { useKeyDialogCloseGuard } from "@docspace/shared/dialogs/key-dialog-close-guard";
import { KEY_DIALOG_DISPLAY_TYPE } from "@docspace/shared/dialogs/key-dialog-display";
import UnsavedChangesDialog from "@docspace/shared/dialogs/unsaved-changes-dialog";

type Step = "words" | "confirm" | "password";
const STEPS: Step[] = ["words", "confirm", "password"];

/** Whether a file is prepared with the current key; the server decides when the rooms cannot be read. */
const isAnyFilePrepared = async () => {
  try {
    let afterRoomId = 0;
    for (;;) {
      const { rooms, hasMore } = await getRecoveryKeyRooms(afterRoomId);
      if (rooms.some((room) => room.totalFiles > room.uncoveredFiles)) return true;
      if (!hasMore || rooms.length === 0) return false;
      afterRoomId = rooms[rooms.length - 1].roomId;
    }
  } catch {
    return false;
  }
};

// Spec: private-rooms/key-management, "The organization key is created in three steps with the caller's password"
export const OrganizationKeyCreatePanel = observer(({
  mode,
  onClose,
}: {
  mode: "create" | "replace";
  onClose: () => void;
}) => {
  const { t } = useTranslation(["Common"]);
  const { settingsStore, filesSettingsStore } = useStores();
  const draft = useRef<RecoveryKeyDraft | null>(null);
  const [words, setWords] = useState<string[]>([]);
  const [step, setStep] = useState<Step>("words");
  const passwordId = useId();
  const [typed, setTyped] = useState<string[]>([]);
  const [typedWrong, setTypedWrong] = useState(false);
  const [password, setPassword] = useState("");
  const [refusal, setRefusal] = useState<"refused" | "blocked" | null>(null);
  const passwordRefused = refusal !== null;
  const [isLoading, setIsLoading] = useState(false);
  const [isImpossible, setIsImpossible] = useState(false);

  useEffect(() => {
    let alive = true;
    const prepare = async () => {
      const impossible = mode === "replace" && (await isAnyFilePrepared());
      if (!alive) return;
      if (impossible) {
        setIsImpossible(true);
        return;
      }
      const made = await generateRecoveryKey();
      if (!alive) return;
      draft.current = made;
      setWords(made.words.split(" "));
      setTyped(made.positions.map(() => ""));
    };
    prepare();
    return () => {
      alive = false;
      draft.current = null;
    };
  }, []);

  const onCreatedByOther = () => {
    toastr.error(t("Common:OrganizationKeyCreatedByOther"));
    onClose();
  };

  // The own key may be announced before its registration is answered.
  const activeFingerprint = filesSettingsStore.activeRecoveryKey?.fingerprint;
  useEffect(() => {
    if (mode !== "create" || isLoading || !activeFingerprint) return;
    if (activeFingerprint !== draft.current?.fingerprint) onCreatedByOther();
  }, [activeFingerprint, isLoading]);

  // Spec: private-rooms/key-management, "A dialog of the organization key with something to lose asks before it closes"
  const { requestClose, confirmation } = useKeyDialogCloseGuard({
    visible: true,
    dirty: words.length > 0,
    onCancel: onClose,
    busy: isLoading,
  });

  const current = draft.current;
  const positions = current?.positions ?? [];

  const onConfirm = () => {
    if (current && confirmRecoveryWords(current, typed)) {
      setTypedWrong(false);
      setStep("password");
    } else {
      setTypedWrong(true);
    }
  };

  const onRegister = async () => {
    if (!current || !password) return;
    setIsLoading(true);
    setRefusal(null);
    try {
      const passwordHash = createPasswordHash(password, settingsStore.hashSettings!);
      setPassword("");
      if (mode === "create") await registerRecoveryKey(current, passwordHash);
      else await replaceRecoveryKey(current, passwordHash, false);
      await filesSettingsStore.refreshRecoveryKey();
      toastr.success(t("Common:OrganizationKeyCreated"));
      onClose();
    } catch (error) {
      if (error instanceof RecoveryKeyPasswordBlockedError) {
        setRefusal("blocked");
      } else if (error instanceof RecoveryKeyPasswordRefusedError) {
        setRefusal("refused");
      } else if (answerOf(error)?.status === 409) {
        if (mode === "create") {
          await filesSettingsStore.refreshRecoveryKey();
          onCreatedByOther();
        } else {
          toastr.error(t("Common:OrganizationKeyReplaceRefused"));
          onClose();
        }
      } else {
        toastr.error(error as Error);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <ModalDialog
        visible
        onClose={requestClose}
        displayTypeDetailed={KEY_DIALOG_DISPLAY_TYPE}
        autoMaxHeight
        dataTestId="organization_key_create_panel"
      >
        <ModalDialog.Header>
          {isImpossible
            ? t("Common:OrganizationKeyReplace")
            : step === "words"
              ? t("Common:OrganizationKeyWordsTitle")
              : step === "confirm"
                ? t("Common:OrganizationKeyConfirmTitle")
                : t("Common:OrganizationKeyPasswordTitle")}
        </ModalDialog.Header>
        <ModalDialog.Body>
          {isImpossible ? null : (
            <Text fontSize="12px" className={styles.secondary} dataTestId="organization_key_step">
              {mode === "create"
                ? t("Common:OrganizationKeyCreate")
                : t("Common:OrganizationKeyReplace")}
              {" \u00b7 "}
              {t("Common:KeySetupStep", { step: STEPS.indexOf(step) + 1, total: STEPS.length })}
            </Text>
          )}
          {isImpossible ? (
            <Text as="p">{t("Common:OrganizationKeyReplaceRefused")}</Text>
          ) : step === "words" ? (
            <div className={styles.dialogBody}>
              <Text as="p">{t("Common:OrganizationKeyWordsText")}</Text>
              <ol
                dir="ltr"
                className={phraseStyles.phraseBox}
                data-testid="organization_key_words"
              >
                {words.map((word, index) => (
                  <li key={index} className={phraseStyles.phraseWord}>
                    {word}
                  </li>
                ))}
              </ol>
              {current ? (
                <Text
                  fontSize="13px"
                  className={styles.fingerprint}
                  dataTestId="organization_key_draft_fingerprint"
                >
                  <FingerprintGroups fingerprint={current.fingerprint} />
                </Text>
              ) : null}
            </div>
          ) : step === "confirm" ? (
            <div className={styles.dialogBody}>
              <Text as="p">
                {t("Common:OrganizationKeyConfirmText", {
                  positions: positions.map((p) => p + 1).join(", "),
                })}
              </Text>
              {positions.map((position, index) => (
                <FieldContainer
                  key={position}
                  labelVisible
                  labelText={t("Common:OrganizationKeyConfirmWord", { position: position + 1 })}
                  isVertical
                  hasError={typedWrong}
                >
                  <TextInput
                    type={InputType.text}
                    value={typed[index] ?? ""}
                    hasError={typedWrong}
                    testId={`organization_key_confirm_word_${position + 1}`}
                    onChange={(e) => {
                      const next = typed.slice();
                      next[index] = e.target.value;
                      setTyped(next);
                    }}
                  />
                </FieldContainer>
              ))}
            </div>
          ) : (
            <div className={styles.dialogBody}>
              <Text as="p">{t("Common:OrganizationKeyPasswordText")}</Text>
              <FieldContainer
                labelVisible
                labelText={t("Common:Password")}
                labelFor={passwordId}
                isVertical
                hasError={passwordRefused}
                errorMessage={
                  refusal === "blocked"
                    ? t("Common:OrganizationKeyPasswordBlocked")
                    : t("Common:OrganizationKeyPasswordWrong")
                }
              >
                <PasswordInput
                  id={passwordId}
                  simpleView
                  isDisableTooltip
                  scale
                  inputValue={password}
                  hasError={passwordRefused}
                  isDisabled={isLoading}
                  testId="organization_key_password"
                  onChange={(_event, value) => setPassword(value ?? "")}
                />
              </FieldContainer>
            </div>
          )}
        </ModalDialog.Body>
        <ModalDialog.Footer>
          {isImpossible ? null : step === "words" ? (
            <Button
              primary
              size={ButtonSize.normal}
              scale
              label={t("Common:Next")}
              isDisabled={!current}
              testId="organization_key_words_next"
              onClick={() => setStep("confirm")}
            />
          ) : step === "confirm" ? (
            <>
              <Button
                primary
                size={ButtonSize.normal}
                scale
                label={t("Common:Next")}
                testId="organization_key_confirm_next"
                onClick={onConfirm}
              />
              <Button
                size={ButtonSize.normal}
                scale
                label={t("Common:Back")}
                testId="organization_key_confirm_back"
                onClick={() => setStep("words")}
              />
            </>
          ) : (
            <Button
              primary
              size={ButtonSize.normal}
              scale
              label={t("Common:OrganizationKeyRegister")}
              isDisabled={!password}
              isLoading={isLoading}
              testId="organization_key_register"
              onClick={onRegister}
            />
          )}
          <Button
            size={ButtonSize.normal}
            scale
            label={isImpossible ? t("Common:CloseButton") : t("Common:CancelButton")}
            testId="organization_key_cancel"
            onClick={onClose}
          />
        </ModalDialog.Footer>
      </ModalDialog>
      <UnsavedChangesDialog {...confirmation} confirmLabel={t("Common:CloseButton")} />
    </>
  );
});
