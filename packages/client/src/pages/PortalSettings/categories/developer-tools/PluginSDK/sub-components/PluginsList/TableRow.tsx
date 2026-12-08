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

import {
  TableCell,
  TableRow as TableRowComponent,
} from "@onlyoffice/apps-ui-kit/components/table";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { ToggleButton } from "@onlyoffice/apps-ui-kit/components/toggle-button";
import { Tooltip } from "@onlyoffice/apps-ui-kit/components/tooltip";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";

import PluginDefaultLogoUrl from "PUBLIC_DIR/images/plugin.default-logo.png";

import {
  canTogglePluginRow,
  isPluginRowChecked,
} from "SRC_DIR/helpers/plugins/rows";

import type { PluginRowProps } from "../../PluginSDK.types";
import { Author, RowNote, VersionText } from "./cells";
import { getContextOptions } from "./getContextOptions";
import {
  getAuthorName,
  getPluginImageUrl,
  getPluginRowTestId,
  type THideableColumn,
} from "./utils";
import styles from "./PluginsList.module.scss";

const TableRow = ({
  row,
  language,
  rights,
  isMe,
  hideColumns,
  hiddenColumns,
  ...actions
}: PluginRowProps & {
  hideColumns: boolean;
  hiddenColumns: THideableColumn[];
}) => {
  const { t } = useTranslation(["WebPlugins", "Common"]);
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const tooltipId = `plugin-tooltip-${row.key}`;
  const toggleId = `plugin-toggle-${row.key}`;
  const testId = getPluginRowTestId(row);

  const cell = (key: THideableColumn, content: React.ReactNode) =>
    hiddenColumns.includes(key) ? <div /> : content;

  return (
    <TableRowComponent
      className={classNames(styles.tableRow, {
        [styles.hideColumns]: hideColumns,
        [styles.activeRow]: isMenuOpen,
      })}
      contextOptions={getContextOptions(t, row, rights, actions)}
      fileContextClick={() => setIsMenuOpen(true)}
      onHideContextMenu={() => setIsMenuOpen(false)}
      dataTestId={testId}
    >
      <TableCell className={styles.nameCell}>
        <img
          className={styles.pluginLogo}
          src={getPluginImageUrl(row) || PluginDefaultLogoUrl}
          alt=""
        />
        <div
          className={styles.nameTitle}
          tabIndex={0}
          data-tooltip-id={tooltipId}
          aria-describedby={isTooltipOpen ? tooltipId : undefined}
          data-testid={`title_${testId}`}
          onFocus={() => setIsTooltipOpen(true)}
          onBlur={() => setIsTooltipOpen(false)}
          onMouseEnter={() => setIsTooltipOpen(true)}
          onMouseLeave={() => setIsTooltipOpen(false)}
        >
          <Text fontWeight={600} truncate>
            {row.title}
          </Text>
        </div>
        <RowNote row={row} />
        {/* Mounted only while open: a controlled react-tooltip closed within
            10 ms of opening never leaves its closing state and stays in the
            page, invisible, until the row unmounts. */}
        {isTooltipOpen ? (
          <Tooltip
            id={tooltipId}
            isOpen
            setIsOpen={setIsTooltipOpen}
            place="bottom"
            maxWidth="300px"
            getContent={() => (
              <div className={styles.nameTooltip}>
                <Text fontSize="12px" fontWeight={600}>
                  {row.title}
                </Text>
                {row.description ? (
                  <Text fontSize="12px" fontWeight={400}>
                    {row.description}
                  </Text>
                ) : null}
              </div>
            )}
          />
        ) : null}
      </TableCell>
      {cell(
        "Description",
        <TableCell>
          <Text
            className={styles.secondaryText}
            fontWeight={600}
            truncate
            title={row.description || undefined}
          >
            {row.description}
          </Text>
        </TableCell>,
      )}
      {cell(
        "Author",
        <TableCell className={styles.authorCell}>
          <Author row={row} isMe={isMe} />
        </TableCell>,
      )}
      {cell(
        "Access",
        <TableCell>
          <Text className={styles.secondaryText} fontWeight={600} truncate>
            {row.owner === "workspace"
              ? t("AccessWorkspace")
              : t("AccessPersonal")}
          </Text>
        </TableCell>,
      )}
      {cell(
        "Scopes",
        <TableCell>
          <Text
            className={styles.secondaryText}
            fontWeight={600}
            truncate
            title={row.scopes.join(", ") || undefined}
          >
            {row.scopes.join(", ")}
          </Text>
        </TableCell>,
      )}
      {cell(
        "Modified",
        <TableCell>
          <Text className={styles.secondaryText} fontWeight={600} truncate>
            {row.createOn ? getCorrectDate(language, row.createOn) : ""}
          </Text>
        </TableCell>,
      )}
      {cell(
        "Version",
        <TableCell>
          <VersionText row={row} />
        </TableCell>,
      )}
      <TableCell>
        <label className={styles.visuallyHidden} htmlFor={toggleId}>
          {`${row.title}, ${getAuthorName(row)}`}
        </label>
        <ToggleButton
          className={classNames(styles.toggleButton, "toggleButton")}
          inputId={toggleId}
          isChecked={isPluginRowChecked(row)}
          isDisabled={!canTogglePluginRow(row, rights)}
          isLoading={actions.isSwitching(row)}
          onChange={() => actions.onToggle(row)}
          dataTestId="enable_plugin_toggle_button"
        />
      </TableCell>
    </TableRowComponent>
  );
};

export default TableRow;
