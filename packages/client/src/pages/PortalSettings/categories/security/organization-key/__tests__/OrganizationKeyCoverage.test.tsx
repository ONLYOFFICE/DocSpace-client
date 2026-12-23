import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RecoveryKeyTrustState } from "@docspace/shared/services/encryption/recovery-key-trust";

const KEY = { id: "rk", publicKey: btoa("recovery".padEnd(32, ".")), fingerprint: "a1b2c3d4" };

const env = vi.hoisted(() => ({
  trust: {} as Record<string, unknown>,
  listeners: new Set<(state: unknown) => void>(),
  identity: null as object | null,
  unlock: vi.fn(),
  decide: vi.fn(),
  review: vi.fn(),
  hasConfiguredKey: true,
  isUnlocked: true,
}));

vi.mock("react-i18next", () => {
  const t = (key: string, options?: object) =>
    options ? `${key} ${JSON.stringify(options)}` : key;
  return { useTranslation: () => ({ ready: true, t }) };
});
vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => ({
    hasConfiguredKey: env.hasConfiguredKey,
    isUnlocked: env.isUnlocked,
    getIdentity: () => env.identity,
    requireIdentity: env.unlock,
  }),
}));
vi.mock("@docspace/shared/services/encryption/secret-storage", () => ({
  SecretStorage: { getCached: () => env.identity },
}));
vi.mock("@docspace/shared/services/encryption/recovery-key-trust", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getRecoveryKeyTrustState: () => env.trust,
  getTrustedRecoveryKey: () => (env.trust.outcome === "trusted" ? env.trust.key : null),
  subscribeRecoveryKeyTrust: (listener: (state: unknown) => void) => {
    env.listeners.add(listener);
    return () => env.listeners.delete(listener);
  },
  requestRecoveryKeyReview: env.review,
  setRecoveryKeyDecision: env.decide,
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  getRecoveryKeyCoverage: vi.fn(),
  getRoomRecoveryKeyMissingFiles: vi.fn(),
  getRoomEncryptionKeys: vi.fn(async () => []),
  getFilePublicKeys: vi.fn(async () => []),
}));
vi.mock("@docspace/shared/api/files", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getOwnFileEncryptionKeysBatch: vi.fn(async (ids: number[]) =>
    ids.map((fileId) => ({ fileId })),
  ),
  setFileEncryptionKeysBatch: vi.fn(),
}));
vi.mock("@docspace/shared/api/rooms", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getRooms: vi.fn(),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), info: vi.fn() },
}));
vi.mock("SRC_DIR/helpers/recoveryKeyPass", async (io) => {
  const actual = (await io()) as typeof import("SRC_DIR/helpers/recoveryKeyPass");
  return { runPassAsOperation: vi.fn(actual.runPassAsOperation) };
});

import { getOwnFileEncryptionKeysBatch } from "@docspace/shared/api/files";
import {
  getRecoveryKeyCoverage,
  getRoomRecoveryKeyMissingFiles,
} from "@docspace/shared/api/privacy";
import { getRooms } from "@docspace/shared/api/rooms";
import { COVERAGE_LOCK_PREFIX } from "@docspace/shared/services/private-room/recovery-key-coverage";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { runPassAsOperation } from "SRC_DIR/helpers/recoveryKeyPass";

import { OrganizationKeyCoverage } from "../OrganizationKeyCoverage";

const setTrust = (next: Partial<RecoveryKeyTrustState>) => {
  env.trust = { ...env.trust, ...next };
  env.listeners.forEach((listener) => listener(env.trust));
};
const trusted = (decision: "none" | "allowed" | "declined") =>
  setTrust({ outcome: "trusted", key: KEY, recordRead: true, decision });

const covered = (
  rooms: { roomId: number; archived?: boolean; ownerId?: string }[],
  uncoveredFiles = 3,
) => ({
  totalFiles: 10,
  uncoveredFiles,
  uncheckedFiles: 0,
  rooms: rooms.map(({ roomId, archived = false, ownerId = `owner-${roomId}` }) => ({
    roomId,
    title: `Room ${roomId}`,
    totalFiles: 2,
    uncoveredFiles: 1,
    uncheckedFiles: 0,
    archived,
    ownerId,
    ownerRemoved: false,
  })),
});
/** The caller may create in these rooms and in no other. */
const ownRooms = (ids: number[]) =>
  vi.mocked(getRooms).mockResolvedValue({
    folders: ids.map((id) => ({ id, security: { Create: true } })),
    total: ids.length,
  } as never);

const setOperation = vi.fn();
const loadPeople = vi.fn();
const renderBlock = () =>
  render(
    <Provider
      userStore={{ user: { id: "admin-1" } }}
      filesSettingsStore={{ activeRecoveryKey: KEY }}
      uploadDataStore={{
        secondaryProgressDataStore: { setSecondaryProgressBarData: setOperation },
      }}
    >
      <OrganizationKeyCoverage
        reads={0}
        people={{ "owner-20": { displayName: "Ann &amp; Co" } as never }}
        loadPeople={loadPeople}
      />
    </Provider>,
  );
const dialog = () =>
  screen.findByRole("dialog", { name: "Common:RecoveryKeyCoverageTitle" });
const allow = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByTestId("organization_key_cover_all"));
  await user.click(
    within(await dialog()).getByRole("button", { name: "Common:RecoveryKeyCoverageAccept" }),
  );
};

/** The locks of the browser; `held` are those of its other tabs. */
const setLocks = (held: string[] = []) =>
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: {
      request: (name: string, _options: object, run: (lock: object | null) => unknown) =>
        run(held.includes(name) ? null : { name }),
    },
  });

/** Rooms named by the requests of the pass. */
const reported = () =>
  vi.mocked(getRoomRecoveryKeyMissingFiles).mock.calls.map(([roomId]) => roomId);

beforeEach(() => {
  env.trust = { outcome: "none", key: null, recordRead: false, decision: "none" };
  env.identity = { publicKey: new Uint8Array(32), privateKey: new Uint8Array(32) };
  env.hasConfiguredKey = true;
  env.isUnlocked = true;
  env.unlock.mockImplementation(async () => env.identity);
  env.decide.mockImplementation(async (_owner: unknown, _key: unknown, decision: "allowed") => {
    setTrust({ decision });
  });
  vi.mocked(getRecoveryKeyCoverage).mockResolvedValue(covered([{ roomId: 10 }, { roomId: 20 }]));
  vi.mocked(getRoomRecoveryKeyMissingFiles).mockResolvedValue({ fileIds: [], hasMore: false });
  ownRooms([10]);
  setLocks();
});

afterEach(() => {
  Object.defineProperty(navigator, "locks", { configurable: true, value: undefined });
});

describe("A member covers all files of their rooms from the tab", () => {
  it("Started", async () => {
    const user = userEvent.setup();
    trusted("declined");
    ownRooms([10, 11]);
    let answerSecond: () => void = () => {};
    vi.mocked(getRoomRecoveryKeyMissingFiles)
      .mockResolvedValueOnce({ fileIds: [], hasMore: false })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            answerSecond = () => resolve({ fileIds: [], hasMore: false });
          }),
      );
    renderBlock();

    await allow(user);

    expect(env.decide).toHaveBeenCalledWith(
      { userId: "admin-1", keyPair: env.identity },
      KEY,
      "allowed",
    );
    await waitFor(() =>
      expect(screen.getByTestId("organization_key_cover_status")).toHaveTextContent(
        "Common:OrganizationKeyCarryOverProgress",
      ),
    );
    await act(async () => answerSecond());
    expect(screen.getByTestId("organization_key_cover_status")).toBeEmptyDOMElement();
    expect(reported()).toEqual([10, 11]);
    expect(toastr.error).not.toHaveBeenCalled();
  });

  it("Not confirmed", async () => {
    const user = userEvent.setup();
    trusted("allowed");
    renderBlock();

    await user.click(await screen.findByTestId("organization_key_cover_all"));
    await user.click(
      within(await dialog()).getByRole("button", { name: "Common:RecoveryKeyCoverageDecline" }),
    );

    expect(env.decide).not.toHaveBeenCalled();
    expect(reported()).toEqual([]);
  });

  it("Personal key locked", async () => {
    const user = userEvent.setup();
    let unlock: () => void = () => {};
    env.unlock.mockImplementation(
      () =>
        new Promise((resolve) => {
          unlock = () => resolve(env.identity);
        }),
    );
    renderBlock();

    await user.click(await screen.findByTestId("organization_key_cover_all"));
    expect(env.unlock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();

    // Trust is decided only once the key is unlocked.
    await act(async () => unlock());
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => trusted("none"));
    expect(await dialog()).toBeInTheDocument();
    expect(env.decide).not.toHaveBeenCalled();
    expect(reported()).toEqual([]);
  });

  it("Personal key left locked", async () => {
    const user = userEvent.setup();
    env.unlock.mockResolvedValue(null);
    renderBlock();

    await user.click(await screen.findByTestId("organization_key_cover_all"));
    act(() => trusted("none"));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(reported()).toEqual([]);
  });

  it("Key locked while the question is open", async () => {
    const user = userEvent.setup();
    trusted("none");
    renderBlock();
    await user.click(await screen.findByTestId("organization_key_cover_all"));
    await dialog();

    act(() => setTrust({ outcome: "none", key: null }));
    act(() => trusted("none"));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(env.decide).not.toHaveBeenCalled();
  });

  it("Changed key waiting for its answer", async () => {
    const user = userEvent.setup();
    setTrust({ outcome: "changed", key: KEY, recordRead: true, decision: "allowed" });
    renderBlock();

    await user.click(await screen.findByTestId("organization_key_cover_all"));

    await waitFor(() => expect(env.review).toHaveBeenCalledTimes(1));
    expect(env.decide).not.toHaveBeenCalled();
    expect(reported()).toEqual([]);
  });

  // Requirement "A recovery key that is not accepted is reported with what to do"
  it("Coverage asked from the tab", async () => {
    const user = userEvent.setup();
    setTrust({ outcome: "withdrawn", key: KEY, recordRead: false, decision: "none" });
    renderBlock();

    await user.click(await screen.findByTestId("organization_key_cover_all"));

    await waitFor(() =>
      expect(toastr.error).toHaveBeenCalledWith("Common:RecoveryKeyWithdrawnText"),
    );
    expect(env.review).not.toHaveBeenCalled();
    expect(env.decide).not.toHaveBeenCalled();
    expect(reported()).toEqual([]);
  });

  it("Rooms of others", async () => {
    const user = userEvent.setup();
    trusted("none");
    // The pass finds a file in the room of the caller and reads its own entry only.
    vi.mocked(getRoomRecoveryKeyMissingFiles).mockResolvedValue({ fileIds: [101], hasMore: false });
    vi.mocked(getRecoveryKeyCoverage).mockResolvedValue(
      covered([{ roomId: 10 }, { roomId: 20 }, { roomId: 30, archived: true }]),
    );
    renderBlock();

    const others = await screen.findByTestId("organization_key_cover_others");
    expect(within(others).getByText("Room 20 (Ann & Co)")).toBeInTheDocument();
    expect(others).not.toHaveTextContent("Room 10");
    expect(others).not.toHaveTextContent("Room 30");
    await waitFor(() => expect(loadPeople).toHaveBeenCalledWith(["owner-20"]));

    await allow(user);

    await waitFor(() => expect(getOwnFileEncryptionKeysBatch).toHaveBeenCalledWith([101]));
    expect(reported()).toEqual([10]);
  });

  it("Many rooms of others", async () => {
    const user = userEvent.setup();
    const rooms = Array.from({ length: 101 }, (_, i) => ({ roomId: 200 + i }));
    vi.mocked(getRecoveryKeyCoverage)
      .mockResolvedValueOnce(covered(rooms.slice(0, 100)))
      .mockResolvedValueOnce(covered(rooms.slice(100)));
    renderBlock();

    const others = await screen.findByTestId("organization_key_cover_others");
    expect(within(others).getAllByText(/^Room/)).toHaveLength(5);
    await user.click(screen.getByTestId("organization_key_cover_others_more"));

    expect(within(others).getAllByText(/^Room/)).toHaveLength(101);
    expect(vi.mocked(getRecoveryKeyCoverage).mock.calls).toEqual([
      [0, 100],
      [100, 100],
    ]);
  });

  it("Pass runs in another tab", async () => {
    const user = userEvent.setup();
    trusted("none");
    setLocks([`${COVERAGE_LOCK_PREFIX}admin-1`]);
    renderBlock();

    await allow(user);

    expect(await screen.findByText("Common:OrganizationKeyCoverRunning")).toBeInTheDocument();
    expect(reported()).toEqual([]);
  });

  it.each([
    ["File left", "partly", "Common:OrganizationKeyCoverPartly"],
    ["Key of the organization changed", "key-changed", "Common:OrganizationKeyCoverKeyChanged"],
    ["Permission withdrawn", "not-allowed", "Common:OrganizationKeyCoverNotAllowed"],
    ["Write refused", "write-refused", "Common:OrganizationKeyCoverNotStored"],
    ["Browser without a lock shared by tabs", "no-lock", "Common:OrganizationKeyCoverNoBrowser"],
    ["Personal key locked during the run", "locked", "Common:OrganizationKeyCoverLocked"],
  ] as const)("%s", async (_name, outcome, text) => {
    const user = userEvent.setup();
    trusted("none");
    env.isUnlocked = false;
    vi.mocked(runPassAsOperation).mockResolvedValueOnce(outcome);
    renderBlock();

    await allow(user);

    const status = screen.getByTestId("organization_key_cover_status");
    await waitFor(() => expect(status).toHaveTextContent(text));
    expect(toastr.error).not.toHaveBeenCalled();

    // The next run starts with a clean line.
    await user.click(screen.getByTestId("organization_key_cover_all"));
    expect(status).toBeEmptyDOMElement();
  });

  it("Personal key unlocked again", async () => {
    const user = userEvent.setup();
    trusted("none");
    vi.mocked(runPassAsOperation).mockResolvedValueOnce("locked");
    renderBlock();

    await allow(user);

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByTestId("organization_key_cover_status")).toBeEmptyDOMElement();
  });

  it.each([
    ["no file is left", () => vi.mocked(getRecoveryKeyCoverage).mockResolvedValue(covered([], 0))],
    ["the caller has no personal key", () => (env.hasConfiguredKey = false)],
  ])("Not offered when %s", async (_when, arrange) => {
    arrange();
    renderBlock();

    await screen.findByTestId("organization_key_coverage_files");
    expect(screen.queryByTestId("organization_key_cover_all")).toBeNull();
  });
});
