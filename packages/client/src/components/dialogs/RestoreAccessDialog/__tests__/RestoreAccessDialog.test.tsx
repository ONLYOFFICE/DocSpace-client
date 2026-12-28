import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options && key !== "Common:RestoreAccessDescription" ? `${key} ${JSON.stringify(options)}` : key,
    ready: true,
  }),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  getRecoveryUserKeys: vi.fn(),
  getRecoveryRooms: vi.fn(),
}));
vi.mock("@docspace/shared/services/encryption/identity", () => ({
  getPublicKeyFingerprint: async (key: string) => key.padEnd(64, "0"),
}));
vi.mock("@docspace/shared/services/encryption/recovery-session", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  openRecoverySession: vi.fn(),
}));
vi.mock("@docspace/shared/services/private-room/recovery-key-restore", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  restoreUserAccess: vi.fn(),
}));
vi.mock("@docspace/shared/dialogs/key-recovery", () => ({
  RecoveryPhraseInputModal: ({
    visible,
    error,
    onSubmit,
  }: {
    visible: boolean;
    error?: string | null;
    onSubmit: (words: string) => void;
  }) =>
    visible ? (
      <div data-testid="words_input">
        {error}
        <button type="button" onClick={() => onSubmit("typed words")}>
          submit words
        </button>
      </div>
    ) : null,
}));

import { getRecoveryRooms, getRecoveryUserKeys } from "@docspace/shared/api/privacy";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import {
  isReplacedKeyFile,
  markReplacedKeyFile,
} from "@docspace/shared/services/encryption/filename-cache";
import {
  openRecoverySession,
  RecoverySessionKeyMismatchError,
  type RecoverySession,
} from "@docspace/shared/services/encryption/recovery-session";
import {
  restoreUserAccess,
  type RestoreRoomProgress,
} from "@docspace/shared/services/private-room/recovery-key-restore";

import { getUserEncryptionKeysImpl } from "SRC_DIR/store/uploadDataStore/selectors.helpers";
import type UploadDataStore from "SRC_DIR/store/UploadDataStore";

import RestoreAccessDialog from "..";

const published = { id: "rk", publicKey: "pub" };
const user = { id: "u1", displayName: "Jane" };
const room = (returned: number, notReturned = 0): RestoreRoomProgress => ({
  roomId: 1,
  title: "Room",
  filesToRecover: 3,
  recoverableFiles: 3,
  archived: false,
  returned,
  notReturned,
  badEntries: 0,
  unchecked: 0,
  unfinished: false,
});

const fakeSession = () => {
  let open = true;
  const listeners: Array<() => void> = [];
  const session = {
    keyId: "rk",
    get isOpen() {
      return open;
    },
    onClose: (listener: () => void) => {
      listeners.push(listener);
      return () => undefined;
    },
    issue: vi.fn(),
    close: vi.fn(() => {
      if (!open) return;
      open = false;
      for (const listener of listeners) listener();
    }),
  };
  return session as unknown as RecoverySession & { close: ReturnType<typeof vi.fn> };
};

let session: ReturnType<typeof fakeSession>;
let finish: () => void;
let breakOff: () => void;
let progress: (rooms: RestoreRoomProgress[]) => void;

beforeEach(() => {
  filesSettingsStore.recoveryKey = {};
  vi.mocked(getRecoveryUserKeys).mockResolvedValue([{ id: "k1", publicKey: "abcd", date: "2026-01-01T00:00:00Z" }]);
  vi.mocked(getRecoveryRooms).mockResolvedValue({ rooms: [room(0)] });
  session = fakeSession();
  vi.mocked(openRecoverySession).mockResolvedValue(session);
  vi.mocked(restoreUserAccess).mockImplementation(
    ({ onProgress }) =>
      new Promise((resolve, reject) => {
        breakOff = () => reject(new Error("404"));
        progress = (rooms) => onProgress?.(rooms);
        finish = () => resolve([]);
      }),
  );
});

afterEach(() => vi.clearAllMocks());

const filesSettingsStore: { recoveryKey?: { formerKey?: object } } = {};

const renderDialog = (visible = true, onClose = vi.fn()) =>
  render(
    <RestoreAccessDialog visible={visible} onClose={onClose} user={user} published={published} />,
    {
      wrapper: ({ children }) => (
        <Provider filesSettingsStore={filesSettingsStore}>{children}</Provider>
      ),
    },
  );

const compared = () =>
  screen.getByRole("checkbox", { name: "Common:RestoreAccessFingerprintCompared" });

const tickAndContinue = async (actor: ReturnType<typeof userEvent.setup>) => {
  await screen.findByTestId("restore_access_key");
  await actor.click(compared());
  await actor.click(screen.getByTestId("restore_access_continue"));
};

const startRecovery = async (onClose = vi.fn()) => {
  const actor = userEvent.setup();
  const view = renderDialog(true, onClose);
  await tickAndContinue(actor);
  await actor.click(screen.getByRole("button", { name: "submit words" }));
  await screen.findByTestId("restore_access_key_in_memory");
  return { actor, view };
};

describe("The recovery dialog shows the fingerprint of the user's active key before the words", () => {
  it("User with a new key", async () => {
    renderDialog();

    expect(await screen.findByTestId("restore_access_key")).toHaveTextContent("abcd");
    expect(screen.getByRole("dialog", { name: /^Common:RestoreAccess/ })).toBeInTheDocument();
    expect(screen.getByText("Common:RestoreAccessKeyText")).toBeInTheDocument();
  });

  it("User with several keys", async () => {
    const pairs = [
      { id: "k-new", publicKey: "1111", date: "2026-06-01T00:00:00Z" },
      { id: "k-old", publicKey: "2222", date: "2026-01-01T00:00:00Z" },
    ];
    vi.mocked(getRecoveryUserKeys).mockResolvedValue(pairs);
    const actor = userEvent.setup();
    renderDialog();

    expect(await screen.findAllByTestId("restore_access_key")).toHaveLength(1);
    expect(screen.getByTestId("restore_access_key")).toHaveTextContent("1111");
    await tickAndContinue(actor);
    await actor.click(screen.getByRole("button", { name: "submit words" }));

    expect(restoreUserAccess).toHaveBeenCalledWith(
      expect.objectContaining({ userKey: expect.objectContaining({ id: "k-new" }) }),
    );
    const own = getUserEncryptionKeysImpl({
      userStore: { encryptionKeys: pairs, user: { id: "u1" } },
    } as unknown as UploadDataStore);
    expect(own.publicKeyId).toBe("k-new");
  });

  it("Box not ticked", async () => {
    const actor = userEvent.setup();
    renderDialog();
    await screen.findByTestId("restore_access_key");

    expect(compared()).not.toBeChecked();
    expect(screen.getByTestId("restore_access_continue")).toBeDisabled();
    await actor.click(screen.getByTestId("restore_access_continue"));

    expect(screen.queryByTestId("words_input")).not.toBeInTheDocument();
    expect(openRecoverySession).not.toHaveBeenCalled();
  });

  it("Box ticked", async () => {
    const actor = userEvent.setup();
    renderDialog();

    await tickAndContinue(actor);

    expect(await screen.findByTestId("words_input")).toBeInTheDocument();
  });

  it("Box unticked when the dialog is opened again", async () => {
    const actor = userEvent.setup();
    const view = renderDialog();
    await screen.findByTestId("restore_access_key");
    await actor.click(compared());

    view.rerender(
      <RestoreAccessDialog visible={false} onClose={vi.fn()} user={user} published={published} />,
    );
    view.rerender(
      <RestoreAccessDialog visible onClose={vi.fn()} user={user} published={published} />,
    );

    expect(compared()).not.toBeChecked();
    expect(screen.getByTestId("restore_access_continue")).toBeDisabled();
  });

  it("Nothing to return", async () => {
    vi.mocked(getRecoveryRooms).mockResolvedValue({ rooms: [] });
    renderDialog();

    expect(await screen.findByText("Common:RestoreAccessNothing")).toBeInTheDocument();
    expect(screen.queryByTestId("restore_access_continue")).not.toBeInTheDocument();
  });

  it("User without a key", async () => {
    vi.mocked(getRecoveryUserKeys).mockResolvedValue([]);
    renderDialog();

    expect(await screen.findByText("Common:RestoreAccessNoUserKey")).toBeInTheDocument();
    expect(screen.queryByText("Common:RestoreAccessNothing")).not.toBeInTheDocument();
    expect(screen.queryByTestId("restore_access_continue")).not.toBeInTheDocument();
  });

  it("Key set that cannot be read", async () => {
    const conflict = Object.assign(new Error("409"), { response: { status: 409 } });
    vi.mocked(getRecoveryUserKeys).mockRejectedValue(conflict);
    vi.mocked(getRecoveryRooms).mockRejectedValue(conflict);
    const onClose = vi.fn();
    renderDialog(true, onClose);

    expect(await screen.findByText(/Common:RestoreAccessKeySetUnreadable .*Jane/)).toBeInTheDocument();
    expect(screen.queryByTestId("restore_access_continue")).not.toBeInTheDocument();
    expect(toastr.error).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Recovery that cannot be prepared", async () => {
    const failure = Object.assign(new Error("404"), { response: { status: 404 } });
    vi.mocked(getRecoveryUserKeys).mockRejectedValue(failure);
    const onClose = vi.fn();
    renderDialog(true, onClose);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toastr.error).toHaveBeenCalledWith(failure);
  });

  it("Files that cannot be returned", async () => {
    vi.mocked(getRecoveryRooms)
      .mockResolvedValueOnce({
        rooms: Array.from({ length: 100 }, (_, i) => ({ ...room(0), roomId: i + 1 })),
      })
      .mockResolvedValueOnce({ rooms: [{ ...room(0), roomId: 101, filesToRecover: 5, recoverableFiles: 1 }] });
    renderDialog();
    await screen.findByTestId("restore_access_key");

    expect(screen.getByText('Common:RestoreAccessRecoverable {"count":301}')).toBeInTheDocument();
    expect(screen.getByText('Common:RestoreAccessNotPrepared {"count":4}')).toBeInTheDocument();
  });

  it("Every file prepared: nothing is said of files that cannot be returned", async () => {
    renderDialog();
    await screen.findByTestId("restore_access_key");

    expect(screen.queryByText(/RestoreAccessNotPrepared/)).not.toBeInTheDocument();
  });

  it("Nothing to return: rooms listed with no entry of the key", async () => {
    vi.mocked(getRecoveryRooms)
      .mockResolvedValueOnce({
        rooms: Array.from({ length: 100 }, (_, i) => ({ ...room(0), roomId: i + 1, recoverableFiles: 0 })),
      })
      .mockResolvedValueOnce({ rooms: [{ ...room(0), roomId: 101, recoverableFiles: 0 }] });
    renderDialog();

    expect(await screen.findByText("Common:RestoreAccessNothing")).toBeInTheDocument();
    expect(getRecoveryRooms).toHaveBeenLastCalledWith(user.id, 100, 100);
  });

  it("A room on a later page with an entry of the key is something to return", async () => {
    vi.mocked(getRecoveryRooms)
      .mockResolvedValueOnce({
        rooms: Array.from({ length: 100 }, (_, i) => ({ ...room(0), roomId: i + 1, recoverableFiles: 0 })),
      })
      .mockResolvedValueOnce({ rooms: [{ ...room(0), roomId: 101 }] });
    renderDialog();

    expect(await screen.findByTestId("restore_access_key")).toBeInTheDocument();
    expect(screen.queryByText("Common:RestoreAccessNothing")).toBeNull();
  });
});

describe("The words of the organization key are typed once per recovery", () => {
  it("Words of the key", async () => {
    await startRecovery();

    expect(openRecoverySession).toHaveBeenCalledWith("typed words", published);
    expect(restoreUserAccess).toHaveBeenCalledWith(
      expect.objectContaining({
        session,
        userId: "u1",
        userKey: expect.objectContaining({ id: "k1" }),
      }),
    );
    expect(screen.queryByTestId("words_input")).not.toBeInTheDocument();
  });

  it("Words of another key", async () => {
    vi.mocked(openRecoverySession).mockRejectedValue(
      new RecoverySessionKeyMismatchError(),
    );
    const actor = userEvent.setup();
    renderDialog();
    await tickAndContinue(actor);
    await actor.click(screen.getByRole("button", { name: "submit words" }));

    expect(await screen.findByTestId("words_input")).toHaveTextContent(
      "Common:RestoreAccessWrongWords",
    );
    expect(restoreUserAccess).not.toHaveBeenCalled();
  });
});

describe("A running recovery shows that the key is in memory and can be stopped", () => {
  it("Words not checked", async () => {
    const failure = new Error("network");
    vi.mocked(openRecoverySession).mockRejectedValue(failure);
    const actor = userEvent.setup();
    renderDialog();
    await tickAndContinue(actor);
    await actor.click(screen.getByRole("button", { name: "submit words" }));

    await vi.waitFor(() => expect(toastr.error).toHaveBeenCalledWith(failure));
    expect(screen.getByTestId("words_input")).not.toHaveTextContent("Common:");
    expect(restoreUserAccess).not.toHaveBeenCalled();
  });

  it("Recovery running", async () => {
    await startRecovery();
    act(() => progress([room(1)]));

    expect(screen.getByTestId("restore_access_progress")).toHaveTextContent(
      "Common:RestoreAccessProgress",
    );
    expect(screen.getByTestId("restore_access_stop")).toBeInTheDocument();
  });

  it("Stopped", async () => {
    const { actor } = await startRecovery();

    await actor.click(screen.getByTestId("restore_access_stop"));

    expect(session.close).toHaveBeenCalled();
    expect(screen.queryByTestId("restore_access_key_in_memory")).not.toBeInTheDocument();
  });

  it("Stopped: the end is told as interrupted", async () => {
    const { actor } = await startRecovery();
    act(() => progress([room(2)]));

    await actor.click(screen.getByTestId("restore_access_stop"));
    await act(async () => finish());

    const end = screen.getByTestId("restore_access_end");
    expect(end).toHaveTextContent('Common:RestoreAccessInterrupted {"count":2}');
    expect(end).not.toHaveTextContent("Common:RestoreAccessDone");
  });

  it("Ended", async () => {
    await startRecovery();
    act(() => progress([room(2, 1)]));
    await act(async () => finish());

    expect(screen.queryByTestId("restore_access_key_in_memory")).not.toBeInTheDocument();
    expect(screen.getByTestId("restore_access_end")).toHaveTextContent(
      "Common:RestoreAccessLeft",
    );
    expect(session.isOpen).toBe(false);
    const end = screen.getByTestId("restore_access_end");
    expect(end).toHaveTextContent('Common:RestoreAccessDone {"count":2}');
    expect(end).not.toHaveTextContent("Common:RestoreAccessBadEntries");
    expect(end).not.toHaveTextContent("Common:RestoreAccessUnchecked");
  });

  it("Ended: files with a bad entry and files not checked", async () => {
    await startRecovery();
    act(() => progress([{ ...room(2), badEntries: 1, unchecked: 2 }]));
    await act(async () => finish());

    const end = screen.getByTestId("restore_access_end");
    expect(end).toHaveTextContent('Common:RestoreAccessBadEntries {"count":1}');
    expect(end).toHaveTextContent('Common:RestoreAccessUnchecked {"count":2}');
    expect(end).not.toHaveTextContent("Common:RestoreAccessLeft");
    expect(end).not.toHaveTextContent("Common:RestoreAccessNotPrepared");
  });

  it("Ended: files without an entry are told from those that failed", async () => {
    await startRecovery();
    act(() => progress([{ ...room(2), recoverableFiles: 2 }]));
    await act(async () => finish());

    const end = screen.getByTestId("restore_access_end");
    expect(end).toHaveTextContent('Common:RestoreAccessNotPrepared {"count":1}');
    expect(end).not.toHaveTextContent("Common:RestoreAccessLeft");
  });

  it("Ended with rooms left", async () => {
    await startRecovery();
    act(() =>
      progress([
        room(2),
        { ...room(0), roomId: 2, title: "Second", unfinished: true },
        { ...room(1), roomId: 3, title: "Third", unfinished: true },
      ]),
    );
    await act(async () => finish());

    const end = screen.getByTestId("restore_access_end");
    expect(end).toHaveTextContent('Common:RestoreAccessRoomsLeft {"rooms":"Second, Third"}');
    expect(end).not.toHaveTextContent("Common:RestoreAccessDone");
  });

  it("Broken off", async () => {
    await startRecovery();
    act(() => progress([room(2)]));
    await act(async () => breakOff());

    const end = screen.getByTestId("restore_access_end");
    expect(end).toHaveTextContent('Common:RestoreAccessInterrupted {"count":2}');
    expect(end).not.toHaveTextContent("Common:RestoreAccessDone");
    expect(session.isOpen).toBe(false);
  });

  it("Own access: the marks of closed files are dropped, so the files are read again", async () => {
    markReplacedKeyFile(7);
    await startRecovery();
    expect(isReplacedKeyFile(7)).toBe(true);

    await act(async () => finish());

    expect(isReplacedKeyFile(7)).toBe(false);
  });

  it("Started again", async () => {
    const first = await startRecovery();
    first.view.unmount();
    vi.mocked(openRecoverySession).mockClear();
    session = fakeSession();
    vi.mocked(openRecoverySession).mockResolvedValue(session);

    await startRecovery();

    expect(openRecoverySession).toHaveBeenCalledTimes(1);
  });

  it("Closing the dialog closes the session", async () => {
    const { view } = await startRecovery();

    view.unmount();

    expect(session.close).toHaveBeenCalled();
  });

  it("closes a session that opened after the dialog was closed", async () => {
    const actor = userEvent.setup();
    let open: (opened: RecoverySession) => void = () => {};
    vi.mocked(openRecoverySession).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          open = resolve;
        }),
    );
    const view = renderDialog();
    await tickAndContinue(actor);
    await actor.click(screen.getByRole("button", { name: "submit words" }));

    view.unmount();
    open(session);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(session.close).toHaveBeenCalled();
    expect(restoreUserAccess).not.toHaveBeenCalled();
  });
});

describe("A dialog of the organization key with something to lose asks before it closes", () => {
  const confirmation = () =>
    screen.queryAllByRole("dialog").find((dialog) =>
      dialog.textContent?.includes("Common:UnsavedChangesDescription"),
    );

  it("Run in progress", async () => {
    const onClose = vi.fn();
    const { actor } = await startRecovery(onClose);

    await actor.keyboard("{Escape}");

    expect(confirmation()).toBeDefined();
    expect(onClose).not.toHaveBeenCalled();
    expect(session.close).not.toHaveBeenCalled();

    await actor.click(within(confirmation()!).getByRole("button", { name: "Common:CloseButton" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Nothing to lose", async () => {
    const actor = userEvent.setup();
    const onClose = vi.fn();
    renderDialog(true, onClose);
    await screen.findByTestId("restore_access_key");

    await actor.keyboard("{Escape}");

    expect(confirmation()).toBeUndefined();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("The recovery of a user says when files may rest on the former key", () => {
  const note = "Common:RestoreAccessFormerKey";
  const partlyPrepared = { ...room(0), recoverableFiles: 2 };

  it("Unfinished change", async () => {
    filesSettingsStore.recoveryKey = { formerKey: { id: "former" } };
    vi.mocked(getRecoveryRooms).mockResolvedValue({ rooms: [partlyPrepared] });
    const actor = userEvent.setup();
    renderDialog();
    await screen.findByTestId("restore_access_key");
    expect(screen.getByText('Common:RestoreAccessNotPrepared {"count":1}')).toBeInTheDocument();
    expect(screen.getByText(note)).toBeInTheDocument();

    await tickAndContinue(actor);
    await actor.click(screen.getByRole("button", { name: "submit words" }));
    await screen.findByTestId("restore_access_key_in_memory");
    act(() => progress([{ ...partlyPrepared, returned: 2 }]));
    await act(async () => finish());

    expect(screen.getByTestId("restore_access_end")).toHaveTextContent(note);
  });

  it("Unfinished change: no file that can be returned", async () => {
    filesSettingsStore.recoveryKey = { formerKey: { id: "former" } };
    vi.mocked(getRecoveryRooms).mockResolvedValue({ rooms: [{ ...room(0), recoverableFiles: 0 }] });
    renderDialog();

    expect(await screen.findByText("Common:RestoreAccessNothing")).toBeInTheDocument();
    expect(screen.getByText(note)).toBeInTheDocument();
  });

  it("Unfinished change: every file prepared", async () => {
    filesSettingsStore.recoveryKey = { formerKey: { id: "former" } };
    renderDialog();
    await screen.findByTestId("restore_access_key");

    expect(screen.queryByText(note)).not.toBeInTheDocument();
  });

  it("No unfinished change", async () => {
    vi.mocked(getRecoveryRooms).mockResolvedValue({ rooms: [partlyPrepared] });
    renderDialog();
    await screen.findByTestId("restore_access_key");

    expect(screen.getByText('Common:RestoreAccessNotPrepared {"count":1}')).toBeInTheDocument();
    expect(screen.queryByText(note)).not.toBeInTheDocument();
  });
});
