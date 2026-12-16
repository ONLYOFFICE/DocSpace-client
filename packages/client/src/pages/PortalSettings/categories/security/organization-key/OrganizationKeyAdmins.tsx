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

import { useCallback, useEffect, useMemo, useState } from "react";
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
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Portal } from "@onlyoffice/apps-ui-kit/components/portal";
import type { TSelectorItem } from "@onlyoffice/apps-ui-kit/components/selector";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import PeopleSelector from "@onlyoffice/apps-ui-kit/selectors/People";
import SocketHelper, { SocketEvents } from "@onlyoffice/apps-ui-kit/utils/socket";
import type { PeopleFilter } from "@onlyoffice/apps-ui-kit/selectors/People/PeopleSelector.types";

import styles from "./OrganizationKey.module.scss";

export const OrganizationKeyAdmins = ({ canEdit }: { canEdit: boolean }) => {
  const { t } = useTranslation(["Common"]);
  const [admins, setAdmins] = useState<TRecoveryKeyAdmins | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [isSelectorVisible, setIsSelectorVisible] = useState(false);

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

  const save = (userIds: string[]) =>
    setRecoveryKeyAdmins(userIds).then(show).catch(toastr.error);

  const filter = useMemo(() => {
    const value = new Filter();
    value.role = [EmployeeType.Admin];
    value.employeeStatus = EmployeeStatus.Active;
    return value;
  }, []);

  if (!admins) return null;

  const onAdd = (items: TSelectorItem[]) => {
    setIsSelectorVisible(false);
    save([...admins.userIds, ...items.map((item) => String(item.id))]);
  };

  return (
    <div className={styles.admins} data-testid="organization_key_admins">
      <Text fontSize="16px" fontWeight={700}>
        {t("Common:OrganizationKeyAdminsTitle")}
      </Text>
      <Text as="p">{t("Common:OrganizationKeyAdminsText")}</Text>
      <ul className={styles.adminList}>
        <li data-testid="organization_key_admin_owner">
          <Text>{names[admins.ownerId] ?? ""}</Text>
          <Text className={styles.adminNote}>
            {t("Common:OrganizationKeyAdminsOwner")}
          </Text>
        </li>
        {admins.userIds.map((id) => (
          <li key={id} data-testid="organization_key_admin">
            <Text>{names[id] ?? ""}</Text>
            {canEdit ? (
              <Button
                size={ButtonSize.extraSmall}
                label={t("Common:Remove")}
                scale={false}
                onClick={() => save(admins.userIds.filter((item) => item !== id))}
              />
            ) : null}
          </li>
        ))}
      </ul>
      {canEdit ? (
        <Button
          size={ButtonSize.small}
          label={t("Common:AddButton")}
          scale={false}
          testId="organization_key_admins_add"
          onClick={() => setIsSelectorVisible(true)}
        />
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
    </div>
  );
};
