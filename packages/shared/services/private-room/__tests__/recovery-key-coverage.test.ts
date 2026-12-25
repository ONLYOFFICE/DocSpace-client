// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { generateIdentityKeyPair } from "../../encryption/identity";
import { encryptFile, generateDEK } from "../../encryption/file-keys";
import { wrapDekForRecipients } from "../../encryption/room-file-access";
import {
  getTofuStore,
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
import { RECOVERY_KEY_PIN_NAME } from "../../encryption/recovery-key-sender";
import { noteRecoveryKeyOfSettings, onIssuedFileOpened } from "../../encryption/recovery-key-sender";
import { onRecoveryKeySettingsStale } from "../../encryption/recovery-key-trust";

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

    expect(await run()).toEqual({ covered: 0, refused: 0, failed: 0, stopped: "key-changed" });
  });

  it("Key replaced during the write: the settings are asked for once and nothing more is written", async () => {
    reportNames(Array.from({ length: 2 * COVERAGE_BATCH_SIZE }, (_, i) => i + 1));
    const stale = vi.fn();
    const unsubscribe = onRecoveryKeySettingsStale(stale);
    const answer = { skippedUserIds: [KEY.id], alreadyWrittenUserIds: [] };
    env.write.mockResolvedValue([1, 2, 3].map((fileId) => ({ fileId, ...answer })));

    expect((await run()).stopped).toBe("key-changed");
    unsubscribe();

    expect(stale).toHaveBeenCalledTimes(1);
    expect(env.write).toHaveBeenCalledTimes(1);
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

  it("Room with nothing to cover", async () => {
    reportNames([]);
    await run();
    expect(env.report).toHaveBeenCalledTimes(1);
    expect(env.roomKeys).not.toHaveBeenCalled();

    reportNames(Array.from({ length: 2 * COVERAGE_BATCH_SIZE }, (_, i) => i + 1));
    ownEntryPerBatch();
    await run();
    expect(env.readOwn).toHaveBeenCalledTimes(2);
    expect(env.roomKeys).toHaveBeenCalledTimes(1);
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

describe("Existing files are covered by a pass in the background: the comparison with the file", () => {
  const BOB = "22222222-2222-4222-8222-222222222222";
  let bob: IdentityKeyPair;
  const headers = new Map<string, Uint8Array | null>();
  const fetched = vi.fn(async (url: string, _init?: RequestInit) => {
    const header = headers.get(url);
    return header
      ? new Response(header.slice() as BodyInit, { status: 206 })
      : new Response(null, { status: 500 });
  });
  const publicKeyOf = (pair: IdentityKeyPair) =>
    arrayBufferToBase64(pair.publicKey.buffer as ArrayBuffer);

  /** A file whose entry for Alice Bob made, with the header of a file under `fileDek`. */
  const entryOfBob = async (
    fileId: number,
    {
      fileDek,
      fileName = "report.docx",
      sender = { pair: bob, id: BOB },
    }: {
      fileDek?: Uint8Array;
      fileName?: string | null;
      sender?: { pair: IdentityKeyPair; id: string };
    } = {},
  ) => {
    const dek = generateDEK();
    const { encryptedBlob } = await encryptFile(new Uint8Array(64), {
      dek: (fileDek ?? dek).slice(),
      ...(fileName === null ? {} : { fileName }),
    });
    const viewUrl = `https://portal.test/file-${fileId}`;
    headers.set(viewUrl, new Uint8Array(await encryptedBlob.slice(0, 4096).arrayBuffer()));
    const fileKeys = await wrapDekForRecipients({
      dek,
      senderIdentity: sender.pair,
      senderUserId: sender.id,
      recipients: [{ userId: ALICE, publicKey: publicKeyOf(alice) }],
      fileId,
    });
    return { fileId, fileKeys, viewUrl };
  };

  beforeAll(async () => {
    bob = await generateIdentityKeyPair();
  });

  beforeEach(() => {
    headers.clear();
    fetched.mockClear();
    vi.stubGlobal("fetch", fetched);
    env.roomKeys.mockResolvedValue([
      { userId: ALICE, publicKey: publicKeyOf(alice) },
      { userId: BOB, publicKey: publicKeyOf(bob) },
    ]);
  });

  it("Entry the user wrote", async () => {
    reportNames([1, 2]);
    env.readOwn.mockImplementation(async (ids: number[]) =>
      Promise.all(
        ids.map(async (fileId) => ({
          fileId,
          fileKeys: await ownEntry(fileId),
          viewUrl: `https://portal.test/file-${fileId}`,
        })),
      ),
    );

    expect((await run()).covered).toBe(2);
    expect(fetched).not.toHaveBeenCalled();
  });

  it("Entry somebody else wrote", async () => {
    reportNames([1]);
    env.readOwn.mockResolvedValue([await entryOfBob(1)]);

    expect((await run()).covered).toBe(1);
    expect(fetched.mock.calls).toEqual([
      ["https://portal.test/file-1", { headers: { Range: "bytes=0-4095" } }],
    ]);
  });

  // Spec: private-rooms/encryption-core, "The pass does not rewrite entries issued by the organization"
  describe("Entry issued with the former key", () => {
    const FORMER_ID = "66666666-6666-4666-8666-666666666666";
    let former: IdentityKeyPair;
    const opened = vi.fn();
    let unsubscribe: () => void;

    beforeEach(async () => {
      former = await generateIdentityKeyPair();
      noteRecoveryKeyOfSettings({
        ...KEY,
        state: "active",
        formerKeys: [{ id: FORMER_ID, phraseMayBeKnown: false }],
      });
      opened.mockClear();
      unsubscribe = onIssuedFileOpened(opened);
      reportNames([1]);
      env.readOwn.mockResolvedValue([await entryOfBob(1, { sender: { pair: former, id: FORMER_ID } })]);
    });

    afterEach(() => {
      unsubscribe();
      noteRecoveryKeyOfSettings(null);
    });

    it("the user confirmed that key: the file is covered, and the entry counts as opened", async () => {
      await getTofuStore(ALICE).checkKey(RECOVERY_KEY_PIN_NAME, publicKeyOf(former));
      await getTofuStore(ALICE).setExtras(RECOVERY_KEY_PIN_NAME, { keyId: FORMER_ID, origin: "confirmed" });

      expect((await run()).covered).toBe(1);

      const [[items]] = env.write.mock.calls as [[Array<{ keys: ServerAccessKeyDto[] }>]];
      expect(items[0].keys.map((key) => key.userId)).toEqual([KEY.id]);
      expect(opened.mock.calls).toEqual([[1]]);
    });

    it("the user did not confirm that key: nothing is written", async () => {
      expect((await run()).covered).toBe(0);

      expect(env.write).not.toHaveBeenCalled();
      expect(opened).not.toHaveBeenCalled();
    });
  });

  it("Entry of somebody else that does not fit the file", async () => {
    reportNames([1, 2]);
    env.readOwn.mockResolvedValue([
      await entryOfBob(1, { fileDek: generateDEK() }),
      await entryOfBob(2),
    ]);

    expect(await run()).toEqual({ covered: 1, refused: 0, failed: 0 });
    expect(writtenIds()).toEqual([[2]]);
  });

  describe("Header that cannot be read", () => {
    it.each([
      ["the request is refused", (url: string) => headers.set(url, null)],
      ["the bytes are no header", (url: string) => headers.set(url, new Uint8Array(4096))],
    ])("%s", async (_why, spoil) => {
      reportNames([1, 2]);
      const broken = await entryOfBob(1);
      spoil(broken.viewUrl);
      env.readOwn.mockResolvedValue([broken, await entryOfBob(2)]);

      expect(await run()).toEqual({ covered: 1, refused: 0, failed: 0 });
      expect(writtenIds()).toEqual([[2]]);
    });

    it("the header holds no name", async () => {
      reportNames([1]);
      env.readOwn.mockResolvedValue([await entryOfBob(1, { fileName: null })]);

      expect(await run()).toEqual({ covered: 0, refused: 0, failed: 0 });
      expect(env.write).not.toHaveBeenCalled();
    });

    it("the answer names no address", async () => {
      reportNames([1]);
      env.readOwn.mockResolvedValue([{ ...(await entryOfBob(1)), viewUrl: undefined }]);

      expect((await run()).covered).toBe(0);
      expect(fetched).not.toHaveBeenCalled();
    });
  });

  it("Recovery key changes while the headers are read", async () => {
    reportNames([1]);
    env.readOwn.mockResolvedValue([await entryOfBob(1)]);
    fetched.mockImplementationOnce(async (url: string) => {
      env.trusted = null;
      return new Response(headers.get(url)!.slice() as BodyInit, { status: 206 });
    });

    expect((await run()).stopped).toBe("key-changed");
    expect(env.write).not.toHaveBeenCalled();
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

    // Spec: private-rooms/key-management, "Personal key locked during the run"
    it("Trust ended by the lock: told as a lock, not as a change of the key", async () => {
      reportNames([1]);
      env.trusted = null;
      env.getCached.mockReturnValue(null);
      expect((await run()).stopped).toBe("locked");
      expect(await runRecoveryKeyPass(ALICE)).toBe("locked");

      env.getCached.mockReturnValue(alice);
      expect((await run()).stopped).toBe("key-changed");
      expect(env.write).not.toHaveBeenCalled();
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

    it("Room that could not be read: the other rooms are covered and the pass is not told as done", async () => {
      roomsWith({ 10: [1], 20: [2] });
      env.roomKeys.mockRejectedValueOnce(new Error("offline"));

      expect(await runRecoveryKeyPass(ALICE)).toBe("partly");

      expect(writtenIds()).toEqual([[2]]);
    });

    it("File the server could not store: the pass is not told as done", async () => {
      roomsWith({ 10: [1] });
      env.write.mockImplementation(async (items: Array<{ fileId: number }>) =>
        items.map(({ fileId }) => ({
          fileId,
          skippedUserIds: [],
          alreadyWrittenUserIds: [],
          error: { statusCode: 500, message: "Try again later." },
        })),
      );

      expect(await runRecoveryKeyPass(ALICE)).toBe("partly");
    });

    it("File refused by the server: the pass is not told as done", async () => {
      roomsWith({ 10: [1, 2] });
      env.write.mockImplementation(async (items: Array<{ fileId: number }>) =>
        items.map(({ fileId }) => ({
          fileId,
          skippedUserIds: [],
          alreadyWrittenUserIds: [],
          ...(fileId === 2 && { error: { statusCode: 403, message: "Access denied" } }),
        })),
      );

      expect(await runRecoveryKeyPass(ALICE)).toBe("partly");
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

  describe("A key changed without the former words is covered by the members", () => {
    const NEW_KEY = {
      id: "66666666-6666-4666-8666-666666666666",
      publicKey: btoa("changed".padEnd(32, ".")),
    };

    it("Member who allowed existing files", async () => {
      env.trusted = NEW_KEY;
      // The report is by the current key: a file with an entry for the former key only is in it.
      const left = roomsWith({ 10: [1, 2], 20: [3] });

      expect(await runRecoveryKeyPass(ALICE)).toBe("done");

      expect(Array.from(left.values())).toEqual([[], []]);
      const written = env.write.mock.calls.flatMap(([items]) =>
        (items as Array<{ keys: ServerAccessKeyDto[] }>).flatMap((item) => item.keys),
      );
      expect(written).toHaveLength(3);
      expect(new Set(written.map((entry) => entry.userId))).toEqual(new Set([NEW_KEY.id]));
    });

    it.each([
      ["refused the new key or did not answer", null, "allowed"],
      ["declined existing files", NEW_KEY, "declined"],
      ["was not asked about existing files yet", NEW_KEY, "none"],
    ])("Member who %s", async (_name, trusted, decision) => {
      env.trusted = trusted;
      env.state = { recordRead: true, decision };
      roomsWith({ 10: [1] });

      expect(await runRecoveryKeyPass(ALICE)).toBe("not-allowed");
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
