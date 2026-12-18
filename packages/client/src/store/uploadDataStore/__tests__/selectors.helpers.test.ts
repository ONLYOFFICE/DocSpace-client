// (c) Copyright Ascensio System SIA 2009-2026
//
// This program is a free software product.
// You can redistribute it and/or modify it under the terms
// of the GNU Affero General Public License (AGPL) version 3 as published by the Free Software
// Foundation. In accordance with Section 7(a) of the GNU AGPL its Section 15 shall be amended
// to the effect that Ascensio System SIA expressly excludes the warranty of non-infringement of
// any third-party rights.
//
// This program is distributed WITHOUT ANY WARRANTY, without even the implied warranty
// of MERCHANTABILITY or FITNESS FOR A PARTICULAR  PURPOSE. For details, see
// the GNU AGPL at: http://www.gnu.org/licenses/agpl-3.0.html
//
// You can contact Ascensio System SIA at Lubanas st. 125a-25, Riga, Latvia, EU, LV-1021.
//
// The  interactive user interfaces in modified source and object code versions of the Program must
// display Appropriate Legal Notices, as required under Section 5 of the GNU AGPL version 3.
//
// Pursuant to Section 7(b) of the License you must retain the original Product logo when
// distributing the program. Pursuant to Section 7(e) we decline to grant you any rights under
// trademark law for use of our trademarks.
//
// All the Product's GUI elements, including illustrations and icon sets, as well as technical writing
// content are licensed under the terms of the Creative Commons Attribution-ShareAlike 4.0
// International. See the License terms at http://creativecommons.org/licenses/by-sa/4.0/legalcode

import { describe, it, expect, beforeEach } from "vitest";
import { RoomsType } from "@docspace/shared/enums";

import {
  createTestUploadDataStore,
  installWindowGlobals,
  makeBrowserFile,
  makePrivateUploadTarget,
  makeUploadFile,
} from "./testHarness";

import {
  getActiveUploadCountForRoomImpl,
  getConversationPercentImpl,
  getFilesPercentImpl,
  getNewPercentImpl,
  getUploadedFileImpl,
  getUserEncryptionKeysImpl,
  shouldEncryptCurrentUploadImpl,
  willEncryptItemImpl,
} from "../selectors.helpers";

beforeEach(() => {
  installWindowGlobals();
});

describe("getNewPercentImpl", () => {
  it("sums files preceding indexOfFile plus the current uploaded size", () => {
    const deps = {
      files: [
        makeUploadFile({ file: makeBrowserFile("a.docx", 1000) }),
        makeUploadFile({ file: makeBrowserFile("b.docx", 1000) }),
        makeUploadFile({ file: makeBrowserFile("c.docx", 2000) }),
      ],
      uploaded: false,
    };

    expect(getNewPercentImpl(500, 1, deps)).toBe(37.5);
    expect(getNewPercentImpl(500, 0, deps)).toBe(12.5);
    expect(getNewPercentImpl(2000, 2, deps)).toBe(100);
  });

  it("counts canceled files' sizes in both the total and the preceding sum", () => {
    const deps = {
      files: [
        makeUploadFile({ file: makeBrowserFile("a.docx", 1000) }),
        makeUploadFile({
          file: makeBrowserFile("b.docx", 1000),
          cancel: true,
        }),
      ],
      uploaded: false,
    };

    expect(getNewPercentImpl(500, 0, deps)).toBe(25);
  });

  it("divides by a zero total when the queue is already marked uploaded", () => {
    const deps = {
      files: [makeUploadFile({ file: makeBrowserFile("a.docx", 1000) })],
      uploaded: true,
    };

    expect(getNewPercentImpl(500, 1, deps)).toBe(Infinity);
    expect(Number.isNaN(getNewPercentImpl(0, 0, deps))).toBe(true);
  });
});

describe("getFilesPercentImpl", () => {
  it("returns the average percent across uploadedFilesHistory", () => {
    expect(
      getFilesPercentImpl({
        uploadedFilesHistory: [
          makeUploadFile({ percent: 50 }),
          makeUploadFile({ percent: 100 }),
        ],
      }),
    ).toBe(75);
  });

  it("returns NaN for an empty history (unguarded 0 / 0)", () => {
    expect(
      Number.isNaN(getFilesPercentImpl({ uploadedFilesHistory: [] })),
    ).toBe(true);
  });
});

describe("getConversationPercentImpl", () => {
  it("returns the ratio of fileIndex to the number of files needing conversion", () => {
    const deps = {
      files: [
        makeUploadFile({ needConvert: true }),
        makeUploadFile({ needConvert: true }),
        makeUploadFile({ needConvert: false }),
      ],
    };

    expect(getConversationPercentImpl(0, deps)).toBe(0);
    expect(getConversationPercentImpl(1, deps)).toBe(50);
    expect(getConversationPercentImpl(2, deps)).toBe(100);
  });

  it("divides by zero when no file needs conversion", () => {
    const deps = { files: [makeUploadFile({ needConvert: false })] };

    expect(Number.isNaN(getConversationPercentImpl(0, deps))).toBe(true);
    expect(getConversationPercentImpl(1, deps)).toBe(Infinity);
  });
});

describe("getActiveUploadCountForRoomImpl", () => {
  it("counts only in-flight, non-canceled, non-errored uploads for the room", () => {
    const deps = {
      files: [
        makeUploadFile({ toFolderId: 42, action: "upload" }),
        makeUploadFile({ toFolderId: 42, action: "upload", cancel: true }),
        makeUploadFile({ toFolderId: 42, action: "upload", error: "x" }),
        makeUploadFile({ toFolderId: 42, action: "uploaded" }),
        makeUploadFile({ toFolderId: 43, action: "upload" }),
      ],
    };

    expect(getActiveUploadCountForRoomImpl(42, deps)).toBe(1);
    expect(getActiveUploadCountForRoomImpl(43, deps)).toBe(1);
    expect(getActiveUploadCountForRoomImpl(999, deps)).toBe(0);
  });

  it("Uploads into a subfolder: an upload into a folder inside the room counts for the room it was queued in", () => {
    const deps = {
      files: [
        makeUploadFile({ toFolderId: 55, encryptionRoomId: 42, action: "upload" }),
        makeUploadFile({ toFolderId: 77, encryptionRoomId: 43, action: "upload" }),
      ],
    };

    expect(getActiveUploadCountForRoomImpl(42, deps)).toBe(1);
    expect(getActiveUploadCountForRoomImpl(55, deps)).toBe(0);
  });

  it("matches room ids across string/number forms and returns 0 for null", () => {
    const deps = {
      files: [
        makeUploadFile({ toFolderId: 42, action: "upload" }),
        makeUploadFile({ toFolderId: "42", action: "upload" }),
      ],
    };

    expect(getActiveUploadCountForRoomImpl(42, deps)).toBe(2);
    expect(getActiveUploadCountForRoomImpl("42", deps)).toBe(2);
    expect(getActiveUploadCountForRoomImpl(null, deps)).toBe(0);
    expect(getActiveUploadCountForRoomImpl(undefined, deps)).toBe(0);
  });
});

describe("getUploadedFileImpl", () => {
  it("returns every file whose uniqueId matches, and [] when nothing matches", () => {
    const fileA = makeUploadFile({ uniqueId: "dup" });
    const fileB = makeUploadFile({ uniqueId: "dup" });
    const fileC = makeUploadFile({ uniqueId: "other" });
    const deps = { files: [fileA, fileB, fileC] };

    expect(getUploadedFileImpl("dup", deps)).toEqual([fileA, fileB]);
    expect(getUploadedFileImpl("missing", deps)).toEqual([]);
  });
});

describe("getUserEncryptionKeysImpl", () => {
  it("returns all-null when the user has no encryption keys", () => {
    const { store } = createTestUploadDataStore();

    expect(getUserEncryptionKeysImpl(store)).toEqual({
      publicKey: null,
      userId: null,
      publicKeyId: null,
    });
  });

  it("resolves the user's only key", () => {
    const { store } = createTestUploadDataStore({
      userStore: {
        encryptionKeys: [{ id: "key-1", publicKey: "pk-base64-1" }],
      },
    });

    expect(getUserEncryptionKeysImpl(store)).toEqual({
      publicKey: "pk-base64-1",
      userId: "user-1",
      publicKeyId: "key-1",
    });
  });

  it("Own key with leftover envelopes: resolves to the key with the newer date", () => {
    const { store } = createTestUploadDataStore({
      userStore: {
        encryptionKeys: [
          { id: "key-new", publicKey: "pk-new", date: "2026-10-01T00:00:00" },
          { id: "key-old", publicKey: "pk-old", date: "2026-01-01T00:00:00" },
        ],
      },
    });

    expect(getUserEncryptionKeysImpl(store)).toEqual({
      publicKey: "pk-new",
      userId: "user-1",
      publicKeyId: "key-new",
    });
  });

  it("List names another pair first: the pair of the unlocked key", () => {
    const unlocked = new Uint8Array(32).fill(3);
    const unlockedB64 = btoa(String.fromCharCode(...unlocked));
    const { store } = createTestUploadDataStore({
      userStore: {
        encryptionKeys: [
          { id: "key-new", publicKey: btoa(String.fromCharCode(...new Uint8Array(32).fill(1))), date: "2026-10-01T00:00:00" },
          { id: "key-unlocked", publicKey: unlockedB64, date: "2026-01-01T00:00:00" },
        ],
      },
    });

    expect(getUserEncryptionKeysImpl(store, unlocked)).toEqual({
      publicKey: unlockedB64,
      userId: "user-1",
      publicKeyId: "key-unlocked",
    });
  });

  it("Unlocked pair not in the list: no key", () => {
    const { store } = createTestUploadDataStore({
      userStore: {
        encryptionKeys: [
          { id: "key-1", publicKey: btoa(String.fromCharCode(...new Uint8Array(32).fill(1))) },
        ],
      },
    });

    expect(getUserEncryptionKeysImpl(store, new Uint8Array(32).fill(3))).toEqual({
      publicKey: null,
      userId: null,
      publicKeyId: null,
    });
  });
});

describe("shouldEncryptCurrentUploadImpl", () => {
  it("is false by default (no room type, no privacy folder, no keys)", () => {
    const { store } = createTestUploadDataStore();

    expect(shouldEncryptCurrentUploadImpl(store)).toBe(false);
  });

  it("is true in a privacy folder once the user has an active key", () => {
    const { store } = createTestUploadDataStore({
      treeFoldersStore: { isPrivacyFolder: true },
      userStore: {
        encryptionKeys: [{ id: "key-1", publicKey: "pk-base64-1" }],
      },
    });

    expect(shouldEncryptCurrentUploadImpl(store)).toBe(true);
  });

  it("is false for an encryptable room type when the folder is not private", () => {
    const { store } = createTestUploadDataStore({
      selectedFolderStore: { roomType: RoomsType.CustomRoom },
      userStore: {
        encryptionKeys: [{ id: "key-1", publicKey: "pk-base64-1" }],
      },
    });

    expect(shouldEncryptCurrentUploadImpl(store)).toBe(false);
  });
});

describe("willEncryptItemImpl", () => {
  const keyedUserStore = {
    encryptionKeys: [{ id: "key-1", publicKey: "pk-base64-1" }],
  };

  it("is false for null/undefined items", () => {
    const { store } = createTestUploadDataStore({
      treeFoldersStore: { isPrivacyFolder: true },
      userStore: keyedUserStore,
    });

    expect(willEncryptItemImpl(store, null)).toBe(false);
    expect(willEncryptItemImpl(store, undefined)).toBe(false);
  });

  it("is true for a plain item fixed for a private room with keys available", () => {
    const { store } = createTestUploadDataStore({ userStore: keyedUserStore });

    expect(
      willEncryptItemImpl(
        store,
        makeUploadFile({ target: makePrivateUploadTarget() }),
      ),
    ).toBe(true);
  });

  it("is false for an item fixed outside private rooms, even in a privacy folder", () => {
    const { store } = createTestUploadDataStore({
      treeFoldersStore: { isPrivacyFolder: true },
      userStore: keyedUserStore,
    });

    expect(willEncryptItemImpl(store, makeUploadFile())).toBe(false);
  });

  it("Row marked encrypted by an earlier attempt", () => {
    const { store } = createTestUploadDataStore({ userStore: keyedUserStore });

    expect(
      willEncryptItemImpl(
        store,
        makeUploadFile({ encrypted: true, target: makePrivateUploadTarget() }),
      ),
    ).toBe(true);
  });

  it("honors a per-file uploadContext override in a non-private folder", () => {
    const { store } = createTestUploadDataStore({ userStore: keyedUserStore });
    const item = makeUploadFile({
      file: makeBrowserFile("a.docx", 1024, {
        uploadContext: { roomType: RoomsType.CustomRoom, isPrivate: true },
      }),
    });

    expect(willEncryptItemImpl(store, item)).toBe(true);
  });
});
