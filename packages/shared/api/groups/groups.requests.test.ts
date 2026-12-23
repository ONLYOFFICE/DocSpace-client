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

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { TSdkRequestOptions } from "../sdk";
import { describeRequest } from "../__tests__/describeRequest";

const request = vi.fn(
  async (..._args: [TSdkRequestOptions, boolean?, boolean?]): Promise<unknown> =>
    ({}),
);

vi.mock("../client", () => ({
  request: (...args: [TSdkRequestOptions, boolean?, boolean?]) =>
    request(...args),
}));

import * as groups from ".";
import GroupsFilter from "./filter";

const { signal } = new AbortController();
const answer = () => ({
  total: 1,
  items: [
    {
      id: "g1",
      manager: { displayName: "A &amp; B" },
      members: [{ displayName: "C &lt; D" }],
    },
  ],
});

const location = { pathname: "/", hash: "", state: null, key: "" };

const filter = () => {
  const result = GroupsFilter.getDefault();
  result.page = 2;
  result.pageCount = 25;
  result.search = " a&b ";
  result.sortBy = "manager";
  result.sortOrder = "descending";
  result.userId = "u1";
  result.searchByManager = true;
  return result;
};

const cases: [string, () => unknown, object][] = [
  [
    "createGroup",
    () => groups.createGroup("Dev", "u1", ["u2"]),
    {
      route: "POST /group",
      body: { groupName: "Dev", groupManager: "u1", members: ["u2"] },
    },
  ],
  [
    "createGroup without a manager",
    () => groups.createGroup("Dev", undefined, []),
    { route: "POST /group", body: { groupName: "Dev", members: [] } },
  ],
  [
    "getGroups by default",
    () => groups.getGroups(),
    {
      route: "GET /group",
      query: ["count=100", "sortBy=title", "sortOrder=0"],
    },
  ],
  [
    "getGroups with a filter",
    () => groups.getGroups(filter(), signal),
    {
      route: "GET /group",
      query: [
        "count=25",
        "filterValue=a&b",
        "manager=true",
        "sortBy=manager",
        "sortOrder=1",
        "startIndex=50",
        "userId=u1",
      ],
      signal,
    },
  ],
  [
    "getGroupById",
    () => groups.getGroupById("g1"),
    { route: "GET /group/g1", query: ["includeMembers=false"] },
  ],
  [
    "getGroupById with members",
    () => groups.getGroupById("g1", true, signal),
    { route: "GET /group/g1", query: ["includeMembers=true"], signal },
  ],
  [
    "getGroupsByName",
    () => groups.getGroupsByName("Dev", 10, 20),
    {
      route: "GET /group",
      query: ["count=20", "filterValue=Dev", "startIndex=10"],
    },
  ],
  ["getGroupsFull", () => groups.getGroupsFull(), { route: "GET /group/full" }],
  [
    "getGroupsByUserId",
    () => groups.getGroupsByUserId("u1"),
    { route: "GET /group/user/u1" },
  ],
  [
    "getGroupMembersInRoom",
    () =>
      groups.getGroupMembersInRoom(7, "g1", {
        startIndex: 0,
        count: 100,
        filterValue: "",
      }),
    {
      route: "GET /files/folder/7/group/g1/share",
      query: ["count=100", "filterValue=", "startIndex=0"],
    },
  ],
  [
    "getGroupMembersShareFile",
    () =>
      groups.getGroupMembersShareFile("sbox-1-a|b", "g1", {
        startIndex: 100,
        count: 100,
        filterValue: "a b",
      }),
    {
      route: "GET /files/file/sbox-1-a|b/group/g1/share",
      query: ["count=100", "filterValue=a b", "startIndex=100"],
    },
  ],
  [
    "updateGroup",
    () => groups.updateGroup("g1", "Dev", "u1", ["u2"], ["u3"]),
    {
      route: "PUT /group/g1",
      body: {
        groupName: "Dev",
        groupManager: "u1",
        membersToAdd: ["u2"],
        membersToRemove: ["u3"],
      },
    },
  ],
  [
    "addGroupMembers",
    () => groups.addGroupMembers("g1", ["u2"]),
    { route: "PUT /group/g1/members", body: { members: ["u2"] } },
  ],
  [
    "removeGroupMembers",
    () => groups.removeGroupMembers("g1", ["u2"]),
    {
      route: "DELETE /group/g1/members",
      body: { members: ["u2"] },
    },
  ],
  [
    "deleteGroup",
    () => groups.deleteGroup("g1"),
    { route: "DELETE /group/g1" },
  ],
];

describe("groups API requests", () => {
  beforeEach(() => {
    request.mockResolvedValue(answer());
  });

  it.each(cases)("%s", async (_name, run, expected) => {
    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  });

  it("decodes the names in a list", async () => {
    const { items, total } = await groups.getGroups();

    expect(total).toBe(1);
    expect(items[0].manager?.displayName).toBe("A & B");
    expect(items[0].members?.[0].displayName).toBe("C < D");
  });

  it("decodes the names in a group", async () => {
    request.mockResolvedValue(answer().items[0]);

    const group = await groups.getGroupById("g1", true);

    expect(group.manager?.displayName).toBe("A & B");
    expect(group.members?.[0].displayName).toBe("C < D");
  });

  it("replaces an unknown sorting with the default one", async () => {
    const broken = GroupsFilter.getFilter({
      ...location,
      search: "?sortby=color&sortorder=up&page=3",
    });

    await groups.getGroups(broken ?? undefined);

    expect(describeRequest(request.mock.calls[0])).toEqual({
      route: "GET /group",
      query: [
        "count=100",
        "sortBy=title",
        "sortOrder=0",
        "startIndex=200",
      ],
    });
  });
});

describe("groups filter in the address bar", () => {
  it("writes only what differs from the default", () => {
    expect(GroupsFilter.getDefault().toUrlParams()).toBe(
      "page=1&sortby=title&sortorder=ascending",
    );
  });

  it("reads back what it wrote", () => {
    const written = filter();
    written.search = "a&b";

    const read = GroupsFilter.getFilter({
      ...location,
      search: `?${written.toUrlParams()}`,
    });

    expect(read).toMatchObject({
      page: 2,
      pageCount: 25,
      search: "a&b",
      sortBy: "manager",
      sortOrder: "descending",
      userId: "u1",
      searchByManager: true,
    });
  });

  it("clones the whole filter or the sorting alone", () => {
    const source = filter();

    expect(source.clone().equals(source)).toBe(true);
    expect(source.clone(true)).toMatchObject({
      page: 0,
      pageCount: 100,
      search: "",
      sortBy: "manager",
      sortOrder: "descending",
      userId: null,
      searchByManager: false,
    });
  });
});
