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

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TUser } from "@docspace/shared/api/people/types";
import { EDITOR_CONTRACT_VERSION } from "@docspace/shared/services/encryption/types";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";
import {
  encryptFileNameRaw,
  writeDSE3Header,
} from "@docspace/shared/services/encryption/streaming-encryption";
import {
  getCachedEncryptedFilename,
  rememberEncryptedFilename,
} from "@docspace/shared/services/encryption/filename-cache";
import { DSE3_FILE_NONCE_SIZE } from "@docspace/shared/services/encryption/types";

import type { IInitialConfig } from "@/types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const { USER_ID, FILE_ID, DEK, encryptionContext, keysLoad } = vi.hoisted(() => {
  const userId = "11111111-1111-1111-1111-111111111111";
  return {
    USER_ID: userId,
    FILE_ID: 7,
    DEK: new Uint8Array(32).fill(7),
    // One object for the whole run: the hook re-runs its effect whenever
    // requireIdentity changes identity.
    encryptionContext: {
      hasConfiguredKey: true,
      requireIdentity: (async () => ({ userId })) as () => Promise<unknown>,
    },
    keysLoad: {
      ready: true,
      failed: false,
      reload: () => {},
      loaded: null as null | { cryptoEngineId?: string; date?: string }[],
    },
  };
});

vi.mock("@docspace/shared/api/files", () => ({
  getFileEncryptionAccess: vi.fn(async () => ({
    fileKeys: [{ userId: USER_ID, publicKeyId: "pk-1", privateKeyEnc: "x" }],
  })),
}));

vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryptionOptional: () => encryptionContext,
}));

vi.mock("@docspace/shared/services/encryption/room-file-access", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  unwrapDekForCurrentUser: vi.fn(async () => Uint8Array.from(DEK)),
}));

vi.mock("@docspace/shared/services/encryption/file-keys", () => ({
  wipeDek: vi.fn(),
}));

vi.mock("@docspace/shared/services/private-room/room-member-keys", () => ({
  loadFileSenderKeysSafe: vi.fn(async () => []),
}));

const visitor = vi.hoisted(() => ({
  openVisitorLink: vi.fn(),
  readVisitorFileDek: vi.fn(),
}));
const validatePublicRoomKey = vi.hoisted(() => vi.fn());

vi.mock("@docspace/shared/api/rooms", () => ({ validatePublicRoomKey }));

const getFilePublicKeys = vi.hoisted(() => vi.fn());

vi.mock("@docspace/shared/api/privacy", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getFilePublicKeys,
}));

vi.mock(
  "@docspace/shared/services/private-room/private-link-visitor",
  async (io) => ({ ...((await io()) as Record<string, unknown>), ...visitor }),
);

vi.mock("@/components/EncryptionProviderWrapper", () => ({
  useEncryptionKeysReady: () => keysLoad.ready,
  useLoadedEncryptionKeys: () => keysLoad.loaded,
  useEncryptionKeysLoad: () => ({
    failed: keysLoad.failed,
    reload: keysLoad.reload,
  }),
}));

import { getFileEncryptionAccess } from "@docspace/shared/api/files";
import { unwrapDekForCurrentUser } from "@docspace/shared/services/encryption/room-file-access";
import { KeyReplacedError } from "@docspace/shared/services/encryption/errors";
import { OrganizationKeyNotTrustedError } from "@docspace/shared/services/encryption/recovery-key-sender";

import useFileEncryptionKeys, {
  type TUseFileEncryptionKeys,
} from "../useFileEncryptionKeys";

const config = (serverKeyPairs: { userId: string; cryptoEngineId?: string }[]) =>
  ({
    file: { id: FILE_ID, encrypted: true },
    document: { referenceData: { roomId: "10" } },
    editorConfig: { encryptionKeys: serverKeyPairs },
  }) as unknown as IInitialConfig;

const user = { id: USER_ID } as TUser;

describe("useFileEncryptionKeys", () => {
  let root: Root | null = null;
  let state: TUseFileEncryptionKeys | undefined;

  let Probe: React.FC = () => null;

  const render = (
    initialConfig: IInitialConfig,
    caller: TUser | null = user,
  ) => {
    Probe = () => {
      state = useFileEncryptionKeys(initialConfig, caller ?? undefined);
      return null;
    };
    root = createRoot(document.createElement("div"));
    act(() => root?.render(<Probe />));
  };

  /** Renders the hook again, so it reads the mocked context anew. */
  const rerender = () => act(() => root?.render(<Probe />));

  const settled = async () => {
    for (let i = 0; i < 20 && state?.status !== "ready"; i += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }
    return state;
  };

  const settledAt = async (status: TUseFileEncryptionKeys["status"]) => {
    for (let i = 0; i < 20 && state?.status !== status; i += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }
    return state?.status;
  };

  const requireIdentityOk = encryptionContext.requireIdentity;
  const OWN_ENTRIES = {
    fileKeys: [{ userId: USER_ID, publicKeyId: "pk-1", privateKeyEnc: "x" }],
  };

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    state = undefined;
    encryptionContext.hasConfiguredKey = true;
    encryptionContext.requireIdentity = requireIdentityOk;
    keysLoad.ready = true;
    keysLoad.failed = false;
    keysLoad.reload = () => {};
    keysLoad.loaded = null;
    vi.mocked(getFileEncryptionAccess).mockImplementation(
      async () => OWN_ENTRIES as never,
    );
    vi.mocked(unwrapDekForCurrentUser).mockImplementation(async () =>
      Uint8Array.from(DEK),
    );
  });

  it("User cancels unlock", async () => {
    encryptionContext.requireIdentity = vi.fn(async () => null);
    render(config([{ userId: USER_ID }]));

    expect(await settledAt("unlock-cancelled")).toBe("unlock-cancelled");
    expect(state?.encryptionKeys).toBeUndefined();
  });

  describe("a visitor of an external link", () => {
    // 43 characters of the alphabet, ending as a secret ends.
    const SECRET = `${"a".repeat(42)}A`;
    const link = { key: "k", linkId: "l", identity: {} };

    afterEach(() => {
      window.history.replaceState({}, "", "/");
      visitor.openVisitorLink.mockReset();
      visitor.readVisitorFileDek.mockReset();
      validatePublicRoomKey.mockReset();
    });

    beforeEach(() => {
      validatePublicRoomKey.mockResolvedValue({ passwordRequired: false });
      // The answer of a member: the member key set, no entry of the link.
      getFilePublicKeys.mockResolvedValue([{ userId: USER_ID }]);
    });

    const LINK_ANSWER = [{ userId: USER_ID }, { userId: "l", isLink: true }];

    it("Signed-in user without a key opens the file from Shared with me", async () => {
      window.history.replaceState({}, "", "/doceditor?share=k");
      getFilePublicKeys.mockResolvedValue(LINK_ANSWER);
      encryptionContext.hasConfiguredKey = false;
      render(config([]));

      expect(await settledAt("link-incomplete")).toBe("link-incomplete");
      expect(getFilePublicKeys).toHaveBeenCalledWith(FILE_ID);
      expect(getFileEncryptionAccess).not.toHaveBeenCalled();
    });

    it("Signed-in user with a key opens the file without the secret", async () => {
      window.history.replaceState({}, "", "/doceditor?share=k");
      getFilePublicKeys.mockResolvedValue(LINK_ANSWER);
      render(config([{ userId: USER_ID }]));

      expect(await settledAt("link-incomplete")).toBe("link-incomplete");
    });

    it("Visitor without an account opens the file without the secret", async () => {
      window.history.replaceState({}, "", "/doceditor?share=k");
      getFilePublicKeys.mockResolvedValue(LINK_ANSWER);
      render(config([]), null);

      expect(await settledAt("link-incomplete")).toBe("link-incomplete");
    });

    it("Visitor without an account whose request of the file keys fails", async () => {
      window.history.replaceState({}, "", "/doceditor?share=k");
      getFilePublicKeys.mockRejectedValue(new Error("403"));
      render(config([]), null);

      expect(await settledAt("link-incomplete")).toBe("link-incomplete");
    });

    it("Signed-in user whose request of the file keys fails keeps the member flow", async () => {
      window.history.replaceState({}, "", "/doceditor?share=k");
      getFilePublicKeys.mockRejectedValue(new Error("network"));
      render(config([{ userId: USER_ID }]));

      expect((await settled())?.status).toBe("ready");
    });

    it("Link with a password: the editor asks for it before any proof is sent", async () => {
      window.history.replaceState({}, "", `/doceditor?share=k#${SECRET}`);
      validatePublicRoomKey.mockResolvedValue({ passwordRequired: true });
      render(config([]));

      expect(await settledAt("link-password")).toBe("link-password");
      expect(visitor.openVisitorLink).not.toHaveBeenCalled();

      visitor.openVisitorLink.mockResolvedValue({ state: "wrong-proof" });
      act(() => state?.submitLinkPassword("guess"));
      for (let i = 0; i < 20 && !state?.linkPasswordWrong; i += 1) {
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 0));
        });
      }
      expect(state?.linkPasswordWrong).toBe(true);
      expect(visitor.openVisitorLink).toHaveBeenLastCalledWith("k", SECRET, "guess");

      visitor.openVisitorLink.mockResolvedValue({ state: "open", link });
      visitor.readVisitorFileDek.mockResolvedValue(Uint8Array.from(DEK));
      act(() => state?.submitLinkPassword("right"));

      expect((await settled())?.status).toBe("ready");
      expect(visitor.openVisitorLink).toHaveBeenLastCalledWith("k", SECRET, "right");
    });

    it("Document opened through a link", async () => {
      window.history.replaceState(
        {},
        "",
        `/doceditor?fileid=${FILE_ID}&share=k#${SECRET}`,
      );
      visitor.openVisitorLink.mockResolvedValue({ state: "open", link });
      visitor.readVisitorFileDek.mockResolvedValue(Uint8Array.from(DEK));
      const askForOwnKey = vi.fn(async () => null);
      encryptionContext.requireIdentity = askForOwnKey;
      render(config([]));

      expect((await settled())?.status).toBe("ready");
      expect(visitor.openVisitorLink).toHaveBeenCalledWith("k", SECRET, undefined);
      expect(visitor.readVisitorFileDek).toHaveBeenCalledWith(link, FILE_ID);
      expect(state?.encryptionKeys).toEqual({
        dek: arrayBufferToBase64(DEK),
        contractVersion: EDITOR_CONTRACT_VERSION,
      });
      // The key of the link opens the file: no key of a user is asked for.
      expect(askForOwnKey).not.toHaveBeenCalled();
      expect(getFileEncryptionAccess).not.toHaveBeenCalled();
    });

    it("File the link has no key for", async () => {
      window.history.replaceState({}, "", `/doceditor?share=k#${SECRET}`);
      visitor.openVisitorLink.mockResolvedValue({ state: "open", link });
      visitor.readVisitorFileDek.mockResolvedValue("not-ready");
      render(config([]));

      expect(await settledAt("no-access")).toBe("no-access");
    });

    it("Revoked or expired link", async () => {
      window.history.replaceState({}, "", `/doceditor?share=k#${SECRET}`);
      visitor.openVisitorLink.mockResolvedValue({ state: "invalid" });
      render(config([]));

      expect(await settledAt("no-access")).toBe("no-access");
      expect(visitor.readVisitorFileDek).not.toHaveBeenCalled();
    });

    it("Member opens the file without the secret", async () => {
      window.history.replaceState({}, "", "/doceditor?share=k");
      render(config([{ userId: USER_ID }]));

      expect((await settled())?.status).toBe("ready");
      expect(visitor.openVisitorLink).not.toHaveBeenCalled();
    });
  });

  it("User cancels unlock: stays unlocking while the key list is loading", async () => {
    keysLoad.ready = false;
    encryptionContext.hasConfiguredKey = false;
    encryptionContext.requireIdentity = vi.fn(async () => null);
    render(config([{ userId: USER_ID }]));

    expect(await settledAt("unlocking")).toBe("unlocking");
  });

  it("Unlock requested again", async () => {
    const requireIdentity = vi.fn(async () => null as unknown);
    encryptionContext.requireIdentity = requireIdentity;
    render(config([{ userId: USER_ID }]));
    await settledAt("unlock-cancelled");

    requireIdentity.mockResolvedValue({ userId: USER_ID });
    act(() => state?.retry());

    expect(await settledAt("ready")).toBe("ready");
    expect(requireIdentity).toHaveBeenCalledTimes(2);
  });

  it("Caller has no entry", async () => {
    vi.mocked(getFileEncryptionAccess).mockImplementation(
      async () => ({ fileKeys: [{ userId: "someone-else" }] }) as never,
    );
    const requireIdentity = vi.fn(async () => ({ userId: USER_ID }));
    encryptionContext.requireIdentity = requireIdentity;
    render(config([{ userId: USER_ID }]));

    expect(await settledAt("no-access")).toBe("no-access");
    expect(requireIdentity).not.toHaveBeenCalled();
  });

  it("Wrapped for a key the user no longer holds", async () => {
    const userKeys = [{ id: "key-now" }];
    vi.mocked(getFileEncryptionAccess).mockImplementation(
      async () =>
        ({
          userKeys,
          fileKeys: [{ userId: USER_ID, publicKeyId: "key-before" }],
        }) as never,
    );
    vi.mocked(unwrapDekForCurrentUser).mockRejectedValueOnce(
      new KeyReplacedError(),
    );
    encryptionContext.requireIdentity = vi.fn(async () => ({ userId: USER_ID }));
    render(config([{ userId: USER_ID }]));

    expect(await settledAt("key-replaced")).toBe("key-replaced");
    expect(vi.mocked(unwrapDekForCurrentUser).mock.calls[0][0].userKeys).toBe(
      userKeys,
    );
  });

  it("Issued with a former key the device does not accept", async () => {
    vi.mocked(unwrapDekForCurrentUser).mockRejectedValueOnce(
      new OrganizationKeyNotTrustedError(true),
    );
    render(config([{ userId: USER_ID }]));

    expect(await settledAt("issued-closed")).toBe("issued-closed");
  });

  it("Present key not confirmed on this device", async () => {
    vi.mocked(unwrapDekForCurrentUser).mockRejectedValueOnce(
      new OrganizationKeyNotTrustedError(),
    );
    render(config([{ userId: USER_ID }]));

    expect(await settledAt("issued-unconfirmed")).toBe("issued-unconfirmed");
  });

  it("Key imported again", async () => {
    vi.mocked(getFileEncryptionAccess).mockImplementation(
      async () =>
        ({
          userKeys: [{ id: "key-now" }],
          fileKeys: [{ userId: USER_ID, publicKeyId: "key-before" }],
        }) as never,
    );
    encryptionContext.requireIdentity = vi.fn(async () => ({ userId: USER_ID }));
    render(config([{ userId: USER_ID }]));

    expect(await settledAt("ready")).toBe("ready");
  });

  it("Key flow restarts within one attempt", async () => {
    keysLoad.ready = false;
    encryptionContext.requireIdentity = vi.fn(async () => null);
    render(config([{ userId: USER_ID }]));
    await settledAt("unlocking");

    keysLoad.ready = true;
    rerender();
    await settledAt("unlock-cancelled");

    encryptionContext.requireIdentity = vi.fn(async () => ({ userId: USER_ID }));
    rerender();

    expect(await settledAt("ready")).toBe("ready");
    expect(getFileEncryptionAccess).toHaveBeenCalledTimes(1);
  });

  it("Access entries could not be fetched, then Retry after a failed request", async () => {
    vi.mocked(getFileEncryptionAccess).mockImplementationOnce(async () => {
      throw Object.assign(new Error("refused"), { response: { status: 500 } });
    });
    render(config([{ userId: USER_ID }]));

    expect(await settledAt("load-failed")).toBe("load-failed");

    encryptionContext.requireIdentity = vi.fn(async () => ({ userId: USER_ID }));
    rerender();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(state?.status).toBe("load-failed");
    expect(getFileEncryptionAccess).toHaveBeenCalledTimes(1);

    act(() => state?.retry());

    expect(await settledAt("ready")).toBe("ready");
    expect(getFileEncryptionAccess).toHaveBeenCalledTimes(2);
  });

  const unanswered = () =>
    Object.assign(new Error("timeout of 30000ms exceeded"), {
      isAxiosError: true,
    });

  it("Request without an answer", async () => {
    vi.mocked(getFileEncryptionAccess).mockImplementationOnce(async () => {
      throw unanswered();
    });
    const seen: string[] = [];
    render(config([{ userId: USER_ID }]));
    for (let i = 0; i < 20 && state?.status !== "ready"; i += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      if (state) seen.push(state.status);
    }

    expect(state?.status).toBe("ready");
    expect(seen).not.toContain("load-failed");
    expect(getFileEncryptionAccess).toHaveBeenCalledTimes(2);
  });

  it("Repeated request without an answer", async () => {
    vi.mocked(getFileEncryptionAccess).mockImplementation(async () => {
      throw unanswered();
    });
    render(config([{ userId: USER_ID }]));

    expect(await settledAt("load-failed")).toBe("load-failed");
    expect(getFileEncryptionAccess).toHaveBeenCalledTimes(2);
  });

  it("Envelopes could not be loaded", async () => {
    keysLoad.failed = true;
    encryptionContext.hasConfiguredKey = false;
    keysLoad.reload = vi.fn();
    render(config([{ userId: USER_ID }]));

    expect(await settledAt("load-failed")).toBe("load-failed");
    expect(getFileEncryptionAccess).not.toHaveBeenCalled();

    act(() => state?.retry());

    expect(keysLoad.reload).toHaveBeenCalledTimes(1);
  });

  it("User without a key", async () => {
    encryptionContext.hasConfiguredKey = false;
    render(config([{ userId: USER_ID }]));

    expect(await settledAt("no-key")).toBe("no-key");
    expect(getFileEncryptionAccess).not.toHaveBeenCalled();
  });

  it("Key flow error: a file key that does not unwrap", async () => {
    vi.mocked(unwrapDekForCurrentUser).mockImplementation(async () => {
      throw new Error("unwrap");
    });
    render(config([{ userId: USER_ID }]));

    expect(await settledAt("error")).toBe("error");
  });

  it("Configuration extended: the ready entry carries the DEK, the engine id of the loaded key and the contract version", async () => {
    keysLoad.loaded = [{ cryptoEngineId: "engine-from-keys" }];
    render(config([{ userId: USER_ID, cryptoEngineId: "engine-from-server" }]));

    const ready = await settled();

    expect(ready?.status).toBe("ready");
    expect(ready?.encryptionKeys).toEqual({
      dek: arrayBufferToBase64(DEK),
      cryptoEngineId: "engine-from-keys",
      contractVersion: EDITOR_CONTRACT_VERSION,
    });
  });

  it("Configuration without key pairs", async () => {
    keysLoad.loaded = [{ cryptoEngineId: "engine-from-keys" }];
    render({
      file: { id: FILE_ID, encrypted: true },
      document: { referenceData: { roomId: "10" } },
      editorConfig: {},
    } as unknown as IInitialConfig);

    const ready = await settled();

    expect(ready?.status).toBe("ready");
    expect(ready?.encryptionKeys?.cryptoEngineId).toBe("engine-from-keys");
  });

  it("Engine id taken from the server: without one in the loaded key the entry has none", async () => {
    render(config([{ userId: USER_ID }]));

    const ready = await settled();

    expect(ready?.status).toBe("ready");
    expect(ready?.encryptionKeys).toEqual({
      dek: arrayBufferToBase64(DEK),
      contractVersion: EDITOR_CONTRACT_VERSION,
    });
  });

  describe("Name recovered from the file header", () => {
    const VIEW_URL = "https://portal.example.com/files/7/view";

    const withViewUrl = () =>
      ({
        ...config([{ userId: USER_ID }]),
        file: { id: FILE_ID, encrypted: true, viewUrl: VIEW_URL },
      }) as unknown as IInitialConfig;

    const headerWithName = async (name: string) => {
      const nonce = crypto.getRandomValues(new Uint8Array(DSE3_FILE_NONCE_SIZE));
      const encryptedName = await encryptFileNameRaw(name, DEK, nonce);
      return writeDSE3Header(1, nonce, encryptedName);
    };

    afterEach(() => {
      sessionStorage.clear();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it("Name recovered", async () => {
      const header = await headerWithName("Budget 2027.xlsx");
      const fetchMock = vi.fn(async () => new Response(header as BodyInit));
      vi.stubGlobal("fetch", fetchMock);
      render(withViewUrl());

      expect((await settled())?.status).toBe("ready");
      await vi.waitFor(() =>
        expect(getCachedEncryptedFilename(FILE_ID)).toBe("Budget 2027.xlsx"),
      );
      expect(fetchMock).toHaveBeenCalledWith(VIEW_URL, {
        headers: { Range: "bytes=0-4095" },
      });
    });

    it("Range request fails: the server refuses it", async () => {
      const consoleError = vi.spyOn(console, "error");
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response(null, { status: 403 })),
      );
      render(withViewUrl());

      expect((await settled())?.status).toBe("ready");
      expect(getCachedEncryptedFilename(FILE_ID)).toBeNull();
      expect(consoleError).not.toHaveBeenCalled();
    });

    it("Range request fails: the request throws", async () => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const failure = new TypeError("network down");
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
          throw failure;
        }),
      );
      render(withViewUrl());

      expect((await settled())?.status).toBe("ready");
      expect(getCachedEncryptedFilename(FILE_ID)).toBeNull();
      await vi.waitFor(() =>
        expect(consoleError).toHaveBeenCalledWith(
          "[ENCRYPTION] filename recovery failed:",
          failure,
        ),
      );
    });

    it("makes no request for a name already cached", async () => {
      rememberEncryptedFilename(FILE_ID, "Known.docx");
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      render(withViewUrl());

      expect((await settled())?.status).toBe("ready");
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
