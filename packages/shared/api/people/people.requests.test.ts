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

import {
  AccountLoginType,
  AccountsSearchArea,
  EmployeeActivationStatus,
  EmployeeStatus,
  EmployeeType,
  PaymentsType,
  RecaptchaType,
  ThemeKeys,
} from "../../enums";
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

import * as people from ".";
import Filter from "./filter";

const { signal } = new AbortController();

const encodedUser = () => ({
  id: "u1",
  displayName: "A &amp; B",
  createdBy: { id: "u2", displayName: "C &lt; D" },
});

const FIELDS =
  "fields=id,displayName,groups,name,avatar,avatarSmall,isOwner,isAdmin,profileUrl,listAdminModules";

const filter = () => {
  const result = Filter.getDefault();
  result.page = 2;
  result.pageCount = 25;
  result.sortBy = "email";
  result.sortOrder = "descending";
  result.employeeStatus = EmployeeStatus.Disabled;
  result.activationStatus = EmployeeActivationStatus.Pending;
  result.role = EmployeeType.Admin;
  result.search = " a&b ";
  result.group = "g1";
  result.payments = PaymentsType.Paid;
  result.accountLoginType = AccountLoginType.LDAP;
  result.withoutGroup = true;
  result.quotaFilter = 2;
  result.filterSeparator = ";";
  result.invitedByMe = true;
  result.inviterId = "u3";
  result.area = "guests";
  result.includeStrangers = true;
  result.includeShared = true;
  return result;
};

const roles = () => {
  const result = Filter.getDefault();
  result.role = [EmployeeType.Admin, EmployeeType.RoomAdmin];
  result.area = "people";
  return result;
};

const FILTER_QUERY = [
  "accountLoginType=1",
  "area=2",
  "count=25",
  "employeeStatus=2",
  "employeeType=DocSpaceAdmin",
  "filterSeparator=;",
  "filterValue=a&b",
  "groupId=g1",
  "invitedByMe=true",
  "inviterId=u3",
  "payments=0",
  "quotaFilter=2",
  "sortBy=email",
  "sortOrder=1",
  "startIndex=50",
  "withoutGroup=true",
];

const SHARE_QUERY = [
  "area=2",
  "count=25",
  "employeeStatus=2",
  "filterSeparator=;",
  "filterValue=a&b",
  "includeShared=true",
  "invitedByMe=true",
  "inviterId=u3",
  "startIndex=50",
];

const GROUP_QUERY = ["count=25", "filterValue=a&b", "startIndex=50"];

const DEFAULT_QUERY = ["count=100", "sortBy=displayname", "sortOrder=0"];

const DEFAULT_SHARE_QUERY = ["count=100"];

const confirm = { headers: { confirm: "key" } };

const cases: [string, () => unknown, object][] = [
  [
    "getUserList by default",
    () => people.getUserList(),
    { route: "GET /people/filter", query: DEFAULT_QUERY },
  ],
  [
    "getUserList with a filter",
    () => people.getUserList(filter(), signal),
    { route: "GET /people/filter", query: FILTER_QUERY, signal },
  ],
  [
    "getUserList with several roles",
    () => people.getUserList(roles()),
    {
      route: "GET /people/filter",
      query: [
        "area=1",
        "count=100",
        "employeeTypes=1",
        "employeeTypes=3",
        "sortBy=displayname",
        "sortOrder=0",
      ],
    },
  ],
  [
    "getUser",
    () => people.getUser(),
    { route: "GET /people/@self", skipUnauthorized: true },
  ],
  [
    "getUser by name with headers",
    () => people.getUser("alice", { "X-Test": "1" }),
    {
      route: "GET /people/alice",
      headers: { "X-Test": "1" },
      skipUnauthorized: true,
    },
  ],
  [
    "getUserByEmail",
    () => people.getUserByEmail("a@b.c"),
    { route: "GET /people/email", query: ["email=a@b.c"] },
  ],
  [
    "getUserByEmail from a confirm link",
    () => people.getUserByEmail("a@b.c", "key", "de"),
    { route: "GET /people/email", query: ["culture=de", "email=a@b.c"], ...confirm },
  ],
  [
    "checkUserExists",
    () => people.checkUserExists("a@b.c"),
    { route: "GET /people/exists", query: ["email=a@b.c"] },
  ],
  [
    "checkUserExists from a confirm link",
    () => people.checkUserExists("a+b@c.d", "key", "de"),
    {
      route: "GET /people/exists",
      query: ["culture=de", "email=a+b@c.d"],
      ...confirm,
    },
  ],
  [
    "getUserFromConfirm",
    () => people.getUserFromConfirm("u1", "key"),
    { route: "GET /people/u1", ...confirm },
  ],
  [
    "getUserFromConfirm without a key",
    () => people.getUserFromConfirm("u1"),
    { route: "GET /people/u1" },
  ],
  [
    "getUserById",
    () => people.getUserById("u1", signal, { skipForbidden: true }),
    { route: "GET /people/u1", signal, skipForbidden: true },
  ],
  [
    "getUserPhoto",
    () => people.getUserPhoto("u1"),
    { route: "GET /people/u1/photo", skipRedirect: true },
  ],
  [
    "startEmptyPersonal",
    () => people.startEmptyPersonal(),
    { route: "POST /people/delete/personal/start" },
  ],
  [
    "getEmptyPersonalProgress",
    () => people.getEmptyPersonalProgress(),
    { route: "GET /people/delete/personal/progress" },
  ],
  [
    "createUser",
    () =>
      people.createUser(
        { email: "a@b.c", firstName: "A", type: 4, fromInviteLink: true },
        "key",
      ),
    {
      route: "POST /people",
      body: { email: "a@b.c", firstName: "A", type: 4, fromInviteLink: true },
      ...confirm,
    },
  ],
  [
    "createUser without a key",
    () => people.createUser({ email: "a@b.c" }),
    { route: "POST /people", body: { email: "a@b.c" } },
  ],
  [
    "changePassword",
    () => people.changePassword("u1", "hash", "key"),
    {
      route: "PUT /people/u1/password",
      body: { passwordHash: "hash" },
      ...confirm,
    },
  ],
  [
    "changeEmail by an encrypted address",
    () => people.changeEmail("u1", "a@b.c", "enc", "key"),
    { route: "PUT /people/u1/email", body: { encEmail: "enc" }, ...confirm },
  ],
  [
    "changeEmail by a plain address",
    () => people.changeEmail("u1", "a@b.c", "", "key"),
    { route: "PUT /people/u1/email", body: { email: "a@b.c" }, ...confirm },
  ],
  [
    "updateActivationStatus",
    () =>
      people.updateActivationStatus(
        EmployeeActivationStatus.Activated,
        "u1",
        "key",
      ),
    {
      route: "PUT /people/activationstatus/1",
      body: { userIds: ["u1"] },
      ...confirm,
    },
  ],
  [
    "updateUser",
    () => people.updateUser({ id: "u1", FirstName: "A", lastName: "B" }),
    {
      route: "PUT /people/u1",
      body: { id: "u1", FirstName: "A", lastName: "B" },
    },
  ],
  [
    "deleteSelf",
    () => people.deleteSelf("key"),
    { route: "DELETE /people/@self", ...confirm },
  ],
  [
    "sendInstructionsToChangePassword",
    () => people.sendInstructionsToChangePassword("a@b.c"),
    {
      route: "POST /people/password",
      body: { email: "a@b.c", recaptchaResponse: "" },
    },
  ],
  [
    "sendInstructionsToChangePassword with a captcha",
    () =>
      people.sendInstructionsToChangePassword(
        "a@b.c",
        "token",
        RecaptchaType.Default,
      ),
    {
      route: "POST /people/password",
      body: { email: "a@b.c", recaptchaResponse: "token", recaptchaType: 0 },
    },
  ],
  [
    "getListAdmins",
    () => people.getListAdmins(),
    {
      route: "GET /people/filter",
      query: [
        "count=100",
        "isAdministrator=true",
        "sortBy=displayname",
        "sortOrder=0",
      ],
    },
  ],
  [
    "getAdmins",
    () => people.getAdmins(false),
    { route: "GET /people/filter", query: ["isAdministrator=true"] },
  ],
  [
    "getAdmins with the listed fields",
    () => people.getAdmins(true),
    { route: "GET /people/filter", query: [FIELDS, "isAdministrator=true"] },
  ],
  [
    "changeProductAdmin",
    () => people.changeProductAdmin("u1", "p1", true),
    {
      route: "PUT /settings/security/administrator",
      body: { productId: "p1", userId: "u1", administrator: true },
    },
  ],
  [
    "inviteUsers",
    () =>
      people.inviteUsers({
        invitations: [{ email: "a@b.c", type: 1 }],
        culture: "de",
      }),
    {
      route: "POST /people/invite",
      body: { invitations: [{ email: "a@b.c", type: 1 }], culture: "de" },
    },
  ],
  [
    "resendUserInvites",
    () => people.resendUserInvites(["u1"]),
    { route: "PUT /people/invite", body: { userIds: ["u1"] } },
  ],
  [
    "resendInvitesAgain",
    () => people.resendInvitesAgain(),
    { route: "PUT /people/invite", body: { userIds: [], resendAll: true } },
  ],
  [
    "updateUserCulture",
    () => people.updateUserCulture("u1", "de"),
    { route: "PUT /people/u1/culture", body: { cultureName: "de" } },
  ],
  [
    "createThumbnailsAvatar",
    () =>
      people.createThumbnailsAvatar("u1", { x: 1, y: 2, width: 3, height: 4 }),
    {
      route: "POST /people/u1/photo/thumbnails",
      body: { x: 1, y: 2, width: 3, height: 4 },
    },
  ],
  [
    "deleteAvatar",
    () => people.deleteAvatar("u1"),
    { route: "DELETE /people/u1/photo" },
  ],
  [
    "downgradeUserType",
    () => people.downgradeUserType(EmployeeType.Guest, "u1", "u2"),
    {
      route: "POST /people/type",
      body: { type: "Guest", userId: "u1", reassignUserId: "u2" },
    },
  ],
  [
    "downgradeUserType without a recipient",
    () => people.downgradeUserType(EmployeeType.User, "u1"),
    { route: "POST /people/type", body: { type: "User", userId: "u1" } },
  ],
  [
    "getReassignmentProgress",
    () => people.getReassignmentProgress("u1"),
    { route: "GET /people/type/progress/u1" },
  ],
  [
    "terminateReassignment",
    () => people.terminateReassignment("u1"),
    { route: "PUT /people/type/terminate", body: { userId: "u1" } },
  ],
  [
    "reassignmentNecessary",
    () => people.reassignmentNecessary("u1", EmployeeType.Guest),
    {
      route: "GET /people/reassign/necessary",
      query: ["type=Guest", "userId=u1"],
    },
  ],
  [
    "linkOAuth",
    () => people.linkOAuth("profile"),
    {
      route: "PUT /people/thirdparty/linkaccount",
      body: { serializedProfile: "profile" },
    },
  ],
  [
    "signupOAuth",
    () =>
      people.signupOAuth(
        { serializedProfile: "p", key: "k", employeeType: "1", culture: "de" },
        "key",
      ),
    {
      route: "POST /people/thirdparty/signup",
      body: {
        serializedProfile: "p",
        key: "k",
        employeeType: "RoomAdmin",
        culture: "de",
      },
      ...confirm,
    },
  ],
  [
    "unlinkOAuth",
    () => people.unlinkOAuth("google"),
    {
      route: "DELETE /people/thirdparty/unlinkaccount",
      query: ["provider=google"],
    },
  ],
  [
    "sendInstructionsToDelete",
    () => people.sendInstructionsToDelete(),
    { route: "PUT /people/self/delete" },
  ],
  [
    "sendInstructionsToChangeEmail",
    () => people.sendInstructionsToChangeEmail("u1", "a@b.c"),
    { route: "POST /people/email", body: { userId: "u1", email: "a@b.c" } },
  ],
  [
    "deleteUser",
    () => people.deleteUser("u1"),
    { route: "DELETE /people/u1" },
  ],
  [
    "deleteGuests",
    () => people.deleteGuests(["u1"]),
    { route: "DELETE /people/guests", body: { userIds: ["u1"] } },
  ],
  [
    "getLinkToShareGuest",
    () => people.getLinkToShareGuest("u1"),
    { route: "GET /people/guests/u1/share" },
  ],
  [
    "addGuest",
    () => people.addGuest("a@b.c", "key", true),
    {
      route: "POST /people/guests/share/approve",
      body: { email: "a@b.c" },
      skipLogout: true,
      ...confirm,
    },
  ],
  [
    "addGuest without a key",
    () => people.addGuest("a@b.c"),
    { route: "POST /people/guests/share/approve", body: { email: "a@b.c" } },
  ],
  [
    "deleteUsers",
    () => people.deleteUsers(["u1", "u2"]),
    { route: "PUT /people/delete", body: { userIds: ["u1", "u2"] } },
  ],
  [
    "getSelectorUserList",
    () => people.getSelectorUserList(),
    { route: "GET /people/filter", query: ["fields=id,displayName,groups"] },
  ],
  [
    "changeTheme",
    () => people.changeTheme(ThemeKeys.DarkStr, "sepia"),
    {
      route: "PUT /people/theme",
      body: { theme: "Dark", pluginTheme: "sepia" },
    },
  ],
  [
    "changeTheme without a plugin theme",
    () => people.changeTheme(ThemeKeys.SystemStr),
    { route: "PUT /people/theme", body: { theme: "System" } },
  ],
  [
    "getUsersByQuery",
    () => people.getUsersByQuery("a b"),
    { route: "GET /people/search", query: ["query=a b"] },
  ],
  [
    "setCustomUserQuota",
    () => people.setCustomUserQuota(["u1"], "-1"),
    { route: "PUT /people/userquota", body: { userIds: ["u1"], quota: -1 } },
  ],
  [
    "resetUserQuota",
    () => people.resetUserQuota(["u1"]),
    { route: "PUT /people/resetquota", body: { userIds: ["u1"] } },
  ],
];

const listCases: [string, () => unknown, object][] = [
  [
    "updateUserStatus",
    () => people.updateUserStatus(EmployeeStatus.Disabled, ["u1"]),
    { route: "PUT /people/status/2", body: { userIds: ["u1"] } },
  ],
  [
    "updateUserType",
    () => people.updateUserType(EmployeeType.Admin, ["u1"]),
    { route: "PUT /people/type/DocSpaceAdmin", body: { userIds: ["u1"] } },
  ],
];

const memberCases: [string, () => unknown, object][] = [
  [
    "people of a room",
    () => people.getMembersList(AccountsSearchArea.People, 7, filter(), signal),
    { route: "GET /people/room/7", query: SHARE_QUERY, signal },
  ],
  [
    "people of a file with several roles",
    () =>
      people.getMembersList(
        AccountsSearchArea.People,
        "f1",
        roles(),
        undefined,
        "file",
      ),
    {
      route: "GET /people/file/f1",
      query: [
        "area=1",
        "count=100",
        "employeeTypes=DocSpaceAdmin",
        "employeeTypes=RoomAdmin",
      ],
    },
  ],
  [
    "people of a folder",
    () =>
      people.getMembersList(
        AccountsSearchArea.People,
        8,
        undefined,
        undefined,
        "folder",
      ),
    { route: "GET /people/folder/8", query: DEFAULT_SHARE_QUERY },
  ],
  [
    "groups of a room",
    () => people.getMembersList(AccountsSearchArea.Groups, 7, filter(), signal),
    { route: "GET /group/room/7", query: GROUP_QUERY, signal },
  ],
  [
    "groups of a file",
    () =>
      people.getMembersList(
        AccountsSearchArea.Groups,
        9,
        undefined,
        undefined,
        "file",
      ),
    { route: "GET /group/file/9", query: DEFAULT_SHARE_QUERY },
  ],
  [
    "groups of a folder",
    () =>
      people.getMembersList(
        AccountsSearchArea.Groups,
        8,
        undefined,
        undefined,
        "folder",
      ),
    { route: "GET /group/folder/8", query: DEFAULT_SHARE_QUERY },
  ],
  [
    "everybody of a room",
    () => people.getMembersList(AccountsSearchArea.Any, 7, filter(), signal),
    { route: "GET /accounts/room/7/search", query: SHARE_QUERY, signal },
  ],
  [
    "everybody of a file",
    () =>
      people.getMembersList(
        AccountsSearchArea.Any,
        9,
        undefined,
        undefined,
        "file",
      ),
    { route: "GET /accounts/file/9/search", query: DEFAULT_SHARE_QUERY },
  ],
  [
    "everybody of a folder",
    () =>
      people.getMembersList(
        AccountsSearchArea.Any,
        8,
        undefined,
        undefined,
        "folder",
      ),
    { route: "GET /accounts/folder/8/search", query: DEFAULT_SHARE_QUERY },
  ],
];

const decoded: [string, () => Promise<unknown>][] = [
  ["getUser", () => people.getUser()],
  ["getUserByEmail", () => people.getUserByEmail("a@b.c")],
  ["getUserFromConfirm", () => people.getUserFromConfirm("u1")],
  ["getUserById", () => people.getUserById("u1")],
  ["createUser", () => people.createUser({})],
  ["updateUser", () => people.updateUser({ id: "u1" })],
  ["updateUserCulture", () => people.updateUserCulture("u1", "de")],
];

describe("people API requests", () => {
  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ items: [], total: 0 });
  });

  const check = async (run: () => unknown, expected: object) => {
    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  };

  it.each(cases)("%s", (_name, run, expected) => check(run, expected));

  it.each(listCases)("%s", (_name, run, expected) => {
    request.mockResolvedValue([]);

    return check(run, expected);
  });

  it.each(memberCases)("getMembersList: %s", (_name, run, expected) =>
    check(run, expected),
  );

  it("sends the avatar as the given form", async () => {
    const data = new FormData();
    data.append("Autosave", "true");

    await check(() => people.loadAvatar("u1", data), {
      route: "POST /people/u1/photo",
      body: ["Autosave=true"],
    });
  });
});

describe("people API answers", () => {
  beforeEach(() => {
    request.mockReset();
  });

  it.each(decoded)("%s decodes the names", async (_name, run) => {
    request.mockResolvedValue(encodedUser());

    expect(await run()).toEqual({
      id: "u1",
      displayName: "A & B",
      createdBy: { id: "u2", displayName: "C < D" },
    });
  });

  it.each([
    ["getUser", () => people.getUser()],
    ["getUserFromConfirm", () => people.getUserFromConfirm("u1", "key")],
    ["createUser", () => people.createUser({})],
  ])("%s passes an empty answer through", async (_name, run) => {
    request.mockResolvedValue(undefined);

    expect(await run()).toBeUndefined();
  });

  it("decodes the names in a list", async () => {
    request.mockResolvedValue({ items: [encodedUser()], total: 1 });

    const { items, total } = await people.getUserList();

    expect(total).toBe(1);
    expect(items[0].displayName).toBe("A & B");
    expect(items[0].createdBy?.displayName).toBe("C < D");
  });

  it.each([
    ["updateUserStatus", () => people.updateUserStatus(EmployeeStatus.Active, [])],
    ["updateUserType", () => people.updateUserType(EmployeeType.User, [])],
  ])("%s decodes the names of the changed users", async (_name, run) => {
    request.mockResolvedValue([encodedUser()]);

    const [user] = await run();

    expect(user.displayName).toBe("A & B");
    expect(user.createdBy?.displayName).toBe("C < D");
  });

  it("marks the groups among the members", async () => {
    request.mockResolvedValue({
      items: [encodedUser(), { id: "g1", name: "Dev", membersCount: 0 }],
      total: 2,
    });

    const { items } = await people.getMembersList(AccountsSearchArea.Any, 7);

    expect(items[0]).toMatchObject({ displayName: "A & B" });
    expect(items[0]).not.toHaveProperty("isGroup");
    expect(items[1]).toMatchObject({ id: "g1", isGroup: true });
  });
});

describe("people filter", () => {
  const location = { pathname: "/", hash: "", state: null, key: "" };

  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ items: [], total: 0 });
  });

  it("reads the values of the address bar", async () => {
    await people.getUserList(
      Filter.getFilter({
        ...location,
        search:
          "?employeeType=3&employeestatus=2&payments=1&accountLoginType=2&quotaFilter=1&page=3&area=people",
      }),
    );

    expect(describeRequest(request.mock.calls[0]).query).toEqual([
      "accountLoginType=2",
      "area=1",
      "count=100",
      "employeeStatus=2",
      "employeeType=DocSpaceAdmin",
      "payments=1",
      "quotaFilter=1",
      "sortBy=displayname",
      "sortOrder=0",
      "startIndex=200",
    ]);
  });

  it("replaces the unknown values with the first allowed ones", async () => {
    await people.getUserList(
      Filter.getFilter({
        ...location,
        search:
          "?employeeType=x&employeestatus=9&payments=9&accountLoginType=9&sortby=color&sortorder=up&area=x",
      }),
    );

    expect(describeRequest(request.mock.calls[0]).query).toEqual([
      "accountLoginType=0",
      "area=0",
      "count=100",
      "employeeStatus=1",
      "employeeType=RoomAdmin",
      "payments=0",
      "sortBy=AZ",
      "sortOrder=0",
    ]);
  });

  it("reads back what it wrote", () => {
    const written = filter();
    written.search = "a&b";
    written.role = [EmployeeType.Admin, EmployeeType.RoomAdmin];

    const read = Filter.getFilter({
      ...location,
      search: `?${written.toUrlParams()}`,
    });

    expect(read).toMatchObject({
      page: 2,
      pageCount: 25,
      sortBy: "email",
      sortOrder: "descending",
      employeeStatus: EmployeeStatus.Disabled,
      search: "a&b",
      group: "g1",
      payments: PaymentsType.Paid,
      accountLoginType: AccountLoginType.LDAP,
      withoutGroup: true,
      quotaFilter: 2,
      filterSeparator: ";",
      area: "guests",
    });
  });

  it("clones the whole filter or the sorting alone", () => {
    const source = filter();

    expect(source.clone().equals(source)).toBe(true);
    expect(source.clone(true)).toMatchObject({
      page: 0,
      pageCount: 100,
      search: "",
      sortBy: "email",
      sortOrder: "descending",
      role: null,
    });
  });
});
