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

import {
  confirmRecoveryWords,
  generateRecoveryKey,
  registerRecoveryKey,
  replaceRecoveryKey,
  type RecoveryKeyDraft,
} from "@docspace/shared/services/encryption/recovery-key";
import {
  answerOf,
  PortalHasAnotherRecoveryKeyError,
  RecoveryKeyPasswordBlockedError,
  RecoveryKeyPasswordRefusedError,
} from "@docspace/shared/services/encryption/recovery-key-errors";
import { createPasswordHash } from "@docspace/shared/utils/common";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { FieldContainer } from "@onlyoffice/apps-ui-kit/components/field-container";
import { ModalDialog } from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { RadioButtonGroup } from "@onlyoffice/apps-ui-kit/components/radio-button-group";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { PasswordInput } from "@onlyoffice/apps-ui-kit/components/password-input";
import { InputType, TextInput } from "@onlyoffice/apps-ui-kit/components/text-input";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { FingerprintGroups } from "SRC_DIR/pages/Profile/Section/Body/sub-components/keys-management/FingerprintGroups";
import { useStores } from "SRC_DIR/store/useStore";

import phraseStyles from "@docspace/shared/dialogs/key-generation/RecoveryPhraseDisplayModal.module.scss";

import styles from "./OrganizationKey.module.scss";
import { useKeyDialogCloseGuard } from "@docspace/shared/dialogs/key-dialog-close-guard";
import { KeyDialogAnnouncement } from "@docspace/shared/dialogs/key-dialog-announcement";
import { submitOnEnter } from "@docspace/shared/dialogs/key-dialog-keys";
import { KEY_DIALOG_DISPLAY_TYPE } from "@docspace/shared/dialogs/key-dialog-display";
import { useRefocusAfterFailure } from "@docspace/shared/dialogs/key-dialog-refocus";
import UnsavedChangesDialog from "@docspace/shared/dialogs/unsaved-changes-dialog";

type Step = "reason" | "words" | "confirm" | "password";
type Reason = "ordinary" | "exposed";
const STEPS: Record<"create" | "replace", Step[]> = {
  create: ["words", "confirm", "password"],
  replace: ["reason", "words", "confirm", "password"],
};

// Spec: private-rooms/key-management, "The organization key is created in three steps with the caller's password"
// Spec: private-rooms/key-management, "The change asks whether the words may be known to others"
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
  const [step, setStep] = useState<Step>(STEPS[mode][0]);
  const titleId = useId();
  const passwordId = useId();
  const wordId = useId();
  const [typed, setTyped] = useState<string[]>([]);
  const [typedWrong, setTypedWrong] = useState(false);
  const [password, setPassword] = useState("");
  const [refusal, setRefusal] = useState<"refused" | "blocked" | null>(null);
  const passwordRefused = refusal !== null;
  const [isLoading, setIsLoading] = useState(false);
  const refusalText =
    refusal === "blocked"
      ? t("Common:OrganizationKeyPasswordBlocked")
      : t("Common:OrganizationKeyPasswordWrong");
  useRefocusAfterFailure(passwordId, passwordRefused && !isLoading);
  useRefocusAfterFailure(`${wordId}-0`, typedWrong);
  const [reason, setReason] = useState<Reason | null>(null);
  const [isSettingsRead, setIsSettingsRead] = useState(false);

  const alive = useRef(true);
  const makeWords = async () => {
    let made: RecoveryKeyDraft;
    try {
      made = await generateRecoveryKey();
    } catch (error) {
      if (!alive.current) return;
      toastr.error(error as Error);
      onClose();
      return;
    }
    if (!alive.current) return;
    draft.current = made;
    setWords(made.words.split(" "));
    setTyped(made.positions.map(() => ""));
  };

  useEffect(() => {
    alive.current = true;
    filesSettingsStore.refreshRecoveryKey().then(() => {
      if (!alive.current) return;
      setIsSettingsRead(true);
      if (mode !== "create") return;
      if (filesSettingsStore.recoveryKey) onCreatedByOther();
      else makeWords();
    });
    return () => {
      alive.current = false;
      draft.current = null;
    };
  }, []);

  // One refusal closes the panel, whichever way it was learned.
  const isRefused = useRef(false);
  const refuse = (text: string) => {
    if (isRefused.current) return;
    isRefused.current = true;
    toastr.error(text);
    onClose();
  };
  const onCreatedByOther = () => refuse(t("Common:OrganizationKeyCreatedByOther"));
  const onStateChanged = () => refuse(t("Common:OrganizationKeyStateChanged"));

  // The own key may be announced before its registration is answered.
  const activeFingerprint = filesSettingsStore.activeRecoveryKey?.fingerprint;
  useEffect(() => {
    if (mode !== "create" || isLoading || !activeFingerprint) return;
    if (activeFingerprint !== draft.current?.fingerprint) onCreatedByOther();
  }, [activeFingerprint, isLoading]);

  // Spec: private-rooms/key-management, "The tab of the organization key stays open while the key changes elsewhere"
  const { recoveryKey } = filesSettingsStore;
  const openedFor = useRef(recoveryKey?.id);
  const isSent = useRef(false);
  const isChangeOpen = !!recoveryKey?.formerKey;
  const isKeyLeft = recoveryKey?.id === openedFor.current && recoveryKey?.state === "active";
  useEffect(() => {
    if (mode !== "replace" || isLoading || (isKeyLeft && !isChangeOpen)) return;
    // The own key, or one that may be the own until its fingerprint is ready.
    const isOwn = activeFingerprint
      ? activeFingerprint === draft.current?.fingerprint
      : isSent.current && recoveryKey?.state === "active";
    if (!isOwn) onStateChanged();
  }, [isKeyLeft, isChangeOpen, recoveryKey?.state, activeFingerprint, isLoading]);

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
    isSent.current = true;
    try {
      const passwordHash = createPasswordHash(password, settingsStore.hashSettings!);
      setPassword("");
      if (mode === "create") await registerRecoveryKey(current, passwordHash);
      else
        await replaceRecoveryKey(openedFor.current!, current, passwordHash, reason === "exposed");
      await filesSettingsStore.refreshRecoveryKey();
      toastr.success(t("Common:OrganizationKeyCreated"));
      onClose();
    } catch (error) {
      if (error instanceof RecoveryKeyPasswordBlockedError) {
        setRefusal("blocked");
      } else if (error instanceof RecoveryKeyPasswordRefusedError) {
        setRefusal("refused");
      } else if (
        error instanceof PortalHasAnotherRecoveryKeyError ||
        answerOf(error)?.status === 409 ||
        // Nothing is left to replace.
        (mode === "replace" && answerOf(error)?.status === 404)
      ) {
        await filesSettingsStore.refreshRecoveryKey();
        if (mode === "create") onCreatedByOther();
        else onStateChanged();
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
        isLarge
        aria-labelledby={titleId}
        dataTestId="organization_key_create_panel"
      >
        <ModalDialog.Header>
          <span id={titleId}>
            {step === "reason"
              ? t("Common:OrganizationKeyReplace")
              : step === "words"
                ? t("Common:OrganizationKeyWordsTitle")
                : step === "confirm"
                  ? t("Common:OrganizationKeyConfirmTitle")
                  : t("Common:OrganizationKeyPasswordTitle")}
          </span>
        </ModalDialog.Header>
        <ModalDialog.Body>
          <div className={styles.dialogBody}>
            <Text fontSize="12px" className={styles.secondary} dataTestId="organization_key_step">
              {mode === "create"
                ? t("Common:OrganizationKeyCreate")
                : t("Common:OrganizationKeyReplace")}
              {" \u00b7 "}
              {t("Common:KeySetupStep", {
                step: STEPS[mode].indexOf(step) + 1,
                total: STEPS[mode].length,
              })}
            </Text>
            {step === "reason" ? (
              <div className={styles.dialogBody}>
                <Text as="p">{t("Common:OrganizationKeyReplaceText")}</Text>
                <RadioButtonGroup
                  className={styles.reasons}
                  orientation="vertical"
                  spacing="8px"
                  name="organization_key_reason"
                  aria-label={t("Common:OrganizationKeyReplace")}
                  dataTestId="organization_key_reason"
                  selected={reason ?? undefined}
                  options={[
                    {
                      value: "ordinary",
                      label: t("Common:OrganizationKeyReplaceOrdinary"),
                      dataTestId: "organization_key_reason_ordinary",
                    },
                    {
                      value: "exposed",
                      label: (
                        <>
                          {t("Common:OrganizationKeyReplaceExposed")}
                          <span className={styles.reasonHint}>
                            {t("Common:OrganizationKeyReplaceExposedText")}
                          </span>
                        </>
                      ),
                      dataTestId: "organization_key_reason_exposed",
                    },
                  ]}
                  onClick={(e) => setReason(e.target.value as Reason)}
                />
              </div>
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
                    labelFor={`${wordId}-${index}`}
                    isVertical
                    hasError={typedWrong}
                    errorMessage={
                      index === positions.length - 1
                        ? t("Common:OrganizationKeyConfirmWrong")
                        : undefined
                    }
                    errorMessageWidth="100%"
                  >
                    <TextInput
                      id={`${wordId}-${index}`}
                      autoComplete="off"
                      spellCheck={false}
                      type={InputType.text}
                      value={typed[index] ?? ""}
                      hasError={typedWrong}
                      testId={`organization_key_confirm_word_${position + 1}`}
                      onKeyDown={submitOnEnter(onConfirm, true)}
                      onChange={(e) => {
                        const next = typed.slice();
                        next[index] = e.target.value;
                        setTyped(next);
                        setTypedWrong(false);
                      }}
                    />
                  </FieldContainer>
                ))}
                <KeyDialogAnnouncement
                  text={typedWrong ? t("Common:OrganizationKeyConfirmWrong") : ""}
                />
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
                  errorMessage={refusalText}
                  errorMessageWidth="100%"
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
                    onKeyDown={submitOnEnter(onRegister, !!password && !isLoading)}
                    onChange={(_event, value) => {
                      setPassword(value ?? "");
                      setRefusal(null);
                    }}
                  />
                </FieldContainer>
                <KeyDialogAnnouncement text={passwordRefused ? refusalText : ""} />
              </div>
            )}
          </div>
        </ModalDialog.Body>
        <ModalDialog.Footer>
          {step === "reason" ? (
            <Button
              primary
              size={ButtonSize.normal}
              scale
              label={t("Common:Next")}
              isDisabled={!reason || !isSettingsRead || isChangeOpen}
              testId="organization_key_reason_next"
              onClick={() => {
                setStep("words");
                if (!current) makeWords();
              }}
            />
          ) : step === "words" ? (
            <>
              <Button
                primary
                size={ButtonSize.normal}
                scale
                label={t("Common:Next")}
                isDisabled={!current}
                testId="organization_key_words_next"
                onClick={() => setStep("confirm")}
              />
              {mode === "replace" ? (
                <Button
                  size={ButtonSize.normal}
                  scale
                  label={t("Common:Back")}
                  testId="organization_key_words_back"
                  onClick={() => setStep("reason")}
                />
              ) : null}
            </>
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
            label={t("Common:CancelButton")}
            isDisabled={isLoading}
            testId="organization_key_cancel"
            onClick={requestClose}
          />
        </ModalDialog.Footer>
      </ModalDialog>
      <UnsavedChangesDialog {...confirmation} confirmLabel={t("Common:CloseButton")} />
    </>
  );
});
