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

import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { setRecoveryKeyPhraseConfirmed } from "@docspace/shared/api/privacy";
import { RecoveryPhraseInputModal } from "@docspace/shared/dialogs/key-recovery";
import { KeyWarningBar } from "@docspace/shared/dialogs/key-warning-bar";
import {
  checkRecoverySecret,
  type PublishedRecoveryKey,
} from "@docspace/shared/services/encryption/recovery-key";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import styles from "./OrganizationKey.module.scss";

/** The words are checked at least this often. */
const REMINDER_AFTER = 180 * 24 * 60 * 60 * 1000;

/** The check of the secret, with the other actions on the key beside its button. */
export const OrganizationKeyCheck = ({
  published,
  phraseConfirmedOn,
  onChecked,
  children,
}: {
  published: PublishedRecoveryKey;
  /** When somebody last confirmed the words; absent until then. */
  phraseConfirmedOn?: string;
  onChecked: (phraseConfirmedOn: string) => void;
  children?: ReactNode;
}) => {
  const { t } = useTranslation(["Common"]);
  const [isOpen, setIsOpen] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  // Spec: private-rooms/key-management, "The secret can be checked in the tab"
  const onSubmit = async (words: string) => {
    setIsOpen(false);
    let outcome: Awaited<ReturnType<typeof checkRecoverySecret>>["result"];
    try {
      ({ result: outcome } = await checkRecoverySecret(words, published));
    } catch (error) {
      toastr.error(error as Error);
      return;
    }
    setResult(
      outcome === "match"
        ? t("Common:OrganizationKeyCheckMatch")
        : outcome === "otherKey"
          ? t("Common:OrganizationKeyCheckOtherKey")
          : t("Common:InvalidRecoveryPhrase"),
    );
    if (outcome !== "match") return;
    // Without the time stored the reminder stays; the check itself is done.
    await setRecoveryKeyPhraseConfirmed(published.id)
      .then((stored) => onChecked(stored.phraseConfirmedOn))
      .catch(() => {});
  };

  // Spec: private-rooms/key-management, "The tab reminds to check the words"
  const isReminderShown =
    !phraseConfirmedOn || Date.now() - Date.parse(phraseConfirmedOn) > REMINDER_AFTER;

  return (
    <>
      {isReminderShown ? (
        <KeyWarningBar
          title={t("Common:OrganizationKeyWordsReminder")}
          text={t("Common:OrganizationKeyCheckSecretText")}
          dataTestId="organization_key_words_reminder"
        />
      ) : null}
      <div className={styles.actions}>
        <Button
          size={ButtonSize.small}
          label={t("Common:OrganizationKeyCheckSecret")}
          scale={false}
          testId="organization_key_check_secret"
          onClick={() => {
            setResult(null);
            setIsOpen(true);
          }}
        />
        {children}
      </div>
      {result ? (
        <Text as="p" role="status" dataTestId="organization_key_check_result">
          {result}
        </Text>
      ) : null}
      <RecoveryPhraseInputModal
        visible={isOpen}
        title={t("Common:OrganizationKeyCheckSecret")}
        hint={t("Common:OrganizationKeyCheckSecretText")}
        onSubmit={onSubmit}
        onCancel={() => setIsOpen(false)}
      />
    </>
  );
};
