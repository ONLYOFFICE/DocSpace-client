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

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The menu's items as plain buttons, built as the menu opens; the help tooltips draw nothing.
vi.mock("@onlyoffice/apps-ui-kit/components/context-menu-button", () => ({
  ContextMenuButton: ({
    getData,
    testId,
    isDisabled,
  }: {
    getData: () => { key: string; label: string; dataTestId?: string; onClick?: () => void }[];
    testId?: string;
    isDisabled?: boolean;
  }) =>
    isDisabled ? null : (
      <div data-testid={testId}>
        {getData().map((item) => (
          <button
            key={item.key}
            type="button"
            data-testid={item.dataTestId}
            onClick={item.onClick}
          >
            {item.label}
          </button>
        ))}
      </div>
    ),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/help-button", () => ({
  HelpButton: () => null,
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: object) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
  }),
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  getRecoveryKeyAdmins: vi.fn(async () => ({ ownerId: "owner", userIds: ["admin-1"] })),
  setRecoveryKeyAdmins: vi.fn(),
  getRecoveryKeyRooms: vi.fn(),
  getRecoveryKeyCoverage: vi.fn(async () => ({
    totalFiles: 0,
    uncoveredFiles: 0,
    uncheckedFiles: 0,
    rooms: [],
  })),
  setRecoveryRoomOwner: vi.fn(),
  addRecoveryRoomMember: vi.fn(),
  getRecoveryUserKeys: vi.fn(),
  getRecoveryRooms: vi.fn(async () => ({
    rooms: [
      { roomId: 1, title: "Room 1", filesToRecover: 2, recoverableFiles: 2, archived: false },
    ],
  })),
}));
vi.mock("@docspace/shared/api/rooms", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getRoomMembers: vi.fn(),
}));
vi.mock("@docspace/shared/api/people", () => ({
  getUserById: vi.fn(async (id: string) => {
    if (id === "gone") throw new Error("404");
    return { id, displayName: `Name of ${id}` };
  }),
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
  restoreUserAccess: vi.fn(async () => []),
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
      <button type="button" onClick={() => onSubmit("typed words")}>
        submit words
      </button>
    ) : null,
}));
vi.mock("@onlyoffice/apps-ui-kit/components/portal", () => ({
  Portal: ({ element }: { element: React.ReactNode }) => element,
}));
const selector = vi.hoisted(() => ({
  roles: [] as unknown[],
  excludeItems: undefined as string[] | undefined,
}));
vi.mock("@onlyoffice/apps-ui-kit/selectors/People", () => ({
  default: ({
    onSubmit,
    filter,
    excludeItems,
  }: {
    onSubmit: (items: Array<{ id: string; label: string }>) => void;
    filter: { role: unknown[] };
    excludeItems?: string[];
  }) => {
    selector.roles = filter.role;
    selector.excludeItems = excludeItems;
    return (
      <button type="button" onClick={() => onSubmit([{ id: "bob", label: "Bob" }])}>
        pick Bob
      </button>
    );
  },
}));
vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  default: { on: vi.fn(), off: vi.fn(), emit: vi.fn(), socketSubscribers: new Set() },
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), success: vi.fn() },
}));

import { EmployeeType } from "@docspace/shared/enums";
import {
  addRecoveryRoomMember,
  getRecoveryKeyRooms,
  getRecoveryUserKeys,
  setRecoveryRoomOwner,
} from "@docspace/shared/api/privacy";
import type { TRecoveryKeyRoom } from "@docspace/shared/api/privacy/types";
import { getRoomMembers } from "@docspace/shared/api/rooms";
import {
  openRecoverySession,
  type RecoverySession,
} from "@docspace/shared/services/encryption/recovery-session";

import OrganizationKey from "..";

const room = (extra: Partial<TRecoveryKeyRoom> = {}): TRecoveryKeyRoom => ({
  roomId: 1,
  title: "Room 1",
  ownerId: "gone",
  ownerDisabled: false,
  ownerRemoved: true,
  archived: false,
  totalFiles: 2,
  uncoveredFiles: 0,
  uncheckedFiles: 0,
  ...extra,
});
const page = (rooms: TRecoveryKeyRoom[]) => ({ total: rooms.length, hasMore: false, readOn: "2026-12-24T10:00:00Z", rooms });
const refusal = (status: number, type?: string) =>
  Object.assign(new Error(String(status)), {
    response: { status, data: { error: type ? { message: "", type } : { message: "" } } },
  });

const renderTab = () =>
  render(
    <Provider
      userStore={{ user: { id: "admin-1", isOwner: false, isAdmin: true } }}
      settingsStore={{ hashSettings: { salt: "salt", size: 256, iterations: 1 } }}
      filesSettingsStore={{
        recoveryKey: { isRecoveryAdmin: true },
        activeRecoveryKey: { id: "rk", publicKey: "pub", fingerprint: "a1b2c3d4" },
      }}
    >
      <OrganizationKey />
    </Provider>,
  );

const row = async () => (await screen.findAllByTestId("organization_key_room"))[0];

const openConfirmation = async (actor: ReturnType<typeof userEvent.setup>) => {
  renderTab();
  await actor.click(within(await row()).getByTestId("organization_key_room_assign_owner"));
  await actor.click(screen.getByRole("button", { name: "pick Bob" }));
};

beforeEach(() => {
  vi.mocked(getRecoveryKeyRooms).mockResolvedValue(page([room()]));
  vi.mocked(getRecoveryUserKeys).mockResolvedValue([
    { id: "k1", publicKey: "abcd", date: "2026-01-01T00:00:00Z" },
  ]);
});

afterEach(() => {
  expect(getRoomMembers).not.toHaveBeenCalled();
  vi.clearAllMocks();
});

describe("A recovery administrator assigns an owner to a private room from the tab", () => {
  it("Owner assigned", async () => {
    const actor = userEvent.setup();
    vi.mocked(setRecoveryRoomOwner).mockResolvedValue({ roomId: 1, ownerId: "bob" });
    await openConfirmation(actor);
    vi.mocked(getRecoveryKeyRooms).mockResolvedValue(
      page([room({ ownerId: "bob", ownerRemoved: false })]),
    );

    await actor.click(screen.getByTestId("organization_key_room_owner_confirm"));

    expect(setRecoveryRoomOwner).toHaveBeenCalledWith(1, "bob");
    expect(await within(await row()).findByText("Name of bob")).toBeInTheDocument();
    expect(within(await row()).queryByTestId("organization_key_room_owner_gone")).toBeNull();
  });

  it("Users and guests are not offered as owners", async () => {
    const actor = userEvent.setup();
    renderTab();

    await actor.click(within(await row()).getByTestId("organization_key_room_assign_owner"));

    expect(selector.roles).toEqual([EmployeeType.Admin, EmployeeType.RoomAdmin]);
  });

  it("Person who is no member", async () => {
    const actor = userEvent.setup();
    vi.mocked(setRecoveryRoomOwner).mockRejectedValue(refusal(400));
    await openConfirmation(actor);

    await actor.click(screen.getByTestId("organization_key_room_owner_confirm"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      'Common:OrganizationKeyRoomAssignOwnerNotMember {"userName":"Bob"}',
    );
    expect(getRecoveryKeyRooms).toHaveBeenCalledTimes(1);
    await actor.click(screen.getByTestId("organization_key_room_owner_add"));
    expect(screen.getByTestId("organization_key_room_add_text")).toHaveTextContent(
      '"userName":"Bob","roomTitle":"Room 1"',
    );
  });

  it("What the confirmation says", async () => {
    const actor = userEvent.setup();
    await openConfirmation(actor);

    expect(screen.getByTestId("organization_key_room_owner_text")).toHaveTextContent(
      'Common:OrganizationKeyRoomAssignOwnerText {"userName":"Bob","roomTitle":"Room 1"}',
    );
    expect(setRecoveryRoomOwner).not.toHaveBeenCalled();
  });

  it("Member without a personal key", async () => {
    const actor = userEvent.setup();
    vi.mocked(setRecoveryRoomOwner).mockRejectedValue(
      refusal(403, "ASC.Web.Studio.Core.EncryptionKeyNotSetException"),
    );
    await openConfirmation(actor);

    await actor.click(screen.getByTestId("organization_key_room_owner_confirm"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Common:OrganizationKeyRoomAssignOwnerNoKey",
    );
    expect(screen.queryByTestId("organization_key_room_owner_add")).toBeNull();
  });

  describe("Room with an acting owner", () => {
    it("names the present owner in the confirmation and shows the new one", async () => {
      const actor = userEvent.setup();
      vi.mocked(setRecoveryRoomOwner).mockResolvedValue({ roomId: 1, ownerId: "bob" });
      vi.mocked(getRecoveryKeyRooms).mockResolvedValue(
        page([room({ ownerId: "alice", ownerRemoved: false })]),
      );
      renderTab();
      await within(await row()).findByText("Name of alice");
      await actor.click(within(await row()).getByTestId("organization_key_room_assign_owner"));
      await actor.click(screen.getByRole("button", { name: "pick Bob" }));

      expect(screen.getByTestId("organization_key_room_owner_acting")).toHaveTextContent(
        'Common:OrganizationKeyRoomAssignOwnerActingText {"owner":"Name of alice"}',
      );
      vi.mocked(getRecoveryKeyRooms).mockResolvedValue(
        page([room({ ownerId: "bob", ownerRemoved: false })]),
      );
      await actor.click(screen.getByTestId("organization_key_room_owner_confirm"));

      expect(await within(await row()).findByText("Name of bob")).toBeInTheDocument();
    });

    it("promises no email to the caller", async () => {
      const actor = userEvent.setup();
      vi.mocked(getRecoveryKeyRooms).mockResolvedValue(
        page([room({ ownerId: "admin-1", ownerRemoved: false })]),
      );
      await openConfirmation(actor);

      expect(screen.getByTestId("organization_key_room_owner_acting")).toHaveTextContent(
        /^Common:OrganizationKeyRoomAssignOwnerActingSelfText$/,
      );
    });

    it.each([{ ownerRemoved: true }, { ownerRemoved: false, ownerDisabled: true }])(
      "says nothing of an owner who is gone: %o",
      async (gone) => {
        const actor = userEvent.setup();
        vi.mocked(getRecoveryKeyRooms).mockResolvedValue(page([room(gone)]));
        await openConfirmation(actor);

        expect(screen.queryByTestId("organization_key_room_owner_acting")).toBeNull();
      },
    );
  });

  it("The present owner is not offered", async () => {
    const actor = userEvent.setup();
    renderTab();

    await actor.click(within(await row()).getByTestId("organization_key_room_assign_owner"));

    expect(selector.excludeItems).toEqual(["gone"]);
  });

  describe("Archived room whose owner is gone", () => {
    beforeEach(() => {
      vi.mocked(getRecoveryKeyRooms).mockResolvedValue(page([room({ archived: true })]));
    });

    it("offers the owner and no new member", async () => {
      renderTab();

      expect(
        within(await row()).getByTestId("organization_key_room_assign_owner"),
      ).toBeInTheDocument();
      expect(within(await row()).queryByTestId("organization_key_room_add")).toBeNull();
    });

    it("a person who is no member cannot be added", async () => {
      const actor = userEvent.setup();
      vi.mocked(setRecoveryRoomOwner).mockRejectedValue(refusal(400));
      await openConfirmation(actor);

      await actor.click(screen.getByTestId("organization_key_room_owner_confirm"));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Common:OrganizationKeyRoomArchivedRefused",
      );
      expect(screen.queryByTestId("organization_key_room_owner_add")).toBeNull();
    });

    it("a member without the keys gets them with no addition", async () => {
      const actor = userEvent.setup();
      vi.mocked(setRecoveryRoomOwner).mockRejectedValue(refusal(409));
      await openConfirmation(actor);
      await actor.click(screen.getByTestId("organization_key_room_owner_confirm"));

      const offer = await screen.findByTestId("organization_key_room_owner_add");
      expect(offer).toHaveTextContent("Common:RestoreAccess");
      await actor.click(offer);

      expect(await screen.findByTestId("restore_access_key")).toBeInTheDocument();
      expect(
        within(screen.getByRole("dialog", { name: "Common:RestoreAccess" })).getByText("Common:RestoreAccess"),
      ).toBeInTheDocument();
      expect(addRecoveryRoomMember).not.toHaveBeenCalled();
    });
  });

  it("Person without the keys", async () => {
    const actor = userEvent.setup();
    vi.mocked(setRecoveryRoomOwner).mockRejectedValue(refusal(409));
    await openConfirmation(actor);

    await actor.click(screen.getByTestId("organization_key_room_owner_confirm"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      'Common:OrganizationKeyRoomAssignOwnerNeedsKeys {"userName":"Bob"}',
    );
    const offer = screen.getByTestId("organization_key_room_owner_add");
    expect(offer).toHaveTextContent("Common:RestoreAccess");
    await actor.click(offer);
    expect(await screen.findByTestId("restore_access_key")).toBeInTheDocument();
    expect(addRecoveryRoomMember).not.toHaveBeenCalled();
  });

  it("Files that rest on the former key", async () => {
    const actor = userEvent.setup();
    vi.mocked(getRecoveryKeyRooms).mockResolvedValue(page([room({ formerKeyFiles: 1 })]));
    vi.mocked(setRecoveryRoomOwner).mockRejectedValue(refusal(409));
    await openConfirmation(actor);

    await actor.click(screen.getByTestId("organization_key_room_owner_confirm"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      'Common:OrganizationKeyRoomAssignOwnerFormerKey {"userName":"Bob"}',
    );
    expect(screen.getByTestId("organization_key_room_owner_add")).toBeInTheDocument();
  });

  it("Order of the steps", async () => {
    const actor = userEvent.setup();
    vi.mocked(setRecoveryRoomOwner)
      .mockRejectedValueOnce(refusal(409))
      .mockResolvedValueOnce({ roomId: 1, ownerId: "bob" });
    let session: RecoverySession & { close: () => void };
    vi.mocked(openRecoverySession).mockImplementation(async () => {
      let open = true;
      const listeners: Array<() => void> = [];
      session = {
        keyId: "rk",
        get isOpen() {
          return open;
        },
        onClose: (listener: () => void) => {
          listeners.push(listener);
          return () => undefined;
        },
        close: () => {
          open = false;
          for (const listener of listeners) listener();
        },
      } as unknown as RecoverySession & { close: () => void };
      return session;
    });
    await openConfirmation(actor);
    await actor.click(screen.getByTestId("organization_key_room_owner_confirm"));
    await actor.click(await screen.findByTestId("organization_key_room_owner_add"));

    await screen.findByTestId("restore_access_key");
    await actor.click(
      screen.getByRole("checkbox", { name: "Common:RestoreAccessFingerprintCompared" }),
    );
    await actor.click(screen.getByTestId("restore_access_continue"));
    await act(async () => {
      await actor.click(screen.getByRole("button", { name: "submit words" }));
    });
    await actor.click(await screen.findByTestId("restore_access_close"));
    vi.mocked(getRecoveryKeyRooms).mockResolvedValue(
      page([room({ ownerId: "bob", ownerRemoved: false })]),
    );
    await actor.click(screen.getByTestId("organization_key_room_owner_confirm"));

    expect(setRecoveryRoomOwner).toHaveBeenCalledTimes(2);
    expect(await within(await row()).findByText("Name of bob")).toBeInTheDocument();
  });
});
