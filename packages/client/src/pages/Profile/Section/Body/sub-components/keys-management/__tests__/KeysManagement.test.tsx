// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const flow = () => ({ request: vi.fn(), isPending: false, modals: null });
  return {
    encryption: {
      isUnlocked: true,
      lock: vi.fn(),
      getIdentity: vi.fn(),
      requireIdentity: vi.fn(),
      publicKey: "pub",
    },
    writtenAt: null as number | null,
    passkeyAvailable: false,
    passkeyEnrolled: false,
    generate: flow(),
    importFlow: { ...flow(), fileInput: null },
    recover: { ...flow(), available: true },
    reset: { ...flow(), available: false },
    remove: { ...flow(), pendingId: null },
    deleteUnused: { ...flow(), unusedCount: 0 },
    exportFlow: flow(),
    rotate: flow(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    getEncryptionKeys: vi.fn(),
  };
});

vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => mocks.encryption,
}));
vi.mock("@docspace/shared/services/encryption/device-unlock-store", () => ({
  DEVICE_UNLOCK_MAX_AGE_MS: 30 * 24 * 60 * 60 * 1000,
  forgetDeviceUnlock: vi.fn(async () => {}),
  getDeviceUnlockWrittenAt: vi.fn(async () => mocks.writtenAt),
}));
vi.mock("@docspace/shared/services/encryption/lock-broadcast", () => ({
  broadcastLock: vi.fn(),
}));
vi.mock("@docspace/shared/services/encryption/passkey-unlock", () => ({
  isPasskeyUnlockAvailable: vi.fn(async () => mocks.passkeyAvailable),
  hasPasskeyUnlock: vi.fn(async () => mocks.passkeyEnrolled),
  enrollPasskeyUnlock: vi.fn(),
  removePasskeyUnlock: vi.fn(async () => {}),
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  getEncryptionKeys: mocks.getEncryptionKeys,
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: mocks.toastSuccess, error: mocks.toastError },
}));
vi.mock("../KeysList", () => ({
  KeysList: ({
    keyState,
    keys,
    noKeyActions,
    unlockAction,
  }: {
    keyState?: string;
    keys: unknown[] | null;
    noKeyActions?: React.ReactNode;
    unlockAction?: React.ReactNode;
  }) => (
    <div
      data-testid="keys_list"
      data-key-state={keyState ?? "none"}
      data-keys={keys === null ? "unknown" : String(keys.length)}
    >
      {keys?.length === 0 ? noKeyActions : null}
      {keyState === "locked" ? unlockAction : null}
    </div>
  ),
}));
vi.mock("@docspace/shared/dialogs/key-generation", () => ({
  useGenerateKeyFlow: () => mocks.generate,
}));
vi.mock("@docspace/shared/dialogs/key-recovery", () => ({
  useRecoverKeyFlow: () => mocks.recover,
}));
vi.mock("../flows/useImportKeyFlow", () => ({
  useImportKeyFlow: () => mocks.importFlow,
}));
vi.mock("../flows/useDeleteKeyFlow", () => ({
  useDeleteKeyFlow: () => mocks.remove,
}));
vi.mock("../flows/useDeleteUnusedKeysFlow", () => ({
  useDeleteUnusedKeysFlow: () => mocks.deleteUnused,
}));
vi.mock("../flows/useExportKeyFlow", () => ({
  useExportKeyFlow: () => mocks.exportFlow,
}));
vi.mock("../flows/useRotatePassphraseFlow", () => ({
  useRotatePassphraseFlow: () => mocks.rotate,
}));
vi.mock("../flows/useResetKeysFlow", () => ({
  useResetKeysFlow: () => mocks.reset,
}));

import { forgetDeviceUnlock } from "@docspace/shared/services/encryption/device-unlock-store";
import { broadcastLock } from "@docspace/shared/services/encryption/lock-broadcast";
import {
  enrollPasskeyUnlock,
  removePasskeyUnlock,
} from "@docspace/shared/services/encryption/passkey-unlock";

import {
  HasDisabledRecoveryKeyContext,
  HasRecoveryKeyContext,
} from "@docspace/shared/context/recovery-key";

import KeysManagement from "../KeysManagement";

const KEY = {
  id: "22222222-2222-2222-2222-222222222222",
  publicKey: "pub",
  privateKeyEnc: "enc",
  date: "2026-10-01T00:00:00",
};

const renderPage = (
  keys: (typeof KEY)[] | null,
  setUserEncryptionKeys = vi.fn(),
) =>
  render(
    <Provider
      userStore={{
        encryptionKeys: keys,
        setUserEncryptionKeys,
        user: { id: "user-1", email: "user@example.com" },
      }}
    >
      <KeysManagement />
    </Provider>,
  );

const action = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  mocks.encryption.isUnlocked = true;
  mocks.writtenAt = null;
  mocks.passkeyAvailable = false;
  mocks.passkeyEnrolled = false;
  mocks.encryption.getIdentity.mockReset();
  mocks.recover.available = true;
  mocks.getEncryptionKeys.mockResolvedValue([]);
});

describe("KeysManagement", () => {
  it("No key yet", async () => {
    const user = userEvent.setup();
    renderPage([]);

    action("Common:GenerateNewKey").focus();
    await user.tab();
    expect(action("Common:ImportKey")).toHaveFocus();
    await user.tab();
    expect(action("Common:UseRecoveryPhrase")).toHaveFocus();
  });

  it("Text actions announced", async () => {
    mocks.writtenAt = Date.now();
    const { unmount } = renderPage([KEY]);

    expect(
      await screen.findByText("Common:DeviceUnlockRememberedUntil"),
    ).toBeInTheDocument();
    expect(action("Common:LockNow")).toBeInTheDocument();
    expect(action("Common:UseRecoveryPhrase")).toBeInTheDocument();

    unmount();
    renderPage([]);

    expect(action("Common:ImportKey")).toBeInTheDocument();
  });

  it("Lock with Space", async () => {
    const user = userEvent.setup();
    renderPage([KEY]);
    let scrollKept = false;
    const listener = (e: KeyboardEvent) => {
      if (e.key === " ") scrollKept = e.defaultPrevented;
    };
    document.addEventListener("keydown", listener);

    action("Common:LockNow").focus();
    await user.keyboard(" ");
    document.removeEventListener("keydown", listener);

    expect(mocks.encryption.lock).toHaveBeenCalledTimes(1);
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Common:EncryptionLocked");
    expect(scrollKept).toBe(true);
  });

  it("Passkey toggle", async () => {
    mocks.passkeyAvailable = true;
    renderPage([KEY]);

    const toggle = await screen.findByRole("checkbox", {
      name: "Common:PasskeyUnlockLabel",
    });

    expect(toggle).not.toBeChecked();
  });

  describe("Passkey unlock", () => {
    const passkeyToggle = () =>
      screen.findByRole("checkbox", { name: "Common:PasskeyUnlockLabel" });

    it("Enrol", async () => {
      const user = userEvent.setup();
      const identity = { userId: "user-1" };
      mocks.passkeyAvailable = true;
      mocks.encryption.getIdentity.mockReturnValue(identity);
      vi.mocked(enrollPasskeyUnlock).mockResolvedValueOnce("ok");
      renderPage([KEY]);

      await user.click(await passkeyToggle());

      await waitFor(() =>
        expect(mocks.toastSuccess).toHaveBeenCalledWith("Common:PasskeyEnabled"),
      );
      expect(enrollPasskeyUnlock).toHaveBeenCalledWith(
        "user-1",
        "pub",
        identity,
        expect.objectContaining({ userName: "user@example.com" }),
      );
      expect(await passkeyToggle()).toBeChecked();
    });

    it("Enrol fails", async () => {
      const user = userEvent.setup();
      mocks.passkeyAvailable = true;
      mocks.encryption.getIdentity.mockReturnValue({ userId: "user-1" });
      vi.mocked(enrollPasskeyUnlock).mockResolvedValueOnce("failed");
      renderPage([KEY]);

      await user.click(await passkeyToggle());

      await waitFor(() =>
        expect(mocks.toastError).toHaveBeenCalledWith(
          "Common:PasskeyEnrollFailed",
        ),
      );
      expect(mocks.toastSuccess).not.toHaveBeenCalled();
      expect(await passkeyToggle()).not.toBeChecked();
    });

    it("Remove", async () => {
      const user = userEvent.setup();
      mocks.passkeyAvailable = true;
      mocks.passkeyEnrolled = true;
      renderPage([KEY]);
      const toggle = await passkeyToggle();
      await waitFor(() => expect(toggle).toBeChecked());

      await user.click(toggle);

      await waitFor(() =>
        expect(mocks.toastSuccess).toHaveBeenCalledWith(
          "Common:PasskeyDisabled",
        ),
      );
      expect(removePasskeyUnlock).toHaveBeenCalledWith("user-1");
      expect(enrollPasskeyUnlock).not.toHaveBeenCalled();
      expect(await passkeyToggle()).not.toBeChecked();
    });
  });

  it("Device section", async () => {
    const user = userEvent.setup();
    mocks.passkeyAvailable = true;
    mocks.writtenAt = Date.now();
    renderPage([KEY]);
    const toggle = await screen.findByRole("checkbox", {
      name: "Common:PasskeyUnlockLabel",
    });
    await screen.findByText("Common:DeviceUnlockRememberedUntil");

    within(screen.getByRole("group", { name: "Common:AutoLockLabel" }))
      .getByRole("button")
      .focus();
    await user.tab();
    expect(toggle).toHaveFocus();
    await user.tab();
    expect(action("Common:LockNow")).toHaveFocus();
  });

  it("Device section while locked", async () => {
    const user = userEvent.setup();
    mocks.encryption.isUnlocked = false;
    mocks.writtenAt = Date.now();
    renderPage([KEY]);
    const forget = await screen.findByRole("button", {
      name: "Common:ForgetDeviceButton",
    });

    within(screen.getByRole("group", { name: "Common:AutoLockLabel" }))
      .getByRole("button")
      .focus();
    await user.tab();
    expect(forget).toHaveFocus();
  });

  it("Locked key: the lock settings are disabled", async () => {
    mocks.encryption.isUnlocked = false;
    mocks.passkeyAvailable = true;
    renderPage([KEY]);

    expect(
      await screen.findByRole("checkbox", { name: "Common:PasskeyUnlockLabel" }),
    ).toBeDisabled();
    expect(
      screen
        .getByRole("group", { name: "Common:AutoLockLabel" })
        .querySelector("[aria-disabled='true'], [disabled], .disabled"),
    ).not.toBeNull();
  });

  it("Unlocked key: the lock settings answer", async () => {
    mocks.passkeyAvailable = true;
    renderPage([KEY]);

    expect(
      await screen.findByRole("checkbox", { name: "Common:PasskeyUnlockLabel" }),
    ).toBeEnabled();
    expect(
      screen
        .getByRole("group", { name: "Common:AutoLockLabel" })
        .querySelector("[aria-disabled='true'], [disabled], .disabled"),
    ).toBeNull();
  });

  it("Remembered device, identity unlocked", async () => {
    mocks.writtenAt = Date.now();
    renderPage([KEY]);

    expect(
      await screen.findByText("Common:DeviceUnlockRememberedUntil"),
    ).toBeInTheDocument();
    expect(action("Common:LockNow")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Common:ForgetDeviceButton" }),
    ).not.toBeInTheDocument();
  });

  it("Remembered device, identity locked", async () => {
    mocks.encryption.isUnlocked = false;
    mocks.writtenAt = Date.now();
    renderPage([KEY]);

    expect(
      await screen.findByText("Common:DeviceUnlockRememberedUntil"),
    ).toBeInTheDocument();
    expect(action("Common:ForgetDeviceButton")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Common:LockNow" }),
    ).not.toBeInTheDocument();
  });

  it("Remembered until right after the unlock", async () => {
    const userStore = {
      encryptionKeys: [KEY],
      setUserEncryptionKeys: vi.fn(),
      user: { id: "user-1", email: "user@example.com" },
    };
    // The mocked context is not reactive: a changed prop stands in for the
    // update the encryption provider sends on the unlock.
    const page = (tick: number) => (
      <Provider userStore={userStore}>
        <KeysManagement {...({ tick } as object)} />
      </Provider>
    );
    mocks.encryption.isUnlocked = false;
    const view = render(page(0));
    expect(
      screen.queryByText("Common:DeviceUnlockRememberedUntil"),
    ).not.toBeInTheDocument();

    // The provider reports the unlock once the record is written.
    mocks.writtenAt = Date.now();
    mocks.encryption.isUnlocked = true;
    view.rerender(page(1));

    expect(
      await screen.findByText("Common:DeviceUnlockRememberedUntil"),
    ).toBeInTheDocument();
  });

  it("Forget device", async () => {
    const user = userEvent.setup();
    mocks.encryption.isUnlocked = false;
    mocks.writtenAt = Date.now();
    renderPage([KEY]);
    await screen.findByText("Common:DeviceUnlockRememberedUntil");

    await user.click(action("Common:ForgetDeviceButton"));

    await waitFor(() =>
      expect(mocks.toastSuccess).toHaveBeenCalledWith(
        "Common:DeviceUnlockForgotten",
      ),
    );
    expect(
      screen.queryByText("Common:DeviceUnlockRememberedUntil"),
    ).not.toBeInTheDocument();
  });

  it("Forget device in another tab", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    vi.mocked(forgetDeviceUnlock).mockImplementationOnce(async () => {
      order.push("forget");
    });
    vi.mocked(broadcastLock).mockImplementationOnce(() => {
      order.push("lock");
    });
    mocks.encryption.isUnlocked = false;
    mocks.writtenAt = Date.now();
    renderPage([KEY]);

    await user.click(
      await screen.findByRole("button", { name: "Common:ForgetDeviceButton" }),
    );

    await waitFor(() => expect(broadcastLock).toHaveBeenCalledWith("user-1"));
    expect(order).toEqual(["forget", "lock"]);
  });
});

describe("Keys management opens with an introduction", () => {
  it("User with a key", () => {
    renderPage([KEY]);

    expect(screen.getByTestId("keys_management_intro")).toHaveTextContent(
      "Common:KeysManagementIntro",
    );
  });

  it("User without a key", () => {
    renderPage([]);

    expect(screen.getByTestId("keys_management_intro")).toHaveTextContent(
      "Common:KeysManagementIntro",
    );
  });
});

describe("Keys management shows whether the key is locked", () => {
  const keyState = () =>
    screen.getByTestId("keys_list").getAttribute("data-key-state");

  it("Locked key", () => {
    mocks.encryption.isUnlocked = false;
    renderPage([KEY]);

    expect(keyState()).toBe("locked");
  });

  it("Key locks while the page is open", () => {
    const userStore = {
      encryptionKeys: [KEY],
      setUserEncryptionKeys: vi.fn(),
      user: { id: "user-1", email: "user@example.com" },
    };
    // The mocked context is not reactive: a changed prop stands in for the
    // update the encryption provider sends when the key locks.
    const page = (tick: number) => (
      <Provider userStore={userStore}>
        <KeysManagement {...({ tick } as object)} />
      </Provider>
    );
    const view = render(page(0));
    expect(keyState()).toBe("unlocked");

    mocks.encryption.isUnlocked = false;
    view.rerender(page(1));

    expect(keyState()).toBe("locked");
  });

  it("User without a key", () => {
    mocks.encryption.isUnlocked = false;
    renderPage([]);

    expect(keyState()).toBe("none");
  });
});

describe("Keys management offers to unlock a locked key", () => {
  const unlock = () => screen.queryByTestId("keys_unlock_button");

  it("Unlock from the page", async () => {
    const user = userEvent.setup();
    mocks.encryption.isUnlocked = false;
    mocks.encryption.requireIdentity.mockResolvedValue({ userId: "user-1" });
    renderPage([KEY]);

    await user.click(action("Common:UnlockKey"));

    expect(mocks.encryption.requireIdentity).toHaveBeenCalledTimes(1);
  });

  it("Unlock cancelled", async () => {
    const user = userEvent.setup();
    mocks.encryption.isUnlocked = false;
    mocks.encryption.requireIdentity.mockResolvedValue(null);
    renderPage([KEY]);

    await user.click(action("Common:UnlockKey"));

    expect(unlock()).toBeInTheDocument();
  });

  it("Unlocked key", () => {
    renderPage([KEY]);

    expect(unlock()).toBeNull();
  });

  it("offers nothing to unlock to a user without a key", () => {
    mocks.encryption.isUnlocked = false;
    renderPage([]);

    expect(unlock()).toBeNull();
  });
});

describe("Key lock settings are grouped and explained", () => {
  it("Settings of a user with a key", async () => {
    mocks.passkeyAvailable = true;
    renderPage([KEY]);
    const group = within(screen.getByTestId("key_lock_section"));
    await screen.findByRole("checkbox", { name: "Common:PasskeyUnlockLabel" });

    for (const text of [
      "Common:KeyLock",
      "Common:KeyLockBrowserNote",
      "Common:AutoLockHint",
      "Common:PasskeyUnlockHint",
      "Common:LockNowHint",
    ])
      expect(group.getByText(text)).toBeInTheDocument();
    expect(
      group.getByRole("group", { name: "Common:AutoLockLabel" }),
    ).toBeInTheDocument();
  });

  it("shows no lock settings to a user without a key", () => {
    renderPage([]);

    expect(screen.queryByTestId("key_lock_section")).toBeNull();
  });
});

describe("Reset all keys with a typed token", () => {
  it("Reset block", async () => {
    const user = userEvent.setup();
    mocks.reset.available = true;
    renderPage([KEY]);
    const block = within(screen.getByTestId("reset_keys_block"));

    expect(
      block.getByText("Common:ResetEncryptionKeysTitle"),
    ).toBeInTheDocument();
    expect(block.getByText("Common:ResetEncryptionKeysHint")).toBeInTheDocument();
    await user.click(block.getByRole("button", { name: "Common:ResetKey" }));
    expect(mocks.reset.request).toHaveBeenCalledTimes(1);
    mocks.reset.available = false;
  });
});

describe("Recovery phrase has a block of its own in Keys management", () => {
  it("User with a key", () => {
    renderPage([KEY]);

    const block = screen.getByTestId("recovery_section");
    expect(block).toHaveTextContent("Common:RecoveryPhraseTitle");
    expect(block).toHaveTextContent("Common:RecoveryPhraseSectionText");
    expect(block).toContainElement(action("Common:UseRecoveryPhrase"));
  });

  it("shows no block where recovery is not offered", () => {
    mocks.recover.available = false;
    renderPage([KEY]);

    expect(screen.queryByTestId("recovery_section")).toBeNull();
  });
});

describe("An unknown key list is not shown as no key", () => {
  it("List loading", () => {
    mocks.getEncryptionKeys.mockReturnValue(new Promise(() => {}));
    renderPage(null);

    expect(screen.getByTestId("keys_list")).toHaveAttribute(
      "data-keys",
      "unknown",
    );
  });

  it("List failed", async () => {
    mocks.getEncryptionKeys.mockRejectedValue(new Error("Network Error"));
    renderPage(null);

    expect(
      await screen.findByText("Common:EncryptionKeysLoadFailed"),
    ).toBeInTheDocument();
    expect(action("Common:TryAgain")).toBeInTheDocument();
    expect(screen.queryByTestId("keys_list")).not.toBeInTheDocument();
  });

  it("List empty", () => {
    renderPage([]);

    expect(screen.getByTestId("keys_list")).toHaveAttribute("data-keys", "0");
    expect(action("Common:GenerateNewKey")).toBeInTheDocument();
  });
});

describe("KeysManagement before the key list is known", () => {
  it("Key list could not be loaded", async () => {
    mocks.getEncryptionKeys.mockRejectedValue(new Error("Network Error"));
    renderPage(null);

    expect(
      await screen.findByText("Common:EncryptionKeysLoadFailed"),
    ).toBeInTheDocument();
    expect(action("Common:TryAgain")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Common:GenerateNewKey" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Common:ImportKey" })).toBeNull();
  });

  it("reloads the list from Try again", async () => {
    const user = userEvent.setup();
    const setUserEncryptionKeys = vi.fn();
    mocks.getEncryptionKeys.mockRejectedValueOnce(new Error("Network Error"));
    mocks.getEncryptionKeys.mockResolvedValueOnce([KEY]);
    renderPage(null, setUserEncryptionKeys);

    await user.click(await screen.findByRole("button", { name: "Common:TryAgain" }));

    await waitFor(() =>
      expect(setUserEncryptionKeys).toHaveBeenCalledWith([KEY]),
    );
  });

  it("Key list not known", () => {
    mocks.getEncryptionKeys.mockReturnValue(new Promise(() => {}));
    renderPage(null);

    expect(
      screen.queryByRole("button", { name: "Common:GenerateNewKey" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Common:ImportKey" })).toBeNull();
    expect(screen.queryByText("Common:EncryptionKeysLoadFailed")).toBeNull();
  });
});

describe("Texts about who can open the files have a wording for a portal with a recovery key: Keys management", () => {
  const introWith = (hasRecoveryKey: boolean) =>
    render(
      <HasRecoveryKeyContext.Provider value={hasRecoveryKey}>
        <Provider
          userStore={{
            encryptionKeys: [KEY],
            setUserEncryptionKeys: vi.fn(),
            user: { id: "user-1", email: "user@example.com" },
          }}
        >
          <KeysManagement />
        </Provider>
      </HasRecoveryKeyContext.Provider>,
    ).getByTestId("keys_management_intro").textContent;

  it("Without a recovery key the text is the former one", () => {
    expect(introWith(false)).toBe("Common:KeysManagementIntro");
  });

  it("With a recovery key the text is the new one", () => {
    expect(introWith(true)).toBe("Common:KeysManagementIntroWithRecoveryKey");
  });

  it("Key disabled and not deleted yet", () => {
    mocks.reset.available = true;
    render(
      <HasDisabledRecoveryKeyContext.Provider value>
        <Provider
          userStore={{
            encryptionKeys: [KEY],
            setUserEncryptionKeys: vi.fn(),
            user: { id: "user-1", email: "user@example.com" },
          }}
        >
          <KeysManagement />
        </Provider>
      </HasDisabledRecoveryKeyContext.Provider>,
    );
    mocks.reset.available = false;

    expect(screen.getByTestId("keys_management_intro")).toHaveTextContent(
      "Common:KeysManagementIntroWithRecoveryKey",
    );
    // No access is returned with a disabled key.
    expect(screen.getByText("Common:ResetEncryptionKeysHint")).toBeInTheDocument();
  });
});

describe("Texts that say access cannot be restored have a wording for a portal with a recovery key: Keys management", () => {
  const textsWith = (hasRecoveryKey: boolean) => {
    mocks.reset.available = true;
    mocks.deleteUnused.unusedCount = 2;
    render(
      <HasRecoveryKeyContext.Provider value={hasRecoveryKey}>
        <Provider
          userStore={{
            encryptionKeys: [KEY],
            setUserEncryptionKeys: vi.fn(),
            user: { id: "user-1", email: "user@example.com" },
          }}
        >
          <KeysManagement />
        </Provider>
      </HasRecoveryKeyContext.Provider>,
    );
    mocks.reset.available = false;
    mocks.deleteUnused.unusedCount = 0;
  };

  it("Without a recovery key the text is the former one", () => {
    textsWith(false);
    expect(screen.getByText("Common:UnusedEncryptionKeysNotice")).toBeInTheDocument();
    expect(screen.getByText("Common:ResetEncryptionKeysHint")).toBeInTheDocument();
  });

  it("With a recovery key the text is the new one", () => {
    textsWith(true);
    expect(
      screen.getByText("Common:UnusedEncryptionKeysNoticeWithRecoveryKey"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Common:ResetEncryptionKeysHintWithRecoveryKey"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Common:ResetEncryptionKeysHint")).toBeNull();
  });
});

describe("Recovery-key texts name no brand and change nothing without a key", () => {
  it("Texts on a portal without a recovery key", () => {
    const { container } = render(
      <Provider
        userStore={{
          encryptionKeys: [KEY],
          setUserEncryptionKeys: vi.fn(),
          user: { id: "user-1", email: "user@example.com" },
        }}
        filesSettingsStore={{ activeRecoveryKey: null }}
      >
        <KeysManagement />
      </Provider>,
    );

    expect(screen.getByTestId("keys_management_intro")).toHaveTextContent(
      "Common:KeysManagementIntro",
    );
    expect(screen.queryByTestId("recovery_key_block")).toBeNull();
    expect(container.textContent).not.toMatch(/RecoveryKey/);
  });
});
