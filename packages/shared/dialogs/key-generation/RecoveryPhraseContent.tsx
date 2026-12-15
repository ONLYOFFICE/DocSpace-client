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


import React, { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";

import { useHasRecoveryKey } from "@docspace/shared/context/recovery-key";

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Checkbox } from "@onlyoffice/apps-ui-kit/components/checkbox";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { Link, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { getBrandName } from "@docspace/shared/constants/brands";
import DownloadIcon from "PUBLIC_DIR/images/icons/16/download.react.svg";
import { LATIN_NUMBERING_SYSTEM } from "../../utils/latin-digits";
import { activateAsButton } from "../key-dialog-keys";
import { KeyWarningBar } from "../key-warning-bar";

import {
  buildRecoveryKitHtml,
  downloadRecoveryKitHtml,
  printRecoveryKit,
} from "./recovery-kit";
import styles from "./RecoveryPhraseDisplayModal.module.scss";

type RecoveryPhraseContentProps = {
  mnemonic: string;
  acknowledged: boolean;
  onAcknowledgedChange: (acknowledged: boolean) => void;
  isLoading?: boolean;
  accountLabel?: string;
};

/**
 * The recovery phrase as it is shown once: the hint, the warning, the
 * numbered words, the print, download and copy actions, and the
 * acknowledgement, which the caller keeps.
 */
export const RecoveryPhraseContent = ({
  mnemonic,
  acknowledged,
  onAcknowledgedChange,
  isLoading = false,
  accountLabel,
}: RecoveryPhraseContentProps) => {
  const { t, i18n } = useTranslation(["Common"]);
  const hasRecoveryKey = useHasRecoveryKey();

  const words = useMemo(() => mnemonic.trim().split(/\s+/), [mnemonic]);
  const wordCount = words.length;

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(mnemonic);
      toastr.success(t("Common:Copied"));
    } catch {
      toastr.error(t("Common:CopyFailed"));
    }
  }, [mnemonic, t]);

  const buildKitHtml = useCallback(() => {
    const productName = getBrandName("ProductName");
    return buildRecoveryKitHtml({
      words,
      createdDate: new Date().toLocaleDateString(i18n.language, {
        numberingSystem: LATIN_NUMBERING_SYSTEM,
      }),
      lang: i18n.language,
      dir: i18n.dir(),
      accountLabel,
      strings: {
        title: t("Common:RecoveryKitTitle", { organizationName: getBrandName("OrganizationName"), productName }),
        subtitle: t("Common:RecoveryKitSubtitle"),
        createdLabel: t("Common:ByCreation"),
        accountLabel: t("Common:Account"),
        phraseLabel: t("Common:RecoveryKitPhraseLabel"),
        whatTitle: t("Common:RecoveryKitWhatTitle"),
        whatText: hasRecoveryKey
          ? t("Common:RecoveryKitWhatTextWithRecoveryKey", {
              organizationName: getBrandName("OrganizationName"), productName,
              wordCount,
            })
          : t("Common:RecoveryKitWhatText", {
              organizationName: getBrandName("OrganizationName"), productName,
              wordCount,
            }),
        howTitle: t("Common:RecoveryKitHowTitle"),
        howText: t("Common:RecoveryKitHowText", {
          action: t("Common:UseRecoveryPhrase"),
          wordCount,
        }),
        storageTitle: t("Common:RecoveryKitStorageTitle"),
        storageText: t("Common:RecoveryKitStorageText"),
        warning: hasRecoveryKey
          ? t("Common:RecoveryPhraseWarningWithRecoveryKey")
          : t("Common:RecoveryPhraseWarning"),
        footer: t("Common:RecoveryKitFooter", { organizationName: getBrandName("OrganizationName"), productName }),
      },
    });
  }, [words, wordCount, accountLabel, i18n, t, hasRecoveryKey]);

  const handlePrintKit = useCallback(() => {
    printRecoveryKit(buildKitHtml());
  }, [buildKitHtml]);

  const handleDownloadKit = useCallback(() => {
    const productName = getBrandName("ProductName");
    const filename = `${productName.replace(/\s+/g, "-")}-recovery-kit.html`;
    downloadRecoveryKitHtml(buildKitHtml(), filename);
  }, [buildKitHtml]);

  // A selection made by hand copies the phrase itself, on one line.
  const handlePhraseCopy = useCallback(
    (e: React.ClipboardEvent) => {
      e.clipboardData.setData("text/plain", words.join(" "));
      e.preventDefault();
    },
    [words],
  );

  return (
    <div className={styles.container}>
      <Text className={styles.description}>
        {hasRecoveryKey
          ? t("Common:RecoveryPhraseHintWithRecoveryKey")
          : t("Common:RecoveryPhraseHint")}
      </Text>

      <KeyWarningBar
        title={t("Common:RecoveryPhraseWarningTitle")}
        text={
          hasRecoveryKey
            ? t("Common:RecoveryPhraseWarningTextWithRecoveryKey")
            : t("Common:RecoveryPhraseWarningText")
        }
        dataTestId="recovery_phrase_warning"
      />

      {/* Spec: private-rooms/key-management, "Recovery phrase is shown once and must be acknowledged" */}
      <ol
        role="list"
        dir="ltr"
        className={styles.phraseBox}
        onCopy={handlePhraseCopy}
        data-testid="recovery_phrase_words"
      >
        {words.map((word, index) => (
          <React.Fragment key={index}>
            {index > 0 ? " " : null}
            <li className={styles.phraseWord}>{word}</li>
          </React.Fragment>
        ))}
      </ol>

      <div className={styles.saveActions}>
        <Button
          size={ButtonSize.small}
          onClick={handleDownloadKit}
          label={t("Common:Download")}
          icon={<DownloadIcon aria-hidden="true" data-testid="recovery_save_icon" />}
          isDisabled={isLoading}
        />
        {(
          [
            ["Common:RecoveryKitPrint", t("Common:RecoveryKitPrint"), handlePrintKit],
            ["Common:CopyToClipboard", t("Common:CopyToClipboard"), handleCopy],
          ] as const
        ).map(([key, label, onClick]) => (
          <Link
            key={key}
            type={LinkType.action}
            role="button"
            tabIndex={0}
            fontWeight="600"
            fontSize="13px"
            isHovered
            onClick={isLoading ? undefined : onClick}
            onKeyDown={activateAsButton}
            aria-disabled={isLoading || undefined}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className={styles.checkboxRow}>
        <Checkbox
          id="recoveryPhraseAcknowledged"
          isChecked={acknowledged}
          isDisabled={isLoading}
          onChange={(e) => onAcknowledgedChange(e.target.checked)}
          label={t("Common:RecoveryPhraseAcknowledge")}
        />
      </div>
    </div>
  );
};

export default RecoveryPhraseContent;
