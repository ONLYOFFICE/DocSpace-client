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
// module, and stays out of lib-entry.ts.

import { DhkemX25519HkdfSha256 } from "@hpke/dhkem-x25519";
import { expand, extract } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";

import { CryptoError } from "./errors";
import { wipeDek } from "./file-keys";
import { checkFileKey, type HeaderCheck, headerNameOf } from "./header-check";
import { unwrapDekWithRecoveryKey, wrapDekForRecoveryKey } from "./hpke";
import { mnemonicToEntropy } from "./recovery";
import type { PublishedRecoveryKey } from "./recovery-key";
import { InvalidRecoverySecretError } from "./recovery-key-errors";
import {
  type RoomMemberPublicKey,
  wrapDekForRecipients,
} from "./room-file-access";
import type { IdentityKeyPair, ServerAccessKeyDto } from "./types";
import { base64ToUint8Array, utf8 } from "./utils";

/** Scheme version 1, named in its label; a new scheme means a new key. */
const RECOVERY_KEY_INFO = "docspace-recovery-key-v1";

/**
 * The key pair the words derive, handed to `use` and zeroed when it returns:
 * the entropy, the HKDF output and both forms of the private key, whatever
 * the outcome. The words are checked first.
 * Spec: encryption-core, "The recovery key pair is derived from the secret alone"
 */
async function withRecoveryKeyPair<T>(
  words: string,
  use: (pair: IdentityKeyPair) => T | Promise<T>,
): Promise<T> {
  const entropy = await mnemonicToEntropy(words);
  if (!entropy) throw new InvalidRecoverySecretError();

  let prk: Uint8Array | null = null;
  let ikm: Uint8Array | null = null;
  let privateKey: CryptoKey | null = null;
  let privateBytes: Uint8Array | null = null;
  try {
    // HKDF in its two steps, so that the pseudorandom key can be zeroed too.
    prk = extract(sha256, entropy, new Uint8Array(0));
    ikm = expand(sha256, prk, utf8(RECOVERY_KEY_INFO), 32);
    const kem = new DhkemX25519HkdfSha256();
    const pair = await kem.deriveKeyPair(ikm);
    privateKey = pair.privateKey;
    privateBytes = new Uint8Array(await kem.serializePrivateKey(privateKey));
    return await use({
      publicKey: new Uint8Array(await kem.serializePublicKey(pair.publicKey)),
      privateKey: privateBytes,
    });
  } finally {
    entropy.fill(0);
    prk?.fill(0);
    ikm?.fill(0);
    privateBytes?.fill(0);
    // The library keeps the raw scalar in `key`; a native CryptoKey is out of reach.
    const raw = (privateKey as { key?: unknown } | null)?.key;
    if (raw instanceof Uint8Array) raw.fill(0);
  }
}

/** The public key the words derive; the private half is zeroed. */
export const deriveRecoveryPublicKey = (words: string) =>
  withRecoveryKeyPair(words, (pair) => pair.publicKey);

/** The words derive a key other than the published one. */
export class RecoverySessionKeyMismatchError extends CryptoError {
  constructor() {
    super("The words belong to another key", "RECOVERY_SESSION_KEY_MISMATCH");
    this.name = "RecoverySessionKeyMismatchError";
  }
}

/** The session was closed, or a recipient could not be given the file key. */
export class RecoverySessionError extends CryptoError {
  constructor(message: string) {
    super(message, "RECOVERY_SESSION");
    this.name = "RecoverySessionError";
  }
}

export type RecoverySession = {
  readonly keyId: string;
  readonly isOpen: boolean;
  onClose: (listener: () => void) => () => void;
  /**
   * Wraps the file key of a stored entry for the recipients, after its
   * comparison with the header of the file: a bad entry gives no wraps.
   */
  issue: (params: {
    fileId: number;
    wrapped: string;
    header: Uint8Array | undefined;
    recipients: RoomMemberPublicKey[];
  }) => Promise<{ check: HeaderCheck; entries: ServerAccessKeyDto[] }>;
  /** Whether a stored entry opens the name in its file's header; the holder learns nothing else. */
  check: (params: {
    fileId: number;
    wrapped: string;
    header: Uint8Array;
  }) => Promise<HeaderCheck>;
  /**
   * Wraps the file key of a stored entry for the current recovery key, after
   * the same comparison as in `issue`: a bad entry gives no wrap.
   */
  carry: (params: {
    fileId: number;
    wrapped: string;
    header: Uint8Array;
    currentKey: PublishedRecoveryKey;
    makerUserId: string;
  }) => Promise<{ check: HeaderCheck; wrapped: string | null }>;
  close: () => void;
};

const sameBytes = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((byte, i) => byte === b[i]);

/**
 * One recovery of one user: holds the private half of the published key in
 * its closure and gives no way to read it.
 * Spec: encryption-core, "The private half of the recovery key is held by one recovery session"
 */
export async function openRecoverySession(
  words: string,
  published: PublishedRecoveryKey,
): Promise<RecoverySession> {
  const publicKey = base64ToUint8Array(published.publicKey);
  const privateKey = await withRecoveryKeyPair(words, (pair) => {
    if (!sameBytes(pair.publicKey, publicKey))
      throw new RecoverySessionKeyMismatchError();
    return pair.privateKey.slice();
  });

  let open = true;
  const listeners = new Set<() => void>();

  const close = () => {
    if (!open) return;
    open = false;
    privateKey.fill(0);
    globalThis.removeEventListener?.("pagehide", close);
    for (const listener of Array.from(listeners)) listener();
    listeners.clear();
  };
  globalThis.addEventListener?.("pagehide", close);

  return {
    keyId: published.id,
    get isOpen() {
      return open;
    },
    onClose: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    issue: async ({ fileId, wrapped, header, recipients }) => {
      if (!open) throw new RecoverySessionError("The recovery session is closed");
      const dek = await unwrapDekWithRecoveryKey({
        fileId,
        wrapped,
        recoveryKeyId: published.id,
        recoveryPrivateKey: privateKey,
      });
      try {
        const check = await checkFileKey(dek, headerNameOf(header));
        if (check === "bad") return { check, entries: [] };
        const entries = await wrapDekForRecipients({
          dek,
          senderIdentity: { publicKey, privateKey },
          senderUserId: published.id,
          recipients,
          fileId,
        });
        if (entries.length < recipients.length)
          throw new RecoverySessionError("A recipient was not given the file key");
        return { check, entries };
      } finally {
        wipeDek(dek);
      }
    },
    // Spec: encryption-core, "Stored entries of the recovery key are checked against the files"
    check: async ({ fileId, wrapped, header }) => {
      if (!open) throw new RecoverySessionError("The recovery session is closed");
      const name = headerNameOf(header);
      if (!name) return "unchecked";
      let dek: Uint8Array;
      try {
        dek = await unwrapDekWithRecoveryKey({
          fileId,
          wrapped,
          recoveryKeyId: published.id,
          recoveryPrivateKey: privateKey,
        });
      } catch {
        return "bad";
      }
      try {
        return await checkFileKey(dek, name);
      } finally {
        wipeDek(dek);
      }
    },
    // Spec: encryption-core, "An entry of the former key is compared with its file before it is carried over"
    carry: async ({ fileId, wrapped, header, currentKey, makerUserId }) => {
      if (!open) throw new RecoverySessionError("The recovery session is closed");
      let dek: Uint8Array;
      try {
        dek = await unwrapDekWithRecoveryKey({
          fileId,
          wrapped,
          recoveryKeyId: published.id,
          recoveryPrivateKey: privateKey,
        });
      } catch {
        // Closing zeroes the key under a running read: that says nothing of the entry.
        if (!open)
          throw new RecoverySessionError("The recovery session is closed");
        return { check: "bad", wrapped: null };
      }
      try {
        const check = await checkFileKey(dek, headerNameOf(header));
        if (check === "bad") return { check, wrapped: null };
        if (!open)
          throw new RecoverySessionError("The recovery session is closed");
        return {
          check,
          wrapped: await wrapDekForRecoveryKey({
            dek,
            makerUserId,
            recoveryPublicKey: base64ToUint8Array(currentKey.publicKey),
            recoveryKeyId: currentKey.id,
            fileId,
          }),
        };
      } finally {
        wipeDek(dek);
      }
    },
    close,
  };
}
