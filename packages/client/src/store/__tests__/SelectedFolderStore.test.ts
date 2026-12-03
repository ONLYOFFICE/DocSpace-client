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

vi.mock("@onlyoffice/apps-ui-kit/utils/socket", () => ({
  default: {
    emit: vi.fn(),
    socketSubscribers: new Set<string>(),
  },
  SocketCommands: {
    Subscribe: "subscribe",
    Unsubscribe: "unsubscribe",
  },
}));

vi.mock("../../helpers/utils", () => ({
  setDocumentTitle: vi.fn(),
}));

import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import { FolderType, RoomsType } from "@docspace/shared/enums";

import { TagChangeType } from "@docspace/shared/components/tag-management/TagManagement.types";

import SelectedFolderStore from "../SelectedFolderStore";

const createStore = () =>
  new SelectedFolderStore({} as unknown as SettingsStore);

describe("SelectedFolderStore.toDefault", () => {
  // Regression: leaving a private room (Home unmount calls
  // setSelectedFolder(null)) must not keep `private: true` around —
  // a stale flag re-triggered the passphrase prompt on unrelated
  // pages such as the user profile.
  it("resets the private flag", () => {
    const store = createStore();

    store.setSelectedFolder({
      id: 42,
      title: "Private room",
      private: true,
      isRoom: true,
    });
    expect(store.private).toBe(true);

    store.setSelectedFolder(null);

    expect(store.private).toBe(false);
    expect(store.id).toBe(0);
  });

  it("does not inherit private from a previous room when the next folder omits it", () => {
    const store = createStore();

    store.setSelectedFolder({
      id: 42,
      title: "Private room",
      private: true,
      isRoom: true,
    });

    store.setSelectedFolder({
      id: 7,
      title: "My documents",
    });

    expect(store.private).toBe(false);
  });
});

// Regression: an upload raised the room's file count both on upload finish
// and on the socket "create" event, so one uploaded file counted as two.
describe("SelectedFolderStore.countFileCreated", () => {
  it("counts a file reported by both the upload and the socket once", () => {
    const store = createStore();

    store.setSelectedFolder({ id: 42, title: "Room", filesCount: 36 });

    store.countFileCreated(100);
    store.countFileCreated(100);

    expect(store.filesCount).toBe(37);

    store.countFileCreated(101);

    expect(store.filesCount).toBe(38);
  });

  it("counts a file again when it comes back after being deleted", () => {
    const store = createStore();

    store.setSelectedFolder({ id: 42, title: "Room", filesCount: 36 });

    store.countFileCreated(100);
    store.countFileDeleted(100);
    // restored from the trash with the same id
    store.countFileCreated(100);

    expect(store.filesCount).toBe(37);
  });

  it("counts the same id again after the folder is loaded anew", () => {
    const store = createStore();

    store.setSelectedFolder({ id: 42, title: "Room", filesCount: 36 });
    store.countFileCreated(100);

    store.setSelectedFolder({ id: 7, title: "Other", filesCount: 3 });
    store.countFileCreated(100);

    expect(store.filesCount).toBe(4);
  });
});

describe("SelectedFolderStore.isRoomStorageQuotaExceeded", () => {
  const openRoom = (store: SelectedFolderStore, extra: object) =>
    store.setSelectedFolder({
      id: 42,
      title: "Box",
      isRoom: true,
      rootFolderType: FolderType.Rooms,
      navigationPath: [],
      ...extra,
    });

  it("is true for a room that reached its quota", () => {
    const store = createStore();

    openRoom(store, { quotaLimit: 1024, usedSpace: 1024 });

    expect(store.isRoomStorageQuotaExceeded).toBe(true);
  });

  // Regression: third-party rooms have no quota — the backend reports
  // quotaLimit/usedSpace as 0, which read as "0 >= 0" and showed a
  // "Room storage limit exceeded (0 Bytes/0 Bytes)" warning.
  it("is false for a room connected to third-party storage", () => {
    const store = createStore();

    openRoom(store, {
      quotaLimit: 0,
      usedSpace: 0,
      providerKey: "Box",
    });

    expect(store.isRoomStorageQuotaExceeded).toBe(false);
  });

  it("is false for a folder inside a third-party room", () => {
    const store = createStore();

    store.setSelectedFolder({
      id: 43,
      title: "Subfolder",
      rootFolderType: FolderType.Rooms,
      providerItem: true,
      navigationPath: [
        {
          id: 42,
          title: "Box",
          isRoom: true,
          isRootRoom: false,
          quotaLimit: 0,
          usedSpace: 0,
        },
        { id: 1, title: "Rooms", isRoom: false, isRootRoom: true },
      ],
    });

    expect(store.isRoomStorageQuotaExceeded).toBe(false);
  });

  // A skill set and a knowledge base have a quota as a room does (the AI
  // Chat quota setting), and the warning names them.
  it("is true for a knowledge base that reached its quota, and names it", () => {
    const store = createStore();

    openRoom(store, {
      rootFolderType: FolderType.AiHub,
      roomType: RoomsType.KnowledgeRoom,
      quotaLimit: 1024,
      usedSpace: 2048,
    });

    expect(store.aiHubRoomKind).toBe("knowledgeBase");
    expect(store.isRoomStorageQuotaExceeded).toBe(true);
  });

  it("names a skill set from a folder inside it", () => {
    const store = createStore();

    store.setSelectedFolder({
      id: 43,
      title: "Subfolder",
      rootFolderType: FolderType.AiHub,
      parentRoomType: FolderType.InstructionsRoom,
      navigationPath: [
        {
          id: 42,
          title: "Skills",
          isRoom: true,
          isRootRoom: false,
          quotaLimit: 10,
          usedSpace: 10,
        },
        { id: 1, title: "AI", isRoom: false, isRootRoom: true },
      ],
    });

    expect(store.aiHubRoomKind).toBe("skillSet");
    expect(store.isRoomStorageQuotaExceeded).toBe(true);
  });

  it("is true for an agent that reached its quota, and names it", () => {
    const store = createStore();

    openRoom(store, {
      rootFolderType: FolderType.AiHub,
      roomType: RoomsType.AiProjectRoom,
      quotaLimit: 1024,
      usedSpace: 2048,
    });

    expect(store.aiHubRoomKind).toBe("agent");
    expect(store.isRoomStorageQuotaExceeded).toBe(true);
  });

  it("names no AI room outside the AI section", () => {
    const store = createStore();

    openRoom(store, { roomType: RoomsType.CustomRoom });

    expect(store.aiHubRoomKind).toBeNull();
  });
});

// The room the user is standing in keeps its own copy of the tags, beside the
// one in the rooms list, so a change has to reach both.
describe("SelectedFolderStore.applyTagChange", () => {
  it("binds a tag sent for this room", () => {
    const store = createStore();

    store.id = 42;
    store.tags = ["alpha"];

    store.applyTagChange({
      type: TagChangeType.Bound,
      roomId: 42,
      label: "beta",
    });

    // A tag just bound leads the room's list.
    expect(store.tags).toEqual(["beta", "alpha"]);
  });

  it("ignores a change sent for another room", () => {
    const store = createStore();

    store.id = 42;
    store.tags = ["alpha"];

    store.applyTagChange({
      type: TagChangeType.Unbound,
      roomId: 7,
      label: "alpha",
    });

    expect(store.tags).toEqual(["alpha"]);
  });

  it("follows a rename and a removal, which name no room", () => {
    const store = createStore();

    store.id = 42;
    store.tags = ["alpha", "beta"];

    store.applyTagChange({
      type: TagChangeType.Renamed,
      oldLabel: "alpha",
      newLabel: "gamma",
    });

    expect(store.tags).toEqual(["gamma", "beta"]);

    store.applyTagChange({ type: TagChangeType.Removed, label: "beta" });

    expect(store.tags).toEqual(["gamma"]);
  });
});
