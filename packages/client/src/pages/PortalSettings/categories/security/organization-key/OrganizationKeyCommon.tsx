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

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { observer } from "mobx-react";

import { getUserById } from "@docspace/shared/api/people";
import Filter from "@docspace/shared/api/people/filter";
import type { TUser } from "@docspace/shared/api/people/types";
import { EmployeeStatus, type EmployeeType } from "@docspace/shared/enums";
import { createPasswordHash } from "@docspace/shared/utils/common";
import { Avatar, AvatarRole, AvatarSize } from "@onlyoffice/apps-ui-kit/components/avatar";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { FieldContainer } from "@onlyoffice/apps-ui-kit/components/field-container";
import { ModalDialog } from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Portal } from "@onlyoffice/apps-ui-kit/components/portal";
import { RectangleSkeleton } from "@onlyoffice/apps-ui-kit/components/rectangle";
import type { TSelectorItem } from "@onlyoffice/apps-ui-kit/components/selector";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { PasswordInput } from "@onlyoffice/apps-ui-kit/components/password-input";
import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";
import PeopleSelector from "@onlyoffice/apps-ui-kit/selectors/People";
import type { PeopleFilter } from "@onlyoffice/apps-ui-kit/selectors/People/PeopleSelector.types";

import { useStores } from "SRC_DIR/store/useStore";

import styles from "./OrganizationKey.module.scss";
import { KeyDialogAnnouncement } from "@docspace/shared/dialogs/key-dialog-announcement";
import { useKeyDialogCloseGuard } from "@docspace/shared/dialogs/key-dialog-close-guard";
import { answerOf } from "@docspace/shared/services/encryption/recovery-key-errors";
import { KEY_DIALOG_DISPLAY_TYPE } from "@docspace/shared/dialogs/key-dialog-display";
import { useRefocusAfterFailure } from "@docspace/shared/dialogs/key-dialog-refocus";

/**
 * Profiles by id, each asked for once. One that could not be read is asked for
 * again with the next list, unless the person was removed and has none, and is
 * `null` until then; the third value reads one at once and reports the error.
 */
export const usePeople = () => {
  const [people, setPeople] = useState<Record<string, TUser | null>>({});
  const asked = useRef(new Set<string>());
  const loadPerson = useCallback(async (id: string): Promise<TUser> => {
    const user: TUser = await getUserById(id);
    setPeople((known) => ({ ...known, [id]: user }));
    return user;
  }, []);
  const loadPeople = useCallback((ids: string[]) => {
    ids.forEach((id) => {
      if (asked.current.has(id)) return;
      asked.current.add(id);
      loadPerson(id).catch((error) => {
        if (answerOf(error)?.status !== 404) asked.current.delete(id);
        setPeople((known) => ({ ...known, [id]: known[id] ?? null }));
      });
    });
  }, [loadPerson]);
  return [people, loadPeople, loadPerson] as const;
};

/** What a section of the tab is given, kept as it was while a dialog of the section is open. */
export const useHeldWhileOpen = <T,>(value: T) => {
  const [isOpen, setIsOpen] = useState(false);
  const held = useRef(value);
  if (!isOpen) held.current = value;
  return [held.current, setIsOpen] as const;
};

/** Tells the tab whether a dialog of the section is open. */
export const useReportOpen = (isOpen: boolean, onOpenChange?: (isOpen: boolean) => void) => {
  useEffect(() => {
    onOpenChange?.(isOpen);
  }, [isOpen, onOpenChange]);
};

/** A person on the tab: avatar, name and a secondary line; a placeholder while the profile loads. */
export const PersonCell = ({
  user,
  note,
  isLoading,
}: {
  user?: Pick<TUser, "displayName" | "hasAvatar" | "avatarSmall"> | null;
  note?: ReactNode;
  isLoading?: boolean;
}) => {
  const name = user ? Encoder.htmlDecode(user.displayName) : "";
  return (
    <div className={styles.person}>
      {user ? (
        <Avatar
          size={AvatarSize.min}
          role={AvatarRole.none}
          userName={name}
          source={user.hasAvatar ? user.avatarSmall : undefined}
        />
      ) : null}
      <div className={styles.personText}>
        {user ? (
          <Text fontSize="14px" fontWeight={600} truncate title={name}>
            {name}
          </Text>
        ) : isLoading ? (
          <RectangleSkeleton width="120px" height="16px" />
        ) : null}
        {note ? (
          <Text fontSize="12px" className={styles.secondary}>
            {note}
          </Text>
        ) : null}
      </div>
    </div>
  );
};

/** The people selector of the tab: active users of the given types. */
export const ActivePeopleSelector = ({
  title,
  types,
  onSubmit,
  onClose,
  isMultiSelect,
  excludeItems,
}: {
  title: string;
  types: EmployeeType[];
  onSubmit: (items: TSelectorItem[]) => void;
  onClose: () => void;
  isMultiSelect?: boolean;
  excludeItems?: string[];
}) => {
  const filter = useMemo(() => {
    const value = new Filter();
    value.role = types;
    value.employeeStatus = EmployeeStatus.Active;
    return value;
  }, [types]);

  return (
    <Portal
      element={
        <PeopleSelector
          useAside
          isMultiSelect={isMultiSelect}
          onClose={onClose}
          onSubmit={onSubmit}
          submitButtonLabel=""
          disableSubmitButton={false}
          disableDisabledUsers
          excludeItems={excludeItems}
          filter={filter as unknown as PeopleFilter}
          withHeader
          headerProps={{ headerLabel: title, onCloseClick: onClose }}
        />
      }
    />
  );
};

export type TPasswordRefusal = "refused" | "blocked" | null;

/** A dialog that takes the password of the caller's own account and sends it hashed as the sign-in form does. */
export const CallerPasswordDialog = observer(({
  title,
  text,
  children,
  label,
  submitLabel,
  testIds,
  onSubmit,
  onClose,
}: {
  title: string;
  text: ReactNode;
  /** Between the text and the field. */
  children?: ReactNode;
  label: string;
  submitLabel: string;
  testIds: { dialog: string; field: string; submit: string; cancel: string };
  /** Sends the hash; answers the refusal of the password, or null when the caller is done with it. */
  onSubmit: (passwordHash: string) => Promise<TPasswordRefusal>;
  onClose: () => void;
}) => {
  const { t } = useTranslation(["Common"]);
  const { settingsStore } = useStores();
  const [password, setPassword] = useState("");
  const [refusal, setRefusal] = useState<TPasswordRefusal>(null);
  const [isLoading, setIsLoading] = useState(false);
  const titleId = useId();
  const fieldId = useId();
  const refused = refusal !== null;
  const refusalText =
    refusal === "blocked"
      ? t("Common:OrganizationKeyPasswordBlocked")
      : t("Common:OrganizationKeyPasswordRefused");
  useRefocusAfterFailure(fieldId, refused && !isLoading);
  // Spec: private-rooms/key-management, "A dialog that sends the password stays until the answer"
  const { requestClose } = useKeyDialogCloseGuard({
    visible: true,
    dirty: false,
    onCancel: onClose,
    busy: isLoading,
  });

  const submit = async () => {
    if (!password || isLoading) return;
    setIsLoading(true);
    setRefusal(null);
    const passwordHash = createPasswordHash(password, settingsStore.hashSettings!);
    setPassword("");
    try {
      setRefusal(await onSubmit(passwordHash));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ModalDialog
      visible
      onClose={requestClose}
      displayTypeDetailed={KEY_DIALOG_DISPLAY_TYPE}
      autoMaxHeight
      aria-labelledby={titleId}
      dataTestId={testIds.dialog}
    >
      <ModalDialog.Header>
        <span id={titleId}>{title}</span>
      </ModalDialog.Header>
      <ModalDialog.Body>
        <div className={styles.dialogBody}>
          <Text as="p">{text}</Text>
          {children}
          <FieldContainer
            labelVisible
            labelText={label}
            labelFor={fieldId}
            isVertical
            hasError={refused}
            errorMessage={refusalText}
            errorMessageWidth="100%"
          >
            <PasswordInput
              id={fieldId}
              simpleView
              isDisableTooltip
              scale
              inputValue={password}
              hasError={refused}
              isDisabled={isLoading}
              isAutoFocussed
              testId={testIds.field}
              onChange={(_event, value) => {
                setPassword(value ?? "");
                setRefusal(null);
              }}
              onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void submit();
                }
              }}
            />
          </FieldContainer>
          <KeyDialogAnnouncement text={refused ? refusalText : ""} />
        </div>
      </ModalDialog.Body>
      <ModalDialog.Footer>
        <div className={styles.stackedButtons}>
          <Button
            primary
            size={ButtonSize.normal}
            label={submitLabel}
            scale
            isDisabled={!password}
            isLoading={isLoading}
            testId={testIds.submit}
            onClick={submit}
          />
          <Button
            size={ButtonSize.normal}
            label={t("Common:CancelButton")}
            scale
            isDisabled={isLoading}
            testId={testIds.cancel}
            onClick={onClose}
          />
        </div>
      </ModalDialog.Footer>
    </ModalDialog>
  );
});
