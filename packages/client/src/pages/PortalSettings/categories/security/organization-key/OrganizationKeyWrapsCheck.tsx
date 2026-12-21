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
import {
  openRecoverySession,
  RecoverySessionKeyMismatchError,
  type RecoverySession,
} from "@docspace/shared/services/encryption/recovery-session";
import {
  deleteBadRecoveryWraps,
  verifyPositionName,
  verifyRecoveryWraps,
  type VerifyBadEntry,
  type VerifyProgress,
  type VerifyResult,
} from "@docspace/shared/services/private-room/recovery-key-verify";
import { createPasswordHash } from "@docspace/shared/utils/common";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { FieldContainer } from "@onlyoffice/apps-ui-kit/components/field-container";
import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { InputType, TextInput } from "@onlyoffice/apps-ui-kit/components/text-input";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";

import { useStores } from "SRC_DIR/store/useStore";

import styles from "./OrganizationKey.module.scss";

const hasPositionFor = (userId: string, keyId: string) => {
  try {
    const saved = JSON.parse(localStorage.getItem(verifyPositionName(userId)) ?? "null");
    return saved?.keyId === keyId;
  } catch {
    return false;
  }
};

// Spec: private-rooms/key-management, "Bad entries are deleted from the tab only after a separate confirmation"
const DeleteBadDialog = ({
  bad,
  onDeleted,
  onClose,
}: {
  bad: VerifyBadEntry[];
  onDeleted: (count: number, left: VerifyBadEntry[]) => void;
  onClose: () => void;
}) => {
  const { t } = useTranslation(["Common"]);
  const { settingsStore } = useStores();
  const [password, setPassword] = useState("");
  const [refusal, setRefusal] = useState<"refused" | "blocked" | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const titleId = useId();
  const refused = refusal !== null;

  const onSubmit = async () => {
    if (!password || isLoading) return;
    setIsLoading(true);
    setRefusal(null);
    const passwordHash = createPasswordHash(password, settingsStore.hashSettings!);
    setPassword("");
    const result = await deleteBadRecoveryWraps({ bad, passwordHash });
    setIsLoading(false);
    if (result.passwordBlocked) setRefusal("blocked");
    else if (result.passwordRefused) setRefusal("refused");
    else onDeleted(result.deleted, result.left);
  };

  return (
    <ModalDialog
      visible
      onClose={onClose}
      displayType={ModalDialogType.modal}
      autoMaxHeight
      aria-labelledby={titleId}
      dataTestId="organization_key_wraps_delete_dialog"
    >
      <ModalDialog.Header>
        <span id={titleId}>{t("Common:OrganizationKeyCheckWrapsDelete")}</span>
      </ModalDialog.Header>
      <ModalDialog.Body>
        <div className={styles.container}>
          <Text as="p">
            {t("Common:OrganizationKeyCheckWrapsDeleteText", { count: bad.length })}
          </Text>
          <FieldContainer
            labelVisible
            labelText={t("Common:OrganizationKeyCheckWrapsDeletePassword")}
            labelFor="organizationKeyWrapsDeletePassword"
            isVertical
            hasError={refused}
            errorMessage={
              refusal === "blocked"
                ? t("Common:OrganizationKeyPasswordBlocked")
                : t("Common:OrganizationKeyPasswordRefused")
            }
          >
            <TextInput
              id="organizationKeyWrapsDeletePassword"
              type={InputType.password}
              value={password}
              hasError={refused}
              isDisabled={isLoading}
              isAutoFocussed
              testId="organization_key_wraps_delete_password"
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void onSubmit();
                }
              }}
            />
          </FieldContainer>
        </div>
      </ModalDialog.Body>
      <ModalDialog.Footer>
        <Button
          primary
          size={ButtonSize.normal}
          label={t("Common:Delete")}
          isDisabled={!password}
          isLoading={isLoading}
          testId="organization_key_wraps_delete_confirm"
          onClick={onSubmit}
        />
        <Button
          size={ButtonSize.normal}
          label={t("Common:CancelButton")}
          testId="organization_key_wraps_delete_cancel"
          onClick={onClose}
        />
      </ModalDialog.Footer>
    </ModalDialog>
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
    let opened: RecoverySession;
    try {
      opened = await openRecoverySession(words, published);
    } catch (error) {
      setWordsError(
        error instanceof RecoverySessionKeyMismatchError
          ? t("Common:RestoreAccessWrongWords")
          : t("Common:InvalidRecoveryPhrase"),
      );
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
        .then((user: TUser) => setAuthors((known) => ({ ...known, [id]: user.displayName })))
        .catch(() => {});
    });
  };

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
        onClose={onClose}
        displayType={ModalDialogType.modal}
        autoMaxHeight
        dataTestId="organization_key_wraps_check_dialog"
      >
        <ModalDialog.Header>{t("Common:OrganizationKeyCheckWraps")}</ModalDialog.Header>
        <ModalDialog.Body>
          {progress ? (
            <Text as="p" dataTestId="organization_key_wraps_progress">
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
            <div data-testid="organization_key_wraps_result">
              <Text as="p">{t("Common:OrganizationKeyCheckWrapsGood", { count: shown.good })}</Text>
              <Text as="p">
                {t("Common:OrganizationKeyCheckWrapsBad", { count: shown.bad.length })}
              </Text>
              <Text as="p">
                {t("Common:OrganizationKeyCheckWrapsUnchecked", { count: shown.unchecked })}
              </Text>
              {!result.complete && !result.stopped ? (
                <Text as="p" dataTestId="organization_key_wraps_incomplete">
                  {t("Common:OrganizationKeyCheckWrapsIncomplete")}
                </Text>
              ) : null}
              {Array.from(byAuthor).map(([id, count]) => (
                <Text as="p" key={id} dataTestId="organization_key_wraps_author">
                  {t("Common:OrganizationKeyCheckWrapsAuthor", {
                    userName: authors[id] ?? id,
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
        </ModalDialog.Body>
        <ModalDialog.Footer>
          {canDelete ? (
            <Button
              primary
              size={ButtonSize.normal}
              label={t("Common:OrganizationKeyCheckWrapsDelete")}
              testId="organization_key_wraps_delete"
              onClick={() => setIsDeleting(true)}
            />
          ) : null}
          {inMemory ? (
            <Button
              size={ButtonSize.normal}
              label={t("Common:OrganizationKeyCheckWrapsStop")}
              testId="organization_key_wraps_stop"
              onClick={() => session.current?.close()}
            />
          ) : (
            <Button
              size={ButtonSize.normal}
              label={t("Common:CloseButton")}
              testId="organization_key_wraps_close"
              onClick={onClose}
            />
          )}
        </ModalDialog.Footer>
      </ModalDialog>
      {isDeleting && result ? (
        <DeleteBadDialog
          bad={result.bad}
          onDeleted={(count, left) => {
            setIsDeleting(false);
            setDeleted((before) => (before ?? 0) + count);
            setResult({ ...result, bad: left });
            onDeleted();
          }}
          onClose={() => setIsDeleting(false)}
        />
      ) : null}
    </>
  );
};

export const OrganizationKeyWrapsCheck = observer(({
  verifiedOn,
  onDeleted,
}: {
  verifiedOn?: string;
  onDeleted: () => void;
}) => {
  const { t, i18n } = useTranslation(["Common"]);
  const { filesSettingsStore, userStore } = useStores();
  const published = filesSettingsStore.activeRecoveryKey;
  const userId = userStore.user?.id;
  const [isOpen, setIsOpen] = useState(false);
  const [lastVerified, setLastVerified] = useState(verifiedOn);

  useEffect(() => setLastVerified(verifiedOn), [verifiedOn]);

  if (!published || !userId) return null;
  const interrupted = !isOpen && hasPositionFor(userId, published.id);

  return (
    <div className={styles.container} data-testid="organization_key_wraps">
      {lastVerified ? (
        <Text as="p" dataTestId="organization_key_wraps_verified">
          {t("Common:OrganizationKeyCheckWrapsVerified", {
            date: getCorrectDate(i18n.language, lastVerified),
          })}
        </Text>
      ) : null}
      {interrupted ? (
        <Text as="p" dataTestId="organization_key_wraps_interrupted">
          {t("Common:OrganizationKeyCheckWrapsInterrupted")}
        </Text>
      ) : null}
      <div>
        <Button
          size={ButtonSize.small}
          label={t("Common:OrganizationKeyCheckWraps")}
          scale={false}
          testId="organization_key_wraps_check"
          onClick={() => setIsOpen(true)}
        />
      </div>
      {isOpen ? (
        <WrapsCheckDialog
          published={published}
          userId={userId}
          onVerified={setLastVerified}
          onDeleted={onDeleted}
          onClose={() => setIsOpen(false)}
        />
      ) : null}
    </div>
  );
});
