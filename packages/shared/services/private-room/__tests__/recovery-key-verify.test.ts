// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { createHash } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  TRecoveryKeyRoom,
  TRecoveryKeyRoomWrap,
} from "../../../api/privacy/types";

type Outcome = "good" | "bad" | "unchecked" | "missing";
type FakeRoom = { room: TRecoveryKeyRoom; files: { fileId: number; outcome: Outcome; wrap?: string }[] };

const server = vi.hoisted(() => ({
  rooms: [] as FakeRoom[],
  roomsPage: 100,
  wrapsPage: 1000,
  refuseWraps: new Set<number>(),
  refuseHeaders: new Set<number>(),
  verifiedStatus: 200,
  /** The answers of the room list so far: each names its own time. */
  listed: 0,
  deleteStatus: new Map<number, { status: number; type?: string }>(),
  deleted: [] as { roomId: number; keyId: string; fileIds: number[]; passwordHash: string }[],
}));

const PASSWORD_REFUSED_TYPE = "ASC.Files.Core.Helpers.RecoveryKeyPasswordRefusedException";
const PASSWORD_BLOCKED_TYPE = "ASC.Files.Core.Helpers.RecoveryKeyPasswordBlockedException";

const refusal = (status: number, type?: string) =>
  Object.assign(new Error(String(status)), {
    response: { status, data: type ? { error: { type } } : undefined },
  });

vi.mock("../../../api/privacy", () => ({
  getRecoveryKeyRooms: vi.fn(async (afterRoomId = 0) => {
    const after = server.rooms
      .map((item) => item.room)
      .filter((room) => room.roomId > afterRoomId)
      .sort((a, b) => a.roomId - b.roomId);
    const rooms = after.slice(0, server.roomsPage);
    server.listed += 1;
    return { total: server.rooms.length, hasMore: after.length > rooms.length, readOn: `read-${server.listed}`, rooms };
  }),
  getRecoveryKeyRoomWraps: vi.fn(async (roomId: number, afterFileId = 0) => {
    if (server.refuseWraps.has(roomId)) throw refusal(403);
    const files = server.rooms
      .find((item) => item.room.roomId === roomId)!
      .files.filter((file) => file.fileId > afterFileId);
    const page = files.slice(0, server.wrapsPage);
    const wraps: TRecoveryKeyRoomWrap[] = page.map((file) => ({
      fileId: file.fileId,
      privateKeyEnc: file.wrap ?? `wrap-${file.fileId}`,
      makerId: `maker-${file.fileId}`,
    }));
    return { wraps, hasMore: files.length > page.length };
  }),
  getRecoveryKeyFileHeaders: vi.fn(async (roomId: number, fileIds: number[]) => {
    if (server.refuseHeaders.has(roomId)) throw refusal(403);
    const files = server.rooms.find((item) => item.room.roomId === roomId)!.files;
    return fileIds
      .map((fileId) => files.find((file) => file.fileId === fileId)!)
      .filter((file) => file.outcome !== "missing")
      .map((file) => ({ fileId: file.fileId, header: btoa(file.outcome) }));
  }),
  setRecoveryKeyVerified: vi.fn(async (id: string) => {
    if (server.verifiedStatus !== 200) throw refusal(server.verifiedStatus);
    return { id, verifiedOn: "2026-12-18T12:00:00Z" };
  }),
  deleteRecoveryKeyWraps: vi.fn(
    async (roomId: number, keyId: string, fileIds: number[], passwordHash: string) => {
      const answer = server.deleteStatus.get(roomId);
      if (answer) throw refusal(answer.status, answer.type);
      server.deleted.push({ roomId, keyId, fileIds, passwordHash });
      return { fileIds };
    },
  ),
}));

import {
  deleteRecoveryKeyWraps,
  getRecoveryKeyFileHeaders,
  getRecoveryKeyRoomWraps,
  setRecoveryKeyVerified,
} from "../../../api/privacy";
import { onRecoveryKeySettingsStale } from "../../encryption/recovery-key-trust";
import type { RecoverySession } from "../../encryption/recovery-session";
import {
  DELETE_BATCH,
  type VerifyBadEntry,
  deleteBadRecoveryWraps,
  hasVerifyPosition,
  recordCleanedCheck,
  verifyPositionName,
  verifyRecoveryWraps,
} from "../recovery-key-verify";
import { HEADERS_BATCH } from "../recovery-key-headers";

const USER_ID = "user-1";
const KEY_ID = "rk-1";
const POSITION = verifyPositionName(USER_ID);
const DAY = 24 * 60 * 60 * 1000;

const room = (roomId: number, extra: Partial<TRecoveryKeyRoom> = {}): TRecoveryKeyRoom => ({
  roomId,
  title: `Room ${roomId}`,
  ownerId: "owner",
  ownerDisabled: false,
  ownerRemoved: false,
  archived: false,
  totalFiles: 0,
  uncoveredFiles: 0,
  uncheckedFiles: 0,
  ...extra,
});

const files = (from: number, outcomes: Outcome[]) =>
  outcomes.map((outcome, i) => ({ fileId: from + i, outcome }));

const badEntry = (roomId: number, fileId: number, makerId = "m"): VerifyBadEntry => ({
  roomId,
  fileId,
  makerId,
  digest: createHash("sha256").update(`wrap-${fileId}`).digest("hex"),
});

/** The server holds the entries as the check read them. */
const store = (bad: VerifyBadEntry[]) => {
  server.rooms = Array.from(new Set(bad.map((entry) => entry.roomId)), (roomId) => ({
    room: room(roomId),
    files: bad
      .filter((entry) => entry.roomId === roomId)
      .map(({ fileId }) => ({ fileId, outcome: "bad" as const })),
  }));
};

const fakeSession = (keyId = KEY_ID) => {
  let open = true;
  const session = {
    keyId,
    get isOpen() {
      return open;
    },
    onClose: () => () => {},
    issue: vi.fn(),
    check: vi.fn(async ({ header }: { header: Uint8Array }) =>
      new TextDecoder().decode(header) as "good" | "bad" | "unchecked",
    ),
    close: () => {
      open = false;
    },
  };
  return session as typeof session & RecoverySession;
};

const namesIn = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i)!);

const requestedRooms = () =>
  [
    ...vi.mocked(getRecoveryKeyRoomWraps).mock.calls.map(([roomId]) => roomId),
    ...vi.mocked(getRecoveryKeyFileHeaders).mock.calls.map(([roomId]) => roomId),
  ];

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  server.rooms = [];
  server.roomsPage = 100;
  server.wrapsPage = 1000;
  server.refuseWraps = new Set();
  server.refuseHeaders = new Set();
  server.verifiedStatus = 200;
  server.listed = 0;
  server.deleteStatus = new Map();
  server.deleted = [];
});

describe("The check deletes nothing on its own", () => {
  it("Check ended with bad entries", async () => {
    server.rooms = [
      { room: room(1), files: files(10, ["good", "bad", "unchecked", "bad"]) },
      { room: room(2), files: files(20, ["bad"]) },
    ];

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(result.bad).toEqual([
      badEntry(1, 11, "maker-11"),
      badEntry(1, 13, "maker-13"),
      badEntry(2, 20, "maker-20"),
    ]);
    expect(result).toMatchObject({ good: 1, unchecked: 1, complete: true });
    expect(deleteRecoveryKeyWraps).not.toHaveBeenCalled();
  });

  it("Deletion confirmed", async () => {
    const bad: VerifyBadEntry[] = [
      badEntry(2, 21),
      badEntry(1, 11),
      badEntry(1, 12),
    ];
    store(bad);

    const result = await deleteBadRecoveryWraps({ keyId: KEY_ID, bad, passwordHash: "hash" });

    expect(result).toEqual({ deleted: 3, left: [], passwordRefused: false, passwordBlocked: false });
    expect(server.deleted).toEqual([
      { roomId: 1, keyId: KEY_ID, fileIds: [11, 12], passwordHash: "hash" },
      { roomId: 2, keyId: KEY_ID, fileIds: [21], passwordHash: "hash" },
    ]);
  });

  it("Deletion not confirmed", async () => {
    server.rooms = [{ room: room(1), files: files(10, ["bad", "bad"]) }];

    await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(deleteRecoveryKeyWraps).not.toHaveBeenCalled();
    expect(server.deleted).toEqual([]);
  });

  it("Password refused (RecoveryKeyManager.DemandPasswordAsync, RecoveryKeyPasswordRefusedException)", async () => {
    server.deleteStatus.set(1, { status: 403, type: PASSWORD_REFUSED_TYPE });
    const bad: VerifyBadEntry[] = [
      badEntry(1, 11),
      badEntry(2, 21),
    ];
    store(bad);

    const result = await deleteBadRecoveryWraps({ keyId: KEY_ID, bad, passwordHash: "hash" });

    expect(result).toEqual({ deleted: 0, left: bad, passwordRefused: true, passwordBlocked: false });
    expect(deleteRecoveryKeyWraps).toHaveBeenCalledTimes(1);
    expect(server.deleted).toEqual([]);
  });

  it("Attempts blocked (RecoveryKeyManager.DemandPasswordAsync, RecoveryKeyPasswordBlockedException)", async () => {
    server.deleteStatus.set(1, { status: 403, type: PASSWORD_BLOCKED_TYPE });
    const bad: VerifyBadEntry[] = [
      badEntry(1, 11),
      badEntry(2, 21),
    ];
    store(bad);

    const result = await deleteBadRecoveryWraps({ keyId: KEY_ID, bad, passwordHash: "hash" });

    expect(result).toEqual({ deleted: 0, left: bad, passwordRefused: false, passwordBlocked: true });
    expect(deleteRecoveryKeyWraps).toHaveBeenCalledTimes(1);
    expect(server.deleted).toEqual([]);
  });

  it("Deletion refused for a room (a 403 without a password type)", async () => {
    server.deleteStatus.set(1, { status: 403 });
    const bad: VerifyBadEntry[] = [
      badEntry(1, 11),
      badEntry(2, 21),
      badEntry(2, 22),
    ];
    store(bad);

    const result = await deleteBadRecoveryWraps({ keyId: KEY_ID, bad, passwordHash: "hash" });

    expect(result).toEqual({
      deleted: 2,
      left: [badEntry(1, 11)],
      passwordRefused: false,
      passwordBlocked: false,
    });
    expect(server.deleted).toEqual([{ roomId: 2, keyId: KEY_ID, fileIds: [21, 22], passwordHash: "hash" }]);
  });

  it("Deletion refused for a room: a failed request leaves its entries", async () => {
    vi.mocked(deleteRecoveryKeyWraps).mockRejectedValueOnce(new Error("offline"));
    const bad: VerifyBadEntry[] = [
      badEntry(1, 11),
      badEntry(2, 21),
    ];
    store(bad);

    const result = await deleteBadRecoveryWraps({ keyId: KEY_ID, bad, passwordHash: "hash" });

    expect(result).toMatchObject({ deleted: 1, left: [bad[0]], passwordRefused: false });
  });

  it("deletes 450 entries of one room in three requests", async () => {
    const bad = Array.from({ length: 450 }, (_, i) => badEntry(1, i + 1));
    store(bad);

    const result = await deleteBadRecoveryWraps({ keyId: KEY_ID, bad, passwordHash: "hash" });

    expect(result.deleted).toBe(450);
    expect(server.deleted.map((call) => call.fileIds.length)).toEqual([DELETE_BATCH, DELETE_BATCH, 50]);
  });

  // Spec: private-rooms/encryption-core, "Entry stored again since the check"
  it("Entry stored again since the check", async () => {
    server.wrapsPage = 2;
    server.rooms = [
      { room: room(1), files: files(10, ["bad", "bad", "bad", "bad"]) },
      { room: room(2), files: files(20, ["bad"]) },
    ];
    const { bad } = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });
    server.rooms[0].files[1].wrap = "wrap stored again";
    server.rooms[0].files.splice(2, 1);
    server.rooms[1].files[0].wrap = "wrap stored again";

    const result = await deleteBadRecoveryWraps({ keyId: KEY_ID, bad, passwordHash: "hash" });

    expect(server.deleted.map(({ roomId, fileIds }) => [roomId, fileIds])).toEqual([[1, [10, 13]]]);
    expect(result).toMatchObject({ deleted: 2, left: [] });
  });

  it("Entries that cannot be read again stay", async () => {
    const bad = [badEntry(1, 11), badEntry(2, 21)];
    store(bad);
    server.refuseWraps.add(1);

    const result = await deleteBadRecoveryWraps({ keyId: KEY_ID, bad, passwordHash: "hash" });

    expect(result).toMatchObject({ deleted: 1, left: [bad[0]] });
  });

  it("never puts a good or an unchecked entry into a deletion", async () => {
    server.rooms = [
      { room: room(1), files: files(10, ["good", "bad", "unchecked", "missing", "bad"]) },
    ];

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });
    await deleteBadRecoveryWraps({ keyId: KEY_ID, bad: result.bad, passwordHash: "hash" });

    expect(server.deleted.flatMap((call) => call.fileIds)).toEqual([11, 14]);
    expect(result.unchecked).toBe(2);
  });

  it("sends no deletion without a hash and keeps the hash nowhere after the last answer", async () => {
    const bad = [badEntry(1, 11)];
    store(bad);

    expect(await deleteBadRecoveryWraps({ keyId: KEY_ID, bad, passwordHash: "" })).toEqual({
      deleted: 0,
      left: bad,
      passwordRefused: false,
      passwordBlocked: false,
    });
    expect(deleteRecoveryKeyWraps).not.toHaveBeenCalled();

    await deleteBadRecoveryWraps({ keyId: KEY_ID, bad, passwordHash: "hash-zq-7" });
    const stored = [localStorage, sessionStorage].flatMap((storage) =>
      namesIn(storage).map((name) => storage.getItem(name)),
    );
    expect(stored.join("")).not.toContain("hash-zq-7");
    const module = await import("../recovery-key-verify");
    expect(JSON.stringify(Object.values(module).filter((value) => typeof value !== "function"))).not.toContain("hash-zq-7");
  });
});

describe("The time of the check is written only after a full pass", () => {
  it("Full pass", async () => {
    server.rooms = [
      { room: room(1), files: files(10, ["good"]) },
      { room: room(2), files: files(20, ["good"]) },
    ];

    server.roomsPage = 1;

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(server.listed).toBe(2);
    expect(vi.mocked(setRecoveryKeyVerified).mock.calls).toEqual([[KEY_ID, "read-1"]]);
    expect(result.verifiedOn).toBe("2026-12-18T12:00:00Z");
  });

  it("Check gone on with after an interruption", async () => {
    server.rooms = [
      { room: room(1), files: files(10, ["good"]) },
      { room: room(2), files: files(20, ["good"]) },
    ];
    const first = fakeSession();
    first.check.mockResolvedValueOnce("good").mockImplementationOnce(async () => {
      first.close();
      return "good";
    });
    await verifyRecoveryWraps({ session: first, userId: USER_ID });

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(server.listed).toBe(2);
    expect(result).toMatchObject({ good: 2, complete: true });
    expect(vi.mocked(setRecoveryKeyVerified).mock.calls).toEqual([[KEY_ID, "read-1"]]);
  });

  it("Damaged entries deleted", async () => {
    server.rooms = [{ room: room(1), files: files(10, ["good", "bad"]) }];
    const { end } = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });
    vi.mocked(getRecoveryKeyRoomWraps).mockClear();

    expect(await recordCleanedCheck(USER_ID, end!)).toEqual({ verifiedOn: "2026-12-18T12:00:00Z" });

    expect(vi.mocked(setRecoveryKeyVerified).mock.calls).toEqual([[KEY_ID, "read-1"]]);
    expect(getRecoveryKeyRoomWraps).not.toHaveBeenCalled();
    expect(hasVerifyPosition(USER_ID, KEY_ID)).toBe(false);
  });

  it("Time that could not be saved after the damaged entries were deleted", async () => {
    server.rooms = [
      { room: room(1), files: files(10, ["bad"]) },
      { room: room(2), files: files(20, ["good"]) },
    ];
    const { end } = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });
    server.verifiedStatus = 500;
    expect(await recordCleanedCheck(USER_ID, end!)).toEqual({ timeNotSaved: true });

    server.verifiedStatus = 200;
    vi.mocked(getRecoveryKeyFileHeaders).mockClear();
    const again = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(again).toMatchObject({ good: 1, bad: [], verifiedOn: "2026-12-18T12:00:00Z" });
    expect(getRecoveryKeyFileHeaders).not.toHaveBeenCalledWith(1, expect.anything(), KEY_ID);
    expect(setRecoveryKeyVerified).toHaveBeenLastCalledWith(KEY_ID, "read-1");
  });

  it("Key replaced while the check reads", async () => {
    server.rooms = [{ room: room(1), files: files(10, ["good"]) }];

    await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(getRecoveryKeyRoomWraps).toHaveBeenLastCalledWith(1, 0, undefined, KEY_ID);
    expect(getRecoveryKeyFileHeaders).toHaveBeenLastCalledWith(1, [10], KEY_ID);
  });

  it("Recovery key replaced before the damaged entries were deleted", async () => {
    server.rooms = [{ room: room(1), files: files(10, ["bad"]) }];
    const { end } = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });
    server.verifiedStatus = 409;
    const stale = vi.fn();
    const off = onRecoveryKeySettingsStale(stale);

    expect(await recordCleanedCheck(USER_ID, end!)).toEqual({});
    off();

    expect(stale).toHaveBeenCalledTimes(1);
    expect(hasVerifyPosition(USER_ID, KEY_ID)).toBe(false);
  });

  it("Damaged entry found", async () => {
    server.rooms = [{ room: room(1), files: files(10, ["good", "bad"]) }];

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(result).toMatchObject({ complete: true, good: 1 });
    expect(result.bad).toHaveLength(1);
    expect(result.verifiedOn).toBeUndefined();
    expect(setRecoveryKeyVerified).not.toHaveBeenCalled();
    expect(hasVerifyPosition(USER_ID, KEY_ID)).toBe(false);
  });

  it("Time that could not be saved", async () => {
    server.rooms = [
      { room: room(1), files: files(10, ["good"]) },
      { room: room(2), files: files(20, ["good"]) },
    ];
    server.verifiedStatus = 500;

    const failed = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });
    expect(failed).toMatchObject({ complete: true, timeNotSaved: true, good: 2 });
    expect(hasVerifyPosition(USER_ID, KEY_ID)).toBe(true);

    server.verifiedStatus = 200;
    vi.mocked(getRecoveryKeyFileHeaders).mockClear();
    const again = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });
    expect(again).toMatchObject({ good: 2, verifiedOn: "2026-12-18T12:00:00Z" });
    expect(getRecoveryKeyFileHeaders).not.toHaveBeenCalledWith(1, expect.anything(), KEY_ID);
    expect(hasVerifyPosition(USER_ID, KEY_ID)).toBe(false);
  });

  it("Stopped check", async () => {
    server.rooms = [
      { room: room(1), files: files(10, ["good"]) },
      { room: room(2), files: files(20, ["good"]) },
    ];
    const session = fakeSession();
    session.check.mockImplementationOnce(async () => {
      session.close();
      return "good";
    });

    const result = await verifyRecoveryWraps({ session, userId: USER_ID });

    expect(result).toMatchObject({ complete: false, stopped: true });
    expect(setRecoveryKeyVerified).not.toHaveBeenCalled();
    expect(requestedRooms()).not.toContain(2);
  });

  it("Archived room", async () => {
    server.rooms = [
      { room: room(1), files: files(10, ["good"]) },
      { room: room(2, { archived: true }), files: files(20, ["good"]) },
    ];

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(requestedRooms()).toContain(2);
    expect(result).toMatchObject({ good: 2, complete: true });
    expect(setRecoveryKeyVerified).toHaveBeenCalledTimes(1);
  });

  it("Archived room refused", async () => {
    server.rooms = [
      { room: room(1), files: files(10, ["good"]) },
      { room: room(2, { archived: true }), files: files(20, ["good"]) },
    ];
    server.refuseWraps.add(2);

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(result.complete).toBe(false);
    expect(result.end).toBeUndefined();
    expect(setRecoveryKeyVerified).not.toHaveBeenCalled();
  });

  it("Room refused", async () => {
    server.rooms = [
      { room: room(1), files: files(10, ["good"]) },
      { room: room(2), files: files(20, ["bad"]) },
      { room: room(3), files: files(30, ["bad"]) },
    ];
    server.refuseWraps.add(1);
    server.refuseHeaders.add(2);

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(result.bad).toEqual([badEntry(3, 30, "maker-30")]);
    expect(result).toMatchObject({ complete: false, stopped: false });
    expect(setRecoveryKeyVerified).not.toHaveBeenCalled();
  });

  it("Recovery key replaced during the check", async () => {
    server.rooms = [{ room: room(1), files: files(10, ["good"]) }];
    server.verifiedStatus = 409;
    const stale = vi.fn();
    const off = onRecoveryKeySettingsStale(stale);

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });
    off();

    expect(result.verifiedOn).toBeUndefined();
    expect(stale).toHaveBeenCalledTimes(1);
  });

  it("asks for the headers of at most 50 files per call", async () => {
    server.rooms = [
      { room: room(1), files: files(1, Array.from({ length: 120 }, () => "good" as const)) },
    ];

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(vi.mocked(getRecoveryKeyFileHeaders).mock.calls.map(([, ids]) => ids.length)).toEqual([
      HEADERS_BATCH,
      HEADERS_BATCH,
      20,
    ]);
    expect(result.good).toBe(120);
  });

  it("sends no further request after a stop", async () => {
    server.wrapsPage = 2;
    server.rooms = [
      { room: room(1), files: files(10, ["good", "good", "good", "good"]) },
      { room: room(2), files: files(20, ["good"]) },
    ];
    const session = fakeSession();
    session.check.mockImplementationOnce(async () => {
      session.close();
      return "good";
    });

    await verifyRecoveryWraps({ session, userId: USER_ID });

    expect(getRecoveryKeyRoomWraps).toHaveBeenCalledTimes(1);
    expect(getRecoveryKeyFileHeaders).toHaveBeenCalledTimes(1);
    expect(session.check).toHaveBeenCalledTimes(1);
    expect(setRecoveryKeyVerified).not.toHaveBeenCalled();
  });
});

describe("An interrupted check goes on from where it stopped", () => {
  const savedPosition = {
    keyId: KEY_ID,
    roomId: 2,
    afterFileId: 21,
    good: 1,
    unchecked: 0,
    bad: [],
    incomplete: false,
    startedOn: "2026-12-18T11:00:00Z",
  };

  it("Page reloaded during a check", async () => {
    server.wrapsPage = 2;
    server.rooms = [
      { room: room(1), files: files(10, ["bad"]) },
      { room: room(2), files: files(20, ["good", "bad", "good", "good"]) },
      { room: room(3), files: files(30, ["good"]) },
    ];
    const first = fakeSession();
    let checks = 0;
    first.check.mockImplementation(async ({ header }) => {
      checks += 1;
      // The page goes away during the second page of room 2.
      if (checks === 4) first.close();
      return new TextDecoder().decode(header) as "good" | "bad";
    });
    await verifyRecoveryWraps({ session: first, userId: USER_ID });
    vi.clearAllMocks();

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(requestedRooms()).not.toContain(1);
    expect(vi.mocked(getRecoveryKeyRoomWraps).mock.calls[0]).toEqual([2, 21, undefined, KEY_ID]);
    expect(result.bad).toEqual([
      badEntry(1, 10, "maker-10"),
      badEntry(2, 21, "maker-21"),
    ]);
    expect(result).toMatchObject({ good: 4, complete: true });
    expect(localStorage.getItem(POSITION)).toBeNull();
  });

  it("Saved room no longer listed", async () => {
    localStorage.setItem(
      POSITION,
      JSON.stringify({ ...savedPosition, savedAt: Date.now() }),
    );
    server.rooms = [
      { room: room(1), files: files(10, ["good"]) },
      { room: room(3), files: files(30, ["good"]) },
    ];

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(requestedRooms()).not.toContain(1);
    expect(vi.mocked(getRecoveryKeyRoomWraps).mock.calls).toEqual([[3, 0, undefined, KEY_ID]]);
    expect(result.good).toBe(2);
  });

  it("Recovery key replaced meanwhile", async () => {
    localStorage.setItem(
      POSITION,
      JSON.stringify({ ...savedPosition, keyId: "rk-old", good: 9, incomplete: true, savedAt: Date.now() }),
    );
    server.rooms = [
      { room: room(1), files: files(10, ["good"]) },
      { room: room(2), files: files(20, ["good"]) },
    ];

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(vi.mocked(getRecoveryKeyRoomWraps).mock.calls[0]).toEqual([1, 0, undefined, KEY_ID]);
    expect(result).toMatchObject({ good: 2, complete: true });
  });

  it.each([
    { name: "Position older than a day", savedAt: Date.now() - DAY - 60_000, first: [1, 0] },
    { name: "Position without a time", savedAt: undefined, first: [1, 0] },
    { name: "Position without the start of its check", savedAt: Date.now(), startedOn: undefined, first: [1, 0] },
    { name: "Position of the last 24 hours", savedAt: Date.now() - DAY + 60_000, first: [2, 21] },
  ])("$name", async ({ name: _name, first, ...position }) => {
    localStorage.setItem(POSITION, JSON.stringify({ ...savedPosition, ...position }));
    server.rooms = [
      { room: room(1), files: files(10, ["good"]) },
      { room: room(2), files: files(20, ["good", "good", "good"]) },
    ];
    const isKept = first[0] === 2;
    expect(hasVerifyPosition(USER_ID, KEY_ID)).toBe(isKept);

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });

    expect(vi.mocked(getRecoveryKeyRoomWraps).mock.calls[0]).toEqual([...first, undefined, KEY_ID]);
    expect(result).toMatchObject({ good: isKept ? 2 : 4, complete: true });
  });

  it("What the position holds", async () => {
    server.wrapsPage = 1;
    server.rooms = [{ room: room(1), files: files(10, ["bad", "good"]) }];
    const seen: { names: string[]; value: string | null }[] = [];

    await verifyRecoveryWraps({
      session: fakeSession(),
      userId: USER_ID,
      onProgress: () =>
        seen.push({ names: namesIn(localStorage), value: localStorage.getItem(POSITION) }),
    });

    expect(seen[0].names).toEqual([POSITION]);
    expect(JSON.parse(seen[0].value!)).toEqual({
      keyId: KEY_ID,
      roomId: 1,
      afterFileId: 10,
      good: 0,
      unchecked: 0,
      bad: [badEntry(1, 10, "maker-10")],
      incomplete: false,
      startedOn: "read-1",
      savedAt: expect.any(Number),
    });
    expect(seen.map((item) => item.value).join("")).not.toContain("wrap-");
    expect(namesIn(localStorage)).toEqual([]);
  });

  // Spec: private-rooms/encryption-core, "Check started in a second tab"
  it("Check started in a second tab", async () => {
    const position = JSON.stringify({ ...savedPosition, savedAt: Date.now() });
    localStorage.setItem(POSITION, position);
    server.rooms = [
      { room: room(1), files: files(10, ["good"]) },
      { room: room(2), files: files(20, ["good"]) },
    ];
    const request = vi.fn(
      async (_name: string, _options: unknown, run: (lock: object | null) => unknown) => run(null),
    );
    Object.defineProperty(navigator, "locks", { value: { request }, configurable: true });

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });
    Reflect.deleteProperty(navigator, "locks");

    expect(request.mock.calls[0].slice(0, 2)).toEqual([POSITION, { ifAvailable: true }]);
    expect(vi.mocked(getRecoveryKeyRoomWraps).mock.calls[0]).toEqual([1, 0, undefined, KEY_ID]);
    expect(result).toMatchObject({ good: 2, complete: true });
    expect(localStorage.getItem(POSITION)).toBe(position);
  });

  it("goes on when the position cannot be kept", async () => {
    server.rooms = [{ room: room(1), files: files(10, ["good", "bad"]) }];
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });

    const result = await verifyRecoveryWraps({ session: fakeSession(), userId: USER_ID });
    setItem.mockRestore();

    expect(result).toMatchObject({ good: 1, complete: true, stopped: false });
    expect(result.bad).toHaveLength(1);
  });

  it("keeps the position when the page goes away on the last page", async () => {
    server.rooms = [{ room: room(1), files: files(10, ["good"]) }];
    const session = fakeSession();
    session.check.mockImplementationOnce(async () => {
      session.close();
      return "good";
    });

    const result = await verifyRecoveryWraps({ session, userId: USER_ID });

    expect(result).toMatchObject({ complete: false, stopped: true });
    expect(localStorage.getItem(POSITION)).not.toBeNull();
    expect(setRecoveryKeyVerified).not.toHaveBeenCalled();
  });
});
