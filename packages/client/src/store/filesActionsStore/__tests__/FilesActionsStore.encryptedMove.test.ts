// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@docspace/shared/services/encryption/secret-storage", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  requireUnlock: vi.fn(async () => ({ publicKey: "pk", privateKey: "sk" })),
}));

vi.mock("@docspace/shared/services/private-room/encrypted-copy", async (io) => {
  const { KeyReplacedError, NoAccessError } = await import(
    "@docspace/shared/services/encryption/errors"
  );
  const { OrganizationKeyNotTrustedError } = await import(
    "@docspace/shared/services/encryption/recovery-key-sender"
  );
  return {
    ...((await io()) as Record<string, unknown>),
    decryptEncryptedItemToFile: vi.fn(
      async (item: { id: number; title: string }) => {
        if (item.id === 2) throw new Error("bad key");
        if (item.id === 3) throw new NoAccessError("user-1");
        if (item.id === 4) throw new KeyReplacedError();
        if (item.id === 5) throw new OrganizationKeyNotTrustedError();
        return new File(["plain"], item.title, { type: "text/plain" });
      },
    ),
  };
});

vi.mock("@docspace/shared/services/private-room/encrypted-name-clash", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  listDecryptedFileNames: vi.fn(async () => []),
}));

vi.mock("@docspace/shared/api/files", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getFolderPath: vi.fn(),
  // File 3 is not wrapped for user-1; file 4 is wrapped for a key user-1 no longer holds.
  getFileEncryptionAccess: vi.fn(async (fileId: number) => ({
    userKeys: [{ id: "k1" }],
    fileKeys:
      fileId === 3
        ? []
        : [{ userId: "user-1", publicKeyId: fileId === 4 ? "k0" : "k1" }],
  })),
}));

import { createTestFilesActionsStore } from "./testHarness";

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import {
  getFileEncryptionAccess,
  getFolderPath,
} from "@docspace/shared/api/files";
import { FolderType, RoomsType } from "@docspace/shared/enums";
import { requireUnlock } from "@docspace/shared/services/encryption/secret-storage";
import { decryptEncryptedItemToFile } from "@docspace/shared/services/private-room/encrypted-copy";
import {
  listDecryptedFileNames,
  resolveNameClashes,
} from "@docspace/shared/services/private-room/encrypted-name-clash";

declare function allowConsoleError(matcher: RegExp | string): void;

type TTagged = File & {
  parentFolderId?: number | string;
  uploadContext?: { isPrivate: boolean; moveSource?: unknown };
};

const ok = { id: 1, title: "ok.docx", fileExst: ".docx", encrypted: true };
const broken = { id: 2, title: "broken.docx", fileExst: ".docx", encrypted: true };
const unwrapped = { id: 3, title: "new.docx", fileExst: ".docx", encrypted: true };

const issued = { id: 5, title: "issued.docx", fileExst: ".docx", encrypted: true };
const replaced = { id: 4, title: "old.docx", fileExst: ".docx", encrypted: true };

const setup = () => {
  const startUpload = vi.fn();
  const store = createTestFilesActionsStore({
    userStore: { user: { id: "user-1" }, encryptionKeys: [{ id: "k1" }] },
    selectedFolderStore: {
      rootFolderId: 10,
      navigationPath: [{ id: 7, isRoom: true }],
    },
    uploadDataStore: { startUpload },
  });
  const uploaded = () =>
    (startUpload.mock.calls[0]?.[0] ?? []) as TTagged[];
  return { store, startUpload, uploaded };
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("FilesActionsStore - encrypted files moved out of a private room", () => {
  it("Move out of the room: each decrypted copy carries its source for deletion", async () => {
    const { store, uploaded } = setup();

    await store.copyEncryptedFilesToFolder([ok] as never, 5, {
      private: false,
      rootFolderId: 20,
      rootFolderType: FolderType.USER,
      deleteSourceOnSuccess: true,
    });

    expect(uploaded()).toHaveLength(1);
    expect(uploaded()[0].parentFolderId).toBe(5);
    expect(uploaded()[0].uploadContext?.moveSource).toEqual({
      fileId: 1,
      title: "ok.docx",
    });
  });

  it("Move with a failed copy: the failed source is not tagged and is named", async () => {
    allowConsoleError(/client copy failed/);
    const { store, uploaded } = setup();

    await store.copyEncryptedFilesToFolder([ok, broken] as never, 5, {
      private: false,
      rootFolderId: 20,
      rootFolderType: FolderType.USER,
      deleteSourceOnSuccess: true,
    });

    expect(uploaded().map((f) => f.name)).toEqual(["ok.docx"]);
    expect(toastr.error).toHaveBeenCalledWith(
      "Common:EncryptedMovePartialFailure",
    );
  });

  // Spec: private-rooms/file-operations, "A file the organization issued says why it does not open"
  it.each([
    [false, "Common:EncryptedCopyFailed"],
    [true, "Common:EncryptedMovePartialFailure"],
  ])("Key not confirmed: move %s", async (deleteSourceOnSuccess, title) => {
    allowConsoleError(/client copy failed/);
    const { store, startUpload } = setup();
    const target = {
      private: false,
      rootFolderId: 20,
      rootFolderType: FolderType.USER,
      deleteSourceOnSuccess,
    };

    await store.copyEncryptedFilesToFolder([issued] as never, 5, target);

    expect(toastr.error).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledWith(
      "Common:EncryptedFileIssuedUnconfirmedHint",
      title,
    );
    expect(startUpload).not.toHaveBeenCalled();

    vi.mocked(toastr.error).mockClear();
    await store.copyEncryptedFilesToFolder([ok, issued] as never, 5, target);
    expect(toastr.error).toHaveBeenCalledWith(title);
  });

  it("Copy to My documents: decrypted copies carry no source to delete", async () => {
    allowConsoleError(/client copy failed/);
    const { store, uploaded } = setup();

    await store.copyEncryptedFilesToFolder([ok, broken] as never, 5, {
      private: false,
      rootFolderId: 20,
      rootFolderType: FolderType.USER,
    });

    expect(uploaded()[0].uploadContext?.moveSource).toBeUndefined();
    expect(toastr.error).toHaveBeenCalledWith("Common:EncryptedCopyFailed");
  });

  it.each([
    ["copies", false],
    ["moves out", true],
  ])("Key holder without a wrap: the user %s the only file", async (_, deleteSourceOnSuccess) => {
    allowConsoleError(/client copy failed/);
    const { store, startUpload } = setup();

    await store.copyEncryptedFilesToFolder([unwrapped] as never, 5, {
      private: false,
      rootFolderId: 20,
      rootFolderType: FolderType.USER,
      deleteSourceOnSuccess,
    });

    expect(startUpload).not.toHaveBeenCalled();
    expect(toastr.error).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledWith("Common:EncryptedFileNoAccessYet");
  });

  it("Key locked: one file wrapped for a previous key is reported once the key is unlocked", async () => {
    allowConsoleError(/client copy failed/);
    const { store, startUpload } = setup();

    await store.copyEncryptedFilesToFolder([replaced] as never, 5, {
      private: false,
      rootFolderId: 20,
      rootFolderType: FolderType.USER,
      deleteSourceOnSuccess: true,
    });

    expect(requireUnlock).toHaveBeenCalled();
    expect(startUpload).not.toHaveBeenCalled();
    expect(toastr.error).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledWith("Common:EncryptedFileKeyReplaced");
  });

  it("One file of several: the other file is copied and the one wrapped for a previous key is named", async () => {
    allowConsoleError(/client copy failed/);
    const { store, uploaded } = setup();

    await store.copyEncryptedFilesToFolder([ok, replaced] as never, 5, {
      private: false,
      rootFolderId: 20,
      rootFolderType: FolderType.USER,
    });

    expect(uploaded().map((f) => f.name)).toEqual(["ok.docx"]);
    expect(toastr.error).toHaveBeenCalledWith("Common:EncryptedCopyFailed");
  });

  it("Copy of one file without a wrap while the key is locked", async () => {
    const { store, startUpload } = setup();

    await store.copyEncryptedFilesToFolder([unwrapped] as never, 5, {
      private: false,
      rootFolderId: 20,
      rootFolderType: FolderType.USER,
      deleteSourceOnSuccess: true,
    });

    expect(requireUnlock).not.toHaveBeenCalled();
    expect(decryptEncryptedItemToFile).not.toHaveBeenCalled();
    expect(startUpload).not.toHaveBeenCalled();
    expect(toastr.error).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledWith("Common:EncryptedFileNoAccessYet");
  });

  it("Access of the only file cannot be read", async () => {
    allowConsoleError(/copy access not read/);
    vi.mocked(getFileEncryptionAccess).mockRejectedValueOnce(new Error("500"));
    const { store, startUpload } = setup();

    await store.copyEncryptedFilesToFolder([ok] as never, 5, {
      private: false,
      rootFolderId: 20,
      rootFolderType: FolderType.USER,
    });

    expect(requireUnlock).not.toHaveBeenCalled();
    expect(startUpload).not.toHaveBeenCalled();
    expect(toastr.error).toHaveBeenCalledWith("Common:EncryptedCopyFailed");
  });

  it("One file of several without a wrap", async () => {
    allowConsoleError(/client copy failed/);
    const { store, uploaded } = setup();

    await store.copyEncryptedFilesToFolder([ok, unwrapped] as never, 5, {
      private: false,
      rootFolderId: 20,
      rootFolderType: FolderType.USER,
    });

    expect(uploaded().map((f) => f.name)).toEqual(["ok.docx"]);
    expect(toastr.error).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledWith("Common:EncryptedCopyFailed");
  });

  it.each([
    ["copy", false],
    ["move", true],
  ])("Unlock declined on a %s out of a private room", async (_, deleteSourceOnSuccess) => {
    vi.mocked(requireUnlock).mockResolvedValueOnce(null as never);
    const { store, startUpload } = setup();

    await store.copyEncryptedFilesToFolder([ok] as never, 5, {
      private: false,
      rootFolderId: 20,
      rootFolderType: FolderType.USER,
      deleteSourceOnSuccess,
    });

    expect(startUpload).not.toHaveBeenCalled();
    expect(toastr.error).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledWith("Common:EncryptionLockedCopy");
  });
});

describe("FilesActionsStore - encrypted files copied into another private room", () => {
  const SOURCE_ROOM = 7;
  const DEST_ROOM = 8;
  const DEST_FOLDER = 80;

  /** A GET folder/{id}/path answer: the section root, the room, the folder. */
  const pathTo = (
    roomId: number,
    isPrivate: boolean,
    roomType = RoomsType.CustomRoom,
  ) =>
    [
      { id: 10, title: "Rooms", private: false },
      { id: roomId, title: "Room", roomType, private: isPrivate },
      { id: DEST_FOLDER, title: "Folder", private: false },
    ] as never;

  const roomTarget = (roomId: number) => ({
    folderId: roomId,
    isPrivate: true,
    roomType: RoomsType.CustomRoom,
    encryptionRoomId: roomId,
  });

  const setupFrom = (
    source: "active" | "archived",
    openTarget = roomTarget(SOURCE_ROOM),
  ) => {
    const startUpload = vi.fn();
    const store = createTestFilesActionsStore({
      userStore: { user: { id: "user-1" }, encryptionKeys: [{ id: "k1" }] },
      selectedFolderStore: {
        id: SOURCE_ROOM,
        isRoom: true,
        rootFolderId: source === "active" ? 10 : 30,
        rootFolderType:
          source === "active" ? FolderType.Rooms : FolderType.Archive,
        navigationPath: [],
      },
      uploadDataStore: { startUpload, resolveOpenFolderTarget: () => openTarget },
    });
    const uploaded = () =>
      (startUpload.mock.calls[0]?.[0] ?? []) as TTagged[];
    const target = () => startUpload.mock.calls[0]?.[1];
    return { store, startUpload, uploaded, target };
  };

  const copyToDest = (store: ReturnType<typeof setupFrom>["store"]) =>
    store.copyEncryptedFilesToFolder([ok] as never, DEST_FOLDER, {
      private: true,
      rootFolderId: 10,
      rootFolderType: FolderType.Rooms,
      sourceRoomId: SOURCE_ROOM,
    });

  it("Copy to another private room", async () => {
    vi.mocked(getFolderPath).mockResolvedValue(pathTo(DEST_ROOM, true));
    const { store, uploaded, target } = setupFrom("active");

    await copyToDest(store);

    expect(vi.mocked(getFolderPath).mock.calls).toEqual([[DEST_FOLDER]]);
    expect(target()).toEqual({
      ...roomTarget(DEST_ROOM),
      folderId: DEST_FOLDER,
    });
    expect(uploaded().map((f) => f.name)).toEqual(["ok.docx"]);
    expect(uploaded()[0].uploadContext).toEqual({
      roomType: RoomsType.CustomRoom,
      isPrivate: true,
    });
  });

  it("Copy into a private room with another room type", async () => {
    vi.mocked(getFolderPath).mockResolvedValue(
      pathTo(DEST_ROOM, true, RoomsType.PublicRoom),
    );
    const { store, uploaded, target } = setupFrom("active");

    await copyToDest(store);

    expect(target()).toEqual({
      ...roomTarget(DEST_ROOM),
      folderId: DEST_FOLDER,
      roomType: RoomsType.PublicRoom,
    });
    expect(uploaded()[0].uploadContext).toEqual({
      roomType: RoomsType.PublicRoom,
      isPrivate: true,
    });
  });

  it("Copy from an archived private room", async () => {
    vi.mocked(getFolderPath).mockResolvedValue(pathTo(DEST_ROOM, true));
    const { store, uploaded, target } = setupFrom("archived");

    await copyToDest(store);

    expect(target()).toMatchObject({ isPrivate: true });
    expect(uploaded()).toHaveLength(1);
    expect(uploaded()[0].uploadContext?.isPrivate).toBe(true);
  });

  it("Key wrapped for the destination room", async () => {
    vi.mocked(getFolderPath).mockResolvedValue(pathTo(DEST_ROOM, true));
    const { store, target } = setupFrom("active");

    await copyToDest(store);

    expect(target().encryptionRoomId).toBe(DEST_ROOM);
    expect(target().encryptionRoomId).not.toBe(SOURCE_ROOM);
  });

  it("Destination room cannot be resolved", async () => {
    allowConsoleError(/copy destination not resolved/);
    vi.mocked(getFolderPath).mockRejectedValueOnce(new Error("403"));
    const { store, startUpload } = setupFrom("active");

    await copyToDest(store);

    expect(toastr.error).toHaveBeenCalledWith("Common:EncryptedCopyFailed");
    expect(requireUnlock).not.toHaveBeenCalled();
    expect(decryptEncryptedItemToFile).not.toHaveBeenCalled();
    expect(startUpload).not.toHaveBeenCalled();
  });

  it("Identity locked", async () => {
    vi.mocked(getFolderPath).mockResolvedValue(pathTo(DEST_ROOM, true));
    vi.mocked(requireUnlock).mockResolvedValueOnce(null as never);
    const { store, startUpload } = setupFrom("active");

    await copyToDest(store);

    expect(decryptEncryptedItemToFile).not.toHaveBeenCalled();
    expect(startUpload).not.toHaveBeenCalled();
    expect(toastr.error).toHaveBeenCalledWith("Common:EncryptionLockedCopy");
  });

  it("Unlock declined on a duplicate", async () => {
    vi.mocked(getFolderPath).mockResolvedValue(pathTo(SOURCE_ROOM, true));
    vi.mocked(requireUnlock).mockResolvedValueOnce(null as never);
    const { store, startUpload } = setupFrom("active");

    await store.duplicateEncryptedFile({ ...ok, folderId: SOURCE_ROOM } as never);

    expect(decryptEncryptedItemToFile).not.toHaveBeenCalled();
    expect(startUpload).not.toHaveBeenCalled();
    expect(toastr.error).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledWith("Common:EncryptionLockedCopy");
  });

  it("never uploads into a private folder whose room is not known", async () => {
    const { store, startUpload } = setupFrom("active", {
      ...roomTarget(SOURCE_ROOM),
      encryptionRoomId: null as never,
    });

    await store.copyEncryptedFilesToFolder([ok] as never, SOURCE_ROOM, {
      private: true,
    });

    expect(toastr.error).toHaveBeenCalledWith("Common:EncryptedCopyFailed");
    expect(startUpload).not.toHaveBeenCalled();
  });

  it("Same-room copy: a copy into the open room keeps its room and gets a suffix", async () => {
    const { store, uploaded, target } = setupFrom("active");

    await store.copyEncryptedFilesToFolder([ok] as never, SOURCE_ROOM, {
      private: true,
      sourceRoomId: SOURCE_ROOM,
    });

    expect(getFolderPath).not.toHaveBeenCalled();
    expect(target()).toEqual(roomTarget(SOURCE_ROOM));
    expect(uploaded()[0].name).not.toBe("ok.docx");
    expect(uploaded()[0].name).toMatch(/^ok.*\.docx$/);
  });

  it("Copy of a name that already has a copy", async () => {
    const existing = ["Report.docx", "Report (1).docx"];
    vi.mocked(listDecryptedFileNames).mockResolvedValueOnce(existing);
    const { store, uploaded } = setupFrom("active");

    await store.copyEncryptedFilesToFolder(
      [{ ...ok, title: "Report.docx" }] as never,
      SOURCE_ROOM,
      { private: true, sourceRoomId: SOURCE_ROOM },
    );

    expect(vi.mocked(listDecryptedFileNames).mock.calls).toEqual([
      [SOURCE_ROOM, SOURCE_ROOM, "user-1", { publicKey: "pk", privateKey: "sk" }],
    ]);
    expect(uploaded().map((f) => f.name)).toEqual(["Report (2).docx"]);
    expect(
      resolveNameClashes([{ item: 0, name: uploaded()[0].name }], existing),
    ).toEqual([]);
  });
});
