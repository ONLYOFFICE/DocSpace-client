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

vi.mock("../file-keys", async (io) => {
  const actual = (await io()) as typeof import("../file-keys");
  return { ...actual, wipeDek: vi.fn(actual.wipeDek) };
});

import { encryptFile, generateDEK, wipeDek } from "../file-keys";
import { generateIdentityKeyPair } from "../identity";
import {
  inspectWrap,
  unwrapDEK,
  unwrapDekWithRecoveryKey,
  wrapDekForRecoveryKey,
} from "../hpke";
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

const HEADER_BYTES = 4096;
/** The first bytes of a file the library encrypted, as the server gives them. */
const headerOf = async (dek: Uint8Array, fileName?: string) => {
  const { encryptedBlob } = await encryptFile(new Uint8Array(64).fill(1), {
    dek: dek.slice(),
    fileName,
  });
  return new Uint8Array(await encryptedBlob.slice(0, HEADER_BYTES).arrayBuffer());
};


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
        header: undefined,
        recipients: [key],
      }),
    ).rejects.toBeInstanceOf(RecoverySessionError);
  });

  it("Recovery ended", async () => {
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const dek = new Uint8Array(32).fill(9);
    const { pair, key } = await recipient();

    const { check, entries: [entry] } = await session.issue({
      fileId: FILE_ID,
      wrapped: await wrappedFor(dek),
      header: await headerOf(dek, "report.docx"),
      recipients: [key],
    });
    session.close();

    expect(check).toBe("good");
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

  it("Entry with the key of another file is not issued", async () => {
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const { key } = await recipient();

    const issued = await session.issue({
      fileId: FILE_ID,
      wrapped: await wrappedFor(generateDEK()),
      header: await headerOf(generateDEK(), "report.docx"),
      recipients: [key],
    });

    expect(issued).toEqual({ check: "bad", entries: [] });
    session.close();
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
        header: undefined,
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
      ["carry", "check", "close", "isOpen", "issue", "keyId", "onClose"].sort(),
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

describe("Stored entries of the recovery key are checked against the files", () => {
  const wipedKeys = () =>
    vi.mocked(wipeDek).mock.calls.map(([key]) => key as Uint8Array);

  it("Entry made with the key", async () => {
    const dek = generateDEK();
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);

    const result = await session.check({
      fileId: FILE_ID,
      wrapped: await wrappedFor(dek),
      header: await headerOf(dek, "report.docx"),
    });

    expect(result).toBe("good");
    session.close();
  });

  it("Entry with another file key", async () => {
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);

    const result = await session.check({
      fileId: FILE_ID,
      wrapped: await wrappedFor(generateDEK()),
      header: await headerOf(generateDEK(), "report.docx"),
    });

    expect(result).toBe("bad");
    session.close();
  });

  it("Entry that does not open", async () => {
    const dek = generateDEK();
    const other = await generateIdentityKeyPair();
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const wrapped = await wrapDekForRecoveryKey({
      dek,
      makerUserId: MAKER_ID,
      recoveryPublicKey: other.publicKey,
      recoveryKeyId: KEY_ID,
      fileId: FILE_ID,
    });

    expect(
      await session.check({ fileId: FILE_ID, wrapped, header: await headerOf(dek, "a.docx") }),
    ).toBe("bad");
    expect(
      await session.check({
        fileId: FILE_ID + 1,
        wrapped: await wrappedFor(dek),
        header: await headerOf(dek, "a.docx"),
      }),
    ).toBe("bad");
    session.close();
  });

  it("Header without a name", async () => {
    const dek = generateDEK();
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);

    const result = await session.check({
      fileId: FILE_ID,
      wrapped: await wrappedFor(dek),
      header: await headerOf(dek),
    });

    expect(result).toBe("unchecked");
    session.close();
  });

  it("Name that does not fit", async () => {
    const dek = generateDEK();
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const header = await headerOf(dek, `${"n".repeat(4100)}.docx`);

    const result = await session.check({
      fileId: FILE_ID,
      wrapped: await wrappedFor(dek),
      header,
    });

    expect(header.byteLength).toBe(HEADER_BYTES);
    expect(result).toBe("unchecked");
    session.close();
  });

  it("Bytes that are no header", async () => {
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);

    const result = await session.check({
      fileId: FILE_ID,
      wrapped: await wrappedFor(generateDEK()),
      header: new Uint8Array(HEADER_BYTES).fill(9),
    });

    expect(result).toBe("unchecked");
    session.close();
  });

  it("Nothing kept of the files", async () => {
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const good = generateDEK();
    vi.mocked(wipeDek).mockClear();

    const outcomes = [
      await session.check({
        fileId: FILE_ID,
        wrapped: await wrappedFor(good),
        header: await headerOf(good, "kept.docx"),
      }),
      await session.check({
        fileId: FILE_ID,
        wrapped: await wrappedFor(generateDEK()),
        header: await headerOf(generateDEK(), "kept.docx"),
      }),
    ];

    expect(outcomes).toEqual(["good", "bad"]);
    const wiped = wipedKeys().filter((key) => key.byteLength === 32);
    expect(wiped.length).toBeGreaterThanOrEqual(2);
    for (const key of wiped) expect(isZero(key)).toBe(true);
    session.close();
  });
});

describe("The private half of the recovery key is held by one recovery session: the check", () => {
  it("Entry checked", async () => {
    const dek = generateDEK();
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);

    const result = await session.check({
      fileId: FILE_ID,
      wrapped: await wrappedFor(dek),
      header: await headerOf(dek, "secret name.docx"),
    });

    expect(["good", "bad", "unchecked"]).toContain(result);
    expect(JSON.stringify(result)).not.toContain("secret");
    session.close();
  });

  it("throws after the session is closed", async () => {
    const dek = generateDEK();
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    session.close();

    await expect(
      session.check({
        fileId: FILE_ID,
        wrapped: await wrappedFor(dek),
        header: await headerOf(dek, "a.docx"),
      }),
    ).rejects.toBeInstanceOf(RecoverySessionError);
  });
});

describe("An entry of the former key is compared with its file before it is carried over", () => {
  const CURRENT_ID = "55555555-5555-4555-8555-555555555555";
  const ADMIN_ID = "33333333-3333-4333-8333-333333333333";

  const currentKey = async () => {
    const pair = await generateIdentityKeyPair();
    return {
      pair,
      published: { id: CURRENT_ID, publicKey: arrayBufferToBase64(pair.publicKey) },
    };
  };

  it("Files carried over", async () => {
    const dek = generateDEK();
    const { pair, published } = await currentKey();
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const source = await wrappedFor(dek);
    const header = await headerOf(dek, "report.docx");
    vi.mocked(wipeDek).mockClear();

    const { check, wrapped } = await session.carry({
      fileId: FILE_ID,
      wrapped: source,
      header,
      currentKey: published,
      makerUserId: ADMIN_ID,
    });

    expect(check).toBe("good");
    expect(inspectWrap(wrapped!)).toMatchObject({ version: 3, senderUserId: ADMIN_ID });
    expect(
      await unwrapDekWithRecoveryKey({
        fileId: FILE_ID,
        wrapped: wrapped!,
        recoveryKeyId: CURRENT_ID,
        recoveryPrivateKey: pair.privateKey,
      }),
    ).toEqual(dek);
    const wiped = vi.mocked(wipeDek).mock.calls.map(([key]) => key as Uint8Array);
    expect(wiped).toHaveLength(1);
    expect(isZero(wiped[0])).toBe(true);
    session.close();
  });

  it("Entry with the key of another file", async () => {
    const { published } = await currentKey();
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);

    expect(
      await session.carry({
        fileId: FILE_ID,
        wrapped: await wrappedFor(generateDEK()),
        header: await headerOf(generateDEK(), "report.docx"),
        currentKey: published,
        makerUserId: ADMIN_ID,
      }),
    ).toEqual({ check: "bad", wrapped: null });
    session.close();
  });

  it("Entry that does not open", async () => {
    const dek = generateDEK();
    const { published } = await currentKey();
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);

    expect(
      await session.carry({
        fileId: FILE_ID + 1,
        wrapped: await wrappedFor(dek),
        header: await headerOf(dek, "report.docx"),
        currentKey: published,
        makerUserId: ADMIN_ID,
      }),
    ).toEqual({ check: "bad", wrapped: null });
    session.close();
  });

  it("Header without a name", async () => {
    const dek = generateDEK();
    const { pair, published } = await currentKey();
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);

    const { check, wrapped } = await session.carry({
      fileId: FILE_ID,
      wrapped: await wrappedFor(dek),
      header: await headerOf(dek),
      currentKey: published,
      makerUserId: ADMIN_ID,
    });

    expect(check).toBe("unchecked");
    expect(
      await unwrapDekWithRecoveryKey({
        fileId: FILE_ID,
        wrapped: wrapped!,
        recoveryKeyId: CURRENT_ID,
        recoveryPrivateKey: pair.privateKey,
      }),
    ).toEqual(dek);
    session.close();
  });

  it("Stopped", async () => {
    const dek = generateDEK();
    const { published } = await currentKey();
    const session = await openRecoverySession(KEY_WORDS, PUBLISHED);
    const params = {
      fileId: FILE_ID,
      wrapped: await wrappedFor(dek),
      header: await headerOf(dek, "report.docx"),
      currentKey: published,
      makerUserId: ADMIN_ID,
    };

    const running = session.carry(params);
    session.close();

    // An entry read while the session closes is not a bad one.
    await expect(running).rejects.toBeInstanceOf(RecoverySessionError);
    await expect(session.carry(params)).rejects.toBeInstanceOf(RecoverySessionError);
  });
});
