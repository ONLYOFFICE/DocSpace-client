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

import { render } from "@testing-library/react";
import type { TFunction } from "i18next";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../room-encryption", async (io) => ({
  waitsForAccess: ((await io()) as typeof import("../room-encryption"))
    .waitsForAccess,
  addMembersToEncryptedRoom: vi.fn(),
  backfillEncryptedFilesForRoomMembers: vi.fn(),
  rewrapMissingFilesForMember: vi.fn(),
  validateMembersForEncryption: vi.fn(),
}));
vi.mock("../../../api/privacy", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getRoomCandidateKeys: vi.fn(),
  getRoomMissingFileKeys: vi.fn(),
}));
vi.mock("../../../api/rooms", () => ({
  setRoomSecurity: vi.fn(),
  getRoomMembers: vi.fn(),
}));
vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  default: { on: vi.fn(), off: vi.fn(), emit: vi.fn(), socketSubscribers: new Set() },
}));

import {
  getRoomCandidateKeys,
  getRoomMissingFileKeys,
} from "../../../api/privacy";
import { getRoomMembers, setRoomSecurity } from "../../../api/rooms";
import type { IdentityKeyPair } from "../../encryption/types";
import {
  addMembersToEncryptedRoom,
  backfillEncryptedFilesForRoomMembers,
  rewrapMissingFilesForMember,
  validateMembersForEncryption,
} from "../room-encryption";
import {
  getNewOwnerKeyRefusal,
  loadPendingAccess,
  watchRoomFileKeys,
  countMissingFilesOfRefusedOwnerChange,
  prepareNewOwner,
  retryPendingAccess,
  rewrapForInvitedMembers,
  rewrapPendingAccessOfMember,
  sendPrivateRoomInvitations,
  notInvitedReasons,
  reencryptFailureText,
  skippedMemberNotices,
  verifyInvitees,
} from "../room-member-flows";
import { HasRecoveryKeyProvider } from "../../../context/recovery-key";
import { pendingAccessStore } from "../pending-access";
import SocketHelper from "@onlyoffice/apps-ui-kit/utils/socket";

declare global {
  // eslint-disable-next-line no-var
  var allowConsoleError: (matcher: RegExp | string) => void;
}

/** Echoes the key and its interpolation values, so tests assert both. */
const t = ((key: string, values?: object) =>
  values ? `${key} ${JSON.stringify(values)}` : key) as unknown as TFunction;

const ROOM_ID = 9100;
const identity = {
  publicKey: new Uint8Array(32),
  privateKey: new Uint8Array(32),
} as IdentityKeyPair;

const ok = (fileId: number) => ({ fileId, success: true });
const failed = (fileId: number) => ({ fileId, success: false });

describe("sendPrivateRoomInvitations", () => {
  const ann = { id: "u-ann", access: 2 };
  const bob = { id: "u-bob", access: 2 };
  const request = { culture: "en", notify: true, message: "Hi" };
  const refusal = (status: number) =>
    Object.assign(new Error(String(status)), { response: { status } });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("One invitee has never registered a key", async () => {
    vi.mocked(setRoomSecurity).mockImplementation(async (_id, data) => {
      if (data.invitations[0].id === "u-bob") throw refusal(403);
      return { members: [] };
    });

    const result = await sendPrivateRoomInvitations(ROOM_ID, [ann, bob], request);

    expect(setRoomSecurity).toHaveBeenCalledTimes(2);
    expect(vi.mocked(setRoomSecurity).mock.calls[0]).toEqual([
      ROOM_ID,
      { ...request, invitations: [ann] },
    ]);
    expect(vi.mocked(setRoomSecurity).mock.calls[1]).toEqual([
      ROOM_ID,
      { ...request, invitations: [bob] },
    ]);
    expect(result.accepted).toEqual([ann]);
    expect(result.refused).toEqual([
      expect.objectContaining({ invitation: bob, noKey: true }),
    ]);
  });

  it("Every invitee refused", async () => {
    vi.mocked(setRoomSecurity)
      .mockRejectedValueOnce(refusal(403))
      .mockRejectedValueOnce(refusal(500));

    const result = await sendPrivateRoomInvitations(ROOM_ID, [ann, bob], request);

    expect(result.accepted).toEqual([]);
    expect(result.refused).toEqual([
      expect.objectContaining({ invitation: ann, noKey: true }),
      expect.objectContaining({ invitation: bob, noKey: false }),
    ]);
  });

  it("keeps the responses of the accepted invitations for their warnings", async () => {
    vi.mocked(setRoomSecurity).mockResolvedValue({
      members: [],
      warning: "Quota",
    });

    const result = await sendPrivateRoomInvitations(ROOM_ID, [ann], request);

    expect(result.responses).toEqual([{ members: [], warning: "Quota" }]);
  });
});

describe("prepareNewOwner", () => {
  const request = {
    roomId: ROOM_ID,
    candidateId: "u-bob",
    currentUserId: "u-ann",
    identity,
  };

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("Missing entries wrapped before the transfer", async () => {
    vi.mocked(getRoomMissingFileKeys).mockResolvedValue([
      { userId: "u-bob", fileIds: [1, 2] },
    ]);
    vi.mocked(rewrapMissingFilesForMember).mockResolvedValue({
      fileResults: [ok(1), ok(2)],
      skippedMembers: [],
      missingFileIdsByMember: {},
    });

    await expect(prepareNewOwner(request)).resolves.toEqual({
      missingFileIds: [],
    });

    expect(getRoomMissingFileKeys).toHaveBeenCalledWith(ROOM_ID, ["u-bob"]);
    const [roomId, userId, fileIds, options] = vi.mocked(
      rewrapMissingFilesForMember,
    ).mock.calls[0];
    expect([roomId, userId, fileIds]).toEqual([ROOM_ID, "u-bob", [1, 2]]);
    expect(options).toMatchObject({ currentUserId: "u-ann", identity });
    // Silent: a changed key is refused, never asked about.
    await expect(options.onKeyChange?.({} as never)).resolves.toBe("refuse");
  });

  it("Nothing missing", async () => {
    vi.mocked(getRoomMissingFileKeys).mockResolvedValue([
      { userId: "u-carol", fileIds: [1] },
    ]);

    await expect(prepareNewOwner(request)).resolves.toEqual({
      missingFileIds: [],
    });

    expect(rewrapMissingFilesForMember).not.toHaveBeenCalled();
  });

  it("Entries still missing", async () => {
    vi.mocked(getRoomMissingFileKeys).mockResolvedValue([
      { userId: "u-bob", fileIds: [1, 2, 3] },
    ]);
    vi.mocked(rewrapMissingFilesForMember).mockResolvedValue({
      fileResults: [ok(1), failed(2), ok(3)],
      skippedMembers: [],
      missingFileIdsByMember: { "u-bob": [2, 3] },
    });

    await expect(prepareNewOwner(request)).resolves.toEqual({
      missingFileIds: [2, 3],
    });
  });

  it("Candidate with a refused key change", async () => {
    vi.mocked(getRoomMissingFileKeys).mockResolvedValue([
      { userId: "u-bob", fileIds: [1, 2] },
    ]);
    vi.mocked(rewrapMissingFilesForMember).mockResolvedValue({
      fileResults: [],
      skippedMembers: [{ id: "u-bob", reason: "key-mismatch-refused" }],
      missingFileIdsByMember: {},
    });

    await expect(prepareNewOwner(request)).resolves.toEqual({
      missingFileIds: [1, 2],
    });
  });
});

describe("countMissingFilesOfRefusedOwnerChange", () => {
  const conflict = Object.assign(new Error("Conflict"), {
    response: { status: 409 },
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("Transfer refused by the server", async () => {
    vi.mocked(getRoomMissingFileKeys).mockResolvedValue([
      { userId: "U-BOB", fileIds: [4, 5] },
      { userId: "u-carol", fileIds: [6] },
    ]);

    await expect(
      countMissingFilesOfRefusedOwnerChange(conflict, ROOM_ID, "u-bob"),
    ).resolves.toBe(2);
    expect(getRoomMissingFileKeys).toHaveBeenCalledWith(ROOM_ID, ["u-bob"]);
  });

  it("Other refusals count no file", async () => {
    const forbidden = Object.assign(new Error("Forbidden"), {
      response: { status: 403 },
    });

    await expect(
      countMissingFilesOfRefusedOwnerChange(forbidden, ROOM_ID, "u-bob"),
    ).resolves.toBe(0);
    expect(getRoomMissingFileKeys).not.toHaveBeenCalled();
  });

  it("Missing files cannot be listed", async () => {
    vi.mocked(getRoomMissingFileKeys).mockRejectedValue(new Error("403"));

    await expect(
      countMissingFilesOfRefusedOwnerChange(conflict, ROOM_ID, "u-bob"),
    ).resolves.toBe(0);
  });
});

describe("verifyInvitees", () => {
  const invitees = [
    { id: "u-ann", displayName: "Ann" },
    { id: "u-bob", displayName: "Bob" },
  ];

  afterEach(() => {
    vi.resetAllMocks();
  });

  const many = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: `u-${i}`,
      displayName: `User ${i}`,
    }));

  it("Large invitation", async () => {
    vi.mocked(getRoomCandidateKeys).mockImplementation(async (_room, ids) =>
      ids.map((userId) => ({ id: `${userId}-key`, userId, publicKey: "pk" })),
    );
    vi.mocked(validateMembersForEncryption).mockResolvedValue({
      valid: [],
      skipped: [],
    });

    await verifyInvitees({
      roomId: ROOM_ID,
      invitees: many(95),
      currentUserId: "u-me",
    });

    const batches = vi.mocked(getRoomCandidateKeys).mock.calls.map(
      ([, ids]) => ids.length,
    );
    expect(batches).toEqual([40, 40, 15]);
    const keys = vi.mocked(validateMembersForEncryption).mock.calls[0][5];
    expect(keys?.size).toBe(95);
  });

  it("One batch fails", async () => {
    vi.mocked(getRoomCandidateKeys)
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error("414"));

    await expect(
      verifyInvitees({
        roomId: ROOM_ID,
        invitees: many(95),
        currentUserId: "u-me",
      }),
    ).rejects.toThrow("414");
    expect(getRoomCandidateKeys).toHaveBeenCalledTimes(2);
    expect(validateMembersForEncryption).not.toHaveBeenCalled();
  });

  it("Order of operations: the invitees' keys come from the prospective members route and go through the verification", async () => {
    vi.mocked(getRoomCandidateKeys).mockResolvedValue([
      { id: "ann-key", userId: "u-ann", publicKey: "pk-ann" },
    ]);
    vi.mocked(validateMembersForEncryption).mockResolvedValue({
      valid: [{ id: "u-ann", publicKey: "pk-ann" }],
      skipped: [{ id: "u-bob", displayName: "Bob", reason: "no-key" }],
    });

    const result = await verifyInvitees({
      roomId: ROOM_ID,
      invitees,
      currentUserId: "u-me",
    });

    expect(getRoomCandidateKeys).toHaveBeenCalledWith(ROOM_ID, [
      "u-ann",
      "u-bob",
    ]);
    const [roomId, memberIds, scope, resolver, names, keys] = vi.mocked(
      validateMembersForEncryption,
    ).mock.calls[0];
    expect([roomId, memberIds, scope, resolver]).toEqual([
      ROOM_ID,
      ["u-ann", "u-bob"],
      "u-me",
      undefined,
    ]);
    expect(names).toEqual({ "u-ann": "Ann", "u-bob": "Bob" });
    expect(keys?.get("u-ann")).toEqual({
      userId: "u-ann",
      publicKey: "pk-ann",
      publicKeyId: "ann-key",
    });
    expect(keys?.has("u-bob")).toBe(false);
    expect(result).toEqual({
      verified: [{ id: "u-ann", publicKey: "pk-ann", displayName: "Ann" }],
      skipped: [
        { id: "u-bob", displayName: "Bob", reason: "no-key", notInvited: true },
      ],
    });
  });

  it("asks nothing without invitees", async () => {
    await expect(
      verifyInvitees({ roomId: ROOM_ID, invitees: [], currentUserId: "u-me" }),
    ).resolves.toEqual({ verified: [], skipped: [] });
    expect(getRoomCandidateKeys).not.toHaveBeenCalled();
  });
});

describe("rewrapForInvitedMembers", () => {
  const newMembers = [
    { id: "u-ann", displayName: "Ann" },
    { id: "u-bob", displayName: "Bob" },
    { id: "u-cid", displayName: "Cid" },
  ];
  const onProgress = vi.fn();
  const rewrap = (
    extra: Partial<Parameters<typeof rewrapForInvitedMembers>[0]> = {},
  ) =>
    rewrapForInvitedMembers({
      t,
      roomId: ROOM_ID,
      newMembers,
      currentUserId: "u-me",
      identity,
      onProgress,
      ...extra,
    });

  beforeEach(() => {
    vi.mocked(backfillEncryptedFilesForRoomMembers).mockResolvedValue(
      undefined as never,
    );
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("reports the invite and starts the backfill when every file is wrapped for every member", async () => {
    vi.mocked(addMembersToEncryptedRoom).mockImplementation(
      async (_roomId, _members, options) => {
        options?.onProgress?.(1, 3);
        return {
          fileResults: [ok(1), ok(2), ok(3)],
          skippedMembers: [],
          missingFileIdsByMember: {},
        };
      },
    );

    const notices = await rewrap();

    expect(notices).toEqual([{ level: "success", text: "Common:UsersInvited" }]);
    expect(addMembersToEncryptedRoom).toHaveBeenCalledWith(
      ROOM_ID,
      newMembers,
      expect.objectContaining({ currentUserId: "u-me", identity }),
    );
    expect(onProgress).toHaveBeenNthCalledWith(1, { percent: 33 });
    expect(onProgress).toHaveBeenLastCalledWith({
      percent: 100,
      completed: true,
      alert: false,
    });

    expect(backfillEncryptedFilesForRoomMembers).toHaveBeenCalledWith(
      ROOM_ID,
      expect.objectContaining({ currentUserId: "u-me", identity }),
    );
    const options = vi.mocked(backfillEncryptedFilesForRoomMembers).mock
      .calls[0][1];
    await expect(options?.onKeyChange?.({} as never)).resolves.toBe("refuse");
  });

  it("names the members skipped for a missing key and for a refused key change, without the invite notice", async () => {
    vi.mocked(addMembersToEncryptedRoom).mockResolvedValue({
      fileResults: [ok(1)],
      skippedMembers: [
        { id: "u-ann", reason: "no-key" },
        { id: "u-bob", displayName: "Robert", reason: "key-mismatch-refused" },
        { id: "u-zed", reason: "no-key" },
      ],
    } as never);

    const notices = await rewrap();

    expect(notices).toEqual([
      {
        level: "warning",
        text: `Common:EncryptedSkippedNoKeys ${JSON.stringify({ users: "Ann, u-zed" })}`,
        namesLeftOut: true,
      },
      {
        level: "warning",
        text: `Common:EncryptedSkippedKeyMismatch ${JSON.stringify({ users: "Robert" })}`,
        namesLeftOut: true,
      },
    ]);
    expect(onProgress).toHaveBeenLastCalledWith({
      percent: 100,
      completed: true,
      alert: true,
    });
    expect(backfillEncryptedFilesForRoomMembers).toHaveBeenCalledTimes(1);
  });

  it("Mixed invitation: the invitees skipped before the grant are reported with the re-wrap's own and are not granted", async () => {
    vi.mocked(addMembersToEncryptedRoom).mockResolvedValue({
      fileResults: [ok(1)],
      skippedMembers: [],
      missingFileIdsByMember: {},
    });
    const onOutcome = vi.fn();

    const notices = await rewrapForInvitedMembers({
      t,
      roomId: ROOM_ID,
      newMembers: [newMembers[0]],
      skippedBeforeGrant: [
        { id: "u-dan", displayName: "Dan", reason: "no-key", notInvited: true },
      ],
      currentUserId: "u-me",
      identity,
      onProgress,
      onOutcome,
    });

    // Invitee has no key
    expect(notices).toEqual([
      {
        level: "warning",
        text: 'Common:EncryptedInviteNoKey {"users":"Dan"}',
        namesLeftOut: true,
      },
    ]);
    expect(onOutcome).toHaveBeenCalledWith({
      granted: [newMembers[0]],
      pending: [],
      skipped: [
        { id: "u-dan", displayName: "Dan", reason: "no-key", notInvited: true },
      ],
    });
    expect(onProgress).toHaveBeenLastCalledWith({
      percent: 100,
      completed: true,
      alert: true,
    });
  });

  it("Invitation by a user who replaced their key", async () => {
    vi.mocked(addMembersToEncryptedRoom).mockResolvedValue({
      fileResults: [
        ok(1),
        { ...failed(2), keyReplaced: true },
        { ...failed(3), keyReplaced: true },
      ],
      skippedMembers: [],
      missingFileIdsByMember: { [newMembers[0].id]: [2, 3] },
    } as never);
    const onOutcome = vi.fn();

    const notices = await rewrap({ onOutcome });

    expect(notices).toEqual([
      {
        level: "warning",
        text: `Common:PrivateRoomReplacedKeyBarText_other ${JSON.stringify({ count: 2 })}`,
      },
    ]);
    expect(onOutcome).toHaveBeenCalledWith(
      expect.objectContaining({ keyReplacedFileIds: [2, 3] }),
    );
  });

  it("Mixed causes", async () => {
    vi.mocked(addMembersToEncryptedRoom).mockResolvedValue({
      fileResults: [{ ...failed(2), keyReplaced: true }, failed(3)],
      skippedMembers: [],
    } as never);

    const notices = await rewrap();

    expect(notices).toEqual([
      {
        level: "warning",
        text: `Common:EncryptedReencryptPartialFailure ${JSON.stringify({ count: 2 })}`,
      },
    ]);
  });

  it("warns with the count of files left without the new members' entries", async () => {
    vi.mocked(addMembersToEncryptedRoom).mockResolvedValue({
      fileResults: [ok(1), failed(2), failed(3)],
      skippedMembers: [],
    } as never);

    const notices = await rewrap();

    expect(notices).toEqual([
      {
        level: "warning",
        text: `Common:EncryptedReencryptPartialFailure ${JSON.stringify({ count: 2 })}`,
      },
    ]);
    expect(onProgress).toHaveBeenLastCalledWith({
      percent: 100,
      completed: true,
      alert: true,
    });
  });

  it("reports the failed re-encryption and ends the progress when the re-wrap rejects", async () => {
    vi.mocked(addMembersToEncryptedRoom).mockRejectedValue(new Error("down"));
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const notices = await rewrap();

    expect(notices).toEqual([
      { level: "error", text: "Common:EncryptedReencryptFailed" },
    ]);
    expect(onProgress).toHaveBeenLastCalledWith({
      percent: 100,
      completed: true,
      alert: true,
    });
    expect(backfillEncryptedFilesForRoomMembers).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("Mixed invitation: the outcome sorts the invitees into granted, pending and skipped", async () => {
    vi.mocked(addMembersToEncryptedRoom).mockResolvedValue({
      fileResults: [ok(1), failed(2)],
      skippedMembers: [{ id: "u-cid", reason: "no-key" }],
      missingFileIdsByMember: { "u-bob": [2] },
    } as never);
    const onOutcome = vi.fn();

    await rewrapForInvitedMembers({
      t,
      roomId: ROOM_ID,
      newMembers: [
        { id: "u-ann", displayName: "Ann" },
        { id: "u-bob", displayName: "Bob" },
        { id: "u-cid", displayName: "Cid" },
      ],
      currentUserId: "u-me",
      identity,
      onProgress,
      onOutcome,
    });

    expect(onOutcome).toHaveBeenCalledWith({
      granted: [{ id: "u-ann", displayName: "Ann" }],
      pending: [
        { member: { id: "u-bob", displayName: "Bob" }, missingFileIds: [2] },
      ],
      skipped: [{ id: "u-cid", displayName: "Cid", reason: "no-key" }],
    });
  });

  it("Some files fail: the invitee left without some files is recorded as pending access, and a granted one is cleared", async () => {
    pendingAccessStore.record({
      roomId: ROOM_ID,
      userId: "u-ann",
      missingFileIds: [1],
    });
    vi.mocked(addMembersToEncryptedRoom).mockResolvedValue({
      fileResults: [ok(1), failed(2)],
      skippedMembers: [],
      missingFileIdsByMember: { "u-bob": [2] },
    } as never);

    await rewrapForInvitedMembers({
      t,
      roomId: ROOM_ID,
      newMembers: [
        { id: "u-ann", displayName: "Ann" },
        { id: "u-bob", displayName: "Bob" },
      ],
      currentUserId: "u-me",
      identity,
      onProgress,
    });

    expect(pendingAccessStore.get(ROOM_ID, "u-ann")).toBeUndefined();
    expect(pendingAccessStore.get(ROOM_ID, "u-bob")).toEqual({
      roomId: ROOM_ID,
      userId: "u-bob",
      missingFileIds: [2],
    });
    pendingAccessStore.clear(ROOM_ID, "u-bob");
  });

  it("Re-encryption fails as a whole: every invitee is marked pending and recorded as missing all files", async () => {
    vi.mocked(addMembersToEncryptedRoom).mockRejectedValue(new Error("down"));
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const onOutcome = vi.fn();

    await rewrapForInvitedMembers({
      t,
      roomId: ROOM_ID,
      newMembers: [{ id: "u-ann", displayName: "Ann" }],
      currentUserId: "u-me",
      identity,
      onProgress,
      onOutcome,
    });

    expect(onOutcome).toHaveBeenCalledWith({
      granted: [],
      pending: [
        { member: { id: "u-ann", displayName: "Ann" }, missingFileIds: [] },
      ],
      skipped: [],
      failed: true,
    });
    expect(pendingAccessStore.get(ROOM_ID, "u-ann")).toEqual({
      roomId: ROOM_ID,
      userId: "u-ann",
      missingFileIds: "all",
    });
    pendingAccessStore.clear(ROOM_ID, "u-ann");
    consoleError.mockRestore();
  });

  it("keeps the notices when the backfill fails", async () => {
    allowConsoleError(/Post-invite backfill failed/);
    vi.mocked(addMembersToEncryptedRoom).mockResolvedValue({
      fileResults: [ok(1)],
      skippedMembers: [],
    } as never);
    vi.mocked(backfillEncryptedFilesForRoomMembers).mockRejectedValue(
      new Error("down"),
    );

    await expect(rewrap()).resolves.toEqual([
      { level: "success", text: "Common:UsersInvited" },
    ]);
  });
});

describe("retryPendingAccess", () => {
  const bob = { id: "u-bob", displayName: "Bob" };
  const onProgress = vi.fn();
  const retry = () =>
    retryPendingAccess({
      t,
      roomId: ROOM_ID,
      member: bob,
      currentUserId: "u-me",
      identity,
      onProgress,
    });
  const recordBob = (missingFileIds: number[] | "all") =>
    pendingAccessStore.record({ roomId: ROOM_ID, userId: "u-bob", missingFileIds });

  afterEach(() => {
    pendingAccessStore.clear(ROOM_ID, "u-bob");
    vi.resetAllMocks();
  });

  it("Retry succeeds: every missing file is wrapped again, the record is cleared and access is reported restored", async () => {
    recordBob([2, 3]);
    vi.mocked(rewrapMissingFilesForMember).mockResolvedValue({
      fileResults: [ok(2), ok(3)],
      skippedMembers: [],
      missingFileIdsByMember: {},
    });

    const notice = await retry();

    expect(rewrapMissingFilesForMember).toHaveBeenCalledWith(
      ROOM_ID,
      "u-bob",
      [2, 3],
      expect.objectContaining({ currentUserId: "u-me", identity }),
    );
    expect(notice).toEqual({
      level: "success",
      text: `Common:EncryptedAccessRestored ${JSON.stringify({ user: "Bob" })}`,
    });
    expect(pendingAccessStore.get(ROOM_ID, "u-bob")).toBeUndefined();
    expect(onProgress).toHaveBeenLastCalledWith({
      percent: 100,
      completed: true,
      alert: false,
    });
  });

  it("Retry still fails: the record keeps the files still missing and the partial failure is reported with their count", async () => {
    recordBob([2, 3]);
    vi.mocked(rewrapMissingFilesForMember).mockResolvedValue({
      fileResults: [ok(2), failed(3)],
      skippedMembers: [],
      missingFileIdsByMember: { "u-bob": [3] },
    });

    const notice = await retry();

    expect(notice).toEqual({
      level: "warning",
      text: `Common:EncryptedReencryptPartialFailure ${JSON.stringify({ count: 1 })}`,
    });
    expect(pendingAccessStore.get(ROOM_ID, "u-bob")?.missingFileIds).toEqual([
      3,
    ]);
  });

  it("Retry by the same user", async () => {
    recordBob([3]);
    vi.mocked(rewrapMissingFilesForMember).mockResolvedValue({
      fileResults: [{ ...failed(3), keyReplaced: true }],
      skippedMembers: [],
      missingFileIdsByMember: { "u-bob": [3] },
    });

    const notice = await retry();

    expect(notice).toEqual({
      level: "warning",
      text: `Common:PrivateRoomReplacedKeyBarText_one ${JSON.stringify({ count: 1 })}`,
    });
    expect(pendingAccessStore.get(ROOM_ID, "u-bob")?.missingFileIds).toEqual([
      3,
    ]);
  });

  it("Re-encryption fails as a whole: the retry wraps every encrypted file of the room for the member", async () => {
    recordBob("all");
    vi.mocked(addMembersToEncryptedRoom).mockResolvedValue({
      fileResults: [ok(1)],
      skippedMembers: [],
      missingFileIdsByMember: {},
    });

    const notice = await retry();

    expect(addMembersToEncryptedRoom).toHaveBeenCalledWith(
      ROOM_ID,
      [bob],
      expect.objectContaining({ currentUserId: "u-me", identity }),
    );
    expect(rewrapMissingFilesForMember).not.toHaveBeenCalled();
    expect(notice?.level).toBe("success");
    expect(pendingAccessStore.get(ROOM_ID, "u-bob")).toBeUndefined();
  });

  it("keeps the record when the member's changed key is refused", async () => {
    recordBob([2]);
    vi.mocked(rewrapMissingFilesForMember).mockResolvedValue({
      fileResults: [ok(2)],
      skippedMembers: [{ id: "u-bob", reason: "key-mismatch-refused" }],
      missingFileIdsByMember: {},
    });

    const notice = await retry();

    expect(notice).toEqual({
      level: "warning",
      text: `Common:EncryptedSkippedKeyMismatch ${JSON.stringify({ users: "Bob" })}`,
    });
    expect(pendingAccessStore.get(ROOM_ID, "u-bob")?.missingFileIds).toEqual([
      2,
    ]);
  });

  it("keeps the record and reports the failure when the retry rejects", async () => {
    recordBob([2]);
    vi.mocked(rewrapMissingFilesForMember).mockRejectedValue(new Error("down"));
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const notice = await retry();

    expect(notice).toEqual({
      level: "error",
      text: "Common:EncryptedReencryptFailed",
    });
    expect(pendingAccessStore.get(ROOM_ID, "u-bob")).toBeDefined();
    consoleError.mockRestore();
  });

  it("does nothing for a member without a record", async () => {
    const notice = await retry();

    expect(notice).toBeNull();
    expect(rewrapMissingFilesForMember).not.toHaveBeenCalled();
    expect(addMembersToEncryptedRoom).not.toHaveBeenCalled();
  });
});

describe("rewrapPendingAccessOfMember", () => {
  const bob = { id: "u-bob", displayName: "Bob" };

  afterEach(() => {
    pendingAccessStore.clear(ROOM_ID, "u-bob");
    pendingAccessStore.clear(ROOM_ID + 1, "u-bob");
    vi.resetAllMocks();
  });

  it("Key trusted after a refusal: the files the member missed are wrapped again in every room they are recorded for", async () => {
    pendingAccessStore.addMissingFiles(ROOM_ID, "u-bob", [2]);
    pendingAccessStore.addMissingFiles(ROOM_ID + 1, "u-bob", [5]);
    vi.mocked(rewrapMissingFilesForMember).mockImplementation(
      async (_roomId, _userId, fileIds) => ({
        fileResults: fileIds.map(ok),
        skippedMembers: [],
        missingFileIdsByMember: {},
      }),
    );

    const notices = await rewrapPendingAccessOfMember({
      t,
      member: bob,
      currentUserId: "u-me",
      identity,
    });

    expect(vi.mocked(rewrapMissingFilesForMember).mock.calls).toEqual([
      [ROOM_ID, "u-bob", [2], expect.objectContaining({ currentUserId: "u-me" })],
      [ROOM_ID + 1, "u-bob", [5], expect.objectContaining({ currentUserId: "u-me" })],
    ]);
    expect(notices.map((notice) => notice.level)).toEqual([
      "success",
      "success",
    ]);
    expect(pendingAccessStore.listForUser("u-bob")).toEqual([]);
  });

  it("runs one retry at a time for a member in a room", async () => {
    pendingAccessStore.addMissingFiles(ROOM_ID, "u-bob", [2]);
    let finish: () => void = () => {};
    vi.mocked(rewrapMissingFilesForMember).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () =>
            resolve({
              fileResults: [ok(2)],
              skippedMembers: [],
              missingFileIdsByMember: {},
            });
        }),
    );
    const retry = () =>
      retryPendingAccess({
        t,
        roomId: ROOM_ID,
        member: bob,
        currentUserId: "u-me",
        identity,
        onProgress: () => {},
      });

    const first = retry();
    const second = await retry();
    finish();

    expect(second).toBeNull();
    expect((await first)?.level).toBe("success");
    expect(rewrapMissingFilesForMember).toHaveBeenCalledTimes(1);
  });
});

describe("loadPendingAccess", () => {
  const OTHER_ROOM_ID = 9200;
  const forget = () => {
    for (const roomId of [ROOM_ID, OTHER_ROOM_ID]) {
      for (const userId of ["u-ann", "u-bob"]) {
        pendingAccessStore.clear(roomId, userId);
      }
    }
  };

  beforeEach(forget);
  afterEach(forget);

  it("Marker after a reload", async () => {
    vi.mocked(getRoomMissingFileKeys).mockResolvedValue([
      { userId: "u-bob", fileIds: [1, 2] },
    ]);

    await loadPendingAccess(ROOM_ID);

    expect(getRoomMissingFileKeys).toHaveBeenCalledWith(ROOM_ID);
    expect(pendingAccessStore.get(ROOM_ID, "u-bob")).toEqual({
      roomId: ROOM_ID,
      userId: "u-bob",
      missingFileIds: [1, 2],
    });
    expect(pendingAccessStore.get(ROOM_ID, "u-ann")).toBeUndefined();
  });

  it("Own entry removed: the report lists the file", async () => {
    vi.mocked(getRoomMissingFileKeys).mockResolvedValue([
      { userId: "u-bob", fileIds: [5] },
    ]);

    await loadPendingAccess(ROOM_ID);

    expect(pendingAccessStore.get(ROOM_ID, "u-bob")?.missingFileIds).toEqual([5]);
  });

  it("Link entry among the keys of a room", async () => {
    vi.mocked(getRoomMissingFileKeys).mockResolvedValue([
      { userId: "u-bob", fileIds: [1] },
      { userId: "u-ann", fileIds: [1, 2], isLink: true },
    ]);

    await loadPendingAccess(ROOM_ID);

    expect(pendingAccessStore.get(ROOM_ID, "u-bob")).toBeDefined();
    expect(pendingAccessStore.get(ROOM_ID, "u-ann")).toBeUndefined();
  });

  it("Member who misses nothing any more", async () => {
    pendingAccessStore.record({
      roomId: ROOM_ID,
      userId: "u-bob",
      missingFileIds: "all",
    });
    pendingAccessStore.record({
      roomId: OTHER_ROOM_ID,
      userId: "u-bob",
      missingFileIds: [7],
    });
    vi.mocked(getRoomMissingFileKeys).mockResolvedValue([]);

    await loadPendingAccess(ROOM_ID);

    expect(pendingAccessStore.get(ROOM_ID, "u-bob")).toBeUndefined();
    expect(pendingAccessStore.get(OTHER_ROOM_ID, "u-bob")?.missingFileIds).toEqual(
      [7],
    );
  });

  it("Caller who may not read the list", async () => {
    pendingAccessStore.record({
      roomId: ROOM_ID,
      userId: "u-bob",
      missingFileIds: [3],
    });
    vi.mocked(getRoomMissingFileKeys).mockRejectedValue({
      response: { status: 403 },
    });

    await loadPendingAccess(ROOM_ID);

    expect(pendingAccessStore.get(ROOM_ID, "u-bob")?.missingFileIds).toEqual([
      3,
    ]);
  });

  it("Record written while the list was loading", async () => {
    let answer!: (list: { userId: string; fileIds: number[] }[]) => void;
    vi.mocked(getRoomMissingFileKeys).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );

    const loading = loadPendingAccess(ROOM_ID);
    pendingAccessStore.record({
      roomId: ROOM_ID,
      userId: "u-ann",
      missingFileIds: [5],
    });
    pendingAccessStore.clear(ROOM_ID, "u-bob");
    answer([{ userId: "u-bob", fileIds: [1] }]);
    await loading;

    expect(pendingAccessStore.get(ROOM_ID, "u-ann")?.missingFileIds).toEqual([
      5,
    ]);
    expect(pendingAccessStore.get(ROOM_ID, "u-bob")).toBeUndefined();
  });
});

// Spec: private-rooms/room-membership, "An invitation that invited nobody keeps the invite form"
describe("notInvitedReasons", () => {
  it("Only invitee has no key", () => {
    expect(
      notInvitedReasons(t, [
        { id: "u-bob", displayName: "Bob", reason: "no-key", notInvited: true },
      ]),
    ).toEqual(['Common:EncryptedInviteNoKey {"users":"Bob"}']);
  });

  it("Every invitee refused: a missing key is one sentence, whoever found it", () => {
    expect(
      notInvitedReasons(
        t,
        [
          { id: "u-bob", displayName: "Bob", reason: "no-key", notInvited: true },
          { id: "u-kim", displayName: "Kim", reason: "key-mismatch-refused" },
        ],
        [
          { member: { id: "u-eve", displayName: "Eve" }, noKey: true },
          { member: { id: "u-sam" }, noKey: false },
        ],
      ),
    ).toEqual([
      'Common:EncryptedInviteNoKey {"users":"Bob, Eve"}',
      'Common:EncryptedSkippedKeyMismatch {"users":"Kim"}',
      'Common:EncryptedInviteFailed {"users":"u-sam"}',
    ]);
  });

  it("names nobody when nobody was left out", () => {
    expect(notInvitedReasons(t, [], [])).toEqual([]);
  });
});

describe("A peer key that could not be checked is reported per operation", () => {
  it.each(["key-unchecked", "key-unusable"] as const)(
    "Invitee whose key could not be checked: %s",
    (reason) => {
      const skipped = [
        { id: "u-bob", displayName: "Bob", reason, notInvited: true as const },
      ];

      expect(notInvitedReasons(t, skipped)).toEqual([
        'Common:EncryptedInviteFailed {"users":"Bob"}',
      ]);
      expect(skippedMemberNotices(t, skipped)).toEqual([
        {
          level: "warning",
          text: 'Common:EncryptedInviteFailed {"users":"Bob"}',
          namesLeftOut: true,
        },
      ]);
    },
  );
});

describe("getNewOwnerKeyRefusal", () => {
  const t = ((key: string, values?: object) =>
    values ? `${key} ${JSON.stringify(values)}` : key) as unknown as TFunction;

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("Candidate left the room meanwhile", async () => {
    vi.mocked(getRoomMembers).mockResolvedValue({
      items: [{ subjectType: 0, sharedTo: { id: "u-ann" } }],
      total: 1,
    } as never);

    const refusal = await getNewOwnerKeyRefusal(
      t,
      ROOM_ID,
      { id: "u-bob", label: "Bob" },
      "u-me",
    );

    expect(refusal).toBe(
      'Common:EncryptedChangeOwnerNotMember {"user":"Bob"}',
    );
    expect(validateMembersForEncryption).not.toHaveBeenCalled();
  });

  it("Members cannot be read when the candidate is chosen", async () => {
    vi.mocked(getRoomMembers).mockRejectedValue(new Error("403"));

    await expect(
      getNewOwnerKeyRefusal(t, ROOM_ID, { id: "u-ann" }, "u-me"),
    ).resolves.toBe("Common:OwnerCandidatesLoadFailed");
  });

  it("Member with a verified key", async () => {
    vi.mocked(getRoomMembers).mockResolvedValue({
      items: [{ subjectType: 0, sharedTo: { id: "u-ann" } }],
      total: 1,
    } as never);
    vi.mocked(validateMembersForEncryption).mockResolvedValue({
      valid: [{ id: "u-ann", publicKey: "pk" }],
      skipped: [],
    } as never);

    await expect(
      getNewOwnerKeyRefusal(t, ROOM_ID, { id: "u-ann" }, "u-me"),
    ).resolves.toBeNull();
  });
});

describe("Texts that say access cannot be restored have a wording for a portal with a recovery key: re-wrap of files for a replaced key", () => {
  const textWith = (hasRecoveryKey: boolean) => {
    const view = render(
      createElement(HasRecoveryKeyProvider, { value: hasRecoveryKey }),
    );
    const text = reencryptFailureText(t, [1, 2], [1, 2]);
    view.unmount();
    return text;
  };

  it("Without a recovery key the text is the former one", () => {
    expect(textWith(false)).toBe(
      `Common:PrivateRoomReplacedKeyBarText_other ${JSON.stringify({ count: 2 })}`,
    );
  });

  it("With a recovery key the text is the new one", () => {
    expect(textWith(true)).toBe(
      `Common:PrivateRoomReplacedKeyBarTextWithRecoveryKey ${JSON.stringify({ count: 2 })}`,
    );
  });
});

describe("File keys of the room changed elsewhere", () => {
  const announce = (data: unknown) => {
    const handler = vi
      .mocked(SocketHelper!.on)
      .mock.calls.find(([event]) => String(event) === "s:change-room-file-keys")![1] as (d: unknown) => void;
    handler(data);
  };
  const withKey = (hasRecoveryKey: boolean) =>
    render(createElement(HasRecoveryKeyProvider, { value: hasRecoveryKey }));

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    pendingAccessStore.clear(ROOM_ID, "u-bob");
  });

  it("With a recovery key the pending markers are read again", async () => {
    vi.mocked(getRoomMissingFileKeys).mockResolvedValue([{ userId: "u-bob", fileIds: [3] }]);
    const view = withKey(true);
    const stop = watchRoomFileKeys(ROOM_ID);

    announce({ id: ROOM_ID + 1 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(getRoomMissingFileKeys).not.toHaveBeenCalled();
    announce({ id: ROOM_ID });
    await vi.advanceTimersByTimeAsync(1000);

    expect(pendingAccessStore.get(ROOM_ID, "u-bob")?.missingFileIds).toEqual([3]);
    stop();
    expect(SocketHelper!.off).toHaveBeenCalledWith("s:change-room-file-keys", expect.any(Function));
    view.unmount();
  });

  it("Many changes in a row", async () => {
    let answer: () => void = () => undefined;
    vi.mocked(getRoomMissingFileKeys).mockImplementation(
      () => new Promise((resolve) => (answer = () => resolve([]))),
    );
    const view = withKey(true);
    const stop = watchRoomFileKeys(ROOM_ID);

    for (let i = 0; i < 5; i += 1) announce({ id: ROOM_ID });
    await vi.advanceTimersByTimeAsync(1000);
    expect(getRoomMissingFileKeys).toHaveBeenCalledTimes(1);

    // Changes during the request lead to one more, after it.
    for (let i = 0; i < 5; i += 1) announce({ id: ROOM_ID });
    await vi.advanceTimersByTimeAsync(5000);
    expect(getRoomMissingFileKeys).toHaveBeenCalledTimes(1);
    answer();
    await vi.advanceTimersByTimeAsync(1000);
    expect(getRoomMissingFileKeys).toHaveBeenCalledTimes(2);

    announce({ id: ROOM_ID });
    stop();
    answer();
    await vi.advanceTimersByTimeAsync(5000);
    expect(getRoomMissingFileKeys).toHaveBeenCalledTimes(2);
    view.unmount();
  });

  it("Without a recovery key nothing is read", async () => {
    const view = withKey(false);
    const stop = watchRoomFileKeys(ROOM_ID);

    announce({ id: ROOM_ID });
    await vi.advanceTimersByTimeAsync(2000);

    expect(getRoomMissingFileKeys).not.toHaveBeenCalled();
    stop();
    view.unmount();
  });
});
