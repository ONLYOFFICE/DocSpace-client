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

// Suite: DHKEM(X25519, HKDF-SHA256) / HKDF-SHA256 / AES-256-GCM.

import { Aes256Gcm, CipherSuite, HkdfSha256 } from "@hpke/core";
import { DhkemX25519HkdfSha256, X25519 } from "@hpke/dhkem-x25519";

import {
  AES_GCM_TAG_SIZE,
  AES_KEY_SIZE_BYTES,
  HPKE_INFO_DEK_WRAP,
  HPKE_INFO_RECOVERY_KEY_WRAP,
  MAGIC_HPKE_WRAP,
  SUITE_X25519_HKDF_AES256GCM,
  USER_ID_BYTES,
  VERSION_HPKE_WRAP,
  VERSION_RECOVERY_KEY_WRAP,
  X25519_PUBLIC_KEY_SIZE,
  X25519_PRIVATE_KEY_SIZE,
} from "./types";
import {
  AuthenticationError,
  InvalidFormatError,
  UnsupportedSuiteError,
  UnsupportedVersionError,
} from "./errors";
import {
  arrayBufferToBase64,
  base64ToUint8Array,
  bytesToUuid,
  concatBuffers,
  uint64BE,
  utf8,
  uuidToBytes,
} from "./utils";

const ENCAPPED_KEY_SIZE = X25519_PUBLIC_KEY_SIZE;
const CIPHERTEXT_SIZE = AES_KEY_SIZE_BYTES + AES_GCM_TAG_SIZE;
const HEADER_SIZE = 4 + 1 + 1; // magic + version + suite
const TOTAL_BLOB_SIZE =
  HEADER_SIZE + ENCAPPED_KEY_SIZE + USER_ID_BYTES + CIPHERTEXT_SIZE;

let suiteSingleton: CipherSuite | null = null;
let x25519Singleton: X25519 | null = null;

function getSuite(): CipherSuite {
  if (!suiteSingleton) {
    suiteSingleton = new CipherSuite({
      kem: new DhkemX25519HkdfSha256(),
      kdf: new HkdfSha256(),
      aead: new Aes256Gcm(),
    });
  }
  return suiteSingleton;
}

function getX25519(): X25519 {
  if (!x25519Singleton) {
    x25519Singleton = new X25519(new HkdfSha256());
  }
  return x25519Singleton;
}

/** What a wrapped key belongs to: a label and the bytes that name the thing. */
type WrapBinding = { label: string; subject: Uint8Array };

const fileBinding = (fileId: number): WrapBinding => ({
  label: HPKE_INFO_DEK_WRAP,
  subject: uint64BE(fileId),
});

/**
 * In place of a file: a label of its own and the id of what the key belongs
 * to, such as an external link, so that a wrap made for one purpose does not
 * open as another.
 */
export type WrapContext = { label: string; id: string };

const contextBinding = (context: WrapContext): WrapBinding => ({
  label: context.label,
  subject: uuidToBytes(context.id),
});

function buildInfo(
  senderUserId: Uint8Array,
  recipientUserId: Uint8Array,
  { label, subject }: WrapBinding,
): Uint8Array {
  if (senderUserId.byteLength !== USER_ID_BYTES) {
    throw new InvalidFormatError(`senderUserId must be ${USER_ID_BYTES} bytes`);
  }
  if (recipientUserId.byteLength !== USER_ID_BYTES) {
    throw new InvalidFormatError(
      `recipientUserId must be ${USER_ID_BYTES} bytes`,
    );
  }
  return concatBuffers(
    utf8(label),
    new Uint8Array([0x01]),
    senderUserId,
    recipientUserId,
    subject,
  );
}

async function importPrivateKeyRaw(raw: Uint8Array): Promise<CryptoKey> {
  if (raw.byteLength !== X25519_PRIVATE_KEY_SIZE) {
    throw new InvalidFormatError(
      `X25519 private key must be ${X25519_PRIVATE_KEY_SIZE} bytes`,
    );
  }
  // @hpke X25519 deserializePrivateKey accepts raw 32 bytes and produces
  // a CryptoKey-compatible object that the suite accepts (whether backed by
  // native WebCrypto or the library's pure-JS fallback).
  const x = getX25519();
  return x.deserializePrivateKey(raw.buffer.slice(
    raw.byteOffset,
    raw.byteOffset + raw.byteLength,
  ) as ArrayBuffer);
}

async function importPublicKeyRaw(raw: Uint8Array): Promise<CryptoKey> {
  if (raw.byteLength !== X25519_PUBLIC_KEY_SIZE) {
    throw new InvalidFormatError(
      `X25519 public key must be ${X25519_PUBLIC_KEY_SIZE} bytes`,
    );
  }
  const x = getX25519();
  return x.deserializePublicKey(raw.buffer.slice(
    raw.byteOffset,
    raw.byteOffset + raw.byteLength,
  ) as ArrayBuffer);
}

export type WrapDekParams = {
  dek: Uint8Array;
  senderPrivateKey: Uint8Array;
  senderPublicKey: Uint8Array;
  senderUserId: string;
  recipientPublicKey: Uint8Array;
  recipientUserId: string;
  /** Server-assigned, must be > 0; bound into HPKE info. */
  fileId: number;
};

/**
 * A private key whose bytes are all zero was wiped by a lock; X25519 still
 * accepts it and would produce a wrap nobody can open.
 * Spec: encryption-core, "Wrapping refuses an erased key"
 */
function assertNotErased(privateKey: Uint8Array) {
  if (privateKey.every((byte) => byte === 0)) {
    throw new InvalidFormatError("private key is erased");
  }
}

export async function wrapDEK(params: WrapDekParams): Promise<string> {
  const { fileId } = params;
  if (!Number.isFinite(fileId) || fileId <= 0) {
    throw new InvalidFormatError(
      "fileId must be a positive integer (server-assigned)",
    );
  }
  return wrapWith(params, fileBinding(fileId));
}

/** Wraps 32 bytes that belong to something other than a file. */
export async function wrapKeyForContext(
  params: Omit<WrapDekParams, "fileId"> & { context: WrapContext },
): Promise<string> {
  return wrapWith(params, contextBinding(params.context));
}

async function wrapWith(
  params: Omit<WrapDekParams, "fileId">,
  binding: WrapBinding,
): Promise<string> {
  const {
    dek,
    senderPrivateKey,
    senderPublicKey,
    senderUserId,
    recipientPublicKey,
    recipientUserId,
  } = params;

  assertDekSize(dek);
  assertNotErased(senderPrivateKey);

  const senderIdBytes = uuidToBytes(senderUserId);
  const recipientIdBytes = uuidToBytes(recipientUserId);
  const info = buildInfo(senderIdBytes, recipientIdBytes, binding);

  const senderPriv = await importPrivateKeyRaw(senderPrivateKey);
  const senderPub = await importPublicKeyRaw(senderPublicKey);
  const recipientPub = await importPublicKeyRaw(recipientPublicKey);

  // HPKE-Auth mode: senderKey provided.
  return sealBlob(VERSION_HPKE_WRAP, senderIdBytes, dek, {
    senderKey: { privateKey: senderPriv, publicKey: senderPub },
    recipientPublicKey: recipientPub,
    info: info as BufferSource,
  });
}

function assertDekSize(dek: Uint8Array) {
  if (dek.byteLength !== AES_KEY_SIZE_BYTES) {
    throw new InvalidFormatError(
      `DEK must be ${AES_KEY_SIZE_BYTES} bytes`,
    );
  }
}

async function sealBlob(
  version: number,
  senderIdBytes: Uint8Array,
  dek: Uint8Array,
  senderParams: Parameters<CipherSuite["createSenderContext"]>[0],
): Promise<string> {
  const sender = await getSuite().createSenderContext(senderParams);

  const ciphertext = new Uint8Array(
    await sender.seal(dek as BufferSource),
  );
  if (ciphertext.byteLength !== CIPHERTEXT_SIZE) {
    throw new InvalidFormatError(
      `unexpected HPKE ciphertext size: ${ciphertext.byteLength}`,
    );
  }

  const enc = new Uint8Array(sender.enc);
  if (enc.byteLength !== ENCAPPED_KEY_SIZE) {
    throw new InvalidFormatError(
      `unexpected encapped key size: ${enc.byteLength}`,
    );
  }

  const blob = concatBuffers(
    MAGIC_HPKE_WRAP,
    new Uint8Array([version, SUITE_X25519_HKDF_AES256GCM]),
    enc,
    senderIdBytes,
    ciphertext,
  );
  if (blob.byteLength !== TOTAL_BLOB_SIZE) {
    throw new InvalidFormatError(
      `unexpected wrap blob size: ${blob.byteLength}, expected ${TOTAL_BLOB_SIZE}`,
    );
  }
  return arrayBufferToBase64(blob);
}

export type UnwrapDekParams = {
  wrapped: string;
  recipientPrivateKey: Uint8Array;
  recipientUserId: string;
  expectedSenderPublicKey: Uint8Array;
  expectedSenderUserId: string;
  fileId: number;
};

export async function unwrapDEK(
  params: UnwrapDekParams,
): Promise<Uint8Array> {
  return unwrapWith(params, fileBinding(params.fileId));
}

/** Opens a wrap made by `wrapKeyForContext` under the same context. */
export async function unwrapKeyForContext(
  params: Omit<UnwrapDekParams, "fileId"> & { context: WrapContext },
): Promise<Uint8Array> {
  return unwrapWith(params, contextBinding(params.context));
}

async function unwrapWith(
  params: Omit<UnwrapDekParams, "fileId">,
  binding: WrapBinding,
): Promise<Uint8Array> {
  assertNotErased(params.recipientPrivateKey);
  const { enc, senderIdInBlob, ciphertext } = parseBlob(
    params.wrapped,
    VERSION_HPKE_WRAP,
  );

  const expectedSenderIdBytes = uuidToBytes(params.expectedSenderUserId);
  if (!constantTimeEqual(senderIdInBlob, expectedSenderIdBytes)) {
    throw new AuthenticationError(
      `senderUserId mismatch: blob=${bytesToUuid(senderIdInBlob)} expected=${params.expectedSenderUserId}`,
    );
  }

  const recipientIdBytes = uuidToBytes(params.recipientUserId);
  const info = buildInfo(senderIdInBlob, recipientIdBytes, binding);

  const recipientPriv = await importPrivateKeyRaw(params.recipientPrivateKey);
  const senderPub = await importPublicKeyRaw(params.expectedSenderPublicKey);

  return openBlob(ciphertext, {
    recipientKey: recipientPriv,
    enc: toArrayBuffer(enc),
    senderPublicKey: senderPub,
    info: info as BufferSource,
  });
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
}

/** Size, magic, version and suite, in this order, before any decryption. */
function parseBlob(wrapped: string, expectedVersion: number) {
  const buf = base64ToUint8Array(wrapped);
  if (buf.byteLength !== TOTAL_BLOB_SIZE) {
    throw new InvalidFormatError(
      `wrap blob has wrong size: ${buf.byteLength}, expected ${TOTAL_BLOB_SIZE}`,
    );
  }
  for (let i = 0; i < MAGIC_HPKE_WRAP.length; i++) {
    if (buf[i] !== MAGIC_HPKE_WRAP[i]) {
      throw new InvalidFormatError("wrap blob: invalid magic");
    }
  }
  const version = buf[4];
  if (version !== expectedVersion) {
    throw new UnsupportedVersionError(version, expectedVersion);
  }
  const suite = buf[5];
  if (suite !== SUITE_X25519_HKDF_AES256GCM) {
    throw new UnsupportedSuiteError(suite);
  }

  let cur = HEADER_SIZE;
  const enc = buf.slice(cur, cur + ENCAPPED_KEY_SIZE);
  cur += ENCAPPED_KEY_SIZE;
  const senderIdInBlob = buf.slice(cur, cur + USER_ID_BYTES);
  cur += USER_ID_BYTES;
  const ciphertext = buf.slice(cur, cur + CIPHERTEXT_SIZE);
  return { enc, senderIdInBlob, ciphertext };
}

async function openBlob(
  ciphertext: Uint8Array,
  recipientParams: Parameters<CipherSuite["createRecipientContext"]>[0],
): Promise<Uint8Array> {
  let recipient: Awaited<ReturnType<CipherSuite["createRecipientContext"]>>;
  try {
    recipient = await getSuite().createRecipientContext(recipientParams);
  } catch (e) {
    throw new AuthenticationError(
      `HPKE setup failed: ${e instanceof Error ? e.message : "unknown"}`,
    );
  }

  let plaintext: ArrayBuffer;
  try {
    plaintext = await recipient.open(ciphertext as BufferSource);
  } catch {
    throw new AuthenticationError("HPKE open failed (auth or AAD mismatch)");
  }

  const dek = new Uint8Array(plaintext);
  if (dek.byteLength !== AES_KEY_SIZE_BYTES) {
    throw new InvalidFormatError(
      `unwrapped DEK has wrong size: ${dek.byteLength}`,
    );
  }
  return dek;
}

// Spec: encryption-core, "File key wrapped for the recovery key without a sender"
function recoveryKeyFileBinding(fileId: number): WrapBinding {
  if (!Number.isInteger(fileId) || fileId <= 0) {
    throw new InvalidFormatError(
      "fileId must be a positive integer (server-assigned)",
    );
  }
  return { label: HPKE_INFO_RECOVERY_KEY_WRAP, subject: uint64BE(fileId) };
}

export type WrapDekForRecoveryKeyParams = {
  dek: Uint8Array;
  /** The user who makes the wrap; bound into it, yet no proof of who made it. */
  makerUserId: string;
  recoveryPublicKey: Uint8Array;
  recoveryKeyId: string;
  fileId: number;
};

/** A version 3 wrap: HPKE base mode, opened by the recovery key alone. */
export async function wrapDekForRecoveryKey(
  params: WrapDekForRecoveryKeyParams,
): Promise<string> {
  const binding = recoveryKeyFileBinding(params.fileId);
  assertDekSize(params.dek);

  const makerIdBytes = uuidToBytes(params.makerUserId);
  const info = buildInfo(
    makerIdBytes,
    uuidToBytes(params.recoveryKeyId),
    binding,
  );
  const recipientPub = await importPublicKeyRaw(params.recoveryPublicKey);

  return sealBlob(VERSION_RECOVERY_KEY_WRAP, makerIdBytes, params.dek, {
    recipientPublicKey: recipientPub,
    info: info as BufferSource,
  });
}

export type UnwrapDekWithRecoveryKeyParams = {
  wrapped: string;
  recoveryPrivateKey: Uint8Array;
  recoveryKeyId: string;
  fileId: number;
};

/** Opens a version 3 wrap; the maker's id is taken from the blob unchecked. */
export async function unwrapDekWithRecoveryKey(
  params: UnwrapDekWithRecoveryKeyParams,
): Promise<Uint8Array> {
  const binding = recoveryKeyFileBinding(params.fileId);
  assertNotErased(params.recoveryPrivateKey);
  const { enc, senderIdInBlob, ciphertext } = parseBlob(
    params.wrapped,
    VERSION_RECOVERY_KEY_WRAP,
  );

  const info = buildInfo(
    senderIdInBlob,
    uuidToBytes(params.recoveryKeyId),
    binding,
  );
  const recipientPriv = await importPrivateKeyRaw(params.recoveryPrivateKey);

  return openBlob(ciphertext, {
    recipientKey: recipientPriv,
    enc: toArrayBuffer(enc),
    info: info as BufferSource,
  });
}

export function inspectWrap(wrappedBase64: string): {
  version: number;
  suite: number;
  senderUserId: string;
} {
  const buf = base64ToUint8Array(wrappedBase64);
  if (buf.byteLength !== TOTAL_BLOB_SIZE) {
    throw new InvalidFormatError("wrap blob has wrong size");
  }
  for (let i = 0; i < MAGIC_HPKE_WRAP.length; i++) {
    if (buf[i] !== MAGIC_HPKE_WRAP[i]) {
      throw new InvalidFormatError("wrap blob: invalid magic");
    }
  }
  const senderId = buf.slice(
    HEADER_SIZE + ENCAPPED_KEY_SIZE,
    HEADER_SIZE + ENCAPPED_KEY_SIZE + USER_ID_BYTES,
  );
  return {
    version: buf[4],
    suite: buf[5],
    senderUserId: bytesToUuid(senderId),
  };
}

/**
 * `inspectWrap` for the openers of version 2 wraps (members, links, link
 * secrets): a blob of another version is refused before any lookup or decryption.
 */
export function inspectVersion2Wrap(
  wrappedBase64: string,
): ReturnType<typeof inspectWrap> {
  const inspection = inspectWrap(wrappedBase64);
  if (inspection.version !== VERSION_HPKE_WRAP) {
    throw new UnsupportedVersionError(inspection.version, VERSION_HPKE_WRAP);
  }
  return inspection;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < a.byteLength; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}
