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

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const frame = vi.hoisted(() => ({
  src: "https://portal.example.com" as string | undefined,
  forgot: null as null | (() => void),
  pruning: vi.fn(),
  keyPair: null as unknown,
  room: null as null | { roomId: number; isArchive: boolean },
  identity: {
    ownerId: "user-1" as string | null,
    keys: null as Array<{ publicKey: string }> | null,
    userKeys: null,
    setKeys: (_keys: unknown) => {},
    loadKeys: async () => {},
  },
}));

vi.mock("@docspace/shared/hooks/useDeviceRecordPruning", () => ({
  useDeviceRecordPruning: frame.pruning,
}));

// The provider and its shell effects are not under test here.
vi.mock("@docspace/shared/context/encryption", () => ({
  EncryptionProvider: vi.fn(() => null),
  useEncryption: () => ({
    isUnlocked: true,
    getIdentity: () => frame.keyPair,
  }),
}));

const pinServer = vi.hoisted(() => ({ value: undefined as string | undefined }));
const pinRequests = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("@docspace/shared/api/files", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  deleteOwnFileEncryptionKey: vi.fn(async () => undefined),
  getSettingsFiles: vi.fn(),
}));
const socket = vi.hoisted(() => ({
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  socketSubscribers: new Set<string>(),
}));
vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  default: socket,
}));
vi.mock("@docspace/shared/api/privacy", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getRecoveryKeyPin: vi.fn(async () => {
    pinRequests.read();
    return pinServer.value === undefined ? {} : { value: pinServer.value };
  }),
  setRecoveryKeyPin: vi.fn(async (value: string) => {
    pinRequests.write();
    pinServer.value = value;
    return { value };
  }),
}));

vi.mock("./EncryptionIdentityStore", () => ({
  useEncryptionIdentityStore: () => frame.identity,
}));

vi.mock("./PrivateRoomFilesStore", () => ({
  usePrivateRoomFilesStoreOptional: () => frame.room,
}));

vi.mock("@/providers/SDKConfigProvider", () => ({
  useSDKConfig: () => ({ sdkConfig: frame.src ? { src: frame.src } : null }),
}));

vi.mock("@docspace/shared/dialogs/passphrase-modal", () => ({
  PassphraseModal: ({
    onForgotPassphrase,
  }: {
    onForgotPassphrase: () => void;
  }) => {
    frame.forgot = onForgotPassphrase;
    return null;
  },
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { info: vi.fn(), clear: vi.fn(), error: vi.fn() },
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  Trans: () => null,
}));

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { EncryptionProvider } from "@docspace/shared/context/encryption";

import { generateIdentityKeyPair } from "@docspace/shared/services/encryption/identity";
import { generateDEK } from "@docspace/shared/services/encryption/file-keys";
import { openRecoveryKeyPin } from "@docspace/shared/services/encryption/recovery-key-pin";
import {
  awaitRecoveryKeyOfSettings,
  noteRecoveryKeyOfSettings,
  OrganizationKeyNotTrustedError,
} from "@docspace/shared/services/encryption/recovery-key-sender";
import {
  getRecoveryKeyTrustState,
  getTrustedRecoveryKey,
  noteRecoveryKeySkipped,
  RECOVERY_KEY_PIN_NAME,
  resetRecoveryKeyTrust,
} from "@docspace/shared/services/encryption/recovery-key-trust";
import {
  getTofuStore,
  resetTofuStores,
  TofuStore,
} from "@docspace/shared/services/encryption/tofu-store";
import {
  unwrapDekForCurrentUser,
  wrapDekForRecipients,
} from "@docspace/shared/services/encryption/room-file-access";
import type { IdentityKeyPair } from "@docspace/shared/services/encryption/types";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";
import { deleteOwnFileEncryptionKey, getSettingsFiles } from "@docspace/shared/api/files";
import type { TRecoveryKey } from "@docspace/shared/api/files/types";

import {
  HasRecoveryKeyContext,
  useHasRecoveryKey,
  useRecoveryKeyOpensFiles,
} from "@docspace/shared/context/recovery-key";
import {
  clearEncryptedFilenameCache,
  markClosedEntryFile,
} from "@docspace/shared/services/encryption/filename-cache";

import {
  FilesListStore,
  FilesListStoreContext,
} from "@/app/(docspace)/_store/FilesListStore";
import {
  FilesSettingsStoreContext,
  FilesSettingsStoreContextProvider,
  useFilesSettingsStore,
} from "@/app/(docspace)/_store/FilesSettingsStore";

import {
  EncryptionShell,
  PassphraseDialogAdapter,
  RecoveryKeyTrustEffect,
  RequestAccessAgainEffect,
} from "./EncryptionShell";

describe("A user of the SDK asks for access to a file again", () => {
  let root: Root;
  let container: HTMLElement;

  const button = (label: string, within: ParentNode = document) =>
    Array.from(within.querySelectorAll("button")).filter((b) =>
      b.textContent?.includes(label),
    );
  const click = (target: HTMLElement) =>
    act(async () => {
      target.click();
    });

  const renderRoom = (isArchive = false) => {
    frame.room = { roomId: 7, isArchive };
    const list = new FilesListStore();
    list.setItems([{ id: 1, title: "one.docx", encrypted: true }] as never);
    act(() =>
      root.render(
        <HasRecoveryKeyContext.Provider value>
          <FilesListStoreContext.Provider value={list}>
            <RequestAccessAgainEffect />
          </FilesListStoreContext.Provider>
        </HasRecoveryKeyContext.Provider>,
      ),
    );
  };

  const openDialog = async () => {
    await click(button("Common:RequestAccessAgain", container)[0]);
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    expect(dialog?.textContent).toContain("Common:RequestAccessAgainText");
    return dialog!;
  };

  beforeEach(() => {
    vi.mocked(deleteOwnFileEncryptionKey).mockClear();
    clearEncryptedFilenameCache();
    markClosedEntryFile(1);
    container = document.body.appendChild(document.createElement("div"));
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    clearEncryptedFilenameCache();
    frame.room = null;
  });

  it("Confirmed in the SDK", async () => {
    renderRoom();
    const dialog = await openDialog();
    expect(deleteOwnFileEncryptionKey).not.toHaveBeenCalled();

    await click(button("Common:RequestAccessAgain", dialog)[0]);

    expect(vi.mocked(deleteOwnFileEncryptionKey).mock.calls).toEqual([[1]]);
    expect(container.innerHTML).toBe("");
  });

  it("Not confirmed in the SDK", async () => {
    renderRoom();
    await click(button("Common:CancelButton", await openDialog())[0]);

    expect(deleteOwnFileEncryptionKey).not.toHaveBeenCalled();
    expect(container.textContent).toContain("one.docx");
  });

  it("Archived room", () => {
    renderRoom(true);
    expect(container.innerHTML).toBe("");
  });
});

describe("EncryptionShell passphrase dialog", () => {
  let root: Root | null = null;
  const onCancel = vi.fn();

  const forgotPassphrase = () => {
    root = createRoot(document.createElement("div"));
    act(() =>
      root?.render(
        <PassphraseDialogAdapter
          visible
          isLoading={false}
          error={null}
          onSubmit={vi.fn()}
          onCancel={onCancel}
        />,
      ),
    );
    act(() => frame.forgot?.());
  };

  beforeEach(() => {
    frame.src = "https://portal.example.com";
    vi.mocked(toastr.info).mockClear();
    onCancel.mockClear();
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    vi.restoreAllMocks();
  });

  it("Forgot passphrase", () => {
    const open = vi.spyOn(window, "open").mockReturnValue({} as Window);

    forgotPassphrase();

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(
      `${window.location.origin}/profile/encryption`,
      "_blank",
    );
    expect(toastr.info).not.toHaveBeenCalled();
  });

  it("Client not reachable", () => {
    vi.spyOn(window, "open").mockReturnValue(null);

    forgotPassphrase();

    expect(toastr.info).toHaveBeenCalledWith(
      "Common:EncryptionKeysManagedInProfile",
    );
  });
});

describe("Removing the key removes what this device keeps of it", () => {
  let root: Root | null = null;

  const renderShell = () => {
    root = createRoot(document.createElement("div"));
    act(() => root?.render(<EncryptionShell>{null}</EncryptionShell>));
  };

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
  });

  it("Key removed on another device", () => {
    const keys = [{ publicKey: "pub" }];
    frame.identity.keys = keys;

    renderShell();

    expect(frame.pruning).toHaveBeenLastCalledWith("user-1", keys);
  });

  it("Key removed on another device: a list not known prunes nothing on its account", () => {
    frame.identity.keys = null;

    renderShell();

    expect(frame.pruning).toHaveBeenLastCalledWith("user-1", null);
  });
});

describe("Other tabs read the key list again after a key change", () => {
  let root: Root | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    vi.mocked(EncryptionProvider).mockClear();
  });

  it("New passphrase in the other tab: the list is set unknown, then read again", () => {
    const order: string[] = [];
    frame.identity.setKeys = vi.fn((keys) => {
      order.push(`set:${keys === null ? "unknown" : "list"}`);
    });
    frame.identity.loadKeys = vi.fn(async () => {
      order.push("read");
    });
    root = createRoot(document.createElement("div"));
    act(() => root?.render(<EncryptionShell>{null}</EncryptionShell>));

    const props = vi.mocked(EncryptionProvider).mock.lastCall?.[0] as {
      onKeysChanged: () => void;
    };
    act(() => props.onKeysChanged());

    expect(order).toEqual(["set:unknown", "read"]);
  });
});

describe("Texts about who can open the files have a wording for a portal with a recovery key: the flags the SDK gives its pages", () => {
  let root: Root | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    vi.mocked(EncryptionProvider).mockReset().mockImplementation(() => null);
  });

  it.each([
    ["With a recovery key the text is the new one", { state: "active" }, true, true],
    ["Key disabled and not deleted yet", { state: "disabled" }, false, true],
    ["Without a recovery key", undefined, false, false],
  ])("%s", (_name, recoveryKey, isActive, opensFiles) => {
    let flags: boolean[] = [];
    vi.mocked(EncryptionProvider).mockImplementation(() => {
      flags = [useHasRecoveryKey(), useRecoveryKeyOpensFiles()];
      return null;
    });
    root = createRoot(document.createElement("div"));
    act(() =>
      root?.render(
        <FilesSettingsStoreContext.Provider value={{ filesSettings: { recoveryKey } } as never}>
          <EncryptionShell>{null}</EncryptionShell>
        </FilesSettingsStoreContext.Provider>,
      ),
    );

    expect(flags).toEqual([isActive, opensFiles]);
  });
});

describe("SDK shows nothing about the recovery key", () => {
  const KEY_A = {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    publicKey: arrayBufferToBase64(new Uint8Array(32).fill(1)),
    state: "active",
  };
  const KEY_B = {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    publicKey: arrayBufferToBase64(new Uint8Array(32).fill(2)),
    state: "active",
  };
  let root: Root | null = null;
  let container: HTMLElement;

  const renderWith = async (recoveryKey?: typeof KEY_A) => {
    container = document.createElement("div");
    root = createRoot(container);
    const store = { filesSettings: recoveryKey ? { recoveryKey } : {} };
    await act(async () => {
      root?.render(
        <FilesSettingsStoreContext.Provider value={store as never}>
          <RecoveryKeyTrustEffect />
        </FilesSettingsStoreContext.Provider>,
      );
    });
    // Let the decision settle: pin store, record and its sealing.
    for (let i = 0; i < 20; i++) {
      await act(async () => {
        await new Promise((done) => setTimeout(done, 5));
      });
    }
  };

  beforeEach(async () => {
    frame.keyPair ??= await generateIdentityKeyPair();
    frame.identity.ownerId = "11111111-1111-4111-8111-111111111111";
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    resetRecoveryKeyTrust();
    resetTofuStores();
    pinServer.value = undefined;
    pinRequests.read.mockClear();
    pinRequests.write.mockClear();
    vi.mocked(toastr.info).mockClear();
  });

  it("First sight in the SDK", async () => {
    await renderWith(KEY_A);

    expect(container.innerHTML).toBe("");
    expect(toastr.info).not.toHaveBeenCalled();
    const record = await openRecoveryKeyPin(pinServer.value!, {
      userId: frame.identity.ownerId!,
      keyPair: frame.keyPair as never,
    });
    expect(record).toMatchObject({ keyId: KEY_A.id, noticeShown: false });
    expect(
      await getTofuStore(frame.identity.ownerId!).readRecordOf(RECOVERY_KEY_PIN_NAME),
    ).not.toBeNull();
  });

  it("Changed key met in the SDK", async () => {
    await getTofuStore(frame.identity.ownerId!).checkKey(
      RECOVERY_KEY_PIN_NAME,
      KEY_A.publicKey,
    );

    await renderWith(KEY_B);

    expect(container.innerHTML).toBe("");
    expect(toastr.info).not.toHaveBeenCalled();
    expect(pinRequests.write).not.toHaveBeenCalled();
  });

  const openIssued = async (recovery: IdentityKeyPair, keyId: string) => {
    const pub = (pair: IdentityKeyPair) =>
      arrayBufferToBase64(pair.publicKey.buffer as ArrayBuffer);
    const user = frame.keyPair as IdentityKeyPair;
    const dek = generateDEK();
    const fileKeys = await wrapDekForRecipients({
      dek,
      senderIdentity: recovery,
      senderUserId: keyId,
      recipients: [{ userId: frame.identity.ownerId!, publicKey: pub(user) }],
      fileId: 7,
    });
    pinRequests.read.mockClear();
    pinRequests.write.mockClear();
    const writes = ["checkKey", "acceptKey", "setExtras"].map((name) =>
      vi.spyOn(TofuStore.prototype, name as "checkKey"),
    );
    const read = unwrapDekForCurrentUser({
      fileKeys,
      roomMemberKeys: [{ userId: keyId, publicKey: pub(recovery) }],
      currentUserId: frame.identity.ownerId!,
      currentIdentity: user,
      fileId: 7,
    });
    return { dek, read, writes };
  };

  const issuedKey = async () => {
    const recovery = await generateIdentityKeyPair();
    return {
      recovery,
      key: {
        id: KEY_A.id,
        publicKey: arrayBufferToBase64(recovery.publicKey.buffer as ArrayBuffer),
        state: "active",
      },
    };
  };

  it("Issued file on a pinned device", async () => {
    const { recovery, key } = await issuedKey();
    const tofu = getTofuStore(frame.identity.ownerId!);
    await tofu.checkKey(RECOVERY_KEY_PIN_NAME, key.publicKey);
    await tofu.setExtras(RECOVERY_KEY_PIN_NAME, { keyId: key.id, origin: "confirmed" });
    await renderWith(key);

    const { dek, read, writes } = await openIssued(recovery, key.id);

    expect(await read).toEqual(dek);
    expect(container.innerHTML).toBe("");
    expect(pinRequests.read).not.toHaveBeenCalled();
    expect(pinRequests.write).not.toHaveBeenCalled();
    for (const write of writes) expect(write).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("Files settings not read yet", async () => {
    const { recovery, key } = await issuedKey();
    const tofu = getTofuStore(frame.identity.ownerId!);
    await tofu.checkKey(RECOVERY_KEY_PIN_NAME, key.publicKey);
    await tofu.setExtras(RECOVERY_KEY_PIN_NAME, { keyId: key.id, origin: "confirmed" });
    awaitRecoveryKeyOfSettings(new Promise(() => {}));
    container = document.createElement("div");
    root = createRoot(container);
    await act(async () =>
      root?.render(
        <FilesSettingsStoreContextProvider>
          <RecoveryKeyTrustEffect />
        </FilesSettingsStoreContextProvider>,
      ),
    );

    const { read } = await openIssued(recovery, key.id);
    const settled = vi.fn();
    read.then(settled, settled);
    await new Promise((done) => setTimeout(done, 20));

    expect(settled).not.toHaveBeenCalled();
    expect(container.innerHTML).toBe("");
    noteRecoveryKeyOfSettings(null);
    vi.restoreAllMocks();
  });

  // Spec: private-rooms/sdk-surface, "Key id among the skipped in the SDK"
  it("Key id among the skipped in the SDK", async () => {
    const Settings = () => {
      const store = useFilesSettingsStore()!;
      React.useEffect(() => store.setFilesSettings({ recoveryKey: KEY_A } as never), [store]);
      return <RecoveryKeyTrustEffect />;
    };
    container = document.createElement("div");
    root = createRoot(container);
    await act(async () => {
      root?.render(
        <FilesSettingsStoreContextProvider>
          <Settings />
        </FilesSettingsStoreContextProvider>,
      );
    });
    await vi.waitFor(() => expect(getTrustedRecoveryKey()).toMatchObject({ id: KEY_A.id }));
    vi.mocked(getSettingsFiles).mockResolvedValueOnce({ recoveryKey: KEY_B } as never);

    await act(async () => {
      noteRecoveryKeySkipped([KEY_A.id], KEY_A.id);
    });

    await vi.waitFor(() => expect(getRecoveryKeyTrustState().key?.id).toBe(KEY_B.id));
    expect(getTrustedRecoveryKey()).toBeNull();
    expect(container.innerHTML).toBe("");
  });

  it("Key disabled while the SDK is open", async () => {
    const { recovery, key } = await issuedKey();
    const tofu = getTofuStore(frame.identity.ownerId!);
    await tofu.checkKey(RECOVERY_KEY_PIN_NAME, key.publicKey);
    await tofu.setExtras(RECOVERY_KEY_PIN_NAME, { keyId: key.id, origin: "confirmed" });
    await renderWith(key);
    expect(getTrustedRecoveryKey()).toMatchObject({ id: key.id });

    await renderWith({ ...key, state: "disabled" });

    expect(getTrustedRecoveryKey()).toBeNull();
    const { dek, read } = await openIssued(recovery, key.id);
    expect(await read).toEqual(dek);
    expect(container.innerHTML).toBe("");
    expect(toastr.info).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it.each(["active", "disabled"])("Issued file on a device without a pin: %s key", async (state) => {
    const { recovery, key } = await issuedKey();
    await getTofuStore(frame.identity.ownerId!).checkKey(
      RECOVERY_KEY_PIN_NAME,
      KEY_B.publicKey,
    );
    await renderWith({ ...key, state });

    const { read, writes } = await openIssued(recovery, key.id);

    await expect(read).rejects.toBeInstanceOf(OrganizationKeyNotTrustedError);
    expect(container.innerHTML).toBe("");
    expect(toastr.info).not.toHaveBeenCalled();
    expect(pinRequests.write).not.toHaveBeenCalled();
    for (const write of writes) expect(write).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  describe("Issued file and a former key whose words may be known", () => {
    const former = async () => {
      const { recovery, key } = await issuedKey();
      const tofu = getTofuStore(frame.identity.ownerId!);
      await tofu.checkKey(RECOVERY_KEY_PIN_NAME, key.publicKey);
      await tofu.setExtras(RECOVERY_KEY_PIN_NAME, { keyId: key.id, origin: "confirmed" });
      const changed: TRecoveryKey = {
        ...KEY_B,
        formerKeys: [{ id: key.id, phraseMayBeKnown: true }],
      };
      return { recovery, key, changed };
    };
    const expectClosed = async (recovery: IdentityKeyPair, keyId: string) => {
      const { read } = await openIssued(recovery, keyId);
      // The own entry stays closed, so Common:RequestAccessAgain is offered for the file.
      await expect(read).rejects.toMatchObject({
        name: "OrganizationKeyNotTrustedError",
        entryClosed: true,
      });
      expect(container.innerHTML).toBe("");
      expect(toastr.info).not.toHaveBeenCalled();
      expect(deleteOwnFileEncryptionKey).not.toHaveBeenCalled();
    };
    afterEach(() => {
      vi.restoreAllMocks();
      noteRecoveryKeyOfSettings(null);
    });

    it("Marked key", async () => {
      const { recovery, key, changed } = await former();
      await renderWith(changed);

      await expectClosed(recovery, key.id);
    });

    it("Page open during the change", async () => {
      const { recovery, key, changed } = await former();
      const Settings = () => {
        const store = useFilesSettingsStore();
        React.useEffect(() => store.setFilesSettings({ recoveryKey: key } as never), [store]);
        return <RecoveryKeyTrustEffect />;
      };
      container = document.createElement("div");
      root = createRoot(container);
      await act(async () =>
        root?.render(
          <FilesSettingsStoreContextProvider>
            <Settings />
          </FilesSettingsStoreContextProvider>,
        ),
      );
      const { dek, read } = await openIssued(recovery, key.id);
      expect(await read).toEqual(dek);
      expect(getSettingsFiles).not.toHaveBeenCalled();

      vi.mocked(getSettingsFiles).mockResolvedValue({ recoveryKey: changed } as never);
      const announced = socket.on.mock.calls.filter(([name]) => name === "s:change-recovery-key");
      await act(async () => announced.at(-1)?.[1]({ id: KEY_B.id, state: "active" }));

      expect(getSettingsFiles).toHaveBeenCalledTimes(1);
      await expectClosed(recovery, key.id);
    });
  });

  it("Issued file on a device that only saw the key", async () => {
    const { recovery, key } = await issuedKey();
    await renderWith(key);

    const { read, writes } = await openIssued(recovery, key.id);

    await expect(read).rejects.toBeInstanceOf(OrganizationKeyNotTrustedError);
    expect(container.innerHTML).toBe("");
    expect(getTrustedRecoveryKey()).toMatchObject({ id: key.id });
    expect(
      (await getTofuStore(frame.identity.ownerId!).readKeys(RECOVERY_KEY_PIN_NAME))?.[0].origin,
    ).toBe("first-seen");
    for (const write of writes) expect(write).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("An own entry that does not open stays: Editor, link visitor and SDK", async () => {
    const { key } = await issuedKey();
    const tofu = getTofuStore(frame.identity.ownerId!);
    await tofu.checkKey(RECOVERY_KEY_PIN_NAME, key.publicKey);
    await tofu.setExtras(RECOVERY_KEY_PIN_NAME, { keyId: key.id, origin: "confirmed" });
    await renderWith(key);

    const { read } = await openIssued(await generateIdentityKeyPair(), key.id);

    await expect(read).rejects.toBeInstanceOf(OrganizationKeyNotTrustedError);
    expect(deleteOwnFileEncryptionKey).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("SDK on a portal without a recovery key", async () => {
    await renderWith();

    expect(container.innerHTML).toBe("");
    expect(pinRequests.read).not.toHaveBeenCalled();
    expect(pinRequests.write).not.toHaveBeenCalled();
  });

  it("Portal settings of the organization key", () => {
    const sources = join(process.cwd(), "src");
    const files = (readdirSync(sources, { recursive: true }) as string[]).filter(
      (name) => /\.(ts|tsx)$/.test(name) && !/\.(test|stories)\./.test(name),
    );
    const requests = [
      "getRecoveryKeyAdmins",
      "setRecoveryKeyAdmins",
      "getRecoveryKeyRooms",
      "addRecoveryRoomMember",
      "setRecoveryRoomOwner",
      "getRecoveryKeyRoomWraps",
      "getRecoveryKeyFileHeaders",
      "deleteRecoveryKeyWraps",
      "setRecoveryKeyVerified",
      "setRecoveryKeyRoomWraps",
      "deleteFormerRecoveryKeyWraps",
      "getFormerRecoveryKeyUsers",
      "recovery-key-verify",
    ];

    expect(files.length).toBeGreaterThan(50);
    const found = files.flatMap((name) => {
      const text = readFileSync(join(sources, name), "utf-8");
      return requests.filter((request) => text.includes(request)).map((request) => `${name}: ${request}`);
    });
    expect(found).toEqual([]);
  });
});
