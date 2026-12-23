import { beforeEach, describe, expect, it, vi } from "vitest";

import type { TRecoveryKeyWrapItem } from "../../../api/privacy/types";

type StoredFile = {
  fileId: number;
  header: Uint8Array;
  former: string;
  makerId: string;
  current?: string;
  /** What the store answers for the file; 200 when left out. */
  status?: number;
  contentGone?: boolean;
};
type StoredRoom = { roomId: number; title: string; archived?: boolean; files: StoredFile[] };

const server = {
  rooms: [] as StoredRoom[],
  currentId: "",
  page: 200,
  refuseWraps: new Set<number>(),
  refuseHeaders: new Set<number>(),
  /** Runs before the store decides on a request. */
  beforeStore: null as null | (() => void),
  /** Runs once a request is stored, before its answer. */
  afterStore: null as null | (() => void),
};
const roomOf = (roomId: number) => server.rooms.find((room) => room.roomId === roomId)!;
const refusal = (status: number) => Object.assign(new Error(String(status)), { response: { status } });

// RecoveryKeyManager at ../server 45b6664005: a read by the former id leaves out the files the current key covers.
vi.mock("../../../api/privacy", () => ({
  getRecoveryKeyRooms: vi.fn(async (afterRoomId = 0) => ({
    total: server.rooms.length,
    hasMore: false,
    rooms: server.rooms
      .filter((room) => room.roomId > afterRoomId)
      .map(({ roomId, title, archived, files }) => ({
        roomId,
        title,
        archived: !!archived,
        formerKeyFiles: files.filter((file) => !file.current).length,
      })),
  })),
  getRecoveryKeyRoomWraps: vi.fn(async (roomId: number, after = 0, _count?: number, keyId?: string) => {
    if (server.refuseWraps.has(roomId) || keyId !== FORMER_ID) throw refusal(404);
    const left = roomOf(roomId).files.filter((file) => file.fileId > after && !file.current);
    return {
      wraps: left
        .slice(0, server.page)
        .map(({ fileId, former, makerId }) => ({ fileId, privateKeyEnc: former, makerId })),
      hasMore: left.length > server.page,
    };
  }),
  getRecoveryKeyFileHeaders: vi.fn(async (roomId: number, fileIds: number[], keyId?: string) => {
    if (server.refuseHeaders.has(roomId) || keyId !== FORMER_ID) throw refusal(500);
    return roomOf(roomId)
      .files.filter((file) => fileIds.includes(file.fileId) && !file.current && !file.contentGone)
      .map(({ fileId, header }) => ({ fileId, header: arrayBufferToBase64(header) }));
  }),
  setRecoveryKeyRoomWraps: vi.fn(async (roomId: number, keyId: string, wraps: TRecoveryKeyWrapItem[]) => {
    server.beforeStore?.();
    if (keyId !== server.currentId) throw refusal(409);
    const answer = wraps.map(({ fileId, privateKeyEnc }) => {
      const file = roomOf(roomId).files.find((item) => item.fileId === fileId);
      const status = !file ? 404 : file.current ? 409 : (file.status ?? 200);
      if (status !== 200) return { fileId, error: { statusCode: status, message: "" } };
      file!.current = privateKeyEnc;
      return { fileId };
    });
    server.afterStore?.();
    return answer;
  }),
  deleteRecoveryKeyWraps: vi.fn(),
  deleteFormerRecoveryKeyWraps: vi.fn(),
}));

import * as privacy from "../../../api/privacy";
import { encryptFile, generateDEK } from "../../encryption/file-keys";
import { wrapDekForRecoveryKey } from "../../encryption/hpke";
import { InvalidRecoverySecretError } from "../../encryption/recovery-key-errors";
import { onRecoveryKeySettingsStale } from "../../encryption/recovery-key-trust";
import {
  deriveRecoveryPublicKey,
  openRecoverySession,
  RecoverySessionKeyMismatchError,
} from "../../encryption/recovery-session";
import { arrayBufferToBase64 } from "../../encryption/utils";
import { carryOverFiles } from "../recovery-key-carry";

// Entries 0x7f and 0x80 of trezor/python-mnemonic vectors.json.
const FORMER_WORDS =
  "legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth title";
const CURRENT_WORDS =
  "letter advice cage absurd amount doctor acoustic avoid letter advice cage absurd amount doctor acoustic avoid letter advice cage absurd amount doctor acoustic bless";
const FORMER_ID = "44444444-4444-4444-8444-444444444444";
const CURRENT_ID = "55555555-5555-4555-8555-555555555555";
const ADMIN_ID = "22222222-2222-4222-8222-222222222222";
const AUTHOR_ID = "11111111-1111-4111-8111-111111111111";

const formerPublicKey = await deriveRecoveryPublicKey(FORMER_WORDS);
const currentPublicKey = await deriveRecoveryPublicKey(CURRENT_WORDS);
const FORMER_KEY = { id: FORMER_ID, publicKey: arrayBufferToBase64(formerPublicKey) };
const CURRENT_KEY = { id: CURRENT_ID, publicKey: arrayBufferToBase64(currentPublicKey) };

const fileOf = async (
  fileId: number,
  options: { otherKey?: boolean; noName?: boolean } & Partial<StoredFile> = {},
): Promise<StoredFile> => {
  const { otherKey, noName, ...extra } = options;
  const { encryptedBlob, dek } = await encryptFile(
    new Uint8Array(16),
    noName ? {} : { fileName: `file-${fileId}.txt` },
  );
  return {
    fileId,
    header: new Uint8Array(await encryptedBlob.slice(0, 4096).arrayBuffer()),
    former: await wrapDekForRecoveryKey({
      dek: otherKey ? generateDEK() : dek,
      makerUserId: AUTHOR_ID,
      recoveryPublicKey: formerPublicKey,
      recoveryKeyId: FORMER_ID,
      fileId,
    }),
    makerId: AUTHOR_ID,
    ...extra,
  };
};

const run = async (extra: Partial<Parameters<typeof carryOverFiles>[0]> = {}) =>
  carryOverFiles({
    session: await openRecoverySession(FORMER_WORDS, FORMER_KEY),
    currentWords: CURRENT_WORDS,
    currentKey: CURRENT_KEY,
    userId: ADMIN_ID,
    ...extra,
  });

const requests = () =>
  Object.values(privacy).flatMap((api) => (vi.isMockFunction(api) ? api.mock.calls : []));
const allFiles = () => server.rooms.flatMap((room) => room.files);
const coveredIds = () => allFiles().filter((file) => file.current).map((file) => file.fileId);
const clean = { bad: [], unfinished: [], stopped: false, keyChanged: false };

beforeEach(() => {
  server.rooms = [];
  server.currentId = CURRENT_ID;
  server.page = 200;
  server.refuseWraps.clear();
  server.refuseHeaders.clear();
  server.beforeStore = null;
  server.afterStore = null;
  localStorage.clear();
  sessionStorage.clear();
});

describe("Files are carried over from the former key with both phrases", () => {
  it("All files carried over, archived rooms included, page by page", async () => {
    server.page = 2;
    server.rooms = [
      { roomId: 1, title: "One", files: [await fileOf(11), await fileOf(12), await fileOf(13)] },
      { roomId: 2, title: "Covered", files: [await fileOf(21, { current: "wrap" })] },
      { roomId: 3, title: "Archived", archived: true, files: [await fileOf(31)] },
    ];
    const onProgress = vi.fn();

    expect(await run({ onProgress })).toEqual({ ...clean, carried: 4, unchecked: 0 });

    const current = await openRecoverySession(CURRENT_WORDS, CURRENT_KEY);
    for (const { fileId, header, current: wrapped } of [...server.rooms[0].files, ...server.rooms[2].files]) {
      expect(await current.check({ fileId, wrapped: wrapped!, header })).toBe("good");
    }
    current.close();
    expect(onProgress.mock.calls.map(([progress]) => progress.roomsDone)).toEqual([0, 1, 2]);
    expect(vi.mocked(privacy.getRecoveryKeyRoomWraps).mock.calls.map(([roomId]) => roomId)).not.toContain(2);
  });

  it("New words of another key", async () => {
    server.rooms = [{ roomId: 1, title: "One", files: [await fileOf(11)] }];
    const session = await openRecoverySession(FORMER_WORDS, FORMER_KEY);

    await expect(run({ session, currentWords: FORMER_WORDS })).rejects.toBeInstanceOf(
      RecoverySessionKeyMismatchError,
    );
    await expect(run({ session, currentWords: "legal winner" })).rejects.toBeInstanceOf(
      InvalidRecoverySecretError,
    );

    expect(requests()).toEqual([]);
    expect(session.isOpen).toBe(true);
    session.close();
  });

  it("Former words of another key", async () => {
    await expect(openRecoverySession(CURRENT_WORDS, FORMER_KEY)).rejects.toBeInstanceOf(
      RecoverySessionKeyMismatchError,
    );
    expect(requests()).toEqual([]);
  });

  it("Room refused", async () => {
    server.refuseWraps.add(1);
    server.rooms = [
      { roomId: 1, title: "One", files: [await fileOf(11)] },
      { roomId: 2, title: "Two", files: [await fileOf(21), await fileOf(22, { status: 500 })] },
      { roomId: 3, title: "Three", files: [await fileOf(31)] },
    ];

    expect(await run()).toEqual({
      ...clean,
      carried: 2,
      unchecked: 0,
      unfinished: [
        { roomId: 1, title: "One" },
        { roomId: 2, title: "Two" },
      ],
    });
    expect(coveredIds()).toEqual([21, 31]);
  });

  it("The session is closed when the run ends or fails", async () => {
    const ended = await openRecoverySession(FORMER_WORDS, FORMER_KEY);
    await run({ session: ended });
    expect(ended.isOpen).toBe(false);

    vi.mocked(privacy.getRecoveryKeyRooms).mockRejectedValueOnce(refusal(500));
    const failed = await openRecoverySession(FORMER_WORDS, FORMER_KEY);
    await expect(run({ session: failed })).rejects.toThrow("500");
    expect(failed.isOpen).toBe(false);
  });
});

describe("An entry of the former key is compared with its file before it is carried over", () => {
  it("Entry with the key of another file and entry that does not open", async () => {
    const good = await fileOf(11);
    server.rooms = [
      {
        roomId: 1,
        title: "One",
        files: [good, await fileOf(12, { otherKey: true }), await fileOf(13, { former: good.former })],
      },
    ];

    expect(await run()).toEqual({
      ...clean,
      carried: 1,
      unchecked: 0,
      bad: [
        { roomId: 1, fileId: 12, makerId: AUTHOR_ID },
        { roomId: 1, fileId: 13, makerId: AUTHOR_ID },
      ],
    });
    expect(coveredIds()).toEqual([11]);
    expect(
      vi.mocked(privacy.setRecoveryKeyRoomWraps).mock.calls.flatMap(([, , wraps]) => wraps.map((w) => w.fileId)),
    ).toEqual([11]);
  });

  it("Header without a name", async () => {
    server.rooms = [{ roomId: 1, title: "One", files: [await fileOf(11, { noName: true }), await fileOf(12)] }];
    expect(await run()).toEqual({ ...clean, carried: 2, unchecked: 1 });
  });

  it("Headers not given", async () => {
    server.refuseHeaders.add(1);
    server.rooms = [{ roomId: 1, title: "One", files: [await fileOf(11), await fileOf(12, { otherKey: true })] }];

    expect(await run()).toEqual({
      ...clean,
      carried: 0,
      unchecked: 0,
      unfinished: [{ roomId: 1, title: "One" }],
    });
    expect(privacy.setRecoveryKeyRoomWraps).not.toHaveBeenCalled();
  });

  it("A file whose content is gone leaves the room not finished", async () => {
    server.rooms = [{ roomId: 1, title: "One", files: [await fileOf(11, { contentGone: true }), await fileOf(12)] }];
    expect(await run()).toEqual({
      ...clean,
      carried: 1,
      unchecked: 0,
      unfinished: [{ roomId: 1, title: "One" }],
    });
  });
});

describe("Carrying over deletes nothing and writes nothing for a user", () => {
  it("Run ended", async () => {
    server.rooms = [{ roomId: 1, title: "One", files: [await fileOf(11), await fileOf(12)] }];
    const former = allFiles().map((file) => file.former);

    await run();

    expect(allFiles().map((file) => file.former)).toEqual(former);
    expect(privacy.deleteRecoveryKeyWraps).not.toHaveBeenCalled();
    expect(privacy.deleteFormerRecoveryKeyWraps).not.toHaveBeenCalled();
    for (const [, keyId, wraps] of vi.mocked(privacy.setRecoveryKeyRoomWraps).mock.calls) {
      expect(keyId).toBe(CURRENT_ID);
      for (const wrap of wraps) expect(Object.keys(wrap).sort()).toEqual(["fileId", "privateKeyEnc"]);
    }
  });
});

describe("Carrying over goes on from what the server still lists", () => {
  it("Interrupted run", async () => {
    server.page = 1;
    server.rooms = [
      { roomId: 1, title: "One", files: [await fileOf(11), await fileOf(12)] },
      { roomId: 2, title: "Two", files: [await fileOf(21)] },
    ];
    const session = await openRecoverySession(FORMER_WORDS, FORMER_KEY);
    server.afterStore = () => session.close();

    expect(await run({ session })).toEqual({ ...clean, carried: 1, unchecked: 0, stopped: true });
    expect(privacy.getRecoveryKeyRoomWraps).toHaveBeenCalledTimes(1);
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);

    server.afterStore = null;
    vi.mocked(privacy.getRecoveryKeyFileHeaders).mockClear();
    expect(await run()).toEqual({ ...clean, carried: 2, unchecked: 0 });
    expect(
      vi.mocked(privacy.getRecoveryKeyFileHeaders).mock.calls.flatMap(([, fileIds]) => fileIds),
    ).toEqual([12, 21]);
  });

  it("Stopped before the write", async () => {
    server.rooms = [{ roomId: 1, title: "One", files: [await fileOf(11), await fileOf(12)] }];
    const session = await openRecoverySession(FORMER_WORDS, FORMER_KEY);
    const carry = session.carry;
    let made = 0;
    vi.spyOn(session, "carry").mockImplementation(async (params) => {
      const entry = await carry(params);
      made += 1;
      if (made === 2) session.close();
      return entry;
    });
    vi.mocked(privacy.setRecoveryKeyRoomWraps).mockClear();

    expect(await run({ session })).toEqual({ ...clean, carried: 0, unchecked: 0, stopped: true });
    expect(made).toBe(2);
    expect(privacy.setRecoveryKeyRoomWraps).not.toHaveBeenCalled();
    expect(coveredIds()).toEqual([]);
  });

  it("Member and administrator at the same time", async () => {
    server.rooms = [{ roomId: 1, title: "One", files: [await fileOf(11), await fileOf(12), await fileOf(13)] }];
    const [first, second] = server.rooms[0].files;
    // One is covered between the list and the headers, the other before the store.
    const headers = vi.mocked(privacy.getRecoveryKeyFileHeaders).getMockImplementation()!;
    vi.mocked(privacy.getRecoveryKeyFileHeaders).mockImplementationOnce((...args) => {
      first.current = "member";
      return headers(...args);
    });
    server.beforeStore = () => {
      second.current = "member";
    };

    expect(await run()).toEqual({ ...clean, carried: 3, unchecked: 0 });
    expect([first.current, second.current]).toEqual(["member", "member"]);
    expect(allFiles().every((file) => file.former)).toBe(true);
  });

  it("Two administrators", async () => {
    server.page = 1;
    server.rooms = [
      { roomId: 1, title: "One", files: [await fileOf(11), await fileOf(12)] },
      { roomId: 2, title: "Two", files: [await fileOf(21)] },
    ];

    const results = await Promise.all([run(), run({ userId: AUTHOR_ID })]);

    for (const result of results) expect(result).toMatchObject(clean);
    expect(coveredIds()).toEqual([11, 12, 21]);
  });

  it("Another key during the run", async () => {
    server.page = 1;
    server.rooms = [
      { roomId: 1, title: "One", files: [await fileOf(11), await fileOf(12)] },
      { roomId: 2, title: "Two", files: [await fileOf(21)] },
    ];
    server.afterStore = () => {
      server.currentId = "66666666-6666-4666-8666-666666666666";
    };
    const stale = vi.fn();
    const off = onRecoveryKeySettingsStale(stale);

    expect(await run()).toEqual({ ...clean, carried: 1, unchecked: 0, keyChanged: true });

    expect(privacy.setRecoveryKeyRoomWraps).toHaveBeenCalledTimes(2);
    expect(coveredIds()).toEqual([11]);
    expect(stale).toHaveBeenCalledTimes(1);
    off();
  });
});
