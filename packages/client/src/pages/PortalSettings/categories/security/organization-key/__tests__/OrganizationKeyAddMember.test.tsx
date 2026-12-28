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

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: object) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
  }),
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  addRecoveryRoomMember: vi.fn(),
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
    onSubmit,
  }: {
    visible: boolean;
    onSubmit: (words: string) => void;
  }) =>
    visible ? (
      <div data-testid="words_input">
        <button type="button" onClick={() => onSubmit("typed words")}>
          submit words
        </button>
      </div>
    ) : null,
}));
vi.mock("@onlyoffice/apps-ui-kit/components/portal", () => ({
  Portal: ({ element }: { element: React.ReactNode }) => element,
}));
const offered = vi.hoisted(() => ({ excludeItems: undefined as string[] | undefined }));
vi.mock("@onlyoffice/apps-ui-kit/selectors/People", () => ({
  default: ({
    onSubmit,
    excludeItems,
  }: {
    onSubmit: (items: Array<{ id: string; label: string; isCollaborator?: boolean }>) => void;
    excludeItems?: string[];
  }) => (
    <>
      {(() => {
        offered.excludeItems = excludeItems;
        return null;
      })()}
      <button type="button" onClick={() => onSubmit([{ id: "bob", label: "Bob" }])}>
        pick Bob
      </button>
      <button type="button" onClick={() => onSubmit([{ id: "carol", label: "Carol", isCollaborator: true }])}>
        pick Carol
      </button>
    </>
  ),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/combobox", () => ({
  ComboBox: ({
    options,
    onSelect,
  }: {
    options: Array<{ key: number; label: string }>;
    onSelect: (option: { key: number }) => void;
  }) => (
    <select aria-label="role" onChange={(event) => onSelect({ key: Number(event.target.value) })}>
      {options.map((option) => (
        <option key={option.key} value={option.key}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), success: vi.fn() },
}));

import {
  addRecoveryRoomMember,
  getRecoveryRooms,
  getRecoveryUserKeys,
} from "@docspace/shared/api/privacy";
import type { TRecoveryKeyRoom } from "@docspace/shared/api/privacy/types";
import { ShareAccessRights } from "@docspace/shared/enums";
import {
  openRecoverySession,
  type RecoverySession,
} from "@docspace/shared/services/encryption/recovery-session";
import {
  restoreUserAccess,
  type RestoreRoomProgress,
} from "@docspace/shared/services/private-room/recovery-key-restore";

import RestoreAccessDialog from "SRC_DIR/components/dialogs/RestoreAccessDialog";

import { AddMemberDialog } from "../OrganizationKeyAddMember";

const published = { id: "rk", publicKey: "pub" };
const wrapper = ({ children }: { children: ReactNode }) => (
  <Provider filesSettingsStore={{}}>{children}</Provider>
);
const room: TRecoveryKeyRoom = {
  roomId: 7,
  title: "Room 7",
  ownerId: "owner",
  ownerDisabled: false,
  ownerRemoved: false,
  archived: false,
  totalFiles: 3,
  uncoveredFiles: 1,
  uncheckedFiles: 0,
};
const refusal = (status: number, type?: string) =>
  Object.assign(new Error(String(status)), {
    response: { status, data: { error: type ? { message: "", type } : { message: "" } } },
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
let finish: (rooms: RestoreRoomProgress[]) => void;

beforeEach(() => {
  vi.mocked(getRecoveryUserKeys).mockResolvedValue([
    { id: "k1", publicKey: "abcd", date: "2026-01-01T00:00:00Z" },
  ]);
  // The member already holds one of the three files of the room, and lacks files elsewhere.
  vi.mocked(getRecoveryRooms).mockResolvedValue({
    rooms: [
      { roomId: 5, title: "Room 5", filesToRecover: 9, recoverableFiles: 9, archived: false },
      { roomId: 7, title: "Room 7", filesToRecover: 2, recoverableFiles: 1, archived: false },
    ],
  });
  vi.mocked(addRecoveryRoomMember).mockResolvedValue({
    roomId: 7,
    userId: "bob",
    access: ShareAccessRights.ReadOnly,
  });
  vi.mocked(openRecoverySession).mockImplementation(async () => {
    session = fakeSession();
    return session;
  });
  vi.mocked(restoreUserAccess).mockImplementation(
    ({ onProgress }) =>
      new Promise((resolve) => {
        finish = (rooms) => {
          onProgress?.(rooms);
          resolve(rooms);
        };
      }),
  );
});

afterEach(() => vi.clearAllMocks());

const onClose = vi.fn();
const renderDialog = () =>
  render(<AddMemberDialog room={room} published={published} onClose={onClose} />, { wrapper });

const choose = async (actor: ReturnType<typeof userEvent.setup>) => {
  await actor.click(screen.getByRole("button", { name: "pick Bob" }));
  // Scenario "Dialog opened" of private-rooms/key-management
  await screen.findByRole("dialog", { name: "Common:OrganizationKeyRoomAddMember" });
};

const addAndReachWords = async (actor: ReturnType<typeof userEvent.setup>) => {
  await choose(actor);
  await actor.click(screen.getByTestId("organization_key_room_add_confirm"));
  await screen.findByTestId("restore_access_key");
  await actor.click(
    screen.getByRole("checkbox", { name: "Common:RestoreAccessFingerprintCompared" }),
  );
  await actor.click(screen.getByTestId("restore_access_continue"));
  await actor.click(screen.getByRole("button", { name: "submit words" }));
  await screen.findByTestId("restore_access_key_in_memory");
};

describe("A recovery administrator adds a member to a private room from the tab", () => {
  it("Member added", async () => {
    const actor = userEvent.setup();
    renderDialog();
    await choose(actor);

    await actor.selectOptions(screen.getByLabelText("role"), String(ShareAccessRights.Editing));
    await actor.click(screen.getByTestId("organization_key_room_add_confirm"));

    expect(addRecoveryRoomMember).toHaveBeenCalledWith(7, "bob", ShareAccessRights.Editing);
    expect(await screen.findByTestId("restore_access_key")).toBeInTheDocument();
    expect(
      screen.getByText(/Common:OrganizationKeyRoomHandOutText/),
    ).toHaveTextContent('"userName":"Bob","roomTitle":"Room 7"');
  });

  it("The owner of the room is not offered", () => {
    renderDialog();

    expect(offered.excludeItems).toEqual([room.ownerId]);
  });

  it("Roles for a user", async () => {
    const actor = userEvent.setup();
    renderDialog();
    await actor.click(screen.getByRole("button", { name: "pick Carol" }));

    const offered = Array.from((screen.getByLabelText("role") as HTMLSelectElement).options).map((o) =>
      Number(o.value),
    );
    expect(offered).not.toContain(ShareAccessRights.RoomManager);
    expect(offered).toContain(ShareAccessRights.Editing);
  });

  it("Roles for a room admin", async () => {
    const actor = userEvent.setup();
    renderDialog();
    await choose(actor);

    const offered = Array.from((screen.getByLabelText("role") as HTMLSelectElement).options).map((o) =>
      Number(o.value),
    );
    expect(offered).toContain(ShareAccessRights.RoomManager);
  });

  it("What the confirmation says", async () => {
    const actor = userEvent.setup();
    renderDialog();
    await choose(actor);

    expect(screen.getByTestId("organization_key_room_add_text")).toHaveTextContent(
      'Common:OrganizationKeyRoomAddMemberText {"userName":"Bob","roomTitle":"Room 7"}',
    );
    const roles = Array.from(
      (screen.getByLabelText("role") as HTMLSelectElement).options,
    ).map((option) => Number(option.value));
    expect(roles.sort()).toEqual(
      [
        ShareAccessRights.ReadOnly,
        ShareAccessRights.RoomManager,
        ShareAccessRights.Editing,
        ShareAccessRights.Collaborator,
      ].sort(),
    );
  });

  it("Person without a personal key", async () => {
    vi.mocked(addRecoveryRoomMember).mockRejectedValue(
      refusal(403, "ASC.Web.Studio.Core.EncryptionKeyNotSetException"),
    );
    const actor = userEvent.setup();
    renderDialog();
    await choose(actor);

    await actor.click(screen.getByTestId("organization_key_room_add_confirm"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Common:OrganizationKeyRoomAddMemberRefused",
    );
    expect(screen.queryByTestId("restore_access_key")).toBeNull();
    expect(getRecoveryUserKeys).not.toHaveBeenCalled();
  });

  it("Files the member still lacks", async () => {
    const actor = userEvent.setup();
    renderDialog();
    await choose(actor);
    await actor.click(screen.getByTestId("organization_key_room_add_confirm"));

    expect(await screen.findByText('Common:RestoreAccessRecoverable {"count":1}')).toBeVisible();
    expect(screen.getByText('Common:RestoreAccessNotPrepared {"count":1}')).toBeVisible();
  });

  it("Member who lacks nothing in the room", async () => {
    vi.mocked(getRecoveryRooms).mockResolvedValue({
      rooms: [
        { roomId: 5, title: "Room 5", filesToRecover: 9, recoverableFiles: 9, archived: false },
      ],
    });
    const actor = userEvent.setup();
    renderDialog();
    await choose(actor);
    await actor.click(screen.getByTestId("organization_key_room_add_confirm"));

    expect(await screen.findByText("Common:RestoreAccessNothing")).toBeVisible();
    expect(screen.queryByTestId("restore_access_continue")).toBeNull();
  });

  it("Stays until the server has answered", async () => {
    let answer = () => {};
    vi.mocked(addRecoveryRoomMember).mockReturnValue(
      new Promise((resolve) => {
        answer = () => resolve({ roomId: 7, userId: "bob", access: ShareAccessRights.ReadOnly });
      }),
    );
    const actor = userEvent.setup();
    renderDialog();
    await choose(actor);
    await actor.click(screen.getByTestId("organization_key_room_add_confirm"));

    await actor.keyboard("{Escape}");
    expect(screen.getByTestId("organization_key_room_add_cancel")).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => answer());
    expect(await screen.findByTestId("restore_access_key")).toBeInTheDocument();
  });

  it("Not confirmed", async () => {
    const actor = userEvent.setup();
    renderDialog();
    await choose(actor);

    await actor.click(screen.getByTestId("organization_key_room_add_cancel"));

    expect(onClose).toHaveBeenCalled();
    expect(addRecoveryRoomMember).not.toHaveBeenCalled();
  });
});

describe("File keys are handed to the added member with a compared fingerprint and the words", () => {
  it("Box not ticked", async () => {
    const actor = userEvent.setup();
    renderDialog();
    await choose(actor);
    await actor.click(screen.getByTestId("organization_key_room_add_confirm"));
    await screen.findByTestId("restore_access_key");

    expect(screen.getByTestId("restore_access_continue")).toBeDisabled();
    await actor.click(screen.getByTestId("restore_access_continue"));

    expect(screen.queryByTestId("words_input")).toBeNull();
    expect(openRecoverySession).not.toHaveBeenCalled();
  });

  it("Keys handed over", async () => {
    const actor = userEvent.setup();
    renderDialog();
    await addAndReachWords(actor);

    expect(restoreUserAccess).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "bob",
        room: {
          roomId: 7,
          title: "Room 7",
          filesToRecover: 2,
          recoverableFiles: 1,
          archived: false,
        },
      }),
    );
    await act(async () =>
      finish([
        {
          roomId: 7,
          title: "Room 7",
          filesToRecover: 3,
          recoverableFiles: 2,
          archived: false,
          returned: 1,
          notReturned: 1,
          badEntries: 0,
          unchecked: 0,
          unfinished: false,
        },
      ]),
    );

    expect(screen.getByTestId("restore_access_progress")).toBeInTheDocument();
    const end = await screen.findByTestId("restore_access_end");
    expect(end).toHaveTextContent('Common:OrganizationKeyRoomHandOutDone {"count":1}');
    expect(end).toHaveTextContent('Common:OrganizationKeyRoomHandOutLeft {"count":1}');
    expect(end).toHaveTextContent('Common:OrganizationKeyRoomHandOutFailed {"count":1}');
    expect(session.close).toHaveBeenCalled();
  });

  it("Stopped", async () => {
    const actor = userEvent.setup();
    renderDialog();
    await addAndReachWords(actor);

    await actor.click(screen.getByTestId("restore_access_stop"));

    expect(session.close).toHaveBeenCalled();
    expect(session.isOpen).toBe(false);
    expect(screen.queryByTestId("restore_access_key_in_memory")).toBeNull();
  });

  it("Started again from the room", async () => {
    vi.mocked(addRecoveryRoomMember).mockRejectedValue(refusal(409));
    const actor = userEvent.setup();
    renderDialog();
    await choose(actor);

    await actor.click(screen.getByTestId("organization_key_room_add_confirm"));

    expect(await screen.findByTestId("restore_access_key")).toBeInTheDocument();
    expect(addRecoveryRoomMember).toHaveBeenCalledTimes(1);
  });

  it("Closing the dialog closes the session", async () => {
    const actor = userEvent.setup();
    const view = renderDialog();
    await addAndReachWords(actor);

    view.unmount();

    expect(session.close).toHaveBeenCalled();
  });
});

describe("The recovery private key lives for one operation", () => {
  it("Hand-out after a recovery", async () => {
    const actor = userEvent.setup();
    vi.mocked(getRecoveryRooms).mockResolvedValue({
      rooms: [
        { roomId: 7, title: "Room 7", filesToRecover: 1, recoverableFiles: 1, archived: false },
      ],
    });
    const recovery = render(
      <RestoreAccessDialog visible onClose={vi.fn()} user={{ id: "bob", displayName: "Bob" }} published={published} />,
      { wrapper },
    );
    await screen.findByTestId("restore_access_key");
    await actor.click(
      screen.getByRole("checkbox", { name: "Common:RestoreAccessFingerprintCompared" }),
    );
    await actor.click(screen.getByTestId("restore_access_continue"));
    await actor.click(screen.getByRole("button", { name: "submit words" }));
    await act(async () => finish([]));
    const first = session;
    expect(first.isOpen).toBe(false);
    recovery.unmount();

    renderDialog();
    await addAndReachWords(actor);

    expect(openRecoverySession).toHaveBeenCalledTimes(2);
    expect(session).not.toBe(first);
  });
});
