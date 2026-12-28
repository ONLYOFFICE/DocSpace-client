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

import { act, render } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { Provider } from "mobx-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const encryption = vi.hoisted(() => ({
  hasConfiguredKey: false,
  keysLoaded: false,
  isUnlocked: false,
  requireIdentity: (() => Promise.resolve(null)) as () => Promise<unknown>,
  providerProps: null as Record<string, unknown> | null,
  recoveryKeyOpensFiles: null as boolean | null,
}));

vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => encryption,
  EncryptionProvider: (props: Record<string, unknown>) => {
    encryption.providerProps = props;
    encryption.recoveryKeyOpensFiles = useRecoveryKeyOpensFiles();
    return null;
  },
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { info: vi.fn(), warning: vi.fn(), error: vi.fn(), clear: vi.fn() },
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
vi.mock("@docspace/shared/api/privacy", () => ({
  getEncryptionKeys: vi.fn(),
  getRecoveryKeyPin: vi.fn(),
  setRecoveryKeyPin: vi.fn(),
}));
vi.mock("@docspace/shared/hooks/useDeviceRecordPruning", () => ({
  useDeviceRecordPruning: vi.fn(),
}));

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { useDeviceRecordPruning } from "@docspace/shared/hooks/useDeviceRecordPruning";

import { NoAccessError } from "@docspace/shared/services/encryption/errors";
import {
  reportPotentialGhostState,
  resetGhostStateGate,
} from "@docspace/shared/services/encryption/ghost-state-notifier";

import { roomUnlockRequest } from "SRC_DIR/helpers/roomUnlockRequest";
import {
  HasRecoveryKeyContext,
  hasActiveRecoveryKey,
  useRecoveryKeyOpensFiles,
} from "@docspace/shared/context/recovery-key";
import { resetRecoveryKeyTrust } from "@docspace/shared/services/encryption/recovery-key-trust";

const wrapperModule = await import("../EncryptionProviderWrapper");
const EncryptionProviderWrapper =
  wrapperModule.default as unknown as React.ComponentType<{
    children?: React.ReactNode;
  }>;
const DeviceSetupHintEffect =
  wrapperModule.DeviceSetupHintEffect as unknown as React.ComponentType;
const RoomUnlockEffect =
  wrapperModule.RoomUnlockEffect as unknown as React.ComponentType;
const GhostStateToastEffect =
  wrapperModule.GhostStateToastEffect as unknown as React.ComponentType;

const KEY = { id: "key-1", publicKey: "pub", privateKeyEnc: "enc" };

const PRIVATE_FOLDER = { private: true };

const hint = (
  <Provider selectedFolderStore={PRIVATE_FOLDER}>
    <DeviceSetupHintEffect />
  </Provider>
);

const renderHint = () => render(hint);

const renderWrapper = (encryptionKeys: unknown) =>
  render(
    <Provider userStore={{ encryptionKeys, user: { id: "me" } }}>
      <EncryptionProviderWrapper />
    </Provider>,
  );

describe("Device setup hint on entering a private room without keys", () => {
  beforeEach(() => {
    sessionStorage.clear();
    encryption.hasConfiguredKey = false;
    encryption.keysLoaded = true;
  });

  it("First private room this session", () => {
    renderHint();

    expect(toastr.info).toHaveBeenCalledTimes(1);
  });

  it("Second room same session", () => {
    renderHint().unmount();
    renderHint();

    expect(toastr.info).toHaveBeenCalledTimes(1);
  });

  it("Key list not known", () => {
    encryption.keysLoaded = false;
    renderHint().unmount();

    expect(toastr.info).not.toHaveBeenCalled();

    // The list arrived empty: the hint was not spent while it was unknown.
    encryption.keysLoaded = true;
    renderHint();

    expect(toastr.info).toHaveBeenCalledTimes(1);
  });

  it("shows no hint to a user who holds a key", () => {
    encryption.hasConfiguredKey = true;
    renderHint();

    expect(toastr.info).not.toHaveBeenCalled();
  });
});

describe("A locked key is shown in a private room: the entry request", () => {
  const ROOM = 9100;

  const renderEffect = (isPrivate = true) => {
    const sync = vi.fn();
    render(
      <Provider
        selectedFolderStore={{ id: ROOM }}
        treeFoldersStore={{ isPrivacyFolder: isPrivate }}
        filesStore={{ syncEncryptedRoom: sync }}
      >
        <RoomUnlockEffect />
      </Provider>,
    );
    return sync;
  };

  beforeEach(() => {
    roomUnlockRequest.reset();
    encryption.hasConfiguredKey = true;
    encryption.keysLoaded = true;
    encryption.isUnlocked = false;
  });

  it("pending while the entry request is open", async () => {
    let answer!: (identity: unknown) => void;
    encryption.requireIdentity = vi.fn(
      () => new Promise((resolve) => (answer = resolve)),
    );

    renderEffect();

    expect(encryption.requireIdentity).toHaveBeenCalledTimes(1);
    expect(roomUnlockRequest.settledRoomId).toBeNull();

    await act(async () => answer(null));

    expect(roomUnlockRequest.settledRoomId).toBe(ROOM);
  });

  it("settled after a cancel, without the room sync", async () => {
    encryption.requireIdentity = vi.fn(async () => null);

    const sync = renderEffect();
    await act(async () => {});

    expect(roomUnlockRequest.settledRoomId).toBe(ROOM);
    expect(sync).not.toHaveBeenCalled();
  });

  it("settled at once, without a prompt, when the key is unlocked", () => {
    encryption.isUnlocked = true;
    encryption.requireIdentity = vi.fn(async () => null);

    renderEffect();

    expect(encryption.requireIdentity).not.toHaveBeenCalled();
    expect(roomUnlockRequest.settledRoomId).toBe(ROOM);
  });

  it("asks nothing of a user without a key", () => {
    encryption.hasConfiguredKey = false;
    encryption.requireIdentity = vi.fn(async () => null);

    renderEffect();

    expect(encryption.requireIdentity).not.toHaveBeenCalled();
    expect(roomUnlockRequest.settledRoomId).toBeNull();
  });

  it("forgets the answer outside private rooms", () => {
    roomUnlockRequest.settle(ROOM);

    renderEffect(false);

    expect(roomUnlockRequest.settledRoomId).toBeNull();
  });

  const FOLDER = 9200;
  const OTHER_ROOM = 9300;

  type TFolder = { id: number; rootRoomId: number };

  const renderAt = (start: TFolder) => {
    // The folder of a private room is not private itself; its room is.
    const folder = observable({ private: false, ...start });
    render(
      <Provider
        selectedFolderStore={folder}
        treeFoldersStore={{ isPrivacyFolder: true }}
        filesStore={{ syncEncryptedRoom: vi.fn() }}
      >
        <RoomUnlockEffect />
      </Provider>,
    );
    return async (next: TFolder) => {
      await act(async () => {
        runInAction(() => Object.assign(folder, next));
      });
    };
  };

  it("Subfolder after a cancelled prompt", async () => {
    encryption.requireIdentity = vi.fn(async () => null);
    const open = renderAt({ id: ROOM, rootRoomId: ROOM });
    await act(async () => {});
    expect(encryption.requireIdentity).toHaveBeenCalledTimes(1);

    await open({ id: FOLDER, rootRoomId: ROOM });

    expect(encryption.requireIdentity).toHaveBeenCalledTimes(1);
    expect(roomUnlockRequest.settledRoomId).toBe(ROOM);
  });

  it("Back to the root of the room", async () => {
    encryption.requireIdentity = vi.fn(async () => null);
    const open = renderAt({ id: ROOM, rootRoomId: ROOM });
    await act(async () => {});
    await open({ id: FOLDER, rootRoomId: ROOM });

    await open({ id: ROOM, rootRoomId: ROOM });

    expect(encryption.requireIdentity).toHaveBeenCalledTimes(1);
    expect(roomUnlockRequest.settledRoomId).toBe(ROOM);
  });

  it("Another private room", async () => {
    encryption.requireIdentity = vi.fn(async () => null);
    const open = renderAt({ id: FOLDER, rootRoomId: ROOM });
    await act(async () => {});
    expect(roomUnlockRequest.settledRoomId).toBe(ROOM);

    await open({ id: OTHER_ROOM, rootRoomId: OTHER_ROOM });

    expect(encryption.requireIdentity).toHaveBeenCalledTimes(2);
    expect(roomUnlockRequest.settledRoomId).toBe(OTHER_ROOM);
  });
});

describe("EncryptionProviderWrapper tells the provider whether the key list is known", () => {
  it.each([
    ["not read or failed", null, false],
    ["known empty", [], true],
    ["known with a key", [KEY], true],
  ])("%s", (_name, keys, keysLoaded) => {
    renderWrapper(keys);

    expect(encryption.providerProps?.keysLoaded).toBe(keysLoaded);
  });
});

describe("Removing the key removes what this device keeps of it", () => {
  it("Key removed on another device", () => {
    renderWrapper([KEY]);

    expect(useDeviceRecordPruning).toHaveBeenLastCalledWith("me", [KEY]);
  });

  it("Key removed on another device: a list not known prunes nothing on its account", () => {
    renderWrapper(undefined);

    expect(useDeviceRecordPruning).toHaveBeenLastCalledWith("me", null);
  });
});

describe("Other tabs read the key list again after a key change", () => {
  const RESEALED = { ...KEY, privateKeyEnc: "enc-new" };

  const renderWithStore = (read: () => Promise<unknown>) => {
    const userStore = observable({
      encryptionKeys: [KEY] as unknown[] | null,
      user: { id: "me" },
      clearEncryptionKeys() {
        userStore.encryptionKeys = null;
      },
      ensureEncryptionKeys: async () => {
        const keys = await read().catch(() => null);
        runInAction(() => {
          if (keys) userStore.encryptionKeys = keys as unknown[];
        });
        return keys;
      },
    });
    render(
      <Provider userStore={userStore}>
        <EncryptionProviderWrapper />
      </Provider>,
    );
    return userStore;
  };

  const keysChanged = async () => {
    await act(async () => {
      (encryption.providerProps?.onKeysChanged as () => void)();
    });
  };

  it("New passphrase in the other tab", async () => {
    let answer!: (keys: unknown) => void;
    renderWithStore(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );

    await keysChanged();
    // Until the read answers, the list is not known.
    expect(encryption.providerProps?.keysLoaded).toBe(false);
    expect(encryption.providerProps?.userKeys).toBeNull();

    await act(async () => {
      answer([RESEALED]);
    });
    expect(encryption.providerProps?.userKeys).toEqual({
      publicKey: "pub",
      privateKeyEnc: "enc-new",
      userId: "me",
    });
  });

  it("Key deleted while Keys management is open elsewhere", async () => {
    renderWithStore(() => Promise.resolve([]));

    await keysChanged();

    expect(encryption.providerProps?.keysLoaded).toBe(true);
    expect(encryption.providerProps?.userKeys).toBeNull();
  });

  it("Read fails in the other tab", async () => {
    renderWithStore(() => Promise.reject(new Error("500")));

    await keysChanged();

    expect(encryption.providerProps?.keysLoaded).toBe(false);
    expect(encryption.providerProps?.userKeys).toBeNull();
  });
});

describe("Unreadable file", () => {
  beforeEach(() => {
    sessionStorage.clear();
    resetGhostStateGate();
  });

  afterEach(() => vi.unstubAllGlobals());

  type ToastContent = React.ReactElement<{
    i18nKey: string;
    components: React.ReactElement<{ onClick: () => void }>[];
  }>;

  it("warns with a link to Keys management", () => {
    const location = { href: "/rooms/shared" };
    vi.stubGlobal("location", location);
    render(<GhostStateToastEffect />);

    reportPotentialGhostState(new NoAccessError());

    expect(toastr.warning).toHaveBeenCalledTimes(1);
    const content = vi.mocked(toastr.warning).mock.calls[0][0] as ToastContent;
    expect(content.props.i18nKey).toBe("Common:GhostStateDetected");

    content.props.components[0].props.onClick();

    expect(toastr.clear).toHaveBeenCalledTimes(1);
    expect(location.href).toBe("/profile/encryption");
  });

  it("clears the handler on unmount", () => {
    const view = render(<GhostStateToastEffect />);
    view.unmount();

    reportPotentialGhostState(new NoAccessError());

    expect(toastr.warning).not.toHaveBeenCalled();
  });
});

describe("Texts that say access cannot be restored have a wording for a portal with a recovery key: ghost-state toast", () => {
  beforeEach(() => {
    sessionStorage.clear();
    resetGhostStateGate();
  });

  const keyWith = (hasRecoveryKey: boolean) => {
    render(
      <HasRecoveryKeyContext.Provider value={hasRecoveryKey}>
        <GhostStateToastEffect />
      </HasRecoveryKeyContext.Provider>,
    );
    reportPotentialGhostState(new NoAccessError());
    return (
      vi.mocked(toastr.warning).mock.calls[0][0] as React.ReactElement<{
        i18nKey: string;
      }>
    ).props.i18nKey;
  };

  it("Without a recovery key the text is the former one", () => {
    expect(keyWith(false)).toBe("Common:GhostStateDetected");
  });

  it("With a recovery key the text is the new one", () => {
    expect(keyWith(true)).toBe("Common:GhostStateDetectedWithRecoveryKey");
  });
});

describe("Texts about who can open the files have a wording for a portal with a recovery key: the flag the client gives its pages", () => {
  const flagWith = (activeRecoveryKey: unknown, disabledRecoveryKey: unknown = null) => {
    render(
      <Provider
        userStore={{ encryptionKeys: [KEY], user: { id: "me" } }}
        filesSettingsStore={{ activeRecoveryKey, disabledRecoveryKey }}
        appsStore={{ isLoaded: true, isPrivateRoomsSectionAvailable: true }}
      >
        <EncryptionProviderWrapper>
          <span />
        </EncryptionProviderWrapper>
      </Provider>,
    );
    return hasActiveRecoveryKey();
  };

  it("Link visitor", () => {
    // A visitor's files settings carry no recovery key.
    expect(flagWith(null)).toBe(false);
    expect(encryption.recoveryKeyOpensFiles).toBe(false);
  });

  it("With a recovery key the text is the new one", () => {
    expect(
      flagWith({ id: "rk", publicKey: "pub", fingerprint: "ab" }),
    ).toBe(true);
    expect(encryption.recoveryKeyOpensFiles).toBe(true);
  });

  it("Key disabled and not deleted yet", () => {
    expect(
      flagWith(null, { id: "rk", publicKey: "pub", fingerprint: "ab" }),
    ).toBe(false);
    expect(encryption.recoveryKeyOpensFiles).toBe(true);
  });
});

describe("First sight of the recovery key is announced once: the wrapper on a portal without a recovery key", () => {
  it("renders nothing about the recovery key and requests nothing", async () => {
    const { getRecoveryKeyPin, setRecoveryKeyPin } = await import(
      "@docspace/shared/api/privacy"
    );
    render(
      <Provider
        userStore={{ encryptionKeys: [KEY], user: { id: "me" } }}
        filesSettingsStore={{ activeRecoveryKey: null }}
        appsStore={{ isLoaded: true, isPrivateRoomsSectionAvailable: true }}
      >
        <EncryptionProviderWrapper />
      </Provider>,
    );
    const children = encryption.providerProps?.children as React.ReactNode;

    const { container } = render(
      <Provider
        userStore={{ encryptionKeys: [KEY], user: { id: "me" } }}
        filesSettingsStore={{ activeRecoveryKey: null }}
        appsStore={{ isLoaded: true, isPrivateRoomsSectionAvailable: true }}
        selectedFolderStore={PRIVATE_FOLDER}
      >
        {children}
      </Provider>,
    );
    await act(async () => {});

    expect(container).toBeEmptyDOMElement();
    expect(getRecoveryKeyPin).not.toHaveBeenCalled();
    expect(setRecoveryKeyPin).not.toHaveBeenCalled();
  });
});

describe("The editor and the link visitor page take no part in recovery-key trust", () => {
  const ACTIVE_KEY = {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    publicKey: btoa("recovery".padEnd(32, ".")),
    fingerprint: "0123456789abcdef0123456789abcdef",
  };
  const unlocked = encryption as typeof encryption & { getIdentity?: () => unknown };

  /** The wrapper and what it mounts, rendered at `path` with an active key and an unlocked personal key. */
  const renderAt = async (path: string) => {
    window.history.pushState({}, "", path);
    const stores = {
      userStore: { encryptionKeys: [KEY], user: { id: "11111111-1111-4111-8111-111111111111" } },
      filesSettingsStore: { activeRecoveryKey: ACTIVE_KEY },
      appsStore: { isLoaded: true, isPrivateRoomsSectionAvailable: true },
    };
    render(
      <Provider {...stores}>
        <EncryptionProviderWrapper />
      </Provider>,
    );
    const children = encryption.providerProps?.children as React.ReactNode;
    render(<Provider {...stores}>{children}</Provider>);
    await act(async () => {});
  };

  beforeEach(() => {
    unlocked.isUnlocked = true;
    unlocked.getIdentity = () => ({
      publicKey: new Uint8Array(32),
      privateKey: new Uint8Array(32),
    });
  });

  afterEach(() => {
    window.history.pushState({}, "", "/");
    unlocked.isUnlocked = false;
    delete unlocked.getIdentity;
    resetRecoveryKeyTrust();
  });

  it("Link visitor signed in with an unlocked key", async () => {
    const { getRecoveryKeyPin, setRecoveryKeyPin } = await import(
      "@docspace/shared/api/privacy"
    );

    await renderAt("/share/encrypted");

    expect(getRecoveryKeyPin).not.toHaveBeenCalled();
    expect(setRecoveryKeyPin).not.toHaveBeenCalled();
    expect(toastr.info).not.toHaveBeenCalled();
  });

  it("asks for the pin record on any other page of the same user", async () => {
    const { getRecoveryKeyPin } = await import("@docspace/shared/api/privacy");

    await renderAt("/rooms/shared");

    await vi.waitFor(() => expect(getRecoveryKeyPin).toHaveBeenCalled());
  });
});
