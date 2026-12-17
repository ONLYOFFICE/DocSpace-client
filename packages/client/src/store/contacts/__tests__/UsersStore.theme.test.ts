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


import { describe, expect, it, vi } from "vitest";

vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  default: {
    on: vi.fn(),
    off: vi.fn(),
    emit: vi.fn(),
    socketSubscribers: new Set<string>(),
  },
}));

import type { TUser } from "@docspace/shared/api/people/types";
import { ThemeKeys } from "@docspace/shared/enums";
import SocketHelper, { SocketEvents } from "@onlyoffice/apps-ui-kit/utils/socket";

import UsersStore from "../UsersStore";

type TStoreArgs = ConstructorParameters<typeof UsersStore>;

class FakeUserStore {
  user = {
    id: "me",
    theme: ThemeKeys.DarkStr,
    pluginTheme: "theme-pack:nord",
  } as TUser;

  setUser = (user: TUser) => {
    this.user = user;
  };
}

const createStore = () => {
  const userStore = new FakeUserStore();

  new UsersStore(
    ...([
      { setDefaultFolderType: vi.fn() },
      userStore,
      {},
      {},
      {},
      {},
      {},
      { fetchTreeFolders: vi.fn() },
      { filter: {}, fetchFiles: vi.fn() },
      { setReducedRightsData: vi.fn() },
      { setSecurity: vi.fn(), getSelectedFolder: vi.fn() },
    ] as unknown as TStoreArgs),
  );

  const [, changeMyType] =
    vi
      .mocked(SocketHelper!.on)
      .mock.calls.find(([event]) => event === SocketEvents.ChangeMyType) ?? [];

  return {
    userStore,
    changeMyType: changeMyType as unknown as (value: object) => Promise<void>,
  };
};

describe("UsersStore keeps the theme of the account", () => {
  it("when an administrator changes the type of the account", async () => {
    const { userStore, changeMyType } = createStore();

    await changeMyType({
      id: "me",
      data: { id: "me", displayName: "Ann", theme: null, pluginTheme: null },
      admin: "Administrator",
      hasPersonalFolder: true,
    });

    expect(userStore.user).toMatchObject({
      displayName: "Ann",
      theme: ThemeKeys.DarkStr,
      pluginTheme: "theme-pack:nord",
    });
  });
});
