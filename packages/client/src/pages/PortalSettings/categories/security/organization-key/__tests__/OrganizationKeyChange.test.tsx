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
vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => ({ hasConfiguredKey: false }),
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  getRecoveryKeyRooms: vi.fn(async () => ({ total: 0, hasMore: false, rooms: [] })),
  getRecoveryKeyCoverage: vi.fn(),
}));
vi.mock("../OrganizationKeyAdmins", () => ({ OrganizationKeyAdmins: () => null }));

import { getRecoveryKeyCoverage, getRecoveryKeyRooms } from "@docspace/shared/api/privacy";
import { getPublicKeyFingerprint } from "@docspace/shared/services/encryption/identity";
import SocketHelper from "@onlyoffice/apps-ui-kit/utils/socket";

import OrganizationKey from "..";

const FORMER_PUBLIC_KEY = btoa("k".repeat(32));
const FORMER = { id: "former", publicKey: FORMER_PUBLIC_KEY, changedOn: "2026-12-20T10:00:00Z" };
const keyOf = (id: string) => ({ id, publicKey: `pub-${id}`, fingerprint: "a1b2c3d4" });

type Role = "owner" | "recovery administrator" | "another administrator";

const renderTab = (role: Role, formerKey: typeof FORMER | null = FORMER) => {
  const isRecoveryAdmin = role !== "another administrator";
  const settings = observable(
    {
      activeRecoveryKey: keyOf("rk"),
      disabledRecoveryKey: null,
      recoveryKey: { id: "rk", state: "active", isRecoveryAdmin, formerKey: formerKey ?? undefined },
    },
    {},
    { deep: false },
  );
  render(
    <Provider
      settingsStore={{ hashSettings: {} }}
      userStore={{ user: { id: "me", isOwner: role === "owner", isAdmin: true } }}
      filesSettingsStore={settings}
    >
      <OrganizationKey />
    </Provider>,
  );
  return settings;
};

const left = (formerKeyFiles?: number) =>
  vi.mocked(getRecoveryKeyCoverage).mockResolvedValue({
    totalFiles: 9,
    uncoveredFiles: 5,
    uncheckedFiles: 0,
    formerKeyFiles,
    rooms: [],
  });
const block = () => screen.queryByTestId("organization_key_change");
const button = (name: string) => screen.queryByRole("button", { name: `Common:${name}` });

beforeEach(() => {
  left(3);
});

describe("The tab shows an unfinished change and what is left", () => {
  it.each(["owner", "recovery administrator"] as Role[])("Files left (%s)", async (role) => {
    renderTab(role);

    expect(await screen.findByText("Common:OrganizationKeyChangeLeft 3")).toBeInTheDocument();
    expect(screen.getByText("Common:OrganizationKeyChangeText 2026-12-20")).toBeInTheDocument();
    const fingerprint = await getPublicKeyFingerprint(FORMER_PUBLIC_KEY);
    expect(
      (await screen.findByTestId("organization_key_former_fingerprint")).textContent?.replaceAll(
        " ",
        "",
      ),
    ).toBe(fingerprint);
    expect(screen.getByText("Common:OrganizationKeyChangeBlocks")).toBeInTheDocument();
    expect(screen.queryByText("Common:OrganizationKeyChangeDeleteAdvice")).toBeNull();

    expect(button("OrganizationKeyReplace")).toBeNull();
    expect(button("OrganizationKeyDisable")).toBeNull();
    expect(screen.queryByTestId("organization_key_danger")).toBeNull();
    expect(button("OrganizationKeyCheckSecret")).toBeInTheDocument();
    expect(button("OrganizationKeyCarryOver")).toBeInTheDocument();
  });

  it("No file left", async () => {
    left(0);
    renderTab("owner");

    expect(await screen.findByText("Common:OrganizationKeyChangeLeft 0")).toBeInTheDocument();
    expect(screen.getByText("Common:OrganizationKeyChangeDeleteAdvice")).toBeInTheDocument();
    expect(button("OrganizationKeyCarryOver")).toBeNull();
  });

  it("Recovery administrator", () => {
    renderTab("recovery administrator");
    expect(screen.getByText("Common:OrganizationKeyChangeOwnerDeletes")).toBeInTheDocument();
  });

  it("The owner is not told who deletes", () => {
    renderTab("owner");
    expect(block()).toBeInTheDocument();
    expect(screen.queryByText("Common:OrganizationKeyChangeOwnerDeletes")).toBeNull();
  });

  it("Number changes", async () => {
    renderTab("owner");
    await screen.findByText("Common:OrganizationKeyChangeLeft 3");
    left(1);

    const [, listener] = vi
      .mocked(SocketHelper!.on)
      .mock.calls.findLast(([event]) => String(event) === "s:change-recovery-key-coverage")!;
    act(() => (listener as () => void)());

    expect(
      await screen.findByText("Common:OrganizationKeyChangeLeft 1", {}, { timeout: 8000 }),
    ).toBeInTheDocument();
  });

  it("Numbers that cannot be read", async () => {
    vi.mocked(getRecoveryKeyCoverage).mockRejectedValue(new Error("500"));
    renderTab("owner");
    await screen.findByTestId("organization_key_coverage_failed");

    expect(block()).toBeInTheDocument();
    expect(screen.queryByTestId("organization_key_change_left")).toBeNull();
    expect(screen.queryByText("Common:OrganizationKeyChangeDeleteAdvice")).toBeNull();
  });

  it("A number counted before the change is not shown after it", async () => {
    left(0);
    const settings = renderTab("owner", null);
    await waitFor(() => expect(getRecoveryKeyCoverage).toHaveBeenCalledTimes(1));
    await screen.findByTestId("organization_key_coverage");
    vi.mocked(getRecoveryKeyCoverage).mockReturnValue(new Promise(() => {}));

    act(() =>
      runInAction(() => {
        settings.recoveryKey = { ...settings.recoveryKey, id: "new", formerKey: FORMER };
        settings.activeRecoveryKey = keyOf("new");
      }),
    );

    expect(block()).toBeInTheDocument();
    expect(getRecoveryKeyCoverage).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId("organization_key_change_left")).toBeNull();
  });

  it("Administrator outside the list", async () => {
    renderTab("another administrator");

    expect(await screen.findByTestId("organization_key_fingerprint")).toBeInTheDocument();
    expect(block()).toBeNull();
    expect(getRecoveryKeyCoverage).not.toHaveBeenCalled();
    expect(getRecoveryKeyRooms).not.toHaveBeenCalled();
  });

  it("No unfinished change", async () => {
    renderTab("owner", null);
    await screen.findByTestId("organization_key_coverage");

    expect(block()).toBeNull();
    expect(button("OrganizationKeyReplace")).toBeInTheDocument();
    expect(button("OrganizationKeyDisable")).toBeInTheDocument();
  });
});
