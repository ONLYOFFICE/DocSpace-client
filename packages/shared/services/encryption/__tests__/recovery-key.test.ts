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

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DhkemX25519HkdfSha256 } from "@hpke/dhkem-x25519";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";

import { IDBFactory } from "fake-indexeddb";

import * as recoveryKey from "../recovery-key";
import {
  checkRecoverySecret,
  confirmRecoveryWords,
  generateRecoveryKey,
  registerRecoveryKey,
  replaceRecoveryKey,
  type RecoveryKeyDraft,
} from "../recovery-key";
import {
  PortalHasAnotherRecoveryKeyError,
  RecoveryKeyNotConfirmedError,
  RecoveryKeyPasswordBlockedError,
  RecoveryKeyPasswordRefusedError,
} from "../recovery-key-errors";
import { mnemonicToEntropy, validateMnemonic } from "../recovery";
import { persistDeviceUnlock } from "../device-unlock-store";
import { generateIdentityKeyPair, getPublicKeyFingerprint } from "../identity";
import { SecretStorage } from "../secret-storage";
import { arrayBufferToBase64, base64ToUint8Array } from "../utils";

const PASSWORD_HASH = "hash-of-the-owner-password";

// The creation request: answers 201 with the key, as createRecoveryKey does.
const sendRecoveryKey = vi.hoisted(() =>
  vi.fn(async (publicKey: string, _passwordHash: string) => ({
    id: "66666666-6666-4666-8666-666666666666",
    publicKey,
    state: "active",
  })),
);
// The replacement request: answers 200 with a new id, as replaceRecoveryKey does.
const sendReplacement = vi.hoisted(() =>
  vi.fn(async (
    _keyId: string,
    publicKey: string,
    _passwordHash: string,
    _phraseMayBeKnown?: boolean,
  ) => ({
    id: "88888888-8888-4888-8888-888888888888",
    publicKey,
    state: "active",
  })),
);
vi.mock("../../../api/privacy", () => ({
  createRecoveryKey: sendRecoveryKey,
  replaceRecoveryKey: sendReplacement,
}));
// The files settings read to settle a lost answer.
const getSettingsFiles = vi.hoisted(() => vi.fn());
vi.mock("../../../api/files", () => ({ getSettingsFiles }));
/** The public key the last creation sent, as raw bytes. */
const sentPublicKey = () =>
  base64ToUint8Array(sendRecoveryKey.mock.calls.at(-1)![0]);

/** The words of `draft` at its positions, as an owner would type them back. */
const wordsAsked = (draft: RecoveryKeyDraft) =>
  draft.positions.map((position) => draft.words.split(" ")[position]);

/** The three steps, with the words typed back right. */
const createKey = async () => {
  const draft = await generateRecoveryKey();
  confirmRecoveryWords(draft, wordsAsked(draft));
  return { draft, ...(await registerRecoveryKey(draft, PASSWORD_HASH)) };
};

// The buffers the derivation gets from the word list and from HKDF, kept to
// look at after it ends.
const derivationBuffers = vi.hoisted(() => [] as Array<[string, Uint8Array]>);
vi.mock("../recovery", async (io) => {
  const actual = (await io()) as typeof import("../recovery");
  return {
    ...actual,
    mnemonicToEntropy: async (words: string) => {
      const entropy = await actual.mnemonicToEntropy(words);
      if (entropy) derivationBuffers.push(["entropy", entropy]);
      return entropy;
    },
  };
});
vi.mock("@noble/hashes/hkdf.js", async (io) => {
  const actual = (await io()) as typeof import("@noble/hashes/hkdf.js");
  return {
    ...actual,
    extract: (...args: Parameters<typeof actual.extract>) => {
      const prk = actual.extract(...args);
      derivationBuffers.push(["pseudorandom key", prk]);
      return prk;
    },
    expand: (...args: Parameters<typeof actual.expand>) => {
      const okm = actual.expand(...args);
      derivationBuffers.push(["expansion", okm]);
      return okm;
    },
  };
});

// Entropy the next generation draws; null draws real random bytes.
const nextEntropy = vi.hoisted(() => ({ value: null as Uint8Array | null }));
vi.mock("../utils", async (io) => {
  const actual = (await io()) as typeof import("../utils");
  return {
    ...actual,
    getRandomBytes: (size: number) =>
      nextEntropy.value ? nextEntropy.value.slice() : actual.getRandomBytes(size),
  };
});

const fromHex = (value: string) =>
  new Uint8Array(value.match(/../g)!.map((byte) => Number.parseInt(byte, 16)));
const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

// The 24-word English entries of trezor/python-mnemonic vectors.json.
const BIP39_24_WORDS: Array<[string, string]> = [
  ["0000000000000000000000000000000000000000000000000000000000000000", "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon art"],
  ["7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f", "legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth title"],
  ["8080808080808080808080808080808080808080808080808080808080808080", "letter advice cage absurd amount doctor acoustic avoid letter advice cage absurd amount doctor acoustic avoid letter advice cage absurd amount doctor acoustic bless"],
  ["ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff", "zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo vote"],
  ["68a79eaca2324873eacc50cb9c6eca8cc68ea5d936f98787c60c7ebc74e6ce7c", "hamster diagram private dutch cause delay private meat slide toddler razor book happy fancy gospel tennis maple dilemma loan word shrug inflict delay length"],
  ["9f6a2878b2520799a44ef18bc7df394e7061a224d2c33cd015b157d746869863", "panda eyebrow bullet gorilla call smoke muffin taste mesh discover soft ostrich alcohol speed nation flash devote level hobby quick inner drive ghost inside"],
  ["066dca1a2bb7e8a1db2832148ce9933eea0f3ac9548d793112d9a95c9407efad", "all hour make first leader extend hole alien behind guard gospel lava path output census museum junior mass reopen famous sing advance salt reform"],
  ["f585c11aec520db57dd353c69554b21a89b20fb0650966fa0a9d6f74fd989d8f", "void come effort suffer camp survey warrior heavy shoot primary clutch crush open amazing screen patrol group space point ten exist slush involve unfold"],
];

// The words of the 0x7f entry; design.md, decision 3, records their public key.
const KNOWN_WORDS = BIP39_24_WORDS[1][1];
const KNOWN_PUBLIC_KEY =
  "71b695224c645ca02105db6fb8d1e382b2fc0c12763c0909366045f432e5e314";

const KEY_ID = "44444444-4444-4444-8444-444444444444";
const KNOWN_KEY = {
  id: KEY_ID,
  publicKey: arrayBufferToBase64(fromHex(KNOWN_PUBLIC_KEY)),
};
const USER_ID = "11111111-1111-4111-8111-111111111111";

const NO_SECRETS = (() => {
  const words = KNOWN_WORDS.split(" ");
  return [
    [...words.slice(0, 23), "zoo"].join(" "), // checksum fails
    [...words.slice(0, 23), "docspace"].join(" "), // not in the word list
    words.slice(0, 12).join(" "), // 12 words
    "",
  ];
})();

const putRecord = (database: string, store: string, value: object) =>
  new Promise<void>((resolve, reject) => {
    const open = indexedDB.open(database, 1);
    open.onupgradeneeded = () =>
      open.result.createObjectStore(store, { keyPath: "userId" });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(store, "readwrite");
      tx.objectStore(store).put(value);
      tx.oncomplete = () => {
        open.result.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
  });

/** Every IndexedDB record and both web storages, as one comparable text. */
const snapshotStorage = async () => {
  const show = (value: unknown): string =>
    JSON.stringify(value, (_key, item) =>
      item instanceof ArrayBuffer || ArrayBuffer.isView(item)
        ? toHex(new Uint8Array(item instanceof ArrayBuffer ? item : item.buffer))
        : typeof CryptoKey !== "undefined" && item instanceof CryptoKey
          ? "[CryptoKey]"
          : item,
    );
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
      parts.push(`${name}/${store}: ${show(all)}`);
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

beforeEach(() => {
  nextEntropy.value = null;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Each step pinned to its standard", () => {
  it("BIP-39: words to entropy and entropy to words", async () => {
    for (const [entropy, words] of BIP39_24_WORDS) {
      expect(toHex((await mnemonicToEntropy(words))!)).toBe(entropy);

      nextEntropy.value = fromHex(entropy);
      expect((await generateRecoveryKey()).words).toBe(words);
    }
  });

  it("RFC 5869 A.1 to A.3: HKDF-SHA256", () => {
    const range = (from: number, to: number) =>
      Uint8Array.from({ length: to - from + 1 }, (_, i) => from + i);
    const ikm = new Uint8Array(22).fill(0x0b);

    expect(
      toHex(hkdf(sha256, ikm, range(0x00, 0x0c), range(0xf0, 0xf9), 42)),
    ).toBe(
      "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865",
    );
    expect(
      toHex(
        hkdf(sha256, range(0x00, 0x4f), range(0x60, 0xaf), range(0xb0, 0xff), 82),
      ),
    ).toBe(
      "b11e398dc80327a1c8e7f78c596a49344f012eda2d4efad8a050cc4c19afa97c59045a99cac7827271cb41c65e590e09da3275600c2f09b8367793a9aca3db71cc30c58179ec3e87c14c01d5c1f3434f1d87",
    );
    expect(
      toHex(hkdf(sha256, ikm, new Uint8Array(0), new Uint8Array(0), 42)),
    ).toBe(
      "8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8",
    );
  });

  it("RFC 9180 A.1.1: DeriveKeyPair of DHKEM(X25519, HKDF-SHA256)", async () => {
    const kem = new DhkemX25519HkdfSha256();
    const cases = [
      // ikmR -> skRm, pkRm
      ["6db9df30aa07dd42ee5e8181afdb977e538f5e1fec8a06223f33f7013e525037", "4612c550263fc8ad58375df3f557aac531d26850903e55a9f23f21d8534e8ac8", "3948cfe0ad1ddb695d780e59077195da6c56506b027329794ab02bca80815c4d"],
      // ikmE -> skEm, pkEm
      ["7268600d403fce431561aef583ee1613527cff655c1343f29812e66706df3234", "52c4a758a802cd8b936eceea314432798d5baf2d7e9235dc084ab1b9cfa2f736", "37fda3567bdbd628e88668c3c8d7e97d1d1253b6d4ea6d44c150f741f1bf4431"],
    ];
    for (const [ikm, sk, pk] of cases) {
      const pair = await kem.deriveKeyPair(fromHex(ikm));
      expect(toHex(new Uint8Array(await kem.serializePrivateKey(pair.privateKey)))).toBe(sk);
      expect(toHex(new Uint8Array(await kem.serializePublicKey(pair.publicKey)))).toBe(pk);
    }
  });
});

describe("The recovery secret is 24 generated words", () => {
  it("Secret generated", async () => {
    const first = await generateRecoveryKey();
    const second = await generateRecoveryKey();

    for (const { words } of [first, second]) {
      expect(words.split(" ")).toHaveLength(24);
      expect(await validateMnemonic(words)).toBe(true);
    }
    expect(first.words).not.toBe(second.words);
  });

  it("Words offered for a new key", async () => {
    // Generation takes no input; words passed anyway are not used.
    expect(generateRecoveryKey.length).toBe(0);
    const made = await (
      generateRecoveryKey as unknown as (words: string) => ReturnType<typeof generateRecoveryKey>
    )(KNOWN_WORDS);
    expect(made.words).not.toBe(KNOWN_WORDS);

    // Registration takes only a key the generation step issued.
    const forged = Object.freeze({
      words: KNOWN_WORDS,
      fingerprint: "",
      positions: [0, 1, 2, 3],
    });
    confirmRecoveryWords(forged, KNOWN_WORDS.split(" ").slice(0, 4));
    await expect(registerRecoveryKey(forged, PASSWORD_HASH)).rejects.toBeInstanceOf(
      RecoveryKeyNotConfirmedError,
    );
    expect(sendRecoveryKey).not.toHaveBeenCalled();

    // The only export that takes words is the check, which sends nothing.
    expect(Object.keys(recoveryKey).sort()).toEqual([
      "checkRecoverySecret",
      "confirmRecoveryWords",
      "generateRecoveryKey",
      "registerRecoveryKey",
      "replaceRecoveryKey",
    ]);
  });
});

describe("A recovery key is registered only after its words are confirmed", () => {
  it("Words generated", async () => {
    const draft = await generateRecoveryKey();

    expect(draft.words.split(" ")).toHaveLength(24);
    expect(draft.positions).toHaveLength(4);
    expect(draft.fingerprint).toMatch(/^[0-9A-F]{64}$/);
    expect(sendRecoveryKey).not.toHaveBeenCalled();
    expect(getSettingsFiles).not.toHaveBeenCalled();
  });

  it("Words typed back wrongly", async () => {
    const draft = await generateRecoveryKey();
    const typed = wordsAsked(draft);
    typed[2] = typed[2] === "zoo" ? "abandon" : "zoo";

    expect(confirmRecoveryWords(draft, typed)).toBe(false);
    expect(confirmRecoveryWords(draft, wordsAsked(draft).slice(0, 3))).toBe(false);
    await expect(registerRecoveryKey(draft, PASSWORD_HASH)).rejects.toBeInstanceOf(
      RecoveryKeyNotConfirmedError,
    );
    expect(sendRecoveryKey).not.toHaveBeenCalled();
  });

  it("Registration before confirmation", async () => {
    const draft = await generateRecoveryKey();

    await expect(registerRecoveryKey(draft, PASSWORD_HASH)).rejects.toBeInstanceOf(
      RecoveryKeyNotConfirmedError,
    );
    expect(sendRecoveryKey).not.toHaveBeenCalled();
  });

  it("Key the generation step did not issue", async () => {
    const draft = await generateRecoveryKey();
    confirmRecoveryWords(draft, wordsAsked(draft));
    const copy = Object.freeze({ ...draft });

    expect(confirmRecoveryWords(copy, wordsAsked(draft))).toBe(false);
    await expect(registerRecoveryKey(copy, PASSWORD_HASH)).rejects.toBeInstanceOf(
      RecoveryKeyNotConfirmedError,
    );
    expect(sendRecoveryKey).not.toHaveBeenCalled();
  });

  it("Words confirmed", async () => {
    const draft = await generateRecoveryKey();
    // Typed in another case and with spaces around: the words are normalised.
    expect(
      confirmRecoveryWords(
        draft,
        wordsAsked(draft).map((word) => ` ${word.toUpperCase()} `),
      ),
    ).toBe(true);

    const registered = await registerRecoveryKey(draft, PASSWORD_HASH);
    expect(sendRecoveryKey).toHaveBeenCalledTimes(1);
    expect(sendRecoveryKey.mock.calls[0]).toEqual([expect.any(String), PASSWORD_HASH]);
    expect(base64ToUint8Array(sendRecoveryKey.mock.calls[0][0])).toHaveLength(32);
    expect(registered).toEqual({
      id: "66666666-6666-4666-8666-666666666666",
      fingerprint: draft.fingerprint,
    });
  });
});

const REPLACED_ID = "77777777-7777-4777-8777-777777777777";

describe("The recovery key is changed through the steps of the creation", () => {
  const confirmed = async () => {
    const draft = await generateRecoveryKey();
    confirmRecoveryWords(draft, wordsAsked(draft));
    return draft;
  };

  it.each([
    [false, undefined],
    [true, true],
  ])("Key replaced (words may be known: %s)", async (phraseMayBeKnown, mark) => {
    const draft = await confirmed();

    const replaced = await replaceRecoveryKey(REPLACED_ID, draft, PASSWORD_HASH, phraseMayBeKnown);

    expect(replaced).toEqual({
      id: "88888888-8888-4888-8888-888888888888",
      fingerprint: draft.fingerprint,
    });
    expect(sendReplacement).toHaveBeenCalledTimes(1);
    expect(sendReplacement.mock.calls[0]).toEqual([
      REPLACED_ID,
      expect.any(String),
      PASSWORD_HASH,
      mark,
    ]);
    expect(base64ToUint8Array(sendReplacement.mock.calls[0][1])).toHaveLength(32);
    expect(sendRecoveryKey).not.toHaveBeenCalled();
  });

  it.each([
    ["Change not ended", "A file has a wrap for the former recovery key"],
    ["Another key by then", "The recovery key is another one"],
  ])("%s", async (_name, message) => {
    const refusal = Object.assign(
      new Error(message),
      { response: { status: 409 } },
    );
    sendReplacement.mockRejectedValueOnce(refusal);

    await expect(replaceRecoveryKey(REPLACED_ID, await confirmed(), PASSWORD_HASH, false)).rejects.toBe(refusal);
    expect(sendReplacement).toHaveBeenCalledTimes(1);
  });

  it("Answer to a replacement lost", async () => {
    const draft = await confirmed();
    sendReplacement.mockRejectedValueOnce(
      Object.assign(new Error("Network Error"), { response: undefined }),
    );

    const replaced = await replaceRecoveryKey(REPLACED_ID, draft, PASSWORD_HASH, true);

    expect(replaced.id).toBe("88888888-8888-4888-8888-888888888888");
    expect(sendReplacement).toHaveBeenCalledTimes(2);
    expect(sendReplacement.mock.calls[1]).toEqual(sendReplacement.mock.calls[0]);
    expect(sendReplacement.mock.calls[1][3]).toBe(true);
    expect(getSettingsFiles).not.toHaveBeenCalled();
  });

  it("Replacement answered with 5xx", async () => {
    const draft = await confirmed();
    sendReplacement.mockRejectedValueOnce(
      Object.assign(new Error("504"), { response: { status: 504, data: {} } }),
    );

    expect((await replaceRecoveryKey(REPLACED_ID, draft, PASSWORD_HASH, false)).id).toBe(
      "88888888-8888-4888-8888-888888888888",
    );
    expect(sendReplacement).toHaveBeenCalledTimes(2);
    expect(sendReplacement.mock.calls[1]).toEqual(sendReplacement.mock.calls[0]);
  });

  it("Replacement before confirmation", async () => {
    const draft = await generateRecoveryKey();

    await expect(replaceRecoveryKey(REPLACED_ID, draft, PASSWORD_HASH, false)).rejects.toBeInstanceOf(
      RecoveryKeyNotConfirmedError,
    );
    await expect(
      replaceRecoveryKey(REPLACED_ID, { ...draft } as RecoveryKeyDraft, PASSWORD_HASH, false),
    ).rejects.toBeInstanceOf(RecoveryKeyNotConfirmedError);
    expect(sendReplacement).not.toHaveBeenCalled();
  });
});

describe("Creating and replacing the recovery key needs the owner's password", () => {
  const answer = (type?: string) =>
    Object.assign(new Error("Forbidden"), {
      response: { status: 403, data: { error: { type } } },
    });
  const refused = () => answer("ASC.Files.Core.Helpers.RecoveryKeyPasswordRefusedException");
  const confirmedKeepingEntry = async () => {
    const set = vi.spyOn(WeakMap.prototype, "set");
    const draft = await generateRecoveryKey();
    const entry = set.mock.calls.find(([key]) => key === draft)![1];
    set.mockRestore();
    confirmRecoveryWords(draft, wordsAsked(draft));
    return { draft, entry };
  };

  for (const [name, call, send] of [
    ["registration", registerRecoveryKey, sendRecoveryKey],
    [
      "replacement",
      (draft: RecoveryKeyDraft, hash: string) => replaceRecoveryKey(REPLACED_ID, draft, hash, false),
      sendReplacement,
    ],
  ] as const) {
    it(`Wrong password (${name})`, async () => {
      const { draft } = await confirmedKeepingEntry();
      send.mockRejectedValueOnce(refused());

      await expect(call(draft, "another-hash")).rejects.toBeInstanceOf(
        RecoveryKeyPasswordRefusedError,
      );
      expect(send).toHaveBeenCalledTimes(1);
      expect(getSettingsFiles).not.toHaveBeenCalled();

      // The same draft is sent again with another password.
      await call(draft, PASSWORD_HASH);
      expect(send).toHaveBeenCalledTimes(2);
      expect(send.mock.calls[1]).toContain(PASSWORD_HASH);
    });

    it(`Attempts blocked at the creation or the replacement (${name})`, async () => {
      const { draft } = await confirmedKeepingEntry();
      send.mockRejectedValueOnce(
        answer("ASC.Files.Core.Helpers.RecoveryKeyPasswordBlockedException"),
      );

      await expect(call(draft, PASSWORD_HASH)).rejects.toBeInstanceOf(
        RecoveryKeyPasswordBlockedError,
      );
    });

    it(`A refusal without a password type is not a wrong password (${name})`, async () => {
      const { draft } = await confirmedKeepingEntry();
      send.mockRejectedValueOnce(answer());

      const error = await call(draft, PASSWORD_HASH).catch((e: unknown) => e);

      expect(error).not.toBeInstanceOf(RecoveryKeyPasswordRefusedError);
      expect(error).not.toBeInstanceOf(RecoveryKeyPasswordBlockedError);
    });

    it(`Answer lost, the same password sent again (${name})`, async () => {
      const { draft, entry } = await confirmedKeepingEntry();
      send.mockRejectedValueOnce(
        Object.assign(new Error("Network Error"), { response: undefined }),
      );
      // Only the registration reads the settings after a lost answer.
      if (send === sendRecoveryKey) getSettingsFiles.mockResolvedValueOnce({});

      await call(draft, PASSWORD_HASH);

      expect(send).toHaveBeenCalledTimes(2);
      expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
      expect(JSON.stringify(entry)).not.toContain(PASSWORD_HASH);
    });
  }
});

describe("A registration whose answer is lost is settled from the files settings", () => {
  /** A request that ended without an HTTP status. */
  const lostAnswer = () =>
    Object.assign(new Error("Network Error"), { response: undefined });
  const settingsWith = (recoveryKey?: { id: string; publicKey: string }) =>
    recoveryKey ? { recoveryKey: { ...recoveryKey, state: "active" } } : {};

  it("Settings carry the same public key", async () => {
    sendRecoveryKey.mockRejectedValueOnce(lostAnswer());
    getSettingsFiles.mockImplementationOnce(async () =>
      settingsWith({
        id: "77777777-7777-4777-8777-777777777777",
        publicKey: sendRecoveryKey.mock.calls[0][0],
      }),
    );

    const { id } = await createKey();
    expect(id).toBe("77777777-7777-4777-8777-777777777777");
    expect(sendRecoveryKey).toHaveBeenCalledTimes(1);
  });

  it("Settings carry the same public key written another way", async () => {
    sendRecoveryKey.mockRejectedValueOnce(lostAnswer());
    getSettingsFiles.mockImplementationOnce(async () =>
      settingsWith({
        id: "77777777-7777-4777-8777-777777777777",
        publicKey: sendRecoveryKey.mock.calls[0][0].replace(/=+$/, ""),
      }),
    );

    expect((await createKey()).id).toBe("77777777-7777-4777-8777-777777777777");
  });

  const refusedWith = (status: number) =>
    Object.assign(new Error(String(status)), { response: { status, data: {} } });

  it("Answer of 5xx", async () => {
    sendRecoveryKey.mockRejectedValueOnce(refusedWith(504));
    getSettingsFiles.mockImplementationOnce(async () =>
      settingsWith({
        id: "77777777-7777-4777-8777-777777777777",
        publicKey: sendRecoveryKey.mock.calls[0][0],
      }),
    );

    expect((await createKey()).id).toBe("77777777-7777-4777-8777-777777777777");
    expect(sendRecoveryKey).toHaveBeenCalledTimes(1);
  });

  it("Pressed again after the key was stored", async () => {
    sendRecoveryKey.mockRejectedValueOnce(refusedWith(409));
    getSettingsFiles.mockImplementationOnce(async () =>
      settingsWith({
        id: "77777777-7777-4777-8777-777777777777",
        publicKey: sendRecoveryKey.mock.calls[0][0],
      }),
    );

    expect((await createKey()).id).toBe("77777777-7777-4777-8777-777777777777");
    expect(sendRecoveryKey).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["another key", async () => settingsWith(KNOWN_KEY)],
    ["settings not read", async () => Promise.reject(refusedWith(500))],
  ])("The first request answered 409 stays refused: %s", async (_name, read) => {
    const refusal = refusedWith(409);
    sendRecoveryKey.mockRejectedValueOnce(refusal);
    getSettingsFiles.mockImplementationOnce(read);

    await expect(createKey()).rejects.toBe(refusal);
    expect(sendRecoveryKey).toHaveBeenCalledTimes(1);
  });

  it("Settings carry no key", async () => {
    sendRecoveryKey.mockRejectedValueOnce(lostAnswer());
    getSettingsFiles.mockResolvedValueOnce(settingsWith());

    const { draft, id } = await createKey();
    expect(id).toBe("66666666-6666-4666-8666-666666666666");
    expect(sendRecoveryKey).toHaveBeenCalledTimes(2);
    // The same public key again: the words shown stay the secret of the key.
    expect(sendRecoveryKey.mock.calls[1][0]).toBe(sendRecoveryKey.mock.calls[0][0]);
    expect(
      (
        await checkRecoverySecret(draft.words, {
          id,
          publicKey: sendRecoveryKey.mock.calls[1][0],
        })
      ).result,
    ).toBe("match");
  });

  it("Settings carry another key", async () => {
    sendRecoveryKey.mockRejectedValueOnce(lostAnswer());
    getSettingsFiles.mockResolvedValueOnce(
      settingsWith({
        id: "88888888-8888-4888-8888-888888888888",
        publicKey: KNOWN_KEY.publicKey,
      }),
    );

    const draft = await generateRecoveryKey();
    confirmRecoveryWords(draft, wordsAsked(draft));
    await expect(registerRecoveryKey(draft, PASSWORD_HASH)).rejects.toBeInstanceOf(
      PortalHasAnotherRecoveryKeyError,
    );
    expect(sendRecoveryKey).toHaveBeenCalledTimes(1);
  });

  it("Settings that cannot be read", async () => {
    vi.useFakeTimers();
    try {
      sendRecoveryKey
        .mockRejectedValueOnce(lostAnswer())
        .mockRejectedValueOnce(refusedWith(409));
      let reads = 0;
      // One read fails after the lost answer and one after the 409.
      getSettingsFiles.mockImplementation(async () => {
        reads += 1;
        if (reads < 3) throw refusedWith(503);
        return settingsWith({
          id: "99999999-9999-4999-8999-999999999999",
          publicKey: sendRecoveryKey.mock.calls[0][0],
        });
      });
      const draft = await generateRecoveryKey();
      confirmRecoveryWords(draft, wordsAsked(draft));
      const registering = registerRecoveryKey(draft, PASSWORD_HASH);
      await vi.advanceTimersByTimeAsync(60000);

      expect((await registering).id).toBe("99999999-9999-4999-8999-999999999999");
      expect(sendRecoveryKey.mock.calls[1]).toEqual(sendRecoveryKey.mock.calls[0]);
    } finally {
      vi.useRealTimers();
      getSettingsFiles.mockReset();
    }
  });

  it("Settings that cannot be read: the requests used up", async () => {
    const lost = [refusedWith(500), refusedWith(502), refusedWith(503)];
    lost.forEach((error) => sendRecoveryKey.mockRejectedValueOnce(error));
    getSettingsFiles.mockRejectedValue(new Error("Network Error"));

    await expect(createKey()).rejects.toBe(lost[2]);
    expect(sendRecoveryKey).toHaveBeenCalledTimes(3);
    getSettingsFiles.mockReset();
  });

  it("a repeated request answered 409 is settled from the settings read with pauses", async () => {
    vi.useFakeTimers();
    try {
      const conflict = Object.assign(new Error("Conflict"), {
        response: { status: 409 },
      });
      sendRecoveryKey
        .mockRejectedValueOnce(lostAnswer())
        .mockRejectedValueOnce(conflict);
      const readAt: number[] = [];
      let start = 0;
      getSettingsFiles.mockImplementation(async () => {
        readAt.push(Date.now() - start);
        // Another instance shows the key from the fourth read on.
        return readAt.length >= 4
          ? settingsWith({
              id: "99999999-9999-4999-8999-999999999999",
              publicKey: sendRecoveryKey.mock.calls[0][0],
            })
          : settingsWith();
      });
      const draft = await generateRecoveryKey();
      confirmRecoveryWords(draft, wordsAsked(draft));
      start = Date.now();

      const registering = registerRecoveryKey(draft, PASSWORD_HASH);
      await vi.advanceTimersByTimeAsync(60000);

      expect((await registering).id).toBe("99999999-9999-4999-8999-999999999999");
      // One read after the lost answer, then the reads after the 409.
      expect(readAt).toEqual([0, 0, 2000, 5000]);
      expect(sendRecoveryKey).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
      getSettingsFiles.mockReset();
    }
  });
});

describe("Only the public half of the recovery key leaves the browser", () => {
  it("Key registered", async () => {
    const made = await createKey();

    expect(sendRecoveryKey).toHaveBeenCalledTimes(1);
    // The public key, 32 bytes in base64, and the password hash; nothing else is sent.
    expect(sendRecoveryKey.mock.calls[0]).toEqual([expect.any(String), PASSWORD_HASH]);
    const sent = sendRecoveryKey.mock.calls[0][0];
    expect(base64ToUint8Array(sent)).toHaveLength(32);
    expect(made.id).toBe("66666666-6666-4666-8666-666666666666");
    expect(made.fingerprint).toBe(await getPublicKeyFingerprint(sent));
    expect(
      (
        await checkRecoverySecret(made.draft.words, {
          id: made.id,
          publicKey: sent,
        })
      ).result,
    ).toBe("match");
  });

  it("Registration refused", async () => {
    const refusal = Object.assign(
      new Error("The portal already has a recovery key"),
      { response: { status: 409 } },
    );
    sendRecoveryKey.mockRejectedValueOnce(refusal);
    const pairs: CryptoKeyPair[] = [];
    const original = DhkemX25519HkdfSha256.prototype.deriveKeyPair;
    vi.spyOn(DhkemX25519HkdfSha256.prototype, "deriveKeyPair").mockImplementation(
      async function (this: DhkemX25519HkdfSha256, ikm) {
        const pair = await original.call(this, ikm);
        pairs.push(pair);
        return pair;
      },
    );

    await expect(createKey()).rejects.toBe(refusal);
    expect(sendRecoveryKey).toHaveBeenCalledTimes(1);
    expect(pairs).toHaveLength(1);
    expect(
      (pairs[0].privateKey as unknown as { key: Uint8Array }).key.every(
        (byte) => byte === 0,
      ),
    ).toBe(true);
  });
});

describe("The recovery key pair is derived from the secret alone", () => {
  it("Same words", async () => {
    const typed = `  ${KNOWN_WORDS.toUpperCase().replace(/ /g, " \n\t ")}  `;
    expect((await checkRecoverySecret(typed, KNOWN_KEY)).result).toBe("match");
  });

  it("Known answer", async () => {
    expect((await checkRecoverySecret(KNOWN_WORDS, KNOWN_KEY)).result).toBe(
      "match",
    );
  });

  it("Different words", async () => {
    const other = BIP39_24_WORDS[2][1];
    expect((await checkRecoverySecret(other, KNOWN_KEY)).result).toBe(
      "otherKey",
    );
  });

  it("Words that are no secret", async () => {
    const derive = vi.spyOn(DhkemX25519HkdfSha256.prototype, "deriveKeyPair");
    for (const input of NO_SECRETS) {
      expect((await checkRecoverySecret(input, KNOWN_KEY)).result).toBe(
        "invalidWords",
      );
    }
    expect(derive).not.toHaveBeenCalled();
  });
});

describe("The recovery secret can be checked against the published key", () => {
  it("Secret of the published key", async () => {
    expect(await checkRecoverySecret(KNOWN_WORDS, KNOWN_KEY)).toEqual({
      result: "match",
      keyId: KEY_ID,
      fingerprint: await getPublicKeyFingerprint(KNOWN_KEY.publicKey),
    });
  });

  it("Valid secret of another key", async () => {
    const { words } = await generateRecoveryKey();
    expect(await checkRecoverySecret(words, KNOWN_KEY)).toEqual({
      result: "otherKey",
      keyId: KEY_ID,
      fingerprint: await getPublicKeyFingerprint(KNOWN_KEY.publicKey),
    });
  });

  it("Words that are no secret", async () => {
    const derive = vi.spyOn(DhkemX25519HkdfSha256.prototype, "deriveKeyPair");
    for (const input of NO_SECRETS) {
      expect(await checkRecoverySecret(input, KNOWN_KEY)).toEqual({
        result: "invalidWords",
      });
    }
    expect(derive).not.toHaveBeenCalled();
  });

  it("No published key", async () => {
    for (const published of [null, undefined]) {
      expect(await checkRecoverySecret(KNOWN_WORDS, published)).toEqual({
        result: "noKey",
      });
    }
  });
});

describe("The recovery private key lives for one operation", () => {
  /** Keeps every key pair the library derives, to look at it afterwards. */
  const keepDerivedPairs = () => {
    const pairs: CryptoKeyPair[] = [];
    const original = DhkemX25519HkdfSha256.prototype.deriveKeyPair;
    vi.spyOn(DhkemX25519HkdfSha256.prototype, "deriveKeyPair").mockImplementation(
      async function (this: DhkemX25519HkdfSha256, ikm) {
        const pair = await original.call(this, ikm);
        pairs.push(pair);
        return pair;
      },
    );
    return pairs;
  };
  const scalarOf = (pair: CryptoKeyPair) =>
    (pair.privateKey as unknown as { key: Uint8Array }).key;

  it("Operation ends", async () => {
    const pairs = keepDerivedPairs();

    await generateRecoveryKey();
    await checkRecoverySecret(KNOWN_WORDS, KNOWN_KEY);
    await expect(
      checkRecoverySecret(KNOWN_WORDS, { id: KEY_ID, publicKey: "%%%" }),
    ).rejects.toThrow();

    expect(pairs).toHaveLength(3);
    for (const pair of pairs) {
      expect(scalarOf(pair).every((byte) => byte === 0)).toBe(true);
    }
    // Nothing kept: without the words there is no key.
    expect((await checkRecoverySecret("", KNOWN_KEY)).result).toBe(
      "invalidWords",
    );
  });

  it("Operation ends: the buffers of the derivation are zeroed", async () => {
    const zeroed = () =>
      derivationBuffers.map(([name, bytes]) => [name, bytes.every((b) => b === 0)]);

    derivationBuffers.length = 0;
    expect((await checkRecoverySecret(KNOWN_WORDS, KNOWN_KEY)).result).toBe("match");
    expect(zeroed()).toEqual([
      ["entropy", true],
      ["pseudorandom key", true],
      ["expansion", true],
    ]);

    derivationBuffers.length = 0;
    vi.spyOn(DhkemX25519HkdfSha256.prototype, "deriveKeyPair").mockRejectedValue(
      new Error("derivation failed"),
    );
    await expect(checkRecoverySecret(KNOWN_WORDS, KNOWN_KEY)).rejects.toThrow();
    expect(zeroed()).toEqual([
      ["entropy", true],
      ["pseudorandom key", true],
      ["expansion", true],
    ]);
  });

  it("Error raised", async () => {
    // What the words of the known answer derive, step by step.
    const entropy = BIP39_24_WORDS[1][0];
    const ikm = hkdf(
      sha256,
      fromHex(entropy),
      new Uint8Array(0),
      new TextEncoder().encode("docspace-recovery-key-v1"),
      32,
    );
    const kem = new DhkemX25519HkdfSha256();
    const scalar = new Uint8Array(
      await kem.serializePrivateKey((await kem.deriveKeyPair(ikm)).privateKey),
    );
    const secrets = [
      ...KNOWN_WORDS.split(" "),
      entropy,
      toHex(ikm),
      toHex(scalar),
      arrayBufferToBase64(scalar),
      arrayBufferToBase64(ikm),
    ];

    const errors: unknown[] = [];
    await checkRecoverySecret(KNOWN_WORDS, { id: KEY_ID, publicKey: "%%%" }).catch(
      (error) => errors.push(error),
    );
    vi.spyOn(DhkemX25519HkdfSha256.prototype, "deriveKeyPair").mockRejectedValue(
      new Error("derivation failed"),
    );
    await checkRecoverySecret(KNOWN_WORDS, KNOWN_KEY).catch((error) =>
      errors.push(error),
    );
    await generateRecoveryKey().catch((error: unknown) => errors.push(error));

    expect(errors).toHaveLength(3);
    for (const error of errors) {
      const text = `${(error as Error).message}\n${(error as Error).stack ?? ""}`;
      for (const secret of secrets) {
        expect(text.toLowerCase()).not.toContain(secret.toLowerCase());
      }
    }
  });

  it("Browser storage after an operation", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory());
    const personal = await generateIdentityKeyPair();
    const personalKey = arrayBufferToBase64(personal.publicKey);
    expect(await persistDeviceUnlock(USER_ID, personalKey, personal)).toBe(true);
    await putRecord("docspace-passkey-unlock", "passkey_unlock", {
      userId: USER_ID,
      publicKey: personalKey,
      credentialId: "credential",
    });
    localStorage.setItem("kept", "value");
    sessionStorage.setItem("kept", "value");
    const before = await snapshotStorage();
    expect(before).toContain(`docspace-device-unlock/device_unlock: [{"userId":"${USER_ID}"`);
    expect(before).toContain(`docspace-passkey-unlock/passkey_unlock: [{"userId":"${USER_ID}"`);

    const made = (await createKey()).draft;
    const madeKey = sentPublicKey();
    await checkRecoverySecret(made.words, {
      id: KEY_ID,
      publicKey: arrayBufferToBase64(madeKey),
    });
    await checkRecoverySecret(KNOWN_WORDS, KNOWN_KEY);

    const after = await snapshotStorage();
    expect(after).toEqual(before);
    for (const word of [...made.words.split(" "), toHex(madeKey)]) {
      expect(after).not.toContain(` ${word} `);
    }
    vi.unstubAllGlobals();
  });

  it("Page reloaded", async () => {
    await checkRecoverySecret(KNOWN_WORDS, KNOWN_KEY);
    vi.resetModules();
    const reloaded = await import("../recovery-key");

    expect((await reloaded.checkRecoverySecret("", KNOWN_KEY)).result).toBe(
      "invalidWords",
    );
    expect(
      (await reloaded.checkRecoverySecret(KNOWN_WORDS, KNOWN_KEY)).result,
    ).toBe("match");
  });

  it("Personal key locked or unlocked", async () => {
    const personal = await generateIdentityKeyPair();
    SecretStorage.cacheUnlocked(USER_ID, personal);

    const whileLocking = checkRecoverySecret(KNOWN_WORDS, KNOWN_KEY);
    SecretStorage.lock();
    expect((await whileLocking).result).toBe("match");
    expect(SecretStorage.getCached(USER_ID)).toBeNull();

    const whileUnlocking = checkRecoverySecret(KNOWN_WORDS, KNOWN_KEY);
    SecretStorage.cacheUnlocked(USER_ID, personal);
    expect((await whileUnlocking).result).toBe("match");
    expect(SecretStorage.getCached(USER_ID)).toEqual(personal);
    SecretStorage.lock();
  });
});

describe("The recovery key module stays apart from the personal key stores", () => {
  it("imports none of the secret storage, the device unlock store and the passkey module", () => {
    const source = readFileSync(
      resolve(import.meta.dirname, "../recovery-key.ts"),
      "utf8",
    );
    const imports = Array.from(source.matchAll(/from\s+"([^"]+)"/g), (m) => m[1]);

    expect(imports.length).toBeGreaterThan(0);
    for (const banned of [
      "secret-storage",
      "device-unlock-store",
      "passkey-unlock",
    ]) {
      expect(imports.filter((path) => path.includes(banned))).toEqual([]);
    }
    // The creation request is the only one the module can send.
    expect(imports.filter((path) => path.includes("/api"))).toEqual([
      "../../api/files",
      "../../api/privacy",
    ]);
  });
});
