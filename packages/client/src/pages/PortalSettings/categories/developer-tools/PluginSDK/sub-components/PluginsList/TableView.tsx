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

import { useRef, useState } from "react";
import { observer } from "mobx-react";
import classNames from "classnames";

import {
  TableBody,
  TableContainer,
} from "@onlyoffice/apps-ui-kit/components/table";

import type { PluginsViewProps } from "../../PluginSDK.types";
import TableHeader from "./TableHeader";
import TableRow from "./TableRow";
import {
  readHiddenColumns,
  saveHiddenColumns,
  type THideableColumn,
  type TPluginsSort,
} from "./utils";
import styles from "./PluginsList.module.scss";

const TABLE_VERSION = "3";
const COLUMNS_SIZE = `pluginsColumnsSize_ver-${TABLE_VERSION}`;
const INFO_PANEL_COLUMNS_SIZE = `infoPanelPluginsColumnsSize_ver-${TABLE_VERSION}`;
const HIDDEN_COLUMNS = `pluginsHiddenColumns_ver-${TABLE_VERSION}`;

const emptyAsyncCallback = async () => {};

const TableView = ({
  rows,
  sectionWidth,
  currentUserId,
  isFileDragOver,
  sort,
  onSort,
  ...props
}: PluginsViewProps & {
  sectionWidth: number;
  sort: TPluginsSort;
  onSort: (sortBy: string) => void;
}) => {
  const tableRef = useRef<HTMLDivElement>(null);
  const [hideColumns, setHideColumns] = useState(false);

  const columnStorageName = `${COLUMNS_SIZE}=${currentUserId}`;
  const columnInfoPanelStorageName = `${INFO_PANEL_COLUMNS_SIZE}=${currentUserId}`;
  const hiddenColumnsStorageName = `${HIDDEN_COLUMNS}=${currentUserId}`;

  const [hiddenColumns, setHiddenColumns] = useState(() =>
    readHiddenColumns(hiddenColumnsStorageName),
  );

  const onColumnChange = (key: string) => {
    const column = key as THideableColumn;
    const next = hiddenColumns.includes(column)
      ? hiddenColumns.filter((hidden) => hidden !== column)
      : [...hiddenColumns, column];

    saveHiddenColumns(hiddenColumnsStorageName, next);
    setHiddenColumns(next);
  };

  return (
    <TableContainer
      className={classNames(styles.tableWrapper, {
        [styles.fileDragOver]: isFileDragOver,
      })}
      forwardedRef={tableRef as React.RefObject<HTMLDivElement>}
      useReactWindow
    >
      <TableHeader
        tableRef={tableRef}
        sectionWidth={sectionWidth}
        columnStorageName={columnStorageName}
        columnInfoPanelStorageName={columnInfoPanelStorageName}
        setHideColumns={setHideColumns}
        hiddenColumns={hiddenColumns}
        onColumnChange={onColumnChange}
        sort={sort}
        onSort={onSort}
      />
      <TableBody
        itemHeight={49}
        useReactWindow
        infoPanelVisible={false}
        columnStorageName={columnStorageName}
        columnInfoPanelStorageName={columnInfoPanelStorageName}
        filesLength={rows.length}
        itemCount={rows.length}
        hasMoreFiles={false}
        fetchMoreFiles={emptyAsyncCallback}
      >
        {rows.map((row) => (
          <TableRow
            key={row.key}
            row={row}
            hideColumns={hideColumns}
            hiddenColumns={hiddenColumns}
            isMe={!row.system && row.createBy?.id === currentUserId}
            {...props}
          />
        ))}
      </TableBody>
    </TableContainer>
  );
};

export default observer(TableView);
