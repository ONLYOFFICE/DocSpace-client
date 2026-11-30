// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it, expect, vi } from "vitest";
import { FileType, FolderType, RoomsType } from "@docspace/shared/enums";

import { createTestFilesStore } from "./testHarness";
import type { TItem } from "../types";
import { PluginFileType } from "../../../helpers/plugins/enums";

// Bug 82885: plugin context-menu keys must never reach a file from an
// encrypted room. Plugins get only a file id and fetch the bytes themselves,
// so any plugin action on an encrypted file either ships ciphertext to a third
// party (PDF Converter -> convertapi.com) or fails on it (Convert to Markdown).
// The group-action menu filters against these same contextOptions, so keeping
// the keys out here closes the single- and multi-selection surfaces at once.
//
// The same gate keeps plugin actions away from the contents of a form room: a
// form room only accepts PDF forms, so a plugin that writes its result back
// (zip-archives -> "Failed to save zip") cannot succeed there. The form room
// itself, listed in the Forms section, still gets them.

const PLUGIN_KEY = "plugin-convert-to-pdf";

const baseFile = (): TItem =>
  ({
    id: 1,
    parentId: 10,
    title: "Report.docx",
    fileExst: ".docx",
    contentLength: "1 KB",
    fileType: FileType.Document,
    rootFolderType: FolderType.Rooms,
    security: { Download: true, Copy: true, Duplicate: true },
    viewAccessibility: { WebEdit: true, WebView: true },
  }) as unknown as TItem;

const encryptedFile = (): TItem =>
  ({ ...baseFile(), id: 2, title: "Secret.docx", encrypted: true }) as TItem;

const baseFolder = (): TItem =>
  ({
    id: 5,
    parentId: 10,
    title: "New folder",
    isFolder: true,
    rootFolderType: FolderType.Rooms,
    security: { Delete: true, Rename: true, Move: true },
    viewAccessibility: {},
  }) as unknown as TItem;

const storeWithPlugin = () =>
  createTestFilesStore({
    settingsStore: { enablePlugins: true },
    pluginStore: { getContextMenuKeysByType: () => [PLUGIN_KEY] },
    userStore: { encryptionKeys: [{ id: "key-1" }] },
  });

describe("getFilesContextOptions — plugin items vs encrypted files", () => {
  it("offers plugin actions on a regular file", () => {
    const opts = storeWithPlugin().getFilesContextOptions(baseFile());

    expect(opts).toContain(PLUGIN_KEY);
  });

  it("withholds plugin actions from a file in an encrypted room", () => {
    const opts = storeWithPlugin().getFilesContextOptions(encryptedFile());

    expect(opts).not.toContain(PLUGIN_KEY);
    // the encrypted-specific option is still built, so the branch itself ran
    expect(opts).toContain("download-encrypted");
  });

  it("does not ask the plugin store for keys at all when encrypted", () => {
    const getContextMenuKeysByType = vi.fn(() => [PLUGIN_KEY]);
    const store = createTestFilesStore({
      settingsStore: { enablePlugins: true },
      pluginStore: { getContextMenuKeysByType },
      userStore: { encryptionKeys: [{ id: "key-1" }] },
    });

    store.getFilesContextOptions(encryptedFile());

    expect(getContextMenuKeysByType).not.toHaveBeenCalled();
  });

  it("offers plugin actions on a folder outside a private room", () => {
    const opts = storeWithPlugin().getFilesContextOptions(baseFolder());

    expect(opts).toContain(PLUGIN_KEY);
  });

  it("withholds plugin actions from a folder inside a private room", () => {
    const store = createTestFilesStore({
      settingsStore: { enablePlugins: true },
      pluginStore: { getContextMenuKeysByType: () => [PLUGIN_KEY] },
      userStore: { encryptionKeys: [{ id: "key-1" }] },
      treeFoldersStore: { isPrivacyFolder: true },
    });

    expect(store.getFilesContextOptions(baseFolder())).not.toContain(
      PLUGIN_KEY,
    );
  });

  it("withholds plugin actions from a private room itself", () => {
    const room = {
      ...baseFolder(),
      id: 6,
      title: "Room",
      roomType: RoomsType.CustomRoom,
    } as unknown as TItem;
    const privateRoom = { ...room, private: true } as unknown as TItem;

    const ordinary = storeWithPlugin();
    ordinary.dialogsStore = { roomGroups: [] } as never;
    // the gate, not some unrelated room branch, is what removes the key
    expect(ordinary.getFilesContextOptions(room)).toContain(PLUGIN_KEY);

    const store = storeWithPlugin();
    // dialogsStore is attached post-construction in the app; the room branch
    // reads roomGroups off it
    store.dialogsStore = { roomGroups: [] } as never;

    expect(store.getFilesContextOptions(privateRoom)).not.toContain(PLUGIN_KEY);
  });

  it("External link of a private room offered to who manages its links only", () => {
    const privateRoom = (over: object) =>
      ({
        ...baseFolder(),
        id: 6,
        title: "Room",
        roomType: RoomsType.CustomRoom,
        private: true,
        security: { EditAccess: true, CopySharedLink: true },
        ...over,
      }) as unknown as TItem;
    const options = (item: TItem, privateRoomLinks = true) => {
      const store = createTestFilesStore({
        userStore: { encryptionKeys: [{ id: "key-1" }] },
        filesSettingsStore: { privateRoomLinks },
      });
      store.dialogsStore = { roomGroups: [] } as never;
      return store.getFilesContextOptions(item);
    };

    expect(options(privateRoom({}))).toContain("external-link");
    expect(options(privateRoom({}), false)).not.toContain("external-link");
    expect(
      options(privateRoom({ security: { CopySharedLink: true } })),
    ).not.toContain("external-link");
    expect(
      options(privateRoom({ roomType: RoomsType.EditingRoom })),
    ).not.toContain("external-link");
  });

  describe("Link entries of private items are shown to those who manage links", () => {
    const LINK_KEYS = ["copy-shared-link", "manage-links"];
    const options = (item: TItem, privateRoomLinks = true) => {
      const store = createTestFilesStore({
        userStore: { encryptionKeys: [{ id: "key-1" }] },
        filesSettingsStore: { privateRoomLinks },
      });
      store.dialogsStore = { roomGroups: [] } as never;
      return store.getFilesContextOptions(item);
    };
    const managed = (item: TItem, over: object = {}) =>
      ({
        ...item,
        rootFolderType: FolderType.Rooms,
        externalLinksCount: 0,
        ...over,
      }) as unknown as TItem;
    const privateFolder = () =>
      ({ ...baseFolder(), private: true }) as unknown as TItem;

    it("Manager opens the menu of an encrypted file", () => {
      const opts = options(managed(encryptedFile()));
      for (const key of LINK_KEYS) expect(opts).toContain(key);
      expect(opts).not.toContain("link-for-room-members");
    });

    it("Manager opens the menu of a folder in a private room", () => {
      const opts = options(managed(privateFolder()));
      for (const key of LINK_KEYS) expect(opts).toContain(key);
    });

    it("Other member opens the menu", () => {
      const opts = options(
        managed(encryptedFile(), { externalLinksCount: undefined }),
      );
      for (const key of LINK_KEYS) expect(opts).not.toContain(key);
    });

    it("Archived room or links forbidden by the portal", () => {
      const archived = options(
        managed(encryptedFile(), { rootFolderType: FolderType.Archive }),
      );
      const forbidden = options(managed(encryptedFile()), false);
      for (const key of LINK_KEYS) {
        expect(archived).not.toContain(key);
        expect(forbidden).not.toContain(key);
      }
    });
  });

  it("asks the plugin store for a room's keys with its id and room type", () => {
    const getContextMenuKeysByType = vi.fn(() => [PLUGIN_KEY]);
    const store = createTestFilesStore({
      settingsStore: { enablePlugins: true },
      pluginStore: { getContextMenuKeysByType },
      userStore: { encryptionKeys: [{ id: "key-1" }] },
    });
    store.dialogsStore = { roomGroups: [] } as never;

    const room = {
      ...baseFolder(),
      id: 6,
      title: "Room",
      roomType: RoomsType.CustomRoom,
    } as unknown as TItem;

    expect(store.getFilesContextOptions(room)).toContain(PLUGIN_KEY);

    const roomCall = (getContextMenuKeysByType.mock.calls as unknown[][]).find(
      (args) => args[0] === PluginFileType.room,
    );

    expect(roomCall?.[4]).toBe(6);
    expect(roomCall?.[5]).toBe(RoomsType.CustomRoom);
  });

  it("keeps plugin actions out of a form room's contents", () => {
    const store = storeWithPlugin();

    const pdfForm = {
      ...baseFile(),
      id: 7,
      title: "Form.pdf",
      fileExst: ".pdf",
      isForm: true,
      parentRoomType: FolderType.FormRoom,
    } as unknown as TItem;

    const folderInFormRoom = {
      ...baseFolder(),
      id: 8,
      parentRoomType: FolderType.FormRoom,
    } as unknown as TItem;

    expect(store.getFilesContextOptions(pdfForm)).not.toContain(PLUGIN_KEY);
    expect(store.getFilesContextOptions(folderInFormRoom)).not.toContain(
      PLUGIN_KEY,
    );
  });

  it("keeps plugin actions out of items listed inside an opened form room", () => {
    const getContextMenuKeysByType = vi.fn(() => [PLUGIN_KEY]);
    const store = createTestFilesStore({
      settingsStore: { enablePlugins: true },
      pluginStore: { getContextMenuKeysByType },
      userStore: { encryptionKeys: [{ id: "key-1" }] },
      treeFoldersStore: { isFormRoomRoot: true },
    });

    // system folders of a form room carry no parentRoomType of their own
    expect(store.getFilesContextOptions(baseFolder())).not.toContain(
      PLUGIN_KEY,
    );
    expect(store.getFilesContextOptions(baseFile())).not.toContain(PLUGIN_KEY);
    expect(getContextMenuKeysByType).not.toHaveBeenCalled();
  });

  it("still offers plugin actions on a form room itself", () => {
    const formRoom = {
      ...baseFolder(),
      id: 9,
      title: "Form space",
      roomType: RoomsType.FormRoom,
      rootFolderType: FolderType.Forms,
      parentRoomType: FolderType.Forms,
    } as unknown as TItem;

    const store = storeWithPlugin();
    store.dialogsStore = { roomGroups: [] } as never;

    expect(store.getFilesContextOptions(formRoom)).toContain(PLUGIN_KEY);
  });

  it("keeps plugin actions out of an encrypted image or video too", () => {
    const store = createTestFilesStore({
      settingsStore: { enablePlugins: true },
      pluginStore: { getContextMenuKeysByType: () => [PLUGIN_KEY] },
      userStore: { encryptionKeys: [{ id: "key-1" }] },
    });

    const encryptedImage = {
      ...encryptedFile(),
      id: 3,
      title: "Secret.png",
      fileExst: ".png",
      fileType: FileType.Image,
      viewAccessibility: { ImageView: true },
    } as unknown as TItem;

    const encryptedVideo = {
      ...encryptedFile(),
      id: 4,
      title: "Secret.mp4",
      fileExst: ".mp4",
      fileType: FileType.Video,
      viewAccessibility: { MediaView: true },
    } as unknown as TItem;

    expect(store.getFilesContextOptions(encryptedImage)).not.toContain(
      PLUGIN_KEY,
    );
    expect(store.getFilesContextOptions(encryptedVideo)).not.toContain(
      PLUGIN_KEY,
    );
  });
});

describe("getFilesContextOptions — archived private room", () => {
  const archivedPrivateRoomStore = () =>
    createTestFilesStore({
      settingsStore: { enablePlugins: true, aiServicesEnabled: true },
      pluginStore: { getContextMenuKeysByType: () => [PLUGIN_KEY] },
      userStore: { encryptionKeys: [{ id: "key-1" }] },
      treeFoldersStore: { isPrivacyFolder: true },
    });

  it("Folder context menu with a folder plugin installed", () => {
    const folder = {
      ...baseFolder(),
      rootFolderType: FolderType.Archive,
    } as TItem;

    const opts = archivedPrivateRoomStore().getFilesContextOptions(folder);

    expect(opts).not.toContain(PLUGIN_KEY);
    expect(opts).not.toContain("ask-ai");
  });

  it("Encrypted file in an archived private room", () => {
    const file = {
      ...encryptedFile(),
      rootFolderType: FolderType.Archive,
      security: { ...encryptedFile().security, AskAi: true },
    } as TItem;

    const opts = archivedPrivateRoomStore().getFilesContextOptions(file);

    expect(opts).not.toContain(PLUGIN_KEY);
    expect(opts).not.toContain("ask-ai");
    expect(opts).toContain("download-encrypted");
  });
});
