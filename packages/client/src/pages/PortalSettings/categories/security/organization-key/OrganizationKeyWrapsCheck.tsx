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

import { getUserById } from "@docspace/shared/api/people";
import type { TUser } from "@docspace/shared/api/people/types";
import { RecoveryPhraseInputModal } from "@docspace/shared/dialogs/key-recovery";
import type { PublishedRecoveryKey } from "@docspace/shared/services/encryption/recovery-key";
import { InvalidRecoverySecretError } from "@docspace/shared/services/encryption/recovery-key-errors";
import {
  openRecoverySession,
  RecoverySessionKeyMismatchError,
  type RecoverySession,
} from "@docspace/shared/services/encryption/recovery-session";
import {
  deleteBadRecoveryWraps,
  hasVerifyPosition,
  recordCleanedCheck,
  verifyRecoveryWraps,
  type VerifyBadEntry,
  type VerifyProgress,
  type VerifyResult,
} from "@docspace/shared/services/private-room/recovery-key-verify";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { ModalDialog } from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";

import { useStores } from "SRC_DIR/store/useStore";

import styles from "./OrganizationKey.module.scss";
import { CallerPasswordDialog, useReportOpen } from "./OrganizationKeyCommon";
import { useKeyDialogCloseGuard } from "@docspace/shared/dialogs/key-dialog-close-guard";
import { KEY_DIALOG_DISPLAY_TYPE } from "@docspace/shared/dialogs/key-dialog-display";
import UnsavedChangesDialog from "@docspace/shared/dialogs/unsaved-changes-dialog";

// Spec: private-rooms/key-management, "Bad entries are deleted from the tab only after a separate confirmation"
const DeleteBadDialog = ({
  keyId,
  bad,
  onDeleted,
  onClose,
}: {
  keyId: string;
  bad: VerifyBadEntry[];
  onDeleted: (count: number, left: VerifyBadEntry[]) => Promise<void>;
  onClose: () => void;
}) => {
  const { t } = useTranslation(["Common"]);

  return (
    <CallerPasswordDialog
      title={t("Common:OrganizationKeyCheckWrapsDelete")}
      text={t("Common:OrganizationKeyCheckWrapsDeleteText", { count: bad.length })}
      label={t("Common:OrganizationKeyCheckWrapsDeletePassword")}
      submitLabel={t("Common:Delete")}
      testIds={{
        dialog: "organization_key_wraps_delete_dialog",
        field: "organization_key_wraps_delete_password",
        submit: "organization_key_wraps_delete_confirm",
        cancel: "organization_key_wraps_delete_cancel",
      }}
      onSubmit={async (passwordHash) => {
        const result = await deleteBadRecoveryWraps({ keyId, bad, passwordHash });
        // After a part was deleted the result says how many, and the rest is offered again.
        if (!result.deleted) {
          if (result.passwordBlocked) return "blocked";
          if (result.passwordRefused) return "refused";
        }
        await onDeleted(result.deleted, result.left);
        return null;
      }}
      onClose={onClose}
    />
  );
};

// Spec: private-rooms/key-management, "The files prepared for recovery are checked from the tab"
export const WrapsCheckDialog = ({
  published,
  userId,
  onVerified,
  onDeleted,
  onClose,
}: {
  published: PublishedRecoveryKey;
  userId: string;
  onVerified: (verifiedOn: string) => void;
  onDeleted: () => void;
  onClose: () => void;
}) => {
  const { t } = useTranslation(["Common"]);
  const titleId = useId();
  const [step, setStep] = useState<"words" | "run">("words");
  const [wordsError, setWordsError] = useState<string | null>(null);
  const [progress, setProgress] = useState<VerifyProgress | null>(null);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [inMemory, setInMemory] = useState(false);
  const [authors, setAuthors] = useState<Record<string, string>>({});
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleted, setDeleted] = useState<number | null>(null);
  const session = useRef<RecoverySession | null>(null);
  const unmounted = useRef(false);

  useEffect(
    () => () => {
      unmounted.current = true;
      session.current?.close();
    },
    [],
  );

  const onWords = async (words: string) => {
    setWordsError(null);
    let opened: RecoverySession;
    try {
      opened = await openRecoverySession(words, published);
    } catch (error) {
      if (error instanceof RecoverySessionKeyMismatchError)
        setWordsError(t("Common:RestoreAccessWrongWords"));
      else if (error instanceof InvalidRecoverySecretError)
        setWordsError(t("Common:InvalidRecoveryPhrase"));
      else toastr.error(error as Error);
      return;
    }
    if (unmounted.current) {
      opened.close();
      return;
    }
    session.current = opened;
    setInMemory(true);
    opened.onClose(() => setInMemory(false));
    setStep("run");
    let ended: VerifyResult;
    try {
      ended = await verifyRecoveryWraps({ session: opened, userId, onProgress: setProgress });
    } catch (error) {
      toastr.error(error as Error);
      return;
    } finally {
      opened.close();
    }
    setResult(ended);
    if (ended.verifiedOn) onVerified(ended.verifiedOn);
    Array.from(new Set(ended.bad.map((entry) => entry.makerId))).forEach((id) => {
      getUserById(id)
        .then((user: TUser) => setAuthors((known) => ({ ...known, [id]: Encoder.htmlDecode(user.displayName) })))
        .catch(() => {});
    });
  };

  // Spec: private-rooms/key-management, "A dialog of the organization key with something to lose asks before it closes"
  const { requestClose, confirmation } = useKeyDialogCloseGuard({
    visible: true,
    dirty: inMemory || !!result?.bad.length,
    onCancel: onClose,
  });

  if (step === "words")
    return (
      <RecoveryPhraseInputModal
        visible
        title={t("Common:OrganizationKeyCheckWraps")}
        hint={t("Common:OrganizationKeyCheckWrapsText")}
        error={wordsError}
        onSubmit={onWords}
        onCancel={onClose}
      />
    );

  const shown = result ?? progress;
  const byAuthor = new Map<string, number>();
  for (const entry of result?.bad ?? []) {
    byAuthor.set(entry.makerId, (byAuthor.get(entry.makerId) ?? 0) + 1);
  }
  const canDelete = !!result && !result.stopped && result.bad.length > 0;

  return (
    <>
      <ModalDialog
        visible
        onClose={requestClose}
        displayTypeDetailed={KEY_DIALOG_DISPLAY_TYPE}
        autoMaxHeight
        aria-labelledby={titleId}
        dataTestId="organization_key_wraps_check_dialog"
      >
        <ModalDialog.Header>
          <span id={titleId}>{t("Common:OrganizationKeyCheckWraps")}</span>
        </ModalDialog.Header>
        <ModalDialog.Body>
          <div className={styles.dialogBody}>
            {progress ? (
              <Text as="p" role="status" dataTestId="organization_key_wraps_progress">
                {t("Common:OrganizationKeyCheckWrapsProgress", {
                  done: progress.roomsDone,
                  total: progress.roomsTotal,
                })}
              </Text>
            ) : null}
            {inMemory ? (
              <Text as="p" role="status" dataTestId="organization_key_wraps_key_in_memory">
                {t("Common:RestoreAccessKeyInMemory")}
              </Text>
            ) : null}
            {result && shown ? (
              <div className={styles.summary} data-testid="organization_key_wraps_result">
                {result.stopped ? (
                  <Text as="p" dataTestId="organization_key_wraps_stopped">
                    {t("Common:OrganizationKeyRunStopped")}
                  </Text>
                ) : null}
                <Text>{t("Common:OrganizationKeyCheckWrapsGood", { count: shown.good })}</Text>
                <Text className={shown.bad.length ? styles.warning : undefined}>
                  {t("Common:OrganizationKeyCheckWrapsBad", { count: shown.bad.length })}
                </Text>
                <Text>
                  {t("Common:OrganizationKeyCheckWrapsUnchecked", { count: shown.unchecked })}
                </Text>
                {!result.complete && !result.stopped ? (
                  <Text as="p" dataTestId="organization_key_wraps_incomplete">
                    {t("Common:OrganizationKeyCheckWrapsIncomplete")}
                  </Text>
                ) : null}
                {result.complete && result.bad.length > 0 ? (
                  <Text as="p" dataTestId="organization_key_wraps_damaged">
                    {t("Common:OrganizationKeyCheckWrapsDamagedFound")}
                  </Text>
                ) : null}
                {result.timeNotSaved ? (
                  <Text as="p" className={styles.warning} dataTestId="organization_key_wraps_time_not_saved">
                    {t("Common:OrganizationKeyCheckWrapsTimeNotSaved")}
                  </Text>
                ) : null}
                {Array.from(byAuthor).map(([id, count]) => (
                  <Text as="p" key={id} dataTestId="organization_key_wraps_author">
                    {t("Common:OrganizationKeyCheckWrapsAuthor", {
                      userName: authors[id] ?? t("Common:Unknown"),
                      count,
                    })}
                  </Text>
                ))}
                {deleted !== null ? (
                  <Text as="p" role="status" dataTestId="organization_key_wraps_deleted">
                    {t("Common:OrganizationKeyCheckWrapsDeleted", { count: deleted })}
                  </Text>
                ) : null}
              </div>
            ) : null}
          </div>
        </ModalDialog.Body>
        <ModalDialog.Footer>
          <div className={styles.stackedButtons}>
            {canDelete ? (
              <Button
                primary
                size={ButtonSize.normal}
                scale
                label={t("Common:OrganizationKeyCheckWrapsDelete")}
                testId="organization_key_wraps_delete"
                onClick={() => setIsDeleting(true)}
              />
            ) : null}
            {inMemory ? (
              <Button
                size={ButtonSize.normal}
                scale
                label={t("Common:OrganizationKeyCheckWrapsStop")}
                testId="organization_key_wraps_stop"
                onClick={() => session.current?.close()}
              />
            ) : (
              <Button
                size={ButtonSize.normal}
                scale
                label={t("Common:CloseButton")}
                testId="organization_key_wraps_close"
                onClick={requestClose}
              />
            )}
          </div>
        </ModalDialog.Footer>
      </ModalDialog>
      {isDeleting && result ? (
        <DeleteBadDialog
          keyId={published.id}
          bad={result.bad}
          onDeleted={async (count, left) => {
            const recorded =
              result.end && left.length === 0 ? await recordCleanedCheck(userId, result.end) : {};
            setIsDeleting(false);
            setDeleted((before) => (before ?? 0) + count);
            setResult({ ...result, ...recorded, bad: left });
            if (recorded.verifiedOn) onVerified(recorded.verifiedOn);
            else onDeleted();
          }}
          onClose={() => setIsDeleting(false)}
        />
      ) : null}
      <UnsavedChangesDialog {...confirmation} confirmLabel={t("Common:CloseButton")} />
    </>
  );
};

export const OrganizationKeyWrapsCheck = observer(({
  published,
  verifiedOn,
  onChanged,
  onOpenChange,
}: {
  published: PublishedRecoveryKey;
  verifiedOn?: string;
  /** Entries were deleted or a full check was recorded: the numbers are others now. */
  onChanged: () => void;
  onOpenChange?: (isOpen: boolean) => void;
}) => {
  const { t, i18n } = useTranslation(["Common"]);
  const { userStore } = useStores();
  const userId = userStore.user?.id;
  const [isOpen, setIsOpen] = useState(false);
  useReportOpen(isOpen, onOpenChange);
  const [lastVerified, setLastVerified] = useState(verifiedOn);

  useEffect(() => setLastVerified(verifiedOn), [verifiedOn]);

  if (!userId) return null;
  const interrupted = !isOpen && hasVerifyPosition(userId, published.id);

  return (
    <div className={styles.actions} data-testid="organization_key_wraps">
      <Button
        size={ButtonSize.small}
        label={t("Common:OrganizationKeyCheckWraps")}
        scale={false}
        testId="organization_key_wraps_check"
        onClick={() => setIsOpen(true)}
      />
      {lastVerified ? (
        <Text
          fontSize="12px"
          className={styles.secondary}
          dataTestId="organization_key_wraps_verified"
        >
          {t("Common:OrganizationKeyCheckWrapsVerified", {
            date: getCorrectDate(i18n.language, lastVerified),
          })}
        </Text>
      ) : null}
      {interrupted ? (
        <Text
          fontSize="12px"
          className={styles.warning}
          dataTestId="organization_key_wraps_interrupted"
        >
          {t("Common:OrganizationKeyCheckWrapsInterrupted")}
        </Text>
      ) : null}
      {isOpen ? (
        <WrapsCheckDialog
          published={published}
          userId={userId}
          onVerified={(time) => {
            setLastVerified(time);
            onChanged();
          }}
          onDeleted={onChanged}
          onClose={() => setIsOpen(false)}
        />
      ) : null}
    </div>
  );
});
