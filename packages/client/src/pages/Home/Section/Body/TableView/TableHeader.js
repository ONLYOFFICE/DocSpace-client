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

import React from "react";
import { TableHeader } from "@onlyoffice/apps-ui-kit/components/table";
import { inject, observer } from "mobx-react";
import { withTranslation } from "react-i18next";
import { Events, SortByFieldName } from "@docspace/shared/enums";
import { getInitialSortOrder } from "SRC_DIR/helpers/columnSortOrder";

class FilesTableHeader extends React.Component {
  constructor(props) {
    super(props);

    const defaultColumns = this.getDefaultColumns();
    const columns = props.getColumns(defaultColumns);

    const storageColumns = localStorage.getItem(props.tableStorageName);
    const splitColumns = storageColumns && storageColumns.split(",");
    const resetColumnsSize =
      (splitColumns && splitColumns.length !== columns.length) || !splitColumns;

    if (!storageColumns) {
      const tableColumns = columns.map((c) => c.enable && c.key);
      this.setTableColumns(tableColumns);
    }

    this.state = {
      columns,
      resetColumnsSize,
      columnStorageName: props.columnStorageName,
      columnInfoPanelStorageName: props.columnInfoPanelStorageName,
      sortBy: props.isRooms ? props.roomsFilter.sortBy : props.filter.sortBy,
      sortOrder: props.isRooms
        ? props.roomsFilter.sortOrder
        : props.filter.sortOrder,
    };

    this.isBeginScrolling = false;
  }

  componentDidMount() {
    this.customScrollElm = document.getElementsByClassName("section-scroll")[0];
    this.customScrollElm?.addEventListener("scroll", this.onBeginScroll);
  }

  componentDidUpdate(prevProps) {
    const {
      isRooms,
      isTrashFolder,
      columnStorageName,
      columnInfoPanelStorageName,
      isRecentFolder,
      isSharedWithMeFolder,
      isFavoritesFolder,
      isArchiveFolder,
      isIndexEditingMode,
      showStorageInfo,
      indexColumnSize,
      roomsFilter,
      filter,
      changeDocumentsTabs,
      withContent,
      headerBorder,
      isInSharedFolder,
      isSkillSet,
    } = this.props;

    const sortBy = isRooms ? roomsFilter.sortBy : filter.sortBy;
    const sortOrder = isRooms ? roomsFilter.sortOrder : filter.sortOrder;

    const { sortBy: stateSortBy, sortOrder: stateSortOrder } = this.state;

    if (
      isArchiveFolder !== prevProps.isArchiveFolder ||
      indexColumnSize !== prevProps.indexColumnSize ||
      isIndexEditingMode !== prevProps.isIndexEditingMode ||
      isRooms !== prevProps.isRooms ||
      isTrashFolder !== prevProps.isTrashFolder ||
      columnStorageName !== prevProps.columnStorageName ||
      columnInfoPanelStorageName !== prevProps.columnInfoPanelStorageName ||
      isRecentFolder !== prevProps.isRecentFolder ||
      isSharedWithMeFolder !== prevProps.isSharedWithMeFolder ||
      isFavoritesFolder !== prevProps.isFavoritesFolder ||
      showStorageInfo !== prevProps.showStorageInfo ||
      isInSharedFolder !== prevProps.isInSharedFolder ||
      isSkillSet !== prevProps.isSkillSet ||
      this.props.isSkillSetsList !== prevProps.isSkillSetsList ||
      this.props.isKnowledgeBasesList !== prevProps.isKnowledgeBasesList ||
      this.props.isKnowledgeBase !== prevProps.isKnowledgeBase ||
      (!changeDocumentsTabs && sortBy !== stateSortBy) ||
      (!changeDocumentsTabs && sortOrder !== stateSortOrder)
    ) {
      return this.updateTableColumns();
    }

    const { columns } = this.state;

    if (withContent !== prevProps.withContent) {
      const columnIndex = columns.findIndex((c) => c.key === "Share");
      if (columnIndex === -1) return;

      columns[columnIndex].enable = withContent;
      this.setState({ columns });
    }

    if (headerBorder) {
      const elem = document.getElementById("table-container_caption-header");
      elem?.classList?.add("hotkeys-lengthen-header");
    } else {
      const elem = document.getElementById("table-container_caption-header");
      elem?.classList?.remove("hotkeys-lengthen-header");
    }
  }

  componentWillUnmount() {
    this.customScrollElm?.removeEventListener("scroll", this.onBeginScroll);
  }

  onBeginScroll = () => {
    const { firstElemChecked, headerBorder } = this.props;

    const currentScrollPosition = this.customScrollElm.scrollTop;
    const elem = document.getElementById("table-container_caption-header");

    if (currentScrollPosition === 0) {
      this.isBeginScrolling = false;

      headerBorder && elem?.classList?.add("hotkeys-lengthen-header");

      !firstElemChecked && elem?.classList?.remove("lengthen-header");
      return;
    }

    if (!this.isBeginScrolling) {
      elem?.classList?.remove("hotkeys-lengthen-header");
      elem?.classList?.add("lengthen-header");
    }

    this.isBeginScrolling = true;
  };

  setTableColumns = (tableColumns) => {
    const { tableStorageName } = this.props;
    localStorage.setItem(tableStorageName, tableColumns);
  };

  updateTableColumns = () => {
    const {
      isRooms,
      getColumns,
      columnStorageName,
      columnInfoPanelStorageName,
      tableStorageName,
      roomsFilter,
      filter,
    } = this.props;

    const defaultColumns = this.getDefaultColumns();

    const columns = getColumns(defaultColumns);
    const storageColumns = localStorage.getItem(tableStorageName);
    const splitColumns = storageColumns && storageColumns.split(",");
    const resetColumnsSize =
      (splitColumns && splitColumns.length !== columns.length) || !splitColumns;

    if (!storageColumns) {
      const tableColumns = columns.map((c) => c.enable && c.key);
      this.setTableColumns(tableColumns);
    }

    const sortBy = isRooms ? roomsFilter.sortBy : filter.sortBy;
    const sortOrder = isRooms ? roomsFilter.sortOrder : filter.sortOrder;

    this.setState({
      columns,
      resetColumnsSize,
      columnStorageName,
      columnInfoPanelStorageName,
      sortBy,
      sortOrder,
    });
  };

  getDefaultColumns = () => {
    const {
      isRooms,
      isTrashFolder,
      isRecentFolder,
      isFavoritesFolder,
      isTemplatesFolder,
      isIndexing,
      isSharedWithMeFolder,
      isInSharedFolder,
    } = this.props;

    if (isSharedWithMeFolder || isInSharedFolder)
      return this.getSharedWithMeFolderColumns();
    if (isTemplatesFolder) return this.getTemplatesColumns();
    if (this.props.isSkillSetsList) return this.getSkillSetsColumns();
    if (this.props.isKnowledgeBasesList)
      return this.getKnowledgeBasesColumns();
    if (isRooms) return this.getRoomsColumns();
    if (isTrashFolder) return this.getTrashFolderColumns();
    if (isRecentFolder) return this.getRecentFolderColumns();
    if (isFavoritesFolder) return this.getFavoritesFolderColumns();
    if (this.props.isSkillSet) return this.getSkillsColumns();
    if (this.props.isKnowledgeBase) return this.getKnowledgeFilesColumns();
    if (isIndexing) return this.getIndexingColumns();
    return this.getFilesColumns();
  };

  // The Knowledge bases list: every row is a base, with how many agents use
  // it, its owner and its last change. Its type and tags are not columns here.
  getKnowledgeBasesColumns = () => {
    const {
      t,
      roomColumnNameIsEnabled,
      usedByKnowledgeBasesColumnIsEnabled,
      ownerKnowledgeBasesColumnIsEnabled,
      activityKnowledgeBasesColumnIsEnabled,
      storageKnowledgeBasesColumnIsEnabled,
    } = this.props;

    const columns = [
      {
        key: "Name",
        title: t("Common:Label"),
        resizable: true,
        enable: roomColumnNameIsEnabled,
        default: true,
        sortBy: SortByFieldName.Name,
        minWidth: 210,
        onClick: this.onRoomsFilter,
      },
      {
        key: "UsedByKnowledgeBases",
        title: t("Common:UsedBy"),
        enable: usedByKnowledgeBasesColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
      {
        key: "OwnerKnowledgeBases",
        title: t("Common:Owner"),
        enable: ownerKnowledgeBasesColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Author,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      },
      {
        key: "ActivityKnowledgeBases",
        title: t("Common:LastModified"),
        enable: activityKnowledgeBasesColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.ModifiedDate,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      },
    ];

    // The storage and quota of each base, as the rooms list has them.
    const storageColumn = this.getAiRoomsStorageColumn(
      "StorageKnowledgeBases",
      storageKnowledgeBasesColumnIsEnabled,
    );
    if (storageColumn) columns.push(storageColumn);

    return columns;
  };

  // The Storage column of a list of the AI section: shown to who sees the
  // storage statistics, titled with the quota while the AI Chat quota
  // setting is on (isDefaultRoomsQuotaSet holds it in the AI section).
  getAiRoomsStorageColumn = (key, enable) => {
    const { t, showStorageInfo, isDefaultRoomsQuotaSet } = this.props;

    if (!showStorageInfo) return null;

    return {
      key,
      title: isDefaultRoomsQuotaSet
        ? t("Common:StorageAndQuota")
        : t("Common:Storage"),
      enable,
      sortBy: SortByFieldName.UsedSpace,
      resizable: true,
      onChange: this.onColumnChange,
      onClick: this.onRoomsFilter,
    };
  };

  // An open knowledge base lists what was added to it: how large each file
  // is, who added it and when.
  getKnowledgeFilesColumns = () => {
    const {
      t,
      nameColumnIsEnabled,
      sizeKnowledgeFileColumnIsEnabled,
      authorKnowledgeFileColumnIsEnabled,
      createdKnowledgeFileColumnIsEnabled,
    } = this.props;

    return [
      {
        key: "Name",
        title: t("Common:Label"),
        resizable: true,
        enable: nameColumnIsEnabled,
        default: true,
        sortBy: SortByFieldName.Name,
        minWidth: 210,
        onClick: this.onFilter,
      },
      {
        key: "SizeKnowledgeFile",
        title: t("Common:Size"),
        enable: sizeKnowledgeFileColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Size,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "AuthorKnowledgeFile",
        title: t("Common:AddedBy"),
        enable: authorKnowledgeFileColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Author,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "CreatedKnowledgeFile",
        title: t("Common:Added"),
        enable: createdKnowledgeFileColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.CreationDate,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
    ];
  };

  // The Skill sets list: every row is a set, told by how many skills it has
  // and how many agents use it.
  getSkillSetsColumns = () => {
    const {
      t,
      roomColumnNameIsEnabled,
      skillsSkillSetsColumnIsEnabled,
      usedBySkillSetsColumnIsEnabled,
      ownerSkillSetsColumnIsEnabled,
      activitySkillSetsColumnIsEnabled,
      storageSkillSetsColumnIsEnabled,
    } = this.props;

    const columns = [
      {
        key: "Name",
        title: t("Common:Label"),
        resizable: true,
        enable: roomColumnNameIsEnabled,
        default: true,
        sortBy: SortByFieldName.Name,
        minWidth: 210,
        onClick: this.onRoomsFilter,
      },
      {
        key: "SkillsSkillSets",
        title: t("Common:Skills"),
        enable: skillsSkillSetsColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
      {
        key: "UsedBySkillSets",
        title: t("Common:UsedBy"),
        enable: usedBySkillSetsColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
      {
        key: "OwnerSkillSets",
        title: t("Common:Owner"),
        enable: ownerSkillSetsColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Author,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      },
      {
        key: "ActivitySkillSets",
        title: t("Common:LastModified"),
        enable: activitySkillSetsColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.ModifiedDate,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      },
    ];

    // The storage and quota of each set, as the rooms list has them.
    const storageColumn = this.getAiRoomsStorageColumn(
      "StorageSkillSets",
      storageSkillSetsColumnIsEnabled,
    );
    if (storageColumn) columns.push(storageColumn);

    return columns;
  };

  // An open skill set lists skills: what each is for, not what file it is.
  getSkillsColumns = () => {
    const {
      t,
      nameColumnIsEnabled,
      descriptionSkillColumnIsEnabled,
      modifiedSkillColumnIsEnabled,
    } = this.props;

    return [
      {
        key: "Name",
        title: t("Common:Label"),
        resizable: true,
        enable: nameColumnIsEnabled,
        default: true,
        sortBy: SortByFieldName.Name,
        minWidth: 210,
        onClick: this.onFilter,
      },
      {
        key: "DescriptionSkill",
        title: t("Common:DescriptionLabel"),
        enable: descriptionSkillColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
      {
        key: "ModifiedSkill",
        title: t("Common:LastModified"),
        enable: modifiedSkillColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.ModifiedDate,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
    ];
  };

  getFilesColumns = () => {
    const {
      t,
      isPublicRoom,
      authorColumnIsEnabled,
      nameColumnIsEnabled,
      typeColumnIsEnabled,
      sizeColumnIsEnabled,
      createdColumnIsEnabled,
      modifiedColumnIsEnabled,
      erasureColumnIsEnabled,
      isPersonalReadOnly,
    } = this.props;

    const authorBlock = !isPublicRoom
      ? {
          key: "Author",
          title: t("Common:ByAuthor"),
          enable: authorColumnIsEnabled,
          resizable: true,
          sortBy: SortByFieldName.Author,
          // onClick: this.onFilter,
          onChange: this.onColumnChange,
        }
      : {};

    const erasureBlock = isPersonalReadOnly
      ? {
          key: "Erasure",
          title: t("Common:ByErasure"),
          enable: erasureColumnIsEnabled,
          resizable: true,
          sortBy: SortByFieldName.ModifiedDate,
          onClick: this.onFilter,
          onChange: this.onColumnChange,
        }
      : {};

    const columns = [
      {
        key: "Name",
        title: t("Common:Label"),
        resizable: true,
        enable: nameColumnIsEnabled,
        default: true,
        sortBy: SortByFieldName.Name,
        minWidth: 210,
        onClick: this.onFilter,
      },
      { ...authorBlock },
      {
        key: "Created",
        title: t("Common:ByCreation"),
        enable: createdColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.CreationDate,
        // onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "Modified",
        title: t("Common:ByLastModified"),
        enable: modifiedColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.ModifiedDate,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      { ...erasureBlock },
      {
        key: "Size",
        title: t("Common:Size"),
        enable: sizeColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Size,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "Type",
        title: t("Common:Type"),
        enable: typeColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Type,
        // onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
    ];

    return [...columns];
  };

  getIndexingColumns = () => {
    const {
      t,
      isPublicRoom,
      indexColumnSize,
      authorVDRColumnIsEnabled,
      indexVDRColumnIsEnabled,
      nameColumnIsEnabled,
      createdVDRColumnIsEnabled,
      modifiedVDRColumnIsEnabled,
      sizeVDRColumnIsEnabled,
      typeVDRColumnIsEnabled,
    } = this.props;

    const authorBlock = !isPublicRoom
      ? {
          key: "AuthorIndexing",
          title: t("Common:ByAuthor"),
          enable: authorVDRColumnIsEnabled,
          resizable: true,
          sortBy: SortByFieldName.Author,
          // onClick: this.onFilter,
          onChange: this.onColumnChange,
        }
      : {};

    const columns = [
      {
        key: "Index",
        title: "#",
        enable: indexVDRColumnIsEnabled,
        minWidth: indexColumnSize,
        resizable: false,
        isShort: true,
      },
      {
        key: "Name",
        title: t("Common:Label"),
        resizable: true,
        enable: nameColumnIsEnabled,
        default: true,
        sortBy: SortByFieldName.Name,
        minWidth: 210,
        onClick: this.onFilter,
      },
      { ...authorBlock },
      {
        key: "CreatedIndexing",
        title: t("Common:ByCreation"),
        enable: createdVDRColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.CreationDate,
        // onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "ModifiedIndexing",
        title: t("Common:ByLastModified"),
        enable: modifiedVDRColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.ModifiedDate,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "SizeIndexing",
        title: t("Common:Size"),
        enable: sizeVDRColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Size,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "TypeIndexing",
        title: t("Common:Type"),
        enable: typeVDRColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Type,
        // onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
    ];

    return [...columns];
  };

  getSharedWithMeFolderColumns = () => {
    const {
      t,
      nameColumnIsEnabled,
      authorShareWithMeColumnIsEnabled,
      accessLevelShareWithMeColumnIsEnabled,
      sharedByShareWithMeColumnIsEnabled,
      modifiedShareWithMeColumnIsEnabled,
      sizeShareWithMeColumnIsEnabled,
      typeShareWithMeColumnIsEnabled,
      isInSharedFolder,
      isPublicRoom,
    } = this.props;

    const sharedByBlock =
      !isPublicRoom && !isInSharedFolder
        ? {
            key: "SharedByShareWithMe",
            title: t("Common:SharedBy"),
            enable: sharedByShareWithMeColumnIsEnabled,
            resizable: true,
            onChange: this.onColumnChange,
          }
        : {
            key: "sharedBy-empty-key",
          };

    const author = !isPublicRoom
      ? {
          key: "AuthorShareWithMe",
          title: t("Common:ByAuthor"),
          enable: authorShareWithMeColumnIsEnabled,
          resizable: true,
          onChange: this.onColumnChange,
        }
      : { key: "author-empty-key" };

    const columns = [
      {
        key: "Name",
        title: t("Common:Label"),
        default: true,
        resizable: true,
        minWidth: 210,
        enable: nameColumnIsEnabled,
        sortBy: SortByFieldName.Name,
        onClick: this.onFilter,
      },
      sharedByBlock,
      author,
      {
        key: "AccessLevelShareWithMe",
        title: t("Common:AccessLevel"),
        enable: accessLevelShareWithMeColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
      {
        key: "ModifiedShareWithMe",
        title: t("Common:ByLastModified"),
        enable: modifiedShareWithMeColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.ModifiedDate,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "SizeShareWithMe",
        title: t("Common:Size"),
        enable: sizeShareWithMeColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Size,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "TypeShareWithMe",
        title: t("Common:Type"),
        enable: typeShareWithMeColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
    ];

    return columns;
  };

  getRecentFolderColumns = () => {
    const {
      t,
      nameColumnIsEnabled,
      locationRecentColumnIsEnabled,
      lastOpenedRecentColumnIsEnabled,
      authorRecentColumnIsEnabled,
      sizeRecentColumnIsEnabled,
      typeRecentColumnIsEnabled,
    } = this.props;

    const columns = [
      {
        key: "Name",
        title: t("Common:Label"),
        resizable: true,
        enable: nameColumnIsEnabled,
        default: true,
        minWidth: 210,
      },
      {
        key: "AuthorRecent",
        title: t("Common:ByAuthor"),
        enable: authorRecentColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
      {
        key: "LocationRecent",
        title: t("Common:Location"),
        enable: locationRecentColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
      {
        key: "LastOpenedRecent",
        title: t("Common:LastOpened"),
        enable: lastOpenedRecentColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
      {
        key: "SizeRecent",
        title: t("Common:Size"),
        enable: sizeRecentColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
      {
        key: "TypeRecent",
        title: t("Common:Type"),
        enable: typeRecentColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
    ];
    return [...columns];
  };

  getFavoritesFolderColumns = () => {
    const {
      t,
      nameColumnIsEnabled,
      locationFavoritesColumnIsEnabled,
      authorFavoritesColumnIsEnabled,
      sizeFavoritesColumnIsEnabled,
      typeFavoritesColumnIsEnabled,
      modifiedFavoritesColumnIsEnabled,
    } = this.props;

    const columns = [
      {
        key: "Name",
        title: t("Common:Label"),
        resizable: true,
        enable: nameColumnIsEnabled,
        default: true,
        minWidth: 210,
      },
      {
        key: "AuthorFavorites",
        title: t("Common:ByAuthor"),
        enable: authorFavoritesColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
      {
        key: "LocationFavorites",
        title: t("Common:Location"),
        enable: locationFavoritesColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
      {
        key: "ModifiedFavorites",
        title: t("Common:ByLastModified"),
        enable: modifiedFavoritesColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.ModifiedDate,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "SizeFavorites",
        title: t("Common:Size"),
        enable: sizeFavoritesColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
      {
        key: "TypeFavorites",
        title: t("Common:Type"),
        enable: typeFavoritesColumnIsEnabled,
        resizable: true,
        onChange: this.onColumnChange,
      },
    ];
    return [...columns];
  };

  getTrashFolderColumns = () => {
    const {
      t,
      nameColumnIsEnabled,
      locationColumnIsEnabled,
      authorTrashColumnIsEnabled,
      createdTrashColumnIsEnabled,
      erasureColumnIsEnabled,
      sizeTrashColumnIsEnabled,
      typeTrashColumnIsEnabled,
    } = this.props;

    const columns = [
      {
        key: "Name",
        title: t("Common:Label"),
        resizable: true,
        enable: nameColumnIsEnabled,
        default: true,
        sortBy: SortByFieldName.Name,
        minWidth: 210,
        onClick: this.onFilter,
      },
      {
        key: "Location",
        title: t("Common:Location"),
        enable: locationColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Location,
        // onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "AuthorTrash",
        title: t("Common:ByAuthor"),
        enable: authorTrashColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Author,
        // onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "CreatedTrash",
        title: t("Common:ByCreation"),
        enable: createdTrashColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.CreationDate,
        // onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "Erasure",
        title: t("Common:ByErasure"),
        enable: erasureColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.ModifiedDate,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "SizeTrash",
        title: t("Common:Size"),
        enable: sizeTrashColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Size,
        onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
      {
        key: "TypeTrash",
        title: t("Common:Type"),
        enable: typeTrashColumnIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Type,
        // onClick: this.onFilter,
        onChange: this.onColumnChange,
      },
    ];

    return [...columns];
  };

  getRoomsColumns = () => {
    const {
      t,
      isDefaultRoomsQuotaSet,
      showStorageInfo,
      isArchiveFolder,
      roomColumnNameIsEnabled,
      roomColumnOwnerIsEnabled,
      roomColumnActivityIsEnabled,
      roomQuotaColumnIsEnable,
      roomColumnTypeIsEnabled,
      roomColumnTagsIsEnabled,
      isAiSectionFolder,
    } = this.props;

    const columns = [
      {
        key: "Name",
        title: t("Common:Label"),
        resizable: true,
        enable: roomColumnNameIsEnabled,
        default: true,
        sortBy: SortByFieldName.Name,
        minWidth: 210,
        onClick: this.onRoomsFilter,
      },
      // The lists of the AI section (AI Workspace, Skills, Knowledge) hold
      // rooms of one type each, so they have no Type column: neither in the
      // table nor among the columns to switch on.
      ...(isAiSectionFolder
        ? []
        : [
            {
              key: "Type",
              title: t("Common:Type"),
              enable: roomColumnTypeIsEnabled,
              resizable: true,
              sortBy: SortByFieldName.RoomType,
              onChange: this.onColumnChange,
              onClick: this.onRoomsFilter,
            },
          ]),
      {
        key: "Tags",
        title: t("Common:Tags"),
        enable: roomColumnTagsIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Tags,
        withTagRef: true,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      },
      {
        key: "Owner",
        title: t("Common:Owner"),
        enable: roomColumnOwnerIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Author,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      },
      {
        key: "Activity",
        title: t("LastActivity"),
        enable: roomColumnActivityIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.ModifiedDate,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      },
    ];

    showStorageInfo &&
      columns.splice(columns.length, 0, {
        key: "Storage",
        title:
          isDefaultRoomsQuotaSet && !isArchiveFolder
            ? t("Common:StorageAndQuota")
            : t("Common:Storage"),
        enable: roomQuotaColumnIsEnable,
        sortBy: SortByFieldName.UsedSpace,
        resizable: true,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      });

    return [...columns];
  };

  getTemplatesColumns = () => {
    const {
      t,
      showStorageInfo,
      isDefaultRoomsQuotaSet,
      isArchiveFolder,
      roomColumnNameIsEnabled,
      templatesRoomColumnTypeIsEnabled,
      templateRoomColumnTagsIsEnabled,
      templatesRoomColumnOwnerIsEnabled,
      templateRoomColumnActivityIsEnabled,
      templateRoomQuotaColumnIsEnable,
    } = this.props;

    const columns = [
      {
        key: "Name",
        title: t("Common:Label"),
        resizable: true,
        enable: roomColumnNameIsEnabled,
        default: true,
        sortBy: SortByFieldName.Name,
        minWidth: 210,
        onClick: this.onRoomsFilter,
      },
      {
        key: "TypeTemplates",
        title: t("Common:Type"),
        enable: templatesRoomColumnTypeIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.RoomType,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      },
      {
        key: "TagsTemplates",
        title: t("Common:Tags"),
        enable: templateRoomColumnTagsIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Tags,
        withTagRef: true,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      },
      {
        key: "OwnerTemplates",
        title: t("Common:Owner"),
        enable: templatesRoomColumnOwnerIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.Author,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      },
      {
        key: "ActivityTemplates",
        title: t("LastActivity"),
        enable: templateRoomColumnActivityIsEnabled,
        resizable: true,
        sortBy: SortByFieldName.ModifiedDate,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      },
    ];

    showStorageInfo &&
      columns.splice(columns.length, 0, {
        key: "StorageTemplates",
        title:
          isDefaultRoomsQuotaSet && !isArchiveFolder
            ? t("Common:StorageAndQuota")
            : t("Common:Storage"),
        enable: templateRoomQuotaColumnIsEnable,
        sortBy: SortByFieldName.UsedSpace,
        resizable: true,
        onChange: this.onColumnChange,
        onClick: this.onRoomsFilter,
      });

    return [...columns];
  };

  onColumnChange = (key) => {
    const { columns } = this.state;
    const { setColumnEnable } = this.props;

    const columnIndex = columns.findIndex((c) => c.key === key);
    if (columnIndex === -1) return;

    setColumnEnable(key);

    columns[columnIndex].enable = !columns[columnIndex].enable;
    this.setState({ columns });

    const tableColumns = columns.map((c) => c.enable && c.key);
    this.setTableColumns(tableColumns);

    const event = new Event(Events.CHANGE_COLUMN);

    window.dispatchEvent(event);
  };

  onFilter = (sortBy) => {
    const { filter, setIsLoading } = this.props;
    const newFilter = filter.clone();

    if (newFilter.sortBy !== sortBy) {
      newFilter.sortBy = sortBy;
      newFilter.sortOrder = getInitialSortOrder(sortBy);
    } else {
      newFilter.sortOrder =
        newFilter.sortOrder === "ascending" ? "descending" : "ascending";
    }

    setIsLoading(true);

    window.DocSpace.navigate(
      `${window.DocSpace.location.pathname}?${newFilter.toUrlParams()}`,
    );
  };

  onRoomsFilter = (sortBy) => {
    const { roomsFilter, setIsLoading, navigate, location, setRoomsFilter } =
      this.props;

    const newFilter = roomsFilter.clone();

    if (newFilter.sortBy !== sortBy) {
      newFilter.sortBy = sortBy;
      newFilter.sortOrder = getInitialSortOrder(sortBy);
    } else {
      newFilter.sortOrder =
        newFilter.sortOrder === "ascending" ? "descending" : "ascending";
    }

    setIsLoading(true);
    setRoomsFilter(newFilter);
    navigate(`${location.pathname}?${newFilter.toUrlParams()}`);
  };

  render() {
    const {
      t,
      containerRef,
      isHeaderChecked,
      firstElemChecked,
      sortingVisible,
      infoPanelVisible,

      tagRef,
      setHideColumns,
      isFrame,
      showSettings,

      isIndexing,
      isIndexEditingMode,
    } = this.props;

    const {
      columns,
      resetColumnsSize,
      columnStorageName,
      columnInfoPanelStorageName,
      sortBy,
      sortOrder,
    } = this.state;

    return (
      <TableHeader
        isLengthenHeader={firstElemChecked || isHeaderChecked}
        checkboxSize="32px"
        sorted={sortOrder === "descending"}
        sortBy={sortBy}
        containerRef={containerRef}
        columns={columns}
        columnStorageName={columnStorageName}
        columnInfoPanelStorageName={columnInfoPanelStorageName}
        resetColumnsSize={resetColumnsSize}
        isIndexing={isIndexing}
        sortingVisible={isIndexing ? false : sortingVisible}
        isIndexEditingMode={isIndexEditingMode}
        infoPanelVisible={infoPanelVisible}
        useReactWindow
        tagRef={tagRef}
        setHideColumns={setHideColumns}
        settingsTitle={t("Common:TableSettingsTitle")}
        showSettings={isFrame ? showSettings : true}
      />
    );
  }
}

export default inject(
  ({
    settingsStore,
    filesStore,
    selectedFolderStore,
    treeFoldersStore,
    tableStore,
    publicRoomStore,
    clientLoadingStore,
    infoPanelStore,
    currentQuotaStore,
    indexingStore,
  }) => {
    const { isVisible: infoPanelVisible } = infoPanelStore;

    const {
      isDefaultRoomsQuotaSet,
      isDefaultAIAgentsQuotaSet,
      showStorageInfo,
    } = currentQuotaStore;

    const { isIndexEditingMode } = indexingStore;

    const {
      isHeaderChecked,

      filter,

      canShare,
      firstElemChecked,
      headerBorder,
      roomsFilter,
      setRoomsFilter,
      indexColumnSize,
    } = filesStore;
    const {
      isArchiveFolder,
      isTrashFolder,
      isTemplatesFolder,
      isPersonalReadOnly,
      isRecentFolder,
      isFavoritesFolder,
      isSharedWithMeFolder,
      isInSharedFolder,
      isAiSectionFolder,
    } = treeFoldersStore;
    const withContent = canShare;
    const sortingVisible = true;
    const { isFrame, frameConfig } = settingsStore;

    const {
      tableStorageName,
      columnStorageName,
      columnInfoPanelStorageName,

      nameColumnIsEnabled,
      authorColumnIsEnabled,
      authorTrashColumnIsEnabled,
      createdColumnIsEnabled,
      createdTrashColumnIsEnabled,
      modifiedColumnIsEnabled,
      locationColumnIsEnabled,
      erasureColumnIsEnabled,
      sizeColumnIsEnabled,
      sizeTrashColumnIsEnabled,
      typeColumnIsEnabled,
      typeTrashColumnIsEnabled,

      roomColumnNameIsEnabled,
      roomColumnTypeIsEnabled,
      roomColumnTagsIsEnabled,
      roomColumnOwnerIsEnabled,
      roomColumnActivityIsEnabled,
      roomQuotaColumnIsEnable,

      authorShareWithMeColumnIsEnabled,
      accessLevelShareWithMeColumnIsEnabled,
      sharedByShareWithMeColumnIsEnabled,
      modifiedShareWithMeColumnIsEnabled,
      sizeShareWithMeColumnIsEnabled,
      typeShareWithMeColumnIsEnabled,

      locationRecentColumnIsEnabled,
      lastOpenedRecentColumnIsEnabled,
      authorRecentColumnIsEnabled,
      sizeRecentColumnIsEnabled,
      typeRecentColumnIsEnabled,

      locationFavoritesColumnIsEnabled,
      authorFavoritesColumnIsEnabled,
      sizeFavoritesColumnIsEnabled,
      typeFavoritesColumnIsEnabled,
      modifiedFavoritesColumnIsEnabled,

      indexVDRColumnIsEnabled,
      authorVDRColumnIsEnabled,
      modifiedVDRColumnIsEnabled,
      createdVDRColumnIsEnabled,
      sizeVDRColumnIsEnabled,
      typeVDRColumnIsEnabled,

      templatesRoomColumnTypeIsEnabled,
      templateRoomColumnTagsIsEnabled,
      templatesRoomColumnOwnerIsEnabled,
      templateRoomColumnActivityIsEnabled,
      templateRoomQuotaColumnIsEnable,

      descriptionSkillColumnIsEnabled,
      modifiedSkillColumnIsEnabled,
      isSkillSet,
      isSkillSetsList,
      skillsSkillSetsColumnIsEnabled,
      usedBySkillSetsColumnIsEnabled,
      ownerSkillSetsColumnIsEnabled,
      activitySkillSetsColumnIsEnabled,
      storageSkillSetsColumnIsEnabled,
      isKnowledgeBasesList,
      isKnowledgeBase,
      usedByKnowledgeBasesColumnIsEnabled,
      ownerKnowledgeBasesColumnIsEnabled,
      activityKnowledgeBasesColumnIsEnabled,
      storageKnowledgeBasesColumnIsEnabled,
      sizeKnowledgeFileColumnIsEnabled,
      authorKnowledgeFileColumnIsEnabled,
      createdKnowledgeFileColumnIsEnabled,

      getColumns,
      setColumnEnable,
    } = tableStore;

    const { isPublicRoom, publicRoomKey } = publicRoomStore;

    const { changeDocumentsTabs, isIndexedFolder } = selectedFolderStore;

    return {
      setRoomsFilter,
      isHeaderChecked,
      filter,
      selectedFolderId: selectedFolderStore.id,
      isSkillSet,
      descriptionSkillColumnIsEnabled,
      modifiedSkillColumnIsEnabled,
      isSkillSetsList,
      skillsSkillSetsColumnIsEnabled,
      usedBySkillSetsColumnIsEnabled,
      ownerSkillSetsColumnIsEnabled,
      activitySkillSetsColumnIsEnabled,
      storageSkillSetsColumnIsEnabled,
      isKnowledgeBasesList,
      isKnowledgeBase,
      usedByKnowledgeBasesColumnIsEnabled,
      ownerKnowledgeBasesColumnIsEnabled,
      activityKnowledgeBasesColumnIsEnabled,
      storageKnowledgeBasesColumnIsEnabled,
      sizeKnowledgeFileColumnIsEnabled,
      authorKnowledgeFileColumnIsEnabled,
      createdKnowledgeFileColumnIsEnabled,
      withContent,
      sortingVisible,

      isIndexing: isIndexedFolder,

      setIsLoading: clientLoadingStore.setIsSectionBodyLoading,

      roomsFilter,

      firstElemChecked,
      headerBorder,

      infoPanelVisible,

      tableStorageName,
      columnStorageName,
      columnInfoPanelStorageName,

      nameColumnIsEnabled,
      authorColumnIsEnabled,
      authorTrashColumnIsEnabled,
      createdColumnIsEnabled,
      createdTrashColumnIsEnabled,
      modifiedColumnIsEnabled,
      locationColumnIsEnabled,
      erasureColumnIsEnabled,
      sizeColumnIsEnabled,
      sizeTrashColumnIsEnabled,
      typeColumnIsEnabled,
      typeTrashColumnIsEnabled,

      roomColumnNameIsEnabled,
      roomColumnTypeIsEnabled,
      roomColumnTagsIsEnabled,
      roomColumnOwnerIsEnabled,
      roomColumnActivityIsEnabled,
      roomQuotaColumnIsEnable,

      authorShareWithMeColumnIsEnabled,
      accessLevelShareWithMeColumnIsEnabled,
      sharedByShareWithMeColumnIsEnabled,
      modifiedShareWithMeColumnIsEnabled,
      sizeShareWithMeColumnIsEnabled,
      typeShareWithMeColumnIsEnabled,

      locationRecentColumnIsEnabled,
      lastOpenedRecentColumnIsEnabled,
      authorRecentColumnIsEnabled,
      sizeRecentColumnIsEnabled,
      typeRecentColumnIsEnabled,

      locationFavoritesColumnIsEnabled,
      authorFavoritesColumnIsEnabled,
      sizeFavoritesColumnIsEnabled,
      typeFavoritesColumnIsEnabled,
      modifiedFavoritesColumnIsEnabled,

      indexVDRColumnIsEnabled,
      authorVDRColumnIsEnabled,
      modifiedVDRColumnIsEnabled,
      createdVDRColumnIsEnabled,
      sizeVDRColumnIsEnabled,
      typeVDRColumnIsEnabled,

      templatesRoomColumnTypeIsEnabled,
      templateRoomColumnTagsIsEnabled,
      templatesRoomColumnOwnerIsEnabled,
      templateRoomColumnActivityIsEnabled,
      templateRoomQuotaColumnIsEnable,

      getColumns,
      setColumnEnable,
      isTrashFolder,
      isTemplatesFolder,
      isPublicRoom,
      publicRoomKey,

      isFrame,
      isRecentFolder,
      isInSharedFolder,
      isSharedWithMeFolder,
      isFavoritesFolder,
      showSettings: frameConfig?.showSettings,
      // The AI section lists follow the AI Chat quota setting.
      isDefaultRoomsQuotaSet: isAiSectionFolder
        ? isDefaultAIAgentsQuotaSet
        : isDefaultRoomsQuotaSet,
      showStorageInfo,
      isArchiveFolder,
      isAiSectionFolder,
      isIndexEditingMode,

      indexColumnSize,
      changeDocumentsTabs,
      isPersonalReadOnly,
    };
  },
)(
  withTranslation(["Files", "Common", "Translations", "Notifications"])(
    observer(FilesTableHeader),
  ),
);

