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
  ConflictResolveType,
  FolderType,
  FormFillingManageAction,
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

const { signal } = new AbortController();

const chunk = () => {
  const form = new FormData();
  form.append("file", new File(["a"], "a.docx"));

  return form;
};

const cases: [string, () => unknown, object][] = [
  [
    "openEdit",
    () => files.openEdit(7),
    { route: "GET /files/file/7/openedit" },
  ],
  [
    "openEdit with every parameter",
    () =>
      files.openEdit(7, 3, "doc", { "x-key": "1" }, "key", "embedded", "fill"),
    {
      route: "GET /files/file/7/openedit",
      query: [
        "doc=doc",
        "editorType=embedded",
        "fill=true",
        "share=key",
        "version=3",
      ],
      headers: { "x-key": "1" },
    },
  ],
  [
    "openEdit to view",
    () =>
      files.openEdit(
        "sbox-1-a",
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        "view",
      ),
    { route: "GET /files/file/sbox-1-a/openedit", query: ["view=true"] },
  ],
  [
    "getReferenceData",
    () =>
      files.getReferenceData({
        fileKey: "7",
        instanceId: "1",
        sourceFileId: 8,
        path: "a.xlsx",
        link: "",
      }),
    {
      route: "POST /files/file/referencedata",
      body: {
        fileKey: "7",
        instanceId: "1",
        sourceFileId: 8,
        path: "a.xlsx",
        link: "",
      },
    },
  ],
  [
    "createFile",
    () => files.createFile(5, "a.docx"),
    { route: "POST /files/5/file", body: { title: "a.docx" } },
  ],
  [
    "createFile from a form",
    () => files.createFile(5, "a.pdf", 1, "http://a", 2),
    {
      route: "POST /files/5/file",
      body: { title: "a.pdf", templateId: 1, formUrl: "http://a", formId: 2 },
    },
  ],
  [
    "getTemplateGalleryAvailable",
    () => files.getTemplateGalleryAvailable(),
    { route: "GET /files/templateGallery/available" },
  ],
  ["getFileInfo", () => files.getFileInfo(7), { route: "GET /files/file/7" }],
  [
    "getFileInfo by a link",
    () => files.getFileInfo(7, "key", true),
    {
      route: "GET /files/file/7",
      headers: { "Request-Token": "key" },
      skipRedirect: true,
    },
  ],
  [
    "updateFile",
    () => files.updateFile(7, "b.docx", 2),
    { route: "PUT /files/file/7", body: { title: "b.docx", lastVersion: 2 } },
  ],
  [
    "addFileToRecentlyViewed",
    () => files.addFileToRecentlyViewed(7),
    { route: "POST /files/file/7/recent", body: { fileId: 7 } },
  ],
  [
    "deleteFilesFromRecent",
    () => files.deleteFilesFromRecent([7]),
    { route: "DELETE /files/recent", body: { fileIds: [7] } },
  ],
  [
    "deleteFile",
    () => files.deleteFile(7, true, false),
    {
      route: "DELETE /files/file/7",
      body: {
        deleteAfter: true,
        immediately: false,
        returnSingleOperation: true,
      },
    },
  ],
  [
    "enableCustomFilter",
    () => files.enableCustomFilter(7, true),
    { route: "PUT /files/file/7/customfilter", body: { enabled: true } },
  ],
  [
    "lockFile",
    () => files.lockFile(7, true),
    {
      route: "PUT /files/file/7/lock",
      body: { lockFile: true },
      skipRedirect: true,
    },
  ],
  [
    "createThumbnails",
    () => files.createThumbnails([7]),
    { route: "POST /files/thumbnails", body: { fileIds: [7] } },
  ],
  [
    "getPresignedUri",
    () => files.getPresignedUri(7),
    { route: "GET /files/file/7/presigned" },
  ],
  [
    "fileCopyAs",
    () => files.fileCopyAs(7, "a.pdf", 5, false, "pass"),
    {
      route: "POST /files/file/7/copyas",
      body: {
        destTitle: "a.pdf",
        destFolderId: 5,
        enableExternalExt: false,
        password: "pass",
      },
    },
  ],
  [
    "getFileVersionInfo",
    () => files.getFileVersionInfo(7),
    { route: "GET /files/file/7/history" },
  ],
  [
    "getFileVersionInfo by a link",
    () => files.getFileVersionInfo("7", "key"),
    { route: "GET /files/file/7/history", query: ["share=key"] },
  ],
  [
    "finalizeVersion",
    () => files.finalizeVersion(7, 3, true),
    {
      route: "PUT /files/file/7/history",
      body: { fileId: 7, version: 3, continueVersion: true },
    },
  ],
  [
    "markAsVersion",
    () => files.markAsVersion(7, true, 3),
    {
      route: "PUT /files/file/7/history",
      body: { continueVersion: true, version: 3 },
    },
  ],
  [
    "versionEditComment",
    () => files.versionEditComment(7, "Comment", 3),
    {
      route: "PUT /files/file/7/comment",
      body: { comment: "Comment", version: 3 },
    },
  ],
  [
    "versionRestore",
    () => files.versionRestore(7, 3),
    { route: "PUT /files/file/7", body: { lastversion: 3 } },
  ],
  [
    "getEditHistory",
    () => files.getEditHistory(7, "doc"),
    { route: "GET /files/file/7/edit/history", query: ["doc=doc"] },
  ],
  [
    "getEditHistory without a document",
    () => files.getEditHistory(7, null),
    { route: "GET /files/file/7/edit/history", query: ["doc=null"] },
  ],
  [
    "getEditDiff",
    () => files.getEditDiff(7, 3, "doc"),
    { route: "GET /files/file/7/edit/diff", query: ["doc=doc", "version=3"] },
  ],
  [
    "restoreDocumentsVersion",
    () => files.restoreDocumentsVersion(7, 3, "doc"),
    {
      route: "POST /files/file/7/restoreversion",
      query: ["doc=doc", "version=3"],
    },
  ],
  [
    "deleteVersionFile",
    () => files.deleteVersionFile(7, [1, 2]),
    {
      route: "PUT /files/fileops/deleteversion",
      body: { fileId: 7, versions: [1, 2] },
    },
  ],
  [
    "reportFormFieldChanges",
    () =>
      files.reportFormFieldChanges(7, {
        version: 2,
        sessionId: "s1",
        sequence: 1,
        renames: [{ oldKey: "a", newKey: "b" }],
      }),
    {
      route: "PUT /files/file/7/fieldchanges",
      body: {
        version: 2,
        sessionId: "s1",
        sequence: 1,
        renames: [{ oldKey: "a", newKey: "b" }],
      },
      timeout: 10000,
    },
  ],
  [
    "startFilling",
    () => files.startFilling(7),
    { route: "PUT /files/file/7/startfilling" },
  ],
  [
    "checkIsPDFForm",
    () => files.checkIsPDFForm(7),
    { route: "GET /files/file/7/isformpdf" },
  ],
  [
    "formRoleMapping",
    () =>
      files.formRoleMapping({
        formId: 7,
        roles: [{ userId: "u1", roleName: "r", roleColor: "red", roomId: 5 }],
      }),
    {
      route: "POST /files/file/7/formrolemapping",
      body: {
        formId: 7,
        roles: [{ userId: "u1", roleName: "r", roleColor: "red", roomId: 5 }],
      },
    },
  ],
  [
    "manageFormFilling",
    () => files.manageFormFilling(7, FormFillingManageAction.Stop),
    {
      route: "PUT /files/file/7/manageformfilling",
      body: { formId: 7, action: 0 },
    },
  ],
  [
    "getFormFillingStatus",
    () => files.getFormFillingStatus(7),
    { route: "GET /files/file/7/formroles" },
  ],
  [
    "updateXlsxFile",
    () => files.updateXlsxFile(7),
    { route: "POST /files/file/7/xlsx" },
  ],
  [
    "updateXlsxFolder",
    () => files.updateXlsxFolder(5),
    { route: "POST /files/folder/5/xlsx" },
  ],
  [
    "getProgressXlsx",
    () => files.getProgressXlsx(7),
    { route: "GET /files/file/7/xlsx" },
  ],
  [
    "emptyTrash",
    () => files.emptyTrash(),
    { route: "PUT /files/fileops/emptytrash", query: ["single=true"] },
  ],
  [
    "emptyTrash of a section",
    () => files.emptyTrash([FolderType.CustomRoom, FolderType.EditingRoom]),
    {
      route: "PUT /files/fileops/emptytrash",
      query: ["folderType=16", "folderType=19", "single=true"],
    },
  ],
  [
    "terminateOperation",
    () => files.terminateOperation("op"),
    { route: "PUT /files/fileops/terminate/op" },
  ],
  [
    "removeFiles",
    () => files.removeFiles([5], [7], true, false),
    {
      route: "PUT /files/fileops/delete",
      body: {
        folderIds: [5],
        fileIds: [7],
        deleteAfter: true,
        immediately: false,
        returnSingleOperation: true,
      },
    },
  ],
  [
    "downloadFiles",
    () => files.downloadFiles([7], [5], ""),
    {
      route: "PUT /files/fileops/bulkdownload",
      body: { fileIds: [7], folderIds: [5], returnSingleOperation: true },
    },
  ],
  [
    "downloadFiles converted, by a link",
    () =>
      files.downloadFiles(
        [{ key: 7, value: ".pdf", password: "p" }],
        [],
        "key",
        false,
      ),
    {
      route: "PUT /files/fileops/bulkdownload",
      query: ["share=key"],
      body: {
        fileIds: [{ key: 7, value: ".pdf", password: "p" }],
        folderIds: [],
        returnSingleOperation: false,
      },
    },
  ],
  ["getProgress", () => files.getProgress(), { route: "GET /files/fileops" }],
  [
    "getProgress of an operation",
    () => files.getProgress("op"),
    { route: "GET /files/fileops", query: ["id=op"] },
  ],
  [
    "checkFileConflicts",
    () => files.checkFileConflicts(5, [6], [7, 8]),
    {
      route: "GET /files/fileops/move",
      query: ["destFolderId=5", "fileIds=7", "fileIds=8", "folderIds=6"],
    },
  ],
  [
    "checkFileConflicts of nothing",
    () => files.checkFileConflicts("sbox-1", [], []),
    { route: "GET /files/fileops/move", query: ["destFolderId=sbox-1"] },
  ],
  [
    "copyToFolder",
    () =>
      files.copyToFolder(
        5,
        [6],
        [7],
        ConflictResolveType.Duplicate,
        false,
        true,
        true,
      ),
    {
      route: "PUT /files/fileops/copy",
      body: {
        destFolderId: 5,
        folderIds: [6],
        fileIds: [7],
        conflictResolveType: 2,
        deleteAfter: false,
        content: true,
        toFillOut: true,
        returnSingleOperation: true,
      },
    },
  ],
  [
    "duplicate",
    () => files.duplicate([6], [7]),
    {
      route: "PUT /files/fileops/duplicate",
      body: { folderIds: [6], fileIds: [7], returnSingleOperation: true },
    },
  ],
  [
    "moveToFolder",
    () =>
      files.moveToFolder(
        5,
        [6],
        [7],
        ConflictResolveType.Overwrite,
        true,
        true,
      ),
    {
      route: "PUT /files/fileops/move",
      body: {
        destFolderId: 5,
        folderIds: [6],
        fileIds: [7],
        conflictResolveType: 1,
        deleteAfter: true,
        toFillOut: true,
        returnSingleOperation: true,
      },
    },
  ],
  [
    "markAsRead",
    () => files.markAsRead([6], [7]),
    {
      route: "PUT /files/fileops/markasread",
      body: { folderIds: [6], fileIds: [7], returnSingleOperation: true },
    },
  ],
  [
    "markAsFavorite",
    () => files.markAsFavorite([7], [6]),
    { route: "POST /files/favorites", body: { fileIds: [7], folderIds: [6] } },
  ],
  [
    "removeFromFavorite",
    () => files.removeFromFavorite([7], [6]),
    {
      route: "DELETE /files/favorites",
      body: { fileIds: [7], folderIds: [6] },
    },
  ],
  [
    "convertFile",
    () => files.convertFile(7),
    {
      route: "PUT /files/file/7/checkconversion",
      body: { password: null, sync: false, outputType: null },
    },
  ],
  [
    "convertFile with a password",
    () => files.convertFile(7, "docx", "pass", true),
    {
      route: "PUT /files/file/7/checkconversion",
      body: { password: "pass", sync: true, outputType: "docx" },
    },
  ],
  [
    "getFileConversationProgress",
    () => files.getFileConversationProgress(7),
    { route: "GET /files/file/7/checkconversion" },
  ],
  [
    "startUploadSession",
    () =>
      files.startUploadSession(
        5,
        "a.docx",
        10,
        "dir/",
        false,
        "2026-01-01",
        true,
        signal,
      ),
    {
      route: "POST /files/5/session",
      body: {
        fileName: "a.docx",
        fileSize: 10,
        relativePath: "dir/",
        encrypted: false,
        createOn: "2026-01-01",
        CreateNewIfExist: true,
      },
      skipForbidden: true,
      signal,
    },
  ],
  [
    "uploadChunkParallel",
    () => files.uploadChunkParallel(5, "s1", 2, chunk(), signal),
    {
      route: "POST /files/5/session/s1/upload",
      query: ["chunkNumber=2"],
      body: ["file=[object File]"],
      signal,
    },
  ],
  [
    "uploadChunkSequential",
    () => files.uploadChunkSequential(5, "s1", chunk()),
    { route: "POST /files/5/session/s1", body: ["file=[object File]"] },
  ],
  [
    "finalizeUploadSession",
    () => files.finalizeUploadSession(5, "s1", signal),
    { route: "PUT /files/5/session/s1/finalize", signal },
  ],
  [
    "abortUploadSession",
    () => files.abortUploadSession(5, "s1"),
    { route: "DELETE /files/5/session/s1" },
  ],
  [
    "insertFile",
    () => files.insertFile(5, "a.docx", new Blob(["a"])),
    {
      route: "POST /files/5/insert",
      body: ["title=a.docx", "createNewIfExist=true", "file=[object File]"],
    },
  ],
  [
    "updateFileStream",
    () => files.updateFileStream(7, new File(["a"], "a.docx"), true, false),
    {
      route: "PUT /files/7/update",
      body: ["file=[object File]", "encrypted=true", "forcesave=false"],
    },
  ],
];

describe("files content and operations API requests", () => {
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
