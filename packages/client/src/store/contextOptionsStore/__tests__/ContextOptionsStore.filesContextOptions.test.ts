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

import { describe, it, expect, vi } from "vitest";
import { FolderType, RoomsType } from "@docspace/shared/enums";

import {
  createTestContextOptionsStore,
  menuShape,
  t,
} from "./testHarness";

// getFilesContextOptions turns an option-id list (item.contextOptions) into the
// rendered ContextMenuModel[]. Passing item.contextOptions bypasses the
// filesStore lookup, so we can pin the id-list -> menu-model mapping directly.
// Snapshots capture { key, label } (labels are i18n keys under the test mock);
// onClick handlers are intentionally excluded.
const fileItem = (contextOptions: string[]) => ({
  id: 1,
  parentId: 10,
  title: "Report.docx",
  fileExst: ".docx",
  rootFolderId: 5,
  security: {},
  viewAccessibility: {},
  contextOptions,
});

describe("ContextOptionsStore.getFilesContextOptions — characterization", () => {
  it("constructs and returns a menu model for a small option set", () => {
    const store = createTestContextOptionsStore();
    const model = store.getFilesContextOptions(
      fileItem(["show-info", "download", "delete"]) as never,
      t,
    );
    // Not every option id becomes a rendered item — the builder drops ones
    // whose conditions are not met (e.g. "download" here). "delete"/"show-info"
    // do render for this item.
    expect(Array.isArray(model)).toBe(true);
    expect(menuShape(model).map((m) => m.key)).toContain("delete");
  });

  it("maps a typical document option set to a stable menu shape", () => {
    const store = createTestContextOptionsStore();
    const model = store.getFilesContextOptions(
      fileItem([
        "select",
        "download",
        "download-as",
        "move-to",
        "copy-to",
        "rename",
        "separator0",
        "delete",
      ]) as never,
      t,
    );
    expect(menuShape(model)).toMatchSnapshot();
  });

  it("maps a folder option set", () => {
    const store = createTestContextOptionsStore();
    const folder = {
      id: 3,
      parentId: 10,
      title: "Docs",
      isFolder: true,
      rootFolderId: 5,
      security: {},
      viewAccessibility: {},
      contextOptions: ["open", "download", "move-to", "rename", "delete"],
    };
    expect(menuShape(store.getFilesContextOptions(folder as never, t))).toMatchSnapshot();
  });

  it("drops 'select' in header mode", () => {
    const store = createTestContextOptionsStore();
    const keys = menuShape(
      store.getFilesContextOptions(
        fileItem(["select", "download", "delete"]) as never,
        t,
        false,
        true, // isHeader
      ),
    ).map((m) => m.key);
    expect(keys).not.toContain("select");
  });

  it("drops select/open/info in info-panel mode", () => {
    const store = createTestContextOptionsStore();
    const keys = menuShape(
      store.getFilesContextOptions(
        fileItem(["select", "open", "show-info", "download", "delete"]) as never,
        t,
        true, // isInfoPanel
      ),
    ).map((m) => m.key);
    expect(keys).not.toContain("select");
    expect(keys).not.toContain("show-info");
  });

  it("keeps version history under More options in info-panel mode", () => {
    const store = createTestContextOptionsStore();
    const menu = menuShape(
      store.getFilesContextOptions(
        fileItem([
          "show-info",
          "show-version-history",
          "mark-as-favorite",
          "delete",
        ]) as never,
        t,
        true, // isInfoPanel
      ),
    );
    const keys = menu.map((m) => m.key);
    const moreOptions = menu.find((m) => m.key === "info");

    expect(keys).not.toContain("show-version-history");
    expect(moreOptions?.items).toEqual([
      expect.objectContaining({ key: "show-version-history" }),
    ]);
    expect(keys.indexOf("info")).toBeLessThan(keys.indexOf("delete"));
  });
});

describe("ContextOptionsStore.getFilesContextOptions — item kinds", () => {
  const room = () => ({
    id: 7,
    title: "Team Room",
    roomType: RoomsType.CustomRoom,
    rootFolderType: FolderType.Rooms,
    security: {},
    viewAccessibility: {},
    contextOptions: [
      "room-info",
      "edit-room",
      "invite-users-to-room",
      "archive-room",
      "separator0",
      "delete",
    ],
  });

  it("maps a room option set", () => {
    const store = createTestContextOptionsStore();
    store.dialogsStore = { roomGroups: [] } as never;
    expect(menuShape(store.getFilesContextOptions(room() as never, t))).toMatchSnapshot();
  });

  // The room part and the file part of the option list both carried a
  // "separator1"; a room listed both and React warned about the duplicate key
  // on every rooms page.
  it("keys every row of a room's menu uniquely", () => {
    const store = createTestContextOptionsStore();
    store.dialogsStore = { roomGroups: [] } as never;
    const menu = store.getFilesContextOptions(
      {
        ...room(),
        isRoom: true,
        contextOptions: [
          "select",
          "open",
          "separator0",
          "pin-room",
          "mute-room",
          "edit-room",
          "invite-users-to-room",
          "room-info",
          "separator1",
          "duplicate-room",
          "download",
          "archive-room",
          "leave-room",
          "delete",
        ],
      } as never,
      t,
    );
    const keys = menu.map((option) => option.key);
    const separators = menu.filter((option) => option.isSeparator);

    expect(separators).toHaveLength(2);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("maps a recycle-bin item (restore/delete only)", () => {
    const store = createTestContextOptionsStore({
      treeFoldersStore: { isRecycleBinFolder: true },
    });
    const trashed = {
      id: 1,
      title: "Old.docx",
      fileExst: ".docx",
      rootFolderType: FolderType.TRASH,
      security: {},
      viewAccessibility: {},
      contextOptions: ["restore", "delete"],
    };
    expect(menuShape(store.getFilesContextOptions(trashed as never, t))).toMatchSnapshot();
  });

  it("maps an archived room", () => {
    const store = createTestContextOptionsStore({
      treeFoldersStore: { isArchiveFolder: true },
    });
    store.dialogsStore = { roomGroups: [] } as never;
    const archived = {
      ...room(),
      rootFolderType: FolderType.Archive,
      contextOptions: ["room-info", "unarchive-room", "delete"],
    };
    expect(menuShape(store.getFilesContextOptions(archived as never, t))).toMatchSnapshot();
  });

  it("maps an encrypted file", () => {
    const store = createTestContextOptionsStore();
    const enc = {
      id: 2,
      title: "Secret.docx",
      fileExst: ".docx",
      encrypted: true,
      rootFolderId: 5,
      security: {},
      viewAccessibility: {},
      contextOptions: ["download", "rename", "delete"],
    };
    expect(menuShape(store.getFilesContextOptions(enc as never, t))).toMatchSnapshot();
  });

  it("maps a room template", () => {
    const store = createTestContextOptionsStore();
    store.dialogsStore = { roomGroups: [] } as never;
    const template = {
      id: 6,
      title: "Template",
      roomType: RoomsType.CustomRoom,
      rootFolderType: FolderType.RoomTemplates,
      security: {},
      viewAccessibility: {},
      contextOptions: ["room-info", "delete"],
    };
    expect(menuShape(store.getFilesContextOptions(template as never, t))).toMatchSnapshot();
  });

  // In a private room "Copy" and "Duplicate" are stripped, so the "Move or
  // copy" category is left with a single child and gets replaced by it
  // (contextMenuModel collapses one-item groups). A bare "move-to" was not
  // listed in any display group, so it was appended after "Delete".
  it("keeps Delete last when the move category collapses to a single item", () => {
    const store = createTestContextOptionsStore();
    const folder = {
      id: 7,
      parentId: 10,
      title: "New folder",
      isFolder: true,
      rootFolderId: 5,
      security: {},
      viewAccessibility: {},
      contextOptions: ["open", "move", "move-to", "rename", "delete"],
    };

    const keys = menuShape(store.getFilesContextOptions(folder as never, t))
      .map((option) => option.key as string)
      .filter((key) => !key.startsWith("separator"));

    expect(keys).toEqual(["open", "move-to", "rename", "delete"]);
  });

  // Two entries, two actions: the plain chat, and the chat opened on a
  // form's answers. Which of them a row gets is decided by the option list
  // (`filesStore/contextOptions.helpers.ts`, from `security.AnalyzeResponses`);
  // this file only checks that each renders as itself.
  describe("AI entries", () => {
    const entryOf = (key: string) => {
      const store = createTestContextOptionsStore();
      const askAI = vi.fn();
      store.askAI = askAI as never;
      const model = store.getFilesContextOptions(
        {
          id: 1,
          parentId: 10,
          title: "Survey.pdf",
          fileExst: ".pdf",
          rootFolderId: 5,
          security: {},
          viewAccessibility: {},
          contextOptions: [key],
        } as never,
        t,
      );
      const entry = (
        model as unknown as {
          id?: string;
          key?: string;
          label?: string;
          onClick?: () => void;
        }[]
      ).find((option) => option.key === key);
      return { entry, askAI };
    };

    it("renders ask-ai as the plain chat entry", () => {
      const { entry, askAI } = entryOf("ask-ai");
      expect(entry?.label).toBe("Common:AskAI");
      entry?.onClick?.();
      expect(askAI).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
    });

    it("nests several AI entries under AI tools", () => {
      const store = createTestContextOptionsStore();
      const shape = menuShape(
        store.getFilesContextOptions(
          fileItem([
            "ask-ai",
            "fill-metadata-ai",
            "suggest-metadata-ai",
            "rename",
          ]) as never,
          t,
        ),
      ).filter((option) => !String(option.key).startsWith("separator"));

      expect(shape).toEqual([
        {
          key: "ai-tools",
          label: "Files:AITools",
          items: [
            { key: "ask-ai", label: "Common:AskAI" },
            { key: "fill-metadata-ai", label: "Files:FillMetadata" },
            { key: "suggest-metadata-ai", label: "Files:GenerateMetadata" },
          ],
        },
        { key: "rename", label: "Common:Rename" },
      ]);
    });

    it("renders analyze-responses as its own entry, asking for the mode", () => {
      const { entry, askAI } = entryOf("analyze-responses");
      expect(entry?.id).toBe("option_analyze_responses");
      expect(entry?.label).toBe("Files:AnalyzeResponses");
      // `true` is what makes the chat attach the form as the subject of the
      // message and lock the composer to it.
      entry?.onClick?.();
      expect(askAI).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1 }),
        true,
      );
    });
  });
});

describe("ContextOptionsStore.getFilesContextOptions — More options placement", () => {
  const visibleKeys = (model: unknown[]) =>
    (model as { key: string; isSeparator?: boolean }[]).map((option) =>
      option.isSeparator ? "|" : option.key,
    );

  const room = (contextOptions: string[], extra: Record<string, unknown> = {}) => ({
    id: 7,
    parentId: 1,
    title: "Team Room",
    isRoom: true,
    isFolder: true,
    inRoom: true,
    roomType: RoomsType.EditingRoom,
    rootFolderType: FolderType.Rooms,
    security: {
      Create: true,
      Duplicate: true,
      Download: true,
      Read: true,
      EditRoom: true,
      EditAccess: true,
    },
    viewAccessibility: {},
    ...extra,
    contextOptions,
  });

  const storeWithPlugin = (key: string) =>
    createTestContextOptionsStore({
      settingsStore: { enablePlugins: true },
      pluginStore: {
        contextMenuItemsList: [
          {
            value: { key, label: "Plugin action", icon: "plugin.svg", onClick: vi.fn() },
          },
        ],
      },
    });

  it("goes after the room group actions, right above the exit group", () => {
    const store = createTestContextOptionsStore();
    store.dialogsStore = { roomGroups: [{ id: 1, name: "Group" }] } as never;

    const keys = visibleKeys(
      store.getFilesContextOptions(
        room([
          "select",
          "open",
          "separator0",
          "link-for-room-members",
          "edit-room",
          "invite-users-to-room",
          "room-info",
          "create-group",
          "add-to-group",
          "save-as-template",
          "separator1",
          "duplicate-room",
          "download",
          "change-room-owner",
          "archive-room",
          "leave-room",
          "delete",
        ]) as never,
        t,
      ),
    );

    expect(keys.slice(keys.indexOf("link-for-room-members"))).toEqual([
      "link-for-room-members",
      "create-group",
      "add-to-group",
      "more-options",
      "|",
      "leave-room",
      "archive-room",
      "delete",
    ]);
  });

  it("puts a plugins-only More options above the exit group of a room without a link", () => {
    const store = storeWithPlugin("plugin-action");

    const keys = visibleKeys(
      store.getFilesContextOptions(
        room(
          [
            "select",
            "open",
            "separator0",
            "room-info",
            "separator1",
            "leave-room",
            "plugin-action",
          ],
          { private: true, security: { Read: true } },
        ) as never,
        t,
      ),
    ).filter((key) => key !== "|");

    expect(keys).toEqual(["select", "open", "room-info", "more-options", "leave-room"]);
  });

  it("puts a plugins-only More options after the inline room actions, in their block", () => {
    const store = storeWithPlugin("plugin-action");

    const keys = visibleKeys(
      store.getFilesContextOptions(
        room(
          [
            "select",
            "open",
            "separator0",
            "link-for-room-members",
            "room-info",
            "separator1",
            "download",
            "leave-room",
            "plugin-action",
          ],
          { security: { Read: true, Download: true } },
        ) as never,
        t,
      ),
    );

    expect(keys).toEqual([
      "select",
      "open",
      "|",
      "link-for-room-members",
      "download",
      "room-info",
      "more-options",
      "|",
      "leave-room",
    ]);
  });

  it("keeps a file's plugins-only More options in the favorites block, right above Delete", () => {
    const store = storeWithPlugin("plugin-action");

    const keys = visibleKeys(
      store.getFilesContextOptions(
        {
          ...fileItem([
            "select",
            "download",
            "rename",
            "mark-as-favorite",
            "show-info",
            "delete",
            "plugin-action",
          ]),
          security: { Download: true },
        } as never,
        t,
      ),
    );

    expect(keys).toEqual([
      "select",
      "|",
      "download",
      "rename",
      "|",
      "mark-as-favorite",
      "show-info",
      "more-options",
      "|",
      "delete",
    ]);
  });

  it("keeps a folder's plugins-only More options above Delete", () => {
    const store = storeWithPlugin("plugin-action");

    const keys = visibleKeys(
      store.getFilesContextOptions(
        {
          id: 3,
          parentId: 10,
          title: "Docs",
          isFolder: true,
          rootFolderId: 5,
          security: {},
          viewAccessibility: {},
          contextOptions: ["open", "rename", "show-info", "delete", "plugin-action"],
        } as never,
        t,
      ),
    ).filter((key) => key !== "|");

    expect(keys).toEqual(["open", "rename", "show-info", "more-options", "delete"]);
  });
});

describe("ContextOptionsStore.getFilesContextOptions — the members link", () => {
  type TOption = { key?: string; disabled?: boolean; items?: TOption[] };
  const find = (options: TOption[], key: string): TOption | undefined => {
    for (const option of options) {
      if (option.key === key) return option;
      const nested = option.items && find(option.items, key);
      if (nested) return nested;
    }
    return undefined;
  };
  const membersLink = (rootFolderType: FolderType) => {
    const store = createTestContextOptionsStore();
    const model = store.getFilesContextOptions(
      { ...fileItem(["link-for-room-members"]), canShare: true, rootFolderType } as never,
      t,
    );
    return find(model as TOption[], "link-for-room-members");
  };

  it("stays enabled for a shareable file in the AI rooms, which have no external link", () => {
    expect(membersLink(FolderType.AiHub)).toMatchObject({ disabled: false });
  });

  it("gives way to the external link for a shareable file elsewhere", () => {
    expect(membersLink(FolderType.Rooms)?.disabled ?? true).toBe(true);
  });

  // A skill in a skill set: the lone link takes the place of the Share
  // submenu, Edit skill opens with the other ways to open the file, and
  // nothing follows Delete.
  it("keeps the lone link and Edit skill of a skill above Delete, the last item", () => {
    const store = createTestContextOptionsStore();
    const keys = menuShape(
      store.getFilesContextOptions(
        {
          ...fileItem([
            "select",
            "link-for-room-members",
            "edit-skill",
            "rename",
            "delete",
          ]),
          canShare: true,
          rootFolderType: FolderType.AiHub,
        } as never,
        t,
      ),
    )
      .map((option) => String(option.key))
      .filter((key) => !key.startsWith("separator"));

    expect(keys).toEqual([
      "select",
      "edit-skill",
      "link-for-room-members",
      "rename",
      "delete",
    ]);
  });
});

// ai-agent-page, "Actions menu of an agent" and "Actions menu on a card".
describe("ContextOptionsStore.getFilesContextOptions — an agent's menu", () => {
  const shape = (model: unknown[]) =>
    (model as { key: string; label?: string; isSeparator?: boolean }[]).map(
      (option) => (option.isSeparator ? "|" : `${option.key}=${option.label}`),
    );

  const agent = (contextOptions: string[], extra: Record<string, unknown> = {}) => ({
    id: 7,
    parentId: 1,
    title: "Legal Reviewer",
    isRoom: true,
    isFolder: true,
    inRoom: true,
    roomType: RoomsType.AiProjectRoom,
    rootFolderType: FolderType.AiHub,
    security: { Read: true, Mute: true },
    viewAccessibility: {},
    ...extra,
    contextOptions,
  });

  const ALL_ROOM_OPTIONS = [
    "select",
    "open",
    "separator0",
    "link-for-room-members",
    "edit-room",
    "invite-users-to-room",
    "room-info",
    "pin-room",
    "mute-room",
    "separator1",
    "change-room-owner",
    "leave-room",
    "delete",
  ];

  // What a Member's rights take out of the room's option list.
  const MANAGE_KEYS = [
    "edit-room",
    "invite-users-to-room",
    "change-room-owner",
    "delete",
  ];

  it("words and orders the owner's menu on the agent's page", () => {
    const store = createTestContextOptionsStore({
      selectedFolderStore: { id: 7, security: {}, navigationPath: [{ id: 7 }] },
    });

    const menu = store.getFilesContextOptions(
      agent(
        [
          "link-for-room-members",
          "edit-room",
          "invite-users-to-room",
          "room-info",
          "rename",
          "change-room-owner",
          "delete",
        ],
        { createdBy: { id: "user-1" } },
      ) as never,
      t,
      false,
      true,
    );

    // No Edit agent, even when the item's list carries it.
    expect(shape(menu)).toEqual([
      "invite-users-to-room=Common:ShareAgent",
      "room-info=Common:AgentInfo",
      "rename=Common:Rename",
      "link-for-room-members=Common:CopyLink",
      "change-room-owner=Common:AIProjectChangeOwner",
      "|",
      "delete=Common:DeleteAgent",
    ]);
  });

  it("gives a Member's card select, open, Agent info, pin, notifications, copy link and Leave agent", () => {
    const store = createTestContextOptionsStore({
      selectedFolderStore: { id: 1, rootFolderId: 1, security: {}, navigationPath: [] },
    });

    const keys = shape(
      store.getFilesContextOptions(
        agent(ALL_ROOM_OPTIONS.filter((key) => !MANAGE_KEYS.includes(key))) as never,
        t,
      ),
    ).map((entry) => entry.split("=")[0]);

    expect(keys).toEqual([
      "select",
      "open",
      "|",
      "room-info",
      "pin-room",
      "mute-room",
      "link-for-room-members",
      "leave-room",
    ]);
  });

  it("puts Delete agent last, after a separator, on a card with every item", () => {
    const store = createTestContextOptionsStore({
      selectedFolderStore: { id: 1, rootFolderId: 1, security: {}, navigationPath: [] },
    });

    const keys = shape(
      store.getFilesContextOptions(agent(ALL_ROOM_OPTIONS) as never, t),
    ).map((entry) => entry.split("=")[0]);

    expect(keys).toEqual([
      "select",
      "open",
      "|",
      "invite-users-to-room",
      "room-info",
      "pin-room",
      "mute-room",
      "link-for-room-members",
      "change-room-owner",
      "leave-room",
      "|",
      "delete",
    ]);
  });

  it("keeps the room wording for an ordinary room", () => {
    const store = createTestContextOptionsStore();
    const labels = shape(
      store.getFilesContextOptions(
        agent(["edit-room", "invite-users-to-room", "room-info", "leave-room", "delete"], {
          roomType: RoomsType.CustomRoom,
          rootFolderType: FolderType.Rooms,
        }) as never,
        t,
      ),
    );

    expect(labels).toEqual(
      expect.arrayContaining([
        "edit-room=Common:EditRoom",
        "invite-users-to-room=Common:InviteContacts",
        "room-info=Common:RoomInfo",
        "leave-room=Common:LeaveTheRoom",
        "delete=Common:DeleteRoom",
      ]),
    );
  });

  it.each([
    [RoomsType.KnowledgeRoom, "KnowledgeBase"],
    [RoomsType.InstructionsRoom, "SkillSet"],
  ])("names a room of type %s by what it is, not a room", (roomType, name) => {
    const store = createTestContextOptionsStore();
    const labels = shape(
      store.getFilesContextOptions(
        agent(
          ["edit-room", "room-info", "change-room-owner", "leave-room", "delete"],
          { roomType, rootFolderType: FolderType.AiHub },
        ) as never,
        t,
      ),
    );

    expect(labels).toEqual(
      expect.arrayContaining([
        `edit-room=Common:Edit${name}`,
        `room-info=Common:${name}Info`,
        `leave-room=Common:LeaveThe${name}`,
        `delete=Common:Delete${name}`,
      ]),
    );
    expect(labels.join()).not.toMatch(/Room\b|RoomInfo|RoomOwner/);
  });
});

describe("ContextOptionsStore.getFilesContextOptions - the Download submenu", () => {
  type TOption = { key?: string; label?: string; items?: TOption[] };
  const find = (options: TOption[], key: string): TOption | undefined => {
    for (const option of options) {
      if (option.key === key) return option;
      const nested = option.items && find(option.items, key);
      if (nested) return nested;
    }
    return undefined;
  };
  const menu = (contextOptions: string[]) =>
    createTestContextOptionsStore().getFilesContextOptions(
      { ...fileItem(contextOptions), security: { Download: true } } as never,
      t,
    ) as TOption[];

  it("Encrypted file", () => {
    const model = menu(["download", "download-encrypted"]);

    expect(find(model, "download-original")?.label).toBe(
      "Common:DownloadDecryptedCopy",
    );
    expect(find(model, "download-encrypted")?.label).toBe(
      "Common:DownloadEncryptedCopy",
    );
  });

  it("File outside private rooms", () => {
    const model = menu(["download", "download-as"]);

    expect(find(model, "download-original")?.label).toBe(
      "Common:OriginalFormat",
    );
    expect(find(model, "download-encrypted")).toBeUndefined();
  });
});

// Spec: knowledge-base-from-room (change create-knowledge-base-from-room),
// "Where the action is offered".
describe("ContextOptionsStore.getFilesContextOptions - a knowledge base made from a room", () => {
  type TOption = {
    key: string;
    label?: string;
    disabled?: boolean;
    onClick?: () => void;
    items?: TOption[];
  };
  const room = (over: Record<string, unknown> = {}) => ({
    id: 7,
    title: "Contracts 2026",
    isRoom: true,
    roomType: RoomsType.EditingRoom,
    rootFolderType: FolderType.Rooms,
    security: { Duplicate: true, Download: true, CreateKnowledgeBase: true },
    viewAccessibility: {},
    contextOptions: [
      "select",
      "open",
      "separator0",
      "edit-room",
      "room-info",
      "separator1",
      "duplicate-room",
      "create-knowledge-base",
      "download",
      "delete",
    ],
    ...over,
  });
  const flatten = (menu: TOption[]): TOption[] =>
    menu.flatMap((option) => [option, ...flatten(option.items ?? [])]);
  const build = (
    item: ReturnType<typeof room>,
    isInfoPanel = false,
    isHeader = false,
  ) => {
    const setCreateKnowledgeBaseFromRoomDialog = vi.fn();
    const store = createTestContextOptionsStore();
    store.dialogsStore = {
      roomGroups: [],
      setCreateKnowledgeBaseFromRoomDialog,
    } as never;
    const menu = flatten(
      store.getFilesContextOptions(
        item as never,
        t,
        isInfoPanel,
        isHeader,
      ) as TOption[],
    );
    return { menu, setCreateKnowledgeBaseFromRoomDialog, store };
  };

  it.each([
    ["the Rooms list", false, false],
    ["the Info panel", true, false],
    ["the header of the opened room", false, true],
  ])("The action in the menu of %s", (_, isInfoPanel, isHeader) => {
    const { menu } = build(room(), isInfoPanel, isHeader);
    const keys = menu.map((option) => option.key);
    const option = menu.find((o) => o.key === "create-knowledge-base");

    expect(option).toMatchObject({
      label: "Common:CreateKnowledgeBase",
      disabled: false,
    });
    expect(keys.indexOf("create-knowledge-base")).toBe(
      keys.indexOf("duplicate-room") + 1,
    );
  });

  it("The right is absent", () => {
    const { menu } = build(
      room({ security: { Duplicate: true, Download: true } }),
    );

    expect(menu.map((option) => option.key)).not.toContain(
      "create-knowledge-base",
    );
    expect(menu.map((option) => option.key)).toContain("duplicate-room");
  });

  // Spec: "Progress of the operation", scenario "A second start".
  it("Choosing the action while the user's operation runs opens no dialog", () => {
    const { menu, setCreateKnowledgeBaseFromRoomDialog, store } = build(room());
    const refuseWhileRunning = vi.fn(() => true);
    store.knowledgeBaseFromRoomStore = { refuseWhileRunning } as never;

    menu.find((o) => o.key === "create-knowledge-base")!.onClick!();

    expect(refuseWhileRunning).toHaveBeenCalledWith(t);
    expect(setCreateKnowledgeBaseFromRoomDialog).not.toHaveBeenCalled();
  });

  it("Choosing the action opens the dialog for that room and creates nothing", () => {
    const item = room();
    const { menu, setCreateKnowledgeBaseFromRoomDialog } = build(item);

    menu.find((o) => o.key === "create-knowledge-base")!.onClick!();

    expect(setCreateKnowledgeBaseFromRoomDialog).toHaveBeenCalledTimes(1);
    expect(setCreateKnowledgeBaseFromRoomDialog).toHaveBeenCalledWith(
      true,
      item,
    );
  });
});
