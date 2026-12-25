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

import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ApplyFilterOption,
  FilterLocation,
  FilterType,
  FolderType,
} from "../../enums";
import type { TSdkRequestOptions } from "../sdk";
import { describeRequest } from "../__tests__/describeRequest";

const reply = () => ({
  current: {},
  files: [],
  folders: [],
  items: [],
  editorConfig: {},
});

const request = vi.fn(
  async (
    ..._args: [TSdkRequestOptions, boolean?, boolean?]
  ): Promise<unknown> => reply(),
);

vi.mock("../client", () => ({
  request: (...args: [TSdkRequestOptions, boolean?, boolean?]) =>
    request(...args),
}));

import * as files from ".";
import FilesFilter from "./filter";

const { signal } = new AbortController();

const fullFilter = () => {
  const filter = FilesFilter.getDefault();

  filter.page = 2;
  filter.pageCount = 50;
  filter.sortBy = "AZ";
  filter.sortOrder = "ascending";
  filter.filterType = FilterType.DocumentsOnly;
  filter.withSubfolders = true;
  filter.search = " a&b ";
  filter.roomId = 9;
  filter.authorType = "user_u1";
  filter.searchInContent = true;
  filter.excludeSubject = true;
  filter.applyFilterOption = ApplyFilterOption.Files;
  filter.extension = "docx";
  filter.searchArea = 3;
  filter.location = FilterLocation.Link;
  filter.sharedBy = "u2";
  filter.parentId = 4;
  filter.folderType = [FolderType.CustomRoom, FolderType.EditingRoom];
  filter.metadataTemplateId = 6;
  filter.metadataFilters = [{ fieldId: 1, op: "eq", value: "ACME" }];

  return filter;
};

const groupFilter = () => {
  const filter = FilesFilter.getDefault();

  filter.authorType = "group_g1";

  return filter;
};

const cases: [string, () => unknown, object][] = [
  [
    "getFolderInfo",
    () => files.getFolderInfo(5),
    { route: "GET /files/folder/5" },
  ],
  [
    "getFolderInfo by a link",
    () => files.getFolderInfo("sbox-1-a", true, "key", signal),
    {
      route: "GET /files/folder/sbox-1-a",
      headers: { "Request-Token": "key" },
      skipRedirect: true,
      signal,
    },
  ],
  [
    "getFolderPath",
    () => files.getFolderPath(5),
    { route: "GET /files/folder/5/path" },
  ],
  [
    "getFolder",
    () => files.getFolder(5, FilesFilter.getDefault(), signal),
    {
      route: "GET /files/5",
      query: [
        "count=25",
        "sortBy=DateAndTime",
        "sortOrder=descending",
        "withSubFolders=false",
      ],
      skipRedirect: true,
      signal,
    },
  ],
  [
    "getFolder of a third-party storage by a link",
    () =>
      files.getFolder("sbox-1-a|b", FilesFilter.getDefault(), undefined, "key"),
    {
      route: "GET /files/sbox-1-a|b",
      query: [
        "count=25",
        "sortBy=DateAndTime",
        "sortOrder=descending",
        "withSubFolders=false",
      ],
      headers: { "Request-Token": "key" },
      skipRedirect: true,
    },
  ],
  [
    "getFolder with every filter",
    () => files.getFolder("@my", fullFilter()),
    {
      route: "GET /files/@my",
      query: [
        "applyFilterOption=Files",
        "count=50",
        "excludeSubject=true",
        "extension=docx",
        "filterType=3",
        "filterValue=a&b",
        "folderType=16",
        "folderType=19",
        "location=3",
        'metadataFilters=[{"fieldId":1,"op":"eq","value":"ACME"}]',
        "metadataTemplateId=6",
        "roomId=9",
        "searchArea=3",
        "sharedBy=u2",
        "sortBy=AZ",
        "sortOrder=ascending",
        "startIndex=100",
        "userIdOrGroupId=u1",
        "withSubFolders=true",
      ],
      skipRedirect: true,
    },
  ],
  [
    "getFolder of a group",
    () => files.getFolder(5, groupFilter()),
    {
      route: "GET /files/5",
      query: [
        "count=25",
        "sortBy=DateAndTime",
        "sortOrder=descending",
        "userIdOrGroupId=g1",
        "withSubFolders=false",
      ],
      skipRedirect: true,
    },
  ],
  [
    "getFoldersTree",
    () => {
      request.mockResolvedValue([]);
      return files.getFoldersTree();
    },
    { route: "GET /files/@root", query: ["count=1", "filterType=2"] },
  ],
  [
    "getPersonalFolderTree",
    () => files.getPersonalFolderTree(),
    { route: "GET /files/@my" },
  ],
  [
    "getTrashFolderList",
    () => files.getTrashFolderList(),
    { route: "GET /files/@trash" },
  ],
  [
    "createFolder",
    () => files.createFolder(5, "Folder"),
    { route: "POST /files/folder/5", body: { title: "Folder" } },
  ],
  [
    "startFolderLogReport",
    () => files.startFolderLogReport(5),
    { route: "POST /files/folder/5/log/report" },
  ],
  [
    "startFolderLogReport of a period",
    () =>
      files.startFolderLogReport(5, {
        from: "2026-01-01T00:00:00",
        to: "2026-02-01T00:00:00",
      }),
    {
      route: "POST /files/folder/5/log/report",
      query: ["from=2026-01-01T00:00:00", "to=2026-02-01T00:00:00"],
    },
  ],
  [
    "getFolderLogReportStatus",
    () => files.getFolderLogReportStatus(5),
    { route: "GET /files/folder/5/log/report" },
  ],
  [
    "renameFolder",
    () => files.renameFolder(5, "New"),
    { route: "PUT /files/folder/5", body: { title: "New" } },
  ],
  [
    "deleteFolder",
    () => files.deleteFolder(5, true, false),
    {
      route: "DELETE /files/folder/5",
      body: { deleteAfter: true, immediately: false },
    },
  ],
  [
    "getSubfolders",
    () => files.getSubfolders(5),
    { route: "GET /files/5/subfolders" },
  ],
  ["getNewFiles", () => files.getNewFiles(5), { route: "GET /files/5/news" }],
  [
    "getNewFolderFiles",
    () => files.getNewFolderFiles(5),
    { route: "GET /files/rooms/5/news" },
  ],
  [
    "changeIndex",
    () => files.changeIndex([{ order: "1", entryType: 2, entryId: 7 }]),
    {
      route: "PUT /files/order",
      body: { items: [{ order: 1, entryType: 2, entryId: 7 }] },
    },
  ],
  [
    "changeIndex with nested orders",
    () =>
      files.changeIndex([
        { order: "1.10", entryType: 2, entryId: 7 },
        { order: "1.2.3", entryType: 1, entryId: 8 },
      ]),
    {
      route: "PUT /files/order",
      body: {
        items: [
          { order: 10, entryType: 2, entryId: 7 },
          { order: 3, entryType: 1, entryId: 8 },
        ],
      },
    },
  ],
  [
    "reorderIndex",
    () => files.reorderIndex(5),
    { route: "PUT /files/rooms/5/reorder" },
  ],
  [
    "checkIsFileExist",
    () => files.checkIsFileExist(5, ["a.docx"]),
    {
      route: "POST /files/5/upload/check",
      body: { filesTitle: ["a.docx"] },
      skipRedirect: true,
    },
  ],
];

describe("folders API requests", () => {
  beforeEach(() => {
    request.mockReset();
    request.mockImplementation(async () => reply());
  });

  it.each(cases)("%s", async (_name, run, expected) => {
    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  });
});
