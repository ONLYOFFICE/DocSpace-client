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

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import Filter from "@docspace/shared/api/people/filter";
import { getUserById } from "@docspace/shared/api/people";
import type { TUser } from "@docspace/shared/api/people/types";
import {
  getRecoveryKeyAdmins,
  setRecoveryKeyAdmins,
} from "@docspace/shared/api/privacy";
import type { TRecoveryKeyAdmins } from "@docspace/shared/api/privacy/types";
import { EmployeeStatus, EmployeeType } from "@docspace/shared/enums";
import { passwordRefusalOf } from "@docspace/shared/services/private-room/recovery-key-verify";
import { createPasswordHash } from "@docspace/shared/utils/common";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { FieldContainer } from "@onlyoffice/apps-ui-kit/components/field-container";
import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Portal } from "@onlyoffice/apps-ui-kit/components/portal";
import type { TSelectorItem } from "@onlyoffice/apps-ui-kit/components/selector";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { InputType, TextInput } from "@onlyoffice/apps-ui-kit/components/text-input";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import PeopleSelector from "@onlyoffice/apps-ui-kit/selectors/People";
import SocketHelper, { SocketEvents } from "@onlyoffice/apps-ui-kit/utils/socket";
import type { PeopleFilter } from "@onlyoffice/apps-ui-kit/selectors/People/PeopleSelector.types";

import { useStores } from "SRC_DIR/store/useStore";

import styles from "./OrganizationKey.module.scss";

/** People the list holds besides the owner. */
export const RECOVERY_ADMINS_LIMIT = 4;

// Spec: private-rooms/key-management, "The list of recovery administrators is changed with the caller's password"
const AdminsPasswordDialog = ({
  userIds,
  onSaved,
  onClose,
}: {
  userIds: string[];
  onSaved: (list: TRecoveryKeyAdmins) => void;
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
    try {
      onSaved(await setRecoveryKeyAdmins(userIds, passwordHash));
    } catch (error) {
      const refusedAs = passwordRefusalOf(error);
      if (refusedAs) {
        setRefusal(refusedAs);
      } else {
        toastr.error(error as Error);
        onClose();
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ModalDialog
      visible
      onClose={onClose}
      displayType={ModalDialogType.modal}
      autoMaxHeight
      aria-labelledby={titleId}
      dataTestId="organization_key_admins_password_dialog"
    >
      <ModalDialog.Header>
        <span id={titleId}>{t("Common:OrganizationKeyAdminsPasswordTitle")}</span>
      </ModalDialog.Header>
      <ModalDialog.Body>
        <div className={styles.container}>
          <Text as="p">{t("Common:OrganizationKeyAdminsPasswordText")}</Text>
          <FieldContainer
            labelVisible
            labelText={t("Common:Password")}
            labelFor="organizationKeyAdminsPassword"
            isVertical
            hasError={refused}
            errorMessage={
              refusal === "blocked"
                ? t("Common:OrganizationKeyPasswordBlocked")
                : t("Common:OrganizationKeyPasswordRefused")
            }
          >
            <TextInput
              id="organizationKeyAdminsPassword"
              type={InputType.password}
              value={password}
              hasError={refused}
              isDisabled={isLoading}
              isAutoFocussed
              testId="organization_key_admins_password"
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
          label={t("Common:SaveButton")}
          isDisabled={!password}
          isLoading={isLoading}
          testId="organization_key_admins_password_save"
          onClick={onSubmit}
        />
        <Button
          size={ButtonSize.normal}
          label={t("Common:CancelButton")}
          testId="organization_key_admins_password_cancel"
          onClick={onClose}
        />
      </ModalDialog.Footer>
    </ModalDialog>
  );
};

export const OrganizationKeyAdmins = ({ hasKey }: { hasKey: boolean }) => {
  const { t } = useTranslation(["Common"]);
  const [admins, setAdmins] = useState<TRecoveryKeyAdmins | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [isSelectorVisible, setIsSelectorVisible] = useState(false);
  const [change, setChange] = useState<string[] | null>(null);
  const [isOverLimit, setIsOverLimit] = useState(false);

  const show = useCallback((list: TRecoveryKeyAdmins) => {
    setAdmins(list);
    Promise.all(
      [list.ownerId, ...list.userIds].map((id) =>
        getUserById(id).then((user: TUser) => [id, user.displayName] as const),
      ),
    )
      .then((pairs) => setNames(Object.fromEntries(pairs)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    getRecoveryKeyAdmins().then(show).catch(toastr.error);
  }, [show]);

  // Spec: private-rooms/key-management, "Removed while the tab is open"
  useEffect(() => {
    const event = "s:change-recovery-key-admins" as unknown as SocketEvents;
    const reread = () => {
      getRecoveryKeyAdmins().then(show).catch(() => {});
    };
    SocketHelper?.on(event, reread);
    return () => {
      SocketHelper?.off(event, reread);
    };
  }, [show]);

  const filter = useMemo(() => {
    const value = new Filter();
    value.role = [EmployeeType.Admin];
    value.employeeStatus = EmployeeStatus.Active;
    return value;
  }, []);

  if (!admins) return null;

  const isFull = admins.userIds.length >= RECOVERY_ADMINS_LIMIT;

  const ask = (userIds: string[]) => {
    setIsOverLimit(false);
    setChange(userIds);
  };

  // Spec: private-rooms/key-management, "The list of recovery administrators holds four people besides the owner"
  const onAdd = (items: TSelectorItem[]) => {
    setIsSelectorVisible(false);
    const userIds = [...admins.userIds, ...items.map((item) => String(item.id))];
    if (userIds.length > RECOVERY_ADMINS_LIMIT) {
      setIsOverLimit(true);
      return;
    }
    ask(userIds);
  };

  return (
    <div className={styles.admins} data-testid="organization_key_admins">
      <Text fontSize="16px" fontWeight={700}>
        {t("Common:OrganizationKeyAdminsTitle")}
      </Text>
      <Text as="p">{t("Common:OrganizationKeyAdminsRightsText")}</Text>
      {hasKey ? null : (
        <Text as="p" dataTestId="organization_key_admins_before_key">
          {t("Common:OrganizationKeyAdminsBeforeKey")}
        </Text>
      )}
      <ul className={styles.adminList}>
        <li data-testid="organization_key_admin_owner">
          <Text>{names[admins.ownerId] ?? ""}</Text>
          <Text className={styles.adminNote}>
            {t("Common:OrganizationKeyAdminsOwnerFixed")}
          </Text>
        </li>
        {admins.userIds.map((id) => (
          <li key={id} data-testid="organization_key_admin">
            <Text>{names[id] ?? ""}</Text>
            <Button
              size={ButtonSize.extraSmall}
              label={t("Common:Remove")}
              scale={false}
              onClick={() => ask(admins.userIds.filter((item) => item !== id))}
            />
          </li>
        ))}
      </ul>
      <Button
        size={ButtonSize.small}
        label={t("Common:AddButton")}
        scale={false}
        isDisabled={isFull}
        testId="organization_key_admins_add"
        onClick={() => setIsSelectorVisible(true)}
      />
      {isFull || isOverLimit ? (
        <Text className={styles.adminNote} dataTestId="organization_key_admins_limit">
          {t("Common:OrganizationKeyAdminsLimitReached", {
            count: RECOVERY_ADMINS_LIMIT,
          })}
        </Text>
      ) : null}
      {isSelectorVisible ? (
        <Portal
          element={
            <PeopleSelector
              useAside
              isMultiSelect
              onClose={() => setIsSelectorVisible(false)}
              onSubmit={onAdd}
              submitButtonLabel=""
              disableSubmitButton={false}
              disableDisabledUsers
              excludeItems={[admins.ownerId, ...admins.userIds]}
              filter={filter as unknown as PeopleFilter}
              withHeader
              headerProps={{
                headerLabel: t("Common:OrganizationKeyAdminsTitle"),
                onCloseClick: () => setIsSelectorVisible(false),
              }}
            />
          }
        />
      ) : null}
      {change ? (
        <AdminsPasswordDialog
          userIds={change}
          onSaved={(list) => {
            setChange(null);
            show(list);
          }}
          onClose={() => setChange(null)}
        />
      ) : null}
    </div>
  );
};
