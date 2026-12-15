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

import { describe, it, expect, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (importOriginal) => ({
  ...((await importOriginal()) as Record<string, unknown>),
  default: { emit: vi.fn(), on: vi.fn() },
}));

import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { UserStore } from "@docspace/shared/store/UserStore";
import type { CurrentTariffStatusStore } from "@docspace/shared/store/CurrentTariffStatusStore";

import PluginStore from "SRC_DIR/store/PluginStore";
import type SelectedFolderStore from "SRC_DIR/store/SelectedFolderStore";
import type { IFloatingOperationsButtonClient } from "SRC_DIR/helpers/plugins/types";

import { usePluginOperations } from "../usePluginOperations";

const setup = () => {
  const store = new PluginStore(
    { culture: "en" } as unknown as SettingsStore,
    {} as unknown as SelectedFolderStore,
    { user: null } as unknown as UserStore,
    {} as unknown as CurrentTariffStatusStore,
  );
  const onLoad = vi.fn();
  const button = {
    id: "export",
    pluginName: "exporter",
    operations: [],
    onLoad,
  } as unknown as IFloatingOperationsButtonClient;

  const mountSection = () =>
    renderHook(() =>
      usePluginOperations({
        pluginFloatingOperationsArray: [button],
        dispatchMessage: vi.fn(),
        getPluginIconUrl: vi.fn(),
        removePluginFloatingOperations: store.removePluginFloatingOperations,
        markFloatingOperationsLoaded: store.markFloatingOperationsLoaded,
      }),
    );

  return { onLoad, mountSection };
};

describe("usePluginOperations onLoad", () => {
  it("does not run onLoad again when another section shows the same button", async () => {
    const { onLoad, mountSection } = setup();

    mountSection().unmount();
    mountSection();

    await waitFor(() => expect(onLoad).toHaveBeenCalledTimes(1));
  });

  it("runs onLoad again in the next section once the button was cleared", async () => {
    const { onLoad, mountSection } = setup();

    const files = mountSection();
    await act(() => files.result.current.handlePluginClearOperation());
    files.unmount();
    mountSection();

    await waitFor(() => expect(onLoad).toHaveBeenCalledTimes(2));
  });
});
