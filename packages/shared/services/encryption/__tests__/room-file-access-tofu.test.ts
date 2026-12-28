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

import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

vi.mock("../hpke", async (io) => {
  const actual = (await io()) as typeof import("../hpke");
  return { ...actual, unwrapDEK: vi.fn(actual.unwrapDEK) };
});
vi.mock("../file-keys", async (io) => {
  const actual = (await io()) as typeof import("../file-keys");
  return { ...actual, wipeDek: vi.fn(actual.wipeDek) };
});

import type { TRecoveryKey } from "../../../api/files/types";
import { generateIdentityKeyPair } from "../identity";
import { generateDEK } from "../file-keys";
import {
  EntryNotOpenedError,
  unwrapDekForCurrentUser,
  wrapDekForRecipients,
  type RoomMemberPublicKey,
} from "../room-file-access";
import {
  TofuStore,
  getTofuStore,
  resetTofuStores,
  registerKeyMismatchHandler,
  unregisterKeyMismatchHandler,
  type KeyMismatchResolver,
} from "../tofu-store";
import {
  AuthenticationError,
  KeyCheckUnavailableError,
  KeyReplacedError,
} from "../errors";
import { inspectVersion2Wrap, unwrapDEK } from "../hpke";
import {
  awaitRecoveryKeyOfSettings,
  noteRecoveryKeyOfSettings,
  OrganizationKeyNotTrustedError,
  registerOrganizationKeyResolver,
} from "../recovery-key-sender";
import { decideRecoveryKeyTrust, RECOVERY_KEY_PIN_NAME } from "../recovery-key-trust";
import { wipeDek } from "../file-keys";
import type { IdentityKeyPair, ServerAccessKeyDto } from "../types";
import { arrayBufferToBase64 } from "../utils";
import { mockIDB, resetMockIDB } from "../../private-room/__tests__/_helpers/mock-idb";

const ALICE_ID = "11111111-1111-1111-1111-111111111111";
const BOB_ID = "22222222-2222-2222-2222-222222222222";
const ATTACKER_ID = "99999999-9999-9999-9999-999999999999";
const FILE_ID = 4242;

function pubB64(kp: IdentityKeyPair): string {
  return arrayBufferToBase64(kp.publicKey.buffer as ArrayBuffer);
}

describe("unwrapDekForCurrentUser — TOFU verification on sender public key", () => {
  let alice: IdentityKeyPair;
  let bob: IdentityKeyPair;
  let attacker: IdentityKeyPair;
  let dek: Uint8Array;
  let legitimateFileKeys: ServerAccessKeyDto[];
  let attackerFileKeys: ServerAccessKeyDto[];

  beforeEach(async () => {
    alice = await generateIdentityKeyPair();
    bob = await generateIdentityKeyPair();
    attacker = await generateIdentityKeyPair();
    dek = generateDEK();

    legitimateFileKeys = await wrapDekForRecipients({
      dek,
      senderIdentity: alice,
      senderUserId: ALICE_ID,
      recipients: [
        { userId: ALICE_ID, publicKey: pubB64(alice) },
        { userId: BOB_ID, publicKey: pubB64(bob) },
      ],
      fileId: FILE_ID,
    });

    attackerFileKeys = await wrapDekForRecipients({
      dek,
      senderIdentity: attacker,
      senderUserId: ALICE_ID,
      recipients: [{ userId: BOB_ID, publicKey: pubB64(bob) }],
      fileId: FILE_ID,
    });

    resetMockIDB();
    resetTofuStores();
    unregisterKeyMismatchHandler();
    vi.stubGlobal("indexedDB", mockIDB);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    unregisterKeyMismatchHandler();
  });

  it("records sender's key as first-seen on the very first unwrap (no resolver invoked)", async () => {
    const resolver = vi.fn<KeyMismatchResolver>(async () => "refuse");
    registerKeyMismatchHandler(resolver);

    const out = await unwrapDekForCurrentUser({
      fileKeys: legitimateFileKeys,
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(alice) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });

    expect(out).toEqual(dek);
    expect(resolver).not.toHaveBeenCalled();
  });

  it("matches on a subsequent unwrap with the same sender key", async () => {
    const roomMemberKeys: RoomMemberPublicKey[] = [
      { userId: ALICE_ID, publicKey: pubB64(alice) },
    ];

    await unwrapDekForCurrentUser({
      fileKeys: legitimateFileKeys,
      roomMemberKeys,
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });

    const out = await unwrapDekForCurrentUser({
      fileKeys: legitimateFileKeys,
      roomMemberKeys,
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });
    expect(out).toEqual(dek);
  });

  it("refuses to unwrap when sender's pinned key was swapped server-side and no resolver is registered", async () => {
    await unwrapDekForCurrentUser({
      fileKeys: legitimateFileKeys,
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(alice) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });

    await expect(
      unwrapDekForCurrentUser({
        fileKeys: attackerFileKeys,
        roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(attacker) }],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
      }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it("Pin cannot be read", async () => {
    const resolver = vi.fn<KeyMismatchResolver>(async () => "accept");
    registerKeyMismatchHandler(resolver);
    const check = vi
      .spyOn(TofuStore.prototype, "checkKey")
      .mockResolvedValue({ kind: "unavailable" });

    await expect(
      unwrapDekForCurrentUser({
        fileKeys: legitimateFileKeys,
        roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(alice) }],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
      }),
    ).rejects.toBeInstanceOf(AuthenticationError);
    expect(resolver).not.toHaveBeenCalled();
    check.mockRestore();
  });

  it("invokes the registered global resolver on mismatch and refuses on 'refuse'", async () => {
    await unwrapDekForCurrentUser({
      fileKeys: legitimateFileKeys,
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(alice) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });

    const resolver = vi.fn<KeyMismatchResolver>(async () => "refuse");
    registerKeyMismatchHandler(resolver);

    await expect(
      unwrapDekForCurrentUser({
        fileKeys: attackerFileKeys,
        roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(attacker) }],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
      }),
    ).rejects.toBeInstanceOf(AuthenticationError);

    expect(resolver).toHaveBeenCalledTimes(1);
    const call = resolver.mock.calls[0][0];
    expect(call.userId).toBe(ALICE_ID);
    expect(call.knownKey).toBe(pubB64(alice));
    expect(call.newKey).toBe(pubB64(attacker));
  });

  it("accepts the new key when resolver returns 'accept' and proceeds with unwrap", async () => {
    await unwrapDekForCurrentUser({
      fileKeys: legitimateFileKeys,
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(alice) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });

    const resolver = vi.fn<KeyMismatchResolver>(async () => "accept");

    const out = await unwrapDekForCurrentUser({
      fileKeys: attackerFileKeys,
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(attacker) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
      onKeyChange: resolver,
    });

    expect(out).toEqual(dek);
    expect(resolver).toHaveBeenCalledTimes(1);

    const second = await unwrapDekForCurrentUser({
      fileKeys: attackerFileKeys,
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(attacker) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });
    expect(second).toEqual(dek);
  });

  it("param resolver takes precedence over global handler", async () => {
    await unwrapDekForCurrentUser({
      fileKeys: legitimateFileKeys,
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(alice) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });

    const globalResolver = vi.fn<KeyMismatchResolver>(async () => "refuse");
    registerKeyMismatchHandler(globalResolver);
    const paramResolver = vi.fn<KeyMismatchResolver>(async () => "accept");

    const out = await unwrapDekForCurrentUser({
      fileKeys: attackerFileKeys,
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(attacker) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
      onKeyChange: paramResolver,
    });

    expect(out).toEqual(dek);
    expect(paramResolver).toHaveBeenCalledTimes(1);
    expect(globalResolver).not.toHaveBeenCalled();
  });

  it("treats a thrown resolver as refuse", async () => {
    await unwrapDekForCurrentUser({
      fileKeys: legitimateFileKeys,
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(alice) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });

    const resolver = vi.fn<KeyMismatchResolver>(async () => {
      throw new Error("resolver crashed");
    });

    await expect(
      unwrapDekForCurrentUser({
        fileKeys: attackerFileKeys,
        roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(attacker) }],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
        onKeyChange: resolver,
      }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it("unwraps via the TOFU-trusted sender key after the sender left the room (bug 82872)", async () => {
    // First unwrap pins the sender's key; the second runs after the sender
    // left, when both live key sources come back empty.
    await unwrapDekForCurrentUser({
      fileKeys: legitimateFileKeys,
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(alice) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });

    const out = await unwrapDekForCurrentUser({
      fileKeys: legitimateFileKeys,
      roomMemberKeys: [],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });
    expect(out).toEqual(dek);
  });

  it("still refuses when the device never saw the departed sender's key", async () => {
    await expect(
      unwrapDekForCurrentUser({
        fileKeys: legitimateFileKeys,
        roomMemberKeys: [],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
      }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it("TOFU fallback cannot unwrap when the trusted key is not the wrap's real sender key", async () => {
    await getTofuStore(BOB_ID).acceptKey(ALICE_ID, pubB64(attacker));

    await expect(
      unwrapDekForCurrentUser({
        fileKeys: legitimateFileKeys,
        roomMemberKeys: [],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
      }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it("falls back to the TOFU key when the live key for the sender does not open the wrap", async () => {
    await getTofuStore(BOB_ID).acceptKey(ALICE_ID, pubB64(alice));

    const out = await unwrapDekForCurrentUser({
      fileKeys: legitimateFileKeys,
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(attacker) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });
    expect(out).toEqual(dek);
  });

  it("does not invoke resolver when sender is unrelated (different userId) — separate TOFU record", async () => {
    const resolver = vi.fn<KeyMismatchResolver>(async () => "refuse");
    registerKeyMismatchHandler(resolver);

    await unwrapDekForCurrentUser({
      fileKeys: legitimateFileKeys,
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(alice) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });

    expect(resolver).not.toHaveBeenCalled();

    const carolKp = await generateIdentityKeyPair();
    const carolWrap = await wrapDekForRecipients({
      dek,
      senderIdentity: carolKp,
      senderUserId: ATTACKER_ID,
      recipients: [{ userId: BOB_ID, publicKey: pubB64(bob) }],
      fileId: FILE_ID,
    });

    const out = await unwrapDekForCurrentUser({
      fileKeys: carolWrap,
      roomMemberKeys: [{ userId: ATTACKER_ID, publicKey: pubB64(carolKp) }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });

    expect(out).toEqual(dek);
    expect(resolver).not.toHaveBeenCalled();
  });

  describe("Key mismatch on unwrap is refused unless a resolver accepts it", () => {
    const pinAlice = () =>
      unwrapDekForCurrentUser({
        fileKeys: legitimateFileKeys,
        roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(alice) }],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
      });

    /** Whether an unwrap was tried with the given sender key. */
    const unwrappedWith = (kp: IdentityKeyPair) =>
      vi
        .mocked(unwrapDEK)
        .mock.calls.some(([args]) =>
          (args.expectedSenderPublicKey as Uint8Array).every(
            (b, i) => b === kp.publicKey[i],
          ),
        );

    beforeEach(() => {
      vi.mocked(unwrapDEK).mockClear();
      vi.mocked(wipeDek).mockClear();
    });

    it("No resolver registered", async () => {
      await pinAlice();
      vi.mocked(unwrapDEK).mockClear();

      await expect(
        unwrapDekForCurrentUser({
          fileKeys: attackerFileKeys,
          roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(attacker) }],
          currentUserId: BOB_ID,
          currentIdentity: bob,
          fileId: FILE_ID,
        }),
      ).rejects.toBeInstanceOf(AuthenticationError);
      // The changed key opened the wrap; its file key was wiped, not handed over.
      expect(unwrappedWith(attacker)).toBe(true);
      expect(wipeDek).toHaveBeenCalledTimes(1);
    });

    it("User accepts the new key", async () => {
      await pinAlice();

      const out = await unwrapDekForCurrentUser({
        fileKeys: attackerFileKeys,
        roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(attacker) }],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
        onKeyChange: async () => "accept",
      });

      expect(out).toEqual(dek);
      const trusted = (await getTofuStore(BOB_ID).getKeys(ALICE_ID)).map(
        (k) => k.publicKey,
      );
      expect(trusted).toEqual(
        expect.arrayContaining([pubB64(alice), pubB64(attacker)]),
      );
    });

    it("Unwrap waits for the decision", async () => {
      await pinAlice();
      vi.mocked(unwrapDEK).mockClear();
      let answer!: (decision: "accept" | "refuse") => void;
      const asked = vi.fn(
        () =>
          new Promise<"accept" | "refuse">((resolve) => {
            answer = resolve;
          }),
      );

      let handedOver = false;
      const unwrapping = unwrapDekForCurrentUser({
        fileKeys: attackerFileKeys,
        roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(attacker) }],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
        onKeyChange: asked,
      }).then((out) => {
        handedOver = true;
        return out;
      });
      await vi.waitFor(() => expect(asked).toHaveBeenCalled());
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(handedOver).toBe(false);

      answer("accept");
      expect(await unwrapping).toEqual(dek);
    });

    it("Listed changed key that does not open the wrap", async () => {
      await pinAlice();
      const other = await generateIdentityKeyPair();
      const asked: string[] = [];

      const out = await unwrapDekForCurrentUser({
        fileKeys: attackerFileKeys,
        roomMemberKeys: [
          { userId: ALICE_ID, publicKey: pubB64(other) },
          { userId: ALICE_ID, publicKey: pubB64(attacker) },
        ],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
        onKeyChange: async (info) => {
          asked.push(info.newKey);
          return "accept";
        },
      });

      expect(out).toEqual(dek);
      expect(asked).toEqual([pubB64(attacker)]);
      const trusted = (await getTofuStore(BOB_ID).getKeys(ALICE_ID)).map(
        (k) => k.publicKey,
      );
      expect(trusted).not.toContain(pubB64(other));
    });

    it("Pinned key listed beside a changed one", async () => {
      await pinAlice();
      const resolver = vi.fn<KeyMismatchResolver>(async () => "accept");

      const out = await unwrapDekForCurrentUser({
        fileKeys: legitimateFileKeys,
        roomMemberKeys: [
          { userId: ALICE_ID, publicKey: pubB64(attacker) },
          { userId: ALICE_ID, publicKey: pubB64(alice) },
        ],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
        onKeyChange: resolver,
      });

      expect(out).toEqual(dek);
      expect(resolver).not.toHaveBeenCalled();
    });

    it("Listed key that does not open the wrap", async () => {
      const out = await unwrapDekForCurrentUser({
        fileKeys: legitimateFileKeys,
        roomMemberKeys: [
          { userId: ALICE_ID, publicKey: pubB64(attacker) },
          { userId: ALICE_ID, publicKey: pubB64(alice) },
        ],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
      });

      expect(out).toEqual(dek);
      expect(
        (await getTofuStore(BOB_ID).getKeys(ALICE_ID)).map((k) => k.publicKey),
      ).toEqual([pubB64(alice)]);
    });

    it("Sender pin cannot be stored", async () => {
      const check = vi
        .spyOn(TofuStore.prototype, "checkKey")
        .mockResolvedValue({ kind: "unavailable" });

      await expect(pinAlice()).rejects.toBeInstanceOf(KeyCheckUnavailableError);
      // The wrap opened, and the file key was wiped instead of handed over.
      expect(unwrappedWith(alice)).toBe(true);
      expect(wipeDek).toHaveBeenCalledTimes(1);
      check.mockRestore();
    });

    it("Sender pin cannot be stored: an accepted key that is not stored is not used", async () => {
      await pinAlice();
      vi.mocked(unwrapDEK).mockClear();
      const accept = vi
        .spyOn(TofuStore.prototype, "acceptKey")
        .mockResolvedValue(false);

      await expect(
        unwrapDekForCurrentUser({
          fileKeys: attackerFileKeys,
          roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(attacker) }],
          currentUserId: BOB_ID,
          currentIdentity: bob,
          fileId: FILE_ID,
          onKeyChange: async () => "accept",
        }),
      ).rejects.toBeInstanceOf(KeyCheckUnavailableError);
      expect(wipeDek).toHaveBeenCalledTimes(1);
      accept.mockRestore();
    });
  });

  describe("An unusable member key affects only that member", () => {
    it.each([
      ["not base64", "not base64!!"],
      ["16 bytes", arrayBufferToBase64(new Uint8Array(16).buffer)],
    ])("Unusable sender candidate: %s", async (_, unusable) => {
      const out = await unwrapDekForCurrentUser({
        fileKeys: legitimateFileKeys,
        roomMemberKeys: [
          { userId: ALICE_ID, publicKey: unusable },
          { userId: ALICE_ID, publicKey: pubB64(alice) },
        ],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
      });

      expect(out).toEqual(dek);
      expect(
        (await getTofuStore(BOB_ID).getKeys(ALICE_ID)).map((k) => k.publicKey),
      ).toEqual([pubB64(alice)]);
    });
  });
});

describe("A file key issued by the organization opens only with the pinned recovery key", () => {
  const RECOVERY_ID = "0e0e0e0e-0000-4000-8000-000000000001";
  const NEW_RECOVERY_ID = "0e0e0e0e-0000-4000-8000-000000000002";
  let bob: IdentityKeyPair;
  let recovery: IdentityKeyPair;
  let dek: Uint8Array;

  const settingsKey = (id: string, formerKeys?: TRecoveryKey["formerKeys"]): TRecoveryKey => ({
    id,
    publicKey: pubB64(recovery),
    state: "active",
    ...(formerKeys && { formerKeys }),
  });
  // Such a file is offered Common:RequestAccessAgain.
  const STAYS_CLOSED = { name: "OrganizationKeyNotTrustedError", entryClosed: true };
  const issue = async (by: IdentityKeyPair, senderId = RECOVERY_ID) =>
    wrapDekForRecipients({
      dek,
      senderIdentity: by,
      senderUserId: senderId,
      recipients: [{ userId: BOB_ID, publicKey: pubB64(bob) }],
      fileId: FILE_ID,
    });
  const pinRecovery = async (
    key: IdentityKeyPair,
    keyId = RECOVERY_ID,
    origin: "first-seen" | "confirmed" | null = "confirmed",
  ) => {
    const store = getTofuStore(BOB_ID);
    await store.checkKey(RECOVERY_KEY_PIN_NAME, pubB64(key));
    await store.setExtras(RECOVERY_KEY_PIN_NAME, origin ? { keyId, origin } : { keyId });
  };
  const open = (fileKeys: ServerAccessKeyDto[], roomMemberKeys: RoomMemberPublicKey[] = []) =>
    unwrapDekForCurrentUser({
      fileKeys,
      roomMemberKeys,
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });

  beforeEach(async () => {
    bob = await generateIdentityKeyPair();
    recovery = await generateIdentityKeyPair();
    dek = generateDEK();
    resetMockIDB();
    resetTofuStores();
    unregisterKeyMismatchHandler();
    noteRecoveryKeyOfSettings(null);
    vi.stubGlobal("indexedDB", mockIDB);
  });

  let unregisterResolver = () => {};
  afterEach(() => {
    unregisterResolver();
    unregisterResolver = () => {};
    noteRecoveryKeyOfSettings(null);
    vi.unstubAllGlobals();
  });

  it("Wrap of the pinned key", async () => {
    await pinRecovery(recovery);

    expect(await open(await issue(recovery))).toEqual(dek);
  });

  // Spec: private-rooms/file-operations, "A file wrapped for a key the user no longer holds is reported as such"
  it("Entry issued by the organization for a former key", async () => {
    await pinRecovery(recovery);
    const present = await generateIdentityKeyPair();
    const [entry] = await issue(recovery);
    const openWith = (listed: string) =>
      unwrapDekForCurrentUser({
        fileKeys: [{ ...entry, publicKeyId: "key-former" }],
        roomMemberKeys: [],
        userKeys: [{ id: listed }],
        currentUserId: BOB_ID,
        currentIdentity: present,
        fileId: FILE_ID,
      });

    await expect(openWith("key-present")).rejects.toBeInstanceOf(KeyReplacedError);
    await expect(openWith("key-former")).rejects.toMatchObject(STAYS_CLOSED);
  });

  // The settings carry no key after a deletion: nothing names its id but the pin.
  it("Issued file after the deletion of the key", async () => {
    await pinRecovery(recovery);
    noteRecoveryKeyOfSettings(null);

    expect(await open(await issue(recovery))).toEqual(dek);
  });

  it("Files settings not read yet", async () => {
    await pinRecovery(recovery);
    let answer = (_: TRecoveryKey | undefined) => {};
    awaitRecoveryKeyOfSettings(
      new Promise((done) => {
        answer = done;
      }),
    );
    const settled = vi.fn();
    const read = open(await issue(recovery));
    read.then(settled, settled);
    await new Promise((done) => setTimeout(done, 20));
    expect(settled).not.toHaveBeenCalled();

    answer(settingsKey(NEW_RECOVERY_ID, [{ id: RECOVERY_ID, phraseMayBeKnown: true }]));
    await expect(read).rejects.toMatchObject(STAYS_CLOSED);
  });

  it("Files settings not read: before the first read", async () => {
    await pinRecovery(recovery);
    const record = await getTofuStore(BOB_ID).readRecordOf(RECOVERY_KEY_PIN_NAME);
    vi.resetModules();
    const fresh = await import("../recovery-key-sender");
    const store = { readRecordOf: async () => record } as unknown as TofuStore;

    await expect(fresh.organizationKeyOf(store, RECOVERY_ID)).rejects.toMatchObject({
      name: "KeyCheckUnavailableError",
    });
    expect(await fresh.organizationKeyOf(store, ALICE_ID)).toBeNull();
  });

  it("Pins of the device cannot be read", async () => {
    const { organizationKeyOf } = await import("../recovery-key-sender");
    const store = { readRecordOf: async () => undefined } as unknown as TofuStore;

    await expect(organizationKeyOf(store, RECOVERY_ID)).rejects.toMatchObject({
      name: "KeyCheckUnavailableError",
    });
  });

  it("Files settings not read: the read failed", async () => {
    await pinRecovery(recovery);
    vi.resetModules();
    const fresh = await import("../recovery-key-sender");
    const store = getTofuStore(BOB_ID);
    fresh.awaitRecoveryKeyOfSettings(Promise.reject(new Error("network")));
    await expect(fresh.organizationKeyOf(store, RECOVERY_ID)).rejects.toMatchObject({
      name: "KeyCheckUnavailableError",
    });

    fresh.awaitRecoveryKeyOfSettings(Promise.resolve(settingsKey(RECOVERY_ID)));
    expect(await fresh.organizationKeyOf(store, RECOVERY_ID)).toMatchObject({
      confirmed: pubB64(recovery),
    });
  });

  it("Issued file after the deletion of the key, on a device without the pin", async () => {
    const resolver = vi.fn(async () => true);
    unregisterResolver = registerOrganizationKeyResolver(resolver);
    noteRecoveryKeyOfSettings(null);

    await expect(open(await issue(recovery))).rejects.toThrow();
    expect(resolver).not.toHaveBeenCalled();
  });

  it("Pin seen for the first time", async () => {
    await pinRecovery(recovery, RECOVERY_ID, "first-seen");

    await expect(open(await issue(recovery))).rejects.toBeInstanceOf(
      OrganizationKeyNotTrustedError,
    );
  });

  it("Pin made before this change", async () => {
    await pinRecovery(recovery, RECOVERY_ID, null);
    const resolver = vi.fn(async () => false);
    unregisterResolver = registerOrganizationKeyResolver(resolver);

    await expect(open(await issue(recovery))).rejects.toMatchObject({
      ...STAYS_CLOSED,
      entryClosed: false,
    });
    expect(resolver).toHaveBeenCalledWith(RECOVERY_ID);
  });

  it("Pin confirmed by the resolver opens the file", async () => {
    await pinRecovery(recovery, RECOVERY_ID, "first-seen");
    unregisterResolver = registerOrganizationKeyResolver(async () => {
      await getTofuStore(BOB_ID).acceptKey(RECOVERY_KEY_PIN_NAME, pubB64(recovery), {
        keyId: RECOVERY_ID,
        origin: "confirmed",
      });
      return true;
    });

    expect(await open(await issue(recovery))).toEqual(dek);
  });

  it("New file on a device that only saw the key", async () => {
    await pinRecovery(recovery, RECOVERY_ID, "first-seen");
    const stored = await getTofuStore(BOB_ID).readRecordOf(RECOVERY_KEY_PIN_NAME);
    const [pin] = stored?.keys ?? [];

    const decision = decideRecoveryKeyTrust(
      { id: RECOVERY_ID, publicKey: pubB64(recovery) },
      { publicKey: pin.publicKey, keyId: pin.keyId, lastSeenAt: pin.lastSeenAt },
      null,
    );

    expect(pin.origin).toBe("first-seen");
    expect(decision.outcome).toBe("trusted");
  });

  it("Key listed under the same id", async () => {
    const listed = await generateIdentityKeyPair();
    const fileKeys = await issue(listed);
    const roomMemberKeys = [{ userId: RECOVERY_ID, publicKey: pubB64(listed) }];
    const resolver = vi.fn<KeyMismatchResolver>(async () => "accept");
    registerKeyMismatchHandler(resolver);

    // The device pins the recovery key; then a device that knows the id from the settings only.
    await pinRecovery(recovery);
    await expect(open(fileKeys, roomMemberKeys)).rejects.toBeInstanceOf(
      OrganizationKeyNotTrustedError,
    );
    resetMockIDB();
    resetTofuStores();
    noteRecoveryKeyOfSettings(settingsKey(RECOVERY_ID));
    await expect(open(fileKeys, roomMemberKeys)).rejects.toBeInstanceOf(
      OrganizationKeyNotTrustedError,
    );

    expect(await getTofuStore(BOB_ID).readRecordOf(RECOVERY_ID)).toBeNull();
    expect(resolver).not.toHaveBeenCalled();
    const tried = vi
      .mocked(unwrapDEK)
      .mock.calls.map(([p]) => arrayBufferToBase64(p.expectedSenderPublicKey.buffer as ArrayBuffer));
    expect(tried).not.toContain(pubB64(listed));
  });

  it("Key listed under the same id: a former key", async () => {
    const listed = await generateIdentityKeyPair();
    const onKeyChange = vi.fn<KeyMismatchResolver>(async () => "accept");
    registerKeyMismatchHandler(onKeyChange);
    const confirm = vi.fn(async () => true);
    unregisterResolver = registerOrganizationKeyResolver(confirm);
    noteRecoveryKeyOfSettings(
      settingsKey(NEW_RECOVERY_ID, [{ id: RECOVERY_ID.toUpperCase(), phraseMayBeKnown: false }]),
    );
    vi.mocked(unwrapDEK).mockClear();

    await expect(
      open(await issue(listed), [{ userId: RECOVERY_ID, publicKey: pubB64(listed) }]),
    ).rejects.toMatchObject(STAYS_CLOSED);

    expect(unwrapDEK).not.toHaveBeenCalled();
    expect(await getTofuStore(BOB_ID).readRecordOf(RECOVERY_ID)).toBeNull();
    expect(onKeyChange).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
  });

  it("Former key the user confirmed", async () => {
    await pinRecovery(recovery);
    noteRecoveryKeyOfSettings(
      settingsKey(NEW_RECOVERY_ID, [{ id: RECOVERY_ID, phraseMayBeKnown: false }]),
    );

    expect(await open(await issue(recovery))).toEqual(dek);
  });

  describe("A former key whose words may be known opens no issued file", () => {
    const former = (phraseMayBeKnown: boolean) =>
      settingsKey(NEW_RECOVERY_ID, [{ id: RECOVERY_ID, phraseMayBeKnown }]);

    it("Marked key", async () => {
      await pinRecovery(recovery);
      const confirm = vi.fn(async () => true);
      unregisterResolver = registerOrganizationKeyResolver(confirm);
      noteRecoveryKeyOfSettings(former(true));

      await expect(open(await issue(recovery))).rejects.toMatchObject(STAYS_CLOSED);
      expect(confirm).not.toHaveBeenCalled();
    });

    it.each([
      ["with the key and no mark", () => former(false)],
      ["with no key", () => null],
      ["with the former key as the current one", () => settingsKey(RECOVERY_ID)],
    ])("Mark missing later: settings %s", async (_, later) => {
      await pinRecovery(recovery);
      const confirm = vi.fn(async () => true);
      unregisterResolver = registerOrganizationKeyResolver(confirm);
      noteRecoveryKeyOfSettings(former(true));
      await expect(open(await issue(recovery))).rejects.toThrow();
      noteRecoveryKeyOfSettings(later());
      // The page is loaded again: only the device remembers.
      resetTofuStores();

      await expect(open(await issue(recovery))).rejects.toMatchObject(STAYS_CLOSED);
      expect(confirm).not.toHaveBeenCalled();
    });

    it("Own entry", async () => {
      await pinRecovery(recovery);
      noteRecoveryKeyOfSettings(former(true));

      expect(
        await open(await issue(bob, BOB_ID), [{ userId: BOB_ID, publicKey: pubB64(bob) }]),
      ).toEqual(dek);
    });

    it("Issued again", async () => {
      await pinRecovery(recovery);
      const current = await generateIdentityKeyPair();
      await getTofuStore(BOB_ID).acceptKey(RECOVERY_KEY_PIN_NAME, pubB64(current), {
        keyId: NEW_RECOVERY_ID,
        origin: "confirmed",
      });
      noteRecoveryKeyOfSettings(former(true));

      expect(await open(await issue(current, NEW_RECOVERY_ID))).toEqual(dek);
    });
  });

  it("Wrap of a key that is not pinned", async () => {
    await pinRecovery(recovery);
    const other = await generateIdentityKeyPair();

    await expect(open(await issue(other))).rejects.toBeInstanceOf(
      OrganizationKeyNotTrustedError,
    );
  });

  it("Recovery key changed and not confirmed", async () => {
    await pinRecovery(recovery);
    const replaced = await generateIdentityKeyPair();
    noteRecoveryKeyOfSettings(settingsKey(NEW_RECOVERY_ID));
    const fileKeys = await issue(replaced, NEW_RECOVERY_ID);

    await expect(open(fileKeys)).rejects.toBeInstanceOf(OrganizationKeyNotTrustedError);

    // Confirmed: the changed key is pinned under the same name.
    await getTofuStore(BOB_ID).acceptKey(RECOVERY_KEY_PIN_NAME, pubB64(replaced));
    await getTofuStore(BOB_ID).setExtras(RECOVERY_KEY_PIN_NAME, {
      keyId: NEW_RECOVERY_ID,
      origin: "confirmed",
    });
    expect(await open(fileKeys)).toEqual(dek);
  });

  it("Wrap that names another pinned key", async () => {
    const successor = await generateIdentityKeyPair();
    await pinRecovery(recovery);
    await getTofuStore(BOB_ID).acceptKey(RECOVERY_KEY_PIN_NAME, pubB64(successor));
    await getTofuStore(BOB_ID).setExtras(RECOVERY_KEY_PIN_NAME, {
      keyId: NEW_RECOVERY_ID,
      origin: "confirmed",
    });

    await expect(open(await issue(recovery, NEW_RECOVERY_ID))).rejects.toBeInstanceOf(
      OrganizationKeyNotTrustedError,
    );
    await expect(open(await issue(successor, RECOVERY_ID))).rejects.toBeInstanceOf(
      OrganizationKeyNotTrustedError,
    );
    // Each opens under its own id, the former one too.
    expect(await open(await issue(recovery, RECOVERY_ID))).toEqual(dek);
    expect(await open(await issue(successor, NEW_RECOVERY_ID))).toEqual(dek);
  });

  it("Pins of several keys made before this change", async () => {
    const store = getTofuStore(BOB_ID);
    const last = await generateIdentityKeyPair();
    await store.checkKey(RECOVERY_KEY_PIN_NAME, pubB64(recovery));
    await store.acceptKey(RECOVERY_KEY_PIN_NAME, pubB64(last));
    // The former key was seen again later: "last" is the key added last.
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 1000);
    await store.checkKey(RECOVERY_KEY_PIN_NAME, pubB64(recovery));
    vi.mocked(Date.now).mockRestore();
    await store.setExtras(RECOVERY_KEY_PIN_NAME, {
      keyId: NEW_RECOVERY_ID,
      origin: "confirmed",
    });

    await expect(open(await issue(recovery, NEW_RECOVERY_ID))).rejects.toBeInstanceOf(
      OrganizationKeyNotTrustedError,
    );
    expect(await open(await issue(last, NEW_RECOVERY_ID))).toEqual(dek);
  });

  it("Every reader", async () => {
    await pinRecovery(recovery);
    const listed = await generateIdentityKeyPair();
    const onKeyChange = vi.fn<KeyMismatchResolver>(async () => "accept");

    // Whatever a reader passes, the check comes first.
    await expect(
      unwrapDekForCurrentUser({
        fileKeys: await issue(listed),
        roomMemberKeys: [{ userId: RECOVERY_ID, publicKey: pubB64(listed) }],
        userKeys: [{ id: "k" }],
        currentUserId: BOB_ID,
        currentIdentity: bob,
        fileId: FILE_ID,
        onKeyChange,
      }),
    ).rejects.toBeInstanceOf(OrganizationKeyNotTrustedError);
    expect(onKeyChange).not.toHaveBeenCalled();
  });

  it("Issued wrap inspected", async () => {
    const [entry] = await issue(recovery);

    const inspection = inspectVersion2Wrap(entry.privateKeyEnc);

    expect(atob(entry.privateKeyEnc)).toHaveLength(102);
    expect(inspection.senderUserId).toBe(RECOVERY_ID);
  });

  it("File opened without a recovery key", async () => {
    const alice = await generateIdentityKeyPair();
    const fileKeys = await wrapDekForRecipients({
      dek,
      senderIdentity: alice,
      senderUserId: ALICE_ID,
      recipients: [{ userId: BOB_ID, publicKey: pubB64(bob) }],
      fileId: FILE_ID,
    });
    const calls: string[] = [];
    for (const name of ["readKeys", "checkKey", "acceptKey", "setExtras", "readRecordOf"] as const) {
      const original = TofuStore.prototype[name] as (...args: unknown[]) => unknown;
      vi.spyOn(TofuStore.prototype, name).mockImplementation(function (this: TofuStore, ...args: unknown[]) {
        calls.push(`${name}:${String(args[0])}`);
        return original.apply(this, args) as never;
      });
    }

    const out = await open(fileKeys, [{ userId: ALICE_ID, publicKey: pubB64(alice) }]);

    expect(out).toEqual(dek);
    // The calls before this change, plus one read of the device's recovery pin.
    expect(calls).toEqual([
      `readRecordOf:${RECOVERY_KEY_PIN_NAME}`,
      `readKeys:${ALICE_ID}`,
      `checkKey:${ALICE_ID}`,
    ]);
    vi.restoreAllMocks();
  });
});

describe("An own entry that does not open stays until the user decides", () => {
  const OWN_KEY_ID = "77777777-7777-4777-8777-777777777777";
  const OLD_KEY_ID = "66666666-6666-4666-8666-666666666666";
  let alice: IdentityKeyPair;
  let bob: IdentityKeyPair;
  let former: IdentityKeyPair;

  const read = async (publicKeyId: string) =>
    unwrapDekForCurrentUser({
      fileKeys: await wrapDekForRecipients({
        dek: generateDEK(),
        senderIdentity: former,
        senderUserId: ALICE_ID,
        recipients: [{ userId: BOB_ID, publicKey: pubB64(bob), publicKeyId }],
        fileId: FILE_ID,
      }),
      roomMemberKeys: [{ userId: ALICE_ID, publicKey: pubB64(alice) }],
      userKeys: [{ id: OWN_KEY_ID }],
      currentUserId: BOB_ID,
      currentIdentity: bob,
      fileId: FILE_ID,
    });

  beforeEach(async () => {
    alice = await generateIdentityKeyPair();
    bob = await generateIdentityKeyPair();
    former = await generateIdentityKeyPair();
    resetMockIDB();
    resetTofuStores();
    vi.stubGlobal("indexedDB", mockIDB);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("Author with a new key, reader on a new device", async () => {
    const refusal = await read(OWN_KEY_ID).catch((error) => error);

    expect(refusal).toBeInstanceOf(EntryNotOpenedError);
    expect(refusal).not.toBeInstanceOf(KeyReplacedError);
  });

  it("Entry for a key the user no longer holds", async () => {
    await expect(read(OLD_KEY_ID)).rejects.toBeInstanceOf(KeyReplacedError);
  });

  it("Only the dialog that asks for access again names the request that removes an entry", () => {
    const root = resolve(__dirname, "../../../..");
    const folders = ["api", "components", "context", "dialogs", "hooks", "services", "store", "utils"]
      .map((folder) => `shared/${folder}`)
      .concat(["client/src", "doceditor/src", "login/src", "sdk/src"]);
    const named = folders
      .flatMap((folder) =>
        (readdirSync(resolve(root, folder), { recursive: true }) as string[]).map(
          (name) => `${folder}/${name.replaceAll("\\", "/")}`,
        ),
      )
      .filter(
        (name) => /\.tsx?$/.test(name) && !/node_modules|__tests__|\.test\./.test(name),
      )
      .filter((name) =>
        readFileSync(resolve(root, name), "utf8").includes("deleteOwnFileEncryptionKey"),
      );

    expect(named).toEqual([
      "shared/api/files/index.ts",
      "shared/dialogs/request-access-again/RequestAccessAgain.tsx",
    ]);
  });
});
