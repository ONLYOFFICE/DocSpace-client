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

import type { TRecoveryKey } from "@docspace/shared/api/files/types";
import type { PublishedRecoveryKey } from "@docspace/shared/services/encryption/recovery-key";
import { getPublicKeyFingerprint } from "@docspace/shared/services/encryption/identity";
import { KeyWarningBar } from "@docspace/shared/dialogs/key-warning-bar";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";

import { FingerprintGroups } from "SRC_DIR/pages/Profile/Section/Body/sub-components/keys-management/FingerprintGroups";

import styles from "./OrganizationKey.module.scss";
import { OrganizationKeyCarryOver } from "./OrganizationKeyCarryOver";
import { useReportOpen } from "./OrganizationKeyCommon";

// Spec: private-rooms/key-management, "The tab shows an unfinished change and what is left"
export const OrganizationKeyChange = ({
  formerKey,
  currentKey,
  userId,
  files,
  isOwner,
  canDelete,
  onDelete,
  onOpenChange,
}: {
  formerKey: NonNullable<TRecoveryKey["formerKey"]>;
  currentKey: PublishedRecoveryKey & { fingerprint: string };
  userId: string;
  /** The files with an entry for the former key only; undefined while their number is not known. */
  files?: number;
  isOwner: boolean;
  /** What the dialog of the deletion names is known. */
  canDelete: boolean;
  onDelete: () => void;
  /** Takes whether the dialog of the carry-over is open. */
  onOpenChange?: (isOpen: boolean) => void;
}) => {
  const { t, i18n } = useTranslation(["Common"]);
  const { publicKey, changedOn } = formerKey;
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const [isCarrying, setIsCarrying] = useState(false);
  useReportOpen(isCarrying, onOpenChange);

  useEffect(() => {
    let alive = true;
    setFingerprint(null);
    getPublicKeyFingerprint(publicKey)
      .then((value) => {
        if (alive) setFingerprint(value);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [publicKey]);

  return (
    <>
      <KeyWarningBar
        title={t("Common:OrganizationKeyChangeTitle")}
        text={
          <div className={styles.barBody}>
            <div role="status" className={styles.barText}>
              <div data-testid="organization_key_change_text">
                {t("Common:OrganizationKeyChangeText", {
                  date: getCorrectDate(i18n.language, changedOn),
                })}
              </div>
              {fingerprint ? (
                <div
                  className={styles.fingerprint}
                  data-testid="organization_key_former_fingerprint"
                >
                  <FingerprintGroups fingerprint={fingerprint} />
                </div>
              ) : null}
              {files !== undefined ? (
                <div data-testid="organization_key_change_left">
                  {t("Common:OrganizationKeyChangeLeft", { count: files })}
                </div>
              ) : null}
              {files === 0 ? <div>{t("Common:OrganizationKeyChangeDeleteAdvice")}</div> : null}
              {isOwner ? null : <div>{t("Common:OrganizationKeyChangeOwnerDeletes")}</div>}
              <div>{t("Common:OrganizationKeyChangeBlocks")}</div>
            </div>
            {files === 0 && !isOwner ? null : (
              <div className={styles.actions}>
                {files === 0 ? null : (
                  <Button
                    size={ButtonSize.small}
                    label={t("Common:OrganizationKeyCarryOver")}
                    testId="organization_key_carry_over"
                    scale={false}
                    onClick={() => setIsCarrying(true)}
                  />
                )}
                {isOwner ? (
                  <Button
                    size={ButtonSize.small}
                    label={t("Common:OrganizationKeyFormerDelete")}
                    testId="organization_key_former_delete"
                    scale={false}
                    isDisabled={!canDelete}
                    onClick={onDelete}
                  />
                ) : null}
              </div>
            )}
          </div>
        }
        dataTestId="organization_key_change"
      />
      {isCarrying ? (
        <OrganizationKeyCarryOver
          formerKey={formerKey}
          formerFingerprint={fingerprint}
          currentKey={currentKey}
          userId={userId}
          onClose={() => setIsCarrying(false)}
        />
      ) : null}
    </>
  );
};
