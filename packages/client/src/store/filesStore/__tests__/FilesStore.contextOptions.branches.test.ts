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

import { describe, it, expect } from "vitest";
import { FileType, FolderType, RoomsType } from "@docspace/shared/enums";

import { createTestFilesStore } from "./testHarness";
import type { TItem } from "../types";

// Tier 1: the negative / context-specific branches of getFilesContextOptions
// (the ~1070-line method's dozens of removeOptions paths). The happy-path
// suite covers "all permissions true"; here we drive permission=false and the
// trash / archive / private / encrypted / third-party contexts. Snapshots
// capture the exact surviving option set; explicit asserts document the intent.

const noPermFile = (): TItem =>
  ({
    id: 1,
    parentId: 10,
    title: "Locked.docx",
    fileExst: ".docx",
    contentLength: "1 KB",
    fileType: FileType.Document,
    rootFolderType: FolderType.USER,
    security: {}, // every permission falsy
    viewAccessibility: {},
  }) as unknown as TItem;

const fullPermFile = (): TItem =>
  ({
    id: 2,
    parentId: 10,
    title: "Report.docx",
    fileExst: ".docx",
    contentLength: "1 KB",
    fileType: FileType.Document,
    rootFolderType: FolderType.USER,
    security: {
      Edit: true,
      Delete: true,
      Copy: true,
      Duplicate: true,
      Download: true,
      Rename: true,
      Move: true,
      CopyLink: true,
    },
    viewAccessibility: { WebEdit: true, WebView: true },
  }) as unknown as TItem;

const encryptedFile = (): TItem =>
  ({
    ...fullPermFile(),
    id: 3,
    title: "Secret.docx",
    encrypted: true,
  }) as unknown as TItem;

describe("getFilesContextOptions — permission=false strips actions", () => {
  it("drops every gated action when security is empty", () => {
    // `move-to` is gated by accessRightsStore.canMoveItems (not item.security),
    // so a true no-permission file must also deny moving.
    const store = createTestFilesStore({
      accessRightsStore: { canMoveItems: () => false },
    });
    const opts = store.getFilesContextOptions(noPermFile());

    for (const gated of [
      "delete",
      "move-to",
      "copy-to",
      "duplicate",
      "rename",
      "download",
      "edit",
    ]) {
      expect(opts).not.toContain(gated);
    }
    expect(opts).toMatchSnapshot();
  });

  it("keeps the same actions present when the matching permission is set", () => {
    const store = createTestFilesStore();
    const opts = store.getFilesContextOptions(fullPermFile());
    expect(opts).toContain("delete");
    expect(opts).toContain("download");
    expect(opts).toContain("rename");
  });
});

describe("getFilesContextOptions — folder context", () => {
  it("trash: no favorites/mark-read, offers restore+delete", () => {
    const store = createTestFilesStore({
      treeFoldersStore: { isRecycleBinFolder: true },
    });
    const file = { ...fullPermFile(), rootFolderType: FolderType.TRASH } as TItem;
    const opts = store.getFilesContextOptions(file);

    expect(opts).not.toContain("mark-as-favorite");
    expect(opts).not.toContain("remove-from-favorites");
    expect(opts).toMatchSnapshot();
  });

  it("archive root: strips mark-read and mark-as-favorite", () => {
    const store = createTestFilesStore();
    const file = {
      ...fullPermFile(),
      rootFolderType: FolderType.Archive,
    } as TItem;
    const opts = store.getFilesContextOptions(file);

    expect(opts).not.toContain("mark-read");
    expect(opts).not.toContain("mark-as-favorite");
  });

  it("favorites folder: strips mark-as-favorite and delete", () => {
    const store = createTestFilesStore({
      treeFoldersStore: { isFavoritesFolder: true },
    });
    const opts = store.getFilesContextOptions(fullPermFile());
    expect(opts).not.toContain("mark-as-favorite");
    expect(opts).not.toContain("delete");
  });
});

describe("getFilesContextOptions — encrypted file", () => {
  it("strips sharing/link/version options and adds download-encrypted", () => {
    const store = createTestFilesStore();
    const file = encryptedFile();
    const opts = store.getFilesContextOptions(file);

    expect(opts).toContain("download-encrypted");
    // Spec: private-rooms/file-operations, "Rename withheld for encrypted files"
    expect(file.security?.Rename).toBe(true);
    expect(opts).not.toContain("rename");
    for (const stripped of [
      "sharing-settings",
      "copy-shared-link",
      "manage-links",
      "send-by-email",
      "version",
      "show-version-history",
    ]) {
      expect(opts).not.toContain(stripped);
    }
    expect(opts).toMatchSnapshot();
  });
});

// The server reports no Duplicate right for any entry of a private room.
const encryptedRoomFile = (security: Record<string, boolean>): TItem =>
  ({
    ...encryptedFile(),
    rootFolderType: FolderType.Rooms,
    security: {
      ...encryptedFile().security,
      Duplicate: false,
      Copy: false,
      ...security,
    },
  }) as unknown as TItem;

// AccessRightsStore.canMoveItems reads the item's Move right.
const storeReadingMove = () =>
  createTestFilesStore({
    accessRightsStore: {
      canMoveItems: (item: { security?: { Move?: boolean } }) =>
        !!item.security?.Move,
    },
  });

describe("getFilesContextOptions — An encrypted file in Shared with me offers no copy", () => {
  // The server answers no copy or move right on a file the user reached through a link.
  const linkEntry = (): TItem =>
    encryptedRoomFile({ Move: false, Copy: false, Duplicate: false });

  it("Encrypted file in Shared with me", () => {
    const store = createTestFilesStore({
      treeFoldersStore: { isSharedWithMeFolder: true },
      accessRightsStore: {
        canMoveItems: (item: { security?: { Move?: boolean } }) =>
          !!item.security?.Move,
      },
    });
    const opts = store.getFilesContextOptions(linkEntry());

    expect(opts).not.toContain("copy-to");
    expect(opts).not.toContain("duplicate");
    expect(opts).not.toContain("move");
    expect(opts).toContain("download-encrypted");
  });

  it("Encrypted file in its private room", () => {
    const store = storeReadingMove();
    const opts = store.getFilesContextOptions(
      encryptedRoomFile({ Move: true }),
    );

    expect(opts).toContain("copy-to");
    expect(opts).toContain("duplicate");
  });
});

describe("getFilesContextOptions — Duplicate of an encrypted file", () => {
  it("Duplicate offered for an encrypted file", () => {
    const store = storeReadingMove();
    const opts = store.getFilesContextOptions(
      encryptedRoomFile({ Move: true }),
    );

    expect(opts).toContain("duplicate");
  });

  it("Duplicate withheld without the move right", () => {
    const store = storeReadingMove();
    const opts = store.getFilesContextOptions(
      encryptedRoomFile({ Move: false }),
    );

    expect(opts).not.toContain("duplicate");
  });

  it("Duplicate withheld in an archived private room", () => {
    const store = storeReadingMove();
    const opts = store.getFilesContextOptions({
      ...encryptedRoomFile({
        Move: false,
        Edit: false,
        Delete: false,
        Rename: false,
      }),
      rootFolderType: FolderType.Archive,
    } as unknown as TItem);

    expect(opts).not.toContain("duplicate");
  });

  it("keeps the Duplicate right of a plain file without the move right", () => {
    const store = storeReadingMove();
    const opts = store.getFilesContextOptions({
      ...fullPermFile(),
      security: { ...fullPermFile().security, Move: false },
    } as unknown as TItem);

    expect(opts).toContain("duplicate");
  });
});

// The server refuses external links to files in the AI rooms, so the menu
// keeps only the link for room members there.
describe("getFilesContextOptions — file in an AI room", () => {
  it("drops the external link options and keeps the members link", () => {
    const store = createTestFilesStore();
    const inUserFolder = store.getFilesContextOptions(fullPermFile());
    const inAiRoom = store.getFilesContextOptions({
      ...fullPermFile(),
      rootFolderType: FolderType.AiHub,
    } as unknown as TItem);

    for (const option of [
      "sharing-settings",
      "copy-shared-link",
      "manage-links",
    ]) {
      expect(inUserFolder).toContain(option);
      expect(inAiRoom).not.toContain(option);
    }
    expect(inAiRoom).toContain("link-for-room-members");
  });
});

describe("getFilesContextOptions — a skill", () => {
  const skill = (security: Record<string, boolean>) =>
    ({
      ...fullPermFile(),
      title: "review.md",
      fileExst: ".md",
      parentRoomType: FolderType.InstructionsRoom,
      rootFolderType: FolderType.AiHub,
      security,
    }) as unknown as TItem;

  it("offers only select, edit, view, copy link, move, copy, download and delete", () => {
    const store = createTestFilesStore();
    const options = store
      .getFilesContextOptions(skill(fullPermFile().security as Record<string, boolean>))
      .filter((key) => !key.startsWith("separator"));
    const allowed = [
      "select",
      "edit",
      "edit-skill",
      "preview",
      "view",
      "link-for-room-members",
      "move",
      "move-to",
      "copy-to",
      "download",
      "delete",
    ];
    expect(options.filter((key) => !allowed.includes(key))).toEqual([]);
    for (const key of ["select", "edit-skill", "link-for-room-members", "move-to", "copy-to", "download", "delete"])
      expect(options).toContain(key);
  });

  it("still leaves out what the skill's rights do not allow", () => {
    const store = createTestFilesStore();
    const options = store.getFilesContextOptions(skill({}));
    // Moving is asked of the access rights store, faked as allowing it here.
    for (const key of ["edit-skill", "delete", "download"]) expect(options).not.toContain(key);
  });
});

// Bug 82880: a format that needs server-side conversion cannot be opened from
// a private room at all, so the menu must not offer it — the file click already
// explains why. Keys are present here on purpose: without them the no-keys
// branch strips the same options and the assertions would pass for free.
describe("getFilesContextOptions — encrypted file that needs conversion", () => {
  const withKeys = () =>
    createTestFilesStore({ userStore: { encryptionKeys: [{ id: "key-1" }] } });

  const openable = ["edit", "preview", "view", "open-pdf", "edit-pdf"];

  const convertible = (): TItem =>
    ({
      ...encryptedFile(),
      id: 7,
      title: "Book.ods",
      fileExst: ".ods",
      viewAccessibility: {
        MustConvert: true,
        WebEdit: true,
        WebView: true,
        ImageView: false,
        MediaView: false,
      },
    }) as unknown as TItem;

  it("offers no way to open it, but keeps the encrypted download", () => {
    const opts = withKeys().getFilesContextOptions(convertible());

    for (const option of openable) {
      expect(opts).not.toContain(option);
    }
    expect(opts).toContain("download-encrypted");
  });

  it("Menu of a file of a format outside the list", () => {
    const opts = withKeys().getFilesContextOptions({
      ...encryptedFile(),
      title: "Form.docxf",
      fileExst: ".docxf",
    } as unknown as TItem);

    for (const option of openable) {
      expect(opts).not.toContain(option);
    }
    expect(opts).toContain("download");
    expect(opts).toContain("download-encrypted");
  });

  it("Format of the list", () => {
    const opts = withKeys().getFilesContextOptions(encryptedFile());

    expect(opts).toContain("edit");
  });
});

describe("Opening without keys is withheld", () => {
  const optionsWith = (encryptionKeys: unknown) =>
    createTestFilesStore({
      userStore: { encryptionKeys },
    }).getFilesContextOptions(encryptedFile());

  it("User without keys", () => {
    const opts = optionsWith([]);

    expect(opts).not.toContain("edit");
    expect(opts).not.toContain("download");
  });

  it("Key list not known", () => {
    const known = optionsWith([{ id: "key-1" }]);

    expect(optionsWith(null)).toEqual(known);
    expect(known).toContain("edit");
  });
});

describe("getFilesContextOptions — room/folder with no permissions", () => {
  it("room with empty security keeps only ungated entries", () => {
    const store = createTestFilesStore();
    store.dialogsStore = { roomGroups: [] } as never;
    const room = {
      id: 5,
      title: "Room",
      roomType: RoomsType.CustomRoom,
      rootFolderType: FolderType.Rooms,
      security: {},
      viewAccessibility: {},
    } as unknown as TItem;
    const opts = store.getFilesContextOptions(room);

    expect(opts).not.toContain("delete");
    expect(opts).not.toContain("edit-room");
    expect(opts).not.toContain("invite-users-to-room");
    expect(opts).toMatchSnapshot();
  });

  it("plain folder with empty security drops move/copy/delete/rename", () => {
    const store = createTestFilesStore({
      accessRightsStore: { canMoveItems: () => false },
    });
    const folder = {
      id: 6,
      parentId: 10,
      title: "Folder",
      isFolder: true,
      rootFolderType: FolderType.USER,
      security: {},
      viewAccessibility: {},
    } as unknown as TItem;
    const opts = store.getFilesContextOptions(folder);

    for (const gated of ["delete", "move-to", "copy-to", "duplicate", "rename"]) {
      expect(opts).not.toContain(gated);
    }
    expect(opts).toMatchSnapshot();
  });
});

describe("getFilesContextOptions — folder inside an archived private room", () => {
  const archivedFolder = (): TItem =>
    ({
      id: 6,
      parentId: 7,
      title: "Reports",
      isFolder: true,
      private: false,
      rootFolderType: FolderType.Archive,
      security: { Read: true, Download: true, Copy: true, Duplicate: true },
      viewAccessibility: {},
    }) as unknown as TItem;

  const withheld = [
    "copy-to",
    "duplicate",
    "sharing-settings",
    "copy-shared-link",
    "manage-links",
    "link-for-room-members",
    "mark-as-favorite",
  ];

  it("Folder menu in an archived private room", () => {
    const store = createTestFilesStore({
      treeFoldersStore: { isPrivacyFolder: true },
    });
    const opts = store.getFilesContextOptions(archivedFolder());

    for (const option of withheld) {
      expect(opts).not.toContain(option);
    }
    expect(opts).toContain("download");
    expect(opts).toContain("download-encrypted");
  });

  it("keeps download and copy-to for the same folder in an ordinary archived room", () => {
    const opts = createTestFilesStore().getFilesContextOptions(
      archivedFolder(),
    );

    expect(opts).toContain("download");
    expect(opts).toContain("copy-to");
    expect(opts).not.toContain("download-encrypted");
  });
});

describe("getFilesContextOptions — download in a private room", () => {
  const downloadSecurity = { Read: true, Download: true };

  it("Folder context menu", () => {
    const store = createTestFilesStore({
      treeFoldersStore: { isPrivacyFolder: true },
    });
    const folder = {
      id: 6,
      parentId: 7,
      title: "Reports",
      isFolder: true,
      rootFolderType: FolderType.Rooms,
      security: downloadSecurity,
      viewAccessibility: {},
    } as unknown as TItem;
    const opts = store.getFilesContextOptions(folder);

    expect(opts).toContain("download");
    expect(opts).toContain("download-encrypted");
  });

  it("Private room with the download right", () => {
    const store = createTestFilesStore();
    store.dialogsStore = { roomGroups: [] } as never;
    const room = {
      id: 7,
      title: "Private room",
      roomType: RoomsType.CustomRoom,
      rootFolderType: FolderType.Rooms,
      private: true,
      security: downloadSecurity,
      viewAccessibility: {},
    } as unknown as TItem;
    const opts = store.getFilesContextOptions(room);

    expect(opts).toContain("download");
    expect(opts).toContain("download-encrypted");
  });
});

describe("getFilesContextOptions — an agent's owner", () => {
  const agent = (ownerId: string) =>
    ({
      id: 8,
      title: "Legal Reviewer",
      roomType: RoomsType.AiProjectRoom,
      rootFolderType: FolderType.AiHub,
      inRoom: true,
      createdBy: { id: ownerId },
      security: { Read: true, EditRoom: true, EditAccess: true, Delete: true },
      viewAccessibility: {},
    }) as unknown as TItem;

  it("is offered no Leave agent, while a member is", () => {
    const store = createTestFilesStore();
    store.dialogsStore = { roomGroups: [] } as never;

    expect(store.getFilesContextOptions(agent("user-1"))).not.toContain(
      "leave-room",
    );
    expect(store.getFilesContextOptions(agent("user-2"))).toContain(
      "leave-room",
    );
  });

  it("is offered Rename, while a member and an ordinary room are not", () => {
    const store = createTestFilesStore();
    store.dialogsStore = { roomGroups: [] } as never;
    const room = {
      ...agent("user-1"),
      roomType: RoomsType.CustomRoom,
      rootFolderType: FolderType.Rooms,
    } as unknown as TItem;

    // A member: in the agent, with no right to edit it.
    const member = {
      ...agent("user-2"),
      security: { Read: true },
    } as unknown as TItem;

    expect(store.getFilesContextOptions(agent("user-1"))).toContain("rename");
    expect(store.getFilesContextOptions(member)).not.toContain("rename");
    expect(store.getFilesContextOptions(room)).not.toContain("rename");
  });

  it("is offered no Edit agent, while the owner of an ordinary room keeps Edit room", () => {
    const store = createTestFilesStore();
    store.dialogsStore = { roomGroups: [] } as never;
    const room = {
      ...agent("user-1"),
      roomType: RoomsType.CustomRoom,
      rootFolderType: FolderType.Rooms,
    } as unknown as TItem;

    const opts = store.getFilesContextOptions(agent("user-1"));
    expect(opts).not.toContain("edit-room");
    expect(opts).toContain("invite-users-to-room");
    expect(store.getFilesContextOptions(room)).toContain("edit-room");
  });

  it("keeps Leave the room for the owner of an ordinary room", () => {
    const store = createTestFilesStore();
    store.dialogsStore = { roomGroups: [] } as never;
    const room = {
      ...agent("user-1"),
      roomType: RoomsType.CustomRoom,
      rootFolderType: FolderType.Rooms,
    } as unknown as TItem;

    expect(store.getFilesContextOptions(room)).toContain("leave-room");
  });

  it("offers a Member no Edit agent, Share agent, change owner or Delete agent", () => {
    const store = createTestFilesStore();
    store.dialogsStore = { roomGroups: [] } as never;
    const member = {
      ...agent("user-2"),
      security: { Read: true, Pin: true, Mute: true },
    } as unknown as TItem;
    const opts = store.getFilesContextOptions(member);

    expect(opts).toEqual(
      expect.arrayContaining(["room-info", "link-for-room-members", "leave-room"]),
    );
    for (const key of [
      "edit-room",
      "invite-users-to-room",
      "change-room-owner",
      "delete",
    ]) {
      expect(opts).not.toContain(key);
    }
  });
});

describe("getFilesContextOptions — room-level operations of a private room", () => {
  const ROOM_LEVEL_OPTIONS = [
    "edit-index",
    "export-room-index",
    "save-as-template",
    "duplicate-room",
  ];
  const room = (isPrivate: boolean) =>
    ({
      id: 7,
      title: "Room",
      roomType: RoomsType.CustomRoom,
      rootFolderType: FolderType.Rooms,
      private: isPrivate,
      security: {
        Read: true,
        Download: true,
        Duplicate: true,
        EditRoom: true,
        EditAccess: true,
        IndexExport: true,
      },
      viewAccessibility: {},
    }) as unknown as TItem;

  it("Private room context menu", () => {
    const store = createTestFilesStore();
    store.dialogsStore = { roomGroups: [] } as never;

    const ordinary = store.getFilesContextOptions(room(false));
    const opts = store.getFilesContextOptions(room(true));

    expect(ordinary).toEqual(expect.arrayContaining(ROOM_LEVEL_OPTIONS));
    for (const option of ROOM_LEVEL_OPTIONS) {
      expect(opts).not.toContain(option);
    }
    expect(opts).toContain("download");
  });
});

// Spec: knowledge-base-from-room (change create-knowledge-base-from-room).
describe("getFilesContextOptions - a knowledge base made from a room", () => {
  const KEY = "create-knowledge-base";
  const room = (over: Record<string, unknown> = {}) =>
    ({
      id: 7,
      title: "Room",
      roomType: RoomsType.CustomRoom,
      rootFolderType: FolderType.Rooms,
      private: false,
      security: {
        Read: true,
        Download: true,
        Duplicate: true,
        EditRoom: true,
        CreateKnowledgeBase: true,
      },
      viewAccessibility: {},
      ...over,
    }) as unknown as TItem;
  const options = (item: TItem) => {
    const store = createTestFilesStore();
    store.dialogsStore = { roomGroups: [] } as never;
    return store.getFilesContextOptions(item);
  };

  describe("Where the action is offered", () => {
    it.each([
      ["Custom", RoomsType.CustomRoom],
      ["Collaboration", RoomsType.EditingRoom],
      ["Public", RoomsType.PublicRoom],
      ["Form filling", RoomsType.FormRoom],
      ["Virtual Data", RoomsType.VirtualDataRoom],
    ])("A room admin on a %s room", (_, roomType) => {
      const opts = options(room({ roomType }));

      expect(opts).toContain(KEY);
      expect(opts.indexOf(KEY)).toBe(opts.indexOf("duplicate-room") + 1);
    });

    it("The right is absent", () => {
      const withRight = options(room());
      const without = options(
        room({ security: { ...room().security, CreateKnowledgeBase: false } }),
      );

      expect(without).not.toContain(KEY);
      expect(without).toEqual(withRight.filter((key) => key !== KEY));
    });

    it("The right is not worked out from the room when the server sends none", () => {
      const { CreateKnowledgeBase: _, ...security } = room().security as Record<
        string,
        boolean
      >;

      expect(options(room({ security }))).not.toContain(KEY);
    });
  });

  describe("Rooms that are never a source", () => {
    it.each([
      ["A private room", { private: true }],
      ["A room kept in a third-party storage", { providerKey: "Box" }],
      ["An archived room", { rootFolderType: FolderType.Archive }],
      ["A room template", { rootFolderType: FolderType.RoomTemplates }],
      [
        "A knowledge base",
        { roomType: RoomsType.KnowledgeRoom, rootFolderType: FolderType.AiHub },
      ],
      [
        "A skill set",
        {
          roomType: RoomsType.InstructionsRoom,
          rootFolderType: FolderType.AiHub,
        },
      ],
      ["An agent", { roomType: RoomsType.AiProjectRoom }],
    ])("%s", (_, over) => {
      // The right is sent as true on purpose: these rooms are left out
      // whatever the server says.
      expect(options(room(over))).not.toContain(KEY);
    });

    it("A knowledge base keeps Duplicate", () => {
      const opts = options(
        room({
          roomType: RoomsType.KnowledgeRoom,
          rootFolderType: FolderType.AiHub,
        }),
      );

      expect(opts).toContain("duplicate-room");
    });
  });
});
