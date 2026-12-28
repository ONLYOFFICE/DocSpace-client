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

import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: object) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
    i18n: { language: "en" },
    ready: true,
  }),
}));
vi.mock("@docspace/shared/dialogs/key-recovery", () => ({
  RecoveryPhraseInputModal: (props: {
    visible: boolean;
    error?: string | null;
    onSubmit: (words: string) => void;
    onCancel: () => void;
  }) =>
    props.visible ? (
      <div>
        <button type="button" onClick={() => props.onSubmit("typed words")}>
          submit words
        </button>
        <button type="button" onClick={props.onCancel}>
          cancel words
        </button>
        {props.error ? <p>{props.error}</p> : null}
      </div>
    ) : null,
}));
const fake = vi.hoisted(() => ({
  session: null as null | {
    keyId: string;
    isOpen: boolean;
    close: ReturnType<typeof vi.fn>;
    onClose: (listener: () => void) => () => void;
    listeners: (() => void)[];
  },
}));
vi.mock("@docspace/shared/services/encryption/recovery-session", async (io) => {
  const actual = (await io()) as Record<string, unknown>;
  return {
    ...actual,
    openRecoverySession: vi.fn(async () => {
      const session = {
        keyId: "rk",
        isOpen: true,
        listeners: [] as (() => void)[],
        close: vi.fn(() => {
          if (!session.isOpen) return;
          session.isOpen = false;
          session.listeners.forEach((listener) => listener());
        }),
        onClose: (listener: () => void) => {
          session.listeners.push(listener);
          return () => {};
        },
      };
      fake.session = session;
      return session;
    }),
  };
});
vi.mock("@docspace/shared/services/private-room/recovery-key-verify", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  verifyRecoveryWraps: vi.fn(),
  deleteBadRecoveryWraps: vi.fn(),
  recordCleanedCheck: vi.fn(async () => ({})),
}));
vi.mock("@docspace/shared/utils/common", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  createPasswordHash: vi.fn((password: string) => `hash-of-${password}`),
}));
vi.mock("@docspace/shared/api/people", () => ({
  getUserById: vi.fn(async (id: string) => ({ id, displayName: `Name of ${id}` })),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), success: vi.fn() },
}));

import {
  openRecoverySession,
  RecoverySessionKeyMismatchError,
} from "@docspace/shared/services/encryption/recovery-session";
import {
  deleteBadRecoveryWraps,
  recordCleanedCheck,
  verifyPositionName,
  verifyRecoveryWraps,
  type VerifyProgress,
  type VerifyResult,
} from "@docspace/shared/services/private-room/recovery-key-verify";
import { createPasswordHash } from "@docspace/shared/utils/common";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import {
  OrganizationKeyWrapsCheck,
  WrapsCheckDialog,
} from "../OrganizationKeyWrapsCheck";

const published = { id: "rk", publicKey: "pub", fingerprint: "a1b2" };
const hashSettings = { salt: "salt", size: 256, iterations: 1 };

const outcome = (extra: Partial<VerifyResult> = {}): VerifyResult => ({
  good: 5,
  unchecked: 1,
  bad: [],
  complete: true,
  stopped: false,
  ...extra,
});

const twoAuthors = outcome({
  bad: [
    { roomId: 1, fileId: 101, makerId: "alice", digest: "d" },
    { roomId: 1, fileId: 102, makerId: "alice", digest: "d" },
    { roomId: 2, fileId: 201, makerId: "bob", digest: "d" },
  ],
});

const stores = (children: React.ReactNode) => (
  <Provider
    settingsStore={{ hashSettings }}
    userStore={{ user: { id: "admin-1" } }}
    filesSettingsStore={{ activeRecoveryKey: published }}
  >
    {children}
  </Provider>
);

const renderDialog = (handlers: { onVerified?: () => void; onDeleted?: () => void; onClose?: () => void } = {}) =>
  render(
    stores(
      <WrapsCheckDialog
        published={published}
        userId="admin-1"
        onVerified={handlers.onVerified ?? vi.fn()}
        onDeleted={handlers.onDeleted ?? vi.fn()}
        onClose={handlers.onClose ?? vi.fn()}
      />,
    ),
  );

const runWith = async (result: VerifyResult, handlers = {}) => {
  const user = userEvent.setup();
  vi.mocked(verifyRecoveryWraps).mockResolvedValue(result);
  const view = renderDialog(handlers);
  await user.click(screen.getByRole("button", { name: "submit words" }));
  await screen.findByTestId("organization_key_wraps_result");
  return { user, view };
};

const openDeletion = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByTestId("organization_key_wraps_delete"));
  return screen.findByRole("dialog", { name: "Common:OrganizationKeyCheckWrapsDelete" });
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  fake.session = null;
});

describe("The files prepared for recovery are checked from the tab", () => {
  it("Check started", async () => {
    const user = userEvent.setup();
    let report: ((progress: VerifyProgress) => void) | undefined;
    let finish: ((result: VerifyResult) => void) | undefined;
    vi.mocked(verifyRecoveryWraps).mockImplementation(({ onProgress }) => {
      report = onProgress;
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
    renderDialog();

    await user.click(screen.getByRole("button", { name: "submit words" }));
    act(() => report!({ good: 0, unchecked: 0, bad: [], roomsDone: 1, roomsTotal: 3 }));

    expect(screen.getByTestId("organization_key_wraps_progress")).toHaveTextContent(
      'Common:OrganizationKeyCheckWrapsProgress {"done":1,"total":3}',
    );
    expect(screen.getByTestId("organization_key_wraps_key_in_memory")).toBeInTheDocument();
    expect(screen.getByTestId("organization_key_wraps_stop")).toBeInTheDocument();
    expect(verifyRecoveryWraps).toHaveBeenCalledWith(
      expect.objectContaining({ session: fake.session, userId: "admin-1" }),
    );
    await act(async () => finish!(outcome()));
  });

  it("Words of another key", async () => {
    const user = userEvent.setup();
    vi.mocked(openRecoverySession).mockRejectedValueOnce(
      new RecoverySessionKeyMismatchError(),
    );
    renderDialog();

    await user.click(screen.getByRole("button", { name: "submit words" }));

    expect(await screen.findByText("Common:RestoreAccessWrongWords")).toBeInTheDocument();
    expect(verifyRecoveryWraps).not.toHaveBeenCalled();
  });

  it("Words not checked", async () => {
    const user = userEvent.setup();
    const failure = new Error("network");
    vi.mocked(openRecoverySession)
      .mockRejectedValueOnce(new RecoverySessionKeyMismatchError())
      .mockRejectedValueOnce(failure);
    renderDialog();

    await user.click(screen.getByRole("button", { name: "submit words" }));
    expect(await screen.findByText("Common:RestoreAccessWrongWords")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "submit words" }));

    await waitFor(() => expect(toastr.error).toHaveBeenCalledWith(failure));
    expect(screen.queryByText("Common:RestoreAccessWrongWords")).toBeNull();
    expect(screen.queryByText("Common:InvalidRecoveryPhrase")).toBeNull();
    expect(verifyRecoveryWraps).not.toHaveBeenCalled();
  });

  it("Stopped", async () => {
    const user = userEvent.setup();
    vi.mocked(verifyRecoveryWraps).mockImplementation(
      () =>
        new Promise((resolve) => {
          const wait = setInterval(() => {
            if (!fake.session!.isOpen) {
              clearInterval(wait);
              resolve(outcome({ complete: false, stopped: true, bad: [{ roomId: 1, fileId: 9, makerId: "m", digest: "d" }] }));
            }
          }, 5);
        }),
    );
    renderDialog();

    await user.click(screen.getByRole("button", { name: "submit words" }));
    await user.click(await screen.findByTestId("organization_key_wraps_stop"));

    expect(fake.session!.close).toHaveBeenCalled();
    await screen.findByTestId("organization_key_wraps_result");
    expect(screen.queryByTestId("organization_key_wraps_key_in_memory")).toBeNull();
    expect(screen.queryByTestId("organization_key_wraps_delete")).toBeNull();
    expect(screen.getByTestId("organization_key_wraps_stopped")).toBeVisible();
  });

  it("Interrupted check offered again", async () => {
    localStorage.setItem(
      verifyPositionName("admin-1"),
      JSON.stringify({ keyId: "rk", roomId: 2, afterFileId: 5, good: 1, unchecked: 0, bad: [], incomplete: false, startedOn: "s", savedAt: Date.now() }),
    );
    const user = userEvent.setup();
    vi.mocked(verifyRecoveryWraps).mockResolvedValue(outcome());
    render(stores(<OrganizationKeyWrapsCheck published={published} onChanged={vi.fn()} />));

    expect(screen.getByText("Common:OrganizationKeyCheckWrapsInterrupted")).toBeInTheDocument();
    await user.click(screen.getByTestId("organization_key_wraps_check"));
    await user.click(screen.getByRole("button", { name: "submit words" }));

    await waitFor(() => expect(verifyRecoveryWraps).toHaveBeenCalledTimes(1));
  });

  it("Interrupted check of another key is not offered", () => {
    localStorage.setItem(
      verifyPositionName("admin-1"),
      JSON.stringify({ keyId: "rk-old", roomId: 2, afterFileId: 5, good: 1, unchecked: 0, bad: [], incomplete: false, startedOn: "s", savedAt: Date.now() }),
    );
    render(stores(<OrganizationKeyWrapsCheck published={published} onChanged={vi.fn()} />));

    expect(screen.queryByText("Common:OrganizationKeyCheckWrapsInterrupted")).toBeNull();
  });

  it("Full check ended", async () => {
    const user = userEvent.setup();
    vi.mocked(verifyRecoveryWraps).mockResolvedValue(
      outcome({ verifiedOn: "2026-12-18T12:00:00Z" }),
    );
    const onChanged = vi.fn();
    render(
      stores(<OrganizationKeyWrapsCheck published={published} verifiedOn="2026-12-01T08:00:00Z" onChanged={onChanged} />),
    );
    const before = screen.getByTestId("organization_key_wraps_verified").textContent;

    await user.click(screen.getByTestId("organization_key_wraps_check"));
    await user.click(screen.getByRole("button", { name: "submit words" }));
    await screen.findByTestId("organization_key_wraps_result");

    expect(screen.getByTestId("organization_key_wraps_verified").textContent).not.toBe(before);
    expect(screen.getByTestId("organization_key_wraps_verified")).toHaveTextContent(
      "Common:OrganizationKeyCheckWrapsVerified",
    );
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("Check that left rooms unread", async () => {
    await runWith(outcome({ complete: false }));

    expect(screen.getByTestId("organization_key_wraps_incomplete")).toHaveTextContent(
      "Common:OrganizationKeyCheckWrapsIncomplete",
    );
  });

  it("A full check says nothing of unread rooms", async () => {
    await runWith(outcome());

    expect(screen.queryByTestId("organization_key_wraps_incomplete")).toBeNull();
    expect(screen.queryByTestId("organization_key_wraps_damaged")).toBeNull();
    expect(screen.queryByTestId("organization_key_wraps_time_not_saved")).toBeNull();
  });

  const end = {
    keyId: "rk", roomId: 2, afterFileId: 201, good: 5, unchecked: 1, bad: twoAuthors.bad,
    incomplete: false, startedOn: "2026-12-24T10:00:00Z", savedAt: 1,
  };
  const deleteWith = async (left: VerifyResult["bad"], result: VerifyResult, handlers = {}) => {
    const { user } = await runWith(result, handlers);
    vi.mocked(deleteBadRecoveryWraps).mockResolvedValue({ deleted: 3 - left.length, left, passwordRefused: false, passwordBlocked: false });
    const dialog = await openDeletion(user);
    await user.type(within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword"), "typed{Enter}");
    await screen.findByTestId("organization_key_wraps_deleted");
  };

  it("Full check that found damaged entries", async () => {
    const onVerified = vi.fn();
    await deleteWith([twoAuthors.bad[2]], { ...twoAuthors, end }, { onVerified });

    expect(screen.getByTestId("organization_key_wraps_damaged")).toHaveTextContent(
      "Common:OrganizationKeyCheckWrapsDamagedFound",
    );
    expect(recordCleanedCheck).not.toHaveBeenCalled();
    expect(onVerified).not.toHaveBeenCalled();
  });

  it.each(["passwordRefused", "passwordBlocked"])(
    "Password refused after a part was deleted: %s",
    async (refusal) => {
      const onDeleted = vi.fn();
      const { user } = await runWith({ ...twoAuthors, end }, { onDeleted });
      vi.mocked(deleteBadRecoveryWraps).mockResolvedValue({
        deleted: 2, left: [twoAuthors.bad[2]], passwordRefused: false, passwordBlocked: false, [refusal]: true,
      });
      const dialog = await openDeletion(user);
      await user.type(within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword"), "typed{Enter}");

      expect(await screen.findByTestId("organization_key_wraps_deleted")).toHaveTextContent('{"count":2}');
      expect(screen.getByText('Common:OrganizationKeyCheckWrapsBad {"count":1}')).toBeInTheDocument();
      expect(screen.queryByTestId("organization_key_wraps_delete_dialog")).toBeNull();
      expect(screen.getByTestId("organization_key_wraps_delete")).toBeInTheDocument();
      expect(recordCleanedCheck).not.toHaveBeenCalled();
      expect(onDeleted).toHaveBeenCalledTimes(1);
    },
  );

  it("Damaged entries of a full check deleted", async () => {
    const onVerified = vi.fn();
    const onDeleted = vi.fn();
    vi.mocked(recordCleanedCheck).mockResolvedValueOnce({ verifiedOn: end.startedOn });
    await deleteWith([], { ...twoAuthors, end }, { onVerified, onDeleted });

    expect(recordCleanedCheck).toHaveBeenCalledWith("admin-1", end);
    expect(onVerified).toHaveBeenCalledWith(end.startedOn);
    expect(onDeleted).not.toHaveBeenCalled();
    expect(screen.queryByTestId("organization_key_wraps_damaged")).toBeNull();
    expect(screen.queryByTestId("organization_key_wraps_time_not_saved")).toBeNull();
  });

  it("Time that could not be saved after the deletion", async () => {
    const onVerified = vi.fn();
    vi.mocked(recordCleanedCheck).mockResolvedValueOnce({ timeNotSaved: true });
    await deleteWith([], { ...twoAuthors, end }, { onVerified });

    expect(screen.getByTestId("organization_key_wraps_time_not_saved")).toBeVisible();
    expect(onVerified).not.toHaveBeenCalled();
  });

  it("Damaged entries of a check that left rooms unread deleted", async () => {
    await deleteWith([], { ...twoAuthors, complete: false });

    expect(recordCleanedCheck).not.toHaveBeenCalled();
    expect(screen.getByTestId("organization_key_wraps_incomplete")).toBeVisible();
  });

  it("Time that could not be saved", async () => {
    const onVerified = vi.fn();
    await runWith(outcome({ timeNotSaved: true }), { onVerified });

    expect(screen.getByTestId("organization_key_wraps_time_not_saved")).toHaveTextContent(
      "Common:OrganizationKeyCheckWrapsTimeNotSaved",
    );
    expect(onVerified).not.toHaveBeenCalled();
  });
});

describe("The result of the check names the bad entries and who wrote them", () => {
  it("Bad entries of two authors", async () => {
    await runWith(twoAuthors);

    await waitFor(() =>
      expect(screen.getAllByTestId("organization_key_wraps_author").map((row) => row.textContent)).toEqual([
        'Common:OrganizationKeyCheckWrapsAuthor {"userName":"Name of alice","count":2}',
        'Common:OrganizationKeyCheckWrapsAuthor {"userName":"Name of bob","count":1}',
      ]),
    );
    expect(screen.getByText('Common:OrganizationKeyCheckWrapsBad {"count":3}')).toBeInTheDocument();
    expect(screen.getByTestId("organization_key_wraps_delete")).toBeInTheDocument();
  });

  it("Nothing bad", async () => {
    await runWith(outcome());

    expect(screen.getByText('Common:OrganizationKeyCheckWrapsGood {"count":5}')).toBeInTheDocument();
    expect(screen.getByText('Common:OrganizationKeyCheckWrapsUnchecked {"count":1}')).toBeInTheDocument();
    expect(screen.queryByTestId("organization_key_wraps_delete")).toBeNull();
  });

  it("shows no name and no id of a file", async () => {
    await runWith(twoAuthors);

    const text = document.body.textContent ?? "";
    for (const id of ["101", "102", "201"]) expect(text).not.toContain(id);
  });

  it("closes the session when the run ends", async () => {
    await runWith(outcome());

    expect(fake.session!.close).toHaveBeenCalled();
  });

  it("closes the session when the dialog unmounts", async () => {
    const user = userEvent.setup();
    vi.mocked(verifyRecoveryWraps).mockImplementation(() => new Promise(() => {}));
    const view = renderDialog();
    await user.click(screen.getByRole("button", { name: "submit words" }));
    await screen.findByTestId("organization_key_wraps_stop");

    view.unmount();

    expect(fake.session!.close).toHaveBeenCalled();
  });

  it("closes a session that opened after the dialog was closed", async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    let open: (session: unknown) => void = () => {};
    vi.mocked(openRecoverySession).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          open = resolve as (session: unknown) => void;
        }),
    );
    const view = renderDialog();
    await user.click(screen.getByRole("button", { name: "submit words" }));

    view.unmount();
    open({ keyId: "rk", isOpen: true, close, onClose: () => () => {} });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(close).toHaveBeenCalled();
    expect(verifyRecoveryWraps).not.toHaveBeenCalled();
  });
});

describe("A dialog of the organization key with something to lose asks before it closes", () => {
  const confirmation = () =>
    screen.queryAllByRole("dialog").find((dialog) =>
      dialog.textContent?.includes("Common:UnsavedChangesDescription"),
    );

  it("Run in progress", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.mocked(verifyRecoveryWraps).mockImplementation(() => new Promise(() => {}));
    renderDialog({ onClose });
    await user.click(screen.getByRole("button", { name: "submit words" }));
    await screen.findByTestId("organization_key_wraps_stop");

    await user.keyboard("{Escape}");

    expect(confirmation()).toBeDefined();
    expect(onClose).not.toHaveBeenCalled();
    expect(fake.session!.close).not.toHaveBeenCalled();

    await user.click(within(confirmation()!).getByRole("button", { name: "Common:CancelButton" }));
    expect(confirmation()).toBeUndefined();
    expect(fake.session!.isOpen).toBe(true);

    await user.keyboard("{Escape}");
    await user.click(within(confirmation()!).getByRole("button", { name: "Common:CloseButton" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Bad entries shown", async () => {
    const onClose = vi.fn();
    const { user } = await runWith(twoAuthors, { onClose });

    await user.click(
      within(screen.getByTestId("organization_key_wraps_check_dialog")).getByTestId("aside_header_close_icon_button"),
    );

    expect(confirmation()).toBeDefined();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Escape in the deletion of bad entries closes the deletion alone", async () => {
    const onClose = vi.fn();
    const { user } = await runWith(twoAuthors, { onClose });
    await openDeletion(user);

    await user.keyboard("{Escape}");

    expect(screen.queryByTestId("organization_key_wraps_delete_dialog")).toBeNull();
    expect(confirmation()).toBeUndefined();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Close button of a result with bad entries", async () => {
    const onClose = vi.fn();
    const { user } = await runWith(twoAuthors, { onClose });

    await user.click(screen.getByTestId("organization_key_wraps_close"));

    expect(await screen.findByText("Common:UnsavedChangesDescription")).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Dialog opened, room done", async () => {
    vi.mocked(verifyRecoveryWraps).mockImplementation(({ onProgress }) => {
      onProgress?.({ good: 0, unchecked: 0, bad: [], roomsDone: 1, roomsTotal: 3 });
      return new Promise(() => {});
    });
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole("button", { name: "submit words" }));

    expect(
      await screen.findByRole("dialog", { name: "Common:OrganizationKeyCheckWraps" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("organization_key_wraps_progress")).toHaveAttribute("role", "status");
  });

  it("Nothing to lose: a result without bad entries", async () => {
    const onClose = vi.fn();
    const { user } = await runWith(outcome(), { onClose });

    await user.keyboard("{Escape}");

    expect(confirmation()).toBeUndefined();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("Bad entries are deleted from the tab only after a separate confirmation", () => {
  it("Deletion confirmed", async () => {
    const onDeleted = vi.fn();
    vi.mocked(deleteBadRecoveryWraps).mockResolvedValue({ deleted: 3, left: [], passwordRefused: false, passwordBlocked: false });
    const { user } = await runWith(twoAuthors, { onDeleted });
    const dialog = await openDeletion(user);

    await user.type(within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword"), "zq-typed-pw");
    await user.click(within(dialog).getByRole("button", { name: "Common:Delete" }));

    expect(await screen.findByTestId("organization_key_wraps_deleted")).toHaveTextContent(
      'Common:OrganizationKeyCheckWrapsDeleted {"count":3}',
    );
    expect(deleteBadRecoveryWraps).toHaveBeenCalledWith({
      keyId: published.id,
      bad: twoAuthors.bad,
      passwordHash: vi.mocked(createPasswordHash).mock.results[0].value,
    });
    expect(createPasswordHash).toHaveBeenCalledWith("zq-typed-pw", hashSettings);
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("organization_key_wraps_delete")).toBeNull();
  });

  it("No password typed", async () => {
    const { user } = await runWith(twoAuthors);
    const dialog = await openDeletion(user);

    expect(within(dialog).getByRole("button", { name: "Common:Delete" })).toBeDisabled();
    await user.type(within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword"), "{Enter}");
    expect(deleteBadRecoveryWraps).not.toHaveBeenCalled();
  });

  it("Password refused", async () => {
    vi.mocked(deleteBadRecoveryWraps).mockResolvedValue({ deleted: 0, left: twoAuthors.bad, passwordRefused: true, passwordBlocked: false });
    const { user } = await runWith(twoAuthors);
    const dialog = await openDeletion(user);

    await user.type(within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword"), "wrong{Enter}");

    expect(await within(dialog).findByText("Common:OrganizationKeyPasswordRefused", { ignore: "[role=status]" })).toBeInTheDocument();
    expect(
      screen.getByRole("dialog", { name: "Common:OrganizationKeyCheckWrapsDelete" }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("organization_key_wraps_deleted")).toBeNull();
  });

  it("Attempts blocked (RecoveryKeyManager.DemandPasswordAsync, RecoveryKeyPasswordBlockedException)", async () => {
    vi.mocked(deleteBadRecoveryWraps).mockResolvedValue({ deleted: 0, left: twoAuthors.bad, passwordRefused: false, passwordBlocked: true });
    const { user } = await runWith(twoAuthors);
    const dialog = await openDeletion(user);

    await user.type(within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword"), "right{Enter}");

    expect(await within(dialog).findByText("Common:OrganizationKeyPasswordBlocked", { ignore: "[role=status]" })).toBeInTheDocument();
    expect(within(dialog).queryByText("Common:OrganizationKeyPasswordRefused")).toBeNull();
    expect(within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword")).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByTestId("organization_key_wraps_deleted")).toBeNull();
  });

  it("Password not kept", async () => {
    vi.mocked(deleteBadRecoveryWraps).mockResolvedValue({ deleted: 0, left: twoAuthors.bad, passwordRefused: true, passwordBlocked: false });
    const { user } = await runWith(twoAuthors);
    const dialog = await openDeletion(user);
    const field = within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword");

    await user.type(field, "zq-typed-pw{Enter}");
    await within(dialog).findByText("Common:OrganizationKeyPasswordRefused", { ignore: "[role=status]" });

    expect(field).toHaveValue("");
    expect(document.body.innerHTML).not.toContain("zq-typed-pw");
    expect(document.body.innerHTML).not.toContain("hash-of-zq-typed-pw");
  });

  it("What the dialog says", async () => {
    const { user } = await runWith(twoAuthors);
    const dialog = await openDeletion(user);

    expect(
      within(dialog).getByText('Common:OrganizationKeyCheckWrapsDeleteText {"count":3}'),
    ).toBeInTheDocument();
  });

  it("Dialog closed", async () => {
    const { user } = await runWith(twoAuthors);
    const dialog = await openDeletion(user);

    await user.click(within(dialog).getByRole("button", { name: "Common:CancelButton" }));

    expect(deleteBadRecoveryWraps).not.toHaveBeenCalled();
    expect(screen.getByTestId("organization_key_wraps_result")).toBeInTheDocument();
    expect(screen.getByTestId("organization_key_wraps_delete")).toBeInTheDocument();
  });

  it("Deletion refused for a room", async () => {
    vi.mocked(deleteBadRecoveryWraps).mockResolvedValue({
      deleted: 2,
      left: [twoAuthors.bad[2]],
      passwordRefused: false,
      passwordBlocked: false,
    });
    const { user } = await runWith(twoAuthors);
    const dialog = await openDeletion(user);

    await user.type(within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword"), "pw{Enter}");

    expect(await screen.findByTestId("organization_key_wraps_deleted")).toHaveTextContent(
      'Common:OrganizationKeyCheckWrapsDeleted {"count":2}',
    );
    expect(screen.getByTestId("organization_key_wraps_result")).toHaveTextContent(
      'Common:OrganizationKeyCheckWrapsBad {"count":1}',
    );
    expect(screen.getByTestId("organization_key_wraps_delete")).toBeInTheDocument();
  });
});

describe("The dialog of the deletion is usable from the keyboard", () => {
  it("names the dialog, labels the field and focuses it", async () => {
    const { user } = await runWith(twoAuthors);
    const dialog = await openDeletion(user);
    const field = within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword");

    await waitFor(() => expect(field).toHaveFocus());
  });

  it("Password dialog while the answer is awaited", async () => {
    let answer = () => {};
    vi.mocked(deleteBadRecoveryWraps).mockReturnValue(
      new Promise((resolve) => {
        answer = () =>
          resolve({ deleted: 3, left: [], passwordRefused: false, passwordBlocked: false });
      }),
    );
    const { user } = await runWith(twoAuthors);
    const dialog = await openDeletion(user);
    await user.type(
      within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword"),
      "pw{Enter}",
    );

    await user.keyboard("{Escape}");
    expect(screen.getByTestId("organization_key_wraps_delete_cancel")).toBeDisabled();
    expect(
      screen.getByRole("dialog", { name: "Common:OrganizationKeyCheckWrapsDelete" }),
    ).toBeInTheDocument();

    await act(async () => answer());
    expect(await screen.findByTestId("organization_key_wraps_deleted")).toBeVisible();
  });

  it("announces a refusal, returns the focus and clears it on typing", async () => {
    vi.mocked(deleteBadRecoveryWraps).mockResolvedValue({ deleted: 0, left: twoAuthors.bad, passwordRefused: true, passwordBlocked: false });
    const { user } = await runWith(twoAuthors);
    const dialog = await openDeletion(user);
    const field = within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword");

    await user.type(field, "pw{Enter}");

    await waitFor(() =>
      expect(within(dialog).getByTestId("key-dialog-announcement")).toHaveTextContent(
        "Common:OrganizationKeyPasswordRefused",
      ),
    );
    expect(field).toHaveFocus();
    await user.type(field, "x");
    expect(within(dialog).queryByText("Common:OrganizationKeyPasswordRefused")).toBeNull();
    expect(field).not.toHaveAttribute("aria-invalid", "true");
  });

  it("marks the field invalid after a refusal", async () => {
    vi.mocked(deleteBadRecoveryWraps).mockResolvedValue({ deleted: 0, left: twoAuthors.bad, passwordRefused: true, passwordBlocked: false });
    const { user } = await runWith(twoAuthors);
    const dialog = await openDeletion(user);
    const field = within(dialog).getByLabelText("Common:OrganizationKeyCheckWrapsDeletePassword");

    await user.type(field, "pw{Enter}");

    await waitFor(() => expect(field).toHaveAttribute("aria-invalid", "true"));
  });
});
