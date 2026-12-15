// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { generateIdentityKeyPair } from "../../encryption/identity";
import { generateDEK } from "../../encryption/file-keys";
import { wrapDekForRecipients } from "../../encryption/room-file-access";
import {
  registerKeyMismatchHandler,
  resetTofuStores,
  unregisterKeyMismatchHandler,
} from "../../encryption/tofu-store";
import type { IdentityKeyPair, ServerAccessKeyDto } from "../../encryption/types";
import { arrayBufferToBase64, base64ToArrayBuffer } from "../../encryption/utils";
import { mockIDB, resetMockIDB } from "./_helpers/mock-idb";

const env = vi.hoisted(() => ({
  log: [] as string[],
  identity: null as unknown,
  trusted: null as { id: string; publicKey: string } | null,
  report: vi.fn(),
  readOwn: vi.fn(),
  write: vi.fn(),
  roomKeys: vi.fn(),
  fileKeys: vi.fn(),
  getCached: vi.fn(),
  rooms: vi.fn(),
  requireUnlock: vi.fn(),
  suspendAutoLock: vi.fn(),
  state: { recordRead: true, decision: "allowed" } as {
    recordRead: boolean;
    decision: string;
  },
}));

vi.mock("../../../api/privacy", () => ({
  getRoomRecoveryKeyMissingFiles: (...args: unknown[]) => {
    env.log.push("report");
    return env.report(...args);
  },
  getRoomEncryptionKeys: (...args: unknown[]) => env.roomKeys(...args),
  getFilePublicKeys: (...args: unknown[]) => env.fileKeys(...args),
}));
vi.mock("../../../api/files", () => ({
  getOwnFileEncryptionKeysBatch: (...args: unknown[]) => {
    env.log.push("read");
    return env.readOwn(...args);
  },
  setFileEncryptionKeysBatch: (...args: unknown[]) => {
    env.log.push("write");
    return env.write(...args);
  },
}));
vi.mock("../../../api/rooms", () => ({
  getRooms: (...args: unknown[]) => {
    env.log.push("rooms");
    return env.rooms(...args);
  },
}));
vi.mock("../../encryption/secret-storage", () => ({
  SecretStorage: { getCached: (userId: string) => env.getCached(userId) },
  requireUnlock: env.requireUnlock,
  suspendAutoLock: env.suspendAutoLock,
}));
vi.mock("../../encryption/recovery-key-trust", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getTrustedRecoveryKey: () => env.trusted,
  getRecoveryKeyTrustState: () => env.state,
}));

import {
  COVERAGE_BATCH_SIZE,
  coverRoomForRecoveryKey,
  runRecoveryKeyPass,
} from "../recovery-key-coverage";
import { RoomSearchArea } from "../../../enums";

const ALICE = "11111111-1111-4111-8111-111111111111";
const ROOM_ID = 100;
const KEY = {
  id: "55555555-5555-4555-8555-555555555555",
  publicKey: btoa("recovery".padEnd(32, ".")),
};
let alice: IdentityKeyPair;
const own = new Map<number, ServerAccessKeyDto[]>();

/** Alice's own entry of a file, made once per id. */
const ownEntry = async (fileId: number) => {
  let entry = own.get(fileId);
  if (!entry) {
    entry = await wrapDekForRecipients({
      dek: generateDEK(),
      senderIdentity: alice,
      senderUserId: ALICE,
      recipients: [
        { userId: ALICE, publicKey: arrayBufferToBase64(alice.publicKey.buffer as ArrayBuffer) },
      ],
      fileId,
    });
    own.set(fileId, entry);
  }
  return entry;
};

/** Only the first file of each batch holds an own entry: fewer ciphers to run. */
const ownEntryPerBatch = () =>
  env.readOwn.mockImplementation(async (fileIds: number[]) =>
    Promise.all(
      fileIds.map(async (fileId) =>
        fileId % COVERAGE_BATCH_SIZE === 1
          ? { fileId, fileKeys: await ownEntry(fileId) }
          : { fileId },
      ),
    ),
  );

/** The report names `ids`, in pages from the cursor it is given. */
const reportNames = (ids: number[]) =>
  env.report.mockImplementation(async (_room, after: number, count: number) => {
    const rest = ids.filter((id) => id > after);
    return { fileIds: rest.slice(0, count), hasMore: rest.length > count };
  });

/** The file ids of every write, one list per request. */
const writtenIds = () =>
  env.write.mock.calls.map(([items]) =>
    (items as Array<{ fileId: number }>).map((item) => item.fileId),
  );

const writeAnswers = (
  answer: (fileId: number) => object = () => ({}),
) =>
  env.write.mockImplementation(async (items: Array<{ fileId: number }>) =>
    items.map((item) =>
      Object.assign(
        { fileId: item.fileId, skippedUserIds: [], alreadyWrittenUserIds: [] },
        answer(item.fileId),
      ),
    ),
  );

const run = () => coverRoomForRecoveryKey(ROOM_ID, KEY, ALICE);

beforeAll(async () => {
  alice = await generateIdentityKeyPair();
  env.identity = alice;
});

beforeEach(() => {
  env.log.length = 0;
  for (const fn of [env.report, env.readOwn, env.write, env.roomKeys, env.fileKeys, env.getCached]) {
    fn.mockReset();
  }
  env.trusted = KEY;
  env.getCached.mockReturnValue(alice);
  env.roomKeys.mockResolvedValue([
    { userId: ALICE, publicKey: arrayBufferToBase64(alice.publicKey.buffer as ArrayBuffer) },
  ]);
  env.fileKeys.mockResolvedValue([]);
  env.readOwn.mockImplementation(async (fileIds: number[]) =>
    Promise.all(
      fileIds.map(async (fileId) => ({ fileId, fileKeys: await ownEntry(fileId) })),
    ),
  );
  writeAnswers();
  resetMockIDB();
  resetTofuStores();
  vi.stubGlobal("indexedDB", mockIDB);
});

afterEach(() => {
  vi.unstubAllGlobals();
  unregisterKeyMismatchHandler();
});

describe("Existing files are covered by a pass in the background", () => {
  it("File refused by the server", async () => {
    reportNames([1, 2, 3]);
    writeAnswers((fileId) =>
      fileId === 2 ? { error: { statusCode: 403, message: "Access denied" } } : {},
    );

    expect(await run()).toEqual({ covered: 2, refused: 1, failed: 0 });
    expect(writtenIds()).toEqual([[1, 2, 3]]);
  });

  it("File the server could not store", async () => {
    reportNames([1, 2, 3]);
    writeAnswers((fileId) =>
      fileId === 2 ? { error: { statusCode: 500, message: "Try again later." } } : {},
    );

    // Sent once more after the room, then left for the next run.
    expect(await run()).toEqual({ covered: 2, refused: 0, failed: 1 });
    expect(writtenIds()).toEqual([[1, 2, 3], [2]]);
  });

  it("Key replaced during the write", async () => {
    reportNames([1]);
    writeAnswers(() => ({ skippedUserIds: [KEY.id] }));

    expect(await run()).toEqual({ covered: 0, refused: 0, failed: 0 });
  });

  it("Entry already stored", async () => {
    reportNames([1]);
    writeAnswers(() => ({ alreadyWrittenUserIds: [KEY.id] }));

    expect(await run()).toEqual({ covered: 1, refused: 0, failed: 0 });
  });

  it("Own entry that does not open", async () => {
    const asked = vi.fn(async () => "accept" as const);
    registerKeyMismatchHandler(asked);
    reportNames([1, 2]);
    // File 2 was wrapped by a sender the room no longer lists, with a key no list has.
    const stranger = await generateIdentityKeyPair();
    own.set(
      2,
      await wrapDekForRecipients({
        dek: generateDEK(),
        senderIdentity: stranger,
        senderUserId: "22222222-2222-4222-8222-222222222222",
        recipients: [
          { userId: ALICE, publicKey: arrayBufferToBase64(alice.publicKey.buffer as ArrayBuffer) },
        ],
        fileId: 2,
      }),
    );

    expect(await run()).toEqual({ covered: 1, refused: 0, failed: 0 });
    expect(writtenIds()).toEqual([[1]]);
    // Tried once more with the keys that come with the file, no dialog.
    expect(env.fileKeys.mock.calls).toEqual([[2]]);
    expect(asked).not.toHaveBeenCalled();
    own.delete(2);
  });

  it("Interrupted pass", async () => {
    const ids = Array.from({ length: 2 * COVERAGE_BATCH_SIZE }, (_, i) => i + 1);
    reportNames(ids);
    ownEntryPerBatch();
    env.getCached.mockReturnValueOnce(alice).mockReturnValue(null);
    const stored = JSON.stringify(Object.entries(localStorage));

    expect((await run()).stopped).toBe("locked");
    expect(writtenIds()).toHaveLength(1);

    // The next run asks the report from its start; the device kept nothing.
    env.getCached.mockReturnValue(alice);
    env.report.mockClear();
    reportNames([]);
    await run();
    expect(env.report.mock.calls[0]).toEqual([ROOM_ID, 0, 1000]);
    expect(JSON.stringify(Object.entries(localStorage))).toBe(stored);
  });

  it("Recovery key changes during the pass", async () => {
    reportNames([1, 2]);
    env.trusted = { id: KEY.id, publicKey: btoa("other".padEnd(32, ".")) };

    expect((await run()).stopped).toBe("key-changed");
    expect(env.write).not.toHaveBeenCalled();
  });

  it("requests of a batch: one read and one write; a page of 1 000 ids makes five batches", async () => {
    const ids = Array.from({ length: 1000 }, (_, i) => i + 1);
    reportNames(ids);
    ownEntryPerBatch();

    await run();

    expect(env.log).toEqual([
      "report",
      "read", "write",
      "read", "write",
      "read", "write",
      "read", "write",
      "read", "write",
    ]);
    expect(
      env.readOwn.mock.calls.map(([fileIds]) => (fileIds as number[]).length),
    ).toEqual([200, 200, 200, 200, 200]);
    expect(writtenIds()).toEqual([[1], [201], [401], [601], [801]]);
  });
});

describe("The pass does not rewrite entries issued by the organization", () => {
  it("Batch written by the pass", async () => {
    reportNames([1, 2]);

    await run();

    const items = env.write.mock.calls[0][0] as Array<{
      keys: Array<{ userId: string; publicKeyId: string; privateKeyEnc: string }>;
    }>;
    for (const item of items) {
      expect(item.keys).toHaveLength(1);
      expect(item.keys[0].userId).toBe(KEY.id);
      expect(item.keys[0].publicKeyId).toBe(KEY.id);
      expect(new Uint8Array(base64ToArrayBuffer(item.keys[0].privateKeyEnc))[4]).toBe(3);
    }
  });
});

// ---------------------------------------------------------------------------
// The loop over rooms
// ---------------------------------------------------------------------------

/** Rooms of the Private section, each with the files the report names. */
const roomsWith = (
  missing: Record<number, number[]>,
  canCreate: Record<number, boolean> = {},
) => {
  const left = new Map(
    Object.entries(missing).map(([room, ids]) => [Number(room), ids.slice()]),
  );
  env.rooms.mockImplementation(async () => ({
    folders: Array.from(left.keys()).map((id) => ({
      id,
      security: { Create: canCreate[id] ?? true },
    })),
    total: left.size,
  }));
  env.report.mockImplementation(async (room: number, after: number, count: number) => {
    const rest = (left.get(room) ?? []).filter((id) => id > after);
    return { fileIds: rest.slice(0, count), hasMore: rest.length > count };
  });
  env.write.mockImplementation(async (items: Array<{ fileId: number }>) =>
    items.map((item) => {
      left.forEach((ids, room) =>
        left.set(
          room,
          ids.filter((id) => id !== item.fileId),
        ),
      );
      return { fileId: item.fileId, skippedUserIds: [], alreadyWrittenUserIds: [] };
    }),
  );
  return left;
};

/** The rooms the report was asked about, in order. */
const reportedRooms = () => env.report.mock.calls.map(([room]) => room);

/** A lock shared by the tabs of the origin, as `navigator.locks` gives it. */
const fakeLocks = () => {
  const held = new Set<string>();
  return {
    request: async (
      name: string,
      _options: { ifAvailable: boolean },
      callback: (lock: { name: string } | null) => Promise<unknown>,
    ) => {
      if (held.has(name)) return callback(null);
      held.add(name);
      try {
        return await callback({ name });
      } finally {
        held.delete(name);
      }
    },
  };
};
const setLocks = (locks: unknown) =>
  Object.defineProperty(navigator, "locks", { value: locks, configurable: true });

describe("The loop over rooms", () => {
  beforeEach(() => {
    env.rooms.mockReset();
    env.requireUnlock.mockReset();
    env.suspendAutoLock.mockReset();
    env.state = { recordRead: true, decision: "allowed" };
    setLocks(fakeLocks());
  });

  afterEach(() => {
    setLocks(undefined);
  });

  describe("The pass takes the personal key anew for every batch", () => {
    it("Key locked during the pass", async () => {
      roomsWith({ 10: [1], 20: [2] });
      env.getCached.mockReturnValueOnce(alice).mockReturnValue(null);

      expect(await runRecoveryKeyPass(ALICE)).toBe("locked");

      // No further batch: the second room is reported but not read.
      expect(writtenIds()).toEqual([[1]]);
      expect(env.readOwn).toHaveBeenCalledTimes(1);
      expect(env.requireUnlock).not.toHaveBeenCalled();
    });

    it("Auto-lock during a long pass", async () => {
      roomsWith({ 10: [1], 20: [2] });

      expect(await runRecoveryKeyPass(ALICE)).toBe("done");

      expect(env.suspendAutoLock).not.toHaveBeenCalled();
      expect(env.requireUnlock).not.toHaveBeenCalled();
    });

    it("Key unlocked again", async () => {
      roomsWith({ 10: [1, 2] });
      env.getCached.mockReturnValueOnce(null);
      expect(await runRecoveryKeyPass(ALICE)).toBe("locked");

      env.getCached.mockReturnValue(alice);
      env.report.mockClear();
      expect(await runRecoveryKeyPass(ALICE)).toBe("done");

      expect(env.report.mock.calls[0]).toEqual([10, 0, 1000]);
      expect(writtenIds()).toEqual([[1, 2]]);
    });
  });

  describe("The pass asks for the decision before every batch", () => {
    const twoBatches = () =>
      Array.from({ length: COVERAGE_BATCH_SIZE + 1 }, (_, i) => i + 1);

    it("Decision withdrawn during the pass", async () => {
      roomsWith({ 10: twoBatches(), 20: [5000] });
      ownEntryPerBatch();
      // The record is read again during the first write: existing files are declined now.
      env.write.mockImplementationOnce(async (items: Array<{ fileId: number }>) => {
        env.state = { recordRead: true, decision: "declined" };
        return items.map((item) => ({
          fileId: item.fileId,
          skippedUserIds: [],
          alreadyWrittenUserIds: [],
        }));
      });

      expect(await runRecoveryKeyPass(ALICE)).toBe("not-allowed");

      expect(env.write).toHaveBeenCalledTimes(1);
      expect(env.readOwn).toHaveBeenCalledTimes(1);
    });

    it("Write refused", async () => {
      roomsWith({ 10: twoBatches(), 20: [5000] });
      ownEntryPerBatch();
      env.write.mockRejectedValueOnce(new Error("403"));

      expect(await runRecoveryKeyPass(ALICE)).toBe("write-refused");

      expect(env.log.slice(env.log.indexOf("write") + 1)).toEqual([]);
    });

    it("Report that does not move on", async () => {
      roomsWith({ 10: [1], 20: [7] });
      const report = env.report.getMockImplementation()!;
      // Room 10 answers every page with the same id, as if the cursor were not read.
      env.report.mockImplementation(async (room: number, after: number, count: number) =>
        room === 10 ? { fileIds: [1], hasMore: true } : report(room, after, count),
      );

      expect(await runRecoveryKeyPass(ALICE)).toBe("done");

      expect(env.report.mock.calls.filter(([room]) => room === 10)).toHaveLength(2);
      expect(writtenIds()).toEqual([[1], [7]]);
    });
  });

  describe("One tab runs the pass at a time", () => {
    it("Two tabs unlocked", async () => {
      roomsWith({ 10: [1] });

      const outcomes = await Promise.all([
        runRecoveryKeyPass(ALICE),
        runRecoveryKeyPass(ALICE),
      ]);

      expect(outcomes.sort()).toEqual(["busy", "done"]);
      expect(env.rooms).toHaveBeenCalledTimes(1);
      expect(reportedRooms()).toEqual([10]);
    });

    it("Tab with the lock closed", async () => {
      roomsWith({ 10: [1] });
      expect(await runRecoveryKeyPass(ALICE)).toBe("done");

      expect(await runRecoveryKeyPass(ALICE)).toBe("done");
      expect(env.rooms).toHaveBeenCalledTimes(2);
    });

    it("reports the files covered after each write and each room", async () => {
      roomsWith({ 10: [1, 2], 20: [3] });
      const progress = vi.fn();

      await runRecoveryKeyPass(ALICE, progress);

      expect(progress.mock.calls.map(([p]) => p)).toEqual([
        { roomsDone: 0, roomsTotal: 2, covered: 2 },
        { roomsDone: 1, roomsTotal: 2, covered: 2 },
        { roomsDone: 1, roomsTotal: 2, covered: 3 },
        { roomsDone: 2, roomsTotal: 2, covered: 3 },
      ]);
    });

    it("Browser without a lock shared by tabs", async () => {
      setLocks(undefined);
      roomsWith({ 10: [1] });

      expect(await runRecoveryKeyPass(ALICE)).toBe("no-lock");
      expect(env.log).toEqual([]);
    });
  });

  describe("Existing files are covered by a pass in the background", () => {
    it("Rooms covered without being opened", async () => {
      const left = roomsWith({ 10: [1, 2], 20: [3] });

      expect(await runRecoveryKeyPass(ALICE)).toBe("done");

      expect(Array.from(left.values())).toEqual([[], []]);
      // The list of rooms, the reports, the reads and the writes: no room is opened.
      expect(Array.from(new Set(env.log)).sort()).toEqual([
        "read",
        "report",
        "rooms",
        "write",
      ]);
    });

    it.each([["none"], ["declined"]])(
      "Decision missing or declined: %s",
      async (decision) => {
        env.state = { recordRead: true, decision };
        roomsWith({ 10: [1] });

        expect(await runRecoveryKeyPass(ALICE)).toBe("not-allowed");
        expect(env.log).toEqual([]);
      },
    );

    it("Room where the user cannot create", async () => {
      roomsWith({ 10: [1], 30: [5] }, { 30: false });

      await runRecoveryKeyPass(ALICE);

      expect(reportedRooms()).toEqual([10]);
      expect(env.roomKeys.mock.calls).toEqual([[10]]);
      expect(writtenIds()).toEqual([[1]]);
    });

    it("Archived room", async () => {
      roomsWith({ 10: [1] });

      await runRecoveryKeyPass(ALICE);

      // Only the Private section is listed; it holds no archived room.
      for (const [filter] of env.rooms.mock.calls) {
        expect((filter as { searchArea: string }).searchArea).toBe(
          RoomSearchArea.PrivateRooms,
        );
      }
    });
  });
});
