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
  type PeopleSearchApiGetUsersWithRoomSharedRequest,
  type PeopleSearchApiSearchUsersByExtendedFilterRequest,
  type SearchApiGetGroupsWithRoomsSharedRequest,
  SortOrder,
} from "@onlyoffice/docspace-api-sdk";

import type { Location } from "react-router";

import {
  AccountLoginType,
  EmployeeActivationStatus,
  EmployeeStatus,
  EmployeeType,
  PaymentsType,
} from "../../enums";
import { Nullable } from "../../types";
import { getObjectByLocation, toUrlParams } from "../../utils/common";
import { TFilterArea, TFilterSortBy, TSortOrder } from "./types";
import { validateAndFixObject } from "../../utils/filterValidator";
import {
  pickAccountLoginType,
  pickArea,
  pickEmployeeStatus,
  pickEmployeeType,
  pickEmployeeTypeNumbers,
  pickEmployeeTypes,
  pickPayments,
  pickQuotaFilter,
} from "./sdkEnums";

const DEFAULT_PAGE = 0;
const DEFAULT_PAGE_COUNT = 100;
const DEFAULT_TOTAL = 0;

const DEFAULT_SORT_BY = "displayname";
const DEFAULT_SORT_ORDER = "ascending";

const DEFAULT_EMPLOYEE_STATUS = null;
const DEFAULT_ACTIVATION_STATUS = null;
const DEFAULT_ROLE = null;
const DEFAULT_SEARCH = "";
const DEFAULT_GROUP = null;
const DEFAULT_PAYMENTS = null;
const DEFAULT_ACCOUNT_LOGIN_TYPE = null;
const DEFAULT_WITHOUT_GROUP = false;
const DEFAULT_QUOTA_FILTER = null;
const DEFAULT_FILTER_SEPARATOR = null;
const DEFAULT_INVITER_ID = null;
const DEFAULT_INVITED_BY_ME = false;
const DEFAULT_AREA = null;
const DEFAULT_INCLUDE_STRANGERS = false;
const DEFAULT_INCLUDE_SHARED = null;
const DEFAULT_SELECT_USER_ID = null;

const ACTIVE_EMPLOYEE_STATUS = EmployeeStatus.Active;

const EMPLOYEE_STATUS = "employeestatus";
const ACTIVATION_STATUS = "activationstatus";
const ROLE = "employeeType";
const GROUP = "group";
const SEARCH = "search";
const SORT_BY = "sortby";
const SORT_ORDER = "sortorder";
const PAGE = "page";
const PAGE_COUNT = "pagecount";
const PAYMENTS = "payments";
const ACCOUNT_LOGIN_TYPE = "accountLoginType";
const WITHOUT_GROUP = "withoutGroup";
const QUOTA_FILTER = "quotaFilter";
const FILTER_SEPARATOR = "filterSeparator";
const INVITER_ID = "inviterid";
const INVITED_BY_ME = "invitedbyme";
const AREA = "area";
const INCLUDE_STRANGERS = "includeStrangers";
const INCLUDE_SHARED = "includeShared";

export const typeDefinition = {
  sortBy: [
    "AZ",
    "displayname",
    "type",
    "department",
    "email",
    "usedspace",
    "registrationDate",
    "createdby",
  ] as TFilterSortBy[],
  sortOrder: ["ascending", "descending"] as TSortOrder[],
  employeeStatus: Object.values(EmployeeStatus).map((value) => String(value)),
  role: Object.values(EmployeeType).map((value) => String(value)),
  payments: Object.values(PaymentsType).map((value) => String(value)),
  accountLoginType: Object.values(AccountLoginType),
  area: ["all", "people", "guests"] as TFilterArea[],
};

const first = (value?: string | string[]) =>
  Array.isArray(value) ? value[0] : value;

class Filter {
  static getDefault(total = DEFAULT_TOTAL) {
    return new Filter(DEFAULT_PAGE, DEFAULT_PAGE_COUNT, total);
  }

  static getFilterWithOutDisabledUser() {
    return new Filter(
      DEFAULT_PAGE,
      DEFAULT_PAGE_COUNT,
      DEFAULT_TOTAL,
      DEFAULT_SORT_BY,
      DEFAULT_SORT_ORDER,
      ACTIVE_EMPLOYEE_STATUS,
      DEFAULT_ACTIVATION_STATUS,
      DEFAULT_ROLE,
      DEFAULT_SEARCH,
      DEFAULT_GROUP,
      DEFAULT_PAYMENTS,
      DEFAULT_ACCOUNT_LOGIN_TYPE,
      DEFAULT_WITHOUT_GROUP,
      DEFAULT_QUOTA_FILTER,
      DEFAULT_FILTER_SEPARATOR,
      DEFAULT_INVITED_BY_ME,
      DEFAULT_INVITER_ID,
      DEFAULT_AREA,
      DEFAULT_INCLUDE_STRANGERS,
      DEFAULT_INCLUDE_SHARED,
      DEFAULT_SELECT_USER_ID,
    );
  }

  static getFilter(location: Location) {
    if (!location) return this.getDefault();

    const urlFilter = getObjectByLocation(location);

    if (!urlFilter) return this.getDefault();

    const defaultFilter = Filter.getDefault();

    const employeeStatus =
      ((urlFilter[EMPLOYEE_STATUS] &&
        +urlFilter[EMPLOYEE_STATUS]) as typeof defaultFilter.employeeStatus) ||
      defaultFilter.employeeStatus;
    const activationStatus =
      ((urlFilter[ACTIVATION_STATUS] &&
        +urlFilter[
          ACTIVATION_STATUS
        ]) as typeof defaultFilter.activationStatus) ||
      defaultFilter.activationStatus;
    const role =
      (urlFilter[ROLE] as typeof defaultFilter.role) || defaultFilter.role;
    const group =
      (urlFilter[GROUP] as typeof defaultFilter.group) || defaultFilter.group;
    const search =
      (urlFilter[SEARCH] as typeof defaultFilter.search) ||
      defaultFilter.search;
    const sortBy =
      (urlFilter[SORT_BY] as typeof defaultFilter.sortBy) ||
      defaultFilter.sortBy;
    const sortOrder =
      (urlFilter[SORT_ORDER] as typeof defaultFilter.sortOrder) ||
      defaultFilter.sortOrder;
    const page =
      ((urlFilter[PAGE] &&
        +urlFilter[PAGE] - 1) as typeof defaultFilter.page) ||
      defaultFilter.page;
    const pageCount =
      ((urlFilter[PAGE_COUNT] &&
        +urlFilter[PAGE_COUNT]) as typeof defaultFilter.pageCount) ||
      defaultFilter.pageCount;
    const payments =
      (urlFilter[PAYMENTS] as typeof defaultFilter.payments) ||
      defaultFilter.payments;
    const accountLoginType =
      (urlFilter[
        ACCOUNT_LOGIN_TYPE
      ] as typeof defaultFilter.accountLoginType) ||
      defaultFilter.accountLoginType;
    const withoutGroup =
      (urlFilter[WITHOUT_GROUP] && urlFilter[WITHOUT_GROUP] === "true") ||
      defaultFilter.withoutGroup;
    const quotaFilter =
      (urlFilter[QUOTA_FILTER] &&
        (+urlFilter[QUOTA_FILTER] as typeof defaultFilter.quotaFilter)) ||
      defaultFilter.quotaFilter;
    const filterSeparator =
      first(urlFilter[FILTER_SEPARATOR]) || defaultFilter.filterSeparator;
    const invitedByMe =
      (urlFilter[INVITED_BY_ME] && urlFilter[INVITED_BY_ME] === "true") ||
      defaultFilter.withoutGroup;
    const inviterId = first(urlFilter[INVITER_ID]) || defaultFilter.inviterId;
    const area = (urlFilter[AREA] as TFilterArea) || defaultFilter.area;
    const includeStrangers =
      (urlFilter[INCLUDE_STRANGERS] &&
        urlFilter[INCLUDE_STRANGERS] === "true") ||
      defaultFilter.includeStrangers;

    const newFilter = new Filter(
      page,
      pageCount,
      defaultFilter.total,
      sortBy,
      sortOrder,
      employeeStatus,
      activationStatus,
      role,
      search,
      group,
      payments,
      accountLoginType,
      withoutGroup,
      quotaFilter,
      filterSeparator,
      invitedByMe,
      inviterId,
      area,
      includeStrangers,
      DEFAULT_SELECT_USER_ID,
    );

    return newFilter;
  }

  constructor(
    public page: number = DEFAULT_PAGE,
    public pageCount: number = DEFAULT_PAGE_COUNT,
    public total: number = DEFAULT_TOTAL,
    public sortBy: TFilterSortBy = DEFAULT_SORT_BY,
    public sortOrder: TSortOrder = DEFAULT_SORT_ORDER,
    public employeeStatus: Nullable<EmployeeStatus> = DEFAULT_EMPLOYEE_STATUS,
    public activationStatus: Nullable<EmployeeActivationStatus> = DEFAULT_ACTIVATION_STATUS,
    public role:
      | Nullable<EmployeeType>
      | Nullable<EmployeeType[]> = DEFAULT_ROLE,
    public search: string = DEFAULT_SEARCH,
    public group: Nullable<string> = DEFAULT_GROUP,
    public payments: Nullable<PaymentsType> = DEFAULT_PAYMENTS,
    public accountLoginType: Nullable<AccountLoginType> = DEFAULT_ACCOUNT_LOGIN_TYPE,
    public withoutGroup: boolean = DEFAULT_WITHOUT_GROUP,
    public quotaFilter: Nullable<number> = DEFAULT_QUOTA_FILTER,
    public filterSeparator: Nullable<string> = DEFAULT_FILTER_SEPARATOR,
    public invitedByMe: boolean = DEFAULT_INVITED_BY_ME,
    public inviterId: Nullable<string> = DEFAULT_INVITER_ID,
    public area: Nullable<TFilterArea> = DEFAULT_AREA,
    public includeStrangers: boolean = DEFAULT_INCLUDE_STRANGERS,
    public includeShared: Nullable<boolean> = DEFAULT_INCLUDE_SHARED,
    public selectUserId: Nullable<string | number> = DEFAULT_SELECT_USER_ID,
  ) {
    this.page = page;
    this.pageCount = pageCount;
    this.sortBy = sortBy;
    this.sortOrder = sortOrder;
    this.employeeStatus = employeeStatus;
    this.activationStatus = activationStatus;
    this.role = role;
    this.search = search;
    this.total = total;
    this.group = group;
    this.payments = payments;
    this.accountLoginType = accountLoginType;
    this.withoutGroup = withoutGroup;
    this.quotaFilter = quotaFilter;
    this.filterSeparator = filterSeparator;
    this.invitedByMe = invitedByMe;
    this.inviterId = inviterId;
    this.area = area;
    this.includeStrangers = includeStrangers;
    this.selectUserId = selectUserId;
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

  private getValidValues = (): Record<string, string> => {
    const {
      sortBy,
      sortOrder,
      employeeStatus,
      payments,
      accountLoginType,
      area,
      role,
    } = this;

    const values = Object.entries({
      sortBy,
      sortOrder,
      employeeStatus,
      payments,
      accountLoginType,
      area,
      role: Array.isArray(role) ? null : role,
    }).flatMap(([key, value]) =>
      value === null ? [] : [[key, String(value)]],
    );

    return validateAndFixObject(Object.fromEntries(values), typeDefinition);
  };

  toGroupApiParams = (): Omit<
    SearchApiGetGroupsWithRoomsSharedRequest,
    "id"
  > => {
    const startIndex = this.getStartIndex();
    const filterValue = (this.search ?? "").trim();

    return {
      count: this.pageCount,
      ...(startIndex && { startIndex }),
      ...(filterValue && { filterValue }),
    };
  };

  private getAccountParams = () => {
    const { employeeStatus, area } = this.getValidValues();
    const { filterSeparator, invitedByMe, inviterId, includeShared } = this;

    return {
      ...this.toGroupApiParams(),
      ...(employeeStatus && {
        employeeStatus: pickEmployeeStatus(employeeStatus),
      }),
      ...(area && { area: pickArea(area) }),
      ...(filterSeparator && { filterSeparator }),
      ...(invitedByMe && { invitedByMe }),
      ...(inviterId && { inviterId }),
      ...(includeShared && { includeShared }),
    };
  };

  toShareApiParams = (): Omit<
    PeopleSearchApiGetUsersWithRoomSharedRequest,
    "id"
  > => {
    return {
      ...this.getAccountParams(),
      ...(Array.isArray(this.role) && {
        employeeTypes: pickEmployeeTypes(this.role),
      }),
    };
  };

  toApiParams = (): PeopleSearchApiSearchUsersByExtendedFilterRequest => {
    const { sortBy, sortOrder, role, payments, accountLoginType } =
      this.getValidValues();
    const { group, withoutGroup, quotaFilter } = this;
    const { includeShared: _, ...accountParams } = this.getAccountParams();

    return {
      ...accountParams,
      sortBy,
      sortOrder:
        sortOrder === "descending" ? SortOrder.Descending : SortOrder.Ascending,
      ...(Array.isArray(this.role)
        ? { employeeTypes: pickEmployeeTypeNumbers(this.role) }
        : role && { employeeType: pickEmployeeType(role) }),
      ...(group && { groupId: group }),
      ...(payments && { payments: pickPayments(payments) }),
      ...(accountLoginType && {
        accountLoginType: pickAccountLoginType(accountLoginType),
      }),
      ...(withoutGroup && { withoutGroup }),
      ...(quotaFilter && { quotaFilter: pickQuotaFilter(quotaFilter) }),
    };
  };

  toUrlParams = () => {
    const valid = this.getValidValues();
    const { sortBy, sortOrder, employeeStatus, payments, accountLoginType } =
      valid;
    const { area } = valid;
    const role = Array.isArray(this.role) ? this.role : valid.role;

    const {
      pageCount,
      search,
      group,
      page,
      withoutGroup,
      quotaFilter,
      filterSeparator,
      invitedByMe,
      inviterId,
      includeStrangers,
      includeShared,
    } = this;

    const dtoFilter: {
      [PAGE]: typeof page;
      [SORT_BY]: typeof sortBy;
      [SORT_ORDER]: typeof sortOrder;
      [EMPLOYEE_STATUS]?: typeof employeeStatus;
      [ROLE]?: typeof role;
      [GROUP]?: typeof group;
      [SEARCH]?: typeof search;
      [PAGE_COUNT]?: typeof pageCount;
      [WITHOUT_GROUP]?: typeof withoutGroup;
      [QUOTA_FILTER]?: typeof quotaFilter;
      [FILTER_SEPARATOR]?: typeof filterSeparator;
      [PAYMENTS]?: typeof payments;
      [ACCOUNT_LOGIN_TYPE]?: typeof accountLoginType;
      [INVITED_BY_ME]?: typeof invitedByMe;
      [INVITER_ID]?: typeof inviterId;
      [AREA]?: typeof area;
      [INCLUDE_STRANGERS]?: typeof includeStrangers;
      [INCLUDE_SHARED]?: typeof includeShared;
    } = {
      page: page + 1,
      sortby: sortBy,
      sortorder: sortOrder,
    };

    if (employeeStatus) dtoFilter[EMPLOYEE_STATUS] = employeeStatus;

    if (role) dtoFilter[ROLE] = role;

    if (group) dtoFilter[GROUP] = group;

    if (search) dtoFilter[SEARCH] = search.trim();

    if (pageCount !== DEFAULT_PAGE_COUNT) dtoFilter[PAGE_COUNT] = pageCount;

    if (withoutGroup) dtoFilter[WITHOUT_GROUP] = withoutGroup;

    if (quotaFilter) dtoFilter[QUOTA_FILTER] = quotaFilter;

    if (filterSeparator) dtoFilter[FILTER_SEPARATOR] = filterSeparator;

    if (payments) dtoFilter[PAYMENTS] = payments;

    if (accountLoginType) dtoFilter[ACCOUNT_LOGIN_TYPE] = accountLoginType;

    if (invitedByMe) dtoFilter[INVITED_BY_ME] = invitedByMe;

    if (inviterId) dtoFilter[INVITER_ID] = inviterId;

    if (area) dtoFilter[AREA] = area;

    if (includeStrangers) dtoFilter[INCLUDE_STRANGERS] = includeStrangers;

    if (includeShared) dtoFilter[INCLUDE_SHARED] = includeShared;

    const str = toUrlParams(dtoFilter, true);

    return str;
  };

  clone(onlySorting?: boolean) {
    return onlySorting
      ? new Filter(
          DEFAULT_PAGE,
          DEFAULT_PAGE_COUNT,
          DEFAULT_TOTAL,
          this.sortBy,
          this.sortOrder,
        )
      : new Filter(
          this.page,
          this.pageCount,
          this.total,
          this.sortBy,
          this.sortOrder,
          this.employeeStatus,
          this.activationStatus,
          this.role,
          this.search,
          this.group,
          this.payments,
          this.accountLoginType,
          this.withoutGroup,
          this.quotaFilter,
          this.filterSeparator,
          this.invitedByMe,
          this.inviterId,
          this.area,
          this.includeStrangers,
          this.includeShared,
          this.selectUserId,
        );
  }

  equals(filter: Filter) {
    const equals =
      this.employeeStatus === filter.employeeStatus &&
      this.activationStatus === filter.activationStatus &&
      this.role === filter.role &&
      this.group === filter.group &&
      this.search === filter.search &&
      this.sortBy === filter.sortBy &&
      this.sortOrder === filter.sortOrder &&
      this.page === filter.page &&
      this.pageCount === filter.pageCount &&
      this.payments === filter.payments &&
      this.accountLoginType === filter.accountLoginType &&
      this.withoutGroup === filter.withoutGroup &&
      this.filterSeparator === filter.filterSeparator &&
      this.invitedByMe === filter.invitedByMe &&
      this.inviterId === filter.inviterId &&
      this.area === filter.area &&
      this.includeStrangers === filter.includeStrangers &&
      this.includeShared === filter.includeShared;

    return equals;
  }
}

export default Filter;
