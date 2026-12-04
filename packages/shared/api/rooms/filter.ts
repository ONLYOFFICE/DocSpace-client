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

import isEmpty from "lodash/isEmpty";

import { RoomSearchArea, RoomsType } from "../../enums";
import {
  getObjectByLocation,
  toUrlParams,
  tryParseArray,
} from "../../utils/common";
import {
  FILTER_ARCHIVE_ROOM,
  FILTER_SHARED_ROOM,
  FILTER_TEMPLATES_ROOM,
  FILTER_AI_HUB_ROOMS,
} from "../../utils/filterConstants";
import { getUserFilter, setUserFilter } from "../../utils/userFilterUtils";
import { TSortOrder, TSortBy, Nullable } from "../../types";
import { validateAndFixObject } from "../../utils/filterValidator";
import {
  parseMetadataFilters,
  parseMetadataTemplateId,
} from "../../utils/metadata";
import type { TMetadataFilterCondition } from "../metadata/types";
import { typeDefinition } from "./typeDefinition";

const DEFAULT_EXCLUDE_SUBJECT: Nullable<string | boolean> = false;
const DEFAULT_FILTER_VALUE: Nullable<string> = null;
const DEFAULT_PAGE = 0;
const DEFAULT_PAGE_COUNT = 25;
const DEFAULT_PROVIDER: Nullable<string> = null;
const DEFAULT_QUOTA_FILTER: Nullable<string> = null;
const DEFAULT_SEARCH_AREA: RoomSearchArea | string = RoomSearchArea.Active;
const DEFAULT_SEARCH_IN_CONTENT: Nullable<boolean> = null;
const DEFAULT_SEARCH_TYPE: Nullable<string | boolean> = null;
const DEFAULT_SORT_BY: TSortBy | string = "DateAndTime";
const DEFAULT_SORT_ORDER: TSortOrder | string = "descending";
const DEFAULT_STORAGE_FILTER: Nullable<string> = null;
const DEFAULT_SUBJECT_FILTER: Nullable<string> = null;
const DEFAULT_SUBJECT_ID: Nullable<string> = null;
const DEFAULT_TAGS: Nullable<string | string[]> = null;
const DEFAULT_TOTAL = 0;
const DEFAULT_TYPE: Nullable<string | string[]> = null;
const DEFAULT_WITHOUT_TAGS: Nullable<string | boolean> = false;
const DEFAULT_GROUP_ID: Nullable<string> = null;
const DEFAULT_SUBJECT_OWNER_ID: Nullable<string> = null;
const DEFAULT_PRIVACY_FILTER: Nullable<string | number> = null;

const EXCLUDE_SUBJECT = "excludeSubject";
const FILTER_VALUE = "filterValue";
const PAGE = "page";
const PAGE_COUNT = "count";
const PROVIDER = "provider";
const QUOTA_FILTER = "quotaFilter";
const SEARCH_AREA = "searchArea";
const SEARCH_IN_CONTENT = "searchInContent";
const SEARCH_TYPE = "withSubfolders";
const SORT_BY = "sortBy";
const SORT_ORDER = "sortOrder";
const STORAGE_FILTER = "storageFilter";
const SUBJECT_FILTER = "subjectFilter";
const SUBJECT_ID = "subjectId";
const TAGS = "tags";
const TYPE = "type";
/** What an AI Workspace address without a room type lists: the AI projects. */
const AI_HUB_DEFAULT_TYPE = [String(RoomsType.AiProjectRoom)];
const WITHOUT_TAGS = "withoutTags";
const GROUP_ID = "groupId";
const START_INDEX = "startIndex";
const SUBJECT_OWNER_ID = "subjectOwnerId";
const PRIVACY_FILTER = "privacyFilter";
const METADATA_TEMPLATE_ID = "metadataTemplateId";
const METADATA_FILTERS = "metadataFilters";
const SKILL_SET_ID = "skillSetId";
const KNOWLEDGE_BASE_ID = "knowledgeBaseId";
const LINKED_ROOM_IDS = "linkedRoomIds";

const readRoomId = (value: string | string[] | undefined) =>
  typeof value === "string" && value ? value : null;

class RoomsFilter {
  page: number;

  pageCount: number;

  total: number;

  searchArea: RoomSearchArea | string;

  filterValue: Nullable<string>;

  provider: Nullable<string>;

  type: Nullable<string | string[]>;

  subjectId: Nullable<string>;

  searchInContent: Nullable<boolean>;

  withSubfolders: Nullable<string | boolean>;

  tags: Nullable<string | string[]>;

  sortBy: TSortBy | string;

  sortOrder: TSortOrder | string;

  excludeSubject: Nullable<string | boolean>;

  withoutTags: Nullable<string | boolean>;

  subjectFilter: Nullable<string>;

  quotaFilter: Nullable<string>;

  storageFilter: Nullable<string>;

  groupId: Nullable<string>;

  subjectOwnerId: Nullable<string>;

  privacyFilter: Nullable<string | number>;

  metadataTemplateId: Nullable<number> = null;

  metadataFilters: Nullable<TMetadataFilterCondition[]> = null;

  skillSetId: Nullable<string> = null;

  knowledgeBaseId: Nullable<string> = null;

  static getDefault(userId?: string, searchArea: string = DEFAULT_SEARCH_AREA) {
    const defaultFilter = new RoomsFilter(
      DEFAULT_PAGE,
      DEFAULT_PAGE_COUNT,
      DEFAULT_TOTAL,
    );

    defaultFilter.searchArea = searchArea;
    // The AI Workspace root is the list of agents (AI projects); its other
    // room types are reached through the section's own entries.
    if (searchArea === RoomSearchArea.AiHub) defaultFilter.type = AI_HUB_DEFAULT_TYPE;

    if (userId) {
      // The Private list keeps the sort it shares with Rooms.
      const storageKey =
        defaultFilter.searchArea === RoomSearchArea.Active ||
        defaultFilter.searchArea === RoomSearchArea.PrivateRooms
          ? `${FILTER_SHARED_ROOM}=${userId}`
          : defaultFilter.searchArea === RoomSearchArea.Archive
            ? `${FILTER_ARCHIVE_ROOM}=${userId}`
            : defaultFilter.searchArea === RoomSearchArea.Templates
              ? `${FILTER_TEMPLATES_ROOM}=${userId}`
              : defaultFilter.searchArea === RoomSearchArea.AiHub
                ? `${FILTER_AI_HUB_ROOMS}=${userId}`
                : "";

      try {
        const filterStorageItem = getUserFilter(storageKey);
        Object.assign(defaultFilter, filterStorageItem);
      } catch {
        // console.log(e);
      }
    }

    return defaultFilter;
  }

  static clean() {
    return new RoomsFilter(DEFAULT_PAGE, DEFAULT_PAGE_COUNT, DEFAULT_TOTAL);
  }

  static getFilter(location: Location) {
    if (!location) return this.getDefault();

    const urlFilter = getObjectByLocation(location);

    if (!urlFilter) return null;

    const defaultFilter = RoomsFilter.getDefault();

    const {
      [PAGE]: urlPage,
      [PAGE_COUNT]: urlPageCount,
      [FILTER_VALUE]: urlFilterValue,
      [PROVIDER]: urlProvider,
      [TYPE]: urlType,
      [SUBJECT_ID]: urlSubjectId,
      [SUBJECT_FILTER]: urlSubjectFilter,
      [SEARCH_AREA]: urlSearchArea,
      [TAGS]: urlTags,
      [SORT_BY]: urlSortBy,
      [SORT_ORDER]: urlSortOrder,
      [EXCLUDE_SUBJECT]: urlExcludeSubject,
      [WITHOUT_TAGS]: urlWithoutTags,
      [QUOTA_FILTER]: urlQuotaFilter,
      [STORAGE_FILTER]: urlStorageFilter,
      [GROUP_ID]: urlGroupId,
      [SUBJECT_OWNER_ID]: urlSubjectOwnerId,
      [PRIVACY_FILTER]: urlPrivacyFilter,
    } = urlFilter;

    const {
      page: defaultPage,
      pageCount: defaultPageCount,
      filterValue: defaultFilterValue,
      provider: defaultProvider,
      type: defaultType,
      subjectId: defaultSubjectId,
      subjectFilter: defaultSubjectFilter,
      searchArea: defaultSearchArea,
      tags: defaultTags,
      sortBy: defaultSortBy,
      sortOrder: defaultSortOrder,
      excludeSubject: defaultExcludeSubject,
      withoutTags: defaultWithoutTags,
      quotaFilter: defaultQuotaFilter,
      storageFilter: defaultStorageFilter,
      groupId: defaultGroupId,
      subjectOwnerId: defaultSubjectOwnerId,
      privacyFilter: defaultPrivacyFilter,
    } = defaultFilter;

    const page = (urlPage && +urlPage - 1) || defaultPage;
    const pageCount = (urlPageCount && +urlPageCount) || defaultPageCount;
    const filterValue = (urlFilterValue as string) || defaultFilterValue;
    const provider = (urlProvider as string) || defaultProvider;
    const searchAreaFromUrl = (urlSearchArea as string) || defaultSearchArea;
    const type =
      urlType ||
      defaultType ||
      (searchAreaFromUrl === RoomSearchArea.AiHub ? AI_HUB_DEFAULT_TYPE : null);
    const subjectId = (urlSubjectId as string) || defaultSubjectId;
    const subjectFilter =
      urlSubjectFilter?.toString() || defaultSubjectFilter?.toString();
    const searchInContent = false;
    const withSubfolders = false;
    const searchArea = (urlSearchArea as string) || defaultSearchArea;
    const tags = tryParseArray(urlTags as string) || defaultTags;
    const sortBy = (urlSortBy as string) || defaultSortBy;
    const sortOrder = (urlSortOrder as string) || defaultSortOrder;
    const excludeSubject =
      (urlExcludeSubject as string) || defaultExcludeSubject;
    const withoutTags = (urlWithoutTags as string) || defaultWithoutTags;
    const quotaFilter = (urlQuotaFilter as string) || defaultQuotaFilter;
    const storageFilter = (urlStorageFilter as string) || defaultStorageFilter;
    const groupId = (urlGroupId as string) || defaultGroupId;
    const subjectOwnerId =
      (urlSubjectOwnerId as string) || defaultSubjectOwnerId;
    const privacyFilter = (urlPrivacyFilter as string) || defaultPrivacyFilter;

    // TODO: remove it if search with subfolders and in content will be available and add it to the urlFilter and the defaultFilter
    // const searchInContent = urlSearchInContent || defaultSearchInContent;
    // const withSubfolders = urlSearchType || defaultSearchType;

    const newFilter = new RoomsFilter(
      page,
      pageCount,
      defaultFilter.total,
      filterValue,
      provider,
      type,
      subjectId,
      searchInContent,
      withSubfolders,
      searchArea,
      tags,
      sortBy,
      sortOrder,
      excludeSubject,
      withoutTags,
      subjectFilter,
      quotaFilter,
      storageFilter,
      groupId,
      subjectOwnerId,
      privacyFilter,
    );

    newFilter.metadataTemplateId = parseMetadataTemplateId(
      urlFilter[METADATA_TEMPLATE_ID],
    );
    newFilter.metadataFilters = parseMetadataFilters(
      urlFilter[METADATA_FILTERS],
    );
    if (searchArea === RoomSearchArea.AiHub) {
      newFilter.skillSetId = readRoomId(urlFilter[SKILL_SET_ID]);
      newFilter.knowledgeBaseId = readRoomId(urlFilter[KNOWLEDGE_BASE_ID]);
    }

    return newFilter;
  }

  constructor(
    page = DEFAULT_PAGE,
    pageCount = DEFAULT_PAGE_COUNT,
    total = DEFAULT_TOTAL,
    filterValue = DEFAULT_FILTER_VALUE,
    provider = DEFAULT_PROVIDER,
    type = DEFAULT_TYPE,
    subjectId = DEFAULT_SUBJECT_ID,
    searchInContent = DEFAULT_SEARCH_IN_CONTENT,
    withSubfolders = DEFAULT_SEARCH_TYPE,
    searchArea = DEFAULT_SEARCH_AREA,
    tags = DEFAULT_TAGS,
    sortBy = DEFAULT_SORT_BY,
    sortOrder = DEFAULT_SORT_ORDER,
    excludeSubject = DEFAULT_EXCLUDE_SUBJECT,
    withoutTags = DEFAULT_WITHOUT_TAGS,
    subjectFilter = DEFAULT_SUBJECT_FILTER,
    quotaFilter = DEFAULT_QUOTA_FILTER,
    storageFilter = DEFAULT_STORAGE_FILTER,
    groupId = DEFAULT_GROUP_ID,
    subjectOwnerId = DEFAULT_SUBJECT_OWNER_ID,
    privacyFilter = DEFAULT_PRIVACY_FILTER,
  ) {
    this.page = page;
    this.pageCount = pageCount;
    this.total = total;
    this.filterValue = filterValue;
    this.provider = provider;
    this.type = type;
    this.subjectId = subjectId;
    this.searchInContent = searchInContent;
    this.withSubfolders = withSubfolders;
    this.searchArea = searchArea;
    this.tags = tags;
    this.sortBy = sortBy;
    this.sortOrder = sortOrder;
    this.excludeSubject = excludeSubject;
    this.withoutTags = withoutTags;
    this.subjectFilter = subjectFilter;
    this.quotaFilter = quotaFilter;
    this.storageFilter = storageFilter;
    this.groupId = groupId;
    this.subjectOwnerId = subjectOwnerId;
    this.privacyFilter = privacyFilter;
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

  toApiUrlParams = () => {
    const fixedValidObject = validateAndFixObject(this, typeDefinition);

    const {
      page,
      pageCount,
      filterValue,
      provider,
      type,
      subjectId,
      searchInContent,
      withSubfolders,
      searchArea,
      tags,
      sortBy,
      sortOrder,
      excludeSubject,
      withoutTags,
      subjectFilter,
      quotaFilter,
      storageFilter,
      groupId,
      startIndex,
      subjectOwnerId,
      privacyFilter,
    } = fixedValidObject;

    const dtoFilter = {
      [PAGE]: page,
      [PAGE_COUNT]: pageCount,
      [START_INDEX]: startIndex || this.getStartIndex(),
      [FILTER_VALUE]: (filterValue ?? "").trim(),
      [PROVIDER]: provider,
      [TYPE]: type,
      [SUBJECT_ID]: subjectId,
      [SEARCH_IN_CONTENT]: searchInContent,
      [SEARCH_TYPE]: withSubfolders,
      [SEARCH_AREA]: searchArea,
      [TAGS]: tags,
      [SORT_BY]: sortBy,
      [SORT_ORDER]: sortOrder,
      [EXCLUDE_SUBJECT]: excludeSubject,
      [WITHOUT_TAGS]: withoutTags,
      [SUBJECT_FILTER]: subjectFilter,
      [QUOTA_FILTER]: quotaFilter,
      [STORAGE_FILTER]: storageFilter,
      [GROUP_ID]: groupId,
      [SUBJECT_OWNER_ID]: subjectOwnerId,
      [PRIVACY_FILTER]: privacyFilter,
      [METADATA_TEMPLATE_ID]: this.metadataTemplateId,
      [METADATA_FILTERS]: this.metadataFilters?.length
        ? this.metadataFilters
        : null,
      [LINKED_ROOM_IDS]: this.hasLinkedRoomsFilter()
        ? [this.skillSetId, this.knowledgeBaseId].filter(Boolean)
        : null,
    };

    return toUrlParams(dtoFilter, true);
  };

  toUrlParams = (userId?: string, withLocalStorage?: boolean) => {
    const fixedValidObject = validateAndFixObject(this, typeDefinition);

    const {
      page,
      pageCount,
      filterValue,
      provider,
      type,
      subjectId,
      searchInContent,
      withSubfolders,
      searchArea,
      tags,
      sortBy,
      sortOrder,
      excludeSubject,
      withoutTags,
      subjectFilter,
      quotaFilter,
      storageFilter,
      groupId,
      subjectOwnerId,
      privacyFilter,
    } = fixedValidObject;

    const dtoFilter: Record<string, unknown> = {
      ...(filterValue && { [FILTER_VALUE]: filterValue }),
      ...(provider && { [PROVIDER]: provider }),
      ...(type && { [TYPE]: type }),
      ...(subjectId && { [SUBJECT_ID]: subjectId }),
      ...(searchInContent && { [SEARCH_IN_CONTENT]: searchInContent }),
      ...(searchArea && { [SEARCH_AREA]: searchArea }),
      ...(tags && { [TAGS]: tags }),
      ...(pageCount !== DEFAULT_PAGE_COUNT && { [PAGE_COUNT]: pageCount }),
      ...(excludeSubject && { [EXCLUDE_SUBJECT]: excludeSubject }),
      ...(withoutTags && { [WITHOUT_TAGS]: withoutTags }),
      ...(subjectFilter?.toString() && {
        [SUBJECT_FILTER]: subjectFilter.toString(),
      }),
      ...(quotaFilter && { [QUOTA_FILTER]: quotaFilter }),
      ...(storageFilter && { [STORAGE_FILTER]: storageFilter }),
      ...(groupId && { [GROUP_ID]: groupId }),
      ...(subjectOwnerId && { [SUBJECT_OWNER_ID]: subjectOwnerId }),
      ...(privacyFilter && { [PRIVACY_FILTER]: privacyFilter }),
      ...(this.metadataTemplateId && {
        [METADATA_TEMPLATE_ID]: this.metadataTemplateId,
      }),
      ...(this.metadataFilters?.length && {
        [METADATA_FILTERS]: this.metadataFilters,
      }),
      ...(this.hasLinkedRoomsFilter() &&
        this.skillSetId && { [SKILL_SET_ID]: this.skillSetId }),
      ...(this.hasLinkedRoomsFilter() &&
        this.knowledgeBaseId && { [KNOWLEDGE_BASE_ID]: this.knowledgeBaseId }),
      [PAGE]: page + 1,
      [SORT_BY]: sortBy,
      [SORT_ORDER]: sortOrder,
      [SEARCH_TYPE]: withSubfolders,
    };

    const archivedFilterKey = `${FILTER_ARCHIVE_ROOM}=${userId}`;
    const sharedFilterKey = `${FILTER_SHARED_ROOM}=${userId}`;
    const templatesFilterKey = `${FILTER_TEMPLATES_ROOM}=${userId}`;
    const aiHubFilterKey = `${FILTER_AI_HUB_ROOMS}=${userId}`;

    let archivedStorageFilter = null;
    let sharedStorageFilter = null;
    let templatesStorageFilter = null;
    let aiHubStorageFilter = null;

    try {
      archivedStorageFilter = getUserFilter(archivedFilterKey);
      sharedStorageFilter = getUserFilter(sharedFilterKey);
      templatesStorageFilter = getUserFilter(templatesFilterKey);
      aiHubStorageFilter = getUserFilter(aiHubFilterKey);
    } catch {
      // console.log(e);
    }

    const defaultFilter = new RoomsFilter(
      DEFAULT_PAGE,
      DEFAULT_PAGE_COUNT,
      DEFAULT_TOTAL,
    );

    if (isEmpty(sharedStorageFilter) && userId) {
      setUserFilter(sharedFilterKey, defaultFilter);
      sharedStorageFilter = dtoFilter;
    }

    if (isEmpty(archivedStorageFilter) && userId) {
      defaultFilter.searchArea = RoomSearchArea.Archive;
      setUserFilter(archivedFilterKey, defaultFilter);
      archivedStorageFilter = dtoFilter;
    }

    if (isEmpty(templatesStorageFilter) && userId) {
      defaultFilter.searchArea = RoomSearchArea.Templates;
      setUserFilter(templatesFilterKey, defaultFilter);
      templatesStorageFilter = dtoFilter;
    }

    if (isEmpty(aiHubStorageFilter) && userId) {
      defaultFilter.searchArea = RoomSearchArea.AiHub;
      setUserFilter(aiHubFilterKey, defaultFilter);
      aiHubStorageFilter = dtoFilter;
    }

    const currentStorageFilter =
      dtoFilter.searchArea === RoomSearchArea.Active ||
      dtoFilter.searchArea === RoomSearchArea.PrivateRooms
        ? sharedStorageFilter
        : dtoFilter.searchArea === RoomSearchArea.Archive
          ? archivedStorageFilter
          : dtoFilter.searchArea === RoomSearchArea.Templates
            ? templatesStorageFilter
            : dtoFilter.searchArea === RoomSearchArea.AiHub
              ? aiHubStorageFilter
              : "";

    const urlParams =
      withLocalStorage && currentStorageFilter
        ? currentStorageFilter
        : dtoFilter;

    // if (userId && !withLocalStorage) {
    //   if (dtoFilter.searchArea === RoomSearchArea.Active) {
    //     setUserFilter(sharedFilterKey, dtoFilter);
    //   } else if (dtoFilter.searchArea === RoomSearchArea.Archive) {
    //     setUserFilter(archivedFilterKey, dtoFilter);
    //   } else if (dtoFilter.searchArea === RoomSearchArea.Templates) {
    //     setUserFilter(templatesFilterKey, dtoFilter);
    //   }
    // }

    return toUrlParams(urlParams, true);
  };

  getLastPage() {
    return Math.ceil(this.total / this.pageCount) - 1;
  }

  hasMetadataFilter() {
    return Boolean(this.metadataTemplateId || this.metadataFilters?.length);
  }

  hasLinkedRoomsFilter() {
    return (
      this.searchArea === RoomSearchArea.AiHub &&
      Boolean(this.skillSetId || this.knowledgeBaseId)
    );
  }

  /**
   * Whether the room type narrows the list as a filter. In AI Workspace the
   * type picks the list itself (the agents, Skills, Knowledge) and is always
   * set, so it never makes the list "filtered" there.
   */
  hasTypeFilter() {
    if (this.searchArea === RoomSearchArea.AiHub) return false;
    return Boolean(this.type);
  }

  clone() {
    const filter = new RoomsFilter(
      this.page,
      this.pageCount,
      this.total,
      this.filterValue,
      this.provider,
      this.type,
      this.subjectId,
      this.searchInContent,
      this.withSubfolders,
      this.searchArea,
      this.tags,
      this.sortBy,
      this.sortOrder,
      this.excludeSubject,
      this.withoutTags,
      this.subjectFilter,
      this.quotaFilter,
      this.storageFilter,
      this.groupId,
      this.subjectOwnerId,
      this.privacyFilter,
    );

    filter.metadataTemplateId = this.metadataTemplateId;
    filter.metadataFilters = this.metadataFilters
      ? [...this.metadataFilters]
      : null;
    filter.skillSetId = this.skillSetId;
    filter.knowledgeBaseId = this.knowledgeBaseId;

    return filter;
  }

  equals(filter: RoomsFilter) {
    const typeEqual = Array.isArray(this.type)
      ? this.type.every((t: string) => filter.type?.includes(t))
      : this.type === filter.type;

    const tagsEqual = Array.isArray(this.tags)
      ? this.tags.every((t: string) => filter.tags?.includes(t))
      : this.tags === filter.tags;

    const equals =
      this.page === filter.page &&
      this.pageCount === filter.pageCount &&
      this.provider === filter.provider &&
      this.filterValue === filter.filterValue &&
      this.subjectId === filter.subjectId &&
      this.searchInContent === filter.searchInContent &&
      this.withSubfolders === filter.withSubfolders &&
      this.searchArea === filter.searchArea &&
      this.sortBy === filter.sortBy &&
      this.sortOrder === filter.sortOrder &&
      this.excludeSubject === filter.excludeSubject &&
      this.withoutTags === filter.withoutTags &&
      this.subjectFilter === filter.subjectFilter &&
      this.groupId === filter.groupId &&
      this.subjectOwnerId === filter.subjectOwnerId &&
      this.privacyFilter === filter.privacyFilter &&
      this.metadataTemplateId === filter.metadataTemplateId &&
      JSON.stringify(this.metadataFilters ?? null) ===
        JSON.stringify(filter.metadataFilters ?? null) &&
      this.skillSetId === filter.skillSetId &&
      this.knowledgeBaseId === filter.knowledgeBaseId &&
      typeEqual &&
      tagsEqual;

    return equals;
  }
}

export default RoomsFilter;
