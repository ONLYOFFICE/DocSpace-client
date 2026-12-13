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

import { getSettingsFiles } from "../../api/files";
import {
  createRecoveryKey as sendRecoveryKey,
  replaceRecoveryKey as sendReplacement,
} from "../../api/privacy";
import { getPublicKeyFingerprint } from "./identity";
import {
  generateRecoveryMnemonic,
  mnemonicToEntropy,
  normalizeMnemonic,
} from "./recovery";
import {
  InvalidRecoverySecretError,
  PortalHasAnotherRecoveryKeyError,
  RecoveryKeyNotConfirmedError,
} from "./recovery-key-errors";
import {
  arrayBufferToBase64,
  base64ToUint8Array,
  getRandomBytes,
  utf8,
} from "./utils";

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

/** A recovery key made by `generateRecoveryKey`, before it is registered. */
export type RecoveryKeyDraft = Readonly<{
  words: string;
  fingerprint: string;
  /** The positions, from 0, whose words are typed back to confirm. */
  positions: readonly number[];
}>;

const WORDS_TO_CONFIRM = 4;

// What the module keeps of every key it issued: callers cannot forge or alter it.
const issued = new WeakMap<
  RecoveryKeyDraft,
  { publicKey: string; expected: string[]; confirmed: boolean }
>();

const pickPositions = (count: number, of: number) => {
  const positions: number[] = [];
  for (const byte of Array.from(getRandomBytes(32))) {
    const position = byte % of;
    if (!positions.includes(position)) positions.push(position);
    if (positions.length === count) break;
  }
  // Only with random bytes that repeat, as a test may feed: take the next free.
  for (let position = 0; positions.length < count; position++) {
    if (!positions.includes(position)) positions.push(position);
  }
  return positions.sort((a, b) => a - b);
};

/**
 * Step 1 of 3: new words and the public key they derive; the private half is
 * erased here. Takes no words: a key is never made from words a caller supplies.
 * Spec: encryption-core, "A recovery key is registered only after its words are confirmed"
 */
export async function generateRecoveryKey(): Promise<RecoveryKeyDraft> {
  const words = await generateRecoveryMnemonic();
  const publicKey = arrayBufferToBase64(await deriveRecoveryPublicKey(words));
  const list = words.split(" ");
  const positions = pickPositions(WORDS_TO_CONFIRM, list.length);
  const draft: RecoveryKeyDraft = Object.freeze({
    words,
    fingerprint: await getPublicKeyFingerprint(publicKey),
    positions: Object.freeze(positions),
  });
  issued.set(draft, {
    publicKey,
    expected: positions.map((position) => list[position]),
    confirmed: false,
  });
  return draft;
}

/** Step 2 of 3: the words typed for `draft.positions`, in their order. */
export function confirmRecoveryWords(
  draft: RecoveryKeyDraft,
  typed: readonly string[],
): boolean {
  const entry = issued.get(draft);
  if (!entry) return false;
  entry.confirmed =
    typed.length === entry.expected.length &&
    entry.expected.every((word, i) => normalizeMnemonic(typed[i]) === word);
  return entry.confirmed;
}

const statusOf = (error: unknown) =>
  (error as { response?: { status?: number } } | null)?.response?.status;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// When a read finds no key yet: 2, 5 and 10 seconds after the first, then
// every 30 seconds, for five minutes, as the files settings store waits.
const SETTINGS_REREAD_AT = [2000, 5000, 10000];
const SETTINGS_REREAD_EVERY = 30000;
const SETTINGS_REREAD_FOR = 300000;

/** The id under which the settings carry `publicKey`; null when they carry none. */
async function idInSettings(publicKey: string): Promise<string | null> {
  const held = (await getSettingsFiles())?.recoveryKey;
  if (!held) return null;
  if (held.publicKey !== publicKey) throw new PortalHasAnotherRecoveryKeyError();
  return held.id;
}

/**
 * Step 3 of 3: sends the public key of a confirmed key and returns the id the
 * server issued. An answer that never arrives is settled from the files
 * settings; a repeated request answered 409 reads them with pauses, since
 * another instance of the server may not show the key yet.
 * Spec: encryption-core, "A registration whose answer is lost is settled from the files settings"
 */
export async function registerRecoveryKey(
  draft: RecoveryKeyDraft,
): Promise<{ id: string; fingerprint: string }> {
  const entry = issued.get(draft);
  if (!entry?.confirmed) throw new RecoveryKeyNotConfirmedError();
  const { publicKey } = entry;

  let lost: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { id } = await sendRecoveryKey(publicKey);
      return { id, fingerprint: draft.fingerprint };
    } catch (error) {
      const status = statusOf(error);
      if (status === 409 && attempt > 0) {
        const startedAt = Date.now();
        for (let read = 0; ; read++) {
          const id = await idInSettings(publicKey);
          if (id) return { id, fingerprint: draft.fingerprint };
          const at =
            read < SETTINGS_REREAD_AT.length
              ? SETTINGS_REREAD_AT[read]
              : SETTINGS_REREAD_AT[SETTINGS_REREAD_AT.length - 1] +
                SETTINGS_REREAD_EVERY * (read - SETTINGS_REREAD_AT.length + 1);
          if (at > SETTINGS_REREAD_FOR) throw error;
          await pause(Math.max(0, startedAt + at - Date.now()));
        }
      }
      if (status !== undefined) throw error;
      lost = error;
      const id = await idInSettings(publicKey);
      if (id) return { id, fingerprint: draft.fingerprint };
    }
  }
  throw lost;
}

/**
 * Replaces the published key, which no file is wrapped for yet, with a key
 * the module issued and whose words were confirmed. An answer that never
 * arrives is followed by the same request: the server answers a public key
 * the portal already has with that key, whichever call stored it.
 */
export async function replaceRecoveryKey(
  draft: RecoveryKeyDraft,
): Promise<{ id: string; fingerprint: string }> {
  const entry = issued.get(draft);
  if (!entry?.confirmed) throw new RecoveryKeyNotConfirmedError();

  let lost: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { id } = await sendReplacement(entry.publicKey);
      return { id, fingerprint: draft.fingerprint };
    } catch (error) {
      if (statusOf(error) !== undefined) throw error;
      lost = error;
    }
  }
  throw lost;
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
