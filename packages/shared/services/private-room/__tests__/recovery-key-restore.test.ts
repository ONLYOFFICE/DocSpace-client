// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IDBFactory } from "fake-indexeddb";

import { persistDeviceUnlock } from "../../encryption/device-unlock-store";
import { encryptFile, generateDEK } from "../../encryption/file-keys";
import { wrapDekForRecoveryKey } from "../../encryption/hpke";
import { generateIdentityKeyPair } from "../../encryption/identity";
import { noteRecoveryKeyOfSettings } from "../../encryption/recovery-key-sender";
import { RECOVERY_KEY_PIN_NAME } from "../../encryption/recovery-key-trust";
import { selectUserKey } from "../../encryption/select-user-key";
import { openRecoverySession } from "../../encryption/recovery-session";
import { unwrapDekForCurrentUser, wrapDekForRecipients } from "../../encryption/room-file-access";
import { getTofuStore, resetTofuStores } from "../../encryption/tofu-store";
import type { IdentityKeyPair } from "../../encryption/types";
import { arrayBufferToBase64 } from "../../encryption/utils";
import { mockIDB, resetMockIDB } from "./_helpers/mock-idb";

const server = vi.hoisted(() => ({
  rooms: new Map<number, Map<number, string>>(),
  stored: new Map<number, string>(),
  answer409: false,
  refused: new Set<number>(),
  keyId: "44444444-4444-4444-8444-444444444444",
  requests: [] as string[],
  /** The key a file is encrypted with; a file without one has no name in its header. */
  contentKeys: new Map<number, Uint8Array>(),
  withoutHeader: new Set<number>(),
  headersFailIn: null as number | null,
  refusedRoom: null as number | null,
  /** The key was replaced and no file carried over yet: the files, or only their entries, are not given. */
  withoutEntries: null as "files" | "wraps" | null,
  /** The key was disabled, or the server cannot be reached: every request fails. */
  gone: false,
}));

vi.mock("../../../api/privacy", () => ({
  getRecoveryUserKeys: async () => {
    server.requests.push("keys");
    if (server.gone) throw new Error("404");
    return [];
  },
  getRecoveryRooms: async (_userId: string, startIndex: number, count: number) => {
    server.requests.push("rooms");
    const rooms = Array.from(server.rooms)
      .filter(([, files]) => files.size > 0)
      .map(([roomId, files]) => ({
        roomId,
        title: `Room ${roomId}`,
        filesToRecover: files.size,
        recoverableFiles: files.size,
      }));
    return { rooms: rooms.slice(startIndex, startIndex + count) };
  },
  getRecoveryFiles: async (
    _userId: string,
    roomId: number,
    afterFileId: number,
    count: number,
  ) => {
    server.requests.push(`files ${roomId} ${afterFileId}`);
    if (server.gone || server.refusedRoom === roomId) throw new Error("403");
    if (server.withoutEntries === "files") return { fileIds: [], hasMore: false };
    // Only files with an entry are listed, as by GetRecoveryFilesAsync of the server.
    const ids = Array.from(server.rooms.get(roomId)!)
      .filter(([id, wrap]) => wrap && id > afterFileId)
      .map(([id]) => id)
      .sort((a, b) => a - b);
    return { fileIds: ids.slice(0, count), hasMore: ids.length > count };
  },
  getRecoveryWraps: async (_userId: string, roomId: number, fileIds: number[]) => {
    server.requests.push(`wraps ${roomId} ${fileIds.length}`);
    if (server.withoutEntries === "wraps") return [];
    const files = server.rooms.get(roomId)!;
    // An empty string stands for a file without an entry for the recovery key.
    return fileIds
      .filter((id) => files.get(id))
      .map((fileId) => ({ fileId, privateKeyEnc: files.get(fileId)! }));
  },
  getRecoveryKeyFileHeaders: async (roomId: number, fileIds: number[]) => {
    server.requests.push(`headers ${roomId} ${fileIds.length}`);
    if (server.headersFailIn === roomId) throw new Error("500");
    return Promise.all(
      fileIds
        .filter((fileId) => !server.withoutHeader.has(fileId))
        .map(async (fileId) => {
          const dek = server.contentKeys.get(fileId);
          const { encryptedBlob } = await encryptFile(new Uint8Array(8), {
            dek: dek?.slice() ?? generateDEK(),
            fileName: dek && "report.docx",
          });
          const header = await encryptedBlob.slice(0, 4096).arrayBuffer();
          return { fileId, header: arrayBufferToBase64(new Uint8Array(header)) };
        }),
    );
  },
  setRecoveryAccess: async (
    _userId: string,
    roomId: number,
    items: { fileId: number; privateKeyEnc: string }[],
  ) => {
    server.requests.push(`access ${roomId} ${items.length}`);
    return items.map((item) => {
      if (server.refused.has(item.fileId))
        return { fileId: item.fileId, error: { statusCode: 403, message: "" } };
      if (server.answer409)
        return { fileId: item.fileId, error: { statusCode: 409, message: "" } };
      server.rooms.get(roomId)!.delete(item.fileId);
      server.stored.set(item.fileId, item.privateKeyEnc);
      return { fileId: item.fileId };
    });
  },
}));

vi.mock("../../../api/files", () => ({
  getSettingsFiles: async () => ({ recoveryKey: { id: server.keyId } }),
}));

const page = vi.hoisted(() => ({ hasActiveKey: true }));
vi.mock("../../../context/recovery-key", () => ({
  hasActiveRecoveryKey: () => page.hasActiveKey,
}));

import { type RestoreRoomProgress, restoreUserAccess } from "../recovery-key-restore";

// The 0x7f entry of trezor/python-mnemonic vectors.json; design.md of stage 1, decision 3, records its public key.
const KEY_WORDS =
  "legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth title";
const PUBLIC_KEY = arrayBufferToBase64(
  new Uint8Array(
    "71b695224c645ca02105db6fb8d1e382b2fc0c12763c0909366045f432e5e314"
      .match(/../g)!
      .map((byte) => Number.parseInt(byte, 16)),
  ),
);
const KEY_ID = "44444444-4444-4444-8444-444444444444";
const PUBLISHED = { id: KEY_ID, publicKey: PUBLIC_KEY };
const USER_ID = "11111111-1111-4111-8111-111111111111";
const USER_KEY_ID = "77777777-7777-4777-8777-777777777777";
const pub = (pair: IdentityKeyPair) => arrayBufferToBase64(pair.publicKey);

let user: IdentityKeyPair;
const deks = new Map<number, Uint8Array>();

const addFiles = async (roomId: number, fileIds: number[], makerUserId = USER_ID) => {
  const files = server.rooms.get(roomId) ?? new Map<number, string>();
  server.rooms.set(roomId, files);
  for (const fileId of fileIds) {
    const dek = generateDEK();
    deks.set(fileId, dek.slice());
    server.contentKeys.set(fileId, dek.slice());
    files.set(
      fileId,
      await wrapDekForRecoveryKey({
        dek,
        makerUserId,
        recoveryPublicKey: new Uint8Array(
          Buffer.from(PUBLIC_KEY, "base64"),
        ),
        recoveryKeyId: KEY_ID,
        fileId,
      }),
    );
  }
};

const restore = async (userKey = { id: USER_KEY_ID, publicKey: pub(user) }) => {
  const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
  const rooms = await restoreUserAccess({ session, userId: USER_ID, userKey });
  session.close();
  return rooms;
};

const range = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => from + i);

beforeEach(async () => {
  noteRecoveryKeyOfSettings(null);
  user = await generateIdentityKeyPair();
  server.rooms.clear();
  server.stored.clear();
  server.answer409 = false;
  server.refused.clear();
  server.keyId = KEY_ID;
  server.requests.length = 0;
  server.contentKeys.clear();
  server.withoutHeader.clear();
  server.headersFailIn = null;
  server.refusedRoom = null;
  server.withoutEntries = null;
  server.gone = false;
  page.hasActiveKey = true;
  deks.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Access is returned to a user from the organization's entries", () => {
  it("Files returned", async () => {
    resetMockIDB();
    vi.stubGlobal("indexedDB", mockIDB);
    resetTofuStores();
    await getTofuStore(USER_ID).checkKey(RECOVERY_KEY_PIN_NAME, PUBLIC_KEY);
    await getTofuStore(USER_ID).setExtras(RECOVERY_KEY_PIN_NAME, { keyId: KEY_ID, origin: "confirmed" });
    await addFiles(1, range(1, 201));
    await addFiles(2, [500]);

    const rooms = await restore();

    expect(rooms.map(({ roomId, returned, notReturned }) => [roomId, returned, notReturned])).toEqual([
      [1, 201, 0],
      [2, 1, 0],
    ]);
    expect(server.requests).toEqual([
      "rooms",
      "files 1 0",
      "wraps 1 200",
      "headers 1 50",
      "headers 1 50",
      "headers 1 50",
      "headers 1 50",
      "access 1 200",
      "wraps 1 1",
      "headers 1 1",
      "access 1 1",
      "files 2 0",
      "wraps 2 1",
      "headers 2 1",
      "access 2 1",
    ]);
    for (const fileId of [1, 201, 500]) {
      const dek = await unwrapDekForCurrentUser({
        fileKeys: [
          { userId: USER_ID, publicKeyId: USER_KEY_ID, privateKeyEnc: server.stored.get(fileId)! },
        ],
        roomMemberKeys: [],
        currentUserId: USER_ID,
        currentIdentity: user,
        fileId,
      });
      expect(dek).toEqual(deks.get(fileId));
    }
  });

  it("User who lost one of the rooms during the write", async () => {
    await addFiles(1, [1, 2]);
    await addFiles(2, [500]);
    server.refused.add(1).add(2);

    const rooms = await restore();

    expect(
      rooms.map(({ roomId, returned, notReturned, unfinished }) => [roomId, returned, notReturned, unfinished]),
    ).toEqual([
      [1, 0, 2, false],
      [2, 1, 0, false],
    ]);
  });

  it("User with several keys", async () => {
    const old = await generateIdentityKeyPair();
    const pairs = [
      { id: USER_KEY_ID, publicKey: pub(user), date: "2026-06-01T00:00:00Z" },
      { id: "88888888-8888-4888-8888-888888888888", publicKey: pub(old), date: "2026-01-01T00:00:00Z" },
    ];
    await addFiles(1, [1]);

    await restore(selectUserKey(pairs)!);

    const opens = (identity: IdentityKeyPair, publicKeyId: string) =>
      unwrapDekForCurrentUser({
        fileKeys: [{ userId: USER_ID, publicKeyId, privateKeyEnc: server.stored.get(1)! }],
        roomMemberKeys: [],
        currentUserId: USER_ID,
        currentIdentity: identity,
        fileId: 1,
      });
    expect(await opens(user, USER_KEY_ID)).toEqual(deks.get(1));
    expect(await opens(old, pairs[1].id).catch(() => null)).not.toEqual(deks.get(1));
  });

  it("Files issued with a former key", async () => {
    const formerId = "55555555-5555-4555-8555-555555555555";
    const senderOf = (entry: string) => Buffer.from(entry, "base64").subarray(38, 54).toString("hex");
    await addFiles(1, [1]);
    const [issued] = await wrapDekForRecipients({
      dek: deks.get(1)!.slice(),
      senderIdentity: await generateIdentityKeyPair(),
      senderUserId: formerId,
      recipients: [{ userId: USER_ID, publicKeyId: USER_KEY_ID, publicKey: pub(user) }],
      fileId: 1,
    });
    server.stored.set(1, issued.privateKeyEnc);
    expect(senderOf(server.stored.get(1)!)).toBe(formerId.replaceAll("-", ""));

    const [room] = await restore();

    expect([room.returned, room.notReturned]).toEqual([1, 0]);
    expect(senderOf(server.stored.get(1)!)).toBe(KEY_ID.replaceAll("-", ""));
    expect(server.requests).toEqual(["rooms", "files 1 0", "wraps 1 1", "headers 1 1", "access 1 1"]);
  });

  it("File of an author who replaced the key", async () => {
    await addFiles(1, [1], "22222222-2222-4222-8222-222222222222");

    const [room] = await restore();

    expect([room.returned, room.notReturned]).toEqual([1, 0]);
    expect(server.stored.has(1)).toBe(true);
  });

  it("Interrupted recovery", async () => {
    await addFiles(1, range(1, 250));
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    let batches = 0;
    await restoreUserAccess({
      session,
      userId: USER_ID,
      userKey: { id: USER_KEY_ID, publicKey: pub(user) },
      onProgress: () => {
        batches += 1;
        if (batches === 2) session.close();
      },
    });
    expect(server.stored.size).toBe(200);
    server.requests.length = 0;

    const [room] = await restore();

    expect([room.filesToRecover, room.returned]).toEqual([50, 50]);
    expect(server.requests).toEqual([
      "rooms",
      "files 1 0",
      "wraps 1 50",
      "headers 1 50",
      "access 1 50",
    ]);
  });

  it("Entry that does not open", async () => {
    await addFiles(1, [1, 2, 3]);
    server.rooms.get(1)!.set(2, server.rooms.get(1)!.get(1)!);

    const [room] = await restore();

    expect(room).toMatchObject({ returned: 2, notReturned: 1 });
    expect(Array.from(server.stored.keys())).toEqual([1, 3]);
  });

  it("Wrap for the user's key fails", async () => {
    await addFiles(1, [1, 2]);

    const [room] = await restore({ id: USER_KEY_ID, publicKey: "AAAA" });

    expect([room.returned, room.notReturned]).toEqual([0, 2]);
    expect(server.requests.some((request) => request.startsWith("access"))).toBe(false);
  });

  it("Batch sent twice", async () => {
    await addFiles(1, [1, 2]);
    server.answer409 = true;

    const [room] = await restore();

    expect([room.returned, room.notReturned]).toEqual([2, 0]);
  });

  it("Key changed during a recovery", async () => {
    await addFiles(1, [11]);
    await addFiles(2, [21]);
    server.answer409 = true;
    server.keyId = "55555555-5555-4555-8555-555555555555";
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    let rooms: RestoreRoomProgress[] = [];

    await expect(
      restoreUserAccess({
        session,
        userId: USER_ID,
        userKey: { id: USER_KEY_ID, publicKey: pub(user) },
        onProgress: (progress) => {
          rooms = progress;
        },
      }),
    ).rejects.toThrow("The recovery key was changed");
    session.close();

    expect(rooms.map((room) => [room.returned, room.unfinished])).toEqual([
      [0, true],
      [0, false],
    ]);
    expect(server.requests.filter((request) => request.startsWith("access"))).toEqual(["access 1 1"]);
  });

  it("Key changed before the entries were read", async () => {
    await addFiles(1, [11, 12]);
    await addFiles(2, [21]);
    // The entry of file 12 stands for one of the new key: the session does not open it.
    server.rooms.get(1)!.set(12, server.rooms.get(1)!.get(11)!);
    server.keyId = "55555555-5555-4555-8555-555555555555";

    await expect(restore()).rejects.toThrow("The recovery key was changed");

    expect(server.requests.some((request) => request.startsWith("access"))).toBe(false);
    expect(server.requests).not.toContain("wraps 2 1");
  });

  it.each(["files", "wraps"] as const)(
    "Key changed before the files were carried over: no %s",
    async (missing) => {
      await addFiles(1, [11, 12]);
      await addFiles(2, [21]);
      server.withoutEntries = missing;
      server.keyId = "55555555-5555-4555-8555-555555555555";

      await expect(restore()).rejects.toThrow("The recovery key was changed");

      expect(server.requests.some((request) => request.startsWith("access"))).toBe(false);
      expect(server.requests).not.toContain("files 2 0");
    },
  );

  it("Entry gone while the key stays", async () => {
    await addFiles(1, [11]);
    await addFiles(2, [21]);
    server.withoutEntries = "wraps";

    const rooms = await restore();

    expect(rooms.map((room) => [room.returned, room.notReturned, room.unfinished])).toEqual([
      [0, 1, false],
      [0, 1, false],
    ]);
  });

  it("Entry with the key of another file", async () => {
    await addFiles(1, [1, 2]);
    server.contentKeys.set(2, generateDEK());

    const [room] = await restore();

    expect(Array.from(server.stored.keys())).toEqual([1]);
    expect(room).toMatchObject({ returned: 1, notReturned: 0, badEntries: 1, unchecked: 0 });
  });

  it("Header without a name, or not given", async () => {
    await addFiles(1, [1, 2, 3]);
    server.contentKeys.delete(2);
    server.withoutHeader.add(3);

    const [room] = await restore();

    expect(Array.from(server.stored.keys())).toEqual([1, 2, 3]);
    expect(room).toMatchObject({ returned: 3, notReturned: 0, badEntries: 0, unchecked: 2 });
  });

  it("Header request failed", async () => {
    await addFiles(1, [1, 2]);
    await addFiles(2, [500]);
    server.headersFailIn = 1;

    const rooms = await restore();

    expect(rooms[0]).toMatchObject({ returned: 0, notReturned: 0, badEntries: 0, unfinished: true });
    expect(rooms[1]).toMatchObject({ returned: 1, unfinished: false });
    expect(Array.from(server.stored.keys())).toEqual([500]);
  });

  it("One room fails", async () => {
    await addFiles(1, [1]);
    await addFiles(2, [500]);
    await addFiles(3, [900]);
    server.refusedRoom = 2;

    const rooms = await restore();

    expect(rooms.map((room) => [room.roomId, room.returned, room.unfinished])).toEqual([
      [1, 1, false],
      [2, 0, true],
      [3, 1, false],
    ]);
  });

  it("Broken off: the key is gone in the middle of a recovery", async () => {
    await addFiles(1, [1]);
    await addFiles(2, [500]);
    await addFiles(3, [900]);
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const progress: number[] = [];

    await expect(
      restoreUserAccess({
        session,
        userId: USER_ID,
        userKey: { id: USER_KEY_ID, publicKey: pub(user) },
        onProgress: (rooms) => {
          progress.push(rooms.reduce((sum, room) => sum + room.returned, 0));
          if (server.stored.size === 1) server.gone = true;
        },
      }),
    ).rejects.toThrow();
    session.close();

    expect(progress.at(-1)).toBe(1);
    expect(server.requests.slice(-2)).toEqual(["files 2 0", "keys"]);
  });

  // Spec: private-rooms/encryption-core, "Trust in the recovery key ends with its conditions"
  it("Key disabled during the pass: a recovery", async () => {
    await addFiles(1, [1]);
    await addFiles(2, [500]);
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);

    const rooms = await restoreUserAccess({
      session,
      userId: USER_ID,
      userKey: { id: USER_KEY_ID, publicKey: pub(user) },
      onProgress: () => {
        if (server.stored.size === 1) page.hasActiveKey = false;
      },
    });
    session.close();

    expect(rooms.map((room) => [room.returned, room.unfinished])).toEqual([
      [1, false],
      [0, true],
    ]);
    expect(server.requests.filter((request) => request.startsWith("access"))).toEqual(["access 1 1"]);
  });

  it("Nothing kept in the browser", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    const admin = await generateIdentityKeyPair();
    expect(await persistDeviceUnlock(USER_ID, pub(admin), admin)).toBe(true);
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("docspace-passkey-unlock", 1);
      open.onupgradeneeded = () =>
        open.result.createObjectStore("passkey_unlock", { keyPath: "userId" });
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction("passkey_unlock", "readwrite");
        tx.objectStore("passkey_unlock").put({ userId: USER_ID, credentialId: "credential" });
        tx.oncomplete = () => (open.result.close(), resolve());
      };
    });
    await addFiles(1, [1, 2]);
    const before = await snapshotStorage();
    expect(before).toContain("docspace-device-unlock/");
    expect(before).toContain("docspace-passkey-unlock/");

    await restore();

    const after = await snapshotStorage();
    expect(after).toEqual(before);
    for (const word of KEY_WORDS.split(" ")) expect(after).not.toContain(` ${word} `);
  });
});

describe("A running recovery can be stopped", () => {
  it("Stopped before the write", async () => {
    await addFiles(1, [1, 2]);
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const issue = session.issue;
    let issued = 0;
    vi.spyOn(session, "issue").mockImplementation(async (params) => {
      const made = await issue(params);
      issued += 1;
      if (issued === 2) session.close();
      return made;
    });

    const [room] = await restoreUserAccess({
      session,
      userId: USER_ID,
      userKey: { id: USER_KEY_ID, publicKey: pub(user) },
    });

    expect(issued).toBe(2);
    expect(room.returned).toBe(0);
    expect(server.requests.filter((request) => request.startsWith("access"))).toEqual([]);
  });

  it("Stop makes no further request", async () => {
    await addFiles(1, range(1, 250));
    await addFiles(2, [500]);
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    let calls = 0;

    await restoreUserAccess({
      session,
      userId: USER_ID,
      userKey: { id: USER_KEY_ID, publicKey: pub(user) },
      onProgress: () => {
        calls += 1;
        if (calls === 2) session.close();
      },
    });

    expect(server.requests).toEqual([
      "rooms",
      "files 1 0",
      "wraps 1 200",
      "headers 1 50",
      "headers 1 50",
      "headers 1 50",
      "headers 1 50",
      "access 1 200",
    ]);
  });
});

describe("File keys are handed to a member the organization added", () => {
  const ROOM = {
    roomId: 1,
    title: "Room 1",
    filesToRecover: 0,
    recoverableFiles: 0,
    archived: false,
  };
  const handOut = async (onProgress?: (session: { close: () => void }) => void) => {
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const [room] = await restoreUserAccess({
      session,
      userId: USER_ID,
      userKey: { id: USER_KEY_ID, publicKey: pub(user) },
      room: ROOM,
      onProgress: onProgress && (() => onProgress(session)),
    });
    session.close();
    return room;
  };
  const opens = (fileId: number) =>
    unwrapDekForCurrentUser({
      fileKeys: [{ userId: USER_ID, publicKeyId: USER_KEY_ID, privateKeyEnc: server.stored.get(fileId)! }],
      roomMemberKeys: [],
      currentUserId: USER_ID,
      currentIdentity: user,
      fileId,
    });

  it("Keys handed over", async () => {
    await addFiles(1, [1, 2]);

    const room = await handOut();

    expect([room.returned, room.notReturned]).toEqual([2, 0]);
    expect(await opens(1)).toEqual(deks.get(1));
    expect(await opens(2)).toEqual(deks.get(2));
  });

  it("Other rooms of the member", async () => {
    await addFiles(1, [1]);
    await addFiles(2, [500]);

    await handOut();

    expect(server.requests).toEqual(["files 1 0", "wraps 1 1", "headers 1 1", "access 1 1"]);
    expect(server.stored.has(500)).toBe(false);
  });

  it("File without an entry for the recovery key", async () => {
    await addFiles(1, [1]);
    server.rooms.get(1)!.set(2, "");

    const room = await handOut();

    expect(room).toMatchObject({ returned: 1, notReturned: 0 });
    expect(server.stored.has(2)).toBe(false);
  });

  it("Bad entry", async () => {
    await addFiles(1, [1, 2]);
    server.rooms.get(1)!.set(3, "");
    server.contentKeys.set(2, generateDEK());

    const room = await handOut();

    expect(room).toMatchObject({ returned: 1, notReturned: 0, badEntries: 1 });
    expect(server.stored.has(2)).toBe(false);
  });

  it("Interrupted hand-out", async () => {
    await addFiles(1, range(1, 250));
    let batches = 0;
    await handOut((session) => {
      batches += 1;
      if (batches === 2) session.close();
    });
    expect(server.stored.size).toBe(200);
    server.requests.length = 0;

    const room = await handOut();

    expect(room.returned).toBe(50);
    expect(server.requests).toEqual(["files 1 0", "wraps 1 50", "headers 1 50", "access 1 50"]);
  });
});

const snapshotStorage = async () => {
  const parts: string[] = [];
  for (const { name } of await indexedDB.databases()) {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(name!);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    for (const store of Array.from(db.objectStoreNames)) {
      const all = await new Promise<unknown[]>((resolve, reject) => {
        const req = db.transaction(store).objectStore(store).getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      parts.push(`${name}/${store}: ${JSON.stringify(all)}`);
    }
    db.close();
  }
  for (const storage of [localStorage, sessionStorage]) {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i)!;
      parts.push(`${key}=${storage.getItem(key)}`);
    }
  }
  return ` ${parts.join(" ")} `;
};
