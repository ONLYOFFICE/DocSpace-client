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

import type { TTranslation } from "@docspace/shared/types";
import {
  settingsColumn,
  type DataTableColumn,
} from "@onlyoffice/apps-ui-kit/components/data-table";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { ToggleButton } from "@onlyoffice/apps-ui-kit/components/toggle-button";
import { Tooltip } from "@onlyoffice/apps-ui-kit/components/tooltip";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";

import PluginDefaultLogoUrl from "PUBLIC_DIR/images/plugin.default-logo.png";

import {
  canTogglePluginRow,
  isPluginRowChecked,
  type TPluginRow,
} from "SRC_DIR/helpers/plugins/rows";

import type { PluginsViewProps } from "../../PluginSDK.types";
import { Author, IncompatibleNote, RowNote, VersionText } from "./cells";
import {
  getAuthorName,
  getPluginAccessName,
  getPluginImageUrl,
  getPluginRowDetails,
  getPluginRowTestId,
  isOwnPluginRow,
  type THideableColumn,
} from "./utils";
import styles from "./PluginsList.module.scss";

const STATE_COLUMN_WIDTH = 110;

type TPluginsColumnsOptions = Pick<
  PluginsViewProps,
  "language" | "rights" | "isSwitching" | "onToggle" | "currentUserId"
> & {
  t: TTranslation;
  hiddenColumns: THideableColumn[];
};

/**
 * The plugin's logo and title, with what is wrong with it. The title tells
 * the description on hover and on keyboard focus.
 */
export const NameCell = ({
  row,
  details,
  withIncompatible = false,
}: {
  row: TPluginRow;
  details?: string;
  withIncompatible?: boolean;
}) => {
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);

  const tooltipId = `plugin-tooltip-${row.key}`;
  const testId = getPluginRowTestId(row);

  return (
    <div className={styles.nameCell}>
      <img
        className={styles.pluginLogo}
        src={getPluginImageUrl(row) || PluginDefaultLogoUrl}
        alt=""
      />
      <div className={styles.nameLines}>
        <div className={styles.nameLine}>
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
          {withIncompatible ? <IncompatibleNote row={row} /> : null}
        </div>
        {details ? (
          <SecondaryText title={details}>{details}</SecondaryText>
        ) : null}
      </div>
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
    </div>
  );
};

/** The switch that turns the plugin on and off, named by the plugin and its author. */
export const StateCell = ({
  row,
  rights,
  isSwitching,
  onToggle,
}: { row: TPluginRow } & Pick<
  TPluginsColumnsOptions,
  "rights" | "isSwitching" | "onToggle"
>) => {
  const toggleId = `plugin-toggle-${row.key}`;

  return (
    <>
      <label className={styles.visuallyHidden} htmlFor={toggleId}>
        {`${row.title}, ${getAuthorName(row)}`}
      </label>
      <ToggleButton
        className={classNames(styles.toggleButton, "toggleButton")}
        inputId={toggleId}
        isChecked={isPluginRowChecked(row)}
        isDisabled={!canTogglePluginRow(row, rights)}
        isLoading={isSwitching(row)}
        onChange={() => onToggle(row)}
        dataTestId="enable_plugin_toggle_button"
      />
    </>
  );
};

const SecondaryText = ({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) => (
  <Text
    className={styles.secondaryText}
    fontWeight={600}
    truncate
    title={title}
  >
    {children}
  </Text>
);

/**
 * The plugins list on the DataTable: Name, then the columns the settings menu
 * shows and hides (Description and Scopes hidden at first), and the switch.
 * Name, Author, Access and Last modified sort.
 */
export const getPluginsColumns = ({
  t,
  language,
  rights,
  isSwitching,
  onToggle,
  currentUserId,
  hiddenColumns,
}: TPluginsColumnsOptions): DataTableColumn<TPluginRow>[] => {
  const hideable = (id: THideableColumn) => ({
    id,
    width: { type: "flex" } as const,
    visible: !hiddenColumns.includes(id),
    hideable: true,
  });

  return [
    {
      id: "Name",
      title: t("Common:Name"),
      width: { type: "fill" },
      sortKey: "name",
      cell: (row, { compact }) => (
        <NameCell
          row={row}
          details={
            compact
              ? getPluginRowDetails(t, row, isOwnPluginRow(row, currentUserId))
              : undefined
          }
          withIncompatible={compact || hiddenColumns.includes("Version")}
        />
      ),
    },
    {
      ...hideable("Description"),
      title: t("Common:DescriptionLabel"),
      cell: (row) => (
        <SecondaryText title={row.description || undefined}>
          {row.description}
        </SecondaryText>
      ),
    },
    {
      ...hideable("Author"),
      title: t("Common:ByAuthor"),
      sortKey: "author",
      cellClassName: styles.authorCell,
      cell: (row) => (
        <Author row={row} isMe={isOwnPluginRow(row, currentUserId)} />
      ),
    },
    {
      ...hideable("Access"),
      title: t("PluginAccess"),
      sortKey: "access",
      cell: (row) => (
        <SecondaryText>{getPluginAccessName(t, row)}</SecondaryText>
      ),
    },
    {
      ...hideable("Scopes"),
      title: t("PluginScopes"),
      cell: (row) => (
        <SecondaryText title={row.scopes.join(", ") || undefined}>
          {row.scopes.join(", ")}
        </SecondaryText>
      ),
    },
    {
      ...hideable("Modified"),
      title: t("Common:LastModified"),
      sortKey: "modified",
      cell: (row) => (
        <SecondaryText>
          {row.createOn ? getCorrectDate(language, row.createOn) : ""}
        </SecondaryText>
      ),
    },
    {
      ...hideable("Version"),
      title: t("Common:Version"),
      cell: (row) => <VersionText row={row} />,
    },
    {
      id: "State",
      title: t("PluginState"),
      width: { type: "fixed", size: STATE_COLUMN_WIDTH },
      cell: (row) => (
        <StateCell
          row={row}
          rights={rights}
          isSwitching={isSwitching}
          onToggle={onToggle}
        />
      ),
    },
    settingsColumn<TPluginRow>({
      title: t("Common:TableSettingsTitle"),
      withContextMenu: true,
      // The old table's id for the row menu, which the plugin specs look for.
      contextMenuButtonTestId: "context-menu-button",
    }),
  ];
};
