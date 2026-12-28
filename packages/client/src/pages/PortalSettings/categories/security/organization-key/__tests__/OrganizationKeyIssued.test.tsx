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

import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { observable, runInAction } from "mobx";
import { Provider } from "mobx-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => {
  const t = (key: string, values?: object) =>
    values ? `${key} ${Object.values(values).join(" | ")}` : key;
  const i18n = { language: "en" };
  return { useTranslation: () => ({ t, i18n }) };
});
vi.mock("@onlyoffice/apps-ui-kit/components/help-button", () => ({ HelpButton: () => null }));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("@docspace/shared/api/privacy", () => ({ getFormerRecoveryKeyUsers: vi.fn() }));
vi.mock("@docspace/shared/api/people", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getUserById: vi.fn(async (id: string) => ({ id, displayName: `Name of ${id}` })),
}));
vi.mock("SRC_DIR/components/dialogs/RestoreAccessDialog", () => ({
  default: (props: { user: { id: string; displayName: string }; onClose: () => void }) => (
    <div data-testid="restore">
      {props.user.id} {props.user.displayName}
      <button type="button" onClick={props.onClose}>
        end
      </button>
    </div>
  ),
}));
vi.mock("../OrganizationKeyAdmins", () => ({ OrganizationKeyAdmins: () => null }));
vi.mock("../OrganizationKeyRooms", () => ({ OrganizationKeyRooms: () => null }));

import { getUserById } from "@docspace/shared/api/people";
import { getFormerRecoveryKeyUsers } from "@docspace/shared/api/privacy";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import OrganizationKey from "..";

type Role = "owner" | "recovery administrator" | "another administrator";
const ordinary = { id: "k1", phraseMayBeKnown: false };
const known = { id: "k2", phraseMayBeKnown: true };

const renderTab = (formerKeys?: Array<typeof ordinary>, role: Role = "owner") => {
  const filesSettingsStore = observable({
    activeRecoveryKey: { id: "rk", publicKey: "pub", fingerprint: "a1b2c3d4" } as object | null,
    disabledRecoveryKey: null as object | null,
    recoveryKey: {
      id: "rk",
      state: "active",
      isRecoveryAdmin: role !== "another administrator",
      formerKeys,
    } as object | undefined,
  });
  render(
    <Provider
      settingsStore={{ hashSettings: {} }}
      userStore={{ user: { id: "me", isOwner: role === "owner", isAdmin: true } }}
      filesSettingsStore={filesSettingsStore}
    >
      <OrganizationKey />
    </Provider>,
  );
  return filesSettingsStore;
};

const users = (...ids: string[]) => ids.map((userId, i) => ({ userId, files: i + 2 }));
const section = () => screen.queryByTestId("organization_key_issued");

beforeEach(() => {
  vi.mocked(getFormerRecoveryKeyUsers).mockReset();
  vi.mocked(getFormerRecoveryKeyUsers).mockResolvedValue({ users: users("u1", "u2"), hasMore: false });
});

describe("The tab names the people whose returned files rest on a former key", () => {
  it.each(["owner", "recovery administrator"] as Role[])("After an ordinary change (%s)", async (role) => {
    renderTab([ordinary], role);

    expect(await screen.findByText("Name of u1")).toBeInTheDocument();
    expect(await screen.findByText("Name of u2")).toBeInTheDocument();
    expect(screen.getByText("Common:OrganizationKeyIssuedFiles 2")).toBeInTheDocument();
    expect(screen.getByText("Common:OrganizationKeyIssuedFiles 3")).toBeInTheDocument();
    expect(screen.getByText("Common:OrganizationKeyIssuedText")).toBeInTheDocument();
    expect(screen.queryByText("Common:OrganizationKeyIssuedClosedText")).toBeNull();
  });

  it("After a change with known words", async () => {
    renderTab([known, ordinary]);

    expect(await screen.findByText("Common:OrganizationKeyIssuedClosedText")).toBeInTheDocument();
    expect(screen.queryByText("Common:OrganizationKeyIssuedText")).toBeNull();
  });

  it("Recovery of one of them", async () => {
    const user = userEvent.setup();
    renderTab([ordinary]);
    await screen.findByText("Name of u2");
    vi.mocked(getFormerRecoveryKeyUsers).mockResolvedValue({ users: users("u1"), hasMore: false });

    await user.click(screen.getAllByRole("button", { name: "Common:RestoreAccess" })[1]);
    expect(screen.getByTestId("restore")).toHaveTextContent("u2 Name of u2");
    expect(getFormerRecoveryKeyUsers).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "end" }));

    await waitFor(() => expect(screen.queryByText("Name of u2")).toBeNull());
    expect(screen.queryByTestId("restore")).toBeNull();
    expect(screen.getByText("Name of u1")).toBeInTheDocument();
  });

  it.each([
    ["disabled", null],
    ["changed", { id: "rk-2", publicKey: "pub-2", fingerprint: "b1b2c3d4" }],
  ])("Dialog open while the key is %s", async (_name, next) => {
    const store = renderTab([ordinary], "recovery administrator");
    await screen.findByText("Name of u2");
    await userEvent.click(screen.getAllByRole("button", { name: "Common:RestoreAccess" })[1]);
    vi.mocked(getFormerRecoveryKeyUsers).mockResolvedValue({ users: [], hasMore: false });

    act(() =>
      runInAction(() => {
        store.activeRecoveryKey = next;
        store.recoveryKey = undefined;
      }),
    );
    expect(screen.getByTestId("restore")).toHaveTextContent("u2 Name of u2");

    await userEvent.click(screen.getByRole("button", { name: "end" }));
    await waitFor(() => expect(section()).toBeNull());
    expect(screen.queryByTestId("restore")).toBeNull();
  });

  it("Profile that could not be read", async () => {
    const failure = new Error("no answer");
    vi.mocked(getUserById).mockRejectedValueOnce(failure).mockRejectedValueOnce(failure);
    vi.mocked(getFormerRecoveryKeyUsers).mockResolvedValue({ users: users("u1"), hasMore: false });
    renderTab([ordinary]);
    const restore = await screen.findByRole("button", { name: "Common:RestoreAccess" });
    expect(await screen.findByText("Common:Unknown")).toBeInTheDocument();
    expect(toastr.error).not.toHaveBeenCalled();

    await userEvent.click(restore);
    await waitFor(() => expect(toastr.error).toHaveBeenCalledWith(failure));
    expect(screen.queryByTestId("restore")).toBeNull();

    await userEvent.click(restore);
    expect(await screen.findByTestId("restore")).toHaveTextContent("u1 Name of u1");
    expect(screen.getByText("Name of u1", { exact: true })).toBeInTheDocument();
  });

  it.each([
    ["a profile, the recovery open", true, false],
    ["a profile, the recovery closed", true, true],
    ["an error, the recovery open", false, false],
  ])("Another person chosen before the profile was read: %s", async (_name, isRead, isClosed) => {
    vi.mocked(toastr.error).mockClear();
    let answer!: { resolve: (user: never) => void; reject: (error: Error) => void };
    vi.mocked(getUserById)
      .mockRejectedValueOnce(new Error("no answer"))
      .mockResolvedValueOnce({ id: "u2", displayName: "Name of u2" } as never)
      .mockReturnValueOnce(
        new Promise((resolve, reject) => {
          answer = { resolve, reject };
        }),
      );
    renderTab([ordinary]);
    await screen.findByText("Name of u2");
    const [first, second] = screen.getAllByRole("button", { name: "Common:RestoreAccess" });

    await userEvent.click(first);
    expect(screen.queryByTestId("restore")).toBeNull();
    await userEvent.click(second);
    expect(await screen.findByTestId("restore")).toHaveTextContent("u2 Name of u2");
    if (isClosed) await userEvent.click(screen.getByRole("button", { name: "end" }));

    await act(async () => {
      if (isRead) answer.resolve({ id: "u1", displayName: "Name of u1" } as never);
      else answer.reject(new Error("late"));
    });

    if (isClosed) expect(screen.queryByTestId("restore")).toBeNull();
    else expect(screen.getByTestId("restore")).toHaveTextContent("u2 Name of u2");
    expect(toastr.error).not.toHaveBeenCalled();
  });

  it.each([
    ["no answer", new Error("no answer"), 2],
    ["a removed person", Object.assign(new Error("404"), { response: { status: 404 } }), 1],
  ])("A profile is asked for again with the next list: %s", async (_name, failure, times) => {
    vi.mocked(getUserById).mockClear();
    vi.mocked(getUserById).mockRejectedValueOnce(failure);
    vi.mocked(getFormerRecoveryKeyUsers).mockResolvedValue({ users: users("u1", "u2"), hasMore: false });
    renderTab([ordinary]);
    await screen.findByText("Name of u2");

    await userEvent.click(screen.getAllByRole("button", { name: "Common:RestoreAccess" })[1]);
    await userEvent.click(await screen.findByRole("button", { name: "end" }));

    await waitFor(() => expect(getFormerRecoveryKeyUsers).toHaveBeenCalledTimes(2));
    const asked = () => vi.mocked(getUserById).mock.calls.filter(([id]) => id === "u1");
    await waitFor(() => expect(asked()).toHaveLength(times));
  });

  it("Several pages", async () => {
    vi.mocked(getFormerRecoveryKeyUsers)
      .mockResolvedValueOnce({ users: users("u1"), hasMore: true })
      .mockResolvedValueOnce({ users: users("u2"), hasMore: false });
    renderTab([ordinary]);

    await userEvent.click(await screen.findByTestId("organization_key_issued_more"));

    expect(await screen.findByText("Name of u2")).toBeInTheDocument();
    expect(screen.getByText("Name of u1")).toBeInTheDocument();
    expect(vi.mocked(getFormerRecoveryKeyUsers).mock.calls).toEqual([[undefined], ["u1"]]);
    expect(screen.queryByTestId("organization_key_issued_more")).toBeNull();
  });

  it("Former key never issued anything", async () => {
    vi.mocked(getFormerRecoveryKeyUsers).mockResolvedValue({ users: [], hasMore: false });
    renderTab([ordinary]);

    await waitFor(() => expect(getFormerRecoveryKeyUsers).toHaveBeenCalledTimes(1));
    expect(section()).toBeNull();
  });

  it.each([
    ["no former key", undefined, "owner"],
    ["another administrator", [ordinary], "another administrator"],
  ] as Array<[string, Array<typeof ordinary> | undefined, Role]>)(
    "Nothing is requested: %s",
    (_name, formerKeys, role) => {
      renderTab(formerKeys, role);

      expect(getFormerRecoveryKeyUsers).not.toHaveBeenCalled();
      expect(section()).toBeNull();
    },
  );
});
