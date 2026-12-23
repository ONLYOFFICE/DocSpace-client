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

import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { TRecoveryKey } from "@docspace/shared/api/files/types";
import { useKeyDialogCloseGuard } from "@docspace/shared/dialogs/key-dialog-close-guard";
import { KEY_DIALOG_DISPLAY_TYPE } from "@docspace/shared/dialogs/key-dialog-display";
import { RecoveryPhraseInputModal } from "@docspace/shared/dialogs/key-recovery";
import UnsavedChangesDialog from "@docspace/shared/dialogs/unsaved-changes-dialog";
import {
  openRecoverySession,
  RecoverySessionKeyMismatchError,
  type RecoverySession,
} from "@docspace/shared/services/encryption/recovery-session";
import type { PublishedRecoveryKey } from "@docspace/shared/services/encryption/recovery-key";
import { InvalidRecoverySecretError } from "@docspace/shared/services/encryption/recovery-key-errors";
import {
  carryOverFiles,
  type CarryProgress,
  type CarryResult,
} from "@docspace/shared/services/private-room/recovery-key-carry";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { ModalDialog } from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";

import { FingerprintGroups } from "SRC_DIR/pages/Profile/Section/Body/sub-components/keys-management/FingerprintGroups";

import styles from "./OrganizationKey.module.scss";
import { usePeople } from "./OrganizationKeyCommon";

// Spec: private-rooms/key-management, "Files are carried over from the tab"
export const OrganizationKeyCarryOver = ({
  formerKey,
  formerFingerprint,
  currentKey,
  userId,
  onClose,
}: {
  formerKey: NonNullable<TRecoveryKey["formerKey"]>;
  formerFingerprint: string | null;
  currentKey: PublishedRecoveryKey & { fingerprint: string };
  userId: string;
  onClose: () => void;
}) => {
  const { t } = useTranslation(["Common"]);
  const titleId = useId();
  const [step, setStep] = useState<"former" | "current" | "run">("former");
  const [wordsError, setWordsError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [progress, setProgress] = useState<CarryProgress | null>(null);
  const [result, setResult] = useState<CarryResult | null>(null);
  const [inMemory, setInMemory] = useState(false);
  const [authors, loadAuthors] = usePeople();
  const session = useRef<RecoverySession | null>(null);
  const unmounted = useRef(false);

  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      session.current?.close();
    };
  }, []);

  const showWordsError = (error: unknown) => {
    if (error instanceof RecoverySessionKeyMismatchError)
      setWordsError(
        step === "former"
          ? t("Common:OrganizationKeyCarryOverWrongFormerWords")
          : t("Common:RestoreAccessWrongWords"),
      );
    else if (error instanceof InvalidRecoverySecretError)
      setWordsError(t("Common:InvalidRecoveryPhrase"));
    else return false;
    return true;
  };

  const onFormerWords = async (words: string) => {
    setWordsError(null);
    try {
      const opened = await openRecoverySession(words, formerKey);
      if (unmounted.current) {
        opened.close();
        return;
      }
      session.current = opened;
      setInMemory(true);
      opened.onClose(() => setInMemory(false));
      setStep("current");
    } catch (error) {
      if (!showWordsError(error)) toastr.error(error as Error);
    }
  };

  const onCurrentWords = async (words: string) => {
    if (!session.current) return;
    setWordsError(null);
    setIsChecking(true);
    try {
      const ended = await carryOverFiles({
        session: session.current,
        currentWords: words,
        currentKey,
        userId,
        onStart: () => setStep("run"),
        onProgress: setProgress,
      });
      setResult(ended);
      setStep("run");
      loadAuthors(ended.bad.map((entry) => entry.makerId));
    } catch (error) {
      if (unmounted.current || showWordsError(error)) return;
      toastr.error(error as Error);
      onClose();
    } finally {
      setIsChecking(false);
    }
  };

  // Spec: private-rooms/key-management, "A dialog of the organization key with something to lose asks before it closes"
  const { requestClose, confirmation } = useKeyDialogCloseGuard({
    visible: true,
    dirty: inMemory || !!result?.bad.length,
    onCancel: onClose,
  });

  if (step !== "run") {
    const isFormer = step === "former";
    const fingerprint = isFormer ? formerFingerprint : currentKey.fingerprint;
    return (
      <RecoveryPhraseInputModal
        key={step}
        visible
        title={t("Common:OrganizationKeyCarryOver")}
        hint={
          isFormer
            ? t("Common:OrganizationKeyCarryOverFormerWords")
            : t("Common:OrganizationKeyCarryOverNewWords")
        }
        error={wordsError}
        isLoading={isChecking}
        asksBeforeCancel={!isFormer}
        onSubmit={isFormer ? onFormerWords : onCurrentWords}
        onCancel={onClose}
      >
        {fingerprint ? (
          <Text className={styles.fingerprint} dataTestId="organization_key_carry_fingerprint">
            <FingerprintGroups fingerprint={fingerprint} />
          </Text>
        ) : null}
        {isFormer ? (
          <Text className={styles.secondary} dataTestId="organization_key_carry_lost">
            {t("Common:OrganizationKeyCarryOverLost")}
          </Text>
        ) : null}
      </RecoveryPhraseInputModal>
    );
  }

  const byAuthor = new Map<string, number>();
  for (const { makerId } of result?.bad ?? []) {
    byAuthor.set(makerId, (byAuthor.get(makerId) ?? 0) + 1);
  }

  return (
    <>
      <ModalDialog
        visible
        onClose={requestClose}
        displayTypeDetailed={KEY_DIALOG_DISPLAY_TYPE}
        autoMaxHeight
        aria-labelledby={titleId}
        dataTestId="organization_key_carry_dialog"
      >
        <ModalDialog.Header>
          <span id={titleId}>{t("Common:OrganizationKeyCarryOver")}</span>
        </ModalDialog.Header>
        <ModalDialog.Body>
          <div className={styles.dialogBody}>
            {progress ? (
              <Text as="p" role="status" dataTestId="organization_key_carry_progress">
                {t("Common:OrganizationKeyCarryOverProgress", {
                  done: progress.roomsDone,
                  total: progress.roomsTotal,
                })}
              </Text>
            ) : null}
            {inMemory ? (
              <Text as="p" role="status" dataTestId="organization_key_carry_key_in_memory">
                {t("Common:RestoreAccessKeyInMemory")}
              </Text>
            ) : null}
            {result ? (
              <div className={styles.summary} data-testid="organization_key_carry_result">
                {result.keyChanged ? (
                  <Text className={styles.warning}>{t("Common:OrganizationKeyStateChanged")}</Text>
                ) : null}
                {result.stopped ? (
                  <Text as="p" dataTestId="organization_key_carry_stopped">
                    {t("Common:OrganizationKeyRunStopped")}
                  </Text>
                ) : null}
                <Text>{t("Common:OrganizationKeyCarryOverDone", { count: result.carried })}</Text>
                <Text className={result.bad.length ? styles.warning : undefined}>
                  {t("Common:OrganizationKeyCheckWrapsBad", { count: result.bad.length })}
                </Text>
                <Text>
                  {t("Common:OrganizationKeyCheckWrapsUnchecked", { count: result.unchecked })}
                </Text>
                {Array.from(byAuthor).map(([id, count]) => (
                  <Text as="p" key={id} dataTestId="organization_key_carry_author">
                    {t("Common:OrganizationKeyCheckWrapsAuthor", {
                      userName: authors[id]
                        ? Encoder.htmlDecode(authors[id].displayName)
                        : t("Common:Unknown"),
                      count,
                    })}
                  </Text>
                ))}
                {result.unfinished.length ? (
                  <Text as="p" dataTestId="organization_key_carry_unfinished">
                    {t("Common:RestoreAccessRoomsLeft", {
                      rooms: result.unfinished.map((room) => room.title).join(", "),
                    })}
                  </Text>
                ) : null}
              </div>
            ) : null}
          </div>
        </ModalDialog.Body>
        <ModalDialog.Footer>
          {inMemory ? (
            <Button
              size={ButtonSize.normal}
              scale
              label={t("Common:OrganizationKeyCarryOverStop")}
              testId="organization_key_carry_stop"
              onClick={() => session.current?.close()}
            />
          ) : (
            <Button
              size={ButtonSize.normal}
              scale
              label={t("Common:CloseButton")}
              testId="organization_key_carry_close"
              onClick={requestClose}
            />
          )}
        </ModalDialog.Footer>
      </ModalDialog>
      <UnsavedChangesDialog {...confirmation} confirmLabel={t("Common:CloseButton")} />
    </>
  );
};
