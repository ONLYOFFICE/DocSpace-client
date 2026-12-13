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
import { autorun } from "mobx";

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
  toastr: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock("@docspace/shared/api", () => ({
  default: { files: { getSettingsFiles: vi.fn() } },
}));

import api from "@docspace/shared/api";
import SocketHelper from "@onlyoffice/apps-ui-kit/utils/socket";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import type { AuthStore } from "@docspace/shared/store/AuthStore";
import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type {
  TFilesSettings,
  TRecoveryKey,
} from "@docspace/shared/api/files/types";
import { getPublicKeyFingerprint } from "@docspace/shared/services/encryption/identity";

import FilesSettingsStore from "../FilesSettingsStore";
import type PluginStore from "../PluginStore";
import type PublicRoomStore from "../PublicRoomStore";
import type { ThirdPartyStore } from "../ThirdPartyStore";
import type TreeFoldersStore from "../TreeFoldersStore";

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

const KEY: TRecoveryKey = {
  id: "3f6e2b1a-8c4d-4e5f-9a7b-1c2d3e4f5a6b",
  publicKey: "q83vEjRWeJCrze8SNFZ4kKvN7xI0VniQq83vEjRWeJA=",
  state: "active",
};
const OTHER_KEY: TRecoveryKey = {
  id: "5b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e",
  publicKey: "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=",
  state: "active",
};

const settingsWith = (recoveryKey?: TRecoveryKey) =>
  ({ privateRoomLinks: true, ...(recoveryKey ? { recoveryKey } : {}) }) as
    TFilesSettings;

// The listener the store registered for the announcement of the recovery key.
const announcementListener = () => {
  const call = vi
    .mocked(SocketHelper!.on)
    .mock.calls.find(([name]) => String(name) === "s:change-recovery-key");
  return call?.[1] as (() => void) | undefined;
};

describe("The recovery key of the portal is read from the files settings", () => {
  it("Settings without the key", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith());
    await Promise.resolve();

    expect(store.recoveryKey).toBeUndefined();
    expect(store.activeRecoveryKey).toBeNull();
  });

  it("Active key", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith(KEY));

    const fingerprint = await getPublicKeyFingerprint(KEY.publicKey);
    await vi.waitFor(() =>
      expect(store.activeRecoveryKey).toEqual({
        id: KEY.id,
        publicKey: KEY.publicKey,
        fingerprint,
      }),
    );
  });

  it("State the client does not know", async () => {
    const store = createStore();
    const disabling = { ...KEY, state: "disabling" };
    store.setFilesSettings(settingsWith(disabling));
    await getPublicKeyFingerprint(KEY.publicKey);

    expect(store.recoveryKey).toEqual(disabling);
    expect(store.activeRecoveryKey).toBeNull();
  });

  it("Malformed public key", async () => {
    for (const publicKey of ["AAEC", "not base64!", ""]) {
      const store = createStore();
      store.setFilesSettings(settingsWith({ ...KEY, publicKey }));
      await getPublicKeyFingerprint(KEY.publicKey);

      expect(store.activeRecoveryKey).toBeNull();
    }
  });

  it("Key changed while the page is open", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith(KEY));
    await vi.waitFor(() => expect(store.activeRecoveryKey?.id).toBe(KEY.id));

    getSettingsFiles.mockResolvedValueOnce(settingsWith(OTHER_KEY));
    announcementListener()!();
    await vi.waitFor(() =>
      expect(store.activeRecoveryKey?.id).toBe(OTHER_KEY.id),
    );
    expect(store.privateRoomLinks).toBe(true);

    getSettingsFiles.mockResolvedValueOnce(settingsWith());
    announcementListener()!();
    await vi.waitFor(() => expect(store.recoveryKey).toBeUndefined());
    expect(store.activeRecoveryKey).toBeNull();
  });

  it("Settings read again with the same key", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith(KEY));
    await vi.waitFor(() => expect(store.activeRecoveryKey?.id).toBe(KEY.id));

    // Every value the active key takes from here on.
    const seen: Array<string | null> = [];
    const stop = autorun(() => {
      seen.push(store.activeRecoveryKey?.id ?? null);
    });
    // The same key, as a new object of a new answer.
    getSettingsFiles.mockResolvedValueOnce(settingsWith({ ...KEY }));
    announcementListener()!();
    await vi.waitFor(() => expect(getSettingsFiles).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(store.recoveryKey).not.toBe(KEY));
    store.setFilesSettings(settingsWith({ ...KEY }));
    await getPublicKeyFingerprint(KEY.publicKey);
    stop();

    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((id) => id === KEY.id)).toBe(true);
  });
});

describe("Nothing changes on a portal without a recovery key", () => {
  it("Page opened without a recovery key", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith());
    await getPublicKeyFingerprint(KEY.publicKey);

    // Listening costs nothing until the server announces a key.
    expect(getSettingsFiles).not.toHaveBeenCalled();
    expect(SocketHelper!.emit).not.toHaveBeenCalled();
    for (const notice of Object.values(toastr)) {
      expect(notice).not.toHaveBeenCalled();
    }
    expect(store.recoveryKey).toBeUndefined();
    expect(store.activeRecoveryKey).toBeNull();
  });
});
