// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { generateDEK } from "../../encryption/file-keys";
import { generateIdentityKeyPair } from "../../encryption/identity";
import { noteIssuedFile, noteRecoveryKeyOfSettings } from "../../encryption/recovery-key-sender";
import { RECOVERY_KEY_PIN_NAME } from "../../encryption/recovery-key-trust";
import {
  unwrapDekForCurrentUser,
  wrapDekForRecipients,
} from "../../encryption/room-file-access";
import { getTofuStore, resetTofuStores } from "../../encryption/tofu-store";
import type { IdentityKeyPair, ServerAccessKeyDto } from "../../encryption/types";
import { arrayBufferToBase64 } from "../../encryption/utils";
import { mockIDB, resetMockIDB } from "./_helpers/mock-idb";

const env = vi.hoisted(() => ({
  readOwn: vi.fn(),
  write: vi.fn(),
  getCached: vi.fn(),
  requireUnlock: vi.fn(),
}));

vi.mock("../../../api/files", () => ({
  getOwnFileEncryptionKeysBatch: (...args: unknown[]) => env.readOwn(...args),
  setFileEncryptionKeysBatch: (...args: unknown[]) => env.write(...args),
}));
vi.mock("../../encryption/secret-storage", () => ({
  SecretStorage: { getCached: (userId: string) => env.getCached(userId) },
  requireUnlock: env.requireUnlock,
}));

import {
  NOTICE_IDLE_MS,
  REWRITE_DELAY_MS,
  REWRITE_LOCK_PREFIX,
  registerIssuedEntryRewriter,
} from "../recovery-key-rewrite";

const USER = "11111111-1111-4111-8111-111111111111";
const KEY_ID = "55555555-5555-4555-8555-555555555555";
const OWN_KEY_ID = "77777777-7777-4777-8777-777777777777";
const pub = (pair: IdentityKeyPair) =>
  arrayBufferToBase64(pair.publicKey.buffer as ArrayBuffer);

let user: IdentityKeyPair;
let recovery: IdentityKeyPair;
const issued = new Map<number, { dek: Uint8Array; keys: ServerAccessKeyDto[] }>();
const onRestored = vi.fn();
let unregister: (() => void) | null = null;

const issue = async (fileId: number) => {
  const dek = generateDEK();
  const keys = await wrapDekForRecipients({
    dek,
    senderIdentity: recovery,
    senderUserId: KEY_ID,
    recipients: [{ userId: USER, publicKey: pub(user) }],
    fileId,
  });
  issued.set(fileId, { dek: dek.slice(), keys });
};

const open = (fileId: number) =>
  unwrapDekForCurrentUser({
    fileKeys: issued.get(fileId)!.keys,
    roomMemberKeys: [],
    currentUserId: USER,
    currentIdentity: user,
    fileId,
  });

const register = () => {
  unregister = registerIssuedEntryRewriter({
    ownKey: () => ({ userId: USER, publicKey: pub(user), publicKeyId: OWN_KEY_ID }),
    onRestored,
  });
};

const settle = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  for (let i = 0; i < 50; i++) await Promise.resolve();
};

const writtenIds = () =>
  env.write.mock.calls.map(([items]) =>
    (items as Array<{ fileId: number }>).map((item) => item.fileId),
  );

beforeAll(async () => {
  user = await generateIdentityKeyPair();
  recovery = await generateIdentityKeyPair();
});

beforeEach(async () => {
  noteRecoveryKeyOfSettings(null);
  resetMockIDB();
  vi.stubGlobal("indexedDB", mockIDB);
  resetTofuStores();
  issued.clear();
  await getTofuStore(USER).checkKey(RECOVERY_KEY_PIN_NAME, pub(recovery));
  await getTofuStore(USER).setExtras(RECOVERY_KEY_PIN_NAME, {
    keyId: KEY_ID,
    origin: "confirmed",
  });
  env.getCached.mockImplementation(() => user);
  env.readOwn.mockImplementation(async (fileIds: number[]) =>
    fileIds.map((fileId) => ({ fileId, fileKeys: issued.get(fileId)?.keys })),
  );
  env.write.mockImplementation(async (items: Array<{ fileId: number }>) =>
    items.map((item) => ({
      fileId: item.fileId,
      skippedUserIds: [],
      alreadyWrittenUserIds: [],
    })),
  );
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  unregister?.();
  unregister = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("An opened issued entry is replaced by the user's own entry", () => {
  it("List of a room opened", async () => {
    const ids = Array.from({ length: 50 }, (_, i) => i + 1);
    for (const id of ids) await issue(id);
    register();

    for (const id of ids) await open(id);
    await settle(REWRITE_DELAY_MS);
    // A hundred unwraps and wraps of real crypto: slow when the pre-push gate runs three suites at once.
    await vi.waitFor(() => expect(env.write).toHaveBeenCalled(), { timeout: 60000 });

    expect(env.readOwn).toHaveBeenCalledTimes(1);
    expect(env.readOwn.mock.calls[0][0]).toEqual(ids);
    expect(writtenIds()).toEqual([ids]);
    await settle(NOTICE_IDLE_MS);
    expect(onRestored).toHaveBeenCalledTimes(1);
    expect(onRestored).toHaveBeenCalledWith(50);
  });

  it("Entry replaced", async () => {
    await issue(7);
    register();

    await open(7);
    await settle(REWRITE_DELAY_MS);
    await vi.waitFor(() => expect(env.write).toHaveBeenCalled(), { timeout: 10000 });

    const [[items]] = env.write.mock.calls as [
      [Array<{ fileId: number; keys: ServerAccessKeyDto[] }>],
    ];
    expect(items[0].keys.map((k) => [k.userId, k.publicKeyId])).toEqual([
      [USER, OWN_KEY_ID],
    ]);
    const dek = await unwrapDekForCurrentUser({
      fileKeys: items[0].keys,
      roomMemberKeys: [{ userId: USER, publicKey: pub(user) }],
      currentUserId: USER,
      currentIdentity: user,
      fileId: 7,
    });
    expect(dek).toEqual(issued.get(7)!.dek);
  });

  it("Personal key locked", async () => {
    await issue(7);
    register();
    await open(7);
    env.getCached.mockImplementationOnce(() => user).mockImplementation(() => null);

    await settle(REWRITE_DELAY_MS);
    await vi.waitFor(() => expect(env.getCached).toHaveBeenCalledTimes(2));
    await settle(NOTICE_IDLE_MS);

    expect(env.write).not.toHaveBeenCalled();
    expect(env.requireUnlock).not.toHaveBeenCalled();
    expect(onRestored).not.toHaveBeenCalled();
  });

  it("Member without the right to add content", async () => {
    await issue(7);
    env.write.mockImplementation(async (items: Array<{ fileId: number }>) =>
      items.map((item) => ({
        fileId: item.fileId,
        skippedUserIds: [],
        alreadyWrittenUserIds: [],
        error: { statusCode: 403, message: "" },
      })),
    );
    register();

    await open(7);
    await settle(REWRITE_DELAY_MS);
    await vi.waitFor(() => expect(env.write).toHaveBeenCalled(), { timeout: 10000 });
    expect(await open(7)).toEqual(issued.get(7)!.dek);
    await settle(REWRITE_DELAY_MS + NOTICE_IDLE_MS);

    expect(env.write).toHaveBeenCalledTimes(1);
    expect(onRestored).not.toHaveBeenCalled();
  });

  it("File never opened", async () => {
    await issue(7);
    await issue(8);
    register();

    await open(7);
    await settle(REWRITE_DELAY_MS);
    await vi.waitFor(() => expect(env.write).toHaveBeenCalled(), { timeout: 10000 });

    expect(env.readOwn.mock.calls).toEqual([[[7]]]);
    expect(writtenIds()).toEqual([[7]]);
  });

  it("Entry already replaced in another tab", async () => {
    await issue(7);
    const ownEntry = await wrapDekForRecipients({
      dek: issued.get(7)!.dek,
      senderIdentity: user,
      senderUserId: USER,
      recipients: [{ userId: USER, publicKey: pub(user), publicKeyId: OWN_KEY_ID }],
      fileId: 7,
    });
    env.readOwn.mockImplementation(async (fileIds: number[]) =>
      fileIds.map((fileId) => ({ fileId, fileKeys: ownEntry })),
    );
    const request = vi.fn((_name: string, run: () => Promise<void>) => run());
    vi.stubGlobal("navigator", { ...navigator, locks: { request } });
    register();

    await open(7);
    await settle(REWRITE_DELAY_MS);
    await vi.waitFor(() => expect(env.readOwn).toHaveBeenCalled());
    await settle(NOTICE_IDLE_MS);

    expect(request.mock.calls[0][0]).toBe(REWRITE_LOCK_PREFIX + USER);
    expect(env.write).not.toHaveBeenCalled();
    expect(onRestored).not.toHaveBeenCalled();
  });

  it("Same file opened in two tabs", async () => {
    await issue(7);
    // One lock for both tabs, as the browser grants it to one at a time.
    let held: Promise<unknown> = Promise.resolve();
    const request = vi.fn((_name: string, run: () => Promise<void>) => {
      const next = held.then(run);
      held = next.catch(() => undefined);
      return next;
    });
    vi.stubGlobal("navigator", { ...navigator, locks: { request } });
    env.write.mockImplementation(async (items: Array<{ fileId: number; keys: ServerAccessKeyDto[] }>) =>
      items.map((item) => {
        issued.get(item.fileId)!.keys = item.keys;
        return { fileId: item.fileId, skippedUserIds: [], alreadyWrittenUserIds: [] };
      }),
    );
    const first = registerIssuedEntryRewriter({
      ownKey: () => ({ userId: USER, publicKey: pub(user), publicKeyId: OWN_KEY_ID }),
      onRestored,
    });
    await open(7);
    register();
    await open(7);

    await settle(REWRITE_DELAY_MS);
    await vi.waitFor(() => expect(env.readOwn).toHaveBeenCalledTimes(2));
    await settle(NOTICE_IDLE_MS);
    first();

    expect(env.write).toHaveBeenCalledTimes(1);
    expect(onRestored.mock.calls.reduce((sum, [count]) => sum + count, 0)).toBe(1);
  });

  it("Ids opened while no rewriter is registered are dropped", async () => {
    await issue(7);
    await open(7);
    noteIssuedFile(8);
    register();

    await settle(REWRITE_DELAY_MS + NOTICE_IDLE_MS);

    expect(env.readOwn).not.toHaveBeenCalled();
    expect(env.write).not.toHaveBeenCalled();
  });
});

describe("The user's own entry is wrapped for the unlocked personal key", () => {
  it("List names another pair first", async () => {
    const other = await generateIdentityKeyPair();
    unregister = registerIssuedEntryRewriter({
      ownKey: (identity) =>
        identity
          ? { userId: USER, publicKey: pub(identity), publicKeyId: "unlocked-pair" }
          : { userId: USER, publicKey: pub(other), publicKeyId: "first-pair" },
      onRestored,
    });
    await issue(7);

    await open(7);
    await settle(REWRITE_DELAY_MS);
    await vi.waitFor(() => expect(env.write).toHaveBeenCalled());

    const [[items]] = env.write.mock.calls as [[Array<{ keys: ServerAccessKeyDto[] }>]];
    expect(items[0].keys).toEqual([
      expect.objectContaining({ userId: USER, publicKeyId: "unlocked-pair" }),
    ]);
    const dek = await unwrapDekForCurrentUser({
      fileKeys: items[0].keys,
      roomMemberKeys: [{ userId: USER, publicKey: pub(user) }],
      currentUserId: USER,
      currentIdentity: user,
      fileId: 7,
    });
    expect(dek).toEqual(issued.get(7)!.dek);
  });

  it("Unlocked pair not in the list", async () => {
    const other = await generateIdentityKeyPair();
    unregister = registerIssuedEntryRewriter({
      ownKey: () => ({ userId: USER, publicKey: pub(other), publicKeyId: "first-pair" }),
      onRestored,
    });
    await issue(7);

    await open(7);
    await settle(REWRITE_DELAY_MS + NOTICE_IDLE_MS);

    expect(env.write).not.toHaveBeenCalled();
    expect(onRestored).not.toHaveBeenCalled();
  });
});
