// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const server = vi.hoisted(() => ({ value: undefined as string | undefined }));
const encryption = vi.hoisted(() => ({
  isUnlocked: true,
  identity: null as unknown,
}));

vi.mock("@docspace/shared/api/privacy", () => ({
  getRecoveryKeyPin: vi.fn(async () =>
    server.value === undefined ? {} : { value: server.value },
  ),
  setRecoveryKeyPin: vi.fn(async (value: string) => {
    server.value = value;
    return { value };
  }),
}));
vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => ({
    isUnlocked: encryption.isUnlocked,
    getIdentity: getIdentity,
  }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    ready: true,
    t: (key: string, options?: { fingerprint?: string; sectionName?: string }) =>
      options?.fingerprint
        ? `${key} ${options.fingerprint}`
        : options?.sectionName
          ? `${key} ${options.sectionName}`
          : key,
  }),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { info: vi.fn(), error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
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

import { RecoveryKeyTrust } from "../RecoveryKeyTrust";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const KEY = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  publicKey: arrayBufferToBase64(new Uint8Array(32).fill(7)),
  fingerprint: "0123456789abcdef0123456789abcdef",
};
let keyPair: IdentityKeyPair;
const getIdentity = () => encryption.identity as IdentityKeyPair | null;
const owner = () => ({ userId: USER_ID, keyPair });

const writeRecord = async (noticeShown: boolean) => {
  server.value = await sealRecoveryKeyPin(
    {
      decision: "none",
      noticeShown,
      writtenAt: Date.now() + 1000,
      keyId: KEY.id,
      publicKey: KEY.publicKey,
    },
    owner(),
  );
};
const recordOnServer = async () =>
  server.value === undefined ? null : openRecoveryKeyPin(server.value, owner());
const notices = () => vi.mocked(toastr.info).mock.calls.map((call) => call[0]);
const renderTrust = () =>
  render(<RecoveryKeyTrust activeRecoveryKey={KEY} userId={USER_ID} />);

beforeAll(async () => {
  keyPair = await generateIdentityKeyPair();
  encryption.identity = keyPair;
});

afterEach(() => {
  resetRecoveryKeyTrust();
  resetTofuStores();
  server.value = undefined;
  encryption.isUnlocked = true;
});

describe("First sight of the recovery key is announced once", () => {
  it("First sight", async () => {
    const { container } = renderTrust();

    await waitFor(() => expect(notices()).toHaveLength(1));
    // The fingerprint in the groups Keys management uses.
    expect(notices()[0]).toBe(
      "Common:RecoveryKeyFirstSeenNotice 01234567 89abcdef 01234567 89abcdef",
    );
    await waitFor(async () =>
      expect((await recordOnServer())?.noticeShown).toBe(true),
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("Next unlock", async () => {
    await getTofuStore(USER_ID).checkKey(RECOVERY_KEY_PIN_NAME, KEY.publicKey);
    await getTofuStore(USER_ID).setExtras(RECOVERY_KEY_PIN_NAME, {
      keyId: KEY.id,
      decision: "none",
      noticeShown: true,
    });
    await writeRecord(true);

    renderTrust();

    await waitFor(async () =>
      expect(
        (await getTofuStore(USER_ID).readRecordOf(RECOVERY_KEY_PIN_NAME))?.keys,
      ).toHaveLength(1),
    );
    expect(notices()).toEqual([]);
  });

  it("Other device", async () => {
    await writeRecord(true);

    renderTrust();

    await waitFor(async () =>
      expect(
        await getTofuStore(USER_ID).readRecordOf(RECOVERY_KEY_PIN_NAME),
      ).not.toBeNull(),
    );
    expect(notices()).toEqual([]);
  });

  it("Key pinned without a notice", async () => {
    await writeRecord(false);

    renderTrust();

    await waitFor(() => expect(notices()).toHaveLength(1));
    await waitFor(async () =>
      expect((await recordOnServer())?.noticeShown).toBe(true),
    );
  });
});

describe("Coverage of existing files is asked in one dialog", () => {
  const renderIn = (isPrivateSection: boolean) =>
    render(
      <RecoveryKeyTrust
        activeRecoveryKey={KEY}
        userId={USER_ID}
        isPrivateSection={isPrivateSection}
      />,
    );
  const dialog = () =>
    screen.queryByRole("dialog", { name: "Common:RecoveryKeyCoverageTitle" });
  // A trusted key with no decision: the notice was shown on another device.
  const trustedWithoutDecision = () => writeRecord(true);

  it("Asked in the Private section", async () => {
    await trustedWithoutDecision();
    renderIn(true);

    await waitFor(() => expect(dialog()).not.toBeNull());
    expect(screen.getByTestId("recovery_key_fingerprint")).toHaveTextContent(
      "01234567 89abcdef 01234567 89abcdef",
    );
    expect(screen.getByText("Common:RecoveryKeyCoverageVerifyHint")).toBeVisible();
  });

  it("Allowed", async () => {
    await trustedWithoutDecision();
    const view = renderIn(true);
    await waitFor(() => expect(dialog()).not.toBeNull());

    await userEvent.click(
      screen.getByRole("button", { name: "Common:RecoveryKeyCoverageAccept" }),
    );

    await waitFor(async () =>
      expect((await recordOnServer())?.decision).toBe("allowed"),
    );
    await waitFor(() => expect(dialog()).toBeNull());
    view.unmount();
    resetRecoveryKeyTrust();
    renderIn(true);
    await waitFor(async () =>
      expect((await recordOnServer())?.decision).toBe("allowed"),
    );
    expect(dialog()).toBeNull();
  });

  it("Declined", async () => {
    await trustedWithoutDecision();
    renderIn(true);
    await waitFor(() => expect(dialog()).not.toBeNull());

    await userEvent.click(
      screen.getByRole("button", { name: "Common:RecoveryKeyCoverageDecline" }),
    );

    await waitFor(async () =>
      expect((await recordOnServer())?.decision).toBe("declined"),
    );
    expect(notices()).toContain(
      "Common:RecoveryKeyCoverageDeclinedHint Common:KeysManagement",
    );
    await waitFor(() => expect(dialog()).toBeNull());
  });

  it("Closed without an answer", async () => {
    await trustedWithoutDecision();
    const view = renderIn(true);
    await waitFor(() => expect(dialog()).not.toBeNull());

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(dialog()).toBeNull());
    expect((await recordOnServer())?.decision).toBe("none");
    view.rerender(
      <RecoveryKeyTrust activeRecoveryKey={KEY} userId={USER_ID} isPrivateSection />,
    );
    expect(dialog()).toBeNull();
  });

  it("Outside the Private section", async () => {
    await trustedWithoutDecision();
    renderIn(false);

    await waitFor(async () =>
      expect(
        await getTofuStore(USER_ID).readRecordOf(RECOVERY_KEY_PIN_NAME),
      ).not.toBeNull(),
    );
    expect(dialog()).toBeNull();
  });
});
