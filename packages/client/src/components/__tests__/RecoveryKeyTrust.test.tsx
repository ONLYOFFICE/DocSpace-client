// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const server = vi.hoisted(() => ({ value: undefined as string | undefined }));
const encryption = vi.hoisted(() => ({
  isUnlocked: true,
  isKeyChangePending: false,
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
vi.mock("@docspace/shared/api/files", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  deleteOwnFileEncryptionKey: vi.fn(async () => undefined),
}));
vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => ({
    isUnlocked: encryption.isUnlocked,
    isKeyChangePending: encryption.isKeyChangePending,
    getIdentity: getIdentity,
  }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    ready: true,
    i18n: { language: "en" },
    t: (
      key: string,
      options?: { fingerprint?: string; sectionName?: string; count?: number },
    ) =>
      options?.count !== undefined
        ? `${key} ${options.count}`
        : options?.fingerprint
        ? `${key} ${options.fingerprint}`
        : options?.sectionName
          ? `${key} ${options.sectionName}`
          : key,
  }),
}));
// The pass itself is under test in shared; here only when it starts.
const pass = vi.hoisted(() => ({
  run: vi.fn(async (_userId: string, _onProgress?: unknown) => "done"),
}));
vi.mock("@docspace/shared/services/private-room/recovery-key-coverage", () => ({
  runRecoveryKeyPass: pass.run,
}));
const rewriter = vi.hoisted(() => ({
  register: vi.fn(
    (_params: {
      ownKey: () => unknown;
      onRestored: (count: number) => void;
    }) => vi.fn(),
  ),
}));
vi.mock("@docspace/shared/services/private-room/recovery-key-rewrite", () => ({
  registerIssuedEntryRewriter: rewriter.register,
}));
const socket = vi.hoisted(() => ({ on: vi.fn(), off: vi.fn(), emit: vi.fn() }));
vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  default: socket,
}));
// The dialog names no user: nothing of the people API is called.
const people = vi.hoisted(() => ({ getUserById: vi.fn(), getUser: vi.fn() }));
vi.mock("@docspace/shared/api/people", () => people);
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { info: vi.fn(), error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { deleteOwnFileEncryptionKey } from "@docspace/shared/api/files";
import {
  isClosedEntryFile,
  isReplacedKeyFile,
  markClosedEntryFile,
  markReplacedKeyFile,
} from "@docspace/shared/services/encryption/filename-cache";
import { generateDEK } from "@docspace/shared/services/encryption/file-keys";
import { wrapDekForRecipients } from "@docspace/shared/services/encryption/room-file-access";
import { decryptDownloadedFile } from "@docspace/shared/services/private-room/encrypted-download";
import { generateIdentityKeyPair } from "@docspace/shared/services/encryption/identity";
import {
  openRecoveryKeyPin,
  sealRecoveryKeyPin,
} from "@docspace/shared/services/encryption/recovery-key-pin";
import {
  askIssuedKeyAgain,
  getRecoveryKeyTrustState as getTrustState,
  getTrustedRecoveryKey,
  noteRecoveryKeySkipped,
  RECOVERY_KEY_PIN_NAME,
  requestRecoveryKeyReview,
  resetRecoveryKeyTrust,
  resolveOrganizationKey,
  setRecoveryKeyDecision,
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
  encryption.isKeyChangePending = false;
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

  it("First sight where private rooms are not offered", async () => {
    render(<RecoveryKeyTrust activeRecoveryKey={KEY} userId={USER_ID} isOffered={false} />);

    await waitFor(async () => expect(await recordOnServer()).not.toBeNull());
    expect(notices()).toEqual([]);
    expect((await recordOnServer())?.noticeShown).toBe(false);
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

  it("Closed without an answer, then the key locked and unlocked", async () => {
    await trustedWithoutDecision();
    const props = { activeRecoveryKey: KEY, userId: USER_ID, isPrivateSection: true };
    const view = render(<RecoveryKeyTrust {...props} />);
    await waitFor(() => expect(dialog()).not.toBeNull());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(dialog()).toBeNull());

    encryption.isUnlocked = false;
    view.rerender(<RecoveryKeyTrust {...props} />);
    await waitFor(() => expect(getTrustState().outcome).toBe("none"));
    encryption.isUnlocked = true;
    view.rerender(<RecoveryKeyTrust {...props} />);
    await waitFor(() => expect(getTrustState().askDecision).toBe(true));
    await act(async () => {});
    expect(dialog()).toBeNull();

    // Asked for again on purpose.
    act(() => requestRecoveryKeyReview());
    expect(dialog()).not.toBeNull();
  });

  it("Answered in another tab", async () => {
    await trustedWithoutDecision();
    renderIn(true);
    await waitFor(() => expect(dialog()).not.toBeNull());

    server.value = await sealRecoveryKeyPin(
      {
        decision: "declined",
        noticeShown: true,
        writtenAt: Date.now() + 5000,
        keyId: KEY.id,
        publicKey: KEY.publicKey,
      },
      owner(),
    );
    const stored = socket.on.mock.calls.findLast(
      ([event]) => event === "s:change-recovery-key-pin",
    );
    act(() => stored![1]());

    await waitFor(() => expect(dialog()).toBeNull());
    act(() => requestRecoveryKeyReview());
    expect(dialog()).not.toBeNull();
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

describe("Recovery-key change dialog", () => {
  const NEW_KEY = {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    publicKey: arrayBufferToBase64(new Uint8Array(32).fill(9)),
    fingerprint: "fedcba9876543210fedcba9876543210",
  };
  const changeDialog = () =>
    screen.queryByRole("dialog", { name: "Common:RecoveryKeyChangedTitle" });
  /** The device pinned KEY and the user's record names it with `decision`. */
  const pinnedBefore = async (decision: "none" | "allowed" | "declined") => {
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
  const renderChanged = (readFileNames?: () => void) =>
    render(
      <RecoveryKeyTrust
        activeRecoveryKey={NEW_KEY}
        userId={USER_ID}
        isPrivateSection
        readFileNames={readFileNames}
      />,
    );

  it("User who allowed existing files", async () => {
    await pinnedBefore("allowed");
    renderChanged();
    await waitFor(() => expect(changeDialog()).not.toBeNull());

    expect(screen.getByText("Common:RecoveryKeyChangedCoversExisting")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Common:KeyChangedAccept" }));

    await waitFor(() => expect(changeDialog()).toBeNull());
    expect((await recordOnServer())?.decision).toBe("allowed");
    expect(
      screen.queryByRole("dialog", { name: "Common:RecoveryKeyCoverageTitle" }),
    ).toBeNull();
  });

  it("The date of the new key next to its fingerprint", async () => {
    await pinnedBefore("none");
    const settingsKey = { ...NEW_KEY, state: "active", createdOn: "2026-12-01T10:00:00.0000000Z" };
    const view = render(
      <RecoveryKeyTrust
        activeRecoveryKey={NEW_KEY}
        settingsKey={settingsKey}
        userId={USER_ID}
        isPrivateSection
      />,
    );
    await waitFor(() => expect(changeDialog()).not.toBeNull());
    expect(screen.getByText("Common:RecoveryKeyCreatedOn")).toBeVisible();

    // Server that names no date.
    view.rerender(
      <RecoveryKeyTrust
        activeRecoveryKey={NEW_KEY}
        settingsKey={{ ...NEW_KEY, state: "active" }}
        userId={USER_ID}
        isPrivateSection
      />,
    );
    expect(changeDialog()).not.toBeNull();
    expect(screen.queryByText("Common:RecoveryKeyCreatedOn")).toBeNull();
  });

  it("User who did not allow existing files", async () => {
    await pinnedBefore("declined");
    renderChanged();
    await waitFor(() => expect(changeDialog()).not.toBeNull());

    expect(screen.queryByText("Common:RecoveryKeyChangedCoversExisting")).toBeNull();
  });

  it("Former key known to the device", async () => {
    await pinnedBefore("none");
    renderChanged();
    await waitFor(() => expect(changeDialog()).not.toBeNull());

    expect(screen.getByTestId("recovery_key_known_dates")).toHaveTextContent(
      "Common:KeyChangedFirstSeen",
    );
  });

  it("Key replaced before", async () => {
    const lastSeen = "Common:RecoveryKeyChangedReturned";
    await pinnedBefore("none");
    renderChanged();
    await waitFor(() => expect(changeDialog()).not.toBeNull());
    expect(screen.queryByText(lastSeen)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Common:KeyChangedAccept" }));
    await waitFor(() => expect(changeDialog()).toBeNull());
    cleanup();
    resetRecoveryKeyTrust();

    // The former key is back in the settings.
    render(<RecoveryKeyTrust activeRecoveryKey={KEY} userId={USER_ID} isPrivateSection />);
    await waitFor(() => expect(changeDialog()).not.toBeNull());
    expect(screen.getByTestId("recovery_key_returned")).toHaveTextContent(lastSeen);

    await userEvent.click(screen.getByRole("button", { name: "Common:KeyChangedRefuse" }));
    await waitFor(() => expect(changeDialog()).toBeNull());
    act(() => requestRecoveryKeyReview());
    expect(await screen.findByTestId("recovery_key_returned")).toBeVisible();
  });

  it("New key only seen elsewhere", async () => {
    await pinnedBefore("allowed");
    // The SDK or another device pinned the new key at first sight and wrote its record.
    server.value = await sealRecoveryKeyPin(
      {
        decision: "allowed",
        noticeShown: true,
        origin: "first-seen",
        writtenAt: Date.now() + 60_000,
        keyId: NEW_KEY.id,
        publicKey: NEW_KEY.publicKey,
      },
      owner(),
    );

    renderChanged();

    await waitFor(() => expect(changeDialog()).not.toBeNull());
    expect(getTrustState().outcome).toBe("changed");
  });

  it("Changed key met", async () => {
    await pinnedBefore("none");
    renderChanged();
    await waitFor(() => expect(changeDialog()).not.toBeNull());

    expect(screen.getByText("Common:KeyChangedKnownFingerprint")).toBeVisible();
    expect(screen.getByText("Common:KeyChangedNewFingerprint")).toBeVisible();
    expect(people.getUserById).not.toHaveBeenCalled();
    expect(people.getUser).not.toHaveBeenCalled();
  });

  it("Trusted", async () => {
    await pinnedBefore("none");
    renderChanged();
    await waitFor(() => expect(changeDialog()).not.toBeNull());

    await userEvent.click(screen.getByRole("button", { name: "Common:KeyChangedAccept" }));

    await waitFor(() => expect(changeDialog()).toBeNull());
    expect(getTrustState().outcome).toBe("trusted");
    expect((await recordOnServer())?.keyId).toBe(NEW_KEY.id);
  });

  it("Issued files in the open list", async () => {
    await pinnedBefore("none");
    const readFileNames = vi.fn(() => getTrustState().outcome);
    renderChanged(readFileNames);
    await waitFor(() => expect(changeDialog()).not.toBeNull());
    expect(readFileNames).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Common:KeyChangedAccept" }));

    await waitFor(() => expect(readFileNames).toHaveBeenCalledTimes(1));
    expect(readFileNames).toHaveReturnedWith("trusted");
  });

  it("Change trusted elsewhere", async () => {
    await pinnedBefore("none");
    const readFileNames = vi.fn();
    renderChanged(readFileNames);
    await waitFor(() => expect(changeDialog()).not.toBeNull());

    server.value = await sealRecoveryKeyPin(
      {
        decision: "none",
        noticeShown: true,
        writtenAt: Date.now() + 5000,
        keyId: NEW_KEY.id,
        publicKey: NEW_KEY.publicKey,
        origin: "confirmed",
      },
      owner(),
    );
    const stored = socket.on.mock.calls.findLast(
      ([event]) => event === "s:change-recovery-key-pin",
    );
    act(() => stored![1]());

    await waitFor(() => expect(readFileNames).toHaveBeenCalledTimes(1));
    expect(changeDialog()).toBeNull();
  });

  it("Not trusted", async () => {
    await pinnedBefore("none");
    const readFileNames = vi.fn();
    const view = renderChanged(readFileNames);
    await waitFor(() => expect(changeDialog()).not.toBeNull());

    await userEvent.click(screen.getByRole("button", { name: "Common:KeyChangedRefuse" }));

    await waitFor(() => expect(changeDialog()).toBeNull());
    expect(getTrustState().outcome).toBe("changed");
    expect(readFileNames).not.toHaveBeenCalled();
    view.rerender(
      <RecoveryKeyTrust activeRecoveryKey={NEW_KEY} userId={USER_ID} isPrivateSection />,
    );
    expect(changeDialog()).toBeNull();

    // The block above the file list asks for it again.
    act(() => requestRecoveryKeyReview());
    await waitFor(() => expect(changeDialog()).not.toBeNull());
  });

  it("Peer dialog open", async () => {
    await pinnedBefore("none");
    encryption.isKeyChangePending = true;
    const view = renderChanged();
    await waitFor(() => expect(getTrustState().outcome).toBe("changed"));
    expect(changeDialog()).toBeNull();

    encryption.isKeyChangePending = false;
    view.rerender(
      <RecoveryKeyTrust activeRecoveryKey={NEW_KEY} userId={USER_ID} isPrivateSection />,
    );

    await waitFor(() => expect(changeDialog()).not.toBeNull());
  });
});

describe("The pass over existing files starts from the trust of the client", () => {
  const NEW_KEY = {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    publicKey: arrayBufferToBase64(new Uint8Array(32).fill(9)),
    fingerprint: "fedcba9876543210fedcba9876543210",
  };
  /** The device pinned KEY and the user's record names it with `decision`. */
  const recorded = async (decision: "none" | "allowed" | "declined") => {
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
  const progress = vi.fn();
  const trust = (key: typeof KEY | null = KEY, privateSection = false) => (
    <RecoveryKeyTrust
      activeRecoveryKey={key}
      userId={USER_ID}
      isPrivateSection={privateSection}
      setSecondaryProgressBarData={progress}
    />
  );
  const pause = (ms: number) =>
    act(async () => {
      await new Promise((done) => setTimeout(done, ms));
    });

  afterEach(() => {
    pass.run.mockClear();
    pass.run.mockImplementation(async () => "done");
    progress.mockClear();
  });

  it("starts once per unlock", async () => {
    await recorded("allowed");
    const view = render(trust());
    await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(1));
    expect(pass.run.mock.calls[0][0]).toBe(USER_ID);

    view.rerender(trust());
    encryption.isUnlocked = false;
    view.rerender(trust());
    encryption.isUnlocked = true;
    view.rerender(trust());

    await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(2));
  });

  // Spec: private-rooms/encryption-core, "Trust in the recovery key ends with its conditions"
  it("Key enabled again", async () => {
    await recorded("allowed");
    const view = render(trust());
    await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(1));

    view.rerender(trust(null));
    await waitFor(() => expect(getTrustState().outcome).toBe("none"));
    expect(pass.run).toHaveBeenCalledTimes(1);
    view.rerender(trust());

    await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(2));
    expect(screen.queryAllByRole("dialog")).toHaveLength(0);
  });

  it("Key disabled in the settings and enabled again", async () => {
    await recorded("allowed");
    const trustedAtStart: (string | undefined)[] = [];
    pass.run.mockImplementation(async () => {
      trustedAtStart.push(getTrustedRecoveryKey()?.id);
      return "done";
    });
    const view = render(trust());
    await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(1));

    view.rerender(
      <RecoveryKeyTrust
        activeRecoveryKey={null}
        disabledRecoveryKey={KEY}
        userId={USER_ID}
        setSecondaryProgressBarData={progress}
      />,
    );
    await waitFor(() => expect(getTrustState().key?.disabled).toBe(true));
    await pause(20);
    expect(pass.run).toHaveBeenCalledTimes(1);

    view.rerender(trust());
    await waitFor(() => expect(getTrustedRecoveryKey()?.id).toBe(KEY.id));
    await pause(20);
    expect(trustedAtStart).toEqual([KEY.id, KEY.id]);
  });

  // Spec: private-rooms/encryption-core, "Existing files are covered by a pass in the background"
  it("Decision taken back and given again", async () => {
    await recorded("allowed");
    render(trust());
    await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(1));

    await act(async () => {
      await setRecoveryKeyDecision(owner(), KEY, "declined");
    });
    await pause(20);
    expect(pass.run).toHaveBeenCalledTimes(1);
    await act(async () => {
      await setRecoveryKeyDecision(owner(), KEY, "allowed");
    });

    await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(2));
  });

  it("starts when the user allows", async () => {
    await writeRecord(true);
    render(trust(KEY, true));
    await screen.findByRole("dialog", { name: "Common:RecoveryKeyCoverageTitle" });
    expect(pass.run).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole("button", { name: "Common:RecoveryKeyCoverageAccept" }),
    );

    await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(1));
  });

  it("starts again with the new key a user who allowed trusts", async () => {
    await recorded("allowed");
    render(trust(NEW_KEY, true));
    await screen.findByRole("dialog", { name: "Common:RecoveryKeyChangedTitle" });
    expect(pass.run).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole("button", { name: "Common:KeyChangedAccept" }),
    );

    await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(1));
    expect(getTrustState().key?.id).toBe(NEW_KEY.id);
  });

  describe("Key trusted while an earlier run is ending", () => {
    /** The first run ends when the case says how; the later ones are done at once. */
    const holdFirstRun = () => {
      let end: (outcome: string) => void = () => undefined;
      pass.run.mockImplementationOnce(
        () => new Promise<string>((resolve) => (end = resolve)),
      );
      return (outcome: string) => act(async () => end(outcome));
    };

    it("a changed key the user trusts", async () => {
      await recorded("allowed");
      const endFirst = holdFirstRun();
      const view = render(trust(KEY, true));
      await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(1));

      view.rerender(trust(NEW_KEY, true));
      await screen.findByRole("dialog", { name: "Common:RecoveryKeyChangedTitle" });
      await userEvent.click(screen.getByRole("button", { name: "Common:KeyChangedAccept" }));
      await waitFor(() => expect(getTrustedRecoveryKey()?.id).toBe(NEW_KEY.id));
      await pause(20);
      expect(pass.run).toHaveBeenCalledTimes(1);

      await endFirst("key-changed");
      await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(2));
      await pause(20);
      expect(pass.run).toHaveBeenCalledTimes(2);
    });

    it.each([
      ["done", 1],
      ["locked", 2],
    ])("the personal key unlocked again, the run ends as %s", async (outcome, runs) => {
      await recorded("allowed");
      const endFirst = holdFirstRun();
      const view = render(trust());
      await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(1));
      encryption.isUnlocked = false;
      view.rerender(trust());
      await waitFor(() => expect(getTrustState().outcome).toBe("none"));
      encryption.isUnlocked = true;
      view.rerender(trust());
      await waitFor(() => expect(getTrustedRecoveryKey()?.id).toBe(KEY.id));
      await pause(20);

      await endFirst(outcome);
      await pause(20);
      expect(pass.run).toHaveBeenCalledTimes(runs);
    });

    it("a changed key that still waits for the user", async () => {
      await recorded("allowed");
      const endFirst = holdFirstRun();
      const view = render(trust(KEY));
      await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(1));
      view.rerender(trust(NEW_KEY));
      await waitFor(() => expect(getTrustState().outcome).toBe("changed"));

      await endFirst("key-changed");
      await pause(20);
      expect(pass.run).toHaveBeenCalledTimes(1);
    });
  });

  it("never starts on a portal without a recovery key", async () => {
    render(
      <RecoveryKeyTrust
        activeRecoveryKey={null}
        userId={USER_ID}
        setSecondaryProgressBarData={progress}
      />,
    );
    await pause(50);
    expect(pass.run).not.toHaveBeenCalled();
  });

  // Spec: private-rooms/key-management, "The recovery key is not mentioned where private rooms are not offered"
  it("Private rooms not offered", async () => {
    await recorded("allowed");
    const view = render(
      <RecoveryKeyTrust activeRecoveryKey={KEY} userId={USER_ID} isOffered={false} />,
    );
    await waitFor(() => expect(getTrustState().outcome).toBe("trusted"));
    await pause(20);
    expect(pass.run).not.toHaveBeenCalled();

    view.rerender(<RecoveryKeyTrust activeRecoveryKey={KEY} userId={USER_ID} />);
    await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(1));
  });

  it("never starts with a locked key", async () => {
    await recorded("allowed");
    encryption.isUnlocked = false;
    render(trust());
    await pause(50);
    expect(pass.run).not.toHaveBeenCalled();
  });

  it.each([["none"], ["declined"]] as const)(
    "never starts without the decision: %s",
    async (decision) => {
      await recorded(decision);
      render(trust());
      await waitFor(() => expect(getTrustState().recordRead).toBe(true));
      await pause(20);
      expect(pass.run).not.toHaveBeenCalled();
    },
  );

  it("never starts while a change waits", async () => {
    await recorded("allowed");
    render(trust(NEW_KEY));
    await waitFor(() => expect(getTrustState().outcome).toBe("changed"));
    await pause(20);
    expect(pass.run).not.toHaveBeenCalled();
  });

  describe("The client shows a pass that writes as an operation", () => {
    it("Pass with files to write", async () => {
      pass.run.mockImplementation(async (_userId, onProgress) => {
        const report = onProgress as (p: object) => void;
        report({ roomsDone: 0, roomsTotal: 2, covered: 200 });
        report({ roomsDone: 1, roomsTotal: 2, covered: 250 });
        return "done";
      });
      await recorded("allowed");
      render(trust());

      await waitFor(() => expect(progress).toHaveBeenCalledTimes(3));
      const calls = progress.mock.calls.map(
        ([data]) =>
          data as {
            operation: string;
            operationId: string;
            percent: number;
            completed?: boolean;
          },
      );
      expect(calls.map((c) => [c.operation, c.percent, !!c.completed])).toEqual([
        ["roomReencryption", 0, false],
        ["roomReencryption", 50, false],
        ["roomReencryption", 100, true],
      ]);
      expect(new Set(calls.map((c) => c.operationId)).size).toBe(1);
    });

    it.each(["partly", "locked"])("Pass that did not reach every file: %s", async (outcome) => {
      pass.run.mockImplementation(async (_userId, onProgress) => {
        (onProgress as (p: object) => void)({ roomsDone: 0, roomsTotal: 2, covered: 200 });
        return outcome;
      });
      await recorded("allowed");
      render(trust());

      await waitFor(() => expect(progress).toHaveBeenCalledTimes(2));
      expect(progress.mock.calls[1][0]).toMatchObject({ completed: true, alert: true });
    });

    it("Nothing to write", async () => {
      pass.run.mockImplementation(async (_userId, onProgress) => {
        (onProgress as (p: object) => void)({
          roomsDone: 2,
          roomsTotal: 2,
          covered: 0,
        });
        return "done";
      });
      await recorded("allowed");
      render(trust());

      await waitFor(() => expect(pass.run).toHaveBeenCalledTimes(1));
      await pause(20);
      expect(progress).not.toHaveBeenCalled();
    });
  });
});

describe("A replaced recovery key stops being active at once", () => {
  it("answers a request to read the settings again with a read of the files settings", async () => {
    const refreshRecoveryKey = vi.fn(async () => {});
    const view = render(
      <RecoveryKeyTrust
        activeRecoveryKey={KEY}
        userId={USER_ID}
        refreshRecoveryKey={refreshRecoveryKey}
      />,
    );

    noteRecoveryKeySkipped([KEY.id.toUpperCase()], KEY.id);
    expect(refreshRecoveryKey).toHaveBeenCalledTimes(1);

    view.unmount();
    noteRecoveryKeySkipped([KEY.id], KEY.id);
    expect(refreshRecoveryKey).toHaveBeenCalledTimes(1);
  });
});

describe("An issued file on a device without a confirmed pin is settled in one dialog", () => {
  const OTHER = {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    publicKey: arrayBufferToBase64(new Uint8Array(32).fill(9)),
  };
  const withoutPin = async () => {
    const view = renderTrust();
    await waitFor(() => expect(getTrustState().outcome).toBe("trusted"));
    return view;
  };
  const withChangedKey = async () => {
    server.value = await sealRecoveryKeyPin(
      { decision: "none", noticeShown: true, writtenAt: Date.now() + 1000, keyId: OTHER.id, publicKey: OTHER.publicKey },
      owner(),
    );
    const view = renderTrust();
    await waitFor(() => expect(getTrustState().outcome).toBe("changed"));
    return view;
  };
  const origin = async () =>
    (await getTofuStore(USER_ID).readKeys(RECOVERY_KEY_PIN_NAME))?.at(-1)?.origin;
  const dialogs = () =>
    screen.queryAllByRole("dialog", { name: "Common:RecoveryKeyIssuedFileTitle" });
  const pinned = async () =>
    ((await getTofuStore(USER_ID).readKeys(RECOVERY_KEY_PIN_NAME)) ?? []).map((k) => k.publicKey);

  it("Shown once", async () => {
    await withoutPin();

    const answers = [1, 2, 3].map(() => resolveOrganizationKey(KEY.id));

    await waitFor(() => expect(dialogs()).toHaveLength(1));
    expect(screen.getByTestId("recovery_key_fingerprint")).toHaveTextContent(
      "01234567 89abcdef 01234567 89abcdef",
    );
    await userEvent.click(screen.getByRole("button", { name: "Common:RecoveryKeyIssuedFileAccept" }));
    expect(await Promise.all(answers)).toEqual([true, true, true]);
  });

  it("Trusted", async () => {
    await withoutPin();

    const answer = resolveOrganizationKey(KEY.id);
    await userEvent.click(
      await screen.findByRole("button", { name: "Common:RecoveryKeyIssuedFileAccept" }),
    );

    expect(await answer).toBe(true);
    await waitFor(() => expect(dialogs()).toHaveLength(0));
    expect(await pinned()).toEqual([KEY.publicKey]);
    expect(await origin()).toBe("confirmed");
    expect(await recordOnServer()).toMatchObject({ keyId: KEY.id, origin: "confirmed" });
  });

  it("Confirmed in another tab", async () => {
    await withoutPin();
    const answer = resolveOrganizationKey(KEY.id);
    await waitFor(() => expect(dialogs()).toHaveLength(1));

    const elsewhere = await sealRecoveryKeyPin(
      {
        decision: "none",
        noticeShown: true,
        origin: "confirmed",
        writtenAt: Date.now() + 5000,
        keyId: KEY.id,
        publicKey: KEY.publicKey,
      },
      owner(),
    );
    server.value = elsewhere;
    const stored = socket.on.mock.calls.findLast(
      ([event]) => event === "s:change-recovery-key-pin",
    );
    act(() => stored![1]());

    expect(await answer).toBe(true);
    await waitFor(() => expect(dialogs()).toHaveLength(0));
    expect(await origin()).toBe("confirmed");
    expect(server.value).toBe(elsewhere);
  });

  it("Disabled key", async () => {
    render(
      <RecoveryKeyTrust
        disabledRecoveryKey={KEY}
        settingsKey={{ ...KEY, state: "disabled", createdOn: "2026-12-01T10:00:00.0000000Z" }}
        userId={USER_ID}
        isPrivateSection
      />,
    );
    await waitFor(() => expect(getTrustState().outcome).toBe("trusted"));
    expect(notices()).toEqual([]);
    expect(screen.queryAllByRole("dialog")).toHaveLength(0);

    const answer = resolveOrganizationKey(KEY.id);
    expect(await screen.findByText("Common:RecoveryKeyCreatedOn")).toBeVisible();
    await userEvent.click(
      await screen.findByRole("button", { name: "Common:RecoveryKeyIssuedFileAccept" }),
    );

    expect(await answer).toBe(true);
    expect(await origin()).toBe("confirmed");
    expect(getTrustedRecoveryKey()).toBeNull();
    // The entry of the user's own is written while the key can still be enabled.
    expect(rewriter.register).toHaveBeenCalled();
  });

  it("Not trusted", async () => {
    await withoutPin();

    const answer = resolveOrganizationKey(KEY.id);
    await userEvent.click(await screen.findByRole("button", { name: "Common:KeyChangedRefuse" }));

    expect(await answer).toBe(false);
    expect(await resolveOrganizationKey(KEY.id)).toBe(false);
    expect(dialogs()).toHaveLength(0);
    expect(await origin()).toBe("first-seen");
  });

  it("Asked again", async () => {
    await withoutPin();
    const refused = resolveOrganizationKey(KEY.id);
    await userEvent.click(await screen.findByRole("button", { name: "Common:KeyChangedRefuse" }));
    expect(await refused).toBe(false);

    askIssuedKeyAgain();
    const answer = resolveOrganizationKey(KEY.id);
    await userEvent.click(
      await screen.findByRole("button", { name: "Common:RecoveryKeyIssuedFileAccept" }),
    );

    expect(await answer).toBe(true);
    expect(await origin()).toBe("confirmed");
  });

  it("Over another dialog", async () => {
    encryption.isKeyChangePending = true;
    const view = await withoutPin();

    void resolveOrganizationKey(KEY.id);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(dialogs()).toHaveLength(0);

    encryption.isKeyChangePending = false;
    view.rerender(<RecoveryKeyTrust activeRecoveryKey={KEY} userId={USER_ID} />);
    await waitFor(() => expect(dialogs()).toHaveLength(1));
  });

  it("Key changed while a dialog is open: the personal key locked", async () => {
    const view = await withoutPin();
    const rerender = () =>
      view.rerender(<RecoveryKeyTrust activeRecoveryKey={KEY} userId={USER_ID} />);
    const answer = resolveOrganizationKey(KEY.id);
    await waitFor(() => expect(dialogs()).toHaveLength(1));

    encryption.isUnlocked = false;
    rerender();

    expect(await answer).toBe(false);
    await waitFor(() => expect(dialogs()).toHaveLength(0));
    expect(await origin()).toBe("first-seen");
    // Nobody refused: the next issued file asks again.
    encryption.isUnlocked = true;
    rerender();
    await waitFor(() => expect(getTrustState().outcome).toBe("trusted"));
    void resolveOrganizationKey(KEY.id);
    await waitFor(() => expect(dialogs()).toHaveLength(1));
  });

  it("Key changed while a dialog is open: another key in the settings", async () => {
    const view = await withoutPin();
    const answer = resolveOrganizationKey(KEY.id);
    await waitFor(() => expect(dialogs()).toHaveLength(1));

    view.rerender(
      <RecoveryKeyTrust
        activeRecoveryKey={{ ...OTHER, fingerprint: "ffffffffffffffffffffffffffffffff" }}
        userId={USER_ID}
      />,
    );

    expect(dialogs()).toHaveLength(0);
    expect(await answer).toBe(false);
    expect(await pinned()).toEqual([KEY.publicKey]);
    expect(await origin()).toBe("first-seen");
  });

  it("Key changed while the shown notice is being written", async () => {
    let written = () => {};
    const store = getTofuStore(USER_ID);
    const setExtras = store.setExtras.bind(store);
    const view = render(<RecoveryKeyTrust userId={USER_ID} />);
    vi.spyOn(store, "setExtras").mockImplementation(async (...args) => {
      // The write that follows the notice waits; the ones before it do not.
      if (args[1].noticeShown) await new Promise<void>((resolve) => (written = resolve));
      return setExtras(...args);
    });
    view.rerender(<RecoveryKeyTrust activeRecoveryKey={KEY} userId={USER_ID} />);
    await waitFor(() => expect(notices()).toHaveLength(1));

    view.rerender(
      <RecoveryKeyTrust
        activeRecoveryKey={{ ...OTHER, fingerprint: "ffffffffffffffffffffffffffffffff" }}
        userId={USER_ID}
      />,
    );

    await waitFor(() => expect(getTrustState().outcome).toBe("changed"));
    expect(getTrustState().key?.id).toBe(OTHER.id);
    expect(notices()).toHaveLength(1);
    written();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(getTrustState().outcome).toBe("changed");
    vi.mocked(store.setExtras).mockRestore();
  });

  it("Device that saw the key before", async () => {
    await getTofuStore(USER_ID).checkKey(RECOVERY_KEY_PIN_NAME, KEY.publicKey);
    await getTofuStore(USER_ID).setExtras(RECOVERY_KEY_PIN_NAME, {
      keyId: KEY.id,
      origin: "first-seen",
      noticeShown: true,
    });
    await withoutPin();

    void resolveOrganizationKey(KEY.id);

    await waitFor(() => expect(dialogs()).toHaveLength(1));
  });

  it("Changed key", async () => {
    await withChangedKey();

    expect(await resolveOrganizationKey(KEY.id)).toBe(false);

    expect(dialogs()).toHaveLength(0);
    expect(getTrustState().raiseChangeDialog).toBe(true);
  });
});

describe("Returned access is announced once", () => {
  const OWN = { userId: USER_ID, publicKey: "own-public", publicKeyId: "own-key-id" };
  const renderWithRewriter = () =>
    render(
      <RecoveryKeyTrust
        activeRecoveryKey={KEY}
        userId={USER_ID}
        getUserEncryptionKeys={() => OWN}
      />,
    );
  const restored = (count: number) =>
    act(() => rewriter.register.mock.lastCall![0].onRestored(count));
  const accessNotices = () =>
    notices().filter((text) => String(text).startsWith("Common:RecoveryKeyAccessReturnedNotice"));

  it("Files returned and opened", async () => {
    renderWithRewriter();
    await waitFor(() => expect(rewriter.register).toHaveBeenCalledTimes(1));
    expect(rewriter.register.mock.lastCall![0].ownKey()).toEqual(OWN);

    restored(3);

    expect(accessNotices()).toEqual(["Common:RecoveryKeyAccessReturnedNotice 3"]);
  });

  it("Files marked before the return", async () => {
    markReplacedKeyFile(41);
    markClosedEntryFile(42);
    const marked = () => isReplacedKeyFile(41) || isClosedEntryFile(42);
    const readFileNames = vi.fn(marked);
    render(
      <RecoveryKeyTrust
        activeRecoveryKey={KEY}
        userId={USER_ID}
        getUserEncryptionKeys={() => OWN}
        readFileNames={readFileNames}
      />,
    );
    expect(marked()).toBe(true);
    expect(readFileNames).not.toHaveBeenCalled();

    restored(3);

    expect(readFileNames).toHaveBeenCalledTimes(1);
    expect(readFileNames).toHaveReturnedWith(false);
  });

  it("Page opened again", async () => {
    const first = renderWithRewriter();
    restored(3);
    first.unmount();
    vi.mocked(toastr.info).mockClear();

    renderWithRewriter();
    await waitFor(() => expect(rewriter.register).toHaveBeenCalledTimes(2));

    expect(accessNotices()).toEqual([]);
  });

  it("Second recovery", async () => {
    renderWithRewriter();

    restored(3);
    restored(1);

    expect(accessNotices()).toEqual([
      "Common:RecoveryKeyAccessReturnedNotice 3",
      "Common:RecoveryKeyAccessReturnedNotice 1",
    ]);
  });

  it("Entries that could not be replaced", async () => {
    renderWithRewriter();
    await waitFor(() => expect(rewriter.register).toHaveBeenCalled());

    expect(accessNotices()).toEqual([]);
  });

  it("Recovery ends while the user's page is open", async () => {
    renderWithRewriter();
    await waitFor(() => expect(rewriter.register).toHaveBeenCalled());

    expect(socket.on.mock.calls.map(([event]) => event)).toEqual([
      "s:change-recovery-key-pin",
    ]);
    expect(accessNotices()).toEqual([]);
  });

  it("registers no rewriter on a portal without a recovery key", () => {
    render(<RecoveryKeyTrust activeRecoveryKey={null} userId={USER_ID} />);

    expect(rewriter.register).not.toHaveBeenCalled();
  });
});

describe("An own entry that does not open stays until the user decides", () => {
  const AUTHOR_ID = "22222222-2222-4222-8222-222222222222";
  const OWN_KEY_ID = "77777777-7777-4777-8777-777777777777";
  const pub = (pair: IdentityKeyPair) =>
    arrayBufferToBase64(pair.publicKey.buffer as ArrayBuffer);
  const ownKeys = () => ({
    userId: USER_ID,
    publicKey: pub(keyPair),
    publicKeyId: OWN_KEY_ID,
  });

  /** Downloads a file whose own entry was made with `by` and claims `senderId`. */
  const download = async (
    fileId: number,
    by: IdentityKeyPair,
    senderId: string,
    roomMemberKeys: { userId: string; publicKey: string }[],
  ) => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const fileKeys = await wrapDekForRecipients({
        dek: generateDEK(),
        senderIdentity: by,
        senderUserId: senderId,
        recipients: [{ userId: USER_ID, publicKey: pub(keyPair), publicKeyId: OWN_KEY_ID }],
        fileId,
      });
      await expect(
        decryptDownloadedFile({
          encryptedData: new ArrayBuffer(0),
          fileId,
          fileKeys,
          roomMemberKeys,
          userKeys: [{ id: OWN_KEY_ID }],
          userId: USER_ID,
          identity: keyPair,
          originalFileName: "file.docx",
          originalFileType: "",
        }),
      ).resolves.toMatchObject({ success: false });
      await vi.advanceTimersByTimeAsync(60_000);
    } finally {
      vi.useRealTimers();
    }
  };
  const renderWithKey = async (key: typeof KEY | null) => {
    render(
      <RecoveryKeyTrust
        activeRecoveryKey={key}
        userId={USER_ID}
        getUserEncryptionKeys={ownKeys}
      />,
    );
    if (key) await waitFor(() => expect(getTrustState().outcome).toBe("trusted"));
  };

  it("Author with a new key, reader on a new device", async () => {
    await renderWithKey(KEY);
    const formerKey = await generateIdentityKeyPair();
    const newKey = await generateIdentityKeyPair();

    await download(5, formerKey, AUTHOR_ID, [{ userId: AUTHOR_ID, publicKey: pub(newKey) }]);

    expect(deleteOwnFileEncryptionKey).not.toHaveBeenCalled();
  });

  it("Entry that opens with no sender key: issued by the organization", async () => {
    const tofu = getTofuStore(USER_ID);
    await tofu.checkKey(RECOVERY_KEY_PIN_NAME, KEY.publicKey);
    await tofu.setExtras(RECOVERY_KEY_PIN_NAME, { keyId: KEY.id, origin: "confirmed" });
    await renderWithKey(KEY);

    await download(6, await generateIdentityKeyPair(), KEY.id, []);

    expect(deleteOwnFileEncryptionKey).not.toHaveBeenCalled();
  });

  it("Portal without a recovery key", async () => {
    await renderWithKey(null);

    await download(7, await generateIdentityKeyPair(), AUTHOR_ID, [
      { userId: AUTHOR_ID, publicKey: pub(await generateIdentityKeyPair()) },
    ]);

    expect(deleteOwnFileEncryptionKey).not.toHaveBeenCalled();
  });
});
