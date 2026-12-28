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
import { observable, runInAction } from "mobx";
import { Provider } from "mobx-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The menu's items as plain buttons, built as the menu opens; the help tooltips draw nothing.
vi.mock("@onlyoffice/apps-ui-kit/components/context-menu-button", () => ({
  ContextMenuButton: ({
    getData,
    testId,
    title,
    isDisabled,
  }: {
    getData: () => { key: string; label: string; dataTestId?: string; onClick?: () => void }[];
    testId?: string;
    title?: string;
    isDisabled?: boolean;
  }) =>
    isDisabled ? null : (
      <div role="group" aria-label={title} data-testid={testId}>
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
vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => ({ hasConfiguredKey: false }),
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  getRecoveryKeyAdmins: vi.fn(async () => ({ ownerId: "owner", userIds: ["admin-1"] })),
  setRecoveryKeyAdmins: vi.fn(),
  getRecoveryKeyRooms: vi.fn(),
  getRecoveryKeyCoverage: vi.fn(),
}));
vi.mock("@docspace/shared/api/people", () => ({
  getUserById: vi.fn(async (id: string) => {
    if (id === "gone") throw new Error("404");
    return { id, displayName: `Name of ${id}` };
  }),
}));
vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  default: { on: vi.fn(), off: vi.fn(), emit: vi.fn(), socketSubscribers: new Set() },
}));
vi.mock("../OrganizationKeyAddMember", () => ({
  AddMemberDialog: ({ onClose }: { onClose: () => void }) => (
    <button type="button" onClick={onClose}>
      close add member
    </button>
  ),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), success: vi.fn() },
}));

import {
  getRecoveryKeyAdmins,
  getRecoveryKeyCoverage,
  getRecoveryKeyRooms,
} from "@docspace/shared/api/privacy";
import type { TRecoveryKeyRoom } from "@docspace/shared/api/privacy/types";

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import SocketHelper from "@onlyoffice/apps-ui-kit/utils/socket";

import OrganizationKey from "..";

const room = (roomId: number, extra: Partial<TRecoveryKeyRoom> = {}): TRecoveryKeyRoom => ({
  roomId,
  title: `Room ${roomId}`,
  ownerId: `user-${roomId}`,
  ownerDisabled: false,
  ownerRemoved: false,
  archived: false,
  totalFiles: 0,
  uncoveredFiles: 0,
  uncheckedFiles: 0,
  ...extra,
});

const renderTab = ({
  isOwner = false,
  isRecoveryAdmin = true,
  hasKey = true,
}: { isOwner?: boolean; isRecoveryAdmin?: boolean; hasKey?: boolean } = {}) =>
  render(
    <Provider
      userStore={{ user: { id: "admin-1", isOwner, isAdmin: true } }}
      settingsStore={{ hashSettings: { salt: "salt", size: 256, iterations: 1 } }}
      filesSettingsStore={{
        isRecoveryAdmin: hasKey ? undefined : isRecoveryAdmin || undefined,
        recoveryKey: hasKey ? { isRecoveryAdmin } : undefined,
        activeRecoveryKey: hasKey
          ? { id: "rk", publicKey: "pub", fingerprint: "a1b2c3d4" }
          : null,
      }}
    >
      <OrganizationKey />
    </Provider>,
  );

const rowOf = async (title: string) =>
  (await screen.findAllByTestId("organization_key_room")).find((row) =>
    row.textContent?.includes(title),
  )!;

const summary = (totalFiles: number, uncoveredFiles: number, uncheckedFiles: number) => ({
  totalFiles,
  uncoveredFiles,
  uncheckedFiles,
  rooms: [],
});

/** What the page does when the server announces a change of the entries. */
const announce = () => {
  const [, listener] = vi
    .mocked(SocketHelper!.on)
    .mock.calls.findLast(([event]) => String(event) === "s:change-recovery-key-coverage")!;
  (listener as () => void)();
};

beforeEach(() => {
  vi.mocked(getRecoveryKeyCoverage).mockResolvedValue(summary(0, 0, 0));
  vi.mocked(getRecoveryKeyRooms).mockResolvedValue({
    total: 0,
    hasMore: false, readOn: "2026-12-24T10:00:00Z",
    rooms: [],
  });
});

describe("The dialogs of the organization key are named for a screen reader", () => {
  it("Menus of two rows", async () => {
    vi.mocked(getRecoveryKeyRooms).mockResolvedValue({
      total: 2,
      hasMore: false, readOn: "2026-12-24T10:00:00Z",
      rooms: [room(1), room(2)],
    });
    renderTab();
    await rowOf("Room 1");

    expect(
      screen.getAllByTestId("organization_key_room_menu").map((menu) => menu.getAttribute("aria-label")),
    ).toEqual(["Common:Actions: Room 1", "Common:Actions: Room 2"]);
  });
});

describe("The tab follows the settings of the portal", () => {
  it("Dialog open while the key is disabled", async () => {
    vi.mocked(getRecoveryKeyRooms).mockResolvedValue({
      total: 1,
      hasMore: false, readOn: "2026-12-24T10:00:00Z",
      rooms: [room(1)],
    });
    const filesSettingsStore = observable({
      recoveryKey: { isRecoveryAdmin: true } as object | undefined,
      activeRecoveryKey: { id: "rk", publicKey: "pub", fingerprint: "a1b2c3d4" } as object | null,
    });
    render(
      <Provider
        userStore={{ user: { id: "admin-1", isOwner: false, isAdmin: true } }}
        settingsStore={{ hashSettings: { salt: "salt", size: 256, iterations: 1 } }}
        filesSettingsStore={filesSettingsStore}
      >
        <OrganizationKey />
      </Provider>,
    );
    await userEvent.click(within(await rowOf("Room 1")).getByTestId("organization_key_room_add"));

    act(() =>
      runInAction(() => {
        filesSettingsStore.activeRecoveryKey = null;
        filesSettingsStore.recoveryKey = undefined;
      }),
    );
    const close = screen.getByRole("button", { name: "close add member" });
    vi.mocked(getRecoveryKeyRooms).mockRejectedValue(new Error("no active key"));
    await userEvent.click(close);

    await waitFor(() => expect(screen.queryByTestId("organization_key_rooms")).toBeNull());
    expect(screen.queryByRole("button", { name: "close add member" })).toBeNull();
    expect(toastr.error).not.toHaveBeenCalled();
  });
});

describe("A recovery administrator adds a member to a private room from the tab", () => {
  it("Archived room", async () => {
    vi.mocked(getRecoveryKeyRooms).mockResolvedValue({
      total: 2,
      hasMore: false, readOn: "2026-12-24T10:00:00Z",
      rooms: [room(1), room(2, { archived: true })],
    });
    renderTab();

    const open = await rowOf("Room 1");
    expect(within(open).getByTestId("organization_key_room_add")).toBeInTheDocument();
    const archived = await rowOf("Room 2");
    expect(within(archived).queryByTestId("organization_key_room_add")).toBeNull();
    expect(
      within(archived).getByText("Common:OrganizationKeyRoomArchivedRefused"),
    ).toBeInTheDocument();
    expect(within(archived).getByTestId("organization_key_room_restore")).toHaveTextContent(
      "Common:RestoreAccess",
    );
    expect(within(open).queryByTestId("organization_key_room_restore")).toBeNull();
  });
});

describe("The tab lists the private rooms of the portal to recovery administrators", () => {
  it("Recovery administrator with a key", async () => {
    vi.mocked(getRecoveryKeyRooms).mockResolvedValue({
      total: 2,
      hasMore: false, readOn: "2026-12-24T10:00:00Z",
      rooms: [room(1, { totalFiles: 2 }), room(2, { archived: true })],
    });
    renderTab();

    const first = await rowOf("Room 1");
    expect(await within(first).findByText("Name of user-1")).toBeInTheDocument();
    expect(within(first).getByTestId("organization_key_room_files")).toBeInTheDocument();
    expect(within(first).queryByTestId("organization_key_room_archived")).toBeNull();
    const second = await rowOf("Room 2");
    expect(await within(second).findByText("Name of user-2")).toBeInTheDocument();
    expect(within(second).getByText("Common:OrganizationKeyRoomArchived")).toBeInTheDocument();
    expect(screen.getByText("Common:Private")).toBeInTheDocument();
    expect(getRecoveryKeyRooms).toHaveBeenCalledWith(0);
  });

  it("Counts of a room", async () => {
    vi.mocked(getRecoveryKeyRooms).mockResolvedValue({
      total: 1,
      hasMore: false, readOn: "2026-12-24T10:00:00Z",
      rooms: [room(1, { totalFiles: 10, uncoveredFiles: 3 })],
    });
    renderTab();

    expect(
      within(await rowOf("Room 1")).getByTestId("organization_key_room_files"),
    ).toHaveTextContent('Common:OrganizationKeyRoomFiles {"covered":7,"total":10}');
  });

  it("Files not checked", async () => {
    vi.mocked(getRecoveryKeyRooms).mockResolvedValue({
      total: 1,
      hasMore: false, readOn: "2026-12-24T10:00:00Z",
      rooms: [room(1, { totalFiles: 10, uncoveredFiles: 3, uncheckedFiles: 2 })],
    });
    renderTab();

    expect(
      within(await rowOf("Room 1")).getByTestId("organization_key_room_unchecked"),
    ).toHaveTextContent('Common:OrganizationKeyCoverageUnchecked {"count":2}');
  });

  it("Files left on the former key", async () => {
    vi.mocked(getRecoveryKeyRooms).mockResolvedValue({
      total: 3,
      hasMore: false, readOn: "2026-12-24T10:00:00Z",
      rooms: [
        room(1, { totalFiles: 10, uncoveredFiles: 3, formerKeyFiles: 2 }),
        room(2, { formerKeyFiles: 0 }),
        room(3),
      ],
    });
    renderTab();

    expect(
      within(await rowOf("Room 1")).getByTestId("organization_key_room_former"),
    ).toHaveTextContent('Common:OrganizationKeyChangeLeft {"count":2}');
    expect(screen.getAllByTestId("organization_key_room_former")).toHaveLength(1);
  });

  it("Room whose owner is disabled", async () => {
    vi.mocked(getRecoveryKeyRooms).mockResolvedValue({
      total: 3,
      hasMore: false, readOn: "2026-12-24T10:00:00Z",
      rooms: [
        room(1, { ownerDisabled: true }),
        room(2, { ownerRemoved: true, ownerId: "gone" }),
        room(3),
      ],
    });
    renderTab();

    for (const title of ["Room 1", "Room 2"]) {
      expect(
        within(await rowOf(title)).getByText("Common:OrganizationKeyRoomOwnerGone"),
      ).toBeInTheDocument();
    }
    expect(
      within(await rowOf("Room 3")).queryByText("Common:OrganizationKeyRoomOwnerGone"),
    ).toBeNull();
  });

  it("Administrator outside the list", async () => {
    renderTab({ isRecoveryAdmin: false });

    expect(await screen.findByTestId("organization_key_tab")).toBeInTheDocument();
    expect(screen.queryByTestId("organization_key_rooms")).toBeNull();
    expect(getRecoveryKeyAdmins).not.toHaveBeenCalled();
    expect(getRecoveryKeyCoverage).not.toHaveBeenCalled();
    expect(getRecoveryKeyRooms).not.toHaveBeenCalled();
  });

  it("Before a key exists", async () => {
    renderTab({ hasKey: false });

    expect(await screen.findByTestId("organization_key_admins")).toBeInTheDocument();
    expect(screen.queryByTestId("organization_key_rooms")).toBeNull();
    expect(screen.queryByTestId("organization_key_coverage")).toBeNull();
    expect(getRecoveryKeyCoverage).not.toHaveBeenCalled();
    expect(getRecoveryKeyRooms).not.toHaveBeenCalled();
  });

  it("No private rooms", async () => {
    renderTab({ isOwner: true, isRecoveryAdmin: false });

    expect(
      await screen.findByText("Common:OrganizationKeyRoomsEmpty"),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("organization_key_room")).toBeNull();
  });
});

describe("Pages of the rooms", () => {
  it("The next page starts after the last room shown", async () => {
    const user = userEvent.setup();
    vi.mocked(getRecoveryKeyRooms)
      .mockResolvedValueOnce({ total: 3, hasMore: true, readOn: "2026-12-24T10:00:00Z", rooms: [room(4), room(9)] })
      .mockResolvedValueOnce({ total: 3, hasMore: false, readOn: "2026-12-24T10:00:00Z", rooms: [room(12)] });
    renderTab();

    await user.click(await screen.findByRole("button", { name: "Common:ShowMore" }));

    expect(await rowOf("Room 12")).toBeInTheDocument();
    expect(screen.getAllByTestId("organization_key_room")).toHaveLength(3);
    expect(getRecoveryKeyRooms).toHaveBeenLastCalledWith(9);
    expect(screen.queryByRole("button", { name: "Common:ShowMore" })).toBeNull();
  });

  it("A closed dialog keeps the pages shown", async () => {
    const user = userEvent.setup();
    vi.mocked(getRecoveryKeyRooms)
      .mockResolvedValueOnce({ total: 3, hasMore: true, readOn: "2026-12-24T10:00:00Z", rooms: [room(4), room(9)] })
      .mockResolvedValueOnce({ total: 3, hasMore: false, readOn: "2026-12-24T10:00:00Z", rooms: [room(12)] })
      .mockResolvedValueOnce({ total: 3, hasMore: true, readOn: "2026-12-24T10:00:00Z", rooms: [room(4), room(9)] })
      .mockResolvedValueOnce({ total: 3, hasMore: false, readOn: "2026-12-24T10:00:00Z", rooms: [room(12, { totalFiles: 5 })] });
    renderTab();
    await user.click(await screen.findByRole("button", { name: "Common:ShowMore" }));
    await rowOf("Room 12");

    await user.click(within(await rowOf("Room 4")).getByTestId("organization_key_room_add"));
    await user.click(screen.getByRole("button", { name: "close add member" }));

    await waitFor(() =>
      expect(
        within(screen.getAllByTestId("organization_key_room")[2]).getByTestId(
          "organization_key_room_files",
        ),
      ).toHaveTextContent('"total":5'),
    );
    expect(screen.getAllByTestId("organization_key_room")).toHaveLength(3);
    expect(vi.mocked(getRecoveryKeyRooms).mock.calls.slice(2)).toEqual([[0], [9]]);
  });

  it("Entries stored or deleted while the tab is open", async () => {
    vi.mocked(getRecoveryKeyRooms)
      .mockResolvedValueOnce({ total: 1, hasMore: false, readOn: "2026-12-24T10:00:00Z", rooms: [room(4, { totalFiles: 2, uncoveredFiles: 2 })] })
      .mockResolvedValueOnce({ total: 1, hasMore: false, readOn: "2026-12-24T10:00:00Z", rooms: [room(4, { totalFiles: 2 })] });
    renderTab();
    await rowOf("Room 4");

    act(announce);

    await waitFor(
      () =>
        expect(screen.getByTestId("organization_key_room_files")).toHaveTextContent('"covered":2'),
      { timeout: 8000 },
    );
    expect(vi.mocked(getRecoveryKeyRooms).mock.calls).toEqual([[0], [0]]);
  });

  it("A page read before a reload is not shown after it", async () => {
    const user = userEvent.setup();
    let answerMore: (page: unknown) => void = () => {};
    vi.mocked(getRecoveryKeyRooms)
      .mockResolvedValueOnce({ total: 3, hasMore: true, readOn: "2026-12-24T10:00:00Z", rooms: [room(4), room(9)] })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            answerMore = resolve as (page: unknown) => void;
          }),
      )
      .mockResolvedValueOnce({ total: 2, hasMore: false, readOn: "2026-12-24T10:00:00Z", rooms: [room(4), room(9)] });
    renderTab();
    await user.click(await screen.findByRole("button", { name: "Common:ShowMore" }));

    await user.click(within(await rowOf("Room 4")).getByTestId("organization_key_room_add"));
    await user.click(screen.getByRole("button", { name: "close add member" }));
    await waitFor(() => expect(getRecoveryKeyRooms).toHaveBeenCalledTimes(3));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Common:ShowMore" })).toBeNull(),
    );
    answerMore({ total: 3, hasMore: false, readOn: "2026-12-24T10:00:00Z", rooms: [room(12)] });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.getAllByTestId("organization_key_room")).toHaveLength(2);
  });
});

describe("The tab shows how much of the portal is prepared for recovery", () => {
  it("Portal and rooms", async () => {
    vi.mocked(getRecoveryKeyCoverage).mockResolvedValue(summary(30, 10, 5));
    renderTab();

    expect(await screen.findByTestId("organization_key_coverage_files")).toHaveTextContent(
      "20 / 30",
    );
    expect(screen.getByTestId("organization_key_coverage_unchecked")).toHaveTextContent(
      'Common:OrganizationKeyCoverageUnchecked {"count":5}',
    );
  });

  it("Everything prepared and checked", async () => {
    vi.mocked(getRecoveryKeyCoverage).mockResolvedValue(summary(30, 0, 0));
    renderTab();

    expect(await screen.findByTestId("organization_key_coverage_files")).toHaveTextContent(
      "30 / 30",
    );
    expect(screen.getByTestId("organization_key_coverage_unchecked")).toHaveTextContent(
      'Common:OrganizationKeyCoverageUnchecked {"count":0}',
    );
  });

  it("Several announcements in a row", async () => {
    renderTab();
    await screen.findByTestId("organization_key_rooms");
    vi.useFakeTimers();
    try {
      for (let i = 0; i < 10; i += 1) act(announce);
      await act(() => vi.advanceTimersByTimeAsync(5000));

      expect(getRecoveryKeyCoverage).toHaveBeenCalledTimes(2);
      expect(getRecoveryKeyRooms).toHaveBeenCalledTimes(2);

      act(announce);
      await act(() => vi.advanceTimersByTimeAsync(5000));
      expect(getRecoveryKeyCoverage).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it("Tab closed after an announcement", async () => {
    const view = renderTab();
    await screen.findByTestId("organization_key_rooms");
    vi.useFakeTimers();
    try {
      act(announce);
      view.unmount();
      await vi.advanceTimersByTimeAsync(5000);

      expect(getRecoveryKeyCoverage).toHaveBeenCalledTimes(1);
      expect(getRecoveryKeyRooms).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("Summary refused", async () => {
    vi.mocked(getRecoveryKeyCoverage).mockRejectedValue(new Error("500"));
    vi.mocked(getRecoveryKeyRooms).mockResolvedValue({ total: 1, hasMore: false, readOn: "2026-12-24T10:00:00Z", rooms: [room(1)] });
    renderTab();

    expect(await screen.findByTestId("organization_key_coverage_failed")).toHaveTextContent(
      "Common:OrganizationKeyCoverageFailed",
    );
    expect(screen.queryByTestId("organization_key_coverage_files")).toBeNull();
    expect(await rowOf("Room 1")).toBeInTheDocument();
  });
});
