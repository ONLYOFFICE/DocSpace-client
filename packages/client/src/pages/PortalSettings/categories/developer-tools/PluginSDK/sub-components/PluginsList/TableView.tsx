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

import { useCallback, useMemo, useRef, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import classNames from "classnames";

import {
  DataTable,
  createLocalStorageWidths,
  type DataTableRowState,
  type DataTableSort,
} from "@onlyoffice/apps-ui-kit/components/data-table";

import sectionTableStyles from "SRC_DIR/components/DataTable/DataTable.module.scss";
import { useStickyHeaderTop } from "SRC_DIR/components/DataTable/useStickyHeaderTop";
import type { TPluginRow } from "SRC_DIR/helpers/plugins/rows";

import type { PluginsViewProps } from "../../PluginSDK.types";
import { getContextOptions } from "./getContextOptions";
import { getPluginsColumns } from "./pluginsColumns";
import {
  getPluginRowTestId,
  HIDEABLE_COLUMNS,
  readHiddenColumns,
  saveHiddenColumns,
  type THideableColumn,
  type TPluginsSort,
} from "./utils";
import styles from "./PluginsList.module.scss";

const TABLE_VERSION = "3";
const HIDDEN_COLUMNS = `pluginsHiddenColumns_ver-${TABLE_VERSION}`;
const COLUMN_WIDTHS = "pluginsColumnsWidths_ver-1";

const getRowKey = (row: TPluginRow) => row.key;

const isHideable = (id: string): id is THideableColumn =>
  (HIDEABLE_COLUMNS as readonly string[]).includes(id);

/** The plugins of the portal and its members on the ui-kit DataTable. */
const TableView = ({
  rows,
  currentUserId,
  isFileDragOver,
  sort,
  onSort,
  language,
  rights,
  ...actions
}: PluginsViewProps & {
  sort: TPluginsSort;
  onSort: (sortBy: string) => void;
}) => {
  const { t } = useTranslation(["WebPlugins", "Common"]);

  const hiddenColumnsStorageName = `${HIDDEN_COLUMNS}=${currentUserId}`;

  const [hiddenColumns, setHiddenColumns] = useState(() =>
    readHiddenColumns(hiddenColumnsStorageName),
  );

  const onColumnVisibilityChange = useCallback(
    (id: string, visible: boolean) => {
      if (!isHideable(id)) return;

      const next = visible
        ? hiddenColumns.filter((hidden) => hidden !== id)
        : [...hiddenColumns, id];

      saveHiddenColumns(hiddenColumnsStorageName, next);
      setHiddenColumns(next);
    },
    [hiddenColumns, hiddenColumnsStorageName],
  );

  const { isSwitching, onToggle } = actions;

  const columns = useMemo(
    () =>
      getPluginsColumns({
        t,
        language,
        rights,
        isSwitching,
        onToggle,
        currentUserId,
        hiddenColumns,
      }),
    [t, language, rights, isSwitching, onToggle, currentUserId, hiddenColumns],
  );

  const tableSort: DataTableSort = useMemo(
    () => ({ key: sort.sortBy, desc: sort.descending }),
    [sort],
  );

  const widthStorage = useMemo(
    () => createLocalStorageWidths(`${COLUMN_WIDTHS}=${currentUserId}`),
    [currentUserId],
  );

  const getRowProps = useCallback(
    (row: TPluginRow): DataTableRowState => ({
      testId: getPluginRowTestId(row),
      contextMenu: {
        options: getContextOptions(t, row, rights, actions),
      },
    }),
    [t, rights, actions],
  );

  const tableRef = useRef<HTMLDivElement>(null);
  useStickyHeaderTop(tableRef, { belowPinned: true });

  return (
    <DataTable<TPluginRow>
      ref={tableRef}
      ariaLabel={t("Common:Plugins")}
      columns={columns}
      rows={rows}
      getRowKey={getRowKey}
      getRowProps={getRowProps}
      sort={tableSort}
      onSortChange={onSort}
      onColumnVisibilityChange={onColumnVisibilityChange}
      widthStorage={widthStorage}
      virtualize
      className={classNames(sectionTableStyles.settingsTable, {
        [styles.fileDragOver]: isFileDragOver,
      })}
    />
  );
};

export default observer(TableView);
