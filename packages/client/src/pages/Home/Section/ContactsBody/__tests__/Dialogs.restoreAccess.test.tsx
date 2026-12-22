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
import { observable, runInAction } from "mobx";
import { Provider } from "mobx-react";
import { describe, expect, it, vi } from "vitest";

vi.mock("SRC_DIR/components/dialogs", () => ({
  RestoreAccessDialog: ({ published }: { published: { id: string } }) => (
    <div data-testid="restore_access_dialog">{published.id}</div>
  ),
}));

import DialogsJs from "../Dialogs";

// The stores fill the props of the JavaScript component.
const Dialogs = DialogsJs as unknown as React.ComponentType;

const renderDialogs = (key: { id: string } | null) => {
  const filesSettingsStore = observable({ activeRecoveryKey: key });
  const dialogStore = observable({ restoreAccessDialogVisible: true, data: { id: "u1" } });
  render(
    <Provider
      peopleStore={{ dialogStore, targetUserStore: {} }}
      userStore={{ user: {} }}
      filesSettingsStore={filesSettingsStore}
    >
      <Dialogs />
    </Provider>,
  );
  return { filesSettingsStore, dialogStore };
};

describe("A running recovery shows that the key is in memory and can be stopped", () => {
  it("Broken off: the dialog stays when the key is disabled", () => {
    const { filesSettingsStore, dialogStore } = renderDialogs({ id: "rk" });
    expect(screen.getByTestId("restore_access_dialog")).toHaveTextContent("rk");

    act(() => runInAction(() => (filesSettingsStore.activeRecoveryKey = null)));
    expect(screen.getByTestId("restore_access_dialog")).toHaveTextContent("rk");

    act(() => runInAction(() => (dialogStore.restoreAccessDialogVisible = false)));
    act(() => runInAction(() => (dialogStore.restoreAccessDialogVisible = true)));
    expect(screen.queryByTestId("restore_access_dialog")).not.toBeInTheDocument();
  });

  it("No key: no dialog", () => {
    renderDialogs(null);
    expect(screen.queryByTestId("restore_access_dialog")).not.toBeInTheDocument();
  });
});
