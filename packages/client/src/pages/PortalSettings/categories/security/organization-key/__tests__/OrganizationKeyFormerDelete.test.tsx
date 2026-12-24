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

import { render, screen, waitFor } from "@testing-library/react";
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
vi.mock("@onlyoffice/apps-ui-kit/utils/date/getCorrectDate", () => ({
  getCorrectDate: (_locale: string, date: string) => date.slice(0, 10),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/help-button", () => ({ HelpButton: () => null }));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  default: { on: vi.fn(), off: vi.fn(), emit: vi.fn(), socketSubscribers: new Set() },
}));
vi.mock("@docspace/shared/utils/common", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  createPasswordHash: (password: string) => `hash of ${password}`,
}));
vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => ({ hasConfiguredKey: false }),
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  getRecoveryKeyRooms: vi.fn(),
  getRecoveryKeyCoverage: vi.fn(),
  deleteFormerRecoveryKeyWraps: vi.fn(),
}));
vi.mock("../OrganizationKeyAdmins", () => ({ OrganizationKeyAdmins: () => null }));

import {
  deleteFormerRecoveryKeyWraps,
  getRecoveryKeyCoverage,
  getRecoveryKeyRooms,
} from "@docspace/shared/api/privacy";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import OrganizationKey from "..";

const FORMER = {
  id: "former",
  publicKey: btoa("k".repeat(32)),
  changedOn: "2026-12-20T10:00:00Z",
};

/** The tab while a change is open; reading the settings again gives a key without the change. */
const renderTab = (isOwner = true) => {
  const recoveryKey = { id: "rk", state: "active", isRecoveryAdmin: true };
  const settings = observable(
    {
      activeRecoveryKey: { id: "rk", publicKey: "pub", fingerprint: "a1b2c3d4" },
      disabledRecoveryKey: null,
      recoveryKey: { ...recoveryKey, formerKey: FORMER as typeof FORMER | undefined },
      refreshRecoveryKey: vi.fn(async () => {
        runInAction(() => {
          settings.recoveryKey = { ...recoveryKey, formerKey: undefined };
        });
      }),
    },
    { refreshRecoveryKey: false },
    { deep: false },
  );
  render(
    <Provider
      settingsStore={{ hashSettings: {} }}
      userStore={{ user: { id: "me", isOwner, isAdmin: true } }}
      filesSettingsStore={settings}
    >
      <OrganizationKey />
    </Provider>,
  );
  return settings.refreshRecoveryKey;
};

const portal = (formerKeyFiles: number, verifiedOn?: string, uncheckedFiles = 0) => {
  vi.mocked(getRecoveryKeyCoverage).mockResolvedValue({
    totalFiles: 9,
    uncoveredFiles: 5,
    uncheckedFiles,
    formerKeyFiles,
    rooms: [],
  });
  vi.mocked(getRecoveryKeyRooms).mockResolvedValue({ total: 0, hasMore: false, readOn: "2026-12-24T10:00:00Z", rooms: [], verifiedOn });
};
const refusal = (status: number, type?: string) =>
  Object.assign(new Error(`answer ${status}`), { response: { status, data: { error: { type } } } });

const action = () => screen.queryByTestId("organization_key_former_delete");
const dialog = () => screen.queryByTestId("organization_key_state_dialog");
const unchecked = () => screen.queryByText("Common:OrganizationKeyFormerDeleteUnchecked");

const openDialog = async () => {
  const user = userEvent.setup();
  await waitFor(() => expect(action()).toBeEnabled());
  await user.click(action()!);
  return user;
};
const confirm = async () => {
  const user = await openDialog();
  await user.type(screen.getByLabelText("Common:Password"), "secret");
  await user.click(screen.getByTestId("organization_key_state_confirm"));
};

beforeEach(() => {
  portal(0, "2026-12-21T10:00:00Z");
  vi.mocked(deleteFormerRecoveryKeyWraps).mockReset();
});

describe("The portal owner deletes the entries of the former key", () => {
  it("Deleted", async () => {
    renderTab();
    await confirm();

    await waitFor(() => expect(dialog()).toBeNull());
    expect(vi.mocked(deleteFormerRecoveryKeyWraps).mock.calls).toEqual([["former", "hash of secret"]]);
    expect(screen.queryByTestId("organization_key_change")).toBeNull();
    expect(action()).toBeNull();
    expect(screen.getByTestId("organization_key_disable")).toBeInTheDocument();
    expect(screen.getByTestId("organization_key_replace")).toBeInTheDocument();
    expect(toastr.error).not.toHaveBeenCalled();
  });

  it("Recovery administrator who is not the owner", async () => {
    renderTab(false);

    expect(await screen.findByText("Common:OrganizationKeyChangeLeft 0")).toBeInTheDocument();
    expect(screen.getByText("Common:OrganizationKeyChangeOwnerDeletes")).toBeInTheDocument();
    expect(action()).toBeNull();
  });

  it("Files left", async () => {
    portal(3, "2026-12-21T10:00:00Z");
    renderTab();
    await openDialog();

    expect(screen.getByText("Common:OrganizationKeyFormerDeleteLeft 3")).toBeInTheDocument();
    expect(unchecked()).toBeNull();
    expect(deleteFormerRecoveryKeyWraps).not.toHaveBeenCalled();
  });

  it("Files left: their number is not known", async () => {
    vi.mocked(getRecoveryKeyCoverage).mockRejectedValue(new Error("500"));
    renderTab();

    await waitFor(() => expect(getRecoveryKeyRooms).toHaveBeenCalled());
    expect(action()).toBeDisabled();
  });

  it("No check since the change", async () => {
    portal(0);
    renderTab();
    await confirm();

    await waitFor(() => expect(deleteFormerRecoveryKeyWraps).toHaveBeenCalledTimes(1));
  });

  it("No check since the change: the note", async () => {
    portal(0);
    renderTab();
    await openDialog();

    expect(unchecked()).toBeInTheDocument();
    expect(screen.queryByTestId("organization_key_former_delete_left")).toBeNull();
    expect(screen.queryByTestId("organization_key_former_delete_unchecked")).toBeNull();
  });

  it("Files not checked", async () => {
    portal(0, "2026-12-21T10:00:00Z", 4);
    renderTab();
    await confirm();

    await waitFor(() => expect(deleteFormerRecoveryKeyWraps).toHaveBeenCalledTimes(1));
  });

  it("Files not checked: the advice", async () => {
    portal(0, "2026-12-21T10:00:00Z", 4);
    renderTab();
    await openDialog();

    expect(
      screen.getByText("Common:OrganizationKeyFormerDeleteUncheckedFiles 4"),
    ).toBeInTheDocument();
    expect(unchecked()).toBeNull();
  });

  it.each([
    ["RecoveryKeyPasswordRefusedException", "Common:OrganizationKeyPasswordRefused"],
    ["RecoveryKeyPasswordBlockedException", "Common:OrganizationKeyPasswordBlocked"],
  ])("Password refused or blocked: %s", async (type, text) => {
    vi.mocked(deleteFormerRecoveryKeyWraps).mockRejectedValue(
      refusal(403, `ASC.Files.Core.Helpers.${type}`),
    );
    const refresh = renderTab();
    await confirm();

    expect(await screen.findByText(text, { ignore: "[role=status]" })).toBeInTheDocument();
    expect(dialog()).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("Key changed meanwhile", async () => {
    vi.mocked(deleteFormerRecoveryKeyWraps).mockRejectedValue(refusal(409));
    const refresh = renderTab();
    await confirm();

    await waitFor(() => expect(dialog()).toBeNull());
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyStateChanged");
  });

  it("Not confirmed", async () => {
    renderTab();
    const user = await openDialog();
    await user.click(screen.getByTestId("organization_key_state_cancel"));

    expect(dialog()).toBeNull();
    expect(deleteFormerRecoveryKeyWraps).not.toHaveBeenCalled();
  });
});
