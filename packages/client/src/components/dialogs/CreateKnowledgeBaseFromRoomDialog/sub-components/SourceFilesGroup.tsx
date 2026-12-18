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


import { useState } from "react";
import classNames from "classnames";
import { useTranslation } from "react-i18next";

import ArrowIcon from "PUBLIC_DIR/images/arrow.react.svg";
import { Link, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import styles from "../CreateKnowledgeBaseFromRoomDialog.module.scss";

/** The rows a group shows at first and adds on each "Show more". */
export const SOURCE_FILES_PAGE_SIZE = 100;

export type TSourceFileRow = {
  id: number;
  title: string;
  icon: string;
  /** Text at the end of the row: why the file is left out. */
  note?: string;
};

type SourceFilesGroupProps = {
  title: string;
  /** The number of files, as the header shows it. */
  countText: string;
  files: TSourceFileRow[];
  isOpenByDefault: boolean;
  testId: string;
};

/**
 * A group of files in the style of the "Download as" dialog: a header that
 * opens and closes the list, then one 48px row per file.
 */
export const SourceFilesGroup = ({
  title,
  countText,
  files,
  isOpenByDefault,
  testId,
}: SourceFilesGroupProps) => {
  const { t } = useTranslation(["Common"]);
  const [isOpen, setIsOpen] = useState(isOpenByDefault);
  const [shown, setShown] = useState(SOURCE_FILES_PAGE_SIZE);

  const listId = `${testId}-list`;
  const rest = files.length - shown;

  return (
    <div
      className={classNames(styles.group, { [styles.isOpen]: isOpen })}
      data-testid={testId}
    >
      <button
        type="button"
        className={styles.groupHeader}
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => setIsOpen((value) => !value)}
        data-testid={`${testId}-header`}
      >
        <span className={styles.groupTitle}>
          <Text as="span" fontSize="16px" fontWeight={600} truncate>
            {title}
          </Text>
          <ArrowIcon className={styles.groupIcon} aria-hidden="true" />
        </span>
        <Text as="span" className={styles.groupCount} fontWeight={600}>
          {countText}
        </Text>
      </button>

      {isOpen ? (
        <div id={listId} className={styles.groupList}>
          {files.slice(0, shown).map((file) => (
            <div
              key={file.id}
              className={styles.fileRow}
              data-testid={`${testId}-row`}
            >
              <img className={styles.fileIcon} src={file.icon} alt="" />
              <Text
                className={styles.fileTitle}
                fontSize="14px"
                fontWeight={600}
                truncate
                title={file.title}
                dir="auto"
              >
                {file.title}
              </Text>
              {file.note ? (
                <Text as="span" className={styles.fileNote} fontWeight={600}>
                  {file.note}
                </Text>
              ) : null}
            </div>
          ))}

          {rest > 0 ? (
            <Link
              className={styles.showMore}
              type={LinkType.action}
              fontSize="13px"
              fontWeight={600}
              isHovered
              onClick={() =>
                setShown((value) => value + SOURCE_FILES_PAGE_SIZE)
              }
              dataTestId={`${testId}-show-more`}
            >
              {t("Common:ShowMore")}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
