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

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import classNames from "classnames";

import { Events } from "@docspace/shared/enums";
import useViewEffect from "@onlyoffice/apps-ui-kit/hooks/useViewEffect";
import {
  DataTable,
  createLocalStorageWidths,
  type DataTableApi,
  type DataTableRenderRowProps,
  type DataTableSort,
} from "@onlyoffice/apps-ui-kit/components/data-table";
import type { TTheme } from "@onlyoffice/apps-ui-kit/providers/theme/themes";

import { getInitialSortOrder } from "SRC_DIR/helpers/columnSortOrder";
import { setPersistedString } from "SRC_DIR/store/utils/persistence";

import {
  filesColumnsRecord,
  findSectionColumn,
  getFilesColumns,
  restoreFilesColumns,
} from "./columns/filesColumns";
import {
  SECTIONS,
  isFilesSection,
  readColumnFlags,
  type TSection,
} from "./columns/sections";
import type {
  TFilesColumnFlags,
  TFilesColumnsOptions,
  TFilesTableItem,
} from "./DataTableView.types";
import { FilesDataTableRow } from "./row/FilesDataTableRow";
import { FILES_DATA_TABLE_LIST_CLASS } from "./listClass";
import {
  FilesTableContext,
  type TFilesTableValue,
} from "./row/FilesTableContext";
import { useStickyHeaderTop } from "SRC_DIR/components/DataTable/useStickyHeaderTop";
import sectionTableStyles from "SRC_DIR/components/DataTable/DataTable.module.scss";

import { useTagCount } from "./useTagCount";
import styles from "./DataTableView.module.scss";

const VIRTUALIZE = { innerClassName: FILES_DATA_TABLE_LIST_CLASS };

type InjectedProps = {
  rows: TFilesTableItem[];
  viewAs: string;
  setViewAs: (viewAs: string) => void;
  hasMoreFiles: boolean;
  fetchMoreFiles: () => Promise<unknown>;
  filter: TStore["filesStore"]["filter"];
  currentDeviceType: TStore["settingsStore"]["currentDeviceType"];
  theme: TTheme;
  sideColor: string;
  isPublicRoom: boolean;
  isPersonalReadOnly: boolean;
  showSettings: boolean;
  section: TSection;
  /** tableStore resolves a documents section, not the Contacts one the route is headed for. */
  inFilesScope: boolean;
  columnFlags: TFilesColumnFlags;
  tableStorageName: string;
  columnWidthsStorageName: string;
  restoreColumns: (section: TSection, options: TFilesColumnsOptions) => void;
  setColumnEnable: TStore["tableStore"]["setColumnEnable"];
  highlightFile: TStore["filesStore"]["highlightFile"];
  scrollToItem: TStore["filesStore"]["scrollToItem"];
  setScrollToItem: TStore["filesStore"]["setScrollToItem"];
  selectedFolderTitle: string;
  canCreateSecurity?: boolean;
  disableDrag: boolean;
  setDropTargetPreview: (title: string | null) => void;
  withContentSelection: boolean;
  indexColumnSize: number;
  isIndexEditingMode: boolean;
  changeIndex: TStore["filesActionsStore"]["changeIndex"];
  roomsFilter: TStore["filesStore"]["roomsFilter"];
  setRoomsFilter: TStore["filesStore"]["setRoomsFilter"];
  setIsLoading: (isLoading: boolean) => void;
  showStorageInfo: boolean;
  isDefaultRoomsQuotaSet: boolean;
  isArchiveFolder: boolean;
  isIndexedFolder: boolean;
  isExternalShareRestricted: boolean;
  blockExistingLinksOnRestrict: boolean;
};

const getRowKey = (item: TFilesTableItem) =>
  `${item.isFolder ? "folder" : "file"}_${item.id}`;

/**
 * The documents list on the ui-kit DataTable. Visible columns stay in
 * `tableStore`, in the record format the old table kept; widths go to the
 * DataTable's own record, one per section.
 */
const DataTableView = ({
  rows,
  viewAs,
  setViewAs,
  hasMoreFiles,
  fetchMoreFiles,
  filter,
  currentDeviceType,
  theme,
  sideColor,
  isPublicRoom,
  isPersonalReadOnly,
  showSettings,
  section,
  inFilesScope,
  columnFlags,
  tableStorageName,
  columnWidthsStorageName,
  restoreColumns,
  setColumnEnable,
  highlightFile,
  scrollToItem,
  setScrollToItem,
  selectedFolderTitle,
  canCreateSecurity,
  disableDrag,
  setDropTargetPreview,
  withContentSelection,
  indexColumnSize,
  isIndexEditingMode,
  changeIndex,
  roomsFilter,
  setRoomsFilter,
  setIsLoading,
  showStorageInfo,
  isDefaultRoomsQuotaSet,
  isArchiveFolder,
  isIndexedFolder,
  isExternalShareRestricted,
  blockExistingLinksOnRestrict,
}: InjectedProps) => {
  const { t } = useTranslation(["Files", "Common"]);

  useViewEffect({ view: viewAs, setView: setViewAs, currentDeviceType });

  const { tagCount, tagsHeaderRef } = useTagCount();

  const tableValue = useMemo<TFilesTableValue>(
    () => ({
      tagCount,
      // Only the rooms list marks restricted rooms, as in the old rows.
      isExternalShareRestricted:
        section === SECTIONS.rooms && isExternalShareRestricted,
      blockExistingLinksOnRestrict,
    }),
    [
      tagCount,
      section,
      isExternalShareRestricted,
      blockExistingLinksOnRestrict,
    ],
  );

  // The injector hands a new object on every render; the columns are rebuilt
  // only when a flag actually changes.
  const flagsKey = JSON.stringify(columnFlags);
  const flags = useMemo(
    () => JSON.parse(flagsKey) as TFilesColumnFlags,
    [flagsKey],
  );

  // Only the reorder arrows read it, so the columns are not rebuilt when the
  // table turns compact outside reordering.
  const [isCompact, setIsCompact] = useState(false);
  const compact = isIndexEditingMode && isCompact;

  const options: TFilesColumnsOptions = useMemo(
    () => ({
      t,
      sideColor,
      flags,
      isPublicRoom,
      isPersonalReadOnly,
      showSettings,
      indexColumnSize,
      isIndexEditingMode,
      compact,
      showStorageInfo,
      isDefaultRoomsQuotaSet,
      isArchiveFolder,
      tagsHeaderRef,
    }),
    [
      t,
      sideColor,
      flags,
      isPublicRoom,
      isPersonalReadOnly,
      showSettings,
      indexColumnSize,
      isIndexEditingMode,
      compact,
      showStorageInfo,
      isDefaultRoomsQuotaSet,
      isArchiveFolder,
      tagsHeaderRef,
    ],
  );

  // The old header's mount (`restoreFilesColumns`), before paint, so the first
  // frame already has the right columns.
  //
  // Not while tableStore resolves the Contacts keys, which it does from the
  // moment the route heads there until this view unmounts, and back on the
  // way here: the documents columns stored under them broke the Contacts
  // tables.
  useLayoutEffect(() => {
    if (!inFilesScope) return;

    restoreColumns(section, options);
    // Only when the section changes, as in the old header.
  }, [tableStorageName, inFilesScope]);

  const columns = useMemo(
    () => getFilesColumns(section, options),
    [section, options],
  );

  const widthStorage = useMemo(
    () => createLocalStorageWidths(columnWidthsStorageName),
    [columnWidthsStorageName],
  );

  // The rooms lists sort through their own filter.
  const sortFilter = section.rooms ? roomsFilter : filter;
  const sortBy = sortFilter.sortBy ?? "";
  const sortDesc = sortFilter.sortOrder === "descending";

  const sort: DataTableSort = useMemo(
    () => ({ key: sortBy, desc: sortDesc }),
    [sortBy, sortDesc],
  );

  // The old header's onFilter and onRoomsFilter: a new sort key, or the other
  // order of this one, with the section loader on until the list comes back.
  const onSortChange = useCallback(
    (nextSortBy: string) => {
      const newFilter = sortFilter.clone();

      if (newFilter.sortBy !== nextSortBy) {
        newFilter.sortBy = nextSortBy as typeof newFilter.sortBy;
        newFilter.sortOrder = getInitialSortOrder(nextSortBy);
      } else {
        newFilter.sortOrder =
          newFilter.sortOrder === "ascending" ? "descending" : "ascending";
      }

      setIsLoading(true);
      if (section.rooms) setRoomsFilter(newFilter as typeof roomsFilter);

      window.DocSpace.navigate(
        `${window.DocSpace.location.pathname}?${newFilter.toUrlParams()}`,
      );
    },
    [sortFilter, section.rooms, setIsLoading, setRoomsFilter],
  );

  const onColumnVisibilityChange = useCallback(
    (id: string, visible: boolean) => {
      if (!findSectionColumn(section, options, id) || flags[id] === visible)
        return;

      setColumnEnable(id);

      setPersistedString(
        tableStorageName,
        filesColumnsRecord(section, { ...flags, [id]: visible }, options),
      );

      window.dispatchEvent(new Event(Events.CHANGE_COLUMN));
    },
    [section, flags, options, setColumnEnable, tableStorageName],
  );

  const loadMore = useMemo(
    () => ({ hasMore: hasMoreFiles, onLoadMore: fetchMoreFiles }),
    [hasMoreFiles, fetchMoreFiles],
  );

  const highlightId = highlightFile.id;
  const highlightIsExst = highlightFile.isExst;
  const isIndexing = !!section.withIndex;

  // The old table's row with the client's HOCs around the ui-kit row.
  const renderRow = useCallback(
    ({ row, index, rowProps }: DataTableRenderRowProps<TFilesTableItem>) => (
      <FilesDataTableRow
        item={row}
        index={index}
        itemIndex={index}
        rowProps={rowProps}
        theme={theme}
        isHighlight={
          // Loose on purpose: ids arrive as strings or numbers, as in the old table.
          highlightId == row.id ? highlightIsExst === !row.fileExst : null
        }
        selectedFolderTitle={selectedFolderTitle}
        canCreateSecurity={canCreateSecurity}
        disableDrag={disableDrag}
        setDropTargetPreview={setDropTargetPreview}
        isIndexing={isIndexing}
        onEditIndex={changeIndex}
      />
    ),
    [
      isIndexing,
      changeIndex,
      theme,
      highlightId,
      highlightIsExst,
      selectedFolderTitle,
      canCreateSecurity,
      disableDrag,
      setDropTargetPreview,
    ],
  );

  // A created or moved item is scrolled into view by its index; the old table
  // multiplied the index by 40 while its rows were 48 high.
  const apiRef = useRef<DataTableApi>(null);

  const tableRef = useRef<HTMLDivElement>(null);
  useStickyHeaderTop(tableRef);

  useEffect(() => {
    if (!scrollToItem) return;

    const index = rows.findIndex(
      (row) =>
        row.id === scrollToItem.id &&
        (!scrollToItem.type ||
          (scrollToItem.type === "folder") === !!row.isFolder),
    );
    if (index === -1) return;

    apiRef.current?.scrollToIndex(index, { align: "auto" });
    setScrollToItem(null);
  }, [scrollToItem, rows, setScrollToItem]);

  return (
    <FilesTableContext value={tableValue}>
      <DataTable<TFilesTableItem>
        id="table-container"
        headerId="table-container_caption-header"
        testId="files-data-table"
        // The old table's test ids, which the client's specs scope to.
        headerTestId="table-header"
        bodyTestId="table-body"
        ariaLabel={t("Common:Documents")}
        columns={columns}
        rows={rows}
        getRowKey={getRowKey}
        // An indexed folder keeps its own order wherever it is shown, a
        // shared one included, so its header sorts nothing, as the old one.
        sort={isIndexedFolder ? undefined : sort}
        onSortChange={isIndexedFolder ? undefined : onSortChange}
        onColumnVisibilityChange={onColumnVisibilityChange}
        onCompactChange={setIsCompact}
        widthStorage={widthStorage}
        renderRow={renderRow}
        virtualize={VIRTUALIZE}
        loadMore={loadMore}
        apiRef={apiRef}
        ref={tableRef}
        className={classNames(sectionTableStyles.sectionTable, styles.table, {
          [sectionTableStyles.noSelect]: !withContentSelection,
        })}
      />
    </FilesTableContext>
  );
};

export default inject<TStore>(
  ({
    filesStore,
    settingsStore,
    publicRoomStore,
    treeFoldersStore,
    tableStore,
    selectedFolderStore,
    uploadDataStore,
    hotkeyStore,
    indexingStore,
    filesActionsStore,
    clientLoadingStore,
    currentQuotaStore,
    filesSettingsStore,
  }) => {
    const {
      filter,
      roomsFilter,
      setRoomsFilter,
      filesList,
      viewAs,
      setViewAs,
      hasMoreFiles,
      fetchMoreFiles,
      highlightFile,
      scrollToItem,
      setScrollToItem,
      disableDrag,
    } = filesStore;
    const { theme, currentDeviceType, isFrame, frameConfig } = settingsStore;

    // Body renders this view only for the scopes SECTIONS describes.
    const { tableScope } = tableStore;
    const inFilesScope = isFilesSection(tableScope);
    const section = SECTIONS[inFilesScope ? tableScope : "files"];

    return {
      rows: filesList as TFilesTableItem[],
      viewAs,
      setViewAs,
      hasMoreFiles,
      fetchMoreFiles,
      filter,
      currentDeviceType,
      theme,
      sideColor: theme.filesSection.tableView.row.sideColor,
      isPublicRoom: publicRoomStore.isPublicRoom,
      isPersonalReadOnly: !!treeFoldersStore.isPersonalReadOnly,
      showSettings: isFrame ? !!frameConfig?.showSettings : true,
      section,
      inFilesScope,
      columnFlags: readColumnFlags(section, tableStore),
      tableStorageName: tableStore.tableStorageName,
      columnWidthsStorageName: tableStore.columnWidthsStorageName,
      restoreColumns: (section: TSection, options: TFilesColumnsOptions) =>
        restoreFilesColumns(section, options, tableStore),
      setColumnEnable: tableStore.setColumnEnable,
      highlightFile,
      scrollToItem,
      setScrollToItem,
      selectedFolderTitle: selectedFolderStore.title,
      canCreateSecurity: selectedFolderStore.security?.Create,
      disableDrag,
      setDropTargetPreview:
        uploadDataStore.primaryProgressDataStore.setDropTargetPreview,
      withContentSelection: hotkeyStore.withContentSelection,
      indexColumnSize: filesStore.indexColumnSize,
      isIndexEditingMode: indexingStore.isIndexEditingMode,
      changeIndex: filesActionsStore.changeIndex,
      roomsFilter,
      setRoomsFilter,
      setIsLoading: clientLoadingStore.setIsSectionBodyLoading,
      showStorageInfo: currentQuotaStore.showStorageInfo,
      isDefaultRoomsQuotaSet: currentQuotaStore.isDefaultRoomsQuotaSet,
      isArchiveFolder: !!treeFoldersStore.isArchiveFolder,
      isIndexedFolder: !!selectedFolderStore.isIndexedFolder,
      isExternalShareRestricted:
        !!filesSettingsStore.isExternalShareRestricted &&
        !!filesSettingsStore.externalShareApplyToRooms,
      blockExistingLinksOnRestrict:
        !!filesSettingsStore.blockExistingLinksOnRestrict,
    };
  },
)(observer(DataTableView));
