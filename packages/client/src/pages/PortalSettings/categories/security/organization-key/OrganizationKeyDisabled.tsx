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

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { getUserById } from "@docspace/shared/api/people";
import type { TUser } from "@docspace/shared/api/people/types";
import type { TRecoveryKey } from "@docspace/shared/api/files/types";
import { KeyWarningBar } from "@docspace/shared/dialogs/key-warning-bar";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";
import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";

import styles from "./OrganizationKey.module.scss";
import type { TKeyStateAction } from "./OrganizationKeyStateDialog";

// Spec: private-rooms/key-management, "The tab shows a disabled organization key and what can be done with it"
export const OrganizationKeyDisabled = ({
  recoveryKey,
  isOwner,
  isTooLate,
  onAction,
}: {
  recoveryKey: TRecoveryKey;
  isOwner: boolean;
  /** The server refused to enable the key because its deletion date has come. */
  isTooLate: boolean;
  onAction: (action: TKeyStateAction) => void;
}) => {
  const { t, i18n } = useTranslation(["Common"]);
  const { disabledBy, disabledOn, deletesOn } = recoveryKey;
  const isBeingDeleted =
    isTooLate || (!!deletesOn && Date.parse(deletesOn) <= Date.now());
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const show = (value: string) => {
      if (alive) setName(value);
    };
    setName(null);
    if (disabledBy) {
      getUserById(disabledBy)
        .then((user: TUser) => show(Encoder.htmlDecode(user.displayName)))
        .catch(() => show(t("Common:Unknown")));
    }
    return () => {
      alive = false;
    };
  }, [disabledBy, t]);

  return (
    <KeyWarningBar
      title={t("Common:OrganizationKeyDisabledTitle")}
      text={
        <div className={styles.barBody}>
          <div role="status" className={styles.barText}>
            {isBeingDeleted ? (
              t("Common:OrganizationKeyBeingDeleted")
            ) : (
              <>
                {name !== null && disabledOn && deletesOn ? (
                  <div>
                    {t("Common:OrganizationKeyDisabledText", {
                      name,
                      date: getCorrectDate(i18n.language, disabledOn),
                      deleteDate: getCorrectDate(i18n.language, deletesOn),
                    })}
                  </div>
                ) : null}
                {isOwner ? null : <div>{t("Common:OrganizationKeyDisabledOwnerDecides")}</div>}
              </>
            )}
          </div>
          {isOwner && !isBeingDeleted ? (
            <div className={styles.actions}>
              <Button
                size={ButtonSize.small}
                label={t("Common:OrganizationKeyEnable")}
                testId="organization_key_enable"
                scale={false}
                onClick={() => onAction("enable")}
              />
              <Button
                size={ButtonSize.small}
                label={t("Common:OrganizationKeyDeleteNow")}
                testId="organization_key_delete"
                scale={false}
                onClick={() => onAction("delete")}
              />
            </div>
          ) : null}
        </div>
      }
      dataTestId="organization_key_disabled"
    />
  );
};
