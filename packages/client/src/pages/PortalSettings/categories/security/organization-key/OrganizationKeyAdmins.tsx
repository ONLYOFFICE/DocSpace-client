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

import classNames from "classnames";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { getUserById } from "@docspace/shared/api/people";
import type { TUser } from "@docspace/shared/api/people/types";
import {
  getRecoveryKeyAdmins,
  setRecoveryKeyAdmins,
} from "@docspace/shared/api/privacy";
import type { TRecoveryKeyAdmins } from "@docspace/shared/api/privacy/types";
import { EmployeeType } from "@docspace/shared/enums";
import { passwordRefusalOf } from "@docspace/shared/services/encryption/recovery-key-errors";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { ContextMenuButton } from "@onlyoffice/apps-ui-kit/components/context-menu-button";
import { HelpButton } from "@onlyoffice/apps-ui-kit/components/help-button";
import type { TSelectorItem } from "@onlyoffice/apps-ui-kit/components/selector";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";
import SocketHelper, { SocketEvents } from "@onlyoffice/apps-ui-kit/utils/socket";

import styles from "./OrganizationKey.module.scss";
import {
  ActivePeopleSelector,
  CallerPasswordDialog,
  PersonCell,
} from "./OrganizationKeyCommon";

const ADMINS = [EmployeeType.Admin];

/** People the list holds besides the owner. */
export const RECOVERY_ADMINS_LIMIT = 4;

/** What the caller asked for; the list may be saved elsewhere before the password is typed. */
type TListChange = { add: string[] } | { remove: string };
const applyTo = (userIds: string[], change: TListChange) =>
  "add" in change
    ? Array.from(new Set([...userIds, ...change.add]))
    : userIds.filter((id) => id !== change.remove);

export const OrganizationKeyAdmins = ({ hasKey }: { hasKey: boolean }) => {
  const { t } = useTranslation(["Common"]);
  const [admins, setAdmins] = useState<TRecoveryKeyAdmins | null>(null);
  const [users, setUsers] = useState<Record<string, TUser | null>>({});
  const [isSelectorVisible, setIsSelectorVisible] = useState(false);
  const [change, setChange] = useState<TListChange | null>(null);
  const [isOverLimit, setIsOverLimit] = useState(false);

  const show = useCallback((list: TRecoveryKeyAdmins) => {
    setAdmins(list);
    [list.ownerId, ...list.userIds].forEach((id) => {
      getUserById(id)
        .then((user: TUser) => setUsers((known) => ({ ...known, [id]: user })))
        // Spec: private-rooms/key-management, "Profile not read"
        .catch(() =>
          setUsers((known) => (known[id] ? known : { ...known, [id]: null })),
        );
    });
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

  if (!admins) return null;

  // `null` is a profile that could not be read, `undefined` one still on its way.
  const personOf = (id: string) =>
    users[id] === null
      ? { displayName: t("Common:Unknown"), hasAvatar: false, avatarSmall: "" }
      : users[id];

  const isFull = admins.userIds.length >= RECOVERY_ADMINS_LIMIT;

  const ask = (asked: TListChange) => {
    setIsOverLimit(false);
    setChange(asked);
  };

  // Spec: private-rooms/key-management, "The list of recovery administrators holds four people besides the owner"
  const onAdd = (items: TSelectorItem[]) => {
    setIsSelectorVisible(false);
    const asked = { add: items.map((item) => String(item.id)) };
    if (applyTo(admins.userIds, asked).length > RECOVERY_ADMINS_LIMIT) {
      setIsOverLimit(true);
      return;
    }
    ask(asked);
  };

  return (
    <section className={styles.section} data-testid="organization_key_admins">
      <div className={styles.heading}>
        <Text fontSize="16px" fontWeight={700}>
          {t("Common:OrganizationKeyAdminsTitle")}
        </Text>
        <HelpButton
          id="organization_key_admins_help"
          tooltipContent={
            <Text fontSize="12px">{t("Common:OrganizationKeyAdminsRightsText")}</Text>
          }
        />
      </div>
      {hasKey ? null : (
        <Text className={styles.description} dataTestId="organization_key_admins_before_key">
          {t("Common:OrganizationKeyAdminsBeforeKey")}
        </Text>
      )}
      <div className={styles.list}>
        <div
          className={classNames(styles.row, styles.adminRow)}
          data-testid="organization_key_admin_owner"
        >
          <PersonCell
            user={personOf(admins.ownerId)}
            isLoading
            note={t("Common:OrganizationKeyAdminsOwnerFixed")}
          />
        </div>
        {admins.userIds.map((id) => (
          <div
            key={id}
            className={classNames(styles.row, styles.adminRow)}
            data-testid="organization_key_admin"
          >
            <PersonCell user={personOf(id)} isLoading />
            <ContextMenuButton
              directionX="right"
              directionY="both"
              title={
                users[id]
                  ? `${t("Common:Actions")}: ${Encoder.htmlDecode(users[id].displayName)}`
                  : t("Common:Actions")
              }
              testId="organization_key_admin_menu"
              getData={() => [
                {
                  key: "remove",
                  label: t("Common:Remove"),
                  dataTestId: "organization_key_admin_remove",
                  onClick: () => ask({ remove: id }),
                },
              ]}
            />
          </div>
        ))}
      </div>
      <Button
        size={ButtonSize.small}
        label={t("Common:AddButton")}
        scale={false}
        isDisabled={isFull}
        testId="organization_key_admins_add"
        onClick={() => setIsSelectorVisible(true)}
      />
      {isFull || isOverLimit ? (
        <Text className={styles.description} dataTestId="organization_key_admins_limit">
          {t("Common:OrganizationKeyAdminsLimitReached", {
            count: RECOVERY_ADMINS_LIMIT,
          })}
        </Text>
      ) : null}
      {isSelectorVisible ? (
        <ActivePeopleSelector
          title={t("Common:OrganizationKeyAdminsTitle")}
          types={ADMINS}
          isMultiSelect
          excludeItems={[admins.ownerId, ...admins.userIds]}
          onSubmit={onAdd}
          onClose={() => setIsSelectorVisible(false)}
        />
      ) : null}
      {change ? (
        // Spec: private-rooms/key-management, "The list of recovery administrators is changed with the caller's password"
        <CallerPasswordDialog
          title={t("Common:OrganizationKeyAdminsPasswordTitle")}
          text={t("Common:OrganizationKeyAdminsPasswordText")}
          label={t("Common:Password")}
          submitLabel={t("Common:SaveButton")}
          testIds={{
            dialog: "organization_key_admins_password_dialog",
            field: "organization_key_admins_password",
            submit: "organization_key_admins_password_save",
            cancel: "organization_key_admins_password_cancel",
          }}
          onSubmit={async (passwordHash) => {
            // Spec: private-rooms/key-management, "The list of recovery administrators is changed as it is when it is saved"
            const userIds = applyTo(admins.userIds, change);
            if ("add" in change && userIds.length > RECOVERY_ADMINS_LIMIT) {
              setIsOverLimit(true);
              setChange(null);
              return null;
            }
            try {
              const list = await setRecoveryKeyAdmins(userIds, passwordHash);
              setChange(null);
              show(list);
            } catch (error) {
              const refusal = passwordRefusalOf(error);
              if (refusal) return refusal;
              toastr.error(error as Error);
              setChange(null);
            }
            return null;
          }}
          onClose={() => setChange(null)}
        />
      ) : null}
    </section>
  );
};
