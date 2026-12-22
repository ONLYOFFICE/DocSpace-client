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

vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  default: {
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
    socketSubscribers: new Set<string>(),
  },
}));

vi.mock("SRC_DIR/i18n", () => ({ default: { t: (key: string) => key } }));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@docspace/shared/api", () => ({
  default: {
    files: { changeDeepLinkHandlingMode: vi.fn(), getSettingsFiles: vi.fn() },
  },
}));

import api from "@docspace/shared/api";
import SocketHelper, {
  SocketEvents,
} from "@onlyoffice/apps-ui-kit/utils/socket";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import type { AuthStore } from "@docspace/shared/store/AuthStore";
import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { TFilesSettings } from "@docspace/shared/api/files/types";
import { DeepLinkType } from "@docspace/shared/enums";

import FilesSettingsStore from "../FilesSettingsStore";
import type PluginStore from "../PluginStore";
import type PublicRoomStore from "../PublicRoomStore";
import type { ThirdPartyStore } from "../ThirdPartyStore";
import type TreeFoldersStore from "../TreeFoldersStore";

const changeDeepLinkHandlingMode = vi.mocked(
  api.files.changeDeepLinkHandlingMode,
);
const getSettingsFiles = vi.mocked(api.files.getSettingsFiles);

const createStore = () =>
  new FilesSettingsStore(
    {} as unknown as ThirdPartyStore,
    {} as unknown as TreeFoldersStore,
    {} as unknown as PublicRoomStore,
    {} as unknown as PluginStore,
    {} as unknown as AuthStore,
    {} as unknown as SettingsStore,
  );

// The listener the store registered for the event, as the socket would call it.
const listenerOf = (event: SocketEvents) => {
  const call = vi
    .mocked(SocketHelper!.on)
    .mock.calls.find(([name]) => name === event);

  return call?.[1] as (() => void) | undefined;
};

describe("FilesSettingsStore deep link handling mode", () => {
  it("asks each time until the portal settings say otherwise", () => {
    expect(createStore().deepLinkHandlingMode).toBe(DeepLinkType.Choice);
  });

  it("takes the stored mode from the portal settings", () => {
    const store = createStore();

    store.setFilesSettings({
      deepLinkHandlingMode: DeepLinkType.App,
    } as TFilesSettings);

    expect(store.deepLinkHandlingMode).toBe(DeepLinkType.App);
  });

  it("reads the stored mode again when the server announces a change", async () => {
    const store = createStore();
    const listener = listenerOf(SocketEvents.ChangeDeepLinkHandlingMode);
    getSettingsFiles.mockResolvedValue({
      deepLinkHandlingMode: DeepLinkType.Web,
    } as TFilesSettings);

    expect(listener).toBeDefined();
    listener!();

    await vi.waitFor(() =>
      expect(store.deepLinkHandlingMode).toBe(DeepLinkType.Web),
    );
    expect(getSettingsFiles).toHaveBeenCalled();
  });

  it("applies only the latest read when two announcements resolve out of order", async () => {
    const store = createStore();
    const listener = listenerOf(SocketEvents.ChangeDeepLinkHandlingMode);

    let resolveEarlier: (settings: TFilesSettings) => void = () => {};
    let resolveLater: (settings: TFilesSettings) => void = () => {};
    getSettingsFiles
      .mockReturnValueOnce(
        new Promise<TFilesSettings>((resolve) => {
          resolveEarlier = resolve;
        }),
      )
      .mockReturnValueOnce(
        new Promise<TFilesSettings>((resolve) => {
          resolveLater = resolve;
        }),
      );

    listener!();
    listener!();

    resolveLater({ deepLinkHandlingMode: DeepLinkType.App } as TFilesSettings);
    await vi.waitFor(() =>
      expect(store.deepLinkHandlingMode).toBe(DeepLinkType.App),
    );

    resolveEarlier({ deepLinkHandlingMode: DeepLinkType.Web } as TFilesSettings);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(store.deepLinkHandlingMode).toBe(DeepLinkType.App);
  });

  it("keeps the mode the portal answers with after a save", async () => {
    const store = createStore();
    changeDeepLinkHandlingMode.mockResolvedValue(DeepLinkType.App);

    await expect(store.setDeepLinkHandlingMode(DeepLinkType.App)).resolves.toBe(
      true,
    );

    expect(changeDeepLinkHandlingMode).toHaveBeenCalledWith(DeepLinkType.App);
    expect(store.deepLinkHandlingMode).toBe(DeepLinkType.App);
  });

  it("keeps the old mode and tells the user when the save fails", async () => {
    const store = createStore();
    changeDeepLinkHandlingMode.mockRejectedValue("Save failed");

    await expect(store.setDeepLinkHandlingMode(DeepLinkType.App)).resolves.toBe(
      false,
    );

    expect(store.deepLinkHandlingMode).toBe(DeepLinkType.Choice);
    expect(toastr.error).toHaveBeenCalledWith("Save failed");
  });
});
