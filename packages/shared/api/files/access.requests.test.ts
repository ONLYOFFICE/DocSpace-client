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

import { DeepLinkType, ShareAccessRights } from "../../enums";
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

const cases: [string, () => unknown, object][] = [
  [
    "setFileOwner",
    () => files.setFileOwner("u1", [5]),
    {
      route: "POST /files/owner",
      body: { userId: "u1", folderIds: [5] },
      skipRedirect: true,
    },
  ],
  [
    "getSharedUsers",
    () => files.getSharedUsers(7),
    { route: "GET /files/file/7/sharedusers" },
  ],
  [
    "getProtectUsers",
    () => files.getProtectUsers(7),
    { route: "GET /files/file/7/protectusers" },
  ],
  [
    "sendEditorNotify",
    () => files.sendEditorNotify(7, "link", ["a@b.c"], "Hi"),
    {
      route: "POST /files/file/7/sendeditornotify",
      body: { actionLink: "link", emails: ["a@b.c"], message: "Hi" },
    },
  ],
  [
    "getFileLink",
    () => files.getFileLink(7),
    { route: "GET /files/file/7/link" },
  ],
  [
    "getFolderLink",
    () => files.getFolderLink(5),
    { route: "GET /files/folder/5/link" },
  ],
  [
    "getExternalLinks",
    () => files.getExternalLinks(7, 10, 20, signal),
    {
      route: "GET /files/file/7/links",
      query: ["count=20", "startIndex=10"],
      signal,
    },
  ],
  [
    "getExternalFolderLinks",
    () => files.getExternalFolderLinks(5, 10, 20, signal),
    {
      route: "GET /files/folder/5/links",
      query: ["count=20", "startIndex=10"],
      signal,
    },
  ],
  [
    "getPrimaryLink",
    () => files.getPrimaryLink(7),
    { route: "GET /files/file/7/link" },
  ],
  [
    "getPrimaryLinkIfNotExistCreate",
    () =>
      files.getPrimaryLinkIfNotExistCreate(
        7,
        ShareAccessRights.ReadOnly,
        true,
        null,
      ),
    {
      route: "POST /files/file/7/link",
      body: { access: 2, internal: true, expirationDate: null },
      skipRedirect: true,
    },
  ],
  [
    "getOrCreatePrimaryFolderLink",
    () => files.getOrCreatePrimaryFolderLink(5),
    { route: "POST /files/folder/5/link", body: {}, skipRedirect: true },
  ],
  [
    "getOrCreatePrimaryFolderLink with an access",
    () =>
      files.getOrCreatePrimaryFolderLink(
        5,
        ShareAccessRights.ReadOnly,
        false,
        "2026-01-01",
      ),
    {
      route: "POST /files/folder/5/link",
      body: { access: 2, internal: false, expirationDate: "2026-01-01" },
      skipRedirect: true,
    },
  ],
  [
    "getPrimaryFolderLink",
    () => files.getPrimaryFolderLink(5),
    { route: "GET /files/folder/5/link" },
  ],
  [
    "editExternalLink",
    () =>
      files.editExternalLink(
        7,
        "l1",
        ShareAccessRights.ReadOnly,
        true,
        false,
        "2026-01-01",
        "Link",
        "pass",
        true,
      ),
    {
      route: "PUT /files/file/7/links",
      body: {
        linkId: "l1",
        access: 2,
        primary: true,
        internal: false,
        expirationDate: "2026-01-01",
        password: "pass",
        denyDownload: true,
        title: "Link",
      },
    },
  ],
  [
    "editExternalFolderLink",
    () =>
      files.editExternalFolderLink(
        7,
        "l1",
        ShareAccessRights.ReadOnly,
        true,
        false,
        "2026-01-01",
        "Link",
        "pass",
        true,
      ),
    {
      route: "PUT /files/folder/7/links",
      body: {
        linkId: "l1",
        access: 2,
        primary: true,
        internal: false,
        expirationDate: "2026-01-01",
        password: "pass",
        denyDownload: true,
        title: "Link",
      },
    },
  ],
  [
    "addExternalLink",
    () =>
      files.addExternalLink(7, ShareAccessRights.ReadOnly, false, false, null),
    {
      route: "PUT /files/file/7/links",
      body: {
        access: 2,
        primary: false,
        internal: false,
        expirationDate: null,
      },
    },
  ],
  [
    "addExternalFolderLink",
    () =>
      files.addExternalFolderLink(
        7,
        ShareAccessRights.ReadOnly,
        false,
        false,
        null,
      ),
    {
      route: "PUT /files/folder/7/links",
      body: {
        access: 2,
        primary: false,
        internal: false,
        expirationDate: null,
      },
    },
  ],
  [
    "getFileSharedUsers",
    () => files.getFileSharedUsers(7, 0, 50, signal),
    {
      route: "GET /files/file/7/share",
      query: ["count=50", "startIndex=0"],
      signal,
    },
  ],
  [
    "getFolderSharedUsers",
    () => files.getFolderSharedUsers(5, 0, 50, signal),
    {
      route: "GET /files/folder/5/share",
      query: ["count=50", "startIndex=0"],
      signal,
    },
  ],
  [
    "shareFolderToUsers",
    () =>
      files.shareFolderToUsers(7, [
        { shareTo: "u1", access: ShareAccessRights.Editing },
      ]),
    {
      route: "PUT /files/folder/7/share",
      body: { share: [{ shareTo: "u1", access: 10 }], notify: true },
    },
  ],
  [
    "shareFileToUsers",
    () =>
      files.shareFileToUsers(7, [
        { shareTo: "u1", access: ShareAccessRights.Editing },
      ]),
    {
      route: "PUT /files/file/7/share",
      body: { share: [{ shareTo: "u1", access: 10 }], notify: true },
    },
  ],
  [
    "removeSharedFolderOrFile",
    () => files.removeSharedFolderOrFile([5], [7]),
    { route: "DELETE /files/share", body: { folderIds: [5], fileIds: [7] } },
  ],
  [
    "setEncryptionKeys",
    () =>
      files.setEncryptionKeys({
        publicKey: "p",
        privateKeyEnc: "e",
        enable: true,
        update: false,
      }),
    {
      route: "PUT /privacyroom/keys",
      body: { publicKey: "p", privateKeyEnc: "e", enable: true, update: false },
    },
  ],
  [
    "getEncryptionKeys",
    () => files.getEncryptionKeys(),
    { route: "GET /privacyroom/keys" },
  ],
  [
    "getEncryptionAccess",
    () => files.getEncryptionAccess(7),
    { route: "GET /privacyroom/access/7", body: 7 },
  ],
  [
    "getFileEncryptionAccess",
    () => files.getFileEncryptionAccess(7),
    { route: "GET /files/7/access" },
  ],
  [
    "setFileEncryptionKeys",
    () =>
      files.setFileEncryptionKeys(7, [
        { userId: "u1", publicKeyId: "p1", privateKeyEnc: "e" },
      ]),
    {
      route: "PUT /files/7/access",
      body: [{ userId: "u1", publicKeyId: "p1", privateKeyEnc: "e" }],
    },
  ],
  [
    "updateIfExist",
    () => files.updateIfExist(true),
    { route: "PUT /files/updateifexist", body: { set: true } },
  ],
  [
    "storeOriginal",
    () => files.storeOriginal(true),
    { route: "PUT /files/storeoriginal", body: { set: true } },
  ],
  [
    "changeDeleteConfirm",
    () => files.changeDeleteConfirm(true),
    { route: "PUT /files/changedeleteconfrim", body: { set: true } },
  ],
  [
    "changeKeepNewFileName",
    () => files.changeKeepNewFileName(true),
    { route: "PUT /files/keepnewfilename", body: { set: true } },
  ],
  [
    "enableDisplayFileExtension",
    () => files.enableDisplayFileExtension(true),
    { route: "PUT /files/displayfileextension", body: { set: true } },
  ],
  [
    "changeShowQuickActions",
    () => files.changeShowQuickActions(true),
    { route: "PUT /files/showquickactions", body: { set: true } },
  ],
  [
    "changeDeepLinkHandlingMode",
    () => files.changeDeepLinkHandlingMode(DeepLinkType.App),
    { route: "PUT /files/deepLinkHandlingMode", body: { handlingMode: 2 } },
  ],
  [
    "changeOpenEditorInSameTab",
    () => files.changeOpenEditorInSameTab(true),
    { route: "PUT /files/settings/openeditorinsametab", body: { set: true } },
  ],
  [
    "changeHideConfirmCancelOperation",
    () => files.changeHideConfirmCancelOperation(true),
    { route: "PUT /files/hideconfirmcanceloperation", body: { set: true } },
  ],
  [
    "setPrivateRoomLinks",
    () => files.setPrivateRoomLinks(true),
    { route: "PUT /files/settings/external/encrypted", body: { set: true } },
  ],
  [
    "setFavoritesSetting",
    () => files.setFavoritesSetting(true),
    { route: "PUT /files/settings/favorites", body: { set: true } },
  ],
  [
    "setRecentSetting",
    () => files.setRecentSetting(true),
    { route: "PUT /files/displayRecent", body: { set: true } },
  ],
  [
    "hideConfirmConvert",
    () => files.hideConfirmConvert(true),
    { route: "PUT /files/hideconfirmconvert", body: { save: true } },
  ],
  [
    "setOrganizeGrouping",
    () => files.setOrganizeGrouping(true),
    { route: "PUT /files/settings/organizegrouping", body: { set: true } },
  ],
  [
    "getSettingsFiles",
    () => files.getSettingsFiles(),
    { route: "GET /files/settings" },
  ],
  [
    "getSettingsFiles with headers",
    () => files.getSettingsFiles({ "x-key": "1" }),
    { route: "GET /files/settings", headers: { "x-key": "1" } },
  ],
  [
    "setAccessControlSettings",
    () =>
      files.setAccessControlSettings({
        externalShare: true,
        defaultShareLinkInternal: false,
        externalShareApplyToDocuments: true,
        externalShareApplyToRooms: false,
        blockExistingLinksOnRestrict: true,
      }),
    {
      route: "PUT /files/settings/externalsharingsettings",
      body: {
        externalShare: true,
        defaultShareLinkInternal: false,
        externalShareApplyToDocuments: true,
        externalShareApplyToRooms: false,
        blockExistingLinksOnRestrict: true,
      },
    },
  ],
  [
    "getDocumentServiceLocation",
    () => files.getDocumentServiceLocation(undefined, signal),
    { route: "GET /files/docservice", signal },
  ],
  [
    "getDocumentServiceLocation with the version",
    () => files.getDocumentServiceLocation(true),
    { route: "GET /files/docservice", query: ["version=true"] },
  ],
  [
    "changeDocumentServiceLocation",
    () =>
      files.changeDocumentServiceLocation(
        "http://a",
        "secret",
        "Auth",
        "http://b",
        "http://c",
        true,
      ),
    {
      route: "PUT /files/docservice",
      body: {
        DocServiceUrl: "http://a",
        DocServiceUrlInternal: "http://b",
        DocServiceUrlPortal: "http://c",
        DocServiceSignatureSecret: "secret",
        DocServiceSignatureHeader: "Auth",
        DocServiceSslVerification: true,
      },
    },
  ],
  [
    "getFilesUsedSpace",
    () => files.getFilesUsedSpace(signal),
    { route: "GET /files/filesusedspace", signal },
  ],
  [
    "getDefaultTemplates",
    () => files.getDefaultTemplates(),
    { route: "GET /files/settings/defaulttemplate" },
  ],
  [
    "setDefaultTemplates",
    () => files.setDefaultTemplates(7, ".docx"),
    {
      route: "PUT /files/settings/defaulttemplate",
      body: { selectedFile: 7, fileExtension: ".docx" },
    },
  ],
  [
    "resetDefaultTemplates",
    () => files.resetDefaultTemplates(".docx"),
    {
      route: "DELETE /files/settings/defaulttemplate",
      body: { fileExtension: ".docx" },
    },
  ],
  [
    "uploadTemplateFromDevice",
    () => files.uploadTemplateFromDevice(new File(["a"], "a.docx"), ".docx"),
    {
      route: "POST /files/settings/defaulttemplate",
      query: ["FileExtension=.docx"],
      body: ["File=[object File]"],
    },
  ],
  [
    "enableThirdParty",
    () => files.enableThirdParty(true),
    { route: "PUT /files/thirdparty", body: { set: true } },
  ],
  [
    "getThirdPartyList",
    () => files.getThirdPartyList(),
    { route: "GET /files/thirdparty" },
  ],
  [
    "saveThirdParty",
    () =>
      files.saveThirdParty(
        "http://a",
        "login",
        "pass",
        "token",
        false,
        "Title",
        "Box",
        "3",
        true,
      ),
    {
      route: "POST /files/thirdparty",
      body: {
        url: "http://a",
        login: "login",
        password: "pass",
        token: "token",
        isCorporate: false,
        customerTitle: "Title",
        providerKey: "Box",
        providerId: "3",
        isRoomsStorage: true,
      },
      skipRedirect: true,
    },
  ],
  [
    "saveSettingsThirdParty",
    () =>
      files.saveSettingsThirdParty(
        "http://a",
        "login",
        "pass",
        "token",
        false,
        "Title",
        "Box",
        "3",
      ),
    {
      route: "POST /files/thirdparty/backup",
      body: {
        url: "http://a",
        login: "login",
        password: "pass",
        token: "token",
        isCorporate: false,
        customerTitle: "Title",
        providerKey: "Box",
        providerId: "3",
      },
    },
  ],
  [
    "getSettingsThirdParty",
    () => files.getSettingsThirdParty(signal),
    { route: "GET /files/thirdparty/backup", signal },
  ],
  [
    "deleteThirdParty",
    () => files.deleteThirdParty("3"),
    { route: "DELETE /files/thirdparty/3" },
  ],
  [
    "getThirdPartyCapabilities",
    () => files.getThirdPartyCapabilities(),
    { route: "GET /files/thirdparty/capabilities" },
  ],
  [
    "openConnectWindow",
    () => files.openConnectWindow("box"),
    { route: "GET /thirdparty/box" },
  ],
  [
    "getConnectingStorages",
    () => files.getConnectingStorages(),
    { route: "GET /files/thirdparty/providers" },
  ],
  [
    "getConnectingStorages with parameters",
    () => files.getConnectingStorages("excludewebdav=true"),
    { route: "GET /files/thirdparty/providers", query: ["excludewebdav=true"] },
  ],
];

describe("files sharing and settings API requests", () => {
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
