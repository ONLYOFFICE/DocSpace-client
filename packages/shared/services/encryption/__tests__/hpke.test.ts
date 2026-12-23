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

import { describe, it, expect, beforeAll } from "vitest";
import { Aes256Gcm, CipherSuite, HkdfSha256 } from "@hpke/core";
import { DhkemX25519HkdfSha256 } from "@hpke/dhkem-x25519";

import { generateIdentityKeyPair } from "../identity";
import { generateDEK } from "../file-keys";
import {
  wrapDEK,
  unwrapDEK,
  inspectWrap,
  wrapDekForRecoveryKey,
  unwrapDekWithRecoveryKey,
} from "../hpke";
import {
  AuthenticationError,
  InvalidFormatError,
  UnsupportedSuiteError,
  UnsupportedVersionError,
} from "../errors";
import { type IdentityKeyPair, USER_ID_BYTES } from "../types";
import { base64ToUint8Array, arrayBufferToBase64 } from "../utils";

const ALICE_ID = "11111111-1111-1111-1111-111111111111";
const BOB_ID = "22222222-2222-2222-2222-222222222222";
const CAROL_ID = "33333333-3333-3333-3333-333333333333";

describe("hpke wrapDEK / unwrapDEK", () => {
  let alice: IdentityKeyPair;
  let bob: IdentityKeyPair;
  let carol: IdentityKeyPair;

  beforeAll(async () => {
    alice = await generateIdentityKeyPair();
    bob = await generateIdentityKeyPair();
    carol = await generateIdentityKeyPair();
  });

  it("Alice wraps a DEK for Bob; Bob unwraps successfully", async () => {
    const dek = generateDEK();
    const wrapped = await wrapDEK({
      dek,
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 42,
    });

    const unwrapped = await unwrapDEK({
      wrapped,
      recipientPrivateKey: bob.privateKey,
      recipientUserId: BOB_ID,
      expectedSenderPublicKey: alice.publicKey,
      expectedSenderUserId: ALICE_ID,
      fileId: 42,
    });

    expect(unwrapped).toEqual(dek);
  });

  it("Carol cannot unwrap a DEK addressed to Bob", async () => {
    const dek = generateDEK();
    const wrapped = await wrapDEK({
      dek,
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 42,
    });

    await expect(
      unwrapDEK({
        wrapped,
        recipientPrivateKey: carol.privateKey,
        recipientUserId: CAROL_ID,
        expectedSenderPublicKey: alice.publicKey,
        expectedSenderUserId: ALICE_ID,
        fileId: 42,
      }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it("unwrap fails if expected sender public key does not match", async () => {
    const dek = generateDEK();
    const wrapped = await wrapDEK({
      dek,
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 42,
    });

    // Bob expects Carol as the sender - must fail (HPKE-Auth check).
    await expect(
      unwrapDEK({
        wrapped,
        recipientPrivateKey: bob.privateKey,
        recipientUserId: BOB_ID,
        expectedSenderPublicKey: carol.publicKey,
        expectedSenderUserId: ALICE_ID,
        fileId: 42,
      }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it("unwrap fails if expected sender userId does not match blob", async () => {
    const dek = generateDEK();
    const wrapped = await wrapDEK({
      dek,
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 42,
    });

    await expect(
      unwrapDEK({
        wrapped,
        recipientPrivateKey: bob.privateKey,
        recipientUserId: BOB_ID,
        expectedSenderPublicKey: alice.publicKey,
        expectedSenderUserId: CAROL_ID,
        fileId: 42,
      }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it("unwrap fails if fileId differs (AAD binding)", async () => {
    const dek = generateDEK();
    const wrapped = await wrapDEK({
      dek,
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 42,
    });

    await expect(
      unwrapDEK({
        wrapped,
        recipientPrivateKey: bob.privateKey,
        recipientUserId: BOB_ID,
        expectedSenderPublicKey: alice.publicKey,
        expectedSenderUserId: ALICE_ID,
        fileId: 43,
      }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it("unwrap fails if recipient userId differs (AAD binding)", async () => {
    const dek = generateDEK();
    const wrapped = await wrapDEK({
      dek,
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 42,
    });

    // Bob's key, but we claim a different recipient UUID - AAD does not
    // match, AEAD fails.
    await expect(
      unwrapDEK({
        wrapped,
        recipientPrivateKey: bob.privateKey,
        recipientUserId: CAROL_ID,
        expectedSenderPublicKey: alice.publicKey,
        expectedSenderUserId: ALICE_ID,
        fileId: 42,
      }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it("rejects fileId = 0 at wrap time", async () => {
    await expect(
      wrapDEK({
        dek: generateDEK(),
        senderPrivateKey: alice.privateKey,
        senderPublicKey: alice.publicKey,
        senderUserId: ALICE_ID,
        recipientPublicKey: bob.publicKey,
        recipientUserId: BOB_ID,
        fileId: 0,
      }),
    ).rejects.toBeInstanceOf(InvalidFormatError);
  });

  it("rejects malformed UUID inputs", async () => {
    await expect(
      wrapDEK({
        dek: generateDEK(),
        senderPrivateKey: alice.privateKey,
        senderPublicKey: alice.publicKey,
        senderUserId: "not-a-uuid",
        recipientPublicKey: bob.publicKey,
        recipientUserId: BOB_ID,
        fileId: 1,
      }),
    ).rejects.toBeInstanceOf(InvalidFormatError);
  });

  it("inspectWrap exposes senderUserId without unwrapping", async () => {
    const wrapped = await wrapDEK({
      dek: generateDEK(),
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 42,
    });
    const inspected = inspectWrap(wrapped);
    expect(inspected.senderUserId).toBe(ALICE_ID);
    expect(inspected.version).toBe(2);
    expect(inspected.suite).toBe(1);
  });

  it("rejects malformed wrap blob (truncated)", async () => {
    const wrapped = await wrapDEK({
      dek: generateDEK(),
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 42,
    });
    const trunc = wrapped.slice(0, wrapped.length - 4);
    await expect(
      unwrapDEK({
        wrapped: trunc,
        recipientPrivateKey: bob.privateKey,
        recipientUserId: BOB_ID,
        expectedSenderPublicKey: alice.publicKey,
        expectedSenderUserId: ALICE_ID,
        fileId: 42,
      }),
    ).rejects.toBeInstanceOf(InvalidFormatError);
  });

  it("rejects wrong magic bytes", async () => {
    const wrapped = await wrapDEK({
      dek: generateDEK(),
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 42,
    });
    const bytes = base64ToUint8Array(wrapped);
    bytes[0] = 0x00;
    const broken = arrayBufferToBase64(bytes);

    await expect(
      unwrapDEK({
        wrapped: broken,
        recipientPrivateKey: bob.privateKey,
        recipientUserId: BOB_ID,
        expectedSenderPublicKey: alice.publicKey,
        expectedSenderUserId: ALICE_ID,
        fileId: 42,
      }),
    ).rejects.toBeInstanceOf(InvalidFormatError);
  });

  it("rejects future version byte", async () => {
    const wrapped = await wrapDEK({
      dek: generateDEK(),
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 42,
    });
    const bytes = base64ToUint8Array(wrapped);
    bytes[4] = 0xff; // version
    const broken = arrayBufferToBase64(bytes);

    await expect(
      unwrapDEK({
        wrapped: broken,
        recipientPrivateKey: bob.privateKey,
        recipientUserId: BOB_ID,
        expectedSenderPublicKey: alice.publicKey,
        expectedSenderUserId: ALICE_ID,
        fileId: 42,
      }),
    ).rejects.toBeInstanceOf(UnsupportedVersionError);
  });
});

describe("USER_ID_BYTES constant", () => {
  it("equals 16", () => {
    expect(USER_ID_BYTES).toBe(16);
  });
});

describe("hpke input validation (size checks)", () => {
  let alice: IdentityKeyPair;
  let bob: IdentityKeyPair;

  beforeAll(async () => {
    alice = await generateIdentityKeyPair();
    bob = await generateIdentityKeyPair();
  });

  it("rejects wrong-size DEK (not 32 bytes)", async () => {
    await expect(
      wrapDEK({
        dek: new Uint8Array(31),
        senderPrivateKey: alice.privateKey,
        senderPublicKey: alice.publicKey,
        senderUserId: ALICE_ID,
        recipientPublicKey: bob.publicKey,
        recipientUserId: BOB_ID,
        fileId: 1,
      }),
    ).rejects.toBeInstanceOf(InvalidFormatError);
  });

  it("rejects wrong-size sender public key", async () => {
    await expect(
      wrapDEK({
        dek: generateDEK(),
        senderPrivateKey: alice.privateKey,
        senderPublicKey: new Uint8Array(16),
        senderUserId: ALICE_ID,
        recipientPublicKey: bob.publicKey,
        recipientUserId: BOB_ID,
        fileId: 1,
      }),
    ).rejects.toBeInstanceOf(InvalidFormatError);
  });

  it("rejects wrong-size sender private key", async () => {
    await expect(
      wrapDEK({
        dek: generateDEK(),
        senderPrivateKey: new Uint8Array(16),
        senderPublicKey: alice.publicKey,
        senderUserId: ALICE_ID,
        recipientPublicKey: bob.publicKey,
        recipientUserId: BOB_ID,
        fileId: 1,
      }),
    ).rejects.toBeInstanceOf(InvalidFormatError);
  });

  it("rejects wrong-size recipient public key", async () => {
    await expect(
      wrapDEK({
        dek: generateDEK(),
        senderPrivateKey: alice.privateKey,
        senderPublicKey: alice.publicKey,
        senderUserId: ALICE_ID,
        recipientPublicKey: new Uint8Array(16),
        recipientUserId: BOB_ID,
        fileId: 1,
      }),
    ).rejects.toBeInstanceOf(InvalidFormatError);
  });

  it("rejects wrong-size recipient private key on unwrap", async () => {
    const wrapped = await wrapDEK({
      dek: generateDEK(),
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 1,
    });
    await expect(
      unwrapDEK({
        wrapped,
        recipientPrivateKey: new Uint8Array(16),
        recipientUserId: BOB_ID,
        expectedSenderPublicKey: alice.publicKey,
        expectedSenderUserId: ALICE_ID,
        fileId: 1,
      }),
    ).rejects.toBeInstanceOf(InvalidFormatError);
  });

  it("rejects unsupported suite id in wrap blob", async () => {
    const wrapped = await wrapDEK({
      dek: generateDEK(),
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 1,
    });
    const bytes = base64ToUint8Array(wrapped);
    bytes[5] = 0x99;
    const broken = arrayBufferToBase64(bytes);

    await expect(
      unwrapDEK({
        wrapped: broken,
        recipientPrivateKey: bob.privateKey,
        recipientUserId: BOB_ID,
        expectedSenderPublicKey: alice.publicKey,
        expectedSenderUserId: ALICE_ID,
        fileId: 1,
      }),
    ).rejects.toBeInstanceOf(UnsupportedSuiteError);
  });

  it("inspectWrap rejects truncated blob", () => {
    expect(() => inspectWrap("aGVsbG8=")).toThrow(InvalidFormatError);
  });

  it("inspectWrap rejects wrong magic bytes", () => {
    const fakeBlob = new Uint8Array(112);
    fakeBlob.fill(0xff);
    expect(() => inspectWrap(arrayBufferToBase64(fakeBlob))).toThrow(
      InvalidFormatError,
    );
  });
});

describe("Wrapping refuses an erased key", () => {
  let alice: IdentityKeyPair;
  let bob: IdentityKeyPair;

  beforeAll(async () => {
    alice = await generateIdentityKeyPair();
    bob = await generateIdentityKeyPair();
  });

  it("All-zero private key", async () => {
    await expect(
      wrapDEK({
        dek: generateDEK(),
        senderPrivateKey: new Uint8Array(32),
        senderPublicKey: alice.publicKey,
        senderUserId: ALICE_ID,
        recipientPublicKey: bob.publicKey,
        recipientUserId: BOB_ID,
        fileId: 42,
      }),
    ).rejects.toBeInstanceOf(InvalidFormatError);
  });

  it("refuses to unwrap with an all-zero private key", async () => {
    const wrapped = await wrapDEK({
      dek: generateDEK(),
      senderPrivateKey: alice.privateKey,
      senderPublicKey: alice.publicKey,
      senderUserId: ALICE_ID,
      recipientPublicKey: bob.publicKey,
      recipientUserId: BOB_ID,
      fileId: 42,
    });

    await expect(
      unwrapDEK({
        wrapped,
        recipientPrivateKey: new Uint8Array(32),
        recipientUserId: BOB_ID,
        expectedSenderPublicKey: alice.publicKey,
        expectedSenderUserId: ALICE_ID,
        fileId: 42,
      }),
    ).rejects.toBeInstanceOf(InvalidFormatError);
  });
});

const RECOVERY_KEY_ID = "44444444-4444-4444-8444-444444444444";
const OTHER_RECOVERY_KEY_ID = "55555555-5555-4555-8555-555555555555";

describe("File key wrapped for the recovery key without a sender", () => {
  let recovery: IdentityKeyPair;
  let other: IdentityKeyPair;
  let bob: IdentityKeyPair;

  beforeAll(async () => {
    recovery = await generateIdentityKeyPair();
    other = await generateIdentityKeyPair();
    bob = await generateIdentityKeyPair();
  });

  const wrapFor = (dek: Uint8Array, fileId = 42) =>
    wrapDekForRecoveryKey({
      dek,
      makerUserId: ALICE_ID,
      recoveryPublicKey: recovery.publicKey,
      recoveryKeyId: RECOVERY_KEY_ID,
      fileId,
    });

  const openAs = (
    wrapped: string,
    overrides: Partial<{
      recoveryPrivateKey: Uint8Array;
      recoveryKeyId: string;
      fileId: number;
    }> = {},
  ) =>
    unwrapDekWithRecoveryKey({
      wrapped,
      recoveryPrivateKey: recovery.privateKey,
      recoveryKeyId: RECOVERY_KEY_ID,
      fileId: 42,
      ...overrides,
    });

  it("Opened with the recovery key alone", async () => {
    const dek = generateDEK();
    const wrapped = await wrapFor(dek);

    // No key of the maker is passed: the private half of the recovery key is enough.
    expect(await openAs(wrapped)).toEqual(dek);
  });

  // The points of order 1, 2, 4 and 8 of Curve25519 and the values that reduce to them, little endian.
  it.each([
    ["0", "00".repeat(32)],
    ["1", `01${"00".repeat(31)}`],
    ["order 8", "e0eb7a7c3b41b8ae1656e3faf19fc46ada098deb9c32b1fd866205165f49b800"],
    ["order 8, the other", "5f9c95bca3508c24b1d0b1559c83ef5b04445cc4581c8e86d8224eddd09f1157"],
    ["p - 1", `ec${"ff".repeat(30)}7f`],
    ["p", `ed${"ff".repeat(30)}7f`],
    ["p + 1", `ee${"ff".repeat(30)}7f`],
  ])("Public key of low order: %s", async (_name, hex) => {
    const recoveryPublicKey = Uint8Array.from(hex.match(/../g)!, (byte) => parseInt(byte, 16));

    await expect(
      wrapDekForRecoveryKey({
        dek: generateDEK(),
        makerUserId: ALICE_ID,
        recoveryPublicKey,
        recoveryKeyId: RECOVERY_KEY_ID,
        fileId: 42,
      }),
    ).rejects.toThrow();
  });

  it("Wrap offered for another file", async () => {
    const wrapped = await wrapFor(generateDEK(), 42);
    await expect(openAs(wrapped, { fileId: 43 })).rejects.toBeInstanceOf(
      AuthenticationError,
    );
  });

  it("Wrap offered for another recipient id", async () => {
    const wrapped = await wrapFor(generateDEK());
    await expect(
      openAs(wrapped, { recoveryKeyId: OTHER_RECOVERY_KEY_ID }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it("Another private key", async () => {
    const wrapped = await wrapFor(generateDEK());
    await expect(
      openAs(wrapped, { recoveryPrivateKey: other.privateKey }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it("Malformed blob", async () => {
    const bytes = base64ToUint8Array(await wrapFor(generateDEK()));

    await expect(
      openAs(arrayBufferToBase64(bytes.slice(0, 101))),
    ).rejects.toBeInstanceOf(InvalidFormatError);

    const badMagic = bytes.slice();
    badMagic[0] = 0x00;
    await expect(
      openAs(arrayBufferToBase64(badMagic)),
    ).rejects.toBeInstanceOf(InvalidFormatError);

    const badSuite = bytes.slice();
    badSuite[5] = 0x02;
    await expect(
      openAs(arrayBufferToBase64(badSuite)),
    ).rejects.toBeInstanceOf(UnsupportedSuiteError);

    const futureVersion = bytes.slice();
    futureVersion[4] = 0xff;
    await expect(
      openAs(arrayBufferToBase64(futureVersion)),
    ).rejects.toBeInstanceOf(UnsupportedVersionError);
  });

  it("Version 2 blob offered as a recovery-key wrap", async () => {
    const version2 = await wrapDEK({
      dek: generateDEK(),
      senderPrivateKey: bob.privateKey,
      senderPublicKey: bob.publicKey,
      senderUserId: BOB_ID,
      recipientPublicKey: recovery.publicKey,
      recipientUserId: RECOVERY_KEY_ID,
      fileId: 42,
    });
    await expect(openAs(version2)).rejects.toBeInstanceOf(
      UnsupportedVersionError,
    );
  });

  it("Erased private key", async () => {
    const wrapped = await wrapFor(generateDEK());
    await expect(
      openAs(wrapped, { recoveryPrivateKey: new Uint8Array(32) }),
    ).rejects.toBeInstanceOf(InvalidFormatError);
  });

  it("Maker's id altered in a stored wrap", async () => {
    const bytes = base64ToUint8Array(await wrapFor(generateDEK()));
    bytes[6 + 32] ^= 0x01;
    await expect(
      openAs(arrayBufferToBase64(bytes)),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it("File id that is no file id", async () => {
    const wrapped = await wrapFor(generateDEK());
    for (const fileId of [0, -1, 1.5, Number.NaN]) {
      await expect(wrapFor(generateDEK(), fileId)).rejects.toBeInstanceOf(
        InvalidFormatError,
      );
      await expect(openAs(wrapped, { fileId })).rejects.toBeInstanceOf(
        InvalidFormatError,
      );
    }
  });
});

describe("The maker named in a recovery-key wrap is not proof", () => {
  it("Wrap that names another user", async () => {
    const recovery = await generateIdentityKeyPair();
    const dek = generateDEK();
    // Made by anyone who holds the file key, in the name of Carol.
    const wrapped = await wrapDekForRecoveryKey({
      dek,
      makerUserId: CAROL_ID,
      recoveryPublicKey: recovery.publicKey,
      recoveryKeyId: RECOVERY_KEY_ID,
      fileId: 7,
    });

    expect(inspectWrap(wrapped).senderUserId).toBe(CAROL_ID);
    const opened = await unwrapDekWithRecoveryKey({
      wrapped,
      recoveryPrivateKey: recovery.privateKey,
      recoveryKeyId: RECOVERY_KEY_ID,
      fileId: 7,
    });
    // Only the file key comes back: no maker is reported, verified or not.
    expect(opened).toBeInstanceOf(Uint8Array);
    expect(opened).toEqual(dek);
  });
});

// CFRG test-vectors.json, entry mode 0 / kem_id 32 / kdf_id 1 / aead_id 2.
const CFRG_BASE_X25519_AES256 = {
  info: "4f6465206f6e2061204772656369616e2055726e",
  ikmE: "2cd7c601cefb3d42a62b04b7a9041494c06c7843818e0ce28a8f704ae7ab20f9",
  skRm: "497b4502664cfea5d5af0b39934dac72242a74f8480451e1aee7d6a53320333d",
  pkRm: "430f4b9859665145a6b1ba274024487bd66f03a2dd577d7753c68d7d7d00c00c",
  enc: "6c93e09869df3402d7bf231bf540fadd35cd56be14f97178f0954db94b7fc256",
  aad: "436f756e742d30",
  pt: "4265617574792069732074727574682c20747275746820626561757479",
  ct: "e5d84cd531cfb583096e7cfa9641bd3079cf3a91cda813c52deb5f512be9931980a41de125a925cdad859d5b7a",
};

const fromHex = (value: string) =>
  new Uint8Array(value.match(/../g)!.map((byte) => Number.parseInt(byte, 16)));

describe("Base-mode wrap of the suite pinned to the CFRG vector", () => {
  it("kem 32 / kdf 1 / aead 2 / mode 0 seals and opens as published", async () => {
    const v = CFRG_BASE_X25519_AES256;
    const kem = new DhkemX25519HkdfSha256();
    const suite = new CipherSuite({
      kem,
      kdf: new HkdfSha256(),
      aead: new Aes256Gcm(),
    });

    const sender = await suite.createSenderContext({
      recipientPublicKey: await kem.deserializePublicKey(fromHex(v.pkRm)),
      info: fromHex(v.info),
      ekm: await kem.deriveKeyPair(fromHex(v.ikmE)),
    });
    expect(new Uint8Array(sender.enc)).toEqual(fromHex(v.enc));
    const ct = new Uint8Array(
      await sender.seal(fromHex(v.pt), fromHex(v.aad)),
    );
    expect(ct).toEqual(fromHex(v.ct));

    const recipient = await suite.createRecipientContext({
      recipientKey: await kem.deserializePrivateKey(fromHex(v.skRm)),
      enc: fromHex(v.enc),
      info: fromHex(v.info),
    });
    expect(
      new Uint8Array(await recipient.open(fromHex(v.ct), fromHex(v.aad))),
    ).toEqual(fromHex(v.pt));
  });
});
