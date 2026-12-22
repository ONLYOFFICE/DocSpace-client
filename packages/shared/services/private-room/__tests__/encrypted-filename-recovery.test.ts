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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  recoverEncryptedFilenames,
  type RecoveryCandidate,
} from "../encrypted-filename-recovery";
import {
  getCachedEncryptedFilename,
  rememberEncryptedFilename,
  clearEncryptedFilenameCache,
  isClosedEntryFile,
  isReplacedKeyFile,
} from "../../encryption/filename-cache";
import { KeyReplacedError } from "../../encryption/errors";
import { EntryNotOpenedError } from "../../encryption/room-file-access";
import { OrganizationKeyNotTrustedError } from "../../encryption/recovery-key-sender";
import { reportPotentialGhostState } from "../../encryption/ghost-state-notifier";
import type { IdentityKeyPair } from "../../encryption/types";

vi.mock("../../encryption/file-keys", () => ({
  wipeDek: vi.fn(),
}));
vi.mock("../../encryption/room-file-access", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  unwrapDekForCurrentUser: vi.fn(),
}));
vi.mock("../../encryption/ghost-state-notifier", () => ({
  reportPotentialGhostState: vi.fn(),
}));
vi.mock("../../encryption/streaming-encryption", () => ({
  parseDSE3Header: vi.fn(),
  decryptFileNameRaw: vi.fn(),
}));
vi.mock("../../../api/files", () => ({
  getFileEncryptionAccess: vi.fn(),
}));
vi.mock("../../../api/privacy", () => ({
  getRoomEncryptionKeys: vi.fn(),
  getFilePublicKeys: vi.fn(),
}));
const portal = vi.hoisted(() => ({ hasRecoveryKey: false }));
vi.mock("../../../context/recovery-key", () => ({
  hasActiveRecoveryKey: () => portal.hasRecoveryKey,
}));

import { wipeDek } from "../../encryption/file-keys";
import { getFileEncryptionAccess } from "../../../api/files";
import { getFilePublicKeys, getRoomEncryptionKeys } from "../../../api/privacy";
import { unwrapDekForCurrentUser } from "../../encryption/room-file-access";
import {
  decryptFileNameRaw,
  parseDSE3Header,
} from "../../encryption/streaming-encryption";

const identity: IdentityKeyPair = {
  publicKey: new Uint8Array(32),
  privateKey: new Uint8Array(32),
} as IdentityKeyPair;

const makeCandidates = (ids: number[]): RecoveryCandidate[] =>
  ids.map((id) => ({ id, viewUrl: `https://files/${id}/view` }));

const okHeaderBytes = (size = 64) =>
  // TS lib.dom rejects Uint8Array<ArrayBufferLike> as BodyInit on some lib
  // versions; Response accepts it at runtime.
  new Response(new Uint8Array(size) as unknown as BodyInit, { status: 206 });

const ROOM_ID = 42;

const happyMocks = () => {
  vi.mocked(parseDSE3Header).mockImplementation(() => ({
    encryptedName: new Uint8Array([1, 2, 3]),
    fileNonce: new Uint8Array(12),
  // biome-ignore lint/suspicious/noExplicitAny: test mock
  }) as any);
  vi.mocked(getFileEncryptionAccess).mockResolvedValue({
    fileKeys: [{ userId: "u1" }],
    userKeys: [],
  // biome-ignore lint/suspicious/noExplicitAny: test mock
  } as any);
  vi.mocked(getRoomEncryptionKeys).mockResolvedValue([
    {
      id: "k1",
      userId: "u1",
      publicKey: "pk-u1",
      privateKeyEnc: "",
      // biome-ignore lint/suspicious/noExplicitAny: test mock
    } as any,
  ]);
  vi.mocked(unwrapDekForCurrentUser).mockResolvedValue(new Uint8Array(32));
  vi.mocked(decryptFileNameRaw).mockResolvedValue("real-name.docx");
};

describe("encryptedFilenameRecovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    clearEncryptedFilenameCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns immediately when candidates is empty (no fetch)", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await recoverEncryptedFilenames([], "u1", identity, ROOM_ID);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("skips files whose name is already in the cache (no fetch)", async () => {
    rememberEncryptedFilename(7, "already-known.docx");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    await recoverEncryptedFilenames(makeCandidates([7]), "u1", identity, ROOM_ID);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(getCachedEncryptedFilename(7)).toBe("already-known.docx");
  });

  it("writes the decrypted name to the cache on the happy path", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(okHeaderBytes()),
    );
    happyMocks();

    await recoverEncryptedFilenames(makeCandidates([42]), "u1", identity, ROOM_ID);

    expect(getCachedEncryptedFilename(42)).toBe("real-name.docx");
    expect(wipeDek).toHaveBeenCalledTimes(1);
  });

  it("sends a Range request for the first HEADER_FETCH_BYTES", async () => {
    const fetchSpy = vi.fn().mockResolvedValue(okHeaderBytes());
    vi.stubGlobal("fetch", fetchSpy);
    happyMocks();

    await recoverEncryptedFilenames(makeCandidates([1]), "u1", identity, ROOM_ID);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [, init] = fetchSpy.mock.calls[0];
    expect(init).toBeDefined();
    expect(init.headers.Range).toBe("bytes=0-4095");
  });

  it("swallows fetch failures (no rejection, no cache write)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));

    await expect(
      recoverEncryptedFilenames(makeCandidates([1]), "u1", identity, ROOM_ID),
    ).resolves.toBeUndefined();
    expect(getCachedEncryptedFilename(1)).toBeNull();
    expect(unwrapDekForCurrentUser).not.toHaveBeenCalled();
    expect(wipeDek).not.toHaveBeenCalled();
  });

  it("swallows non-ok HTTP responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 416 })),
    );
    await expect(
      recoverEncryptedFilenames(makeCandidates([1]), "u1", identity, ROOM_ID),
    ).resolves.toBeUndefined();
    expect(getCachedEncryptedFilename(1)).toBeNull();
  });

  it("swallows parseDSE3Header throws (header tampered / not DSE3)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(okHeaderBytes()));
    vi.mocked(parseDSE3Header).mockImplementation(() => {
      throw new Error("bad magic");
    });

    await expect(
      recoverEncryptedFilenames(makeCandidates([1]), "u1", identity, ROOM_ID),
    ).resolves.toBeUndefined();
    expect(getCachedEncryptedFilename(1)).toBeNull();
    expect(wipeDek).not.toHaveBeenCalled();
  });

  it("skips files whose header has no encryptedName (plaintext fallback)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(okHeaderBytes()));
    vi.mocked(parseDSE3Header).mockImplementation(() => ({
      encryptedName: null,
      fileNonce: new Uint8Array(12),
    // biome-ignore lint/suspicious/noExplicitAny: test mock
    }) as any);

    await recoverEncryptedFilenames(makeCandidates([1]), "u1", identity, ROOM_ID);

    expect(getCachedEncryptedFilename(1)).toBeNull();
    expect(unwrapDekForCurrentUser).not.toHaveBeenCalled();
    expect(wipeDek).not.toHaveBeenCalled();
  });

  it("returns early when getFileEncryptionAccess returns no fileKeys (no unwrap, no wipe)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(okHeaderBytes()));
    happyMocks();
    vi.mocked(getFileEncryptionAccess).mockResolvedValue({
      fileKeys: [],
      userKeys: [],
    // biome-ignore lint/suspicious/noExplicitAny: test mock
    } as any);

    await recoverEncryptedFilenames(makeCandidates([1]), "u1", identity, ROOM_ID);

    expect(unwrapDekForCurrentUser).not.toHaveBeenCalled();
    expect(wipeDek).not.toHaveBeenCalled();
  });

  describe("A private room names the files wrapped for a key the user no longer holds", () => {
    // The unwrap gives the verdict: it fails for these files with the error of a replaced key.
    const replacedFor = (ids: number[]) =>
      vi.mocked(unwrapDekForCurrentUser).mockImplementation((async ({
        fileId,
      }: {
        fileId: number;
      }) => {
        if (ids.includes(fileId)) throw new KeyReplacedError();
        return new Uint8Array(32);
      // biome-ignore lint/suspicious/noExplicitAny: test mock
      }) as any);

    it("Mixed room", async () => {
      vi.stubGlobal("fetch", vi.fn(async () => okHeaderBytes()));
      happyMocks();
      replacedFor([1, 2]);

      await recoverEncryptedFilenames(
        makeCandidates([1, 2, 3]),
        "u1",
        identity,
        ROOM_ID,
      );

      expect([1, 2, 3].map(isReplacedKeyFile)).toEqual([true, true, false]);
      expect(getCachedEncryptedFilename(3)).toBe("real-name.docx");
      expect(reportPotentialGhostState).not.toHaveBeenCalled();
    });

    it("a file already found is not read again", async () => {
      const fetchSpy = vi.fn(async () => okHeaderBytes());
      vi.stubGlobal("fetch", fetchSpy);
      happyMocks();
      replacedFor([1]);

      await recoverEncryptedFilenames(makeCandidates([1]), "u1", identity, ROOM_ID);
      await recoverEncryptedFilenames(makeCandidates([1]), "u1", identity, ROOM_ID);

      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    it("Key locked: the found files are forgotten with the names", async () => {
      vi.stubGlobal("fetch", vi.fn(async () => okHeaderBytes()));
      happyMocks();
      replacedFor([1]);
      await recoverEncryptedFilenames(makeCandidates([1]), "u1", identity, ROOM_ID);

      clearEncryptedFilenameCache();

      expect(isReplacedKeyFile(1)).toBe(false);
    });
  });

  describe("A user asks for access to a file again: which files it is offered for", () => {
    const recover = () =>
      recoverEncryptedFilenames(makeCandidates([1]), "u1", identity, ROOM_ID);

    beforeEach(() => {
      portal.hasRecoveryKey = true;
      vi.stubGlobal("fetch", vi.fn(async () => okHeaderBytes()));
      happyMocks();
      vi.mocked(getFilePublicKeys).mockResolvedValue([]);
      vi.mocked(unwrapDekForCurrentUser).mockRejectedValue(new EntryNotOpenedError());
    });
    afterEach(() => {
      portal.hasRecoveryKey = false;
    });

    it("the own entry opens with no key known for its sender", async () => {
      await recover();

      expect(isClosedEntryFile(1)).toBe(true);
      expect(isReplacedKeyFile(1)).toBe(false);
    });

    it("the own entry issued by the organization stays closed on this device", async () => {
      vi.mocked(unwrapDekForCurrentUser).mockRejectedValue(
        new OrganizationKeyNotTrustedError(true),
      );
      await recover();

      expect(isClosedEntryFile(1)).toBe(true);
    });

    it("not for a recovery key the user has not confirmed", async () => {
      vi.mocked(unwrapDekForCurrentUser).mockRejectedValue(
        new OrganizationKeyNotTrustedError(),
      );
      await recover();

      expect(isClosedEntryFile(1)).toBe(false);
    });

    it("not when a key listed for the file opens the entry", async () => {
      vi.mocked(unwrapDekForCurrentUser)
        .mockRejectedValueOnce(new EntryNotOpenedError())
        .mockResolvedValueOnce(new Uint8Array(32));
      await recover();

      expect(isClosedEntryFile(1)).toBe(false);
      expect(getCachedEncryptedFilename(1)).toBe("real-name.docx");
    });

    it("not while the keys listed for the file could not be read", async () => {
      vi.mocked(getFilePublicKeys).mockRejectedValue(new Error("network"));
      await recover();

      expect(isClosedEntryFile(1)).toBe(false);
    });

    it("a portal without a recovery key sends no further request", async () => {
      portal.hasRecoveryKey = false;
      await recover();

      expect(getFilePublicKeys).not.toHaveBeenCalled();
      expect(getRoomEncryptionKeys).toHaveBeenCalledTimes(1);
      expect(isClosedEntryFile(1)).toBe(false);
    });

    it("Personal key locked: the marks go with the names", async () => {
      await recover();
      clearEncryptedFilenameCache();

      expect(isClosedEntryFile(1)).toBe(false);
    });
  });

  it("swallows unwrap throws AFTER getFileEncryptionAccess succeeded", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(okHeaderBytes()));
    happyMocks();
    vi.mocked(unwrapDekForCurrentUser).mockRejectedValue(
      new Error("no access"),
    );

    await expect(
      recoverEncryptedFilenames(makeCandidates([1]), "u1", identity, ROOM_ID),
    ).resolves.toBeUndefined();
    expect(getCachedEncryptedFilename(1)).toBeNull();
    expect(wipeDek).not.toHaveBeenCalled();
  });

  it("swallows decryptFileNameRaw throws but still wipes the DEK", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(okHeaderBytes()));
    happyMocks();
    vi.mocked(decryptFileNameRaw).mockRejectedValue(
      new Error("auth tag mismatch"),
    );

    await expect(
      recoverEncryptedFilenames(makeCandidates([1]), "u1", identity, ROOM_ID),
    ).resolves.toBeUndefined();
    expect(getCachedEncryptedFilename(1)).toBeNull();
    expect(wipeDek).toHaveBeenCalledTimes(1);
  });

  it("caps in-flight fetches at MAX_PARALLEL=5", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    let totalStarted = 0;
    const releases: Array<() => void> = [];

    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => {
        inFlight += 1;
        totalStarted += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        return new Promise((resolve) => {
          releases.push(() => {
            inFlight -= 1;
            resolve(okHeaderBytes());
          });
        });
      }),
    );
    vi.mocked(parseDSE3Header).mockImplementation(() => ({
      encryptedName: null,
      fileNonce: new Uint8Array(12),
    // biome-ignore lint/suspicious/noExplicitAny: test mock
    }) as any);
    vi.mocked(getRoomEncryptionKeys).mockResolvedValue([
      {
        id: "k1",
        userId: "u1",
        publicKey: "pk-u1",
        privateKeyEnc: "",
        // biome-ignore lint/suspicious/noExplicitAny: test mock
      } as any,
    ]);

    const ids = Array.from({ length: 12 }, (_, i) => i + 1);
    const done = recoverEncryptedFilenames(
      makeCandidates(ids),
      "u1",
      identity,
      ROOM_ID,
    );

    for (let i = 0; i < 4; i++) await Promise.resolve();

    expect(inFlight).toBe(5);
    expect(maxInFlight).toBe(5);
    expect(totalStarted).toBe(5);

    while (releases.length > 0) {
      const r = releases.shift()!;
      r();
      await Promise.resolve();
      await Promise.resolve();
      expect(maxInFlight).toBe(5);
    }
    await done;

    expect(totalStarted).toBe(12);
    expect(maxInFlight).toBe(5);
  });
});
