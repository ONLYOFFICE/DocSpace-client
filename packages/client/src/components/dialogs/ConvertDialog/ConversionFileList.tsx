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

import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import ArrowIcon from "PUBLIC_DIR/images/arrow.react.svg";

import styles from "./ConvertDialog.module.scss";
import {
  extensionOf,
  type TConversionFile,
  type TConversionGroup,
} from "./ConvertDialog.helpers";

type TGetIcon = (extension: string) => string;

const Format = ({ format }: { format: string }) =>
  format ? (
    <Text
      className={styles.conversionFormat}
      fontSize="13px"
      fontWeight={600}
      noSelect
    >
      {format}
    </Text>
  ) : null;

const FileRow = ({
  item,
  format,
  getIcon,
}: {
  item: TConversionFile;
  format: string;
  getIcon: TGetIcon;
}) => (
  <div className={styles.conversionRow} data-testid="convert_dialog_file_row">
    <div className={styles.conversionMainContent}>
      <img
        className={styles.conversionIcon}
        src={getIcon(extensionOf(item.file.name))}
        alt=""
      />
      <Text
        className={styles.conversionTitle}
        truncate
        title={item.file.name}
        fontSize="14px"
        fontWeight={600}
        dir="auto"
      >
        {item.file.name}
      </Text>
    </div>
    <Format format={format} />
  </div>
);

const Group = ({
  group,
  getIcon,
}: {
  group: TConversionGroup;
  getIcon: TGetIcon;
}) => {
  const { t } = useTranslation(["Common"]);
  const [isOpen, setIsOpen] = useState(false);

  // As in the "Download as" panel: a group of one file has no heading, a
  // group of several is folded to its heading and opens on a click.
  const withHeading = group.files.length > 1;

  const title =
    group.kind === "document"
      ? t("Common:Documents")
      : group.kind === "spreadsheet"
        ? t("Common:Spreadsheets")
        : group.kind === "presentation"
          ? t("Common:Presentations")
          : t("Common:Other");

  const toggle = () => setIsOpen((open) => !open);

  return (
    <div
      className={classNames(styles.conversionGroup, {
        [styles.isOpen]: withHeading ? isOpen : true,
      })}
    >
      {withHeading ? (
        <div className={classNames(styles.conversionRow, styles.heading)}>
          <button
            type="button"
            className={styles.conversionHeading}
            aria-expanded={isOpen}
            onClick={toggle}
            data-testid={`convert_dialog_group_${group.kind}`}
          >
            <Text as="span" noSelect fontSize="16px" fontWeight={600}>
              {title}
            </Text>
            <ArrowIcon className={styles.conversionArrow} />
          </button>
          <Format format={group.format} />
        </div>
      ) : null}
      <div className={styles.conversionFiles}>
        {group.files.map((item) => (
          <FileRow
            key={item.uniqueId}
            item={item}
            format={group.format}
            getIcon={getIcon}
          />
        ))}
      </div>
    </div>
  );
};

/**
 * The files an upload is about to convert, laid out as the "Download as"
 * panel lays out its files: by type, each file with its icon, its name and
 * the format it becomes.
 */
const ConversionFileList = ({
  groups,
  getIcon,
}: {
  groups: TConversionGroup[];
  getIcon: TGetIcon;
}) => (
  <div data-testid="convert_dialog_file_list">
    {groups.map((group) => (
      <Group key={group.kind} group={group} getIcon={getIcon} />
    ))}
  </div>
);

export default ConversionFileList;
