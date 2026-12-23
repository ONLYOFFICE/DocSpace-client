// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const server = vi.hoisted(() => ({ value: undefined as string | undefined }));
const encryption = vi.hoisted(() => ({
  isUnlocked: true,
  identity: null as unknown,
}));
const api = vi.hoisted(() => ({
  getRecoveryKeyPin: vi.fn(async () =>
    server.value === undefined ? {} : { value: server.value },
  ),
  setRecoveryKeyPin: vi.fn(async (value: string) => {
    server.value = value;
    return { value };
  }),
}));

vi.mock("@docspace/shared/api/privacy", () => api);
vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => ({
    isUnlocked: encryption.isUnlocked,
    isKeyChangePending: false,
    getIdentity: () => encryption.identity,
  }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    ready: true,
    i18n: { language: "en" },
    t: (key: string) => key,
  }),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { info: vi.fn(), error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

import { generateIdentityKeyPair } from "@docspace/shared/services/encryption/identity";
import {
  openRecoveryKeyPin,
  sealRecoveryKeyPin,
} from "@docspace/shared/services/encryption/recovery-key-pin";
import {
  RECOVERY_KEY_PIN_NAME,
  resetRecoveryKeyTrust,
} from "@docspace/shared/services/encryption/recovery-key-trust";
import {
  getTofuStore,
  resetTofuStores,
} from "@docspace/shared/services/encryption/tofu-store";
import type { IdentityKeyPair } from "@docspace/shared/services/encryption/types";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";

import { RecoveryKeyTrust } from "SRC_DIR/components/RecoveryKeyTrust";
import RecoveryKeyBlockFromStore, { RecoveryKeyBlock } from "../RecoveryKeyBlock";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const FINGERPRINT = "0123456789abcdef".repeat(4);
const KEY = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  publicKey: arrayBufferToBase64(new Uint8Array(32).fill(7)),
  fingerprint: FINGERPRINT,
};
const NEW_KEY = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  publicKey: arrayBufferToBase64(new Uint8Array(32).fill(9)),
  fingerprint: "fedcba9876543210".repeat(4),
};
let keyPair: IdentityKeyPair;
const owner = () => ({ userId: USER_ID, keyPair });

/** The device pinned KEY and the user's record names it with `decision`. */
const pinnedWith = async (decision: "none" | "allowed" | "declined") => {
  await getTofuStore(USER_ID).checkKey(RECOVERY_KEY_PIN_NAME, KEY.publicKey);
  await getTofuStore(USER_ID).setExtras(RECOVERY_KEY_PIN_NAME, {
    keyId: KEY.id,
    decision,
    noticeShown: true,
  });
  server.value = await sealRecoveryKeyPin(
    {
      decision,
      noticeShown: true,
      writtenAt: Date.now() - 60_000,
      keyId: KEY.id,
      publicKey: KEY.publicKey,
    },
    owner(),
  );
};
const recordOnServer = async () =>
  server.value === undefined ? null : openRecoveryKeyPin(server.value, owner());

/** Keys management of a portal whose active recovery key is `key`. */
const renderPage = (key = KEY) =>
  render(
    <>
      <RecoveryKeyTrust activeRecoveryKey={key} userId={USER_ID} />
      <RecoveryKeyBlock fingerprint={key.fingerprint} />
    </>,
  );
const decisionText = () =>
  screen.queryByTestId("recovery_key_block_decision")?.textContent;
const review = () =>
  screen.queryByRole("button", { name: "Common:RecoveryKeyReview" });

beforeAll(async () => {
  keyPair = await generateIdentityKeyPair();
  encryption.identity = keyPair;
});

afterEach(() => {
  resetRecoveryKeyTrust();
  resetTofuStores();
  server.value = undefined;
  encryption.isUnlocked = true;
  vi.clearAllMocks();
});

describe("Keys management shows the recovery key of the organization", () => {
  it("Decision shown", async () => {
    await pinnedWith("allowed");
    const view = renderPage();
    await waitFor(() =>
      expect(decisionText()).toBe("Common:RecoveryKeyCoverageAllowed"),
    );
    view.unmount();
    resetRecoveryKeyTrust();
    resetTofuStores();

    await pinnedWith("declined");
    renderPage();
    await waitFor(() =>
      expect(decisionText()).toBe("Common:RecoveryKeyCoverageNotAllowed"),
    );
  });

  it("Change waits", async () => {
    await pinnedWith("allowed");
    renderPage(NEW_KEY);
    await waitFor(() => expect(review()).not.toBeNull());
    expect(
      screen.queryByRole("dialog", { name: "Common:RecoveryKeyChangedTitle" }),
    ).toBeNull();

    await userEvent.click(
      screen.getByRole("button", { name: "Common:RecoveryKeyReview" }),
    );

    expect(
      await screen.findByRole("dialog", {
        name: "Common:RecoveryKeyChangedTitle",
      }),
    ).toBeVisible();
  });

  // Requirement "A recovery key that is not accepted is reported with what to do"
  it("Keys management", async () => {
    await pinnedWith("allowed");
    await getTofuStore(USER_ID).markPhraseMayBeKnown(RECOVERY_KEY_PIN_NAME, [KEY.id]);
    renderPage();

    expect(await screen.findByTestId("recovery_key_block_withdrawn")).toHaveTextContent(
      "Common:RecoveryKeyWithdrawnText",
    );
    expect(review()).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Portal with a recovery key", () => {
    encryption.isUnlocked = false;
    render(<RecoveryKeyBlock fingerprint={FINGERPRINT} />);

    expect(screen.getByText("Common:RecoveryKeyBlockTitle")).toBeVisible();
    expect(screen.getByText("Common:RecoveryKeyBlockText")).toBeVisible();
    expect(screen.getByText("Common:RecoveryKeyBlockLimits")).toBeVisible();
    const groups = screen
      .getAllByTestId("key_fingerprint_group")
      .map((group) => group.textContent);
    expect(groups).toEqual([
      "01234567",
      "89abcdef",
      "01234567",
      "89abcdef",
      "01234567",
      "89abcdef",
      "01234567",
      "89abcdef",
    ]);
  });

  it("Decision changed later", async () => {
    await pinnedWith("declined");
    renderPage();
    await waitFor(() =>
      expect(decisionText()).toBe("Common:RecoveryKeyCoverageNotAllowed"),
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Common:RecoveryKeyReview" }),
    );
    await screen.findByRole("dialog", {
      name: "Common:RecoveryKeyCoverageTitle",
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Common:RecoveryKeyCoverageAccept" }),
    );

    await waitFor(() =>
      expect(decisionText()).toBe("Common:RecoveryKeyCoverageAllowed"),
    );
    expect((await recordOnServer())?.decision).toBe("allowed");
  });

  it("Key locked", async () => {
    await pinnedWith("allowed");
    const view = renderPage();
    await waitFor(() => expect(decisionText()).toBeDefined());

    encryption.isUnlocked = false;
    view.rerender(
      <>
        <RecoveryKeyTrust activeRecoveryKey={KEY} userId={USER_ID} />
        <RecoveryKeyBlock fingerprint={KEY.fingerprint} />
      </>,
    );

    expect(screen.getAllByTestId("key_fingerprint_group")).toHaveLength(8);
    expect(decisionText()).toBeUndefined();
    expect(review()).toBeNull();
  });

  describe("The date of the recovery key is shown with its fingerprint", () => {
    const renderFromStore = (createdOn?: string) =>
      render(
        <Provider
          filesSettingsStore={{ activeRecoveryKey: KEY, recoveryKey: { ...KEY, createdOn } }}
        >
          <RecoveryKeyBlockFromStore />
        </Provider>,
      );

    it("User on a new device", () => {
      encryption.isUnlocked = false;
      renderFromStore("2026-12-01T10:00:00.0000000Z");

      expect(screen.getByText("Common:RecoveryKeyCreatedOn")).toBeVisible();
      expect(screen.getByText("Common:RecoveryKeyCompareOnNewDevice")).toBeVisible();
    });

    it("Server that names no date", () => {
      renderFromStore();

      expect(screen.getAllByTestId("key_fingerprint_group")).toHaveLength(8);
      expect(screen.queryByText("Common:RecoveryKeyCreatedOn")).toBeNull();
      expect(screen.queryByText("Common:RecoveryKeyCompareOnNewDevice")).toBeNull();
    });
  });

  it("Portal without a recovery key", () => {
    const { container } = render(
      <Provider filesSettingsStore={{ activeRecoveryKey: null }}>
        <RecoveryKeyBlockFromStore />
      </Provider>,
    );

    expect(container.innerHTML).toBe("");
    expect(api.getRecoveryKeyPin).not.toHaveBeenCalled();
  });
});
