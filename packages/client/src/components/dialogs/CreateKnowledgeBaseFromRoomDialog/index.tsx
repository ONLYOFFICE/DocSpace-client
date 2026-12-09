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


import { useEffect, useRef, useState } from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Checkbox } from "@onlyoffice/apps-ui-kit/components/checkbox";
import { FieldContainer } from "@onlyoffice/apps-ui-kit/components/field-container";
import { Loader } from "@onlyoffice/apps-ui-kit/components/loader";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import {
  InputSize,
  InputType,
  TextInput,
} from "@onlyoffice/apps-ui-kit/components/text-input";
import type {
  TKnowledgeBaseSourceSummary,
  TRoom,
} from "@docspace/shared/api/rooms/types";
import type { TTranslation } from "@docspace/shared/types";
import { getConvertedSize } from "@docspace/shared/utils/common";
import { removeEmojiCharacters } from "@docspace/shared/utils";

import styles from "./CreateKnowledgeBaseFromRoomDialog.module.scss";

/** The longest name the server accepts for the new knowledge base. */
export const KNOWLEDGE_BASE_TITLE_MAX_LENGTH = 170;

const NAME_INPUT_ID = "create-knowledge-base-from-room-name";

export type CreateKnowledgeBaseFromRoomDialogProps = {
  room: Pick<TRoom, "id" | "title">;
  getSummary: (
    roomId: number,
    signal?: AbortSignal,
  ) => Promise<TKnowledgeBaseSourceSummary>;
  start: (
    room: Pick<TRoom, "id">,
    title: string,
    confirmProtected: boolean,
    t: TTranslation,
  ) => Promise<boolean>;
  onClose: () => void;
  /** The characters a room name may not hold. */
  folderFormValidation: RegExp;
};

const getErrorMessage = (error: unknown, fallback: string) => {
  const failed = error as {
    response?: { data?: { error?: { message?: string } } };
    message?: string;
  };

  return (
    failed?.response?.data?.error?.message || failed?.message || fallback
  );
};

/**
 * Asks before a knowledge base is made as a one-time copy of a room: shows
 * what will be copied and what is left out, takes the name of the base and,
 * for a protected room, an explicit confirmation. Nothing is created before
 * the user confirms. Spec: knowledge-base-from-room.
 */
export const CreateKnowledgeBaseFromRoomDialog = ({
  room,
  getSummary,
  start,
  onClose,
  folderFormValidation,
}: CreateKnowledgeBaseFromRoomDialogProps) => {
  const { t } = useTranslation(["Files", "Common"]);

  const [summary, setSummary] = useState<TKnowledgeBaseSourceSummary | null>(
    null,
  );
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [title, setTitle] = useState(room.title);
  const [isProtectionConfirmed, setIsProtectionConfirmed] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const isStartingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    getSummary(room.id, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setSummary(result);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        // The server's text when it gave one; the general one otherwise,
        // chosen at render so that this effect does not depend on `t`.
        setSummaryError(getErrorMessage(error, ""));
      });

    return () => controller.abort();
  }, [room.id, getSummary]);

  const isLoading = !summary && summaryError === null;
  const hasFiles = !!summary && summary.eligibleCount > 0;
  const hasWrongCharacter = new RegExp(folderFormValidation.source).test(
    title,
  );
  const isBlank = title.trim().length === 0;
  const needsConfirmation = hasFiles && summary.protected;

  const canConfirm =
    hasFiles &&
    !isBlank &&
    !hasWrongCharacter &&
    (!needsConfirmation || isProtectionConfirmed) &&
    !isStarting;

  const onChangeTitle = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(removeEmojiCharacters(e.target.value));
  };

  // The form's submit is the one way to confirm: the button is its submit
  // button and Enter in the name field submits it too. The ref keeps a
  // second submit out before the state of the first one is rendered.
  const onConfirm = async (e?: React.FormEvent) => {
    e?.preventDefault?.();

    if (!canConfirm || isStartingRef.current) return;

    isStartingRef.current = true;
    setIsStarting(true);

    try {
      await start(room, title, needsConfirmation && isProtectionConfirmed, t);
    } finally {
      onClose();
    }
  };

  const skipped = summary
    ? [
        {
          key: "format",
          count: summary.skipped.unsupportedFormat,
          text: t("Files:KnowledgeBaseFromRoomUnsupportedFormat", {
            count: summary.skipped.unsupportedFormat,
          }),
        },
        {
          key: "size",
          count: summary.skipped.tooLarge,
          text: t("Files:KnowledgeBaseFromRoomTooLarge", {
            count: summary.skipped.tooLarge,
          }),
        },
        {
          key: "access",
          count: summary.skipped.noAccess,
          text: t("Files:KnowledgeBaseFromRoomNoAccess", {
            count: summary.skipped.noAccess,
          }),
        },
      ].filter((reason) => reason.count > 0)
    : [];

  return (
    <ModalDialog
      visible
      withForm
      autoMaxHeight
      onClose={onClose}
      onSubmit={onConfirm}
      displayType={ModalDialogType.modal}
    >
      <ModalDialog.Header>{t("Common:CreateKnowledgeBase")}</ModalDialog.Header>
      <ModalDialog.Body>
        <div
          className={styles.content}
          data-testid="create-knowledge-base-from-room-dialog"
        >
          <Text>{t("Files:KnowledgeBaseFromRoomDescription")}</Text>

          <FieldContainer
            isVertical
            labelVisible
            labelText={t("Files:KnowledgeBaseFromRoomName")}
            hasError={hasWrongCharacter}
            errorMessage={t("Common:ContainsSpecCharacter")}
            className={styles.nameField}
          >
            <TextInput
              scale
              id={NAME_INPUT_ID}
              name="knowledge-base-name"
              type={InputType.text}
              size={InputSize.base}
              value={title}
              onChange={onChangeTitle}
              maxLength={KNOWLEDGE_BASE_TITLE_MAX_LENGTH}
              hasError={hasWrongCharacter}
              isDisabled={isStarting}
              isAutoFocussed
              aria-label={t("Files:KnowledgeBaseFromRoomName")}
              testId="create-knowledge-base-from-room-name"
            />
          </FieldContainer>

          {isLoading ? (
            <div
              className={styles.loader}
              data-testid="create-knowledge-base-from-room-loader"
            >
              <Loader size="20px" />
            </div>
          ) : null}

          {summaryError !== null ? (
            <Text
              className={styles.error}
              role="alert"
              data-testid="create-knowledge-base-from-room-error"
            >
              {summaryError || t("Common:UnexpectedError")}
            </Text>
          ) : null}

          {summary ? (
            <div
              className={styles.summary}
              data-testid="create-knowledge-base-from-room-summary"
            >
              {hasFiles ? (
                <Text fontWeight={600}>
                  {t("Files:KnowledgeBaseFromRoomFilesToCopy", {
                    count: summary.eligibleCount,
                    size: getConvertedSize(t, summary.eligibleSize),
                  })}
                </Text>
              ) : (
                <Text fontWeight={600}>
                  {t("Files:KnowledgeBaseFromRoomNothingToCopy")}
                </Text>
              )}

              {skipped.length ? (
                <>
                  <Text>{t("Files:KnowledgeBaseFromRoomLeftOut")}</Text>
                  <ul className={styles.reasons}>
                    {skipped.map((reason) => (
                      <li key={reason.key}>
                        <Text as="span">{reason.text}</Text>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          ) : null}

          {hasFiles ? (
            <Text
              className={styles.notice}
              data-testid="create-knowledge-base-from-room-credits"
            >
              {t("Files:KnowledgeBaseFromRoomCreditsWarning")}
            </Text>
          ) : null}

          {needsConfirmation ? (
            <div
              className={styles.protection}
              data-testid="create-knowledge-base-from-room-protection"
            >
              <Text>{t("Files:KnowledgeBaseFromRoomProtectedNotice")}</Text>
              <Checkbox
                label={t("Files:KnowledgeBaseFromRoomProtectedConfirm")}
                isChecked={isProtectionConfirmed}
                isDisabled={isStarting}
                onChange={() => setIsProtectionConfirmed((value) => !value)}
                dataTestId="create-knowledge-base-from-room-confirm-protected"
              />
            </div>
          ) : null}
        </div>
      </ModalDialog.Body>
      <ModalDialog.Footer>
        <Button
          scale
          primary
          type="submit"
          size={ButtonSize.normal}
          label={t("Common:Create")}
          isDisabled={!canConfirm}
          isLoading={isStarting}
          testId="create-knowledge-base-from-room-submit"
        />
        <Button
          scale
          size={ButtonSize.normal}
          label={t("Common:CancelButton")}
          isDisabled={isStarting}
          onClick={onClose}
          testId="create-knowledge-base-from-room-cancel"
        />
      </ModalDialog.Footer>
    </ModalDialog>
  );
};

export default inject(
  ({ dialogsStore, knowledgeBaseFromRoomStore, settingsStore }: TStore) => ({
    room: dialogsStore.createKnowledgeBaseFromRoomDialog.room,
    getSummary: knowledgeBaseFromRoomStore.getSummary,
    start: knowledgeBaseFromRoomStore.start,
    onClose: () => dialogsStore.setCreateKnowledgeBaseFromRoomDialog(false),
    folderFormValidation: settingsStore.folderFormValidation,
  }),
)(
  observer(
    CreateKnowledgeBaseFromRoomDialog as React.ComponentType<
      Partial<CreateKnowledgeBaseFromRoomDialogProps>
    >,
  ),
);
