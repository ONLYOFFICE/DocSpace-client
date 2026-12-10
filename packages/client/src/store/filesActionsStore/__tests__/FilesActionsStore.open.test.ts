// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@docspace/shared/api/files", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  markAsRead: vi.fn(() => new Promise<never>(() => {})),
}));

import api from "@docspace/shared/api";
import { markAsRead } from "@docspace/shared/api/files";
import { FileStatus } from "@docspace/shared/enums";
import { createTestFilesActionsStore, t } from "./testHarness";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import {
  listItemOf,
  privateRoomDto,
} from "../../filesStore/__tests__/listItem.fixture";

beforeEach(() => {
  (window as unknown as { DocSpace: unknown }).DocSpace = {
    location: { pathname: "/rooms", search: "", state: {} },
    navigate: vi.fn(),
  };
});

describe("FilesActionsStore — open/leave/owner (batch 16)", () => {
  it("openItemAction is a no-op while a section load is in progress", async () => {
    const openDocEditor = vi.fn();
    const store = createTestFilesActionsStore({
      filesStore: { openDocEditor, setSelection: vi.fn(), categoryType: 0 },
      clientLoadingStore: { isLoading: true },
    });
    await store.openItemAction({
      id: 1,
      fileExst: ".docx",
      isFolder: false,
      viewUrl: "http://x/1",
      security: {},
    } as never);
    expect(openDocEditor).not.toHaveBeenCalled();
  });

  it("deleteRooms routes into the room-delete confirmation flow", () => {
    const setDeleteDialogVisible = vi.fn();
    const store = createTestFilesActionsStore({
      filesStore: { selection: [{ id: 1 }, { id: 2 }] },
      filesSettingsStore: { confirmDelete: true },
      dialogsStore: {
        setDeleteDialogVisible,
        setIsRoomDelete: vi.fn(),
        setIsFolderActions: vi.fn(),
        setRemoveItem: vi.fn(),
      },
    });
    store.deleteRooms(t);
    expect(setDeleteDialogVisible).toHaveBeenCalledWith(true);
  });

  it("onLeaveRoom updates the room member role via API", () => {
    const spy = vi
      .spyOn(api.rooms, "updateRoomMemberRole")
      .mockResolvedValue({} as never);
    const store = createTestFilesActionsStore({
      filesStore: {
        selection: [{ id: 5 }],
        bufferSelection: null,
        setSelected: vi.fn(),
        removeFiles: vi.fn(),
      },
      userStore: { user: { id: "u1", isOwner: false, isAdmin: false } },
    });
    store.onLeaveRoom(t);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("changeRoomOwner sets the new file owner via API", () => {
    const spy = vi
      .spyOn(api.files, "setFileOwner")
      .mockResolvedValue([{}] as never);
    const store = createTestFilesActionsStore({
      filesStore: {
        selection: [{ id: 9 }],
        bufferSelection: null,
        setSelected: vi.fn(),
        setFolder: vi.fn(),
      },
      selectedFolderStore: {
        isRootFolder: false,
        id: 9,
        setCreatedBy: vi.fn(),
        setInRoom: vi.fn(),
        setSecurity: vi.fn(),
        setAccess: vi.fn(),
      },
    });
    store.changeRoomOwner(t, "user-2");
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});

// Bug 82885: a plugin registered for an extension takes over the plain click
// on a file, so this path hands the file to the plugin without any menu. For an
// encrypted file the plugin can only ship ciphertext to a third party, and the
// file must open normally instead.
describe("FilesActionsStore — a private room opened from the list", () => {
  it("Room clicked in the section", async () => {
    const store = createTestFilesActionsStore({
      filesStore: {
        isPrivateRoomsSectionAvailable: true,
        setSelection: vi.fn(),
        categoryType: 0,
      },
    });
    const room = listItemOf(privateRoomDto({ id: 14 }));

    await store.openItemAction(room as never, t);

    const navigate = (
      window as unknown as { DocSpace: { navigate: ReturnType<typeof vi.fn> } }
    ).DocSpace.navigate;
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate.mock.calls[0][0]).toMatch(/^\/encrypted-rooms\/14\/filter\?/);
  });
});

describe("FilesActionsStore — plugin file items vs encrypted files", () => {
  const docx = (encrypted: boolean) =>
    ({
      id: 1,
      fileExst: ".docx",
      isFolder: false,
      viewUrl: "http://x/1",
      webUrl: "",
      security: { Download: true },
      viewAccessibility: { WebEdit: true },
      ...(encrypted ? { encrypted: true } : {}),
    }) as never;

  const setup = (onClick: () => void, openDocEditor: () => void) =>
    createTestFilesActionsStore({
      settingsStore: {
        enablePlugins: true,
        currentDeviceType: "desktop",
        isFrame: false,
      },
      pluginStore: {
        fileItemsList: [{ key: ".docx", value: { onClick } }],
      },
      filesStore: { openDocEditor, setSelection: vi.fn(), categoryType: 0 },
    });

  it("hands a regular file to the plugin registered for its extension", async () => {
    const onClick = vi.fn();
    const openDocEditor = vi.fn();

    await setup(onClick, openDocEditor).openItemAction(docx(false), t);

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(openDocEditor).not.toHaveBeenCalled();
  });

  it("skips the plugin for an encrypted file and opens the editor instead", async () => {
    const onClick = vi.fn();
    const openDocEditor = vi.fn();

    await setup(onClick, openDocEditor).openItemAction(docx(true), t);

    expect(onClick).not.toHaveBeenCalled();
    expect(openDocEditor).toHaveBeenCalledTimes(1);
  });
});

describe("FilesActionsStore — opening a file marked as new (bug 83454)", () => {
  it("opens the editor without waiting for mark-as-read to finish", async () => {
    const openDocEditor = vi.fn();
    const store = createTestFilesActionsStore({
      filesStore: { openDocEditor, setSelection: vi.fn(), categoryType: 0 },
    });
    await store.openItemAction(
      {
        id: 3,
        fileExst: ".docx",
        isFolder: false,
        viewUrl: "http://x/3",
        webUrl: "",
        fileStatus: FileStatus.IsNew,
        security: { Download: true },
        viewAccessibility: { WebEdit: true },
      } as never,
      t,
    );

    expect(vi.mocked(markAsRead)).toHaveBeenCalledTimes(1);
    expect(openDocEditor).toHaveBeenCalledTimes(1);
  });
});

// Bug 82880: formats that need conversion before opening (ODS, ODT, PAGES)
// were handed to the editor anyway, which fails on the encrypted bytes with a
// generic "error opening file". Conversion runs on the server and cannot be
// applied to an encrypted file, so the open path has to say so instead.
describe("FilesActionsStore — opening a file that needs conversion", () => {
  const odt = (encrypted: boolean) =>
    ({
      id: 1,
      fileExst: ".odt",
      isFolder: false,
      viewUrl: "http://x/1",
      webUrl: "",
      ...(encrypted ? { encrypted: true } : {}),
      security: { Download: true, Convert: true },
      viewAccessibility: { MustConvert: true, WebEdit: true },
    }) as never;

  const setup = () => {
    const openDocEditor = vi.fn();
    const setConvertDialogVisible = vi.fn();
    const store = createTestFilesActionsStore({
      filesStore: { openDocEditor, setSelection: vi.fn(), categoryType: 0 },
      dialogsStore: {
        setConvertItem: vi.fn(),
        setConvertDialogData: vi.fn(),
        setConvertDialogVisible,
      },
    });
    return { store, openDocEditor, setConvertDialogVisible };
  };

  it("Legacy format in a private room", async () => {
    const { store, openDocEditor, setConvertDialogVisible } = setup();

    await store.openItemAction(odt(true), t);

    expect(toastr.info).toHaveBeenCalledWith(
      "Common:PrivateRoomConvertNotSupported",
    );
    expect(openDocEditor).not.toHaveBeenCalled();
    expect(setConvertDialogVisible).not.toHaveBeenCalled();
  });

  it("still offers conversion for the same format outside a private room", async () => {
    const { store, openDocEditor, setConvertDialogVisible } = setup();

    await store.openItemAction(odt(false), t);

    expect(setConvertDialogVisible).toHaveBeenCalledWith(true);
    expect(openDocEditor).not.toHaveBeenCalled();
  });

  it("Format outside the list that needs no conversion", async () => {
    const { store, openDocEditor, setConvertDialogVisible } = setup();

    await store.openItemAction(
      {
        id: 3,
        fileExst: ".docxf",
        isFolder: false,
        viewUrl: "http://x/3",
        webUrl: "",
        encrypted: true,
        security: { Download: true },
        viewAccessibility: { WebEdit: true },
      } as never,
      t,
    );

    expect(toastr.info).toHaveBeenCalledWith(
      "Common:PrivateRoomFormatNotSupported",
    );
    expect(openDocEditor).not.toHaveBeenCalled();
    expect(setConvertDialogVisible).not.toHaveBeenCalled();
  });

  it("Format of the list", async () => {
    const { store, openDocEditor } = setup();

    await store.openItemAction(
      {
        id: 2,
        fileExst: ".docx",
        isFolder: false,
        viewUrl: "http://x/2",
        webUrl: "",
        encrypted: true,
        security: { Download: true },
        viewAccessibility: { WebEdit: true },
      } as never,
      t,
    );

    expect(openDocEditor).toHaveBeenCalledTimes(1);
  });
});
