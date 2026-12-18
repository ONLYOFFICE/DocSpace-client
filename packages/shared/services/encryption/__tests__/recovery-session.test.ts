import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { DhkemX25519HkdfSha256 } from "@hpke/dhkem-x25519";

const derived = { privateKeys: [] as Uint8Array[] };
const serialize = DhkemX25519HkdfSha256.prototype.serializePrivateKey;
vi.spyOn(DhkemX25519HkdfSha256.prototype, "serializePrivateKey").mockImplementation(
  async function (this: DhkemX25519HkdfSha256, key: CryptoKey) {
    const buffer = await serialize.call(this, key);
    derived.privateKeys.push(new Uint8Array(buffer));
    return buffer;
  },
);

import { generateIdentityKeyPair } from "../identity";
import { unwrapDEK, wrapDekForRecoveryKey } from "../hpke";
import {
  openRecoverySession,
  RecoverySessionError,
  RecoverySessionKeyMismatchError,
} from "../recovery-session";
import { arrayBufferToBase64 } from "../utils";

const fromHex = (value: string) =>
  new Uint8Array(value.match(/../g)!.map((byte) => Number.parseInt(byte, 16)));

// The 0x7f entry of trezor/python-mnemonic vectors.json; design.md of stage 1, decision 3, records its public key.
const KEY_WORDS =
  "legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth useful legal winner thank year wave sausage worth title";
const OTHER_WORDS =
  "letter advice cage absurd amount doctor acoustic avoid letter advice cage absurd amount doctor acoustic avoid letter advice cage absurd amount doctor acoustic bless";
const PUBLIC_KEY = fromHex(
  "71b695224c645ca02105db6fb8d1e382b2fc0c12763c0909366045f432e5e314",
);
const KEY_ID = "44444444-4444-4444-8444-444444444444";
const PUBLISHED = { id: KEY_ID, publicKey: arrayBufferToBase64(PUBLIC_KEY) };
const MAKER_ID = "22222222-2222-4222-8222-222222222222";
const USER_ID = "11111111-1111-4111-8111-111111111111";
const FILE_ID = 501;

const wrappedFor = async (dek: Uint8Array, fileId = FILE_ID) =>
  wrapDekForRecoveryKey({
    dek,
    makerUserId: MAKER_ID,
    recoveryPublicKey: PUBLIC_KEY,
    recoveryKeyId: KEY_ID,
    fileId,
  });

const recipient = async () => {
  const pair = await generateIdentityKeyPair();
  return {
    pair,
    key: { userId: USER_ID, publicKey: arrayBufferToBase64(pair.publicKey) },
  };
};

const isZero = (bytes: Uint8Array) => bytes.every((byte) => byte === 0);

describe("The private half of the recovery key is held by one recovery session", () => {
  it("Words of another key", async () => {
    derived.privateKeys.length = 0;

    await expect(openRecoverySession(OTHER_WORDS, PUBLISHED)).rejects.toBeInstanceOf(
      RecoverySessionKeyMismatchError,
    );
    expect(derived.privateKeys).toHaveLength(1);
    expect(isZero(derived.privateKeys[0])).toBe(true);
  });

  it("Stopped", async () => {
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const onClose = vi.fn();
    session.onClose(onClose);
    const { key } = await recipient();

    session.close();

    expect(session.isOpen).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    await expect(
      session.issue({
        fileId: FILE_ID,
        wrapped: await wrappedFor(new Uint8Array(32).fill(7)),
        recipients: [key],
      }),
    ).rejects.toBeInstanceOf(RecoverySessionError);
  });

  it("Recovery ended", async () => {
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const dek = new Uint8Array(32).fill(9);
    const { pair, key } = await recipient();

    const [entry] = await session.issue({
      fileId: FILE_ID,
      wrapped: await wrappedFor(dek),
      recipients: [key],
    });
    session.close();

    expect(entry.userId).toBe(USER_ID);
    expect(
      await unwrapDEK({
        wrapped: entry.privateKeyEnc,
        recipientPrivateKey: pair.privateKey,
        recipientUserId: USER_ID,
        expectedSenderPublicKey: PUBLIC_KEY,
        expectedSenderUserId: KEY_ID,
        fileId: FILE_ID,
      }),
    ).toEqual(dek);
    expect(session.isOpen).toBe(false);
  });

  it("Page closed", async () => {
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);

    window.dispatchEvent(new Event("pagehide"));

    expect(session.isOpen).toBe(false);
  });

  it("Next user", async () => {
    const first = await openRecoverySession(KEY_WORDS, PUBLISHED);
    first.close();
    const second = await openRecoverySession(KEY_WORDS, PUBLISHED);

    expect(second.isOpen).toBe(true);
    expect(first.isOpen).toBe(false);
    second.close();
  });
});

describe("The recovery private key lives for one operation", () => {
  it("Recovery of one user", async () => {
    derived.privateKeys.length = 0;
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const { key } = await recipient();
    for (const fileId of [FILE_ID, FILE_ID + 1]) {
      await session.issue({
        fileId,
        wrapped: await wrappedFor(new Uint8Array(32).fill(3), fileId),
        recipients: [key],
      });
    }

    expect(derived.privateKeys).toHaveLength(1);
    session.close();
  });

  it("zeroes the derivation and the held key", async () => {
    derived.privateKeys.length = 0;
    const held: Uint8Array[] = [];
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    expect(isZero(derived.privateKeys[0])).toBe(true);
    const fill = vi.spyOn(Uint8Array.prototype, "fill");

    session.close();

    for (const call of fill.mock.contexts) {
      if (call instanceof Uint8Array && call.length === 32) held.push(call);
    }
    fill.mockRestore();
    expect(held).toHaveLength(1);
    expect(isZero(held[0])).toBe(true);
  });

  it("holds no key bytes in a property", async () => {
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const values = Object.getOwnPropertyNames(session).map(
      (name) => (session as unknown as Record<string, unknown>)[name],
    );

    expect(values.some((value) => value instanceof Uint8Array)).toBe(false);
    expect(Object.keys(session).sort()).toEqual(
      ["close", "isOpen", "issue", "keyId", "onClose"].sort(),
    );
    session.close();
  });

  it("Personal key cache", () => {
    for (const module of ["secret-storage", "device-unlock-store", "passkey-unlock"]) {
      const source = readFileSync(resolve(__dirname, `../${module}.ts`), "utf8");
      const imports = Array.from(source.matchAll(/from\s+"([^"]+)"/g), (m) => m[1]);

      expect(imports.filter((path) => path.includes("recovery-session"))).toEqual([]);
    }
  });

  it("imports none of the secret storage, the device unlock store and the passkey module", () => {
    const source = readFileSync(resolve(__dirname, "../recovery-session.ts"), "utf8");
    const imports = Array.from(source.matchAll(/from\s+"([^"]+)"/g), (m) => m[1]);

    expect(imports.length).toBeGreaterThan(0);
    for (const banned of ["secret-storage", "device-unlock-store", "passkey"]) {
      expect(imports.filter((path) => path.includes(banned))).toEqual([]);
    }
  });
});
