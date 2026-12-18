// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const removal = vi.hoisted(() => ({ remove: vi.fn(async (_fileId: number) => undefined) }));
vi.mock("../../../api/files", () => ({
  deleteOwnFileEncryptionKey: (fileId: number) => removal.remove(fileId),
}));

import { generateDEK } from "../../encryption/file-keys";
import { generateIdentityKeyPair } from "../../encryption/identity";
import {
  unwrapDekForCurrentUser,
  wrapDekForRecipients,
} from "../../encryption/room-file-access";
import { resetTofuStores } from "../../encryption/tofu-store";
import type { IdentityKeyPair, ServerAccessKeyDto } from "../../encryption/types";
import { arrayBufferToBase64 } from "../../encryption/utils";
import {
  OWN_ENTRY_REMOVAL_DELAY_MS,
  registerOwnEntryRemoval,
  reportKeyIdOf,
} from "../own-entry-removal";
import { mockIDB, resetMockIDB } from "./_helpers/mock-idb";

const USER = "11111111-1111-4111-8111-111111111111";
const SENDER = "22222222-2222-4222-8222-222222222222";
const OWN_KEY_ID = "77777777-7777-4777-8777-777777777777";
const pub = (pair: IdentityKeyPair) =>
  arrayBufferToBase64(pair.publicKey.buffer as ArrayBuffer);

let user: IdentityKeyPair;
let sender: IdentityKeyPair;
let forger: IdentityKeyPair;
let unregister: (() => void) | null = null;

/** An entry for the user's pair that claims the sender and opens with none of its keys. */
const unopenable = (fileId: number): Promise<ServerAccessKeyDto[]> =>
  wrapDekForRecipients({
    dek: generateDEK(),
    senderIdentity: forger,
    senderUserId: SENDER,
    recipients: [{ userId: USER, publicKey: pub(user), publicKeyId: OWN_KEY_ID }],
    fileId,
  });

const read = async (fileId: number) => {
  await expect(
    unwrapDekForCurrentUser({
      fileKeys: await unopenable(fileId),
      roomMemberKeys: [{ userId: SENDER, publicKey: pub(sender) }],
      userKeys: [{ id: OWN_KEY_ID }],
      currentUserId: USER,
      currentIdentity: user,
      fileId,
      reportKeyId: reportKeyIdOf(USER),
    }),
  ).rejects.toThrow();
};

const settle = async () => {
  await vi.advanceTimersByTimeAsync(OWN_ENTRY_REMOVAL_DELAY_MS);
  for (let i = 0; i < 50; i++) await Promise.resolve();
};

const removed = () => removal.remove.mock.calls.map(([fileId]) => fileId);

beforeAll(async () => {
  user = await generateIdentityKeyPair();
  sender = await generateIdentityKeyPair();
  forger = await generateIdentityKeyPair();
});

beforeEach(() => {
  resetMockIDB();
  vi.stubGlobal("indexedDB", mockIDB);
  resetTofuStores();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  unregister?.();
  unregister = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("An own entry for the current key that does not open is removed", () => {
  it("Entry that opens with no sender key", async () => {
    unregister = registerOwnEntryRemoval(USER, () => OWN_KEY_ID);

    await read(101);
    await read(102);
    await read(101);
    expect(removal.remove).not.toHaveBeenCalled();
    await settle();

    expect(removed()).toEqual([101, 102]);
    await read(101);
    await settle();
    expect(removed()).toEqual([101, 102]);
  });

  it("Refused removal", async () => {
    removal.remove.mockRejectedValueOnce(new Error("refused"));
    unregister = registerOwnEntryRemoval(USER, () => OWN_KEY_ID);

    await read(111);
    await settle();
    await read(111);
    await settle();

    expect(removed()).toEqual([111]);
  });

  it("No removal registered", async () => {
    expect(reportKeyIdOf(USER)).toBeUndefined();

    await read(121);
    await settle();

    expect(removal.remove).not.toHaveBeenCalled();
  });

  it("Removal registered for another user", async () => {
    unregister = registerOwnEntryRemoval(SENDER, () => OWN_KEY_ID);

    expect(reportKeyIdOf(USER)).toBeUndefined();
    expect(reportKeyIdOf(SENDER.toUpperCase())).toBe(OWN_KEY_ID);
  });

  it("Removal unregistered before the batch is sent", async () => {
    unregister = registerOwnEntryRemoval(USER, () => OWN_KEY_ID);
    await read(131);
    unregister();
    unregister = null;
    await settle();

    expect(removal.remove).not.toHaveBeenCalled();
    expect(reportKeyIdOf(USER)).toBeUndefined();
  });

  it("Editor, link visitor and SDK", () => {
    const source = (path: string) => readFileSync(resolve(__dirname, path), "utf8");
    for (const path of [
      "../../../../doceditor/src/hooks/useFileEncryptionKeys.ts",
      "../private-link-visitor.ts",
    ]) {
      expect(source(path), path).not.toMatch(/reportKeyId/);
    }
    for (const path of [
      "../encrypted-filename-recovery.ts",
      "../encrypted-download.ts",
      "../encrypted-copy.ts",
      "../../../components/media-viewer/MediaViewer.tsx",
    ]) {
      expect(source(path), path).toMatch(/reportKeyId: reportKeyIdOf\(/);
    }
  });
});
