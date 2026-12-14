// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import type { TUser } from "@docspace/shared/api/people/types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const env = vi.hoisted(() => ({
  requests: [] as { method: string; url: string }[],
  trustHook: vi.fn(),
  trustStateHook: vi.fn(),
}));

// Every request of the wrapper, as the API client receives it.
vi.mock("@docspace/shared/api/client", () => ({
  request: vi.fn(async (options: { method: string; url: string }) => {
    env.requests.push({ method: options.method, url: options.url });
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

import { getTrustedRecoveryKey } from "@docspace/shared/services/encryption/recovery-key-trust";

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

    // The settings the editor reads may carry a changed recovery key: no
    // part of the editor reads it, pins it, asks about it or wraps for it.
    const readers = editorSources(resolve(__dirname, "../.."))
      .filter((path) =>
        /recoveryKey|RecoveryKey|recovery-key/.test(readFileSync(path, "utf8")),
      );
    expect(readers).toEqual([]);
  });
});
