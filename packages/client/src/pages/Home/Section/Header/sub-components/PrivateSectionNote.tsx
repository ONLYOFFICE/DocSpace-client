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
import { useTranslation } from "react-i18next";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { useRecoveryKeyOpensFiles } from "@docspace/shared/context/recovery-key";
import SecurityPrivateIcon from "PUBLIC_DIR/images/icons/12/security.private.react.svg";

import styles from "./PrivateSectionNote.module.scss";

type PrivateSectionNoteProps = {
  /** The Private list or its Archive is shown, not a room. */
  isSectionRoot: boolean;
  className?: string;
};

/**
 * The line beside the title of the Private list.
 * Spec: private-rooms/sidebar-section, "Private list says that its files are encrypted"
 */
const PrivateSectionNote = ({
  isSectionRoot,
  className,
}: PrivateSectionNoteProps) => {
  const { t } = useTranslation(["Common"]);
  const hasRecoveryKey = useRecoveryKeyOpensFiles();

  if (!isSectionRoot) return null;

  const note = hasRecoveryKey
    ? t("Common:PrivateRoomsSectionNoteWithRecoveryKey")
    : t("Common:PrivateRoomsSectionNote");

  return (
    <span
      className={classNames(styles.note, className)}
      data-testid="private_section_note"
    >
      <SecurityPrivateIcon className={styles.mark} aria-hidden="true" />
      {/* The header cuts a long note: the whole of it stays on hover. */}
      <Text as="span" className={styles.text} truncate title={hasRecoveryKey ? note : undefined}>
        {note}
      </Text>
    </span>
  );
};

export default PrivateSectionNote;
