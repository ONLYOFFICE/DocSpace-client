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
import { FileType, FolderType, RoomsType } from "@docspace/shared/enums";

import { createTestFilesStore } from "./testHarness";
import type { TItem } from "../types";

const file = (id: number): TItem =>
  ({
    id,
    parentId: 10,
    title: `f${id}.docx`,
    fileExst: ".docx",
    fileType: FileType.Document,
    viewAccessibility: {},
    security: {},
  }) as unknown as TItem;

// wsModifyFolderDelete is one of the socket handlers wired in the constructor.
// The file branch marks the file for a debounced removal (tempActionFilesIds)
// and hides pagination — assert those observable effects.
describe("FilesStore.wsModifyFolderDelete — characterization", () => {
  it("queues a deleted file for removal and hides pagination", () => {
    const store = createTestFilesStore();
    store.files = [file(1), file(2)] as never;

    store.wsModifyFolderDelete({
      type: "file",
      id: 1,
      data: JSON.stringify({ folderId: 999 }),
    } as never);

    expect(store.tempActionFilesIds).toContain(1);
    expect(store.isHidePagination).toBe(true);
  });

  it("ignores a delete for an unknown file id", () => {
    const store = createTestFilesStore();
    store.files = [file(2)] as never;

    store.wsModifyFolderDelete({
      type: "file",
      id: 404,
      data: JSON.stringify({ folderId: 999 }),
    } as never);

    expect(store.tempActionFilesIds).not.toContain(404);
  });

  it("keeps a file that an own operation is moving into the open folder", () => {
    const store = createTestFilesStore();
    store.files = [file(1), file(2)] as never;
    store.selectedFolderStore.id = 4;
    store.activeFiles = [{ id: 1, destFolderId: 4 }];

    store.wsModifyFolderDelete({ type: "file", id: 1, data: "" } as never);

    expect(store.tempActionFilesIds).not.toContain(1);
  });

  it("drops a queued removal when another folder is open by then", () => {
    vi.useFakeTimers();
    const store = createTestFilesStore();
    store.files = [file(1), file(2)] as never;
    store.selectedFolderStore.id = 10;

    store.wsModifyFolderDelete({ type: "file", id: 1, data: "" } as never);
    store.selectedFolderStore.id = 4;
    vi.advanceTimersByTime(1000);

    expect(store.files.map((f) => f.id)).toEqual([1, 2]);
    expect(store.tempActionFilesIds).toEqual([]);
    vi.useRealTimers();
  });

  it("applies a queued removal in the same folder", () => {
    vi.useFakeTimers();
    const store = createTestFilesStore();
    store.files = [file(1), file(2)] as never;
    store.filter.total = 2;
    store.selectedFolderStore.id = 10;

    store.wsModifyFolderDelete({ type: "file", id: 1, data: "" } as never);
    vi.advanceTimersByTime(1000);

    expect(store.files.map((f) => f.id)).toEqual([2]);
    vi.useRealTimers();
  });

  it("removes an active file whose operation targets another folder", () => {
    const store = createTestFilesStore();
    store.files = [file(1), file(2)] as never;
    store.selectedFolderStore.id = 4;
    store.activeFiles = [{ id: 1, destFolderId: 7 }];

    store.wsModifyFolderDelete({ type: "file", id: 1, data: "" } as never);

    expect(store.tempActionFilesIds).toContain(1);
  });
});

describe("FilesStore.redirectToParent — a room of the AI section is removed", () => {
  it.each([
    ["an agent", RoomsType.AiProjectRoom],
    ["a skill set", RoomsType.InstructionsRoom],
    ["a knowledge base", RoomsType.KnowledgeRoom],
  ])("opens the list of %s's kind", (_, roomType) => {
    const navigate = vi.fn();
    (window as unknown as { DocSpace: unknown }).DocSpace = {
      navigate,
      location: { pathname: "/ai-rooms/12/filter", search: "?folder=12" },
    };

    createTestFilesStore().redirectToParent(
      { id: 12 } as never,
      [{ id: 1, roomType: null }, { id: 12, roomType }] as never,
      true,
      false,
      FolderType.AiHub,
    );

    const url = String(navigate.mock.calls[0][0]);
    expect(url.startsWith("/ai-rooms/filter?")).toBe(true);
    expect(new URLSearchParams(url.split("?")[1]).getAll("type")).toEqual([
      String(roomType),
    ]);
  });
});

describe("FilesStore.redirectToParent — Removed from an archived private room", () => {
  const ARCHIVE_ID = 2003;
  const ROOM_ID = 12;

  const removedFromArchivedRoomAt = (pathname: string, search: string) => {
    const navigate = vi.fn();
    (window as unknown as { DocSpace: unknown }).DocSpace = {
      navigate,
      location: { pathname, search },
    };

    createTestFilesStore().redirectToParent(
      { id: ROOM_ID } as never,
      [{ id: ARCHIVE_ID }, { id: ROOM_ID }] as never,
      true,
      false,
      FolderType.Archive,
    );

    return String(navigate.mock.calls[0][0]);
  };

  it.each([
    ["its active-form address", "/encrypted-rooms/12/filter"],
    ["its archive address", "/encrypted-rooms/archived/filter"],
  ])("opens Private → Archive from %s", (_, pathname) => {
    const url = removedFromArchivedRoomAt(pathname, `?folder=${ROOM_ID}`);

    expect(url.startsWith("/encrypted-rooms/archived/filter?")).toBe(true);
    expect(url).toContain("searchArea=Archive");
  });

  it("keeps an archived ordinary room's users in Rooms → Archive", () => {
    const url = removedFromArchivedRoomAt(
      "/rooms/archived/filter",
      `?folder=${ROOM_ID}`,
    );

    expect(url.startsWith("/rooms/archived/filter?")).toBe(true);
  });
});
