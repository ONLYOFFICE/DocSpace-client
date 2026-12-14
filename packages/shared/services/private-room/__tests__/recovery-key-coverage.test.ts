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
vi.mock("../../encryption/secret-storage", () => ({
  SecretStorage: { getCached: (userId: string) => env.getCached(userId) },
}));
vi.mock("../../encryption/recovery-key-trust", () => ({
  getTrustedRecoveryKey: () => env.trusted,
}));

import {
  COVERAGE_BATCH_SIZE,
  coverRoomForRecoveryKey,
} from "../recovery-key-coverage";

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
  }, 30_000);

  it("Recovery key changes during the pass", async () => {
    reportNames([1, 2]);
    env.trusted = { id: KEY.id, publicKey: btoa("other".padEnd(32, ".")) };

    expect((await run()).stopped).toBe("key-changed");
    expect(env.write).not.toHaveBeenCalled();
  });

  it("requests of a batch: one read and one write; a page of 1 000 ids makes five batches", async () => {
    const ids = Array.from({ length: 1000 }, (_, i) => i + 1);
    reportNames(ids);

    await run();

    expect(env.log).toEqual([
      "report",
      "read", "write",
      "read", "write",
      "read", "write",
      "read", "write",
      "read", "write",
    ]);
    expect(writtenIds().map((batch) => batch.length)).toEqual([200, 200, 200, 200, 200]);
  }, 60_000);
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
