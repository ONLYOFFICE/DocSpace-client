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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { DhkemX25519HkdfSha256 } from "@hpke/dhkem-x25519";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";

import * as recoveryKey from "../recovery-key";
import { createRecoveryKey, deriveRecoveryPublicKey } from "../recovery-key";
import { InvalidRecoverySecretError } from "../recovery-key-errors";
import { mnemonicToEntropy, validateMnemonic } from "../recovery";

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

beforeEach(() => {
  nextEntropy.value = null;
});

describe("Each step pinned to its standard", () => {
  it("BIP-39: words to entropy and entropy to words", async () => {
    for (const [entropy, words] of BIP39_24_WORDS) {
      expect(toHex((await mnemonicToEntropy(words))!)).toBe(entropy);

      nextEntropy.value = fromHex(entropy);
      expect((await createRecoveryKey()).words).toBe(words);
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
    const first = await createRecoveryKey();
    const second = await createRecoveryKey();

    for (const { words } of [first, second]) {
      expect(words.split(" ")).toHaveLength(24);
      expect(await validateMnemonic(words)).toBe(true);
    }
    expect(first.words).not.toBe(second.words);
  });

  it("Words offered for a new key", async () => {
    // Creation takes no input; words passed anyway are not used.
    expect(createRecoveryKey.length).toBe(0);
    const made = await (
      createRecoveryKey as unknown as (words: string) => ReturnType<typeof createRecoveryKey>
    )(KNOWN_WORDS);
    expect(made.words).not.toBe(KNOWN_WORDS);
    expect(toHex(made.publicKey)).not.toBe(KNOWN_PUBLIC_KEY);

    // The only export that takes words gives a public key and sends nothing.
    expect(Object.keys(recoveryKey).sort()).toEqual([
      "createRecoveryKey",
      "deriveRecoveryPublicKey",
    ]);
  });
});

describe("The recovery key pair is derived from the secret alone", () => {
  it("Same words", async () => {
    const typed = `  ${KNOWN_WORDS.toUpperCase().replace(/ /g, " \n\t ")}  `;
    expect(await deriveRecoveryPublicKey(typed)).toEqual(
      await deriveRecoveryPublicKey(KNOWN_WORDS),
    );
  });

  it("Known answer", async () => {
    expect(toHex(await deriveRecoveryPublicKey(KNOWN_WORDS))).toBe(
      KNOWN_PUBLIC_KEY,
    );
  });

  it("Different words", async () => {
    const other = BIP39_24_WORDS[2][1];
    expect(toHex(await deriveRecoveryPublicKey(other))).not.toBe(
      KNOWN_PUBLIC_KEY,
    );
  });

  it("Words that are no secret", async () => {
    const words = KNOWN_WORDS.split(" ");
    const wrongChecksum = [...words.slice(0, 23), "zoo"].join(" ");
    const unknownWord = [...words.slice(0, 23), "docspace"].join(" ");
    const tooShort = words.slice(0, 12).join(" ");

    for (const input of [wrongChecksum, unknownWord, tooShort, ""]) {
      await expect(deriveRecoveryPublicKey(input)).rejects.toBeInstanceOf(
        InvalidRecoverySecretError,
      );
    }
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
    for (const banned of ["secret-storage", "device-unlock-store", "passkey-unlock"]) {
      expect(imports.filter((path) => path.includes(banned))).toEqual([]);
    }
  });
});
