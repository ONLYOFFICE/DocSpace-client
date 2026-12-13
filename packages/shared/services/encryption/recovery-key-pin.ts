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

// Spec: encryption-core, "The pin of the recovery key is recorded for the user's other devices".

import { unwrapKeyForContext, wrapKeyForContext } from "./hpke";
import { aesGcmDecrypt, aesGcmEncrypt } from "./identity";
import { AES_GCM_IV_SIZE, AES_GCM_TAG_SIZE, type IdentityKeyPair } from "./types";
import {
  arrayBufferToBase64,
  base64ToUint8Array,
  bytesToUuid,
  concatBuffers,
  getRandomBytes,
  readUint32BE,
  uint64BE,
  uuidToBytes,
  zeroBuffer,
} from "./utils";

/** What the user said about the files made before the key: not asked yet, allowed, declined. */
export type RecoveryKeyDecision = "none" | "allowed" | "declined";

/** The recovery key a user trusts, as the user's own pin record holds it. */
export type RecoveryKeyPin = {
  decision: RecoveryKeyDecision;
  /** The first-sight notice was shown for this key. */
  noticeShown: boolean;
  /** Milliseconds since the epoch. */
  writtenAt: number;
  keyId: string;
  /** Base64 of the 32 bytes, as the files settings carry it. */
  publicKey: string;
};

/** The user who seals and opens their own record. */
export type PinOwner = { userId: string; keyPair: IdentityKeyPair };

const RECORD_VERSION = 0x01;
const PIN_LABEL = "docspace-recovery-pin-v1";
const DECISIONS: RecoveryKeyDecision[] = ["none", "allowed", "declined"];
const PUBLIC_KEY_SIZE = 32;
const PIN_KEY_SIZE = 32;

export const PIN_RECORD_SIZE = 59;
const BLOB_SIZE = 102;
export const PIN_VALUE_SIZE =
  BLOB_SIZE + AES_GCM_IV_SIZE + PIN_RECORD_SIZE + AES_GCM_TAG_SIZE;

/** The 59 clear bytes: version, decision, notice mark, time, key id, public key. */
export function encodePinRecord(pin: RecoveryKeyPin): Uint8Array {
  const publicKey = base64ToUint8Array(pin.publicKey);
  if (publicKey.byteLength !== PUBLIC_KEY_SIZE) {
    throw new RangeError("The public key of the recovery key must be 32 bytes");
  }
  return concatBuffers(
    new Uint8Array([
      RECORD_VERSION,
      DECISIONS.indexOf(pin.decision),
      pin.noticeShown ? 0x01 : 0x00,
    ]),
    uint64BE(pin.writtenAt),
    uuidToBytes(pin.keyId),
    publicKey,
  );
}

/** The record of {@link encodePinRecord}, or null for any other bytes. */
export function decodePinRecord(record: Uint8Array): RecoveryKeyPin | null {
  if (record.byteLength !== PIN_RECORD_SIZE || record[0] !== RECORD_VERSION) {
    return null;
  }
  const decision = DECISIONS[record[1]];
  if (!decision || record[2] > 0x01) return null;
  return {
    decision,
    noticeShown: record[2] === 0x01,
    writtenAt: readUint32BE(record, 3) * 0x1_0000_0000 + readUint32BE(record, 7),
    keyId: bytesToUuid(record.slice(11, 27)),
    publicKey: arrayBufferToBase64(record.slice(27, PIN_RECORD_SIZE)),
  };
}

const pinContext = (userId: string) => ({ label: PIN_LABEL, id: userId });

/**
 * Seals the record to the user's own key: a fresh key wrapped to the user as a
 * version 2 blob, and the record encrypted under it with the blob as
 * additional data. Base64 of 189 bytes.
 */
export async function sealRecoveryKeyPin(
  pin: RecoveryKeyPin,
  owner: PinOwner,
): Promise<string> {
  const record = encodePinRecord(pin);
  const pinKey = getRandomBytes(PIN_KEY_SIZE);
  try {
    const blob = await wrapKeyForContext({
      dek: pinKey,
      senderPrivateKey: owner.keyPair.privateKey,
      senderPublicKey: owner.keyPair.publicKey,
      senderUserId: owner.userId,
      recipientPublicKey: owner.keyPair.publicKey,
      recipientUserId: owner.userId,
      context: pinContext(owner.userId),
    });
    const blobBytes = base64ToUint8Array(blob);
    const iv = getRandomBytes(AES_GCM_IV_SIZE);
    const sealed = await aesGcmEncrypt(pinKey, iv, record, blobBytes);
    return arrayBufferToBase64(concatBuffers(blobBytes, iv, sealed));
  } finally {
    zeroBuffer(pinKey);
  }
}

/** The record sealed by {@link sealRecoveryKeyPin} for this user, or null when the value is anything else. */
export async function openRecoveryKeyPin(
  value: string,
  owner: PinOwner,
): Promise<RecoveryKeyPin | null> {
  let pinKey: Uint8Array | null = null;
  try {
    const bytes = base64ToUint8Array(value);
    if (bytes.byteLength !== PIN_VALUE_SIZE) return null;
    const blobBytes = bytes.slice(0, BLOB_SIZE);
    pinKey = await unwrapKeyForContext({
      wrapped: arrayBufferToBase64(blobBytes),
      recipientPrivateKey: owner.keyPair.privateKey,
      recipientUserId: owner.userId,
      expectedSenderPublicKey: owner.keyPair.publicKey,
      expectedSenderUserId: owner.userId,
      context: pinContext(owner.userId),
    });
    const ivEnd = BLOB_SIZE + AES_GCM_IV_SIZE;
    const record = await aesGcmDecrypt(
      pinKey,
      bytes.slice(BLOB_SIZE, ivEnd),
      bytes.slice(ivEnd),
      blobBytes,
    );
    return decodePinRecord(record);
  } catch {
    return null;
  } finally {
    if (pinKey) zeroBuffer(pinKey);
  }
}
