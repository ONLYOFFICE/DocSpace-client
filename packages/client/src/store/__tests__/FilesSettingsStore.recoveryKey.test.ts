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

import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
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

// The real fingerprint, which a case can make fail once.
vi.mock("@docspace/shared/services/encryption/identity", async (io) => {
  const actual = (await io()) as typeof import("@docspace/shared/services/encryption/identity");
  return { ...actual, getPublicKeyFingerprint: vi.fn(actual.getPublicKeyFingerprint) };
});

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

// Every call the store makes to any API function, as [name, arguments].
const apiCalls = vi.hoisted(() => [] as Array<[string, unknown[]]>);
const getSettingsFilesMock = vi.hoisted(() => vi.fn());
vi.mock("@docspace/shared/api", () => {
  const getSettingsFiles = getSettingsFilesMock;
  const area = (name: string) =>
    new Proxy({} as Record<string, unknown>, {
      get: (_, fn: string) =>
        name === "files" && fn === "getSettingsFiles"
          ? (...args: unknown[]) => {
              apiCalls.push([`${name}.${fn}`, args]);
              return getSettingsFiles(...args);
            }
          : (...args: unknown[]) => {
              apiCalls.push([`${name}.${fn}`, args]);
              // Read by its fields right after the settings.
              return Promise.resolve(fn === "getDocumentServiceLocation" ? {} : undefined);
            },
    });
  const files = area("files");
  return {
    default: new Proxy({} as Record<string, unknown>, {
      get: (_, name: string) => (name === "files" ? files : area(name)),
    }),
  };
});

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
import { organizationKeyOf } from "@docspace/shared/services/encryption/recovery-key-sender";
import type { TofuStore } from "@docspace/shared/services/encryption/tofu-store";

import FilesSettingsStore from "../FilesSettingsStore";
import type PluginStore from "../PluginStore";
import type PublicRoomStore from "../PublicRoomStore";
import type { ThirdPartyStore } from "../ThirdPartyStore";
import type TreeFoldersStore from "../TreeFoldersStore";

const getSettingsFiles = vi.mocked(
  getSettingsFilesMock as unknown as typeof api.files.getSettingsFiles,
);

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
    expect(store.disabledRecoveryKey).toBeNull();
    expect(store.isRecoveryKeyPending).toBe(false);
  });

  it("Disabled key", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith({ ...KEY, state: "disabled" }));
    expect(store.isRecoveryKeyPending).toBe(true);

    const fingerprint = await getPublicKeyFingerprint(KEY.publicKey);
    await vi.waitFor(() =>
      expect(store.disabledRecoveryKey).toEqual({ id: KEY.id, publicKey: KEY.publicKey, fingerprint }),
    );
    expect(store.activeRecoveryKey).toBeNull();
    expect(store.isRecoveryKeyPending).toBe(false);
  });

  it("Key disabled and enabled while the page is open", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith(KEY));
    await vi.waitFor(() => expect(store.activeRecoveryKey?.id).toBe(KEY.id));
    const held = store.activeRecoveryKey;

    store.setFilesSettings(settingsWith({ ...KEY, state: "disabled" }));
    expect(store.activeRecoveryKey).toBeNull();
    expect(store.disabledRecoveryKey).toEqual(held);

    store.setFilesSettings(settingsWith({ ...KEY }));
    expect(store.activeRecoveryKey).toEqual(held);
    expect(store.disabledRecoveryKey).toBeNull();
  });

  it("Key deleted", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith({ ...KEY, state: "disabled" }));
    await vi.waitFor(() => expect(store.disabledRecoveryKey?.id).toBe(KEY.id));

    store.setFilesSettings(settingsWith());

    expect(store.recoveryKey).toBeUndefined();
    expect(store.disabledRecoveryKey).toBeNull();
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

describe("A file key issued by the organization opens only with the pinned recovery key", () => {
  // The device pinned the key and the user confirmed it.
  const pins = {
    readRecordOf: async () => ({
      keys: [{ keyId: KEY.id, publicKey: KEY.publicKey, origin: "confirmed", lastSeenAt: 1 }],
    }),
    markPhraseMayBeKnown: async () => true,
  } as unknown as TofuStore;

  it("Files settings not read yet", async () => {
    let answer = (_: TFilesSettings) => {};
    getSettingsFiles.mockReturnValueOnce(
      new Promise((done) => {
        answer = done;
      }),
    );
    void createStore().getFilesSettings();
    const settled = vi.fn();
    const read = organizationKeyOf(pins, KEY.id);
    read.then(settled, settled);
    await new Promise((done) => setTimeout(done, 20));
    expect(settled).not.toHaveBeenCalled();

    answer(
      settingsWith({ ...OTHER_KEY, formerKeys: [{ id: KEY.id, phraseMayBeKnown: true }] }),
    );
    expect(await read).toEqual({ confirmed: null, closed: true });
  });
});

describe("The former keys and the date come with the recovery key of the settings", () => {
  const FORMER = { id: OTHER_KEY.id, phraseMayBeKnown: false };

  it("Server that names none of them", () => {
    const store = createStore();
    store.setFilesSettings(settingsWith(KEY));

    expect(store.recoveryKey?.formerKeys).toBeUndefined();
    expect(store.recoveryKey?.createdOn).toBeUndefined();
  });

  it("Page open during the change", async () => {
    const store = createStore();
    const createdOn = "2026-12-01T10:00:00.0000000Z";
    store.setFilesSettings(settingsWith({ ...KEY, createdOn, formerKeys: [FORMER] }));
    await vi.waitFor(() => expect(store.activeRecoveryKey?.id).toBe(KEY.id));
    const held = store.activeRecoveryKey;

    getSettingsFiles.mockResolvedValueOnce(
      settingsWith({ ...KEY, createdOn, formerKeys: [{ ...FORMER, phraseMayBeKnown: true }] }),
    );
    announcementListener()!();

    await vi.waitFor(() =>
      expect(store.recoveryKey?.formerKeys).toEqual([{ ...FORMER, phraseMayBeKnown: true }]),
    );
    expect(store.recoveryKey?.createdOn).toBe(createdOn);
    expect(store.activeRecoveryKey).toEqual(held);
  });
});

describe("An announced recovery key the settings do not show yet is read again", () => {
  /** The times, since the announcement, at which the settings were read. */
  let readAt: number[] = [];
  const readTimes = (start: number) => readAt.map((at) => at - start);
  /** Answers each read with the key `answer` gives, noting when it came. */
  const answerReads = (answer: () => TRecoveryKey | undefined) => {
    readAt = [];
    getSettingsFiles.mockImplementation(async () => {
      readAt.push(Date.now());
      return settingsWith(answer());
    });
  };
  const announce = (id: string, state = "active") =>
    (announcementListener() as unknown as (data: object) => void)({ id, state });
  const EVERY_READ_AT = [
    0, 2000, 5000, 10000, 40000, 70000, 100000, 130000, 160000, 190000,
    220000, 250000, 280000,
  ];

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    getSettingsFiles.mockReset();
  });

  it("Id appears on a later read", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith(KEY));
    const start = Date.now();
    answerReads(() => (Date.now() - start >= 5000 ? OTHER_KEY : KEY));

    announce(OTHER_KEY.id);
    await vi.advanceTimersByTimeAsync(400000);

    expect(readTimes(start)).toEqual([0, 2000, 5000]);
    expect(store.recoveryKey).toEqual(OTHER_KEY);
    await vi.waitFor(() =>
      expect(store.activeRecoveryKey?.id).toBe(OTHER_KEY.id),
    );
  });

  it("Id never appears", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith(KEY));
    const start = Date.now();
    answerReads(() => KEY);

    announce(OTHER_KEY.id);
    await vi.advanceTimersByTimeAsync(600000);

    expect(readTimes(start)).toEqual(EVERY_READ_AT);
    expect(store.recoveryKey).toEqual(KEY);
  });

  it.each([
    ["disabled", "active"],
    ["active", "disabled"],
  ])("State appears on a later read: %s", async (announced, before) => {
    const store = createStore();
    store.setFilesSettings(settingsWith({ ...KEY, state: before }));
    const start = Date.now();
    answerReads(() => ({
      ...KEY,
      state: Date.now() - start >= 5000 ? announced : before,
    }));

    announce(KEY.id, announced);
    await vi.advanceTimersByTimeAsync(400000);

    expect(readTimes(start)).toEqual([0, 2000, 5000]);
    expect(store.recoveryKey?.state).toBe(announced);
  });

  it("Newer announcement", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith(KEY));
    const start = Date.now();
    const THIRD = { ...OTHER_KEY, id: "7c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f" };
    answerReads(() => (Date.now() - start >= 13000 ? THIRD : KEY));

    announce(OTHER_KEY.id);
    await vi.advanceTimersByTimeAsync(3000);
    announce(THIRD.id);
    await vi.advanceTimersByTimeAsync(400000);

    // The reads for the first id stop at the second announcement; those of
    // the second run on its own schedule until its id shows.
    expect(readTimes(start)).toEqual([0, 2000, 3000, 5000, 8000, 13000]);
    expect(store.recoveryKey).toEqual(THIRD);
  });

  it.each(["disabled", "deleted"])("Key deleted: announced as %s", async (state) => {
    const store = createStore();
    store.setFilesSettings(settingsWith(KEY));
    const start = Date.now();
    answerReads(() => (Date.now() - start >= 2000 ? undefined : { ...KEY, state: "active" }));

    announce(KEY.id, state);
    await vi.advanceTimersByTimeAsync(400000);

    expect(readTimes(start)).toEqual([0, 2000]);
    expect(store.recoveryKey).toBeUndefined();
  });

  it.each([
    ["no key", undefined],
    ["another key", OTHER_KEY],
  ])("Key deleted, page that never held it: %s", async (_name, held) => {
    const store = createStore();
    store.setFilesSettings(settingsWith(held));
    const start = Date.now();
    answerReads(() => (Date.now() - start >= 2000 ? held : { ...KEY, state: "disabled" }));

    announce(KEY.id.toUpperCase(), "deleted");
    await vi.advanceTimersByTimeAsync(400000);

    expect(readTimes(start)).toEqual([0, 2000]);
    expect(store.recoveryKey).toEqual(held);
  });

  it("Key created on a page without one", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith());
    const start = Date.now();
    answerReads(() => (Date.now() - start >= 5000 ? KEY : undefined));

    announce(KEY.id);
    await vi.advanceTimersByTimeAsync(400000);

    expect(readTimes(start)).toEqual([0, 2000, 5000]);
    expect(store.recoveryKey).toEqual(KEY);
  });

  it.each([
    ["the first read of the page", (store: FilesSettingsStore) => store.getFilesSettings()],
    ["a refresh", (store: FilesSettingsStore) => store.refreshRecoveryKey()],
  ])("Earlier read that answers later: %s", async (_name, readEarlier) => {
    const store = createStore();
    let answerEarlier: (settings: TFilesSettings) => void = () => undefined;
    getSettingsFiles.mockImplementationOnce(
      () => new Promise((resolve) => (answerEarlier = resolve)),
    );
    const earlier = readEarlier(store);
    getSettingsFiles.mockResolvedValue(settingsWith(OTHER_KEY));
    announce(OTHER_KEY.id);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.recoveryKey).toEqual(OTHER_KEY);

    answerEarlier(settingsWith(KEY));
    await earlier;

    expect(store.recoveryKey).toEqual(OTHER_KEY);
  });

  it("reads nothing on a portal without a key and without an announcement", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith());
    await vi.advanceTimersByTimeAsync(600000);

    expect(getSettingsFiles).not.toHaveBeenCalled();
  });
});

describe("Nothing changes on a portal without a recovery key", () => {
  it("Page opened without a recovery key", async () => {
    apiCalls.length = 0;
    const store = createStore();
    store.setFilesSettings(settingsWith());
    await getPublicKeyFingerprint(KEY.publicKey);

    // Every request the page made, of the API and of the socket.
    const requests = [
      ...apiCalls,
      ...vi.mocked(SocketHelper!.emit).mock.calls.map((args) => ["emit", args]),
    ];
    // Listening costs nothing until the server announces a key.
    expect(requests).toEqual([]);
    expect(JSON.stringify(requests).toLowerCase()).not.toContain("recovery");
    for (const notice of Object.values(toastr)) {
      expect(notice).not.toHaveBeenCalled();
    }
    expect(store.recoveryKey).toBeUndefined();
    expect(store.activeRecoveryKey).toBeNull();
  });
});

describe("A replaced recovery key stops being active at once", () => {
  it("Fingerprint of the new key not computed", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith(KEY));
    await vi.waitFor(() => expect(store.activeRecoveryKey?.id).toBe(KEY.id));

    vi.mocked(getPublicKeyFingerprint).mockRejectedValueOnce(new Error("no digest"));
    store.setFilesSettings(settingsWith(OTHER_KEY));

    expect(store.activeRecoveryKey).toBeNull();
    await new Promise((done) => setTimeout(done, 0));
    expect(store.activeRecoveryKey).toBeNull();
  });

  it("keeps the same key active when its id comes in another case", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith(KEY));
    await vi.waitFor(() => expect(store.activeRecoveryKey?.id).toBe(KEY.id));
    const seen: unknown[] = [];
    const stop = autorun(() => seen.push(store.activeRecoveryKey));

    store.setFilesSettings(settingsWith({ ...KEY, id: KEY.id.toUpperCase() }));

    stop();
    expect(seen.every((key) => key !== null)).toBe(true);
  });

  it("reads the recovery key of the settings again on request", async () => {
    const store = createStore();
    getSettingsFiles.mockResolvedValueOnce(settingsWith(OTHER_KEY));

    await store.refreshRecoveryKey();

    expect(store.recoveryKey).toEqual(OTHER_KEY);
    getSettingsFiles.mockRejectedValueOnce(new Error("Network Error"));
    await expect(store.refreshRecoveryKey()).resolves.toBeUndefined();
    expect(store.recoveryKey).toEqual(OTHER_KEY);
  });
});

describe("The tab shows the fingerprint and the recovery administrators", () => {
  it("A change of the list is announced", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith(KEY));
    getSettingsFiles.mockResolvedValueOnce(
      settingsWith({ ...KEY, isRecoveryAdmin: true }),
    );

    const listener = vi
      .mocked(SocketHelper!.on)
      .mock.calls.find(([name]) => String(name) === "s:change-recovery-key-admins")?.[1] as
      | (() => void)
      | undefined;
    listener?.();

    await vi.waitFor(() => expect(store.recoveryKey?.isRecoveryAdmin).toBe(true));
    expect(getSettingsFiles).toHaveBeenCalledTimes(1);
  });
});

describe("The files settings say whether the caller is a recovery administrator", () => {
  const listenerOf = (event: string) =>
    vi
      .mocked(SocketHelper!.on)
      .mock.calls.find(([name]) => String(name) === event)?.[1] as unknown as (
      data?: object,
    ) => void;
  const marked = { privateRoomLinks: true, isRecoveryAdmin: true } as TFilesSettings;

  it("Listed administrator without a recovery key", () => {
    const store = createStore();
    store.setFilesSettings(marked);

    expect(store.isRecoveryAdmin).toBe(true);
    expect(store.recoveryKey).toBeUndefined();
  });

  it("sets the mark from the read the key event makes, on a portal without a key", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith());
    getSettingsFiles.mockResolvedValueOnce(marked);

    listenerOf("s:change-recovery-key")({});

    await vi.waitFor(() => expect(store.isRecoveryAdmin).toBe(true));
    expect(store.recoveryKey).toBeUndefined();
  });

  it("sets the mark from the read the list event makes, and drops it with the key", async () => {
    const store = createStore();
    store.setFilesSettings(settingsWith());
    getSettingsFiles.mockResolvedValueOnce(marked);

    listenerOf("s:change-recovery-key-admins")();
    await vi.waitFor(() => expect(store.isRecoveryAdmin).toBe(true));

    getSettingsFiles.mockResolvedValueOnce(settingsWith({ ...KEY, isRecoveryAdmin: true }));
    listenerOf("s:change-recovery-key-admins")();
    await vi.waitFor(() => expect(store.recoveryKey?.isRecoveryAdmin).toBe(true));
    expect(store.isRecoveryAdmin).toBeUndefined();
  });
});
