// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AxiosRequestConfig } from "axios";

type TSentConfig = AxiosRequestConfig & { skipForbidden?: boolean };

const request = vi.fn(
  async (_options: TSentConfig, _skipRedirect?: boolean): Promise<unknown> =>
    undefined,
);

vi.mock("../client", () => ({
  request: (options: TSentConfig, skipRedirect?: boolean) =>
    request(options, skipRedirect),
}));

import {
  FolderType,
  MembersSubjectType,
  RoomSearchArea,
  RoomsType,
  ShareAccessRights,
  ShareLinkType,
} from "../../enums";
import RoomsFilter from "./filter";
import * as rooms from "./index";

const { signal } = new AbortController();

const answer = () => ({
  files: [],
  folders: [],
  items: [],
  members: [],
  current: { rootFolderType: FolderType.Rooms },
});

const plain = (data: unknown) =>
  typeof data === "string"
    ? JSON.parse(data)
    : data && JSON.parse(JSON.stringify(data));

const sent = () => {
  expect(request).toHaveBeenCalledTimes(1);
  const [options, skipRedirect] = request.mock.calls[0];
  const url = new URL(options.url ?? "", "http://portal/");
  Object.entries(options.params ?? {}).forEach(([key, value]) =>
    url.searchParams.append(key, String(value)),
  );
  const query = [...url.searchParams].map(([key, value]) => `${key}=${value}`);
  const body = plain(options.data);
  const requestToken = options.headers?.["Request-Token"];

  return {
    route: `${options.method?.toUpperCase()} ${decodeURIComponent(url.pathname).toLowerCase()}`,
    ...(query.length && { query: query.sort() }),
    ...(body !== undefined && { body }),
    ...(skipRedirect && { skipRedirect }),
    ...(options.skipForbidden && { skipForbidden: true }),
    ...(options.signal && { signal: options.signal }),
    ...(requestToken && { requestToken }),
  };
};

const cases: [string, () => unknown, object][] = [
  [
    "getRoomInfo",
    () => rooms.getRoomInfo(7),
    { route: "GET /files/rooms/7" },
  ],
  [
    "getRoomInfo of a third-party room",
    () => rooms.getRoomInfo("sbox-1-a|b"),
    { route: "GET /files/rooms/sbox-1-a|b" },
  ],
  [
    "getRoomMembers",
    () =>
      rooms.getRoomMembers(
        7,
        { filterType: 0, filterValue: "a b", count: 100, startIndex: 0 },
        signal,
      ),
    {
      route: "GET /files/rooms/7/share",
      query: ["count=100", "filterType=0", "filterValue=a b", "startIndex=0"],
      signal,
    },
  ],
  [
    "getRoomMembers without a filter",
    () => rooms.getRoomMembers(7, {}),
    { route: "GET /files/rooms/7/share" },
  ],
  [
    "updateRoomMemberRole",
    () =>
      rooms.updateRoomMemberRole(7, {
        invitations: [{ id: "u1", access: ShareAccessRights.None }],
        notify: false,
      }),
    {
      route: "PUT /files/rooms/7/share",
      body: { invitations: [{ id: "u1", access: 0 }], notify: false },
    },
  ],
  [
    "updateFileMemberAccess",
    () =>
      rooms.updateFileMemberAccess(5, {
        share: [{ shareTo: "u1", access: ShareAccessRights.ReadOnly }],
      }),
    {
      route: "PUT /files/file/5/share",
      body: { share: [{ shareTo: "u1", access: 2 }] },
    },
  ],
  [
    "getHistory of a folder",
    () =>
      rooms.getHistory(
        "folder",
        7,
        { page: 0, startIndex: 0, count: 25, fromDate: "2026-01-01" },
        signal,
        "token",
      ),
    {
      route: "GET /files/folder/7/log",
      query: expect.arrayContaining([
        "count=25",
        "fromDate=2026-01-01",
        "startIndex=0",
      ]),
      signal,
      requestToken: "token",
    },
  ],
  [
    "getHistory of a file",
    () => rooms.getHistory("file", 5, { page: 0, startIndex: 25, count: 25 }),
    {
      route: "GET /files/file/5/log",
      query: expect.arrayContaining(["count=25", "startIndex=25"]),
    },
  ],
  [
    "createRoom",
    () => rooms.createRoom({ roomType: RoomsType.CustomRoom, title: "Room" }),
    { route: "POST /files/rooms", body: { roomType: 5, title: "Room" } },
  ],
  [
    "createRoomInThirdpary",
    () =>
      rooms.createRoomInThirdpary("sbox-1", {
        roomType: RoomsType.PublicRoom,
        title: "Room",
        createAsNewFolder: true,
      }),
    {
      route: "POST /files/rooms/thirdparty/sbox-1",
      body: { roomType: 6, title: "Room", createAsNewFolder: true },
    },
  ],
  [
    "editRoom",
    () => rooms.editRoom(7, { title: "Room" }),
    { route: "PUT /files/rooms/7", body: { title: "Room" } },
  ],
  [
    "pinRoom",
    () => rooms.pinRoom(7),
    { route: "PUT /files/rooms/7/pin", skipRedirect: true },
  ],
  [
    "unpinRoom",
    () => rooms.unpinRoom(7),
    { route: "PUT /files/rooms/7/unpin" },
  ],
  [
    "createTag",
    () => rooms.createTag("tag"),
    { route: "POST /files/tags", body: { name: "tag" } },
  ],
  [
    "removeTagRequest",
    () => rooms.removeTagRequest(["tag"]),
    { route: "DELETE /files/tags", body: { names: ["tag"] } },
  ],
  [
    "updateTagName",
    () => rooms.updateTagName("old", "new"),
    { route: "PUT /files/tags", body: { oldName: "old", newName: "new" } },
  ],
  [
    "addTagsToRoom",
    () => rooms.addTagsToRoom(7, ["tag"]),
    { route: "PUT /files/rooms/7/tags", body: { names: ["tag"] } },
  ],
  [
    "removeTagsFromRoom",
    () => rooms.removeTagsFromRoom(7, ["tag"]),
    { route: "DELETE /files/rooms/7/tags", body: { names: ["tag"] } },
  ],
  ["getTags", () => rooms.getTags(), { route: "GET /files/tags" }],
  [
    "addLogoToRoom",
    () => rooms.addLogoToRoom(7, { tmpFile: "a.png", x: 0, y: 0 }),
    {
      route: "POST /files/rooms/7/logo",
      body: { tmpFile: "a.png", x: 0, y: 0 },
    },
  ],
  [
    "removeLogoFromRoom",
    () => rooms.removeLogoFromRoom(7),
    { route: "DELETE /files/rooms/7/logo" },
  ],
  [
    "setInvitationLinks",
    () =>
      rooms.setInvitationLinks(
        7,
        "Invite",
        ShareAccessRights.ReadOnly,
        "l1",
        "2026-12-31T00:00:00",
        5,
      ),
    {
      route: "PUT /files/rooms/7/links",
      body: {
        linkId: "l1",
        title: "Invite",
        access: 2,
        expirationDate: "2026-12-31T00:00:00",
        maxUseCount: 5,
      },
      skipRedirect: true,
    },
  ],
  [
    "resendEmailInvitations",
    () => rooms.resendEmailInvitations(7),
    { route: "POST /files/rooms/7/resend", body: { resendAll: true } },
  ],
  [
    "getRoomSecurityInfo",
    () => rooms.getRoomSecurityInfo(7),
    { route: "GET /files/rooms/7/share", query: ["filterType=1"] },
  ],
  [
    "setRoomSecurity",
    () =>
      rooms.setRoomSecurity(7, {
        invitations: [{ email: "a@b.c", access: ShareAccessRights.ReadOnly }],
        notify: true,
        message: "Hi",
      }),
    {
      route: "PUT /files/rooms/7/share",
      body: {
        invitations: [{ email: "a@b.c", access: 2 }],
        notify: true,
        message: "Hi",
      },
      skipRedirect: true,
    },
  ],
  [
    "editExternalLink",
    () =>
      rooms.editExternalLink(
        7,
        "l1",
        "Link",
        ShareAccessRights.ReadOnly,
        null,
        ShareLinkType.External,
        "pass",
        false,
        true,
        false,
      ),
    {
      route: "PUT /files/rooms/7/links",
      body: {
        linkId: "l1",
        title: "Link",
        access: 2,
        expirationDate: null,
        linkType: 1,
        password: "pass",
        disabled: false,
        denyDownload: true,
        internal: false,
      },
      skipRedirect: true,
    },
  ],
  [
    "createExternalLink",
    () => rooms.createExternalLink(7, { title: "Link" }),
    {
      route: "PUT /files/rooms/7/links",
      body: { title: "Link", access: 2, linkType: 1, internal: false },
      skipRedirect: true,
    },
  ],
  [
    "getExternalLinks",
    () => rooms.getExternalLinks(7, ShareLinkType.External),
    { route: "GET /files/rooms/7/links", query: ["type=1"] },
  ],
  [
    "getPrimaryLink",
    () => rooms.getPrimaryLink(7),
    { route: "GET /files/rooms/7/link", skipRedirect: true },
  ],
  [
    "validatePublicRoomKey",
    () => rooms.validatePublicRoomKey("key"),
    { route: "GET /files/share/key" },
  ],
  [
    "validatePublicRoomKey with search params",
    () =>
      rooms.validatePublicRoomKey("key", new URLSearchParams({ fileId: "5" })),
    { route: "GET /files/share/key", query: ["fileId=5"] },
  ],
  [
    "validatePublicRoomPassword",
    () => rooms.validatePublicRoomPassword("key", "hash", signal),
    {
      route: "POST /files/share/key/password",
      body: { password: "hash" },
      signal,
    },
  ],
  [
    "setCustomRoomQuota",
    () => rooms.setCustomRoomQuota([7, "sbox-1"], 100),
    {
      route: "PUT /files/rooms/roomquota",
      body: { roomIds: [7, "sbox-1"], quota: 100 },
    },
  ],
  [
    "resetRoomQuota",
    () => rooms.resetRoomQuota([7]),
    { route: "PUT /files/rooms/resetquota", body: { roomIds: [7] } },
  ],
  [
    "getRoomCovers",
    () => rooms.getRoomCovers(),
    { route: "GET /files/rooms/covers" },
  ],
  [
    "exportRoomIndex",
    () => rooms.exportRoomIndex(7),
    { route: "POST /files/rooms/7/indexexport" },
  ],
  [
    "getExportRoomIndexProgress",
    () => rooms.getExportRoomIndexProgress(),
    { route: "GET /files/rooms/indexexport" },
  ],
  [
    "createTemplate",
    () =>
      rooms.createTemplate({
        roomId: 7,
        title: "Template",
        share: ["a@b.c"],
        tags: ["tag"],
        public: true,
        quota: 100,
      }),
    {
      route: "POST /files/roomtemplate",
      body: {
        roomId: 7,
        title: "Template",
        share: ["a@b.c"],
        tags: ["tag"],
        public: true,
        quota: 100,
      },
    },
  ],
  [
    "getCreateTemplateProgress",
    () => rooms.getCreateTemplateProgress(),
    { route: "GET /files/roomtemplate/status" },
  ],
  [
    "createRoomFromTemplate",
    () => rooms.createRoomFromTemplate({ templateId: 9, title: "Room" }),
    {
      route: "POST /files/rooms/fromtemplate",
      body: { templateId: 9, title: "Room" },
    },
  ],
  [
    "getCreateRoomFromTemplateProgress",
    () => rooms.getCreateRoomFromTemplateProgress(),
    { route: "GET /files/rooms/fromtemplate/status" },
  ],
  [
    "getKnowledgeBaseSourceSummary",
    () => rooms.getKnowledgeBaseSourceSummary(7, signal),
    {
      route: "GET /files/rooms/7/knowledgebase/summary",
      skipForbidden: true,
      signal,
    },
  ],
  [
    "createKnowledgeBaseFromRoom",
    () => rooms.createKnowledgeBaseFromRoom(7, { title: "Base" }),
    {
      route: "POST /files/rooms/7/knowledgebase",
      body: { title: "Base" },
      skipForbidden: true,
    },
  ],
  [
    "getKnowledgeBaseCreatingStatus",
    () => rooms.getKnowledgeBaseCreatingStatus("job"),
    {
      route: "GET /files/rooms/knowledgebase/status",
      query: ["id=job"],
      skipForbidden: true,
    },
  ],
  [
    "getKnowledgeWebsites",
    () => rooms.getKnowledgeWebsites(7),
    {
      route: "GET /files/rooms/7/websites",
      skipForbidden: true,
    },
  ],
  [
    "addKnowledgeWebsite",
    () => rooms.addKnowledgeWebsite(7, "https://example.com"),
    {
      route: "POST /files/rooms/7/websites",
      body: { url: "https://example.com" },
      skipForbidden: true,
    },
  ],
  [
    "deleteKnowledgeWebsite",
    () => rooms.deleteKnowledgeWebsite(7, 3),
    {
      route: "DELETE /files/rooms/7/websites/3",
      skipForbidden: true,
    },
  ],
  [
    "retryKnowledgeWebsitesVectorization",
    () => rooms.retryKnowledgeWebsitesVectorization(7, [3, 4]),
    {
      route: "POST /files/rooms/7/websites/vectorization",
      body: { websiteIds: [3, 4] },
      skipForbidden: true,
    },
  ],
  [
    "getTemplateAvailable",
    () => rooms.getTemplateAvailable(9),
    { route: "GET /files/roomtemplate/9/public" },
  ],
  [
    "setTemplateAvailable",
    () => rooms.setTemplateAvailable(9, true),
    {
      route: "PUT /files/roomtemplate/public",
      body: { id: 9, public: true },
    },
  ],
  [
    "hideConfirmRoomLifetime",
    () => rooms.hideConfirmRoomLifetime(true),
    { route: "PUT /files/hideconfirmroomlifetime", body: { set: true } },
  ],
  [
    "createGroupRooms",
    () =>
      rooms.createGroupRooms({
        name: "Group",
        icon: "icon",
        rooms: [7],
        searchArea: RoomSearchArea.Active,
      }),
    {
      route: "POST /files/group",
      body: { name: "Group", icon: "icon", rooms: [7], searchArea: "Active" },
    },
  ],
  [
    "getRoomGroups",
    () => rooms.getRoomGroups(),
    {
      route: "GET /files/group",
      query: ["includeMembers=false", "searchArea=Active"],
    },
  ],
  [
    "getGroupById",
    () => rooms.getGroupById(3),
    { route: "GET /files/group/3", query: ["includeMembers=true"] },
  ],
  [
    "updateGroupIcon",
    () => rooms.updateGroupIcon(3, "icon"),
    { route: "POST /files/group/3/icon", body: { icon: "icon" } },
  ],
  [
    "updateRoomGroup",
    () => rooms.updateRoomGroup(3, { groupName: "Group", roomsToAdd: [7] }),
    {
      route: "PUT /files/group/3",
      body: { groupName: "Group", roomsToAdd: [7] },
    },
  ],
  [
    "deleteRoomGroup",
    () => rooms.deleteRoomGroup(3),
    { route: "DELETE /files/group/3" },
  ],
  [
    "externalDbSync",
    () => rooms.externalDbSync(7),
    { route: "GET /files/rooms/7/externaldbsync" },
  ],
  [
    "startDbSync",
    () => rooms.startDbSync(7),
    { route: "POST /files/rooms/7/externaldbsync" },
  ],
];

describe("rooms requests", () => {
  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue(answer());
  });

  it.each(cases)("%s", async (_name, run, expected) => {
    await run();

    expect(sent()).toEqual(expected);
  });

  it("setRoomCover sends the color and the cover", async () => {
    await rooms.setRoomCover(7, { color: "FF0000", cover: "star" });

    const { route, body } = sent();
    expect(route).toBe("POST /files/rooms/7/cover");
    expect(
      Object.fromEntries(
        Object.entries(body).map(([key, value]) => [key.toLowerCase(), value]),
      ),
    ).toEqual({ color: "FF0000", cover: "star" });
  });

  it("uploadRoomLogo sends the form data as it is", async () => {
    const data = new FormData();
    data.append("0", new File(["x"], "logo.png"));

    await rooms.uploadRoomLogo(data);

    expect(request.mock.calls[0][0]).toMatchObject({
      method: "post",
      url: "/files/logos",
      data,
    });
  });

  it("getRooms sends every filter the server reads", async () => {
    const filter = RoomsFilter.getDefault();
    Object.assign(filter, {
      page: 2,
      filterValue: " a&b ",
      provider: "Box",
      type: ["5", "6"],
      subjectId: "u1",
      tags: ["one", "two"],
      excludeSubject: true,
      withoutTags: true,
      quotaFilter: "2",
      storageFilter: "1",
      groupId: "3",
      subjectOwnerId: "u2",
      privacyFilter: "1",
      metadataTemplateId: 4,
      metadataFilters: [{ fieldId: 1, value: "x" }],
    });

    await rooms.getRooms(filter, signal);

    expect(sent()).toEqual({
      route: "GET /files/rooms",
      signal,
      query: expect.arrayContaining([
        "count=25",
        "excludeSubject=true",
        "filterValue=a&b",
        "groupId=3",
        'metadataFilters=[{"fieldId":1,"value":"x"}]',
        "metadataTemplateId=4",
        "privacyFilter=1",
        "provider=Box",
        "quotaFilter=2",
        "searchArea=Active",
        "sortBy=DateAndTime",
        "sortOrder=descending",
        "startIndex=50",
        "storageFilter=1",
        "subjectId=u1",
        "subjectOwnerId=u2",
        'tags=["one","two"]',
        "type=5",
        "type=6",
        "withoutTags=true",
      ]),
    });
  });

  it("getRooms sends only what the default filter sets", async () => {
    await rooms.getRooms(RoomsFilter.getDefault());

    expect(sent()).toEqual({
      route: "GET /files/rooms",
      query: [
        "count=25",
        "searchArea=Active",
        "sortBy=DateAndTime",
        "sortOrder=descending",
      ],
    });
  });
});

describe("rooms results", () => {
  beforeEach(() => {
    request.mockReset();
  });

  it("marks the rooms of the archive", async () => {
    request.mockResolvedValue({
      ...answer(),
      folders: [{ id: 1 }],
      current: { rootFolderType: FolderType.Archive },
    });

    const { folders } = await rooms.getRooms(RoomsFilter.getDefault());

    expect(folders[0].isArchive).toBe(true);
  });

  it("marks an archived room", async () => {
    request.mockResolvedValue({ id: 1, rootFolderType: FolderType.Archive });

    expect((await rooms.getRoomInfo(1)).isArchive).toBe(true);
  });

  it("marks the groups among the members", async () => {
    request.mockResolvedValue({
      total: 1,
      items: [{ subjectType: MembersSubjectType.Group, sharedTo: {} }],
    });

    const { items } = await rooms.getRoomMembers(1, {});

    expect(items[0].sharedTo).toEqual({ isGroup: true });
  });

  it("marks the groups among the changed members", async () => {
    request.mockResolvedValue({
      members: [{ subjectType: MembersSubjectType.Group, sharedTo: {} }],
    });

    const { members } = await rooms.setRoomSecurity(1, { invitations: [] });

    expect(members[0].sharedTo).toEqual({ isGroup: true });
  });
});
