// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import type { TRecoveryKey } from "@docspace/shared/api/files/types";
import type { TUser } from "@docspace/shared/api/people/types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const env = vi.hoisted(() => ({
  requests: [] as { method: string; url: string }[],
  settingsKey: null as TRecoveryKey | null,
  /** Holds the answer of the files settings back, or fails it. */
  settingsGate: null as Promise<void> | null,
  trustHook: vi.fn(),
  trustStateHook: vi.fn(),
}));

// Every request of the wrapper, as the API client receives it.
vi.mock("@docspace/shared/api/client", () => ({
  request: vi.fn(async (options: { method: string; url: string }) => {
    env.requests.push({ method: options.method, url: options.url });
    if (options.url === "/files/settings") {
      await env.settingsGate;
      return { recoveryKey: env.settingsKey };
    }
    return options.url === "privacyroom/keys"
      ? [
          {
            id: "key-1",
            publicKey: "pub",
            privateKeyEnc: "enc",
            date: "2026-01-01T00:00:00.000Z",
          },
        ]
      : undefined;
  }),
}));
vi.mock("@docspace/shared/hooks/useRecoveryKeyTrust", () => ({
  useRecoveryKeyTrust: env.trustHook,
  useRecoveryKeyTrustState: env.trustStateHook,
}));
vi.mock("@docspace/shared/hooks/useDeviceRecordPruning", () => ({
  useDeviceRecordPruning: vi.fn(),
}));
vi.mock("@docspace/shared/context/encryption", () => ({
  EncryptionProvider: (props: { children: React.ReactNode }) => (
    <>{props.children}</>
  ),
}));
vi.mock("@docspace/shared/dialogs/passphrase-modal", () => ({
  PassphraseModal: () => null,
  usePasskeyUnlock: () => ({}),
}));
vi.mock("@docspace/shared/dialogs/key-change-dialog", () => ({
  KeyChangeDialog: () => null,
}));
vi.mock("@docspace/shared/dialogs/key-recovery", () => ({
  useRecoverKeyFlow: () => ({}),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { generateDEK } from "@docspace/shared/services/encryption/file-keys";
import { generateIdentityKeyPair } from "@docspace/shared/services/encryption/identity";
import {
  unwrapDekForCurrentUser,
  wrapDekForRecipients,
} from "@docspace/shared/services/encryption/room-file-access";
import { KeyCheckUnavailableError } from "@docspace/shared/services/encryption/errors";
import {
  awaitRecoveryKeyOfSettings,
  noteRecoveryKeyOfSettings,
  OrganizationKeyNotTrustedError,
} from "@docspace/shared/services/encryption/recovery-key-sender";
import {
  getTrustedRecoveryKey,
  RECOVERY_KEY_PIN_NAME,
} from "@docspace/shared/services/encryption/recovery-key-trust";
import {
  getTofuStore,
  resetTofuStores,
  TofuStore,
} from "@docspace/shared/services/encryption/tofu-store";
import type { IdentityKeyPair } from "@docspace/shared/services/encryption/types";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";

import useFilesSettings from "../../hooks/useFilesSettings";

import EncryptionProviderWrapper from "../EncryptionProviderWrapper";

/** The editor's own sources, tests left out. */
const editorSources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return name === "__tests__" ? [] : editorSources(path);
    }
    return /\.(ts|tsx|js|jsx)$/.test(name) ? [path] : [];
  });

describe("The editor and the link visitor page take no part in recovery-key trust", () => {
  it("Encrypted file opened in the editor", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <EncryptionProviderWrapper user={{ id: "user-1" } as TUser}>
          <span>file</span>
        </EncryptionProviderWrapper>,
      );
    });

    // The key list is read as before, and nothing else.
    expect(env.requests).toEqual([{ method: "get", url: "privacyroom/keys" }]);
    expect(env.trustHook).not.toHaveBeenCalled();
    expect(env.trustStateHook).not.toHaveBeenCalled();
    expect(getTrustedRecoveryKey()).toBeNull();
    expect(host.textContent).toBe("file");
    act(() => root.unmount());
    host.remove();

    const readers = editorSources(resolve(__dirname, "../.."))
      .filter((path) =>
        /recoveryKey|RecoveryKey|recovery-key/.test(readFileSync(path, "utf8")),
      )
      .map((path) => path.replace(/\\/g, "/").split("/src/")[1]);
    expect(readers.sort()).toEqual([
      "hooks/useFileEncryptionKeys.ts",
      "hooks/useFilesSettings.ts",
    ]);
    // The key flow knows the error of a refused entry, and nothing else of the key.
    expect(
      readFileSync(resolve(__dirname, "../../hooks/useFileEncryptionKeys.ts"), "utf8")
        .split(/\r?\n/)
        .filter((line) => /recoveryKey|RecoveryKey|recovery-key/.test(line)),
    ).toEqual([
      'import { OrganizationKeyNotTrustedError } from "@docspace/shared/services/encryption/recovery-key-sender";',
    ]);
    expect(
      readFileSync(resolve(__dirname, "../../hooks/useFilesSettings.ts"), "utf8"),
    ).not.toMatch(/recovery-key-trust|checkKey|acceptKey|wrap/);
  });
});

describe("Issued file keys in the editor", () => {
  const USER = "11111111-1111-4111-8111-111111111111";
  const KEY_ID = "0e0e0e0e-0000-4000-8000-000000000001";
  const FILE_ID = 7;
  const pub = (pair: IdentityKeyPair) => arrayBufferToBase64(pair.publicKey.buffer as ArrayBuffer);

  const openInEditor = async (
    pinned: "confirmed" | "first-seen" | null,
    state = "active",
    former = false,
  ) => {
    const user = await generateIdentityKeyPair();
    const recovery = await generateIdentityKeyPair();
    const dek = generateDEK();
    resetTofuStores();
    env.requests.length = 0;
    env.settingsKey = former
      ? {
          id: "0e0e0e0e-0000-4000-8000-000000000002",
          publicKey: pub(user),
          state,
          formerKeys: [{ id: KEY_ID, phraseMayBeKnown: true }],
        }
      : { id: KEY_ID, publicKey: pub(recovery), state };
    if (pinned) {
      await getTofuStore(USER).checkKey(RECOVERY_KEY_PIN_NAME, pub(recovery));
      await getTofuStore(USER).setExtras(RECOVERY_KEY_PIN_NAME, { keyId: KEY_ID, origin: pinned });
    }
    const Settings = () => {
      useFilesSettings();
      return null;
    };
    const host = document.createElement("div");
    const root = createRoot(host);
    await act(async () => root.render(<Settings />));
    const fileKeys = await wrapDekForRecipients({
      dek,
      senderIdentity: recovery,
      senderUserId: KEY_ID,
      recipients: [{ userId: USER, publicKey: pub(user) }],
      fileId: FILE_ID,
    });
    const writes = ["checkKey", "acceptKey", "setExtras"].map((name) =>
      vi.spyOn(TofuStore.prototype, name as "checkKey"),
    );
    const read = unwrapDekForCurrentUser({
      fileKeys,
      roomMemberKeys: [{ userId: KEY_ID, publicKey: pub(recovery) }],
      currentUserId: USER,
      currentIdentity: user,
      fileId: FILE_ID,
    });
    return { dek, read, writes, cleanup: () => act(() => root.unmount()) };
  };

  it("Issued file in the editor on a pinned device", async () => {
    const { dek, read, writes, cleanup } = await openInEditor("confirmed");

    expect(await read).toEqual(dek);
    expect(env.requests).toEqual([{ method: "get", url: "/files/settings" }]);
    for (const write of writes) expect(write).not.toHaveBeenCalled();
    expect(env.trustHook).not.toHaveBeenCalled();
    cleanup();
    vi.restoreAllMocks();
    noteRecoveryKeyOfSettings(null);
  });

  it.each([
    "active",
    "disabled",
  ])("Issued file in the editor on a device without a pin: %s key", async (state) => {
    const { read, writes, cleanup } = await openInEditor(null, state);

    await expect(read).rejects.toBeInstanceOf(OrganizationKeyNotTrustedError);
    expect(env.requests).toEqual([{ method: "get", url: "/files/settings" }]);
    for (const write of writes) expect(write).not.toHaveBeenCalled();
    expect(await getTofuStore(USER).readRecordOf(KEY_ID)).toBeNull();
    expect(env.trustHook).not.toHaveBeenCalled();
    cleanup();
    vi.restoreAllMocks();
    noteRecoveryKeyOfSettings(null);
  });

  it("Marked key in the editor", async () => {
    const { read, cleanup } = await openInEditor("confirmed", "active", true);

    await expect(read).rejects.toBeInstanceOf(OrganizationKeyNotTrustedError);
    expect(env.requests).toEqual([{ method: "get", url: "/files/settings" }]);
    expect(env.trustHook).not.toHaveBeenCalled();
    cleanup();
    vi.restoreAllMocks();
    noteRecoveryKeyOfSettings(null);
  });

  it("Every reader: the editor waits for the files settings before an issued file", async () => {
    let answer = () => {};
    env.settingsGate = new Promise((done) => {
      answer = done;
    });
    const { dek, read, cleanup } = await openInEditor("confirmed");
    const opened = vi.fn();
    void read.then(opened);
    await new Promise((done) => setTimeout(done, 20));

    expect(opened).not.toHaveBeenCalled();
    answer();
    expect(await read).toEqual(dek);
    cleanup();
    vi.restoreAllMocks();
    env.settingsGate = null;
    noteRecoveryKeyOfSettings(null);
  });

  it("Every reader: the editor opens no issued file without the files settings", async () => {
    const failure = vi.spyOn(console, "error").mockImplementation(() => {});
    env.settingsGate = Promise.reject(new Error("network"));
    const { read, cleanup } = await openInEditor("confirmed");

    await expect(read).rejects.toBeInstanceOf(KeyCheckUnavailableError);
    expect(failure).toHaveBeenCalledTimes(1);
    cleanup();
    vi.restoreAllMocks();
    env.settingsGate = null;
    awaitRecoveryKeyOfSettings(Promise.resolve(undefined));
  });

  it("Issued file in the editor on a device that only saw the key", async () => {
    const { read, writes, cleanup } = await openInEditor("first-seen");

    await expect(read).rejects.toBeInstanceOf(OrganizationKeyNotTrustedError);
    expect(env.requests).toEqual([{ method: "get", url: "/files/settings" }]);
    for (const write of writes) expect(write).not.toHaveBeenCalled();
    expect(env.trustHook).not.toHaveBeenCalled();
    cleanup();
    vi.restoreAllMocks();
    noteRecoveryKeyOfSettings(null);
  });
});
