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

import { describe, it, expect } from "vitest";
import { runInAction } from "mobx";
import RoomsFilter from "@docspace/shared/api/rooms/filter";
import {
  FileStatus,
  FolderType,
  RoomSearchArea,
  RoomsType,
} from "@docspace/shared/enums";

import type { TFileViewAccessibility } from "@docspace/shared/api/files/types";

import { CONVERT_SIZE_LIMIT_BYTES } from "SRC_DIR/helpers/convertSizeLimit";

import { createTestFilesStore } from "./testHarness";
import type { TItem } from "../types";

describe("FilesStore.hasNew — characterization", () => {
  it("is true when any file/folder carries the IsNew status bit", () => {
    const store = createTestFilesStore();
    store.files = [{ id: 1, fileStatus: FileStatus.IsNew } as TItem] as never;
    expect(store.hasNew).toBe(true);
  });

  it("is false when nothing is new", () => {
    const store = createTestFilesStore();
    store.files = [{ id: 1, fileStatus: FileStatus.None } as TItem] as never;
    store.folders = [];
    expect(store.hasNew).toBe(false);
  });
});

describe("FilesStore.canCreate — characterization", () => {
  it("allows creation in personal and rooms roots", () => {
    for (const rootFolderType of [FolderType.USER, FolderType.Rooms]) {
      const store = createTestFilesStore({
        selectedFolderStore: { rootFolderType },
      });
      expect(store.canCreate).toBe(true);
    }
  });

  it("denies creation in a shared folder without editor access", () => {
    const store = createTestFilesStore({
      selectedFolderStore: {
        rootFolderType: FolderType.SHARE,
        access: 0,
        isRootFolder: false,
      },
    });
    expect(store.canCreate).toBe(false);
  });
});

describe("FilesStore.isFiltered — characterization", () => {
  it("is falsy for the default (unfiltered) view", () => {
    const store = createTestFilesStore();
    expect(store.isFiltered).toBeFalsy();
  });
});

describe("FilesStore.isFiltered — AI Workspace list type", () => {
  const aiStore = (search?: string) => {
    const store = createTestFilesStore({
      treeFoldersStore: { isAiSectionFolder: true },
    });
    const filter = search
      ? RoomsFilter.getFilter({ search } as Location)!
      : RoomsFilter.getDefault(undefined, RoomSearchArea.AiHub);
    runInAction(() => {
      store.roomsFilter = filter;
    });
    return store;
  };

  it("the agents list with its preset type is not filtered", () => {
    expect(aiStore().isFiltered).toBeFalsy();
  });

  it("the Skills and Knowledge lists are not filtered by their type", () => {
    expect(
      aiStore(`?searchArea=AiHub&type=${RoomsType.InstructionsRoom}`).isFiltered,
    ).toBeFalsy();
    expect(
      aiStore(`?searchArea=AiHub&type=${RoomsType.KnowledgeRoom}`).isFiltered,
    ).toBeFalsy();
  });

  it("a search in the list still counts as a filter", () => {
    const store = aiStore();
    runInAction(() => {
      store.roomsFilter.filterValue = "plan";
    });
    expect(store.isFiltered).toBeTruthy();
  });

  it("a room type still filters the Rooms list", () => {
    const store = createTestFilesStore({
      treeFoldersStore: { isRoomsFolder: true },
    });
    const filter = RoomsFilter.getDefault(undefined, RoomSearchArea.Active);
    filter.type = String(RoomsType.CustomRoom);
    runInAction(() => {
      store.roomsFilter = filter;
    });
    expect(store.isFiltered).toBeTruthy();
  });
});

describe("FilesStore.getFilesCount — regression", () => {
  // Regression for the fixed string-coercion bug: the count must add
  // this.folders.length (a number), not the folders array.
  it("returns the folder's foldersCount when the view is empty", () => {
    const store = createTestFilesStore({
      selectedFolderStore: { filesCount: 0, foldersCount: 5 },
    });
    store.files = [];
    store.folders = [];
    expect(store.getFilesCount()).toBe(5);
  });

  it("returns the loaded folders length when items are present", () => {
    const store = createTestFilesStore({
      selectedFolderStore: { filesCount: 0, foldersCount: 5 },
    });
    store.files = [];
    store.folders = [{ id: 1 } as TItem, { id: 2 } as TItem] as never;
    expect(store.getFilesCount()).toBe(2);
  });

  it("counts loaded folders even when only files contribute to the total", () => {
    const store = createTestFilesStore({
      selectedFolderStore: { filesCount: 3, foldersCount: 5 },
    });
    store.files = [{ id: 1 } as TItem] as never;
    store.folders = [];
    // filesCount(3) + folders.length(0) > 0 → folders.length (0)
    expect(store.getFilesCount()).toBe(0);
  });
});

describe("FilesStore.sortedFiles - convert size limit", () => {
  const convertible: TFileViewAccessibility = {
    CanConvert: true,
    CoAuhtoring: false,
    ImageView: false,
    MediaView: false,
    MustConvert: false,
    WebComment: false,
    WebCustomFilterEditing: false,
    WebEdit: false,
    WebRestrictedEditing: false,
    WebReview: false,
    WebView: true,
  };

  const docx = (id: number, pureContentLength: number): TItem => ({
    id,
    fileExst: ".docx",
    pureContentLength,
    viewAccessibility: convertible,
  });

  it("offers no conversion formats for a file over the limit", () => {
    const store = createTestFilesStore({
      filesSettingsStore: {
        isDiagram: () => false,
        isDocument: (ext: string) => ext === ".docx",
        isMasterFormExtension: () => false,
        isPresentation: () => false,
        isSpreadsheet: () => false,
      },
    });
    store.setSelection([
      docx(1, 1024 * 1024),
      docx(2, CONVERT_SIZE_LIMIT_BYTES + 1),
    ]);

    const { documents, other } = store.sortedFiles;

    expect(documents.map((item) => item.id)).toEqual([1]);
    expect(other.map((item) => item.id)).toEqual([2]);
  });
});

describe("FilesStore header checkbox with websites of a knowledge base", () => {
  const website = (id: number) => ({
    id,
    url: `https://example.com/${id}`,
  });

  const setup = () => {
    const store = createTestFilesStore();
    store.files = [{ id: 1 } as TItem, { id: 2 } as TItem] as never;
    store.folders = [];
    store.setWebsites([website(1), website(2)] as never);
    return store;
  };

  it("is checked when every row is selected, the websites among them", () => {
    const store = setup();
    store.setSelection(store.filesList as never);

    expect(store.filesList).toHaveLength(4);
    expect(store.isHeaderChecked).toBe(true);
    expect(store.isHeaderIndeterminate).toBe(false);
  });

  it("is indeterminate when as many rows as there are files are selected", () => {
    const store = setup();
    // Two rows of four: the two websites, which come first.
    store.setSelection(store.filesList.slice(0, 2) as never);

    expect(store.isHeaderChecked).toBe(false);
    expect(store.isHeaderIndeterminate).toBe(true);
  });
});
