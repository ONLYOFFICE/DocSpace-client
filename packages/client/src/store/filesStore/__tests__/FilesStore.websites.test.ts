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

  const range = (from: number, count: number) =>
    Array.from({ length: count }, (_, i) => from + i);

  /**
   * The knowledge base on the server: its websites, then its files, by id.
   * `getFolder` answers with the items of the asked range as they are listed
   * at that moment, 100 at most, as the server does.
   */
  const serverBase = (websiteIds: number[], fileIds: number[]) => {
    const base = { websites: [...websiteIds], files: [...fileIds] };

    const getFolder = vi.spyOn(api.files, "getFolder").mockImplementation((async (
      _: unknown,
      request: { startIndex?: number | null; page: number; pageCount: number },
    ) => {
      // As the filter sends it: a start of 0 gives way to the page's own.
      const from = request.startIndex || request.page * request.pageCount;
      const to = from + Math.min(request.pageCount, 100);
      const all = [
        ...base.websites.map((id) => ({ website: id })),
        ...base.files.map((id) => ({ file: id })),
      ].slice(from, to) as { website?: number; file?: number }[];

      return {
        websites: all.flatMap((x) => (x.website ? [website(x.website)] : [])),
        folders: [],
        files: all.flatMap((x) => (x.file ? [file(x.file)] : [])),
        total: base.websites.length + base.files.length,
      };
    }) as never);

    return {
      getFolder,
      deleteWebsites: (...ids: number[]) => {
        base.websites = base.websites.filter((id) => !ids.includes(id));
      },
      requests: () =>
        getFolder.mock.calls.map(([, request]) => ({
          startIndex: request.startIndex,
          pageCount: request.pageCount,
        })),
    };
  };

  /** A store that has loaded the first `loaded` items of the base. */
  const openBase = (websiteIds: number[], fileIds: number[], loaded: number) => {
    const store = createTestFilesStore();
    const files = fileIds.slice(0, Math.max(loaded - websiteIds.length, 0));

    store.setWebsites(websiteIds.slice(0, loaded).map(website) as never);
    store.setFiles(files.map(file) as never);

    const filter = store.filter.clone();
    filter.total = websiteIds.length + fileIds.length;
    filter.pageCount = 100;
    store.setFilter(filter);

    return store;
  };

  const fileIds = (store: ReturnType<typeof createTestFilesStore>) =>
    store.files.map((f) => f.id);

  it("reads the items the server moved up into the loaded range", async () => {
    // 5 websites and 150 files, the first 100 of them loaded.
    const server = serverBase([1, 2, 3, 4, 5], range(100, 150));
    const store = openBase([1, 2, 3, 4, 5], range(100, 150), 100);

    server.deleteWebsites(3);
    store.removeWebsites([3]);
    await vi.waitFor(() => expect(store.files).toHaveLength(96));

    // 4 websites and 95 files are loaded: the last of them, to tell that the
    // list is the server's, and the one item after it.
    expect(server.requests()).toEqual([{ startIndex: 98, pageCount: 2 }]);
    expect(fileIds(store)).toEqual(range(100, 96));
    expect(store.filter.total).toBe(154);
    // The filter the list pages by keeps its own page size.
    expect(store.filter.pageCount).toBe(100);
  });

  it("reads nothing when the list is loaded to its end", () => {
    const server = serverBase([2], []);
    const store = openBase([1, 2], [], 2);

    store.removeWebsites([1]);

    expect(server.getFolder).not.toHaveBeenCalled();
    expect(store.filter.total).toBe(1);
  });

  it("takes the total from the server when a website that is not loaded is deleted", async () => {
    vi.useFakeTimers();
    const server = serverBase([1, 2, 3], []);
    const store = openBase([1, 2, 3, 4], [], 2);

    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 4));
    await removeDeleted();
    await vi.waitFor(() => expect(store.filter.total).toBe(3));

    expect(server.requests()[0].startIndex).toBe(1);
    expect(store.websites.map((w) => w.id)).toEqual([1, 2, 3]);
    expect(store.hasMoreFiles).toBe(false);
  });

  it("reads nothing for a deleted website that is not listed when the list is loaded to its end", async () => {
    vi.useFakeTimers();
    const server = serverBase([1, 2], []);
    const store = openBase([1, 2], [], 2);

    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 4));
    await removeDeleted();

    expect(server.getFolder).not.toHaveBeenCalled();
    expect(store.filter.total).toBe(2);
  });

  it("removes the websites deleted one after another together, and reads the rest once", async () => {
    vi.useFakeTimers();
    const server = serverBase([1, 2, 3, 4, 5], range(100, 150));
    const store = openBase([1, 2, 3, 4, 5], range(100, 150), 100);

    // One event for each deleted website, as the server sends them.
    server.deleteWebsites(1, 3, 5);
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 1));
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 3));
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 5));

    // Nothing is read between the events: the server's list is still moving.
    expect(server.getFolder).not.toHaveBeenCalled();
    expect(store.websites).toHaveLength(5);

    await removeDeleted();
    await vi.waitFor(() => expect(store.files).toHaveLength(98));

    // 2 websites and 95 files are loaded: the last of them and the three
    // items after it.
    expect(server.requests()).toEqual([{ startIndex: 96, pageCount: 4 }]);
    expect(store.websites.map((w) => w.id)).toEqual([2, 4]);
    expect(fileIds(store)).toEqual(range(100, 98));
    expect(store.filter.total).toBe(152);
  });

  it("removes the deleted websites and reads the rest before the next page is asked for", async () => {
    vi.useFakeTimers();
    // 5 websites and 250 files, the first 100 of them loaded.
    const server = serverBase([1, 2, 3, 4, 5], range(100, 250));
    const store = openBase([1, 2, 3, 4, 5], range(100, 250), 100);

    server.deleteWebsites(2, 4);
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 2));
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 4));
    // The user scrolls to the end before the pause after the events is over.
    await store.fetchMoreFiles();

    // First the items that moved up, after 3 websites and 95 files.
    expect(server.requests()[0]).toEqual({ startIndex: 97, pageCount: 3 });
    expect(server.requests()).toHaveLength(2);
    expect(store.websites.map((w) => w.id)).toEqual([1, 3, 5]);
    // Every file of the first two pages is listed, none skipped.
    expect(fileIds(store)).toEqual(range(100, 197));

    // The pause ends: the websites are not removed or read a second time.
    await removeDeleted();
    expect(server.getFolder).toHaveBeenCalledTimes(2);
  });

  it("reads the list again when the server deleted more websites than were reported", async () => {
    vi.useFakeTimers();
    const server = serverBase([1, 2, 3, 4, 5], range(100, 250));
    const store = openBase([1, 2, 3, 4, 5], range(100, 250), 100);

    // The server deletes slowly: the second website is gone from its list
    // before the rows of the first are removed, and is reported later.
    server.deleteWebsites(1, 2);
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 1));
    await removeDeleted();
    await vi.waitFor(() => expect(fileIds(store)).toEqual(range(100, 97)));

    // The item after the last loaded one was not where the list expected it,
    // so the first hundred was read from its start: the website the server
    // no longer lists has left the list too.
    expect(server.requests()).toEqual([
      { startIndex: 98, pageCount: 2 },
      { startIndex: 0, pageCount: 100 },
    ]);
    expect(store.websites.map((w) => w.id)).toEqual([3, 4, 5]);

    // Its event comes after that and finds the list in place.
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 2));
    await removeDeleted();
    await store.fetchMoreFiles();

    expect(fileIds(store)).toEqual(range(100, 197));
  });

  it("finds the files a page skipped when the deletion is reported after it", async () => {
    vi.useFakeTimers();
    const server = serverBase([1, 2, 3, 4, 5], range(100, 250));
    const store = openBase([1, 2, 3, 4, 5], range(100, 250), 100);

    // Two websites are deleted, and the next page is asked for before any
    // event has come: it starts two items too far.
    server.deleteWebsites(1, 2);
    await store.fetchMoreFiles();
    expect(fileIds(store)).not.toContain(195);

    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 1));
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 2));
    await removeDeleted();
    await vi.waitFor(() => expect(fileIds(store)).toEqual(range(100, 197)));

    expect(store.websites.map((w) => w.id)).toEqual([3, 4, 5]);
  });

  it("reads the list again from its start when more than its first page is loaded", async () => {
    vi.useFakeTimers();
    const server = serverBase([1, 2, 3, 4, 5], range(100, 350));
    const store = openBase([1, 2, 3, 4, 5], range(100, 350), 100);

    // The second page is loaded, then the server deletes two websites and
    // reports one of them: the list is read again, two hundred items.
    await store.fetchMoreFiles();
    expect(store.filter.page).toBe(1);

    server.deleteWebsites(1, 2);
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 1));
    await removeDeleted();
    await vi.waitFor(() => expect(store.websites.map((w) => w.id)).toEqual([3, 4, 5]));

    // From the first item of the list, not from the page the list is on.
    expect(fileIds(store)).toEqual(range(100, 197));
    // The filter the list pages by stays on its page.
    expect(store.filter.page).toBe(1);
  });

  it("drops the rows the list no longer holds from the selection when it is read again", async () => {
    vi.useFakeTimers();
    const server = serverBase([1, 2, 3, 4, 5], range(100, 250));
    const store = openBase([1, 2, 3, 4, 5], range(100, 250), 100);

    const rows = store.filesList;
    const row = (id: string | number) => rows.find((r) => r.id === id)!;
    store.setSelection([row("website-2"), row("website-3"), row(100)]);
    store.setBufferSelection(row("website-2"));

    // The second website is gone from the server and not reported yet.
    server.deleteWebsites(1, 2);
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 1));
    await removeDeleted();
    await vi.waitFor(() => expect(store.websites.map((w) => w.id)).toEqual([3, 4, 5]));

    expect(store.selection.map((item) => item.id)).toEqual(["website-3", 100]);
    expect(store.bufferSelection).toBeNull();
  });

  it("shows the empty screen when the list read again holds nothing", async () => {
    vi.useFakeTimers();
    const server = serverBase([1, 2], []);
    const store = openBase([1, 2, 3], [], 2);
    store.setIsEmptyPage(false);

    // The last websites are gone from the server; one deletion is reported.
    server.deleteWebsites(1, 2);
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 1));
    await removeDeleted();
    await vi.waitFor(() => expect(store.websites).toHaveLength(0));

    expect(store.isEmptyPage).toBe(true);
  });

  it("puts no answer over the list when it was sorted anew meanwhile", async () => {
    vi.useFakeTimers();
    const server = serverBase([1, 2, 3, 4, 5], range(100, 150));
    const store = openBase([1, 2, 3, 4, 5], range(100, 150), 100);

    let answer: (value: unknown) => void = () => {};
    server.getFolder.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }) as never,
    );

    server.deleteWebsites(3);
    store.removeWebsites([3]);
    await vi.advanceTimersByTimeAsync(0);

    // The same folder, another order: the list the read was for is gone.
    const sorted = store.filter.clone();
    sorted.sortBy = "AZ";
    store.setFilter(sorted);
    store.setFiles([file(900)] as never);

    answer({ websites: [], folders: [], files: [file(194), file(195)], total: 154 });
    await vi.advanceTimersByTimeAsync(0);

    expect(fileIds(store)).toEqual([900]);
  });

  it("asks for no next page while the items that moved up cannot be read, and reads them first when they can", async () => {
    vi.useFakeTimers();
    const server = serverBase([1, 2, 3, 4, 5], range(100, 250));
    const store = openBase([1, 2, 3, 4, 5], range(100, 250), 100);

    server.deleteWebsites(2, 4);
    server.getFolder.mockRejectedValueOnce(new Error("offline"));
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 2));
    await wsModifyKnowledgeWebsiteImpl(store, event("delete", 4));
    await removeDeleted();

    // The read failed. The next scroll tries it again, and it fails again:
    // no page is asked for, the list stays on its first one.
    server.getFolder.mockRejectedValueOnce(new Error("offline"));
    await store.fetchMoreFiles();
    expect(store.filter.page).toBe(0);
    expect(fileIds(store)).toEqual(range(100, 95));

    // The server answers again: the items that moved up, then the page.
    await store.fetchMoreFiles();
    expect(store.filter.page).toBe(1);
    expect(fileIds(store)).toEqual(range(100, 197));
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

  it("reads the number again after a website is added: the socket's read may have counted it already", async () => {
    vi.useFakeTimers();
    const setWebsitesCount = vi.fn();
    const store = createTestFilesStore({
      selectedFolderStore: { changeWebsitesCount: vi.fn(), setWebsitesCount },
    });
    const getFolderInfo = vi
      .spyOn(api.files, "getFolderInfo")
      .mockResolvedValue({
        id: ROOM_ID,
        filesCount: 0,
        foldersCount: 0,
        websitesCount: 1,
      } as never);

    store.addWebsite(website(3) as never);
    await vi.advanceTimersByTimeAsync(1000);

    expect(getFolderInfo).toHaveBeenCalledTimes(1);
    expect(setWebsitesCount).toHaveBeenCalledWith(1);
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
