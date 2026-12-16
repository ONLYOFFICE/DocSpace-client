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

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

import { generateIdentityKeyPair } from "../../encryption/identity";
import { generateDEK } from "../../encryption/file-keys";
import {
  unwrapDekForCurrentUser,
  wrapDekForRecipients,
} from "../../encryption/room-file-access";
import { inspectWrap } from "../../encryption/hpke";
import {
  TofuStore,
  getTofuStore,
  registerKeyMismatchHandler,
  resetTofuStores,
  unregisterKeyMismatchHandler,
} from "../../encryption/tofu-store";
import { mockIDB, resetMockIDB } from "./_helpers/mock-idb";
import type {
  IdentityKeyPair,
  ServerAccessKeyDto,
} from "../../encryption/types";
import { arrayBufferToBase64 } from "../../encryption/utils";
import {
  addMembersToEncryptedRoom,
  backfillEncryptedFilesForRoomMembers,
  rewrapMissingFilesForMember,
  validateMembersForEncryption,
  wrapFilesForLink,
} from "../room-encryption";
import { verifyMemberKeys } from "../member-key-verification";

declare global {
  // eslint-disable-next-line no-var
  var allowConsoleError: (matcher: RegExp | string) => void;
}

const getFolderMock = vi.fn();
const getFileEncryptionAccessMock = vi.fn();
const setFileEncryptionKeysMock = vi.fn();
const getRoomEncryptionKeysMock = vi.fn();
const getFilePublicKeysMock = vi.fn();
const getRoomMissingFileKeysMock = vi.fn();

vi.mock("../../../api/files", () => ({
  getFolder: (...args: unknown[]) => getFolderMock(...args),
  getFileEncryptionAccess: (...args: unknown[]) =>
    getFileEncryptionAccessMock(...args),
  setFileEncryptionKeys: (...args: unknown[]) =>
    setFileEncryptionKeysMock(...args),
}));

vi.mock("../../../api/privacy", () => ({
  getRoomEncryptionKeys: (...args: unknown[]) =>
    getRoomEncryptionKeysMock(...args),
  getFilePublicKeys: (...args: unknown[]) => getFilePublicKeysMock(...args),
  getRoomMissingFileKeys: (...args: unknown[]) =>
    getRoomMissingFileKeysMock(...args),
}));

// A recovery key the browser trusts, as on a portal that has one.
const RECOVERY_KEY_ID = "55555555-5555-4555-8555-555555555555";
vi.mock("../../encryption/recovery-key-trust", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getTrustedRecoveryKey: () => ({
    id: RECOVERY_KEY_ID,
    publicKey: btoa("recovery".padEnd(32, ".")),
  }),
}));

vi.mock("../../../api/files/filter", () => {
  class FilesFilter {
    page = 1;
    pageCount = 100;
    static getDefault() {
      return new FilesFilter();
    }
  }
  return { default: FilesFilter };
});

const ALICE = "11111111-1111-1111-1111-111111111111";
const BOB = "22222222-2222-2222-2222-222222222222";
const CAROL = "33333333-3333-3333-3333-333333333333";
const ROOM_ID = 100;
const FILE_ID = 4242;
const ALICE_KEY_ID = "aaaaaaaa-0000-0000-0000-000000000001";
const BOB_KEY_ID = "bbbbbbbb-0000-0000-0000-000000000002";

function pubB64(kp: IdentityKeyPair): string {
  return arrayBufferToBase64(kp.publicKey.buffer as ArrayBuffer);
}

function singleFile(fileId: number): { id: number; encrypted: boolean }[] {
  return [{ id: fileId, encrypted: true }];
}

describe("listing the encrypted files of a room", () => {
  beforeEach(() => {
    getFolderMock.mockReset();
    getFileEncryptionAccessMock.mockReset();
    getFileEncryptionAccessMock.mockResolvedValue({ fileKeys: [] });
  });

  const files = (from: number, count: number) =>
    Array.from({ length: count }, (_, i) => ({ id: from + i, encrypted: true }));

  it("Room listed over several pages", async () => {
    getRoomMissingFileKeysMock.mockRejectedValue(new Error("not served"));
    getRoomEncryptionKeysMock.mockResolvedValue([]);
    const SUBFOLDER_A = 901;
    const SUBFOLDER_B = 902;
    getFolderMock.mockImplementation(
      async (folderId: number, filter: { page: number }) => {
        if (folderId !== ROOM_ID) return { files: [], folders: [], total: 0 };
        if (filter.page === 0) {
          return {
            folders: [{ id: SUBFOLDER_A }, { id: SUBFOLDER_B }],
            files: files(1, 98),
            total: 152,
          };
        }
        if (filter.page === 1) {
          return { folders: [], files: files(99, 52), total: 152 };
        }
        return { folders: [], files: [], total: 152 };
      },
    );

    const { fileResults } = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: {} as IdentityKeyPair,
    });

    expect(fileResults).toHaveLength(150);
    expect(
      getFolderMock.mock.calls.filter(([id]) => id === ROOM_ID),
    ).toHaveLength(2);
  });
});

describe("addMembersToEncryptedRoom", () => {
  let alice: IdentityKeyPair;
  let bob: IdentityKeyPair;
  let carol: IdentityKeyPair;
  let dek: Uint8Array;
  let aliceOwnWrap: ServerAccessKeyDto[];

  beforeEach(async () => {
    alice = await generateIdentityKeyPair();
    bob = await generateIdentityKeyPair();
    carol = await generateIdentityKeyPair();
    dek = generateDEK();

    aliceOwnWrap = await wrapDekForRecipients({
      dek,
      senderIdentity: alice,
      senderUserId: ALICE,
      recipients: [{ userId: ALICE, publicKey: pubB64(alice) }],
      fileId: FILE_ID,
    });

    getFolderMock.mockReset();
    getFileEncryptionAccessMock.mockReset();
    setFileEncryptionKeysMock.mockReset();
    setFileEncryptionKeysMock.mockResolvedValue({});
    getRoomEncryptionKeysMock.mockReset();

    resetMockIDB();
    resetTofuStores();
    vi.stubGlobal("indexedDB", mockIDB);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("wrapFilesForLink", () => {
    const LINK_ID = "44444444-4444-4444-8444-444444444444";
    let link: IdentityKeyPair;

    beforeEach(async () => {
      link = await generateIdentityKeyPair();
      getFilePublicKeysMock.mockReset();
      getFilePublicKeysMock.mockResolvedValue([
        { userId: ALICE, publicKey: pubB64(alice) },
      ]);
      getFileEncryptionAccessMock.mockResolvedValue({
        fileKeys: aliceOwnWrap,
        userKeys: [],
      });
    });

    const wrap = (item: { id: number; isFile: boolean }) =>
      wrapFilesForLink(
        item,
        { id: LINK_ID, publicKey: pubB64(link) },
        { currentUserId: ALICE, identity: alice },
      );

    it("Link to a file created", async () => {
      const { missingFileIds } = await wrap({ id: FILE_ID, isFile: true });

      expect(missingFileIds).toEqual([]);
      const written = setFileEncryptionKeysMock.mock
        .calls[0][1] as ServerAccessKeyDto[];
      expect(written.map((k) => k.userId)).toEqual([ALICE, LINK_ID]);

      // The key of the link opens the wrap made for it.
      const opened = await unwrapDekForCurrentUser({
        fileKeys: written,
        roomMemberKeys: [{ userId: ALICE, publicKey: pubB64(alice) }],
        currentUserId: LINK_ID,
        currentIdentity: link,
        fileId: FILE_ID,
      });
      expect(Array.from(opened)).toEqual(Array.from(dek));
    });

    it("Link to a folder created: a file that cannot be opened is left for the backfill", async () => {
      const UNREADABLE = FILE_ID + 1;
      getFolderMock.mockResolvedValue({
        folders: [],
        files: [
          { id: FILE_ID, encrypted: true },
          { id: UNREADABLE, encrypted: true },
          { id: FILE_ID + 2, encrypted: false },
        ],
        total: 3,
      });
      getFileEncryptionAccessMock.mockImplementation(async (id: number) =>
        id === FILE_ID
          ? { fileKeys: aliceOwnWrap, userKeys: [] }
          : { fileKeys: [] },
      );

      const { missingFileIds } = await wrap({ id: 77, isFile: false });

      expect(missingFileIds).toEqual([UNREADABLE]);
      expect(setFileEncryptionKeysMock).toHaveBeenCalledTimes(1);
    });

    it("Server stores no wrap for the link", async () => {
      setFileEncryptionKeysMock.mockResolvedValue({
        skippedUserIds: [LINK_ID],
      });

      expect(await wrap({ id: FILE_ID, isFile: true })).toEqual({
        missingFileIds: [FILE_ID],
      });
    });

    it("Files of the folder cannot be listed", async () => {
      getFolderMock.mockRejectedValue(new Error("403"));

      expect(await wrap({ id: 77, isFile: false })).toEqual({
        missingFileIds: null,
      });
    });
  });

  it("returns empty result when newMembers is empty", async () => {
    const result = await addMembersToEncryptedRoom(ROOM_ID, [], {
      currentUserId: ALICE,
      identity: alice,
    });
    expect(result.fileResults).toEqual([]);
    expect(result.skippedMembers).toEqual([]);
    expect(getFolderMock).not.toHaveBeenCalled();
    expect(getRoomEncryptionKeysMock).not.toHaveBeenCalled();
  });

  it("returns empty result when no encrypted files in room", async () => {
    getFolderMock.mockResolvedValue({ files: [], folders: [] });

    const result = await addMembersToEncryptedRoom(
      ROOM_ID,
      [{ id: BOB }],
      { currentUserId: ALICE, identity: alice },
    );

    expect(result.fileResults).toEqual([]);
    expect(result.skippedMembers).toEqual([]);
    expect(getRoomEncryptionKeysMock).not.toHaveBeenCalled();
  });

  it("re-wraps DEK for a new member listed in the room ACL", async () => {
    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);

    const result = await addMembersToEncryptedRoom(
      ROOM_ID,
      [{ id: BOB, displayName: "Bob" }],
      { currentUserId: ALICE, identity: alice },
    );

    expect(result.skippedMembers).toEqual([]);
    expect(result.fileResults).toEqual([
      { fileId: FILE_ID, success: true },
    ]);
    expect(result.missingFileIdsByMember).toEqual({});
    expect(setFileEncryptionKeysMock).toHaveBeenCalledTimes(1);
    const [, keysPosted] = setFileEncryptionKeysMock.mock.calls[0];
    expect(keysPosted).toHaveLength(2);
    expect(
      (keysPosted as ServerAccessKeyDto[]).map((k) => String(k.userId)).sort(),
    ).toEqual([ALICE, BOB].sort());
  });

  it("Member listed with two keys: the invite wraps the member's newer key once", async () => {
    const bobNewKey = await generateIdentityKeyPair();
    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { id: "alice-key", userId: ALICE, publicKey: pubB64(alice) },
      {
        id: "bob-new",
        userId: BOB,
        publicKey: pubB64(bobNewKey),
        date: "2026-10-01T00:00:00",
      },
      {
        id: "bob-old",
        userId: BOB,
        publicKey: pubB64(bob),
        date: "2026-01-01T00:00:00",
      },
    ]);

    const result = await addMembersToEncryptedRoom(
      ROOM_ID,
      [{ id: BOB, displayName: "Bob" }],
      {
        currentUserId: ALICE,
        identity: alice,
        onKeyChange: vi.fn().mockResolvedValue("accept"),
      },
    );

    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
    const [, keysPosted] = setFileEncryptionKeysMock.mock.calls[0];
    const bobEntries = (keysPosted as ServerAccessKeyDto[]).filter(
      (k) => String(k.userId) === BOB,
    );
    expect(bobEntries).toHaveLength(1);
    expect(bobEntries[0].publicKeyId).toBe("bob-new");
  });

  it("marks the member as 'no-key' when absent from the room ACL", async () => {
    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
    ]);

    const result = await addMembersToEncryptedRoom(
      ROOM_ID,
      [{ id: BOB, displayName: "Bob" }],
      { currentUserId: ALICE, identity: alice },
    );

    expect(result.skippedMembers).toEqual([
      { id: BOB, displayName: "Bob", reason: "no-key" },
    ]);
    expect(result.fileResults).toEqual([
      { fileId: FILE_ID, success: true },
    ]);
    expect(setFileEncryptionKeysMock).not.toHaveBeenCalled();
  });

  it("Existing wraps are replaced: a member is wrapped again by the caller even if another sender wrapped for them before", async () => {
    const aliceWrapFromCarol = await wrapDekForRecipients({
      dek,
      senderIdentity: carol,
      senderUserId: CAROL,
      recipients: [{ userId: ALICE, publicKey: pubB64(alice) }],
      fileId: FILE_ID,
    });
    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceWrapFromCarol,
      userKeys: [],
    });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
      { userId: CAROL, publicKey: pubB64(carol) },
    ]);

    const result = await addMembersToEncryptedRoom(
      ROOM_ID,
      [{ id: BOB, displayName: "Bob" }],
      { currentUserId: ALICE, identity: alice },
    );

    expect(result.skippedMembers).toEqual([]);
    expect(result.fileResults).toEqual([
      { fileId: FILE_ID, success: true },
    ]);
    expect(setFileEncryptionKeysMock).toHaveBeenCalledTimes(1);
    const [, keysPosted] = setFileEncryptionKeysMock.mock.calls[0];
    const bobEntry = (keysPosted as ServerAccessKeyDto[]).find(
      (k) => String(k.userId) === BOB,
    );
    expect(bobEntry).toBeDefined();
    expect(inspectWrap(bobEntry!.privateKeyEnc).senderUserId).toBe(ALICE);
  });

  it("marks the member as 'key-mismatch-refused' when the resolver rejects", async () => {
    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });

    getRoomEncryptionKeysMock.mockResolvedValueOnce([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);

    const firstRun = await addMembersToEncryptedRoom(
      ROOM_ID,
      [{ id: BOB, displayName: "Bob" }],
      { currentUserId: ALICE, identity: alice },
    );
    expect(firstRun.skippedMembers).toEqual([]);

    setFileEncryptionKeysMock.mockReset();
    setFileEncryptionKeysMock.mockResolvedValue({});

    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID + 1),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(carol) },
    ]);

    const refuseResolver = vi.fn(async () => "refuse" as const);

    const result = await addMembersToEncryptedRoom(
      ROOM_ID,
      [{ id: BOB, displayName: "Bob" }],
      {
        currentUserId: ALICE,
        identity: alice,
        onKeyChange: refuseResolver,
      },
    );

    expect(refuseResolver).toHaveBeenCalledTimes(1);
    expect(result.skippedMembers).toEqual([
      { id: BOB, displayName: "Bob", reason: "key-mismatch-refused" },
    ]);
    expect(setFileEncryptionKeysMock).not.toHaveBeenCalled();
  });

  it("reports progress for each encrypted file processed", async () => {
    getFolderMock.mockResolvedValue({
      files: [
        { id: FILE_ID, encrypted: true },
        { id: FILE_ID + 1, encrypted: true },
      ],
      folders: [],
    });
    const secondWrap = await wrapDekForRecipients({
      dek,
      senderIdentity: alice,
      senderUserId: ALICE,
      recipients: [{ userId: ALICE, publicKey: pubB64(alice) }],
      fileId: FILE_ID + 1,
    });
    getFileEncryptionAccessMock
      .mockResolvedValueOnce({ fileKeys: aliceOwnWrap, userKeys: [] })
      .mockResolvedValueOnce({ fileKeys: secondWrap, userKeys: [] });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);

    const progress: Array<[number, number]> = [];
    const result = await addMembersToEncryptedRoom(
      ROOM_ID,
      [{ id: BOB }],
      {
        currentUserId: ALICE,
        identity: alice,
        onProgress: (p, total) => progress.push([p, total]),
      },
    );

    expect(result.fileResults).toHaveLength(2);
    expect(result.fileResults.every((r) => r.success)).toBe(true);
    expect(progress[0]).toEqual([0, 2]);
    expect(progress.at(-1)).toEqual([2, 2]);
  });

  it("reports the file as failed (NOT silent) when server rejects setFileEncryptionKeys", async () => {
    // Server-side rule: `EditAccess` is hardcoded `false` for files inside a
    // private room except for the room owner (FileSecurity.cs:1743 in the
    // .NET backend). A non-owner caller — or any caller hitting an unrelated
    // server error — must surface the failure via `fileResults`, not be
    // silently swallowed. This test pins that contract.
    allowConsoleError(/setFileEncryptionKeys failed/);

    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);

    const httpError = new Error("Request failed") as Error & {
      response?: { status?: number; data?: unknown };
    };
    httpError.response = { status: 403, data: { error: "Forbidden" } };
    setFileEncryptionKeysMock.mockRejectedValue(httpError);

    const result = await addMembersToEncryptedRoom(
      ROOM_ID,
      [{ id: BOB, displayName: "Bob" }],
      { currentUserId: ALICE, identity: alice },
    );

    expect(result.fileResults).toHaveLength(1);
    expect(result.fileResults[0]?.success).toBe(false);
    expect(result.fileResults[0]?.error).toBeDefined();
    // Caller can see something went wrong on the wire — not just a no-op.
    expect(result.fileResults[0]?.error?.toLowerCase()).toMatch(
      /request failed|forbidden|403|failed/,
    );
  });

  it("Some files fail: each invitee with a verified key lists the files left without a wrap, a skipped invitee none", async () => {
    const SECOND_FILE_ID = FILE_ID + 1;
    const secondOwnWrap = await wrapDekForRecipients({
      dek,
      senderIdentity: alice,
      senderUserId: ALICE,
      recipients: [{ userId: ALICE, publicKey: pubB64(alice) }],
      fileId: SECOND_FILE_ID,
    });
    getFolderMock.mockResolvedValue({
      files: [...singleFile(FILE_ID), ...singleFile(SECOND_FILE_ID)],
      folders: [],
    });
    getFileEncryptionAccessMock.mockImplementation(async (fileId: number) => ({
      fileKeys: fileId === FILE_ID ? aliceOwnWrap : secondOwnWrap,
      userKeys: [],
    }));
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    setFileEncryptionKeysMock.mockImplementation(async (fileId: number) => {
      if (fileId === SECOND_FILE_ID) throw new Error("Request failed");
      return {};
    });

    const result = await addMembersToEncryptedRoom(
      ROOM_ID,
      [
        { id: BOB, displayName: "Bob" },
        { id: CAROL, displayName: "Carol" },
      ],
      { currentUserId: ALICE, identity: alice },
    );

    expect(result.fileResults.map((r) => [r.fileId, r.success])).toEqual([
      [FILE_ID, true],
      [SECOND_FILE_ID, false],
    ]);
    expect(result.skippedMembers.map((m) => [m.id, m.reason])).toEqual([
      [CAROL, "no-key"],
    ]);
    expect(result.missingFileIdsByMember).toEqual({ [BOB]: [SECOND_FILE_ID] });
  });

  it("Listed user cannot read the file: the invitee the server skipped lists the file as missing", async () => {
    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
      { userId: CAROL, publicKey: pubB64(carol) },
    ]);
    setFileEncryptionKeysMock.mockResolvedValue({ skippedUserIds: [BOB] });

    const result = await addMembersToEncryptedRoom(
      ROOM_ID,
      [
        { id: BOB, displayName: "Bob" },
        { id: CAROL, displayName: "Carol" },
      ],
      { currentUserId: ALICE, identity: alice },
    );

    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
    expect(result.skippedMembers).toEqual([]);
    expect(result.missingFileIdsByMember).toEqual({ [BOB]: [FILE_ID] });
  });

  const inviteBobAndCarol = async (answer: unknown) => {
    getFolderMock.mockResolvedValue({ files: singleFile(FILE_ID), folders: [] });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
      { userId: CAROL, publicKey: pubB64(carol) },
    ]);
    setFileEncryptionKeysMock.mockResolvedValue(answer);
    return addMembersToEncryptedRoom(
      ROOM_ID,
      [
        { id: BOB, displayName: "Bob" },
        { id: CAROL, displayName: "Carol" },
      ],
      { currentUserId: ALICE, identity: alice },
    );
  };

  it("Invitation with a refused recipient", async () => {
    const result = await inviteBobAndCarol({
      skippedUserIds: [],
      alreadyWrittenUserIds: [],
      refusedUserIds: [BOB],
    });

    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
    expect(result.skippedMembers).toEqual([]);
    expect(result.missingFileIdsByMember).toEqual({});
    expect(setFileEncryptionKeysMock).toHaveBeenCalledTimes(1);
  });

  it("Answer without the list", async () => {
    const result = await inviteBobAndCarol({ skippedUserIds: [BOB] });

    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
    expect(result.missingFileIdsByMember).toEqual({ [BOB]: [FILE_ID] });
  });

  it("sweeps the FIRST page (page=0), not skipping past small rooms (regression)", async () => {
    getFolderMock.mockImplementation(
      async (_roomId: number, filter: { page: number }) => {
        if (filter.page === 0) {
          return { files: singleFile(FILE_ID), folders: [] };
        }
        return { files: [], folders: [] };
      },
    );
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { id: ALICE_KEY_ID, userId: ALICE, publicKey: pubB64(alice) },
      { id: BOB_KEY_ID, userId: BOB, publicKey: pubB64(bob) },
    ]);

    const result = await addMembersToEncryptedRoom(
      ROOM_ID,
      [{ id: BOB, displayName: "Bob" }],
      { currentUserId: ALICE, identity: alice },
    );

    expect(getFolderMock.mock.calls[0][1].page).toBe(0);
    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
    expect(setFileEncryptionKeysMock).toHaveBeenCalledTimes(1);
  });

  it("posts the recipient's real publicKeyId (Guid), never an empty string (regression)", async () => {
    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { id: ALICE_KEY_ID, userId: ALICE, publicKey: pubB64(alice) },
      { id: BOB_KEY_ID, userId: BOB, publicKey: pubB64(bob) },
    ]);

    const result = await addMembersToEncryptedRoom(
      ROOM_ID,
      [{ id: BOB, displayName: "Bob" }],
      { currentUserId: ALICE, identity: alice },
    );

    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
    const [, keysPosted] = setFileEncryptionKeysMock.mock.calls[0];
    const bobEntry = (keysPosted as ServerAccessKeyDto[]).find(
      (k) => String(k.userId) === BOB,
    );
    expect(bobEntry?.publicKeyId).toBe(BOB_KEY_ID);
    expect(bobEntry?.publicKeyId).not.toBe("");
  });
});

describe("rewrapMissingFilesForMember", () => {
  const SECOND_FILE_ID = FILE_ID + 1;
  let alice: IdentityKeyPair;
  let bob: IdentityKeyPair;
  let secondOwnWrap: ServerAccessKeyDto[];

  beforeEach(async () => {
    alice = await generateIdentityKeyPair();
    bob = await generateIdentityKeyPair();
    secondOwnWrap = await wrapDekForRecipients({
      dek: generateDEK(),
      senderIdentity: alice,
      senderUserId: ALICE,
      recipients: [{ userId: ALICE, publicKey: pubB64(alice) }],
      fileId: SECOND_FILE_ID,
    });

    getFolderMock.mockReset();
    getFileEncryptionAccessMock.mockReset();
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: secondOwnWrap,
      userKeys: [],
    });
    setFileEncryptionKeysMock.mockReset();
    setFileEncryptionKeysMock.mockResolvedValue({});
    getRoomEncryptionKeysMock.mockReset();
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);

    resetMockIDB();
    resetTofuStores();
    vi.stubGlobal("indexedDB", mockIDB);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("Retry succeeds: only the named files are wrapped for the member", async () => {
    const result = await rewrapMissingFilesForMember(
      ROOM_ID,
      BOB,
      [SECOND_FILE_ID],
      { currentUserId: ALICE, identity: alice },
    );

    expect(getFolderMock).not.toHaveBeenCalled();
    expect(getFileEncryptionAccessMock).toHaveBeenCalledTimes(1);
    expect(getFileEncryptionAccessMock).toHaveBeenCalledWith(SECOND_FILE_ID);
    expect(setFileEncryptionKeysMock).toHaveBeenCalledTimes(1);
    const [fileId, keysPosted] = setFileEncryptionKeysMock.mock.calls[0];
    expect(fileId).toBe(SECOND_FILE_ID);
    expect(
      (keysPosted as ServerAccessKeyDto[]).map((k) => String(k.userId)).sort(),
    ).toEqual([ALICE, BOB].sort());
    expect(result.fileResults).toEqual([
      { fileId: SECOND_FILE_ID, success: true },
    ]);
    expect(result.missingFileIdsByMember).toEqual({});
  });

  it("Retry still fails: a file that could not be wrapped stays missing for the member", async () => {
    setFileEncryptionKeysMock.mockRejectedValue(new Error("Request failed"));

    const result = await rewrapMissingFilesForMember(
      ROOM_ID,
      BOB,
      [SECOND_FILE_ID],
      { currentUserId: ALICE, identity: alice },
    );

    expect(result.missingFileIdsByMember).toEqual({ [BOB]: [SECOND_FILE_ID] });
  });

  it("Retry still fails: the member the server skipped stays missing the file", async () => {
    setFileEncryptionKeysMock.mockResolvedValue({ skippedUserIds: [BOB] });

    const result = await rewrapMissingFilesForMember(
      ROOM_ID,
      BOB,
      [SECOND_FILE_ID],
      { currentUserId: ALICE, identity: alice },
    );

    expect(result.fileResults).toEqual([
      { fileId: SECOND_FILE_ID, success: true },
    ]);
    expect(result.missingFileIdsByMember).toEqual({ [BOB]: [SECOND_FILE_ID] });
  });

  it("requests nothing without files to wrap", async () => {
    const result = await rewrapMissingFilesForMember(ROOM_ID, BOB, [], {
      currentUserId: ALICE,
      identity: alice,
    });

    expect(result).toEqual({
      fileResults: [],
      skippedMembers: [],
      missingFileIdsByMember: {},
    });
    expect(getFileEncryptionAccessMock).not.toHaveBeenCalled();
    expect(getRoomEncryptionKeysMock).not.toHaveBeenCalled();
  });
});

describe("backfillEncryptedFilesForRoomMembers", () => {
  let alice: IdentityKeyPair;
  let bob: IdentityKeyPair;
  let dek: Uint8Array;
  let aliceOwnWrap: ServerAccessKeyDto[];

  beforeEach(async () => {
    alice = await generateIdentityKeyPair();
    bob = await generateIdentityKeyPair();
    dek = generateDEK();

    aliceOwnWrap = await wrapDekForRecipients({
      dek,
      senderIdentity: alice,
      senderUserId: ALICE,
      recipients: [{ userId: ALICE, publicKey: pubB64(alice) }],
      fileId: FILE_ID,
    });

    getFolderMock.mockReset();
    getFileEncryptionAccessMock.mockReset();
    setFileEncryptionKeysMock.mockReset();
    setFileEncryptionKeysMock.mockResolvedValue({});
    getRoomEncryptionKeysMock.mockReset();
    getFilePublicKeysMock.mockReset();
    getRoomMissingFileKeysMock.mockReset();
    getRoomMissingFileKeysMock.mockRejectedValue(new Error("not served"));

    resetMockIDB();
    resetTofuStores();
    vi.stubGlobal("indexedDB", mockIDB);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("File added under a linked folder: the backfill wraps it for the link", async () => {
    const LINK_ID = "44444444-4444-4444-8444-444444444444";
    const link = await generateIdentityKeyPair();
    getRoomMissingFileKeysMock.mockResolvedValue([
      { userId: LINK_ID, fileIds: [FILE_ID], isLink: true },
    ]);
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getFilePublicKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
      { id: LINK_ID, userId: LINK_ID, publicKey: pubB64(link), isLink: true },
    ]);

    const result = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
    });

    const written = setFileEncryptionKeysMock.mock.calls[0][1] as Array<{
      userId: string;
    }>;
    expect(written.map((k) => k.userId)).toEqual([ALICE, LINK_ID]);
    expect(result.missingFileIdsByMember).toEqual({});
    expect(result.skippedMembers).toEqual([]);
  });

  it("Backfill wraps the missing files only", async () => {
    const OTHER_FILE_ID = FILE_ID + 1;
    getRoomMissingFileKeysMock.mockResolvedValue([
      { userId: BOB, fileIds: [FILE_ID] },
    ]);
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getFilePublicKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
      { userId: CAROL, publicKey: pubB64(await generateIdentityKeyPair()) },
    ]);
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);

    const result = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
    });

    expect(getRoomMissingFileKeysMock).toHaveBeenCalledWith(ROOM_ID);
    expect(getFolderMock).not.toHaveBeenCalled();
    expect(getFileEncryptionAccessMock).toHaveBeenCalledTimes(1);
    expect(getFileEncryptionAccessMock).not.toHaveBeenCalledWith(OTHER_FILE_ID);
    expect(setFileEncryptionKeysMock).toHaveBeenCalledTimes(1);
    const [fileId, keysPosted] = setFileEncryptionKeysMock.mock.calls[0];
    expect(fileId).toBe(FILE_ID);
    expect(
      (keysPosted as ServerAccessKeyDto[]).map((k) => String(k.userId)).sort(),
    ).toEqual([ALICE, BOB].sort());
    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
  });

  it("Nothing missing: no file is read", async () => {
    getRoomMissingFileKeysMock.mockResolvedValue([]);

    const result = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
    });

    expect(result.fileResults).toEqual([]);
    expect(getFolderMock).not.toHaveBeenCalled();
    expect(getFileEncryptionAccessMock).not.toHaveBeenCalled();
    expect(getRoomEncryptionKeysMock).not.toHaveBeenCalled();
  });

  it("Backfill falls back when the missing-keys request fails", async () => {
    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getFilePublicKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);

    const result = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
    });

    expect(getRoomMissingFileKeysMock).toHaveBeenCalledWith(ROOM_ID);
    expect(getFolderMock).toHaveBeenCalled();
    expect(setFileEncryptionKeysMock).toHaveBeenCalledTimes(1);
    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
  });

  it("returns empty result when there are no encrypted files", async () => {
    getFolderMock.mockResolvedValue({ files: [], folders: [] });

    const result = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
    });

    expect(result.fileResults).toEqual([]);
    expect(result.skippedMembers).toEqual([]);
    expect(getFilePublicKeysMock).not.toHaveBeenCalled();
  });

  it("uses getFilePublicKeys (NOT getRoomEncryptionKeys) for recipient discovery", async () => {
    // Regression: an earlier implementation used /privacyroom/{roomId}/access,
    // which in some server states returns only the owner. The file-level
    // /files/file/{fileId}/publickeys endpoint is the same one the upload
    // pipeline uses successfully and must be the source of truth here.
    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    // Room-level endpoint LIES and returns only Alice.
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
    ]);
    // File-level endpoint tells the truth — Bob is here.
    getFilePublicKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);

    const result = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
    });

    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
    expect(getFilePublicKeysMock).toHaveBeenCalledWith(FILE_ID);
    expect(setFileEncryptionKeysMock).toHaveBeenCalledTimes(1);
    const [, keysPosted] = setFileEncryptionKeysMock.mock.calls[0];
    expect(
      (keysPosted as ServerAccessKeyDto[]).map((k) => String(k.userId)).sort(),
    ).toEqual([ALICE, BOB].sort());
  });

  it("Backfill re-wraps every member: every listed member except the caller is wrapped", async () => {
    const carolKp = await generateIdentityKeyPair();
    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getFilePublicKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
      { userId: CAROL, publicKey: pubB64(carolKp) },
    ]);
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
      { userId: CAROL, publicKey: pubB64(carolKp) },
    ]);

    const result = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
    });

    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
    expect(setFileEncryptionKeysMock).toHaveBeenCalledTimes(1);
    const [, keysPosted] = setFileEncryptionKeysMock.mock.calls[0];
    expect(
      (keysPosted as ServerAccessKeyDto[]).map((k) => String(k.userId)).sort(),
    ).toEqual([ALICE, BOB, CAROL].sort());
  });

  it("a member with several keys gets one wrap", async () => {
    const bobKeys = [
      bob,
      await generateIdentityKeyPair(),
      await generateIdentityKeyPair(),
    ];
    const BOB_KEY_IDS = ["bob-key-1", "bob-key-2", "bob-key-3"];

    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { id: "alice-key", userId: ALICE, publicKey: pubB64(alice) },
    ]);
    getFilePublicKeysMock.mockResolvedValue([
      { id: "alice-key", userId: ALICE, publicKey: pubB64(alice) },
      ...bobKeys.map((kp, i) => ({
        id: BOB_KEY_IDS[i],
        userId: BOB,
        publicKey: pubB64(kp),
      })),
    ]);

    const result = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
      onKeyChange: vi.fn().mockResolvedValue("accept"),
    });

    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
    expect(setFileEncryptionKeysMock).toHaveBeenCalledTimes(1);
    const [, keysPosted] = setFileEncryptionKeysMock.mock.calls[0];
    const bobEntries = (keysPosted as ServerAccessKeyDto[]).filter(
      (k) => String(k.userId) === BOB,
    );
    expect(bobEntries).toHaveLength(1);
    expect(bobEntries[0].publicKeyId).toBe(BOB_KEY_IDS[2]);
  });

  it("Member listed with two keys: backfill wraps the member's newer key once", async () => {
    const bobOldKey = bob;
    const bobNewKey = await generateIdentityKeyPair();

    const wraps = await wrapDekForRecipients({
      dek,
      senderIdentity: alice,
      senderUserId: ALICE,
      recipients: [
        { userId: ALICE, publicKey: pubB64(alice), publicKeyId: "alice-key" },
      ],
      fileId: FILE_ID,
    });

    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: wraps,
      userKeys: [],
    });
    getRoomEncryptionKeysMock.mockResolvedValue([
      { id: "alice-key", userId: ALICE, publicKey: pubB64(alice) },
    ]);
    getFilePublicKeysMock.mockResolvedValue([
      { id: "alice-key", userId: ALICE, publicKey: pubB64(alice) },
      {
        id: "bob-new",
        userId: BOB,
        publicKey: pubB64(bobNewKey),
        date: "2026-10-01T00:00:00",
      },
      {
        id: "bob-old",
        userId: BOB,
        publicKey: pubB64(bobOldKey),
        date: "2026-01-01T00:00:00",
      },
    ]);

    const result = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
      onKeyChange: vi.fn().mockResolvedValue("accept"),
    });

    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
    const [, posted] = setFileEncryptionKeysMock.mock.calls[0];
    const bobEntries = (posted as ServerAccessKeyDto[]).filter(
      (k) => String(k.userId) === BOB,
    );
    expect(bobEntries).toHaveLength(1);
    expect(bobEntries[0].publicKeyId).toBe("bob-new");
  });

  it("reports the file as failed (NOT silent) when server rejects setFileEncryptionKeys", async () => {
    // Symmetric to the addMembersToEncryptedRoom guard above. Any HTTP error
    // on `PUT /files/{id}/access` must surface in `fileResults`, never just
    // logged-and-forgotten.
    allowConsoleError(/setFileEncryptionKeys failed/);

    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getFilePublicKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);

    const httpError = new Error("Request failed") as Error & {
      response?: { status?: number; data?: unknown };
    };
    httpError.response = { status: 403, data: { error: "Forbidden" } };
    setFileEncryptionKeysMock.mockRejectedValue(httpError);

    const result = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
    });

    expect(result.fileResults).toHaveLength(1);
    expect(result.fileResults[0]?.success).toBe(false);
    expect(result.fileResults[0]?.error).toContain("HTTP 403");
  });

  it("Listed user cannot read the file: the backfill lists the file as missing for the member the server skipped", async () => {
    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getFilePublicKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    setFileEncryptionKeysMock.mockResolvedValue({ skippedUserIds: [BOB] });

    const result = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
    });

    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
    expect(result.missingFileIdsByMember).toEqual({ [BOB]: [FILE_ID] });
  });

  it("posts the recipient's real publicKeyId from getFilePublicKeys, never empty (regression)", async () => {
    getFolderMock.mockResolvedValue({
      files: singleFile(FILE_ID),
      folders: [],
    });
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    getFilePublicKeysMock.mockResolvedValue([
      { id: ALICE_KEY_ID, userId: ALICE, publicKey: pubB64(alice) },
      { id: BOB_KEY_ID, userId: BOB, publicKey: pubB64(bob) },
    ]);
    getRoomEncryptionKeysMock.mockResolvedValue([
      { id: ALICE_KEY_ID, userId: ALICE, publicKey: pubB64(alice) },
      { id: BOB_KEY_ID, userId: BOB, publicKey: pubB64(bob) },
    ]);

    const result = await backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
    });

    expect(result.fileResults).toEqual([{ fileId: FILE_ID, success: true }]);
    const [, keysPosted] = setFileEncryptionKeysMock.mock.calls[0];
    const bobEntry = (keysPosted as ServerAccessKeyDto[]).find(
      (k) => String(k.userId) === BOB,
    );
    expect(bobEntry?.publicKeyId).toBe(BOB_KEY_ID);
    expect(bobEntry?.publicKeyId).not.toBe("");
  });
});

describe("validateMembersForEncryption", () => {
  let alice: IdentityKeyPair;
  let bob: IdentityKeyPair;
  let attacker: IdentityKeyPair;

  beforeEach(async () => {
    alice = await generateIdentityKeyPair();
    bob = await generateIdentityKeyPair();
    attacker = await generateIdentityKeyPair();

    getRoomEncryptionKeysMock.mockReset();

    resetMockIDB();
    resetTofuStores();
    vi.stubGlobal("indexedDB", mockIDB);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns empty result for empty memberIds", async () => {
    const result = await validateMembersForEncryption(ROOM_ID, [], ALICE);
    expect(result.valid).toEqual([]);
    expect(result.skipped).toEqual([]);
    expect(getRoomEncryptionKeysMock).not.toHaveBeenCalled();
  });

  it("Keys of prospective members fed in: the room keys are not read", async () => {
    const result = await validateMembersForEncryption(
      ROOM_ID,
      [BOB],
      ALICE,
      undefined,
      { [BOB]: "Bob" },
      new Map([
        [BOB, { userId: BOB, publicKey: pubB64(bob), publicKeyId: "bob-key" }],
      ]),
    );

    expect(getRoomEncryptionKeysMock).not.toHaveBeenCalled();
    expect(result.valid).toEqual([{ id: BOB, publicKey: pubB64(bob) }]);
    expect(result.skipped).toEqual([]);
  });

  it("returns valid entry when member has key in room ACL", async () => {
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: BOB, publicKey: pubB64(bob) },
    ]);

    const result = await validateMembersForEncryption(
      ROOM_ID,
      [BOB],
      ALICE,
      undefined,
      { [BOB]: "Bob" },
    );

    expect(result.skipped).toEqual([]);
    expect(result.valid).toHaveLength(1);
    expect(result.valid[0]).toMatchObject({
      id: BOB,
      publicKey: pubB64(bob),
    });
  });

  it("reports skipped 'no-key' when member is absent from room ACL", async () => {
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
    ]);

    const result = await validateMembersForEncryption(
      ROOM_ID,
      [BOB],
      ALICE,
      undefined,
      { [BOB]: "Bob" },
    );

    expect(result.valid).toEqual([]);
    expect(result.skipped).toEqual([
      { id: BOB, displayName: "Bob", reason: "no-key" },
    ]);
  });

  it("reports 'key-mismatch-refused' when TOFU detects swap and resolver refuses", async () => {
    getRoomEncryptionKeysMock.mockResolvedValueOnce([
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    const firstRun = await validateMembersForEncryption(
      ROOM_ID,
      [BOB],
      ALICE,
      undefined,
      { [BOB]: "Bob" },
    );
    expect(firstRun.skipped).toEqual([]);
    expect(firstRun.valid).toHaveLength(1);

    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: BOB, publicKey: pubB64(attacker) },
    ]);

    const refuseResolver = vi.fn(async () => "refuse" as const);
    const result = await validateMembersForEncryption(
      ROOM_ID,
      [BOB],
      ALICE,
      refuseResolver,
      { [BOB]: "Bob" },
    );

    expect(refuseResolver).toHaveBeenCalledTimes(1);
    expect(result.valid).toEqual([]);
    expect(result.skipped).toEqual([
      { id: BOB, displayName: "Bob", reason: "key-mismatch-refused" },
    ]);
  });
});

describe("verifyMemberKeys", () => {
  let bob: IdentityKeyPair;
  let carol: IdentityKeyPair;

  beforeEach(async () => {
    bob = await generateIdentityKeyPair();
    carol = await generateIdentityKeyPair();
    resetMockIDB();
    resetTofuStores();
    unregisterKeyMismatchHandler();
    vi.stubGlobal("indexedDB", mockIDB);
  });

  afterEach(() => {
    unregisterKeyMismatchHandler();
    vi.unstubAllGlobals();
  });

  const pinnedKeys = async (userId: string) =>
    (await getTofuStore(ALICE).getKeys(userId)).map((k) => k.publicKey);

  it("Unpinned member at upload: the key is pinned and verified", async () => {
    const result = await verifyMemberKeys(
      [{ userId: BOB, publicKey: pubB64(bob) }],
      { scopeUserId: ALICE },
    );

    expect(result.verified.map((r) => r.userId)).toEqual([BOB]);
    expect(result.skipped).toEqual([]);
    expect(await pinnedKeys(BOB)).toEqual([pubB64(bob)]);
  });

  it("verifies a key that matches its pin without asking", async () => {
    await verifyMemberKeys([{ userId: BOB, publicKey: pubB64(bob) }], {
      scopeUserId: ALICE,
    });
    const resolver = vi.fn(async () => "refuse" as const);

    const result = await verifyMemberKeys(
      [{ userId: BOB, publicKey: pubB64(bob) }],
      { scopeUserId: ALICE, resolver },
    );

    expect(result.verified).toHaveLength(1);
    expect(resolver).not.toHaveBeenCalled();
  });

  it("Member key change accepted on upload: the new key is pinned and verified", async () => {
    await verifyMemberKeys([{ userId: BOB, publicKey: pubB64(bob) }], {
      scopeUserId: ALICE,
    });
    const resolver = vi.fn(async () => "accept" as const);

    const result = await verifyMemberKeys(
      [{ userId: BOB, publicKey: pubB64(carol), displayName: "Bob" }],
      { scopeUserId: ALICE, resolver },
    );

    expect(resolver).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: BOB,
        knownKey: pubB64(bob),
        newKey: pubB64(carol),
        displayName: "Bob",
      }),
    );
    expect(result.verified.map((r) => r.publicKey)).toEqual([pubB64(carol)]);
    expect(await pinnedKeys(BOB)).toContain(pubB64(carol));
  });

  it("Member key mismatch on upload: a refused key is skipped", async () => {
    await verifyMemberKeys([{ userId: BOB, publicKey: pubB64(bob) }], {
      scopeUserId: ALICE,
    });
    const resolver = vi.fn(async () => "refuse" as const);

    const result = await verifyMemberKeys(
      [{ userId: BOB, publicKey: pubB64(carol), displayName: "Bob" }],
      { scopeUserId: ALICE, resolver },
    );

    expect(result.verified).toEqual([]);
    expect(result.skipped).toEqual([
      { userId: BOB, displayName: "Bob", reason: "key-mismatch-refused" },
    ]);
    expect(await pinnedKeys(BOB)).not.toContain(pubB64(carol));
  });

  it("Member key mismatch on upload: with no resolver registered the key is skipped", async () => {
    await verifyMemberKeys([{ userId: BOB, publicKey: pubB64(bob) }], {
      scopeUserId: ALICE,
    });

    const result = await verifyMemberKeys(
      [{ userId: BOB, publicKey: pubB64(carol) }],
      { scopeUserId: ALICE },
    );

    expect(result.verified).toEqual([]);
    expect(result.skipped).toEqual([
      { userId: BOB, displayName: undefined, reason: "key-mismatch-refused" },
    ]);
  });

  it("does not ask again for a key change already refused in the given set", async () => {
    await verifyMemberKeys([{ userId: BOB, publicKey: pubB64(bob) }], {
      scopeUserId: ALICE,
    });
    const resolver = vi.fn(async () => "refuse" as const);
    const refusals = new Set<string>();
    const swapped = [{ userId: BOB, publicKey: pubB64(carol) }];

    const first = await verifyMemberKeys(swapped, {
      scopeUserId: ALICE,
      resolver,
      refusals,
    });
    const second = await verifyMemberKeys(swapped, {
      scopeUserId: ALICE,
      resolver,
      refusals,
    });

    expect(resolver).toHaveBeenCalledTimes(1);
    expect(first.skipped).toHaveLength(1);
    expect(second.skipped).toHaveLength(1);
  });

  it("Unanswered request is not a refusal: waiting requests get the wrap once the user accepts", async () => {
    await verifyMemberKeys([{ userId: BOB, publicKey: pubB64(bob) }], {
      scopeUserId: ALICE,
    });
    const waiting: Array<(d: "accept" | "refuse") => void> = [];
    const resolver = vi.fn(
      () =>
        new Promise<"accept" | "refuse">((resolve) => {
          waiting.push(resolve);
        }),
    );
    const refusals = new Set<string>();
    const swapped = [{ userId: BOB, publicKey: pubB64(carol) }];

    const first = verifyMemberKeys(swapped, {
      scopeUserId: ALICE,
      resolver,
      refusals,
    });
    const second = verifyMemberKeys(swapped, {
      scopeUserId: ALICE,
      resolver,
      refusals,
    });
    await vi.waitFor(() => expect(waiting).toHaveLength(2));
    expect(refusals.size).toBe(0);

    for (const decide of waiting) decide("accept");
    const results = await Promise.all([first, second]);

    expect(results.map((r) => r.verified.length)).toEqual([1, 1]);
    expect(results.map((r) => r.skipped)).toEqual([[], []]);
    expect(refusals.size).toBe(0);
    expect(await pinnedKeys(BOB)).toContain(pubB64(carol));
  });

  it("falls back to the registered key-change handler", async () => {
    await verifyMemberKeys([{ userId: BOB, publicKey: pubB64(bob) }], {
      scopeUserId: ALICE,
    });
    const handler = vi.fn(async () => "accept" as const);
    registerKeyMismatchHandler(handler);

    const result = await verifyMemberKeys(
      [{ userId: BOB, publicKey: pubB64(carol) }],
      { scopeUserId: ALICE },
    );

    expect(handler).toHaveBeenCalledTimes(1);
    expect(result.verified).toHaveLength(1);
  });
});

describe("Peer keys that could not be checked or used, in the room flows", () => {
  const SECOND_FILE_ID = FILE_ID + 1;
  let alice: IdentityKeyPair;
  let bob: IdentityKeyPair;
  let carol: IdentityKeyPair;
  let ownWrap: ServerAccessKeyDto[];

  /** The pin of BOB cannot be read or stored; every other check is real. */
  const bobUnchecked = () => {
    const real = TofuStore.prototype.checkKey;
    return vi
      .spyOn(TofuStore.prototype, "checkKey")
      .mockImplementation(function (this: TofuStore, userId, publicKey) {
        return userId === BOB
          ? Promise.resolve({ kind: "unavailable" as const })
          : real.call(this, userId, publicKey);
      });
  };

  const usersWrappedFor = () =>
    setFileEncryptionKeysMock.mock.calls.flatMap(([, keys]) =>
      (keys as ServerAccessKeyDto[]).map((k) => String(k.userId)),
    );

  beforeEach(async () => {
    alice = await generateIdentityKeyPair();
    bob = await generateIdentityKeyPair();
    carol = await generateIdentityKeyPair();
    ownWrap = await wrapDekForRecipients({
      dek: generateDEK(),
      senderIdentity: alice,
      senderUserId: ALICE,
      recipients: [{ userId: ALICE, publicKey: pubB64(alice) }],
      fileId: SECOND_FILE_ID,
    });

    getFolderMock.mockReset();
    getFileEncryptionAccessMock.mockReset();
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: ownWrap,
      userKeys: [],
    });
    setFileEncryptionKeysMock.mockReset();
    setFileEncryptionKeysMock.mockResolvedValue({});
    getRoomEncryptionKeysMock.mockReset();
    getFilePublicKeysMock.mockReset();
    getRoomMissingFileKeysMock.mockReset();

    resetMockIDB();
    resetTofuStores();
    vi.stubGlobal("indexedDB", mockIDB);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("Invitee whose key could not be checked", async () => {
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    bobUnchecked();

    const result = await validateMembersForEncryption(
      ROOM_ID,
      [BOB],
      ALICE,
      undefined,
      { [BOB]: "Bob" },
    );

    expect(result.valid).toEqual([]);
    expect(result.skipped).toEqual([
      { id: BOB, displayName: "Bob", reason: "key-unchecked" },
    ]);
  });

  it("Invitation with one unusable key", async () => {
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: BOB, publicKey: "not a key" },
      { userId: CAROL, publicKey: pubB64(carol) },
    ]);

    const result = await validateMembersForEncryption(
      ROOM_ID,
      [BOB, CAROL],
      ALICE,
      undefined,
      { [BOB]: "Bob", [CAROL]: "Carol" },
    );

    expect(result.valid).toEqual([{ id: CAROL, publicKey: pubB64(carol) }]);
    expect(result.skipped).toEqual([
      { id: BOB, displayName: "Bob", reason: "key-unusable" },
    ]);
  });

  it("Re-wrap for a member whose key could not be checked", async () => {
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    bobUnchecked();

    const result = await rewrapMissingFilesForMember(
      ROOM_ID,
      BOB,
      [SECOND_FILE_ID],
      { currentUserId: ALICE, identity: alice },
    );

    expect(usersWrappedFor()).not.toContain(BOB);
    expect(result.skippedMembers).toEqual([]);
    expect(result.missingFileIdsByMember).toEqual({ [BOB]: [SECOND_FILE_ID] });
  });

  const backfill = (onKeyChange = vi.fn(async () => "refuse" as const)) =>
    backfillEncryptedFilesForRoomMembers(ROOM_ID, {
      currentUserId: ALICE,
      identity: alice,
      onKeyChange,
    });

  it("Backfill with a key that could not be checked", async () => {
    getRoomMissingFileKeysMock.mockResolvedValue([
      { userId: BOB, fileIds: [SECOND_FILE_ID] },
    ]);
    getFilePublicKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    const check = bobUnchecked();
    const onKeyChange = vi.fn(async () => "refuse" as const);

    await backfill(onKeyChange);

    expect(onKeyChange).not.toHaveBeenCalled();
    expect(usersWrappedFor()).not.toContain(BOB);

    // The next sweep checks the member again.
    check.mockRestore();
    await backfill();
    expect(usersWrappedFor()).toContain(BOB);
  });

  it("Backfill with one unusable key", async () => {
    getRoomMissingFileKeysMock.mockResolvedValue([
      { userId: BOB, fileIds: [SECOND_FILE_ID] },
      { userId: CAROL, fileIds: [SECOND_FILE_ID] },
    ]);
    getFilePublicKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: "not a key" },
      { userId: CAROL, publicKey: pubB64(carol) },
    ]);

    await backfill();

    expect(usersWrappedFor()).toContain(CAROL);
    expect(usersWrappedFor()).not.toContain(BOB);

    // Once the member lists a well-formed key, the next sweep wraps for them.
    getFilePublicKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    await backfill();
    expect(usersWrappedFor()).toContain(BOB);
  });
});

describe("Invitation, link creation and member re-wrap write no entry for the recovery key", () => {
  let alice: IdentityKeyPair;
  let bob: IdentityKeyPair;
  let aliceOwnWrap: ServerAccessKeyDto[];
  const caller = () => ({ currentUserId: ALICE, identity: alice });
  /** The user ids of every file-key write. */
  const writtenFor = () =>
    setFileEncryptionKeysMock.mock.calls.map(([, keys]) =>
      (keys as ServerAccessKeyDto[]).map((k) => String(k.userId)),
    );

  beforeEach(async () => {
    alice = await generateIdentityKeyPair();
    bob = await generateIdentityKeyPair();
    aliceOwnWrap = await wrapDekForRecipients({
      dek: generateDEK(),
      senderIdentity: alice,
      senderUserId: ALICE,
      recipients: [{ userId: ALICE, publicKey: pubB64(alice) }],
      fileId: FILE_ID,
    });
    getFolderMock.mockReset();
    getFolderMock.mockResolvedValue({ files: singleFile(FILE_ID), folders: [] });
    getFileEncryptionAccessMock.mockReset();
    getFileEncryptionAccessMock.mockResolvedValue({
      fileKeys: aliceOwnWrap,
      userKeys: [],
    });
    setFileEncryptionKeysMock.mockReset();
    setFileEncryptionKeysMock.mockResolvedValue({});
    getRoomEncryptionKeysMock.mockReset();
    getRoomEncryptionKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    getFilePublicKeysMock.mockReset();
    getFilePublicKeysMock.mockResolvedValue([
      { userId: ALICE, publicKey: pubB64(alice) },
      { userId: BOB, publicKey: pubB64(bob) },
    ]);
    getRoomMissingFileKeysMock.mockReset();
    getRoomMissingFileKeysMock.mockResolvedValue([
      { userId: BOB, fileIds: [FILE_ID] },
    ]);
    resetMockIDB();
    resetTofuStores();
    vi.stubGlobal("indexedDB", mockIDB);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("Member invited", async () => {
    await addMembersToEncryptedRoom(ROOM_ID, [{ id: BOB }], caller());
    // The re-wrap of members that follows an invitation.
    await backfillEncryptedFilesForRoomMembers(ROOM_ID, caller());

    expect(writtenFor()).toEqual([
      [ALICE, BOB],
      [ALICE, BOB],
    ]);
  });

  it("Link created", async () => {
    const LINK_ID = "66666666-6666-4666-8666-666666666666";
    const link = await generateIdentityKeyPair();

    await wrapFilesForLink(
      { id: FILE_ID, isFile: true },
      { id: LINK_ID, publicKey: pubB64(link) },
      caller(),
    );

    expect(writtenFor()).toEqual([[ALICE, LINK_ID]]);
  });

  it("Id of the recovery key in an answer", async () => {
    setFileEncryptionKeysMock.mockResolvedValue({
      skippedUserIds: [RECOVERY_KEY_ID],
    });

    const invited = await addMembersToEncryptedRoom(
      ROOM_ID,
      [{ id: BOB }],
      caller(),
    );
    const rewrapped = await backfillEncryptedFilesForRoomMembers(
      ROOM_ID,
      caller(),
    );

    // Not a member: nothing is recorded as missing for it, nobody skipped.
    for (const result of [invited, rewrapped]) {
      expect(result.missingFileIdsByMember).toEqual({});
      expect(result.skippedMembers).toEqual([]);
    }
  });
});
