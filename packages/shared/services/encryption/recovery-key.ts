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

// Must not import the secret storage, the device unlock store or the passkey
// module: nothing of the recovery key may reach them.

import { DhkemX25519HkdfSha256 } from "@hpke/dhkem-x25519";
import { expand, extract } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";

import { createRecoveryKey as registerRecoveryKey } from "../../api/privacy";
import { getPublicKeyFingerprint } from "./identity";
import { generateRecoveryMnemonic, mnemonicToEntropy } from "./recovery";
import { InvalidRecoverySecretError } from "./recovery-key-errors";
import { arrayBufferToBase64, base64ToUint8Array, utf8 } from "./utils";

/** Scheme version 1, named in its label; a new scheme means a new key. */
const RECOVERY_KEY_INFO = "docspace-recovery-key-v1";

/**
 * The public key the words derive. The words are checked first; the entropy,
 * the HKDF output and the private key are zeroed whatever the outcome.
 * Spec: encryption-core, "The recovery key pair is derived from the secret alone"
 */
async function deriveRecoveryPublicKey(
  words: string,
): Promise<Uint8Array> {
  const entropy = await mnemonicToEntropy(words);
  if (!entropy) throw new InvalidRecoverySecretError();

  let prk: Uint8Array | null = null;
  let ikm: Uint8Array | null = null;
  let privateKey: CryptoKey | null = null;
  try {
    // HKDF in its two steps, so that the pseudorandom key can be zeroed too.
    prk = extract(sha256, entropy, new Uint8Array(0));
    ikm = expand(sha256, prk, utf8(RECOVERY_KEY_INFO), 32);
    const kem = new DhkemX25519HkdfSha256();
    const pair = await kem.deriveKeyPair(ikm);
    privateKey = pair.privateKey;
    return new Uint8Array(await kem.serializePublicKey(pair.publicKey));
  } finally {
    entropy.fill(0);
    prk?.fill(0);
    ikm?.fill(0);
    // The library keeps the raw scalar in `key`; a native CryptoKey is out of reach.
    const raw = (privateKey as { key?: unknown } | null)?.key;
    if (raw instanceof Uint8Array) raw.fill(0);
  }
}

/**
 * Creates the recovery key of the portal: new words, and only the public key
 * they derive sent to the server. Returns the words, the id the server issued
 * and the fingerprint once. Takes no words: a key is never made from words a
 * caller supplies.
 * Spec: encryption-core, "Only the public half of the recovery key leaves the browser"
 */
export async function createRecoveryKey(): Promise<{
  words: string;
  id: string;
  fingerprint: string;
}> {
  const words = await generateRecoveryMnemonic();
  const publicKey = arrayBufferToBase64(await deriveRecoveryPublicKey(words));
  const { id } = await registerRecoveryKey(publicKey);
  return { words, id, fingerprint: await getPublicKeyFingerprint(publicKey) };
}

/** The recovery key the portal publishes, as the files settings give it. */
export type PublishedRecoveryKey = { id: string; publicKey: string };

export type RecoverySecretCheck =
  | { result: "match" | "otherKey"; keyId: string; fingerprint: string }
  | { result: "invalidWords" | "noKey" };

/**
 * Checks typed words against the published recovery key by comparing public
 * keys. Sends nothing; a match proves the words, not any wrap.
 * Spec: encryption-core, "The recovery secret can be checked against the published key"
 */
export async function checkRecoverySecret(
  words: string,
  published: PublishedRecoveryKey | null | undefined,
): Promise<RecoverySecretCheck> {
  if (!published) return { result: "noKey" };

  let derived: Uint8Array;
  try {
    derived = await deriveRecoveryPublicKey(words);
  } catch (error) {
    if (error instanceof InvalidRecoverySecretError) {
      return { result: "invalidWords" };
    }
    throw error;
  }
  const expected = base64ToUint8Array(published.publicKey);
  const same =
    derived.length === expected.length &&
    derived.every((byte, i) => byte === expected[i]);
  return {
    result: same ? "match" : "otherKey",
    keyId: published.id,
    fingerprint: await getPublicKeyFingerprint(published.publicKey),
  };
}
