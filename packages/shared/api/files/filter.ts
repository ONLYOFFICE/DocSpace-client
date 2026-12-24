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

// @ts-nocheck

import type { FoldersApiGetFolderByFolderIdRequest } from "@onlyoffice/docspace-api-sdk";

import {
  ApplyFilterOption,
  FilterLocation,
  FilterType,
  SearchArea,
} from "../../enums";
import {
  getObjectByLocation,
  toUrlParams,
  getCategoryType,
} from "../../utils/common";
import {
  parseMetadataFilters,
  parseMetadataTemplateId,
} from "../../utils/metadata";
import type { TMetadataFilterCondition } from "../metadata/types";
import { TViewAs, TSortOrder, TSortBy, ValueOf } from "../../types";
import { validateAndFixObject } from "../../utils/filterValidator";
import { CategoryType } from "../../constants";

const DEFAULT_PAGE = 0;
const DEFAULT_PAGE_COUNT = 25;
const DEFAULT_TOTAL = 0;
const DEFAULT_SORT_BY: TSortBy | null = "DateAndTime";
const DEFAULT_SORT_ORDER: TSortOrder | null = "descending";
const DEFAULT_VIEW: TViewAs = "row";
const DEFAULT_FILTER_TYPE: FilterType | null = null;
const DEFAULT_SEARCH_TYPE: boolean | null = null; // withSubfolders
const DEFAULT_SEARCH: string | null = null;
const DEFAULT_AUTHOR_TYPE: string | null = null;
const DEFAULT_SHARED_BY_TYPE: string | null = null;
const DEFAULT_ROOM_ID: number | null = null;
const DEFAULT_FOLDER = "@my";
const DEFAULT_SEARCH_IN_CONTENT: boolean | null = null;
const DEFAULT_EXCLUDE_SUBJECT: boolean | null = null;
const DEFAULT_APPLY_FILTER_OPTION: ApplyFilterOption | null = null;
const DEFAULT_EXTENSION: string | null = null;
const DEFAULT_SEARCH_AREA: number | SearchArea | null = null;
const DEFAULT_KEY: string | null = null;
const DEFAULT_LOCATION: FilterLocation | null = null;

const SEARCH_TYPE = "withSubfolders";
const AUTHOR_TYPE = "authorType";
const SHARED_BY = "sharedBy";
const FILTER_TYPE = "filterType";
const ROOM_ID = "roomId";
const SEARCH = "search";
const SORT_BY = "sortby";
const SORT_ORDER = "sortorder";
const VIEW_AS = "viewas";
const PAGE = "page";
const PAGE_COUNT = "count";
const FOLDER = "folder";
const PREVIEW = "preview";
const SEARCH_IN_CONTENT = "searchInContent";
const EXCLUDE_SUBJECT = "excludeSubject";
const APPLY_FILTER_OPTION = "applyFilterOption";
const EXTENSION = "extension";
const SEARCH_AREA = "searchArea";
const KEY = "key";
const DATE = "date";
const TAGS = "tags";
const LOCATION = "location";
const AREA = "area";
const PARENT_ID = "parentId";
const FOLDER_TYPE = "folderType";
const METADATA_TEMPLATE_ID = "metadataTemplateId";
const METADATA_FILTERS = "metadataFilters";

// TODO: add next params
// subjectGroup bool
// subjectID

// The `folderType` URL value can be a single string ("5"), a repeated-key
// array (["16", "19"]) or a comma-joined string ("16,19") — normalize all
// three into a number list for the API (`List<FolderType>` on the server).
const parseFolderTypes = (value: unknown): number[] | null => {
  if (value == null) return null;

  const list = (Array.isArray(value) ? value : String(value).split(","))
    .map(Number)
    .filter((item) => !Number.isNaN(item));

  return list.length ? list : null;
};

// Params of the rooms list's own filter, which a files URL does not take: the
// room type an AI section list is narrowed to, and the tab it is on. Built
// while such a list is on screen (opening one of its rooms, a sidebar entry),
// a files URL would carry them on into the room and from there into Files.
const ROOMS_LIST_PARAMS = ["type", "tab"];

const getOtherSearchParams = () => {
  const searchParams = new URLSearchParams(window.location.search);

  const filterSearchParams = [
    ...ROOMS_LIST_PARAMS,
    SEARCH_TYPE,
    AUTHOR_TYPE,
    SHARED_BY,
    FILTER_TYPE,
    ROOM_ID,
    SEARCH,
    SORT_BY,
    SORT_ORDER,
    VIEW_AS,
    PAGE,
    PAGE_COUNT,
    FOLDER,
    SEARCH_IN_CONTENT,
    EXCLUDE_SUBJECT,
    APPLY_FILTER_OPTION,
    EXTENSION,
    SEARCH_AREA,
    KEY,
    DATE,
    TAGS,
    LOCATION,
    AREA,
    PARENT_ID,
    FOLDER_TYPE,
    METADATA_TEMPLATE_ID,
    METADATA_FILTERS,
  ];

  filterSearchParams.forEach((param) => {
    const keys = Array.from(searchParams.keys());
    const keyToDelete = keys.find(
      (key) => key.toLowerCase() === param.toLowerCase(),
    );
    if (keyToDelete) {
      searchParams.delete(keyToDelete);
    }
  });

  return searchParams.toString();
};

export const typeDefinition = {
  filterType: Object.values(FilterType).map((value) => String(value)), // enum FilterType
  applyFilterOption: Object.values(ApplyFilterOption), // enum ApplyFilterOption
  sortBy: [
    "DateAndTime",
    "DateAndTimeCreation",
    "AZ",
    "Type",
    "Size",
    "Title",
    "Author",
  ] as TSortBy[], // type TSortBy
  sortOrder: ["ascending", "descending"] as TSortOrder[], // type TSortOrder
};

class FilesFilter {
  page: number;

  pageCount: number;

  sortBy: TSortBy | null;

  sortOrder: TSortOrder | null;

  viewAs: TViewAs;

  filterType: FilterType | null;

  withSubfolders: boolean | null;

  search: string | null;

  roomId: number | null;

  authorType: string | null;

  sharedBy: string | null;

  total: number;

  folder: string;

  searchInContent: boolean | null;

  excludeSubject: boolean | null;

  applyFilterOption: ApplyFilterOption | null;

  extension: string | null;

  startIndex: number | null = null;

  searchArea: number | null = null;

  key: string | null = null;

  location: FilterLocation | null = null;

  parentId: number | string | null;

  folderType: number[] | null = null;

  metadataTemplateId: number | null = null;

  metadataFilters: TMetadataFilterCondition[] | null = null;

  static getDefault(
    options: {
      pageCount?: number;
      total?: number;
      categoryType?: ValueOf<typeof CategoryType>;
    } = {},
  ) {
    const {
      pageCount = DEFAULT_PAGE_COUNT,
      total = DEFAULT_TOTAL,
      categoryType = CategoryType.Personal,
    } = options;

    const filter = new FilesFilter(DEFAULT_PAGE, pageCount, total);

    switch (categoryType) {
      case CategoryType.Recent:
        filter.sortBy = null;
        filter.sortOrder = null;
        filter.folder = "@recent";
        break;
      case CategoryType.SharedWithMe:
        filter.folder = "@share";
        break;
      case CategoryType.Favorite:
        filter.folder = "@favorites";
        break;
      case CategoryType.Trash:
        filter.folder = "@trash";
        break;
      default:
    }

    return filter;
  }

  static getFilter(location: Location): FilesFilter {
    if (!location) return this.getDefault();

    const categoryType = getCategoryType(location);

    const urlFilter = getObjectByLocation(location);

    const defaultFilter = FilesFilter.getDefault({ categoryType });

    if (!urlFilter) return defaultFilter;

    const filterType =
      (urlFilter[FILTER_TYPE] && +urlFilter[FILTER_TYPE]) ||
      defaultFilter.filterType;

    const authorType =
      (urlFilter[AUTHOR_TYPE] &&
        urlFilter[AUTHOR_TYPE].includes("_") &&
        urlFilter[AUTHOR_TYPE]) ||
      defaultFilter.authorType;

    const sharedBy = urlFilter[SHARED_BY] || defaultFilter.sharedBy;

    const roomId = urlFilter[ROOM_ID] || defaultFilter.roomId;
    const withSubfolders =
      (urlFilter[SEARCH_TYPE] && urlFilter[SEARCH_TYPE]) ||
      defaultFilter.withSubfolders;
    const search = urlFilter[SEARCH] || defaultFilter.search;
    const sortBy = urlFilter[SORT_BY] || defaultFilter.sortBy;
    const viewAs = urlFilter[VIEW_AS] || defaultFilter.viewAs;
    const sortOrder = urlFilter[SORT_ORDER] || defaultFilter.sortOrder;
    const page =
      (urlFilter[PAGE] && +urlFilter[PAGE] - 1) || defaultFilter.page;
    const pageCount =
      (urlFilter[PAGE_COUNT] && +urlFilter[PAGE_COUNT]) ||
      defaultFilter.pageCount;
    const folder = urlFilter[FOLDER] || defaultFilter.folder;
    const searchInContent =
      urlFilter[SEARCH_IN_CONTENT] || defaultFilter.searchInContent;
    const excludeSubject =
      urlFilter[EXCLUDE_SUBJECT] || defaultFilter.excludeSubject;
    const applyFilterOption =
      urlFilter[APPLY_FILTER_OPTION] || defaultFilter.applyFilterOption;
    const extension = urlFilter[EXTENSION] || defaultFilter.extension;
    const searchArea =
      (urlFilter[SEARCH_AREA] && urlFilter[SEARCH_AREA]) ||
      defaultFilter.searchArea;
    const key = (urlFilter[KEY] && urlFilter[KEY]) || defaultFilter.key;
    const locationFilter =
      (urlFilter[LOCATION] && +urlFilter[LOCATION]) || defaultFilter.location;

    const newFilter = new FilesFilter(
      page,
      pageCount,
      defaultFilter.total,
      sortBy,
      sortOrder,
      viewAs,
      filterType,
      withSubfolders,
      search,
      roomId,
      authorType,
      folder,
      searchInContent,
      excludeSubject,
      applyFilterOption,
      extension,
      searchArea,
      key,
      locationFilter,
      sharedBy,
    );

    if (urlFilter[PARENT_ID]) newFilter.parentId = urlFilter[PARENT_ID];
    newFilter.folderType = parseFolderTypes(urlFilter[FOLDER_TYPE]);
    newFilter.metadataTemplateId = parseMetadataTemplateId(
      urlFilter[METADATA_TEMPLATE_ID],
    );
    newFilter.metadataFilters = parseMetadataFilters(
      urlFilter[METADATA_FILTERS],
    );

    return newFilter;
  }

  constructor(
    page = DEFAULT_PAGE,
    pageCount = DEFAULT_PAGE_COUNT,
    total = DEFAULT_TOTAL,
    sortBy = DEFAULT_SORT_BY,
    sortOrder = DEFAULT_SORT_ORDER,
    viewAs = DEFAULT_VIEW,
    filterType = DEFAULT_FILTER_TYPE,
    withSubfolders = DEFAULT_SEARCH_TYPE,
    search = DEFAULT_SEARCH,
    roomId = DEFAULT_ROOM_ID,
    authorType = DEFAULT_AUTHOR_TYPE,
    folder = DEFAULT_FOLDER,
    searchInContent = DEFAULT_SEARCH_IN_CONTENT,
    excludeSubject = DEFAULT_EXCLUDE_SUBJECT,
    applyFilterOption = DEFAULT_APPLY_FILTER_OPTION,
    extension = DEFAULT_EXTENSION,
    searchArea = DEFAULT_SEARCH_AREA,
    key = DEFAULT_KEY,
    location = DEFAULT_LOCATION,
    sharedBy = DEFAULT_SHARED_BY_TYPE,
    parentId: number | string | null = null,
  ) {
    this.page = page;
    this.pageCount = pageCount;
    this.sortBy = sortBy;
    this.sortOrder = sortOrder;
    this.viewAs = viewAs;
    this.filterType = filterType;
    this.withSubfolders = withSubfolders;
    this.search = search;
    this.roomId = roomId;
    this.authorType = authorType;
    this.total = total;
    this.folder = folder;
    this.searchInContent = searchInContent;
    this.excludeSubject = excludeSubject;
    this.applyFilterOption = applyFilterOption;
    this.extension = extension;
    this.searchArea = searchArea;
    this.key = key;
    this.location = location;
    this.sharedBy = sharedBy;
    this.parentId = parentId;
  }

  getStartIndex = () => {
    return this.page * this.pageCount;
  };

  hasNext = () => {
    return this.total - this.getStartIndex() > this.pageCount;
  };

  hasPrev = () => {
    return this.page > 0;
  };

  private getApiDto = () => {
    const fixedValidObject = validateAndFixObject(this, typeDefinition);

    const {
      authorType,
      filterType,
      page,
      pageCount,
      search,
      sortBy,
      roomId,
      sortOrder,
      withSubfolders,
      startIndex,
      searchInContent,
      excludeSubject,
      applyFilterOption,
      extension,
      searchArea,
      location,
      sharedBy,
    } = fixedValidObject;

    const isFilterSet =
      filterType ||
      (search ?? "").trim() ||
      authorType ||
      this.hasMetadataFilter() ||
      (applyFilterOption != null && applyFilterOption !== ApplyFilterOption.All)
        ? (withSubfolders ?? "false")
        : "false";

    const userIdOrGroupId =
      authorType && authorType.includes("_")
        ? authorType.slice(authorType.indexOf("_") + 1)
        : null;

    return {
      count: pageCount,
      startIndex: startIndex || this.getStartIndex(),
      page,
      sortby: sortBy,
      sortOrder,
      filterType,
      filterValue: (search ?? "").trim(),
      withSubfolders: isFilterSet,
      roomId,
      userIdOrGroupId,
      searchInContent,
      excludeSubject,
      applyFilterOption,
      extension,
      searchArea,
      location,
      sharedBy,
      parentId: this.parentId,
      folderType: this.folderType,
      metadataTemplateId: this.metadataTemplateId,
      metadataFilters: this.metadataFilters?.length
        ? this.metadataFilters
        : null,
    };
  };

  toApiUrlParams = () => {
    return toUrlParams(this.getApiDto(), true);
  };

  toApiParams = (): Omit<FoldersApiGetFolderByFolderIdRequest, "folderId"> => {
    const {
      page,
      searchInContent,
      parentId,
      sortby: sortBy,
      withSubfolders: withSubFolders,
      folderType,
      metadataFilters,
      ...dto
    } = this.getApiDto();

    const params = Object.fromEntries(
      Object.entries({ ...dto, sortBy, withSubFolders, folderType }).filter(
        ([, value]) => value,
      ),
    );

    return metadataFilters
      ? { ...params, metadataFilters: JSON.stringify(metadataFilters) }
      : params;
  };

  toUrlParams = () => {
    const fixedValidObject = validateAndFixObject(this, typeDefinition);

    const {
      authorType,
      filterType,
      folder,
      page,
      pageCount,
      search,
      sortBy,
      sortOrder,
      withSubfolders,
      roomId,
      searchInContent,
      excludeSubject,
      applyFilterOption,
      extension,
      searchArea,
      key,
      location,
      sharedBy,
    } = fixedValidObject;

    const dtoFilter: { [key: string]: unknown } = {};

    // The query, not the whole href: passing the href to a query parser made
    // the first parameter's key the entire URL up to it, so `preview` was read
    // only when something else came first in the query string.
    const preview = new URLSearchParams(window.location.search).get(PREVIEW);

    if (filterType) dtoFilter[FILTER_TYPE] = filterType;
    if (withSubfolders) dtoFilter[SEARCH_TYPE] = withSubfolders;
    if (search) dtoFilter[SEARCH] = search.trim();
    if (roomId) dtoFilter[ROOM_ID] = roomId;
    if (authorType) dtoFilter[AUTHOR_TYPE] = authorType;
    if (sharedBy) dtoFilter[SHARED_BY] = sharedBy;
    if (folder) dtoFilter[FOLDER] = folder;
    if (pageCount !== DEFAULT_PAGE_COUNT) dtoFilter[PAGE_COUNT] = pageCount;
    if (preview) dtoFilter[PREVIEW] = preview;
    if (searchInContent) dtoFilter[SEARCH_IN_CONTENT] = searchInContent;
    if (excludeSubject) dtoFilter[EXCLUDE_SUBJECT] = excludeSubject;
    if (applyFilterOption) dtoFilter[APPLY_FILTER_OPTION] = applyFilterOption;
    if (extension) dtoFilter[EXTENSION] = extension;
    if (searchArea) dtoFilter[SEARCH_AREA] = searchArea;
    if (key) dtoFilter[KEY] = key;
    if (location) dtoFilter[LOCATION] = location;
    if (this.parentId != null) dtoFilter[PARENT_ID] = this.parentId;
    if (this.folderType != null) dtoFilter[FOLDER_TYPE] = this.folderType;
    if (this.metadataTemplateId) {
      dtoFilter[METADATA_TEMPLATE_ID] = this.metadataTemplateId;
    }
    if (this.metadataFilters?.length) {
      dtoFilter[METADATA_FILTERS] = this.metadataFilters;
    }

    dtoFilter[PAGE] = page + 1;
    dtoFilter[SORT_BY] = sortBy;
    dtoFilter[SORT_ORDER] = sortOrder;

    const otherSearchParams = getOtherSearchParams();

    const str = toUrlParams(dtoFilter, true);

    return `${str}&${otherSearchParams}`;
  };

  getLastPage() {
    return Math.ceil(this.total / this.pageCount) - 1;
  }

  hasMetadataFilter() {
    return Boolean(this.metadataTemplateId || this.metadataFilters?.length);
  }

  isFiltered() {
    return Boolean(
      this.hasMetadataFilter() ||
      this.filterType ||
        this.withSubfolders ||
        this.search ||
        this.roomId ||
        this.authorType ||
        this.searchInContent ||
        this.excludeSubject ||
        this.applyFilterOption ||
        this.extension ||
        this.location ||
        this.sharedBy,
    );
  }

  clone() {
    const filter = new FilesFilter(
      this.page,
      this.pageCount,
      this.total,
      this.sortBy,
      this.sortOrder,
      this.viewAs,
      this.filterType,
      this.withSubfolders,
      this.search,
      this.roomId,
      this.authorType,
      this.folder,
      this.searchInContent,
      this.excludeSubject,
      this.applyFilterOption,
      this.extension,
      this.searchArea,
      this.key,
      this.location,
      this.sharedBy,
      this.parentId,
    );

    filter.folderType = this.folderType ? [...this.folderType] : null;
    filter.metadataTemplateId = this.metadataTemplateId;
    filter.metadataFilters = this.metadataFilters
      ? [...this.metadataFilters]
      : null;

    return filter;
  }

  equals(filter: FilesFilter) {
    const equals =
      this.filterType === filter.filterType &&
      this.withSubfolders === filter.withSubfolders &&
      this.search === filter.search &&
      this.roomId === filter.roomId &&
      this.authorType === filter.authorType &&
      this.sortBy === filter.sortBy &&
      this.sortOrder === filter.sortOrder &&
      this.viewAs === filter.viewAs &&
      this.page === filter.page &&
      this.folder === filter.folder &&
      this.pageCount === filter.pageCount &&
      this.searchInContent === filter.searchInContent &&
      this.excludeSubject === filter.excludeSubject &&
      this.applyFilterOption === filter.applyFilterOption &&
      this.extension === filter.extension &&
      this.searchArea === filter.searchArea &&
      this.location === filter.location &&
      this.sharedBy === filter.sharedBy &&
      String(this.folderType ?? "") === String(filter.folderType ?? "") &&
      this.metadataTemplateId === filter.metadataTemplateId &&
      JSON.stringify(this.metadataFilters ?? null) ===
        JSON.stringify(filter.metadataFilters ?? null);

    return equals;
  }
}

export default FilesFilter;
