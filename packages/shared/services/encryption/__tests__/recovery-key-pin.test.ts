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

import { describe, expect, it } from "vitest";

import { inspectWrap } from "../hpke";
import { generateIdentityKeyPair } from "../identity";
import {
  decodePinRecord,
  encodePinRecord,
  openRecoveryKeyPin,
  PIN_RECORD_SIZE,
  PIN_VALUE_SIZE,
  type PinOwner,
  type RecoveryKeyPin,
  type RecoveryKeyDecision,
  type RecoveryKeyOrigin,
  sealPinRecordBytes,
  sealRecoveryKeyPin,
} from "../recovery-key-pin";
import { arrayBufferToBase64, base64ToUint8Array } from "../utils";

const ALICE_ID = "11111111-1111-4111-8111-111111111111";
const BOB_ID = "22222222-2222-4222-8222-222222222222";
const KEY_ID = "0123abcd-4567-489a-8bcd-ef0123456789";

const owner = async (userId: string): Promise<PinOwner> => ({
  userId,
  keyPair: await generateIdentityKeyPair(),
});

const pinOf = (
  decision: RecoveryKeyDecision = "none",
  origin: RecoveryKeyOrigin = "first-seen",
): RecoveryKeyPin => ({
  decision,
  noticeShown: true,
  origin,
  writtenAt: 1_797_170_000_123,
  keyId: KEY_ID,
  publicKey: arrayBufferToBase64(
    Uint8Array.from({ length: 32 }, (_, i) => i + 1),
  ),
});

const withByte = (value: string, index: number) => {
  const bytes = base64ToUint8Array(value);
  bytes[index] ^= 0x01;
  return arrayBufferToBase64(bytes);
};

describe("recovery-key pin record", () => {
  it.each(
    (["none", "allowed", "declined"] as const).flatMap((decision) =>
      (["first-seen", "confirmed"] as const).map(
        (origin) => [decision, origin] as const,
      ),
    ),
  )("opens the record sealed with the decision %s and the origin %s", async (decision, origin) => {
    const alice = await owner(ALICE_ID);
    const value = await sealRecoveryKeyPin(pinOf(decision, origin), alice);

    expect(await openRecoveryKeyPin(value, alice)).toEqual(
      pinOf(decision, origin),
    );
  });

  it("seals no record of a public key that is not 32 bytes", async () => {
    const alice = await owner(ALICE_ID);
    for (const size of [31, 33]) {
      const publicKey = arrayBufferToBase64(new Uint8Array(size));
      expect(() => sealRecoveryKeyPin({ ...pinOf(), publicKey }, alice)).toThrow(RangeError);
    }
  });

  it("keeps the notice mark apart from the decision", async () => {
    const alice = await owner(ALICE_ID);
    const pin = { ...pinOf("allowed"), noticeShown: false };

    expect(
      await openRecoveryKeyPin(await sealRecoveryKeyPin(pin, alice), alice),
    ).toEqual(pin);
  });

  it("lays out the 61 bytes of the record and the 191 of the value", async () => {
    const record = encodePinRecord({ ...pinOf("declined", "confirmed"), noticeShown: true });

    expect(PIN_RECORD_SIZE).toBe(61);
    expect(record).toHaveLength(61);
    expect(record[0]).toBe(0x02);
    expect(record[1]).toBe(0x02);
    expect(record[2]).toBe(0x01);
    expect(record[3]).toBe(0x02);
    expect(record[4]).toBe(0x00);
    expect(Array.from(record.slice(5, 13))).toEqual([
      0x00, 0x00, 0x01, 0xa2, 0x6f, 0xad, 0xf0, 0xfb,
    ]);
    expect(Array.from(record.slice(13, 29))).toEqual([
      0x01, 0x23, 0xab, 0xcd, 0x45, 0x67, 0x48, 0x9a, 0x8b, 0xcd, 0xef, 0x01,
      0x23, 0x45, 0x67, 0x89,
    ]);
    expect(Array.from(record.slice(29))).toEqual(
      Array.from({ length: 32 }, (_, i) => i + 1),
    );
    expect(encodePinRecord(pinOf("none"))[1]).toBe(0x00);
    expect(encodePinRecord(pinOf("allowed"))[1]).toBe(0x01);
    expect(encodePinRecord(pinOf("none", "first-seen"))[3]).toBe(0x01);
    expect(
      encodePinRecord({ ...pinOf(), noticeShown: false })[2],
    ).toBe(0x00);

    const value = await sealRecoveryKeyPin(pinOf(), await owner(ALICE_ID));
    expect(PIN_VALUE_SIZE).toBe(191);
    expect(base64ToUint8Array(value)).toHaveLength(191);
    expect(value).toHaveLength(256);
  });

  it("does not read the reserved byte", () => {
    const record = encodePinRecord(pinOf("allowed", "confirmed"));
    record[4] = 0xff;

    expect(decodePinRecord(record)).toEqual(pinOf("allowed", "confirmed"));
  });

  it("seals the key of the record as a version 2 blob", async () => {
    const value = await sealRecoveryKeyPin(pinOf(), await owner(ALICE_ID));
    const blob = base64ToUint8Array(value).slice(0, 102);

    expect(inspectWrap(arrayBufferToBase64(blob))).toMatchObject({
      version: 2,
      senderUserId: ALICE_ID,
    });
  });

  it("opens nothing but an intact value sealed by the same user", async () => {
    const alice = await owner(ALICE_ID);
    const bob = await owner(BOB_ID);
    const value = await sealRecoveryKeyPin(pinOf("allowed"), alice);
    const bytes = base64ToUint8Array(value);

    const others = [
      // another user's record, and Alice's opened by Bob
      await sealRecoveryKeyPin(pinOf("allowed"), bob),
      // truncated and extended
      arrayBufferToBase64(bytes.slice(0, 190)),
      arrayBufferToBase64(Uint8Array.from([...Array.from(bytes), 0])),
      // one byte changed in the blob, the IV and the ciphertext
      withByte(value, 60),
      withByte(value, 105),
      withByte(value, 150),
      "",
      "not base64!",
    ];
    for (const other of others) {
      expect(await openRecoveryKeyPin(other, alice)).toBeNull();
    }
    expect(await openRecoveryKeyPin(value, bob)).toBeNull();
    expect(await openRecoveryKeyPin(value, alice)).toEqual(pinOf("allowed"));
  });

  it("reads a record of an unknown version or with an unknown field value as no record", () => {
    const record = encodePinRecord(pinOf());
    const changed = (index: number, byte: number) => {
      const copy = record.slice();
      copy[index] = byte;
      return copy;
    };

    expect(decodePinRecord(record)).toEqual(pinOf());
    expect(decodePinRecord(changed(0, 0x03))).toBeNull();
    expect(decodePinRecord(changed(0, 0x01))).toBeNull();
    expect(decodePinRecord(changed(1, 0x03))).toBeNull();
    expect(decodePinRecord(changed(2, 0x02))).toBeNull();
    expect(decodePinRecord(record.slice(0, 60))).toBeNull();
  });
});

/** The 59 clear bytes of version 1, as builds before the origin wrote them. */
const encodeVersion1 = (pin: RecoveryKeyPin) => {
  const v2 = encodePinRecord(pin);
  return Uint8Array.from([0x01, v2[1], v2[2], ...Array.from(v2.slice(5))]);
};

describe("A pin record says how the recovery key came to be trusted", () => {
  it("Record of the earlier format", async () => {
    const alice = await owner(ALICE_ID);
    const pin = { ...pinOf("declined", "confirmed"), noticeShown: false };
    const value = await sealPinRecordBytes(encodeVersion1(pin), alice);

    expect(base64ToUint8Array(value)).toHaveLength(189);
    expect(await openRecoveryKeyPin(value, alice)).toEqual({
      ...pin,
      origin: "first-seen",
    });
  });

  it("Origin that is neither value", async () => {
    const alice = await owner(ALICE_ID);
    for (const byte of [0x00, 0x03, 0xff]) {
      const record = encodePinRecord(pinOf("allowed"));
      record[3] = byte;

      expect(decodePinRecord(record)).toBeNull();
      expect(
        await openRecoveryKeyPin(await sealPinRecordBytes(record, alice), alice),
      ).toBeNull();
    }
  });

  it("opens no value whose length does not match the version of its record", async () => {
    const alice = await owner(ALICE_ID);
    const v2 = encodePinRecord(pinOf("allowed"));
    // A version 2 record cut to the 59 bytes of version 1: a value of 189 bytes.
    const shortV2 = await sealPinRecordBytes(v2.slice(0, 59), alice);
    // A version 1 record padded to 61 bytes: a value of 191 bytes.
    const longV1 = await sealPinRecordBytes(
      Uint8Array.from([...Array.from(encodeVersion1(pinOf("allowed"))), 0, 0]),
      alice,
    );

    expect(base64ToUint8Array(shortV2)).toHaveLength(189);
    expect(base64ToUint8Array(longV1)).toHaveLength(191);
    expect(await openRecoveryKeyPin(shortV2, alice)).toBeNull();
    expect(await openRecoveryKeyPin(longV1, alice)).toBeNull();
  });
});

describe("Only the public half of the recovery key leaves the browser", () => {
  it("Pin record", async () => {
    const alice = await owner(ALICE_ID);
    const recoveryKey = await generateIdentityKeyPair();
    const pin = {
      ...pinOf("allowed"),
      publicKey: arrayBufferToBase64(recoveryKey.publicKey),
    };

    const record = encodePinRecord(pin);
    const opened = await openRecoveryKeyPin(
      await sealRecoveryKeyPin(pin, alice),
      alice,
    );

    // Version, decision, notice, origin, reserved, time and id, then the public key: no room for more.
    expect(Array.from(record.slice(29))).toEqual(
      Array.from(recoveryKey.publicKey),
    );
    expect(arrayBufferToBase64(record)).not.toContain(
      arrayBufferToBase64(recoveryKey.privateKey).slice(0, 16),
    );
    expect(Object.keys(opened!).sort()).toEqual([
      "decision",
      "keyId",
      "noticeShown",
      "origin",
      "publicKey",
      "writtenAt",
    ]);
  });
});
