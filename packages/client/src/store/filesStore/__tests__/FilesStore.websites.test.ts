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

vi.mock("@docspace/shared/api/rooms", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getKnowledgeWebsites: vi.fn(),
}));

import api from "@docspace/shared/api";
import { getKnowledgeWebsites } from "@docspace/shared/api/rooms";
import { VectorizationStatus } from "@docspace/shared/enums";

import { createTestFilesStore } from "./testHarness";
import { wsModifyKnowledgeWebsiteImpl } from "../knowledgeWebsites.helpers";
import type { TItem } from "../types";

const ROOM_ID = 1; // the harness opens folder 1

// As the server sends it: the ids alone.
const event = (cmd: "create" | "delete", id: number, roomId = ROOM_ID) => ({
  cmd,
  id,
  roomId,
});

const website = (id: number) => ({
  id,
  url: `https://example.com/${id}`,
  created: "2026-12-16T10:00:00.0000000Z",
  createdBy: { id: "other", displayName: "Other member", hasAvatar: false },
});

const mockWebsites = (...ids: number[]) =>
  vi.mocked(getKnowledgeWebsites).mockResolvedValue(ids.map(website) as never);

/** Leaves the read pending until the returned function is called. */
const holdWebsites = (...ids: number[]) => {
  let resolve: (websites: unknown) => void = () => {};
  vi.mocked(getKnowledgeWebsites).mockReturnValue(
    new Promise((r) => {
      resolve = r;
    }) as never,
  );
  return () => resolve(ids.map(website));
};

/** The rows of the websites reported deleted are removed a second later. */
const removeDeleted = () => vi.advanceTimersByTimeAsync(1000);

describe("wsModifyKnowledgeWebsiteImpl", () => {
  beforeEach(() => {
    vi.mocked(getKnowledgeWebsites).mockReset();
  });

  afterEach(() => vi.useRealTimers());

  it("reads an added website by its id and adds its row with who added it", async () => {
    mockWebsites(8, 7);
    const store = createTestFilesStore();

    await wsModifyKnowledgeWebsiteImpl(store, event("create", 7));

    expect(getKnowledgeWebsites).toHaveBeenCalledWith(ROOM_ID);
    expect(store.websites.map((w) => w.id)).toEqual([7]);
    expect(store.filesList[0].createdBy?.displayName).toBe("Other member");
  });

  it("adds no row when the websites cannot be read or no longer hold it", async () => {
    const store = createTestFilesStore();

    vi.mocked(getKnowledgeWebsites).mockRejectedValue(new Error("forbidden"));
    await wsModifyKnowledgeWebsiteImpl(store, event("create", 7));
    mockWebsites(8);
    await wsModifyKnowledgeWebsiteImpl(store, event("create", 7));

    expect(getKnowledgeWebsites).toHaveBeenCalledTimes(2);
    expect(store.websites).toHaveLength(0);
  });

  it("adds no row for a website deleted while it was being read", async () => {
    const release = holdWebsites(7);
    const store = createTestFilesStore();

    const added = wsModifyKnowledgeWebsiteImpl(store, event("create", 7));
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 7));
    release();
    await added;

    expect(store.websites).toHaveLength(0);
  });

  it("reads once for an event that comes twice", async () => {
    const release = holdWebsites(7);
    const store = createTestFilesStore();

    const first = wsModifyKnowledgeWebsiteImpl(store, event("create", 7));
    const second = wsModifyKnowledgeWebsiteImpl(store, event("create", 7));
    release();
    await Promise.all([first, second]);

    expect(getKnowledgeWebsites).toHaveBeenCalledTimes(1);
    expect(store.websites).toHaveLength(1);
  });

  it("reads nothing for another room or for a website already listed", async () => {
    const store = createTestFilesStore();
    store.setWebsites([website(7)] as never);

    await wsModifyKnowledgeWebsiteImpl(store, event("create", 8, 999));
    await wsModifyKnowledgeWebsiteImpl(store, event("create", 7));

    expect(getKnowledgeWebsites).not.toHaveBeenCalled();
    expect(store.websites).toHaveLength(1);
  });

  it("removes the row of a deleted website", async () => {
    vi.useFakeTimers();
    const store = createTestFilesStore();
    store.setWebsites([website(7), website(8)] as never);

    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 7));
    await removeDeleted();

    expect(store.websites.map((w) => w.id)).toEqual([8]);
  });

  it("shows the end of an indexing on the row, and indexing again after a failure", async () => {
    const store = createTestFilesStore({
      selectedFolderStore: { security: { Create: true, CreateWebsite: true } },
    });
    store.setWebsites([website(7), website(8)] as never);

    await wsModifyKnowledgeWebsiteImpl(store, {
      cmd: "update",
      id: 7,
      roomId: ROOM_ID,
      vectorizationStatus: VectorizationStatus.Failed,
    });

    const [failed, other] = store.websiteItems;
    expect(failed.vectorizationStatus).toBe(VectorizationStatus.Failed);
    expect(failed.security?.Vectorization).toBe(true);
    expect(failed.contextOptions).toContain("vectorization");
    expect(other.vectorizationStatus).toBeUndefined();
    expect(getKnowledgeWebsites).not.toHaveBeenCalled();
  });

  it("offers no indexing again after a failure while web search is off", async () => {
    const store = createTestFilesStore({
      selectedFolderStore: {
        security: { Create: true, CreateWebsite: false },
      },
    });
    store.setWebsites([website(7)] as never);

    await wsModifyKnowledgeWebsiteImpl(store, {
      cmd: "update",
      id: 7,
      roomId: ROOM_ID,
      vectorizationStatus: VectorizationStatus.Failed,
    });

    expect(store.websiteItems[0].security?.Vectorization).toBe(false);
  });

  it("shows the title an update brings, and keeps it when the next one has none", async () => {
    const store = createTestFilesStore();
    store.setWebsites([
      { ...website(7), title: website(7).url },
      website(8),
    ] as never);
    const update = {
      cmd: "update" as const,
      id: 7,
      roomId: ROOM_ID,
      vectorizationStatus: VectorizationStatus.Completed,
    };

    expect(store.websiteItems[0].title).toBe("example.com/7");

    await wsModifyKnowledgeWebsiteImpl(store, {
      ...update,
      title: "Help Center",
    });
    expect(store.websiteItems[0].title).toBe("Help Center");
    expect(store.websiteItems[0].url).toBe("https://example.com/7");

    await wsModifyKnowledgeWebsiteImpl(store, update);
    expect(store.websiteItems[0].title).toBe("Help Center");
    expect(store.websiteItems[1].title).toBe("example.com/8");
  });

  it("leaves the row where it is when its new title sorts elsewhere", async () => {
    const store = createTestFilesStore();
    const filter = store.filter.clone();
    filter.sortBy = "AZ";
    filter.sortOrder = "ascending";
    store.setFilter(filter);
    store.setWebsites([website(7), website(8)] as never);

    await wsModifyKnowledgeWebsiteImpl(store, {
      cmd: "update",
      id: 7,
      roomId: ROOM_ID,
      vectorizationStatus: VectorizationStatus.Completed,
      title: "Zebra",
    });

    expect(store.websiteItems.map((item) => item.title)).toEqual([
      "Zebra",
      "example.com/8",
    ]);
  });

  it("refreshes the updated website in the selection and leaves the others", async () => {
    const store = createTestFilesStore();
    store.setWebsites([website(7), website(8)] as never);
    store.setSelection([...store.websiteItems]);
    store.setBufferSelection(store.websiteItems[0]);

    await wsModifyKnowledgeWebsiteImpl(store, {
      cmd: "update",
      id: 7,
      roomId: ROOM_ID,
      vectorizationStatus: VectorizationStatus.Completed,
      title: "Help Center",
    });

    expect(store.selection.map((item) => item.title)).toEqual([
      "Help Center",
      "example.com/8",
    ]);
    expect(store.selection[0].vectorizationStatus).toBe(
      VectorizationStatus.Completed,
    );
    expect(store.bufferSelection?.title).toBe("Help Center");
  });

  it("keeps the title while the website is indexed again", () => {
    const store = createTestFilesStore();
    store.setWebsites([{ ...website(7), title: "Help Center" }] as never);

    store.updateWebsiteVectorizationStatus(7, VectorizationStatus.InProgress);

    expect(store.websiteItems[0].title).toBe("Help Center");
  });

  it("changes no row for another room", async () => {
    const store = createTestFilesStore();
    store.setWebsites([website(7)] as never);

    await wsModifyKnowledgeWebsiteImpl(store, {
      cmd: "update",
      id: 7,
      roomId: 999,
      vectorizationStatus: VectorizationStatus.Failed,
    });

    expect(store.websites[0].vectorizationStatus).toBeUndefined();
  });
});

describe("FilesStore.sortedFiles with a website in the selection", () => {
  it("leaves the website out of the Download as groups", () => {
    const no = () => false;
    const store = createTestFilesStore({
      filesSettingsStore: {
        isSpreadsheet: no,
        isPresentation: no,
        isMasterFormExtension: no,
        isDiagram: no,
        isDocument: () => true,
      },
    });
    store.setWebsites([{ id: 3, url: "https://example.com/3" }] as never);

    const website = store.filesList[0];
    const file = {
      id: 10,
      title: "Report",
      fileExst: ".docx",
      viewAccessibility: { CanConvert: true },
    } as unknown as TItem;

    expect(website.isWebsite).toBe(true);
    store.setSelection([website, file] as never);

    const groups = store.sortedFiles;
    const all = Object.values(groups).flat() as TItem[];

    expect(all.map((item) => item.id)).toEqual([10]);
    expect(groups.other).toHaveLength(0);
  });
});

describe("FilesStore.removeWebsites on a list not loaded to its end", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const file = (id: number) => ({
    id,
    title: `f${id}`,
    fileExst: ".docx",
    security: {},
    viewAccessibility: {},
  });

  it("reads the items the server moved up into the loaded range", async () => {
    const store = createTestFilesStore();
    // 5 websites and 150 files, the first 100 of them loaded.
    store.setWebsites([1, 2, 3, 4, 5].map(website) as never);
    store.setFiles(Array.from({ length: 95 }, (_, i) => file(100 + i)) as never);
    const filter = store.filter.clone();
    filter.total = 155;
    filter.pageCount = 100;
    store.setFilter(filter);

    const getFolder = vi.spyOn(api.files, "getFolder").mockResolvedValue({
      files: [file(195)],
      folders: [],
      websites: [],
      total: 154,
    } as never);

    store.removeWebsites([3]);
    await vi.waitFor(() => expect(store.files).toHaveLength(96));

    const [, requestFilter] = getFolder.mock.calls[0];
    // 4 websites and 95 files are loaded: the one item after them.
    expect(requestFilter.startIndex).toBe(99);
    expect(requestFilter.pageCount).toBe(1);
    expect(store.files.at(-1)?.id).toBe(195);
    expect(store.filter.total).toBe(154);
    // The filter the list pages by keeps its own page size.
    expect(store.filter.pageCount).toBe(100);
  });

  it("reads nothing when the list is loaded to its end", () => {
    const store = createTestFilesStore();
    store.setWebsites([1, 2].map(website) as never);
    const filter = store.filter.clone();
    filter.total = 2;
    store.setFilter(filter);
    const getFolder = vi.spyOn(api.files, "getFolder");

    store.removeWebsites([1]);

    expect(getFolder).not.toHaveBeenCalled();
    expect(store.filter.total).toBe(1);
  });

  it("takes the total from the server when a website that is not loaded is deleted", async () => {
    vi.useFakeTimers();
    const store = createTestFilesStore();
    store.setWebsites([1, 2].map(website) as never);
    const filter = store.filter.clone();
    filter.total = 4;
    store.setFilter(filter);
    const getFolder = vi.spyOn(api.files, "getFolder").mockResolvedValue({
      files: [],
      folders: [],
      websites: [website(3)],
      total: 3,
    } as never);

    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 4));
    await removeDeleted();
    await vi.waitFor(() => expect(store.filter.total).toBe(3));

    const [, requestFilter] = getFolder.mock.calls[0];
    expect(requestFilter.startIndex).toBe(2);
    expect(requestFilter.pageCount).toBe(1);
    expect(store.websites.map((w) => w.id)).toEqual([1, 2, 3]);
    expect(store.hasMoreFiles).toBe(false);
  });

  it("reads nothing for a deleted website that is not listed when the list is loaded to its end", async () => {
    vi.useFakeTimers();
    const store = createTestFilesStore();
    store.setWebsites([1, 2].map(website) as never);
    const filter = store.filter.clone();
    filter.total = 2;
    store.setFilter(filter);
    const getFolder = vi.spyOn(api.files, "getFolder");

    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 4));
    await removeDeleted();

    expect(getFolder).not.toHaveBeenCalled();
    expect(store.filter.total).toBe(2);
  });

  it("removes the websites deleted one after another together, and reads the rest once", async () => {
    vi.useFakeTimers();
    const store = createTestFilesStore();
    // 5 websites and 150 files, the first 100 of them loaded.
    store.setWebsites([1, 2, 3, 4, 5].map(website) as never);
    store.setFiles(Array.from({ length: 95 }, (_, i) => file(100 + i)) as never);
    const filter = store.filter.clone();
    filter.total = 155;
    filter.pageCount = 100;
    store.setFilter(filter);

    const getFolder = vi.spyOn(api.files, "getFolder").mockResolvedValue({
      files: [file(195), file(196), file(197)],
      folders: [],
      websites: [],
      total: 152,
    } as never);

    // One event for each deleted website, as the server sends them.
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 1));
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 3));
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 5));

    // Nothing is read between the events: the server's list is still moving.
    expect(getFolder).not.toHaveBeenCalled();
    expect(store.websites).toHaveLength(5);

    await removeDeleted();
    await vi.waitFor(() => expect(store.files).toHaveLength(98));

    expect(getFolder).toHaveBeenCalledTimes(1);
    const [, requestFilter] = getFolder.mock.calls[0];
    // 2 websites and 95 files are loaded: the three items after them.
    expect(requestFilter.startIndex).toBe(97);
    expect(requestFilter.pageCount).toBe(3);
    expect(store.websites.map((w) => w.id)).toEqual([2, 4]);
    expect(store.filter.total).toBe(152);
  });

  it("removes the deleted websites and reads the rest before the next page is asked for", async () => {
    vi.useFakeTimers();
    const store = createTestFilesStore();
    // 5 websites and 250 files, the first 100 of them loaded.
    store.setWebsites([1, 2, 3, 4, 5].map(website) as never);
    store.setFiles(Array.from({ length: 95 }, (_, i) => file(100 + i)) as never);
    const filter = store.filter.clone();
    filter.total = 255;
    filter.pageCount = 100;
    store.setFilter(filter);

    // The server's list after two websites are deleted: 3 websites, then
    // the files 100 to 349.
    const getFolder = vi
      .spyOn(api.files, "getFolder")
      .mockImplementation((async (
        _: unknown,
        request: { startIndex?: number; page: number; pageCount: number },
      ) => {
        const from = request.startIndex ?? request.page * request.pageCount;
        const files = Array.from({ length: request.pageCount }, (_v, i) =>
          file(100 + from - 3 + i),
        ).filter((f) => f.id < 350);

        return { files, folders: [], websites: [], total: 253 };
      }) as never);

    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 2));
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 4));
    // The user scrolls to the end before the pause after the events is over.
    await store.fetchMoreFiles();

    const requests = getFolder.mock.calls.map(([, request]) => request);
    // First the two items that moved up, after 3 websites and 95 files.
    expect(requests[0].startIndex).toBe(98);
    expect(requests[0].pageCount).toBe(2);
    expect(requests[1].page).toBe(1);
    expect(store.websites.map((w) => w.id)).toEqual([1, 3, 5]);

    // Every file of the first two pages is listed, none skipped.
    const ids = store.files.map((f) => f.id);
    expect(ids).toEqual(Array.from({ length: 197 }, (_, i) => 100 + i));

    // The pause ends: the websites are not removed or read a second time.
    await removeDeleted();
    expect(getFolder).toHaveBeenCalledTimes(2);
  });

  it("removes no row of the room that is open now for a website deleted in the one left", async () => {
    vi.useFakeTimers();
    const store = createTestFilesStore();
    store.setWebsites([website(7)] as never);

    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 7));
    (store.selectedFolderStore as { id: number }).id = 99;
    await removeDeleted();

    expect(store.websites.map((w) => w.id)).toEqual([7]);
  });
});

describe("FilesStore.addWebsite", () => {
  const at = (id: number, url: string) => ({
    ...website(id),
    url,
  });

  it("puts a website without a title in its place by address under Name ascending", () => {
    const store = createTestFilesStore();
    const filter = store.filter.clone();
    filter.sortBy = "AZ";
    filter.sortOrder = "ascending";
    filter.total = 2;
    store.setFilter(filter);
    store.setWebsites([at(1, "https://a.com/"), at(2, "https://c.com/")] as never);

    store.addWebsite(at(3, "https://b.com/") as never);

    expect(store.websites.map((w) => w.id)).toEqual([1, 3, 2]);
    expect(store.filter.total).toBe(3);
  });

  it("puts the newest website first while the order is descending by date", () => {
    const store = createTestFilesStore();
    const filter = store.filter.clone();
    filter.sortBy = "DateAndTime";
    filter.sortOrder = "descending";
    filter.total = 2;
    store.setFilter(filter);
    store.setWebsites([website(2), website(1)] as never);

    store.addWebsite(website(3) as never);

    expect(store.websites.map((w) => w.id)).toEqual([3, 2, 1]);
  });

  it("leaves a website that goes past the loaded ones to its page", () => {
    const store = createTestFilesStore();
    const filter = store.filter.clone();
    filter.sortBy = "DateAndTime";
    filter.sortOrder = "ascending";
    filter.total = 10; // more websites to come, no file loaded yet
    store.setFilter(filter);
    store.setWebsites([website(1), website(2)] as never);

    store.addWebsite(website(3) as never);

    expect(store.websites.map((w) => w.id)).toEqual([1, 2]);
    expect(store.filter.total).toBe(11);
  });

  it("counts a website past the loaded ones once when the socket reports it too", async () => {
    mockWebsites(3);
    const store = createTestFilesStore();
    const filter = store.filter.clone();
    filter.sortBy = "DateAndTime";
    filter.sortOrder = "ascending";
    filter.total = 10;
    store.setFilter(filter);
    store.setWebsites([website(1), website(2)] as never);

    store.addWebsite(website(3) as never);
    await wsModifyKnowledgeWebsiteImpl(store, event("create", 3));

    expect(store.websites.map((w) => w.id)).toEqual([1, 2]);
    expect(store.filter.total).toBe(11);
  });

  it("counts the added website in the Details, once", async () => {
    mockWebsites(3);
    const changeWebsitesCount = vi.fn();
    const store = createTestFilesStore({
      selectedFolderStore: { changeWebsitesCount },
    });

    store.addWebsite(website(3) as never);
    store.addWebsite(website(3) as never);
    await wsModifyKnowledgeWebsiteImpl(store, event("create", 3));

    expect(changeWebsitesCount).toHaveBeenCalledTimes(1);
    expect(changeWebsitesCount).toHaveBeenCalledWith(1);
  });
});

describe("The number of websites in the Details", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("drops by the deleted websites that were listed", () => {
    const changeWebsitesCount = vi.fn();
    const store = createTestFilesStore({
      selectedFolderStore: { changeWebsitesCount },
    });
    store.setWebsites([1, 2, 3].map(website) as never);

    store.removeWebsites([1, 3, 9]);

    expect(changeWebsitesCount).toHaveBeenCalledWith(-2);
  });

  it("is read again when a website outside the list is added or deleted", async () => {
    vi.useFakeTimers();
    const changeWebsitesCount = vi.fn();
    const setWebsitesCount = vi.fn();
    const store = createTestFilesStore({
      selectedFolderStore: { changeWebsitesCount, setWebsitesCount },
    });
    store.setWebsites([1, 2].map(website) as never);
    const getFolderInfo = vi
      .spyOn(api.files, "getFolderInfo")
      .mockResolvedValue({
        id: ROOM_ID,
        filesCount: 0,
        foldersCount: 0,
        websitesCount: 2,
      } as never);

    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 4));
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 5, 99));
    await vi.advanceTimersByTimeAsync(1000);

    expect(getFolderInfo).toHaveBeenCalledTimes(1);
    expect(setWebsitesCount).toHaveBeenCalledWith(2);
    expect(changeWebsitesCount).not.toHaveBeenCalled();
  });
});
