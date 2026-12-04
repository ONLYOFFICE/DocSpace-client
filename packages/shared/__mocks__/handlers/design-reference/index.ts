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

import { API_PREFIX, BASE_URL } from "../../e2e/utils";
import { myDocumentsResolver } from "../files/documents";
import { favoritesResolver, PATH_FAVORITES } from "../files/favorites";
import { roomListResolver, TypeRoomList } from "../files/roomList";
import { PATH_GROUPS } from "../people/groups";
import { PATH_PEOPLE_LIST } from "../people/list";
import { PATH_DELETE_USER, successSelf } from "../people/self";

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

export const designSelfHandler = (port: string) =>
  http.get(url(port, PATH_DELETE_USER), () =>
    Response.json({ response: designOwner }),
  );

/** Members or Guests, as the page's `area` asks; a `group` narrows to its members. */
export const designPeopleListHandler = (port: string) =>
  http.get(url(port, PATH_PEOPLE_LIST), ({ request }) => {
    const query = new URL(request.url).searchParams;
    const area = query.get("area");
    const group = query.get("group");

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

// ---------- rooms ----------

/**
 * One entry per room of the ContextMenu list, in its order; the room types
 * stay as that list has them (custom, public, form filling, custom, public
 * on a third-party storage, collaboration, VDR).
 */
const ROOMS = [
  { title: "Vendor Contracts", color: "6191F2", tags: ["Legal"] },
  { title: "Press Kit 2026", color: "6FD99B", tags: ["Marketing"] },
  { title: "Employee Onboarding Forms", color: "FF9933", tags: ["HR"] },
  { title: "Design Reviews", color: "A780F2", tags: [] },
  { title: "Partner Assets", color: "5CC3F7", tags: ["Partners"] },
  {
    title: "Q4 Marketing Campaign",
    color: "F2675A",
    tags: ["Q4", "Marketing"],
  },
  {
    title: "Investor Data Room",
    color: "4D6BA6",
    tags: ["Confidential", "Finance"],
  },
];

export const designRoomListHandler = (port: string) =>
  http.get(url(port, "files/rooms*"), async ({ request }) => {
    const base = await roomListResolver(
      TypeRoomList.ContextMenu,
      {},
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
          logo: { ...(room.logo as object), color: look.color },
        };
      },
    );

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

/** My documents with ordinary names and nothing marked new. */
export const designMyDocumentsHandler = (port: string) =>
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

    return Response.json(humanize(base));
  });

/** Favorites: one document, by its owner. */
export const designFavoritesHandler = (port: string) =>
  http.get(url(port, PATH_FAVORITES), async () =>
    Response.json(humanize(await favoritesResolver().json())),
  );

/** The handlers every design-reference picture starts from. */
export const designReferenceHandlers = (port: string) => [
  designSelfHandler(port),
  designPeopleListHandler(port),
  designGroupsHandler(port),
  designRoomListHandler(port),
];
