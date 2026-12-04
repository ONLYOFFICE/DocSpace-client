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

/**
 * The portal the UI kit's design-reference pictures show
 * (packages/client/__tests__/design-reference.spec.ts).
 *
 * The other handlers serve data shaped for assertions: an owner called
 * "Administrator", a member list of one, rooms named after the case they
 * test ("Custom without share"), sample files with a New badge. A picture of
 * that teaches an agent the wrong product. This module serves one plausible
 * team instead - people of every type, groups, rooms of every type with
 * tags, ordinary files - built from those same fixtures, so every field the
 * client reads keeps the shape the other specs already prove it accepts.
 *
 * Nothing registers these by default; only the design-reference spec does.
 */

import { http } from "msw";

import { ShareAccessRights } from "../../../enums";

import { API_PREFIX, BASE_URL } from "../../e2e/utils";
import { myDocumentsResolver } from "../files/documents";
import { favoritesResolver, PATH_FAVORITES } from "../files/favorites";
import { METADATA_TEMPLATES } from "../files/metadata";
import { makeRoomLink, roomContentResponse } from "../files/roomLinks";
import { roomListResolver, TypeRoomList } from "../files/roomList";
import { rootResolve } from "../files/root";
import { PATH_GROUP, PATH_GROUPS } from "../people/groups";
import { freeQuotaSuccess, PATH_QUOTA } from "../portal/quota";
import { PATH_PEOPLE_LIST } from "../people/list";
import { PATH_DELETE_USER, successSelf } from "../people/self";
import type { RoomMember } from "../rooms/roomMembers";

const url = (port: string, path: string) =>
  `${BASE_URL}:${port}/${API_PREFIX}/${path}`;

// ---------- people ----------

const GROUPS = {
  marketing: { id: "dr-group-marketing", name: "Marketing" },
  finance: { id: "dr-group-finance", name: "Finance" },
  product: { id: "dr-group-product", name: "Product Team" },
};

type TPersonType = "owner" | "admin" | "roomAdmin" | "user" | "guest";

const TYPE_FLAGS: Record<TPersonType, Record<string, boolean>> = {
  owner: {
    isOwner: true,
    isAdmin: false,
    isRoomAdmin: false,
    isCollaborator: false,
    isVisitor: false,
  },
  admin: {
    isOwner: false,
    isAdmin: true,
    isRoomAdmin: false,
    isCollaborator: false,
    isVisitor: false,
  },
  roomAdmin: {
    isOwner: false,
    isAdmin: false,
    isRoomAdmin: true,
    isCollaborator: false,
    isVisitor: false,
  },
  user: {
    isOwner: false,
    isAdmin: false,
    isRoomAdmin: false,
    isCollaborator: true,
    isVisitor: false,
  },
  guest: {
    isOwner: false,
    isAdmin: false,
    isRoomAdmin: false,
    isCollaborator: false,
    isVisitor: true,
  },
};

const person = (
  index: number,
  firstName: string,
  lastName: string,
  type: TPersonType,
  {
    groups = [] as { id: string; name: string }[],
    pending = false,
    usedSpace = 0,
  } = {},
) => {
  const email = `${firstName}.${lastName}@example.com`.toLowerCase();

  return {
    ...successSelf,
    ...TYPE_FLAGS[type],
    id: index === 0 ? successSelf.id : `dr-user-${index}`,
    firstName,
    lastName,
    userName: `${firstName}.${lastName}`.toLowerCase(),
    displayName: pending ? email : `${firstName} ${lastName}`,
    email,
    cultureName: "en-US",
    // An invitation not yet accepted: EmployeeStatus.Pending (4) is what the
    // list greys out and marks; EmployeeActivationStatus.Pending (2) goes with it.
    status: pending ? 4 : 1,
    activationStatus: pending ? 2 : 1,
    usedSpace,
    groups,
    // Joined over last year, the owner first; an invitation has no date yet.
    registrationDate: pending
      ? undefined
      : `2025-${String(1 + index).padStart(2, "0")}-14T09:00:00.000Z`,
    workFrom: `2025-${String(1 + index).padStart(2, "0")}-14T09:00:00.000Z`,
    profileUrl: `${BASE_URL}/accounts/people/filter?search=${encodeURIComponent(email)}`,
  };
};

/** The signed-in owner of every picture. */
export const designOwner = person(0, "Emma", "Carter", "owner", {
  usedSpace: 1950000,
});

export const designPeople = [
  designOwner,
  person(1, "Ava", "Mitchell", "user", { groups: [GROUPS.marketing] }),
  person(2, "Ethan", "Brooks", "user", { groups: [GROUPS.finance] }),
  person(3, "Liam", "Bennett", "admin", { groups: [GROUPS.product] }),
  person(4, "Noah", "Foster", "roomAdmin", { groups: [GROUPS.finance] }),
  person(5, "Olivia", "Hughes", "roomAdmin", { groups: [GROUPS.marketing] }),
  person(6, "Sophia", "Reed", "user", { groups: [GROUPS.marketing] }),
  person(7, "James", "Ward", "roomAdmin", { pending: true }),
  person(8, "Mia", "Collins", "user", { pending: true }),
  person(9, "Grace", "Lee", "guest"),
  person(10, "Daniel", "Kim", "guest", { pending: true }),
];

export const designGroups = Object.values(GROUPS).map((group) => {
  const members = designPeople.filter(({ groups }) =>
    groups.some(({ id }) => id === group.id),
  );

  return {
    ...group,
    manager: members[0] ?? null,
    isLDAP: false,
    isSystem: false,
    membersCount: members.length,
  };
});

/** The owner right after the setup wizard: e-mail not confirmed yet. */
export const designOwnerNotActivatedHandler = (port: string) =>
  http.get(url(port, PATH_DELETE_USER), () =>
    Response.json({ response: { ...designOwner, activationStatus: 0 } }),
  );

export const designSelfHandler = (port: string) =>
  http.get(url(port, PATH_DELETE_USER), () =>
    Response.json({ response: designOwner }),
  );

/** Members or Guests, as the page's `area` asks; a `group` narrows to its members. */
export const designPeopleListHandler = (port: string) =>
  http.get(url(port, PATH_PEOPLE_LIST), ({ request }) => {
    const query = new URL(request.url).searchParams;
    const area = query.get("area");
    // The client's filter is `group`; the request it sends names it `groupId`.
    const group = query.get("groupId") ?? query.get("group");

    const items = designPeople.filter((user) => {
      if (area === "guests" && !user.isVisitor) return false;
      if (area === "people" && user.isVisitor) return false;
      if (group && !user.groups.some(({ id }) => id === group)) return false;
      return true;
    });

    return Response.json({ response: { items, total: items.length } });
  });

export const designGroupsHandler = (port: string) =>
  http.get(url(port, PATH_GROUPS), () =>
    Response.json({
      response: designGroups,
      count: designGroups.length,
      total: designGroups.length,
    }),
  );

/** One group, its members included, as its own page asks for it. */
export const designGroupHandler = (port: string) =>
  http.get(url(port, PATH_GROUP), ({ params }) => {
    const group = designGroups.find(({ id }) => id === params.groupId);
    if (!group) return undefined;

    const members = designPeople.filter(({ groups }) =>
      groups.some(({ id }) => id === group.id),
    );
    return Response.json({ response: { ...group, members } });
  });

// ---------- rooms ----------

/**
 * One entry per room of the ContextMenu list, in its order; the room types
 * stay as that list has them (custom, public, form filling, custom, public
 * on a third-party storage, collaboration, VDR).
 */
const ROOMS = [
  { title: "Vendor Contracts", mb: 48, color: "6191F2", tags: ["Legal"] },
  { title: "Press Kit 2026", mb: 312, color: "6FD99B", tags: ["Marketing"] },
  { title: "Employee Onboarding Forms", mb: 26, color: "FF9933", tags: ["HR"] },
  { title: "Design Reviews", mb: 184, color: "A780F2", tags: [] },
  { title: "Partner Assets", mb: 97, color: "5CC3F7", tags: ["Partners"] },
  {
    title: "Q4 Marketing Campaign",
    mb: 640,
    color: "F2675A",
    tags: ["Q4", "Marketing"],
  },
  {
    title: "Investor Data Room",
    mb: 455,
    color: "4D6BA6",
    tags: ["Confidential", "Finance"],
  },
];

// FolderType: Trash 3, Archive 20, RoomTemplates 30, Forms 36, and a form
// room's Done 25 and InProgress 26.
const FOLDER_TRASH = 3;
const FOLDER_ARCHIVE = 20;
const FOLDER_ROOM_TEMPLATES = 30;
const FOLDER_FORMS = 36;
const FOLDER_DONE = 25;
const FOLDER_IN_PROGRESS = 26;

/** The Forms root's id, as the forms specs give it. */
const FORMS_ROOT_ID = 36;

/** A section root's `current`, as the root mock serves it. */
const sectionRoot = async (folderType: number) => {
  const roots = (await rootResolve().json()).response as {
    current: Record<string, unknown> & { id: number; title: string };
  }[];
  const root = roots.find((r) => r.current.rootFolderType === folderType);
  if (!root) throw new Error(`The root mock has no folder type ${folderType}`);
  return root.current;
};

type TListBody = { response: Record<string, unknown> };

/** The list `base` with other rooms, and optionally another section around them. */
const listOf = (
  base: TListBody,
  folders: unknown[],
  current?: unknown,
  pathParts?: unknown[],
) => ({
  ...base,
  response: {
    ...base.response,
    folders,
    files: [],
    count: folders.length,
    total: folders.length,
    ...(current ? { current } : {}),
    ...(pathParts ? { pathParts } : {}),
  },
});

export const designRoomListHandler = (port: string, viewer?: number) =>
  http.get(url(port, "files/rooms"), async ({ request }) => {
    // Seen by their owner: the mock knows no owner, so a room manager's
    // rights plus Delete, which only the owner and admins hold.
    const base = await roomListResolver(
      TypeRoomList.ContextMenu,
      { access: ShareAccessRights.RoomManager },
      request,
    ).json();

    base.response.folders = base.response.folders.map(
      (room: Record<string, unknown>, i: number) => {
        const look = ROOMS[i];
        if (!look) return room;

        return {
          ...room,
          title: look.title,
          tags: look.tags,
          // What Storage management ranks the rooms by.
          usedSpace: look.mb * 1024 * 1024,
          security: { ...(room.security as object), Delete: true },
          logo: { ...(room.logo as object), color: look.color },
        };
      },
    );

    // A member sees only the rooms he was invited to, with his own rights.
    if (viewer !== undefined) {
      const { id } = designPeople[viewer];
      base.response.folders = (
        base.response.folders as Record<string, unknown>[]
      ).flatMap((room) => {
        const access = ROOM_SEEDS[room.id as number]?.members.find(
          (m) => m.id === id,
        )?.access;
        if (access === undefined) return [];
        return [{ ...room, access, security: VIEWER_ROOM_SECURITY }];
      });
      base.response.count = base.response.folders.length;
      base.response.total = base.response.folders.length;
      base.response.current = {
        ...base.response.current,
        security: { ...base.response.current.security, Create: false },
      };
    }

    const query = new URL(request.url).searchParams;
    const area = query.get("searchArea");

    // Storage management's "Top 5 rooms by storage usage" (sortBy=usedspace).
    const sortBy = query.get("sortBy") ?? query.get("sortby");
    if (sortBy?.toLowerCase() === "usedspace") {
      const ascending =
        (query.get("sortOrder") ?? query.get("sortorder")) === "ascending";
      (base.response.folders as { usedSpace: number }[]).sort((a, b) =>
        ascending ? a.usedSpace - b.usedSpace : b.usedSpace - a.usedSpace,
      );
    }
    const rooms = base.response.folders as Record<string, unknown>[];

    // The archive: one room from last year, under the Archive root.
    if (area === "Archive") {
      const archive = await sectionRoot(FOLDER_ARCHIVE);
      const room = {
        ...rooms[3],
        title: "Summer Campaign 2025",
        tags: ["Marketing"],
        logo: { ...(rooms[3].logo as object), color: "F2B950" },
        rootFolderId: archive.id,
        rootFolderType: FOLDER_ARCHIVE,
        parentId: archive.id,
      };
      return Response.json(
        listOf(base, [room], archive, [
          { id: archive.id, title: archive.title, folderType: FOLDER_ARCHIVE },
        ]),
      );
    }

    // No room template saved yet, under the Templates root.
    if (area === "Templates") {
      const rooms = base.response.current as { id: number };
      const templates = {
        ...rooms,
        title: "Templates",
        rootFolderType: FOLDER_ROOM_TEMPLATES,
      };
      return Response.json(
        listOf(base, [], templates, [
          {
            id: rooms.id,
            title: "Templates",
            folderType: FOLDER_ROOM_TEMPLATES,
          },
        ]),
      );
    }

    // The Forms section: the one form filling room, under the Forms root.
    if (area === "Forms") {
      const forms = {
        ...(base.response.current as object),
        id: FORMS_ROOT_ID,
        rootFolderId: FORMS_ROOT_ID,
        parentId: 0,
        title: "Forms",
        rootFolderType: FOLDER_FORMS,
        parentRoomType: FOLDER_FORMS,
        security: { Read: true, Create: true },
      };
      const room = {
        ...rooms[2],
        parentId: FORMS_ROOT_ID,
        rootFolderId: FORMS_ROOT_ID,
        rootFolderType: FOLDER_FORMS,
      };
      return Response.json(
        listOf(base, [room], forms, [
          { id: FORMS_ROOT_ID, title: "Forms", folderType: FOLDER_FORMS },
        ]),
      );
    }

    return Response.json(base);
  });

// ---------- My documents ----------

const FILE_TITLES: Record<string, string> = {
  "ONLYOFFICE Media Sample.mp4": "Product Demo.mp4",
  "ONLYOFFICE Image Sample.jpg": "Office Photo.jpg",
  "ONLYOFFICE Document Sample.docx": "Meeting Notes.docx",
  "ONLYOFFICE Presentation Sample.pptx": "Quarterly Review.pptx",
  "ONLYOFFICE Resume Sample.pdf": "Expense Report.pdf",
  "ONLYOFFICE Spreadsheet Sample.xlsx": "Budget Plan 2026.xlsx",
  "New folder": "Projects",
  "New document.docx": "Meeting Notes.docx",
};

/** The stand-in names the shared fixtures give their authors. */
const AUTHOR_NAMES: Record<string, string> = {
  "Admin Admin": "Emma Carter",
  Administrator: "Emma Carter",
  "Administrator ": "Emma Carter",
  "room admin": "Noah Foster",
  // The author of My documents' samples, which are the signed-in owner's.
  "roomadmin roomadmin": "Emma Carter",
};

/**
 * Walks a fixture's answer and swaps its authors' stand-in names and its
 * sample file names for the team's. Shapes are left alone.
 */
const humanize = <T>(value: T): T => {
  if (Array.isArray(value)) return value.map(humanize) as T;
  if (!value || typeof value !== "object") return value;

  const out: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(value)) {
    if (key === "displayName" && typeof field === "string")
      out[key] = AUTHOR_NAMES[field] ?? field;
    else if (key === "title" && typeof field === "string")
      out[key] = FILE_TITLES[field] ?? field;
    else out[key] = humanize(field);
  }
  return out as T;
};

// FileStatus.IsNew: the bit behind the "New" badge on a file.
const FILE_STATUS_IS_NEW = 2;

/**
 * My documents with ordinary names and nothing marked new; `empty` serves
 * a member who has not stored anything yet.
 */
export const designMyDocumentsHandler = (port: string, empty = false) =>
  http.get(url(port, "files/:id"), async ({ params }) => {
    // `files/:id` matches the section roots too; leave them to their handlers.
    if (String(params.id).startsWith("@")) return undefined;

    const base = await myDocumentsResolver(true).json();
    const list = base.response;

    list.files = list.files.map((file: Record<string, unknown>) => ({
      ...file,
      title: FILE_TITLES[file.title as string] ?? file.title,
      fileStatus: (file.fileStatus as number) & ~FILE_STATUS_IS_NEW,
    }));
    list.folders = list.folders.map((folder: Record<string, unknown>) => ({
      ...folder,
      title: FILE_TITLES[folder.title as string] ?? folder.title,
      new: 0,
    }));
    if (empty) {
      list.files = [];
      list.folders = [];
      list.count = 0;
      list.total = 0;
      list.current = { ...list.current, filesCount: 0, foldersCount: 0 };
    }

    return Response.json(humanize(base));
  });

/** Favorites: one document, by its owner. */
export const designFavoritesHandler = (port: string) =>
  http.get(url(port, PATH_FAVORITES), async () =>
    Response.json(humanize(await favoritesResolver().json())),
  );

// ---------- a room's contents ----------

/** The rooms of the list whose contents the pictures open, by id. */
export const DESIGN_ROOM = {
  vendorContracts: 10,
  pressKit: 11,
  onboardingForms: 12,
  q4Campaign: 14,
  investor: 15,
} as const;

/** RoomsType.PublicRoom. */
const PUBLIC_ROOM = 6;

type TFileKind = "docx" | "xlsx" | "pptx" | "pdf";

/** FileType and the editor the client offers, per extension. */
const FILE_KINDS: Record<TFileKind, { fileType: number; editable: boolean }> = {
  docx: { fileType: 7, editable: true },
  xlsx: { fileType: 5, editable: true },
  pptx: { fileType: 6, editable: true },
  pdf: { fileType: 10, editable: false },
};

type TEntrySeed = {
  title: string;
  /** Index into designPeople. */
  by: number;
  /** Day of January 2026 it last changed. */
  day: number;
  /** Size in KB; files only. */
  kb?: number;
  /** A form room's system folder: FolderType Done or InProgress. */
  folderType?: number;
  /** A PDF that is a form to fill in. */
  isForm?: boolean;
};

type TRoomSeed = {
  title: string;
  roomType: number;
  indexing?: boolean;
  folders: TEntrySeed[];
  files: TEntrySeed[];
  members: RoomMember[];
};

const member = (
  index: number,
  access: number,
  extra: Partial<RoomMember> = {},
): RoomMember => {
  const { id, displayName, email, isVisitor } = designPeople[index];
  return { id, displayName, email, access, isVisitor, ...extra };
};

const group = (key: keyof typeof GROUPS, access: number): RoomMember => ({
  id: GROUPS[key].id,
  displayName: GROUPS[key].name,
  access,
  isGroup: true,
});

// ShareAccessRights: the owner holds FullAccess 1, then RoomManager 9,
// Collaborator 11 (Content creator), Editing 10, ReadOnly 2 (Viewer).
const OWNER = 1;
const MANAGER = 9;
const CREATOR = 11;
const EDITOR = 10;
const VIEWER = 2;
const FORM_FILLER = 7;

/** A Viewer's rights on a room: read, download, pin, mute and copy its link. */
const VIEWER_ROOM_SECURITY = {
  Read: true,
  Create: false,
  Delete: false,
  EditRoom: false,
  Rename: false,
  CopyTo: false,
  Copy: false,
  MoveTo: false,
  Move: false,
  Pin: true,
  Mute: true,
  EditAccess: false,
  Duplicate: false,
  Download: true,
  CopySharedLink: false,
  Reconnect: false,
  CreateRoomFrom: false,
  CopyLink: true,
  Embed: false,
  ChangeOwner: false,
  IndexExport: false,
  HistoryExport: false,
  UseChat: false,
};

/** A Viewer's rights on a file: open, download and copy its link. */
const VIEWER_FILE_SECURITY = {
  Read: true,
  Comment: false,
  FillForms: false,
  Review: false,
  Edit: false,
  Delete: false,
  CustomFilter: false,
  Rename: false,
  ReadHistory: false,
  Lock: false,
  EditHistory: false,
  Copy: false,
  Move: false,
  Duplicate: false,
  SubmitToFormGallery: false,
  Download: true,
  Convert: false,
  CreateRoomFrom: false,
  CopyLink: true,
  Embed: false,
  StartFilling: false,
  FillingStatus: false,
  ResetFilling: false,
  StopFilling: false,
};

const ROOM_SEEDS: Record<number, TRoomSeed> = {
  [DESIGN_ROOM.q4Campaign]: {
    title: "Q4 Marketing Campaign",
    roomType: 2,
    folders: [
      { title: "Social Media", by: 5, day: 20 },
      { title: "Visuals", by: 1, day: 16 },
    ],
    files: [
      { title: "Campaign Brief.docx", by: 5, day: 28, kb: 86 },
      { title: "Launch Presentation.pptx", by: 5, day: 27, kb: 2410 },
      { title: "Campaign Budget.xlsx", by: 2, day: 23, kb: 41 },
      { title: "Press Release Draft.docx", by: 6, day: 21, kb: 37 },
      { title: "Media Plan.xlsx", by: 1, day: 14, kb: 58 },
      { title: "Brand Guidelines.pdf", by: 0, day: 9, kb: 3820 },
    ],
    members: [
      member(0, OWNER),
      member(5, MANAGER),
      group("marketing", CREATOR),
      member(1, EDITOR),
      member(2, VIEWER),
      member(9, VIEWER),
    ],
  },
  [DESIGN_ROOM.vendorContracts]: {
    title: "Vendor Contracts",
    roomType: 5,
    folders: [{ title: "Signed", by: 4, day: 22 }],
    files: [
      { title: "Master Services Agreement.pdf", by: 4, day: 26, kb: 512 },
      { title: "NDA Template.docx", by: 3, day: 19, kb: 29 },
      { title: "Vendor List.xlsx", by: 2, day: 12, kb: 33 },
    ],
    members: [member(0, OWNER), member(4, MANAGER), member(3, EDITOR)],
  },
  [DESIGN_ROOM.pressKit]: {
    title: "Press Kit 2026",
    roomType: 6,
    folders: [{ title: "Logos", by: 5, day: 15 }],
    files: [
      { title: "Press Release.docx", by: 6, day: 27, kb: 44 },
      { title: "Company Fact Sheet.pdf", by: 5, day: 24, kb: 640 },
      { title: "Product Overview.pptx", by: 5, day: 18, kb: 5120 },
    ],
    members: [member(0, OWNER), member(5, MANAGER)],
  },
  [DESIGN_ROOM.onboardingForms]: {
    title: "Employee Onboarding Forms",
    roomType: 1,
    folders: [
      { title: "Complete", by: 0, day: 26, folderType: FOLDER_DONE },
      { title: "In process", by: 0, day: 26, folderType: FOLDER_IN_PROGRESS },
    ],
    files: [
      { title: "New Hire Form.pdf", by: 0, day: 26, kb: 214, isForm: true },
    ],
    members: [member(0, OWNER), member(5, MANAGER), member(2, FORM_FILLER)],
  },
  [DESIGN_ROOM.investor]: {
    title: "Investor Data Room",
    roomType: 8,
    indexing: true,
    folders: [
      { title: "Financials", by: 4, day: 25 },
      { title: "Legal", by: 3, day: 20 },
    ],
    files: [
      { title: "Pitch Deck.pptx", by: 0, day: 28, kb: 7340 },
      { title: "Financial Model.xlsx", by: 2, day: 26, kb: 212 },
      { title: "Cap Table.xlsx", by: 4, day: 22, kb: 27 },
    ],
    members: [
      member(0, OWNER),
      member(4, MANAGER),
      member(3, CREATOR),
      member(2, EDITOR),
      member(9, VIEWER),
    ],
  },
};

const author = (index: number) => {
  const { id, displayName } = designPeople[index];
  return {
    id,
    displayName,
    avatarSmall: "",
    profileUrl: "",
    hasAvatar: false,
    isAnonim: false,
  };
};

const january = (day: number) =>
  `2026-01-${String(day).padStart(2, "0")}T10:00:00.000Z`;

/**
 * A room of the list, filled with folders and ordinary office files by the
 * team. Built on roomContentResponse and My documents' folder, so each entry
 * keeps a shape the other specs prove the client accepts.
 */
export const designRoomContentHandler = (
  port: string,
  roomId: number,
  viewer?: number,
) =>
  http.get(url(port, `files/${roomId}`), async () => {
    const seed = ROOM_SEEDS[roomId];
    // The member's role in the room, when the picture is his.
    const access =
      viewer === undefined
        ? undefined
        : seed.members.find((m) => m.id === designPeople[viewer].id)?.access;
    const isFiller = access === FORM_FILLER;
    const base = roomContentResponse(roomId, 0, {
      title: seed.title,
      roomType: seed.roomType,
      indexing: !!seed.indexing,
      // Only the public room is shared by a link; the template shares every room.
      ...(seed.roomType === PUBLIC_ROOM
        ? {}
        : { shared: false, shareSettings: {} }),
      created: january(5),
      createdBy: author(0),
      updated: january(28),
      updatedBy: author(5),
      filesCount: seed.files.length,
      foldersCount: seed.folders.length,
      ...(access === undefined
        ? {}
        : { access, security: VIEWER_ROOM_SECURITY }),
      pathParts: [
        { id: 2002, title: "Rooms", folderType: 14 },
        { id: roomId, title: seed.title, folderType: 14 },
      ],
    });
    const [fileTemplate] = base.response.files;
    const [folderTemplate] = (await myDocumentsResolver(true).json()).response
      .folders;

    const entry = (e: TEntrySeed, id: number, order: number) => ({
      id,
      title: e.title,
      created: january(e.day),
      createdBy: author(e.by),
      updated: january(e.day),
      updatedBy: author(e.by),
      ...(seed.indexing ? { order: String(order) } : {}),
    });

    const folders = seed.folders.map((e, i) => ({
      ...folderTemplate,
      ...entry(e, roomId * 100 + i, i + 1),
      parentId: roomId,
      rootFolderId: 2002,
      rootFolderType: 14,
      filesCount: 3 + i,
      foldersCount: 0,
      new: 0,
      ...(e.folderType ? { type: e.folderType } : {}),
    }));

    const files = seed.files.map((e, i) => {
      const ext = e.title.split(".").pop() as TFileKind;
      const kind = FILE_KINDS[ext];
      const kb = e.kb ?? 10;
      return {
        ...fileTemplate,
        ...entry(e, roomId * 100 + 50 + i, seed.folders.length + i + 1),
        folderId: roomId,
        fileExst: `.${ext}`,
        fileType: kind.fileType,
        fileStatus: 0,
        parentRoomType: seed.roomType,
        ...(e.isForm ? { isForm: true } : {}),
        contentLength: kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`,
        pureContentLength: kb * 1024,
        viewAccessibility: {
          ...fileTemplate.viewAccessibility,
          WebEdit: kind.editable && access === undefined,
          CanConvert: kind.editable && access === undefined,
        },
        ...(access === undefined
          ? {}
          : {
              access,
              security: isFiller
                ? { ...VIEWER_FILE_SECURITY, FillForms: true }
                : VIEWER_FILE_SECURITY,
            }),
      };
    });

    // A form filler sees the forms to fill in, not the others' results.
    const shownFolders = isFiller ? [] : folders;
    const count = files.length + shownFolders.length;
    return Response.json({
      ...base,
      response: {
        ...base.response,
        files,
        folders: shownFolders,
        count,
        total: count,
      },
    });
  });

// SubjectType.User and SubjectType.Group; ShareFilterType.ExternalLink.
const SUBJECT_USER = 0;
const SUBJECT_GROUP = 2;
const FILTER_EXTERNAL_LINK = "2";

/**
 * Who the room is shared with: owner, a manager, a group, editors, a guest.
 * The members mock answers a bare account; the panel reads the user's type
 * from the profile flags, so this one answers the team's full profiles.
 */
export const designRoomMembersHandler = (port: string, roomId: number) =>
  http.get(url(port, `files/rooms/${roomId}/share`), ({ request }) => {
    const filterType = new URL(request.url).searchParams.get("filterType");
    // A public room carries its shared link; the others have none.
    if (filterType === FILTER_EXTERNAL_LINK) {
      const links =
        ROOM_SEEDS[roomId].roomType === PUBLIC_ROOM
          ? [makeRoomLink(false)]
          : [];
      return Response.json({
        response: { items: links, total: links.length },
        status: 0,
        statusCode: 200,
      });
    }
    const seeds = ROOM_SEEDS[roomId].members;

    const items = seeds.map((m) => {
      const base = {
        access: m.access,
        isLocked: false,
        canEditAccess: m.access !== OWNER,
      };
      if (m.isGroup)
        return {
          ...base,
          isOwner: false,
          sharedTo: { id: m.id, name: m.displayName, manager: null },
          subjectType: SUBJECT_GROUP,
        };

      const profile = designPeople.find(({ id }) => id === m.id);
      return {
        ...base,
        isOwner: !!profile?.isOwner,
        sharedTo: profile,
        subjectType: SUBJECT_USER,
      };
    });

    return Response.json({
      response: { items, total: items.length },
      status: 0,
      statusCode: 200,
    });
  });

/** The room's history: who added what, newest first. */
export const designRoomHistoryHandler = (port: string, roomId: number) =>
  http.get(url(port, `files/folder/${roomId}/log`), () => {
    const seed = ROOM_SEEDS[roomId];
    const items = seed.files
      .map((file, i) => ({
        id: roomId * 1000 + i,
        // FileCreated (MessageAction 5000), as the folder history mock records.
        action: { id: 5000, key: "FileCreated" },
        data: {
          id: roomId * 100 + 50 + i,
          title: file.title,
          parentId: roomId,
          parentTitle: seed.title,
          parentType: 0,
          toFolderId: roomId,
          fromParentType: 0,
          fromParentTitle: "",
        },
        date: january(file.day),
        initiator: {
          ...author(file.by),
          avatar: "",
          avatarMedium: "",
          avatarMax: "",
          avatarOriginal: "",
        },
        related: [],
      }))
      .sort((a, b) => (a.date < b.date ? 1 : -1));

    return Response.json({
      response: items,
      total: items.length,
      count: items.length,
      status: 0,
      statusCode: 200,
    });
  });

// ---------- Trash ----------

/** The trash: two documents the owner deleted this week. */
export const designTrashHandler = (port: string) =>
  http.get(url(port, "files/:id"), async ({ params }) => {
    const trash = await sectionRoot(FOLDER_TRASH);
    if (params.id !== "@trash" && String(params.id) !== String(trash.id))
      return undefined;

    const base = humanize(await myDocumentsResolver(true).json());
    const deleted: Record<string, string> = {
      "Quarterly Review.pptx": "Old Pitch Deck.pptx",
      "Budget Plan 2026.xlsx": "Budget Draft v1.xlsx",
    };
    const files = (base.response.files as Record<string, unknown>[])
      .filter((file) => deleted[file.title as string])
      .map((file) => ({
        ...file,
        title: deleted[file.title as string],
        fileStatus: 0,
        rootFolderId: trash.id,
        rootFolderType: FOLDER_TRASH,
        folderId: trash.id,
        // Where it was deleted from, and when the trash empties itself.
        originId: 12764,
        originTitle: "My documents",
        autoDelete: "2026-03-08T10:00:00.000Z",
      }));

    return Response.json({
      ...base,
      response: {
        ...base.response,
        files,
        folders: [],
        count: files.length,
        total: files.length,
        current: trash,
        pathParts: [
          { id: trash.id, title: trash.title, folderType: FOLDER_TRASH },
        ],
      },
    });
  });

// ---------- the portal's quota ----------

/**
 * The free quota, with backups unlimited (-1) as a standalone portal has
 * them. The mock's "2 free backups per month" is SaaS's, and with it the
 * backup pages ask for the paid backup service the mocks do not serve.
 */
export const designQuotaHandler = (port: string) =>
  http.get(url(port, PATH_QUOTA), () => {
    const quota = freeQuotaSuccess();
    const features = (
      quota.response.features as { id: string; value: unknown }[]
    ).map((feature) =>
      feature.id === "free_backup" ? { ...feature, value: -1 } : feature,
    );
    return Response.json({
      ...quota,
      response: { ...quota.response, features },
    });
  });

/** The metadata templates, by the owner rather than "Administrator". */
export const designMetadataTemplates = humanize(METADATA_TEMPLATES);

// ---------- settings ----------

/** A moment of February 2026, before the pinned clock (the 10th, 12:00 UTC). */
const february = (day: number, time = "10:00") =>
  `2026-02-${String(day).padStart(2, "0")}T${time}:00.000Z`;

/** The answer envelope every portal endpoint uses. */
const ok = (response: unknown) => Response.json({ response });

/**
 * Access to the portal: passwords of eight characters with a capital and a
 * digit, sessions that last a day, the default brute-force protection, and
 * members and guests both allowed to invite. No IP restriction.
 */
export const designAccessPortalHandlers = (port: string) => [
  http.get(url(port, "settings/security/password"), () =>
    ok({
      minLength: 8,
      upperCase: true,
      digits: true,
      specSymbols: false,
      allowedCharactersRegexStr: "[\\x21-\\x7E]",
      digitsRegexStr: "(?=.*\\d)",
      upperCaseRegexStr: "(?=.*[A-Z])",
      specSymbolsRegexStr:
        "(?=.*[\\x21-\\x2F\\x3A-\\x40\\x5B-\\x60\\x7B-\\x7E])",
    }),
  ),
  http.get(url(port, "settings/iprestrictions"), () => ok([])),
  http.get(url(port, "settings/iprestrictions/settings"), () =>
    ok({ enable: false }),
  ),
  http.get(url(port, "settings/cookiesettings"), () =>
    ok({ enabled: true, lifeTime: 1440 }),
  ),
  http.get(url(port, "settings/security/loginSettings"), () =>
    ok({ attemptCount: 5, blockTime: 60, checkPeriod: 60, isDefault: true }),
  ),
  http.get(url(port, "settings/invitationsettings"), () =>
    ok({ allowInvitingMembers: true, allowInvitingGuests: true }),
  ),
];

/** How long the portal keeps its login history and audit trail, in days. */
export const designAuditLifetimeHandler = (port: string) =>
  http.get(url(port, "security/audit/settings/lifetime"), () =>
    ok({ loginHistoryLifeTime: 180, auditTrailLifeTime: 180 }),
  );

type TClient = { ip: string; browser: string; platform: string };

/** Where each of the team signs in from: an office network and a phone. */
const CLIENTS: TClient[] = [
  { ip: "203.0.113.24", browser: "Chrome 132.0", platform: "Windows 11" },
  { ip: "203.0.113.31", browser: "Safari 18.2", platform: "macOS 15.2" },
  { ip: "198.51.100.17", browser: "Firefox 134.0", platform: "Ubuntu" },
  { ip: "203.0.113.45", browser: "Edge 132.0", platform: "Windows 11" },
  { ip: "198.51.100.62", browser: "Safari 18.2", platform: "iOS 18.2" },
];

type TLoginSeed = {
  /** Index into designPeople. */
  by: number;
  day: number;
  time: string;
  /** MessageAction and its text, as the audit service words it. */
  actionId: number;
  action: string;
  client: number;
};

// MessageAction: LoginSuccess 1000, LoginFailInvalidCombination 1002,
// Logout 1006.
const LOGIN_SUCCESS = { actionId: 1000, action: "Login Success" };
const LOGIN_FAIL = {
  actionId: 1002,
  action: "Login Fail. Invalid username-password combination",
};
const LOGOUT = { actionId: 1006, action: "Logout" };

const LOGINS: TLoginSeed[] = [
  { by: 0, day: 10, time: "08:52", ...LOGIN_SUCCESS, client: 1 },
  { by: 5, day: 10, time: "08:31", ...LOGIN_SUCCESS, client: 0 },
  { by: 6, day: 10, time: "08:29", ...LOGIN_FAIL, client: 4 },
  { by: 6, day: 10, time: "08:27", ...LOGIN_FAIL, client: 4 },
  { by: 1, day: 9, time: "17:46", ...LOGOUT, client: 3 },
  { by: 4, day: 9, time: "14:05", ...LOGIN_SUCCESS, client: 2 },
  { by: 3, day: 9, time: "09:12", ...LOGIN_SUCCESS, client: 0 },
  { by: 1, day: 9, time: "08:58", ...LOGIN_SUCCESS, client: 3 },
  { by: 2, day: 6, time: "16:20", ...LOGIN_SUCCESS, client: 1 },
];

const AUDIT_COMMON = (by: number, day: number, time: string) => {
  const { id, displayName, email } = designPeople[by];
  return {
    date: february(day, time),
    user: displayName,
    userId: id,
    login: email,
    country: "United States",
    city: "Boston",
    page: "",
  };
};

/** The latest sign-ins: the team at work, one mistyped password twice. */
export const designLoginHistoryHandler = (port: string) =>
  http.get(url(port, "security/audit/login/last"), () =>
    ok(
      LOGINS.map((login, i) => ({
        id: 5200 - i,
        ...AUDIT_COMMON(login.by, login.day, login.time),
        ...CLIENTS[login.client],
        action: login.action,
        actionId: login.actionId,
      })),
    ),
  );

type TAuditSeed = Omit<TLoginSeed, "client"> & { context: string };

// MessageAction, as the audit service words each one.
const AUDIT_EVENTS: TAuditSeed[] = [
  {
    by: 0,
    day: 10,
    time: "09:40",
    actionId: 6004,
    action: "Password Strength Settings Updated",
    context: "Settings",
  },
  {
    by: 5,
    day: 10,
    time: "09:15",
    actionId: 5000,
    action: "File Created: Campaign Brief.docx",
    context: "Rooms: Q4 Marketing Campaign",
  },
  {
    by: 0,
    day: 9,
    time: "16:02",
    actionId: 4037,
    action:
      "User emma.carter@example.com sent an invitation to mia.collins@example.com",
    context: "Users",
  },
  {
    by: 4,
    day: 9,
    time: "14:30",
    actionId: 5011,
    action: "File Uploaded: Master Services Agreement.pdf",
    context: "Rooms: Vendor Contracts",
  },
  {
    by: 0,
    day: 9,
    time: "11:48",
    actionId: 4026,
    action: "Group Created: Product Team",
    context: "Users",
  },
  {
    by: 5,
    day: 6,
    time: "10:22",
    actionId: 5070,
    action: "Room created",
    context: "Rooms: Press Kit 2026",
  },
  {
    by: 3,
    day: 5,
    time: "15:07",
    actionId: 5019,
    action: "Folder Created: Legal",
    context: "Rooms: Investor Data Room",
  },
  {
    by: 0,
    day: 4,
    time: "12:10",
    actionId: 5072,
    action: "Room archived",
    context: "Rooms: Summer Campaign 2025",
  },
];

/** The latest changes on the portal: rooms, files, people and settings. */
export const designAuditTrailHandler = (port: string) =>
  http.get(url(port, "security/audit/events/last"), () =>
    ok(
      AUDIT_EVENTS.map((event, i) => ({
        id: 9400 - i,
        ...AUDIT_COMMON(event.by, event.day, event.time),
        ...CLIENTS[event.by % CLIENTS.length],
        action: event.action,
        actionId: event.actionId,
        context: event.context,
        target: [],
        entries: [],
      })),
    ),
  );

type TConsumerSeed = {
  name: string;
  title: string;
  /** As the server's resources word it. */
  description: string;
  /** Prop names and, when the service is set up, their values. */
  props: [string, string, string?][];
  paid?: boolean;
};

/** Third-party services: Google, Dropbox and Zoom set up, the rest not. */
const CONSUMERS: TConsumerSeed[] = [
  {
    name: "google",
    title: "Google",
    description:
      "Sign in to your workspace with a Google account and manage Google Drive files and folders",
    props: [
      [
        "googleClientId",
        "Client ID",
        "731822046-design.apps.googleusercontent.com",
      ],
      ["googleClientSecret", "Client Secret", "GOCSPX-design-secret"],
    ],
  },
  {
    name: "facebook",
    title: "Facebook",
    description: "Sign in to your workspace with a Facebook account",
    props: [
      ["facebookClientId", "App ID"],
      ["facebookClientSecret", "App Secret"],
    ],
  },
  {
    name: "linkedin",
    title: "LinkedIn",
    description: "Sign in to your workspace with a LinkedIn account",
    props: [
      ["linkedInKey", "Client ID"],
      ["linkedInSecret", "Client Secret"],
    ],
  },
  {
    name: "microsoft",
    title: "Microsoft",
    description:
      "Enable the application to sign in to the portal using a Microsoft account.",
    props: [
      ["microsoftClientId", "Application ID"],
      ["microsoftClientSecret", "Client Secret"],
    ],
  },
  {
    name: "appleid",
    title: "Apple ID",
    description: "Sign in to your workspace with an Apple ID account",
    props: [
      ["appleIdClientId", "Services ID"],
      ["appleIdTeamId", "Team ID"],
      ["appleIdKeyId", "Key ID"],
      ["appleIdPrivateKey", "Private Key"],
    ],
  },
  {
    name: "zoom",
    title: "Zoom",
    description: "Sign in to your workspace with a Zoom account",
    props: [
      ["zoomClientId", "Client ID", "kQ7xZoomDesign"],
      ["zoomClientSecret", "Client Secret", "zoom-design-secret"],
    ],
  },
  {
    name: "telegram",
    title: "Telegram",
    description: "Receive notifications via Telegram",
    props: [
      ["telegramBotToken", "Bot token"],
      ["telegramBotName", "Bot name"],
    ],
  },
  {
    name: "weixin",
    title: "WeChat",
    description: "Sign in to your workspace with a WeChat account",
    props: [
      ["weixinClientId", "App ID"],
      ["weixinClientSecret", "App Secret"],
    ],
  },
  {
    name: "dropbox",
    title: "Dropbox",
    description: "Manage Dropbox files and folders",
    paid: true,
    props: [
      ["dropboxClientId", "App key", "dbx-design-key"],
      ["dropboxClientSecret", "App secret", "dbx-design-secret"],
      ["dropboxRedirectUrl", "Redirect URL", "https://example.com/oauth"],
    ],
  },
  {
    name: "box",
    title: "Box",
    description: "Manage Box files and folders",
    paid: true,
    props: [
      ["boxClientId", "Client ID"],
      ["boxClientSecret", "Client Secret"],
      ["boxRedirectUrl", "Redirect URL"],
    ],
  },
  {
    name: "skydrive",
    title: "OneDrive",
    description: "Manage OneDrive files and folders",
    paid: true,
    props: [
      ["skydriveClientId", "Client ID"],
      ["skydriveClientSecret", "Client Secret"],
      ["skydriveRedirectUrl", "Redirect URL"],
    ],
  },
  {
    name: "s3",
    title: "Amazon S3",
    description:
      "Connect Amazon AWS S3 to backup and store data from your portal.",
    paid: true,
    props: [
      ["s3accesskey", "Access key"],
      ["s3secretaccesskey", "Secret access key"],
      ["s3bucket", "Bucket"],
      ["s3region", "Region"],
    ],
  },
];

export const designAuthServiceHandler = (port: string) =>
  http.get(url(port, "settings/authservice"), () =>
    ok(
      CONSUMERS.map((consumer) => ({
        name: consumer.name,
        title: consumer.title,
        description: consumer.description,
        instruction: "",
        canSet: true,
        paid: !!consumer.paid,
        props: consumer.props.map(([name, title, value = ""]) => ({
          name,
          title,
          type: "text",
          value,
        })),
      })),
    ),
  );

/** The company's own mail server, with authentication over STARTTLS. */
export const designSmtpSettingsHandler = (port: string) =>
  http.get(url(port, "smtpsettings/smtp"), () =>
    ok({
      host: "smtp.example.com",
      port: 587,
      senderAddress: "noreply@example.com",
      senderDisplayName: "ONLYOFFICE Apps",
      credentialsUserName: "noreply@example.com",
      credentialsUserPassword: "",
      enableSSL: true,
      enableAuth: true,
      useNtlm: false,
      isDefaultSettings: false,
    }),
  );

/** Every importer the server offers; no import has run yet. */
export const designMigrationHandlers = (port: string) => [
  http.get(url(port, "migration/list"), () =>
    ok(["GoogleWorkspace", "Nextcloud", "Workspace"]),
  ),
  http.get(url(port, "migration/status"), () => ok(null)),
];

// WebhookTriggers, with the names the server gives them.
const WEBHOOK_TRIGGERS: [string, number][] = [
  ["*", 0],
  ["user.created", 1],
  ["user.invited", 2],
  ["user.updated", 4],
  ["user.deleted", 8],
  ["group.created", 16],
  ["group.updated", 32],
  ["group.deleted", 64],
  ["file.created", 128],
  ["file.uploaded", 256],
  ["file.updated", 512],
  ["file.trashed", 1024],
  ["file.deleted", 2048],
  ["file.restored", 4096],
  ["file.copied", 8192],
  ["file.moved", 16384],
  ["folder.created", 32768],
  ["folder.updated", 65536],
  ["folder.trashed", 131072],
  ["folder.deleted", 262144],
  ["folder.restored", 524288],
  ["folder.copied", 1048576],
  ["folder.moved", 2097152],
  ["room.created", 4194304],
  ["room.updated", 8388608],
  ["room.archived", 16777216],
  ["room.deleted", 33554432],
  ["room.restored", 67108864],
  ["room.copied", 134217728],
  ["form.submit", 268435456],
  ["form.filledout", 536870912],
  ["form.stopped", 1073741824],
];

/** The same author shape the people endpoints answer. */
const employee = (index: number) => ({
  ...author(index),
  email: designPeople[index].email,
  avatar: "",
  avatarMedium: "",
  avatarMax: "",
  avatarOriginal: "",
});

type TWebhookSeed = {
  name: string;
  uri: string;
  enabled: boolean;
  /** The last delivery's HTTP status; 0 for none yet. */
  status: number;
  triggers: number;
  by: number;
  day: number;
};

/** Two webhooks at work and one switched off after it started failing. */
const WEBHOOKS: TWebhookSeed[] = [
  {
    name: "CRM sync",
    uri: "https://crm.example.com/hooks/apps",
    enabled: true,
    status: 200,
    triggers: 1 | 2 | 4 | 8,
    by: 0,
    day: 12,
  },
  {
    name: "Slack notifications",
    uri: "https://hooks.example.com/services/T024BE7LD/B08MARKETING",
    enabled: true,
    status: 200,
    triggers: 0,
    by: 3,
    day: 20,
  },
  {
    name: "Backup archive",
    uri: "https://archive.example.com/ingest",
    enabled: false,
    status: 503,
    triggers: 256 | 512,
    by: 0,
    day: 27,
  },
];

export const designWebhooksHandlers = (port: string) => [
  http.get(url(port, "settings/webhook"), () =>
    ok(
      WEBHOOKS.map((hook, i) => ({
        configs: {
          id: i + 1,
          name: hook.name,
          uri: hook.uri,
          enabled: hook.enabled,
          ssl: true,
          triggers: hook.triggers,
          targetId: "",
          createdBy: employee(hook.by),
          createdOn: january(hook.day),
          modifiedBy: employee(hook.by),
          modifiedOn: january(hook.day),
          lastSuccessOn: hook.status === 200 ? february(10, "11:30") : null,
          lastFailureOn: hook.status === 200 ? null : february(3, "02:00"),
          lastFailureContent: hook.status === 200 ? "" : "Service Unavailable",
        },
        status: hook.status,
      })),
    ),
  ),
  http.get(url(port, "settings/webhook/triggers"), () =>
    ok(WEBHOOK_TRIGGERS.map(([name, id]) => ({ name, id, available: true }))),
  ),
];

/** A square logo with the app's initials, as a data URL. */
const appLogo = (initials: string, color: string) =>
  `data:image/svg+xml;base64,${btoa(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="12" fill="#${color}"/><text x="32" y="41" font-family="Arial" font-size="24" font-weight="700" fill="#fff" text-anchor="middle">${initials}</text></svg>`,
  )}`;

type TOAuthSeed = {
  name: string;
  description: string;
  site: string;
  logo: string;
  scopes: string[];
  isPublic: boolean;
  day: number;
};

const OAUTH_APPS: TOAuthSeed[] = [
  {
    name: "Reporting dashboard",
    description: "Weekly storage and activity reports for the management team",
    site: "https://reports.example.com",
    logo: appLogo("RD", "4D6BA6"),
    scopes: ["files:read", "rooms:read", "accounts:read"],
    isPublic: false,
    day: 14,
  },
  {
    name: "Mobile companion",
    description: "The team's mobile app for opening and sharing documents",
    site: "https://mobile.example.com",
    logo: appLogo("MC", "F2675A"),
    scopes: [
      "accounts.self:read",
      "files:read",
      "files:write",
      "rooms:read",
      "openid",
    ],
    isPublic: true,
    day: 22,
  },
];

/**
 * The OAuth apps the owner registered. The OAuth service answers bare JSON,
 * not the portal's `{ response }` envelope.
 */
export const designOAuthClientsHandler = (port: string) =>
  http.get(url(port, "oauth2/clients"), () =>
    Response.json({
      data: OAUTH_APPS.map((app, i) => ({
        client_id: `dr-oauth-client-${i + 1}`,
        client_secret: "",
        name: app.name,
        description: app.description,
        website_url: app.site,
        terms_url: `${app.site}/terms`,
        policy_url: `${app.site}/privacy`,
        logo: app.logo,
        redirect_uris: [`${app.site}/callback`],
        allowed_origins: [app.site],
        logout_redirect_uri: app.site,
        authentication_methods: app.isPublic
          ? ["client_secret_post", "none"]
          : ["client_secret_post"],
        scopes: app.scopes,
        tenant: 1,
        enabled: true,
        invalidated: false,
        is_public: app.isPublic,
        created_on: january(app.day),
        created_by: designOwner.id,
        creator_display_name: designOwner.displayName,
        creator_avatar: "",
        modified_on: january(app.day),
        modified_by: designOwner.id,
      })),
      page: 0,
      limit: 50,
      next: null,
      previous: null,
    }),
  );

const API_PERMISSIONS = [
  "files:read",
  "files:write",
  "rooms:read",
  "rooms:write",
  "accounts.self:read",
  "accounts.self:write",
  "accounts:read",
  "accounts:write",
];

/** Three keys: a read-only integration, a full one, one that expires. */
export const designApiKeysHandlers = (port: string) => [
  http.get(url(port, "keys"), () =>
    ok([
      {
        id: 1,
        name: "Reporting integration",
        key: "sk-***7f3a",
        keyPostfix: "7f3a",
        permissions: ["*:read"],
        createOn: january(14),
        createBy: employee(0),
        lastUsed: february(10, "06:00"),
        expiresAt: null,
        isActive: true,
      },
      {
        id: 2,
        name: "CRM connector",
        key: "sk-***c21e",
        keyPostfix: "c21e",
        permissions: ["*"],
        createOn: january(21),
        createBy: employee(3),
        lastUsed: february(9, "18:40"),
        expiresAt: null,
        isActive: true,
      },
      {
        id: 3,
        name: "Data migration script",
        key: "sk-***90bd",
        keyPostfix: "90bd",
        permissions: ["files:read", "files:write", "rooms:read"],
        createOn: february(2),
        createBy: employee(0),
        lastUsed: february(5, "13:15"),
        expiresAt: "2026-03-04T10:00:00.000Z",
        isActive: true,
      },
    ]),
  ),
  http.get(url(port, "keys/permissions"), () => ok(API_PERMISSIONS)),
];

// ---------- a member's view ----------

/**
 * The member whose pictures 120-125 are: Ethan Brooks, a User, Viewer in
 * the Q4 campaign, Editor in the data room, form filler in the onboarding
 * forms. His e-mail is not confirmed yet.
 */
export const DESIGN_VIEWER = 2;

/** The member signed in instead of the owner, e-mail not activated. */
export const designViewerSelfHandler = (port: string) =>
  http.get(url(port, PATH_DELETE_USER), () =>
    Response.json({
      response: { ...designPeople[DESIGN_VIEWER], activationStatus: 0 },
    }),
  );

/** The rooms list and the signed-in user as the member sees them. */
export const designViewerHandlers = (port: string) => [
  designViewerSelfHandler(port),
  designRoomListHandler(port, DESIGN_VIEWER),
];

/** The handlers every design-reference picture starts from. */
export const designReferenceHandlers = (port: string) => [
  designSelfHandler(port),
  designPeopleListHandler(port),
  designGroupsHandler(port),
  designGroupHandler(port),
  designRoomListHandler(port),
  designQuotaHandler(port),
];
