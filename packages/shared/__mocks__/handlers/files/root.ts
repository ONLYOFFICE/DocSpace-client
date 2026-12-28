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

import { http } from "msw";
import { BASE_URL, API_PREFIX } from "../../e2e/utils";

export const ROOT_PATH = "files/@root";

const successRoot = {
  response: [
    {
      files: [],
      folders: [],
      current: {
        parentId: 0,
        filesCount: 0,
        foldersCount: 0,
        new: 0,
        mute: false,
        pinned: false,
        private: false,
        indexing: false,
        denyDownload: false,
        fileEntryType: 1,
        id: 1,
        rootFolderId: 1,
        canShare: false,
        security: {
          Read: true,
          Create: false,
          Delete: false,
          EditRoom: false,
          Rename: false,
          CopyTo: false,
          Copy: false,
          MoveTo: false,
          Move: false,
          Pin: false,
          Mute: false,
          EditAccess: false,
          Duplicate: false,
          Download: false,
          CopySharedLink: false,
          Reconnect: false,
          CreateRoomFrom: false,
          CopyLink: false,
          Embed: false,
          ChangeOwner: false,
          IndexExport: false,
          UseChat: false,
          FillForms: false,
          Edit: false,
          SubmitToFormGallery: false,
          Lock: false,
          CustomFilter: false,
          StartFilling: false,
          StopFilling: false,
          FillingStatus: false,
        },
        availableShareRights: {},
        title: "Favorites",
        access: 0,
        shared: false,
        sharedForUser: false,
        parentShared: false,
        shortWebUrl: "",
        created: "2025-09-03T09:55:24.0000000+00:00",
        createdBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
        updated: "2025-09-03T09:55:24.0000000+00:00",
        rootFolderType: 10,
        updatedBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
        order: "",
      },
      pathParts: [
        {
          id: 176935,
          title: "Favorites",
          folderType: 10,
        },
      ],
      startIndex: 0,
      count: 0,
      total: 0,
      new: 0,
    },
    {
      files: [],
      folders: [],
      current: {
        parentId: 0,
        filesCount: 0,
        foldersCount: 0,
        new: 0,
        mute: false,
        pinned: false,
        private: false,
        indexing: false,
        denyDownload: false,
        fileEntryType: 1,
        id: 28934,
        rootFolderId: 28934,
        canShare: false,
        security: {
          Read: true,
          Create: false,
          Delete: false,
          EditRoom: false,
          Rename: false,
          CopyTo: false,
          Copy: false,
          MoveTo: false,
          Move: false,
          Pin: false,
          Mute: false,
          EditAccess: false,
          Duplicate: false,
          Download: false,
          CopySharedLink: false,
          Reconnect: false,
          CreateRoomFrom: false,
          CopyLink: false,
          Embed: false,
          ChangeOwner: false,
          IndexExport: false,
          UseChat: false,
          FillForms: false,
          Edit: false,
          SubmitToFormGallery: false,
          Lock: false,
          CustomFilter: false,
          StartFilling: false,
          StopFilling: false,
          FillingStatus: false,
        },
        availableShareRights: {},
        title: "Recent",
        access: 0,
        shared: false,
        sharedForUser: false,
        parentShared: false,
        shortWebUrl: "",
        created: "2024-02-16T12:12:01.0000000+00:00",
        createdBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
        updated: "2024-02-16T12:12:01.0000000+00:00",
        rootFolderType: 11,
        updatedBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
        order: "",
      },
      pathParts: [
        {
          id: 28934,
          title: "Recent",
          folderType: 11,
        },
      ],
      startIndex: 0,
      count: 0,
      total: 0,
      new: 0,
    },
    {
      files: [],
      folders: [],
      current: {
        parentId: 0,
        filesCount: 0,
        foldersCount: 0,
        isShareable: true,
        new: 0,
        mute: false,
        pinned: false,
        private: false,
        indexing: false,
        denyDownload: false,
        fileEntryType: 1,
        id: 4,
        rootFolderId: 4,
        canShare: false,
        security: {
          Read: true,
          Create: false,
          Delete: false,
          EditRoom: false,
          Rename: false,
          CopyTo: false,
          Copy: false,
          MoveTo: false,
          Move: false,
          Pin: false,
          Mute: false,
          EditAccess: false,
          Duplicate: false,
          Download: false,
          CopySharedLink: false,
          Reconnect: false,
          CreateRoomFrom: false,
          CopyLink: false,
          Embed: false,
          ChangeOwner: false,
          IndexExport: false,
          UseChat: false,
        },
        availableShareRights: {},
        title: "Shared with me",
        access: 0,
        shared: false,
        sharedForUser: false,
        parentShared: false,
        shortWebUrl: "",
        created: "2023-01-26T14:37:30.0000000+00:00",
        createdBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
        updated: "2023-01-26T14:37:30.0000000+00:00",
        rootFolderType: 6,
        updatedBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
      },
      pathParts: [
        {
          id: 11241,
          title: "Shared with me",
          folderType: 6,
        },
      ],
      startIndex: 0,
      count: 0,
      total: 0,
      new: 0,
    },
    {
      files: [],
      folders: [],
      current: {
        parentId: 0,
        filesCount: 62,
        foldersCount: 7,
        new: 0,
        mute: false,
        pinned: false,
        private: false,
        indexing: false,
        denyDownload: false,
        fileEntryType: 1,
        id: 12764,
        rootFolderId: 12764,
        canShare: false,
        security: {
          Read: true,
          Create: true,
          Delete: false,
          EditRoom: false,
          Rename: false,
          CopyTo: true,
          Copy: false,
          MoveTo: true,
          Move: false,
          Pin: false,
          Mute: false,
          EditAccess: false,
          Duplicate: false,
          Download: false,
          CopySharedLink: false,
          Reconnect: false,
          CreateRoomFrom: false,
          CopyLink: false,
          Embed: false,
          ChangeOwner: false,
          IndexExport: false,
          UseChat: false,
        },
        availableShareRights: {
          User: [
            "ReadWrite",
            "Editing",
            "Review",
            "Comment",
            "Read",
            "Restrict",
            "None",
          ],
          ExternalLink: ["Editing", "Review", "Comment", "Read", "None"],
          Group: [
            "ReadWrite",
            "Editing",
            "Review",
            "Comment",
            "Read",
            "Restrict",
            "None",
          ],
          PrimaryExternalLink: ["Editing", "Review", "Comment", "Read", "None"],
        },
        title: "My documents",
        access: 0,
        shared: false,
        sharedForUser: false,
        parentShared: false,
        shortWebUrl: "",
        created: "2023-03-27T14:25:42.0000000+00:00",
        createdBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
        updated: "2025-07-03T12:04:48.0000000+00:00",
        rootFolderType: 5,
        updatedBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
      },
      pathParts: [
        {
          id: 12764,
          title: "My documents",
          folderType: 5,
        },
      ],
      startIndex: 0,
      count: 1,
      total: 7,
      new: 0,
    },
    {
      files: [],
      folders: [],
      current: {
        parentId: 0,
        filesCount: 0,
        foldersCount: 0,
        new: 0,
        mute: false,
        pinned: false,
        private: false,
        indexing: false,
        denyDownload: false,
        fileEntryType: 1,
        id: 12765,
        rootFolderId: 12765,
        canShare: false,
        security: {
          Read: true,
          Create: false,
          Delete: false,
          EditRoom: false,
          Rename: false,
          CopyTo: false,
          Copy: false,
          MoveTo: true,
          Move: false,
          Pin: false,
          Mute: false,
          EditAccess: false,
          Duplicate: false,
          Download: false,
          CopySharedLink: false,
          Reconnect: false,
          CreateRoomFrom: false,
          CopyLink: false,
          Embed: false,
          ChangeOwner: false,
          IndexExport: false,
          UseChat: false,
        },
        availableShareRights: {},
        title: "Trash",
        access: 0,
        shared: false,
        sharedForUser: false,
        parentShared: false,
        shortWebUrl: "",
        created: "2023-03-27T14:25:42.0000000+00:00",
        createdBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
        updated: "2025-04-30T17:03:05.0000000+00:00",
        rootFolderType: 3,
        updatedBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
      },
      pathParts: [
        {
          id: 12765,
          title: "Trash",
          folderType: 3,
        },
      ],
      startIndex: 0,
      count: 0,
      total: 0,
      new: 0,
    },
    {
      files: [],
      folders: [],
      current: {
        parentId: 0,
        filesCount: 0,
        foldersCount: 0,
        new: 0,
        mute: false,
        pinned: false,
        private: false,
        indexing: false,
        denyDownload: false,
        fileEntryType: 1,
        id: 2002,
        rootFolderId: 2002,
        canShare: false,
        security: {
          Read: true,
          Create: true,
          Delete: false,
          EditRoom: false,
          Rename: false,
          CopyTo: false,
          Copy: false,
          MoveTo: true,
          Move: false,
          Pin: false,
          Mute: false,
          EditAccess: false,
          Duplicate: false,
          Download: false,
          CopySharedLink: false,
          Reconnect: false,
          CreateRoomFrom: false,
          CopyLink: false,
          Embed: false,
          ChangeOwner: false,
          IndexExport: false,
          UseChat: false,
        },
        availableShareRights: {},
        title: "Rooms",
        access: 0,
        shared: false,
        sharedForUser: false,
        parentShared: false,
        shortWebUrl: "",
        created: "2023-01-26T14:37:30.0000000+00:00",
        createdBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
        updated: "2025-11-21T15:23:01.0000000+00:00",
        rootFolderType: 14,
        parentRoomType: 14,
        updatedBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
      },
      pathParts: [
        {
          id: 2002,
          title: "Rooms",
          folderType: 14,
        },
      ],
      startIndex: 0,
      count: 1,
      total: 149,
      new: 0,
    },
    {
      files: [],
      folders: [],
      current: {
        parentId: 0,
        filesCount: 2410,
        foldersCount: 306,
        new: 0,
        mute: false,
        pinned: false,
        private: false,
        indexing: false,
        denyDownload: false,
        fileEntryType: 1,
        id: 11244,
        rootFolderId: 11244,
        canShare: false,
        security: {
          Read: true,
          Create: false,
          Delete: false,
          EditRoom: false,
          Rename: false,
          CopyTo: false,
          Copy: true,
          MoveTo: true,
          Move: false,
          Pin: false,
          Mute: false,
          EditAccess: false,
          Duplicate: false,
          Download: true,
          CopySharedLink: false,
          Reconnect: false,
          CreateRoomFrom: false,
          CopyLink: false,
          Embed: false,
          ChangeOwner: false,
          IndexExport: false,
          UseChat: false,
        },
        availableShareRights: {},
        title: "Archive",
        access: 0,
        shared: false,
        sharedForUser: false,
        parentShared: false,
        shortWebUrl: "",
        created: "2023-01-26T14:37:39.0000000+00:00",
        createdBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
        updated: "2023-01-26T14:37:39.0000000+00:00",
        rootFolderType: 20,
        updatedBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
      },
      pathParts: [
        {
          id: 11244,
          title: "Archive",
          folderType: 20,
        },
      ],
      startIndex: 0,
      count: 1,
      total: 78,
      new: 0,
    },
    {
      files: [],
      folders: [],
      current: {
        parentId: 0,
        filesCount: 0,
        foldersCount: 0,
        new: 0,
        mute: false,
        pinned: false,
        private: false,
        indexing: false,
        denyDownload: false,
        fileEntryType: 1,
        id: 224867,
        rootFolderId: 224867,
        canShare: false,
        security: {
          Read: true,
          Create: true,
          Delete: false,
          EditRoom: false,
          Rename: false,
          CopyTo: false,
          Copy: false,
          MoveTo: true,
          Move: false,
          Pin: false,
          Mute: false,
          EditAccess: false,
          Duplicate: false,
          Download: false,
          CopySharedLink: false,
          Reconnect: false,
          CreateRoomFrom: false,
          CopyLink: false,
          Embed: false,
          ChangeOwner: false,
          IndexExport: false,
          UseChat: false,
        },
        availableShareRights: {},
        title: "AI rooms",
        access: 0,
        shared: false,
        sharedForUser: false,
        parentShared: false,
        shortWebUrl: "",
        created: "2025-10-29T16:24:48.0000000+00:00",
        createdBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
        updated: "2025-11-12T14:31:29.0000000+00:00",
        rootFolderType: 41,
        updatedBy: {
          id: "00000000-0000-0000-0000-0000000000",
          displayName: "Administrator ",
          avatar:
            "/static/images/default_user_photo_size_82-82.png?hash=1976880553",
          avatarOriginal:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMax:
            "/static/images/default_user_photo_size_200-200.png?hash=1976880553",
          avatarMedium:
            "/static/images/default_user_photo_size_48-48.png?hash=1976880553",
          avatarSmall:
            "/static/images/default_user_photo_size_32-32.png?hash=1976880553",
          profileUrl: "",
          hasAvatar: false,
          isAnonim: false,
        },
      },
      pathParts: [
        {
          id: 224867,
          title: "AI rooms",
          folderType: 41,
        },
      ],
      startIndex: 0,
      count: 0,
      total: 0,
      new: 0,
    },
  ],
  count: 1,
  links: [
    {
      href: `${BASE_URL}/${API_PREFIX}/${ROOT_PATH}?filterType=2&count=1`,
      action: "GET",
    },
  ],
  status: 0,
  statusCode: 200,
};

/** `FolderType.AiHub`: the "AI rooms" root. */
const AI_HUB_FOLDER_TYPE = 41;

/** `FolderType.PrivateRooms`: the Private root. */
const PRIVATE_ROOMS_FOLDER_TYPE = 42;
const PRIVATE_ROOT_ID = 11246;
const ROOMS_FOLDER_TYPE = 14;

/**
 * The Private root, as FoldersControllerCommon.GetRootFoldersIdsAsync lists it
 * after Rooms and Forms while the `e2e-rooms` app is on. It holds no rooms of
 * its own and counts the new items of the private rooms in `current.new`
 * (FileMarker.SetTagsNewAsync). A member gets Read, Create and MoveTo on it
 * and nothing else, as on the Forms root (FileSecurity.FilterEntryAsync).
 */
const privateRootOf = (
  rooms: (typeof successRoot.response)[number],
  newItems: number,
) => ({
  ...rooms,
  folders: [],
  files: [],
  current: {
    ...rooms.current,
    id: PRIVATE_ROOT_ID,
    rootFolderId: PRIVATE_ROOT_ID,
    filesCount: 0,
    foldersCount: 0,
    new: newItems,
    title: "Private",
    rootFolderType: PRIVATE_ROOMS_FOLDER_TYPE,
  },
  pathParts: [
    {
      id: PRIVATE_ROOT_ID,
      title: "Private",
      folderType: PRIVATE_ROOMS_FOLDER_TYPE,
    },
  ],
  count: 0,
  total: 0,
  new: 0,
});

const withPrivateRootListed = (
  roots: typeof successRoot.response,
  newItems: number,
) => {
  const roomsIndex = roots.findIndex(
    (root) => root.current.rootFolderType === ROOMS_FOLDER_TYPE,
  );
  if (roomsIndex === -1) return roots;

  return [
    ...roots.slice(0, roomsIndex + 1),
    privateRootOf(roots[roomsIndex], newItems),
    ...roots.slice(roomsIndex + 1),
  ];
};

export type RootOptions = {
  /**
   * Whether the Private root is served. The server lists it only while the
   * `e2e-rooms` app is on, which the mocked apps are by default, so a spec
   * with the app off passes `false`. Defaults to `true`.
   */
  withPrivateRoot?: boolean;
  /**
   * The new items of the private rooms, which the server writes to the
   * Private root's own `current.new`; its top-level `new` stays 0. Defaults
   * to 0.
   */
  privateRootNew?: number;
  /**
   * The new items of the rooms, which the server writes to the Rooms root's
   * top-level `new`. Defaults to 0.
   */
  roomsRootNew?: number;
  /**
   * Whether the "AI rooms" root is served. The server leaves it out for a
   * guest, so a spec signed in as one passes `false`. Defaults to `true`.
   */
  withAiHub?: boolean;
  /**
   * The AI projects the "AI rooms" root lists in `folders` whatever `count`
   * asks for - five at most, the pinned ones first - with `total` and
   * `count` set to their number
   * (FoldersControllerCommon.GetRootFoldersAsync). A function is read on
   * every request, for a spec that pins or unpins. Defaults to none.
   */
  aiHubRootProjects?: unknown[] | (() => unknown[]);
};

export const rootResolve = ({
  withAiHub = true,
  withPrivateRoot = true,
  privateRootNew = 0,
  roomsRootNew = 0,
  aiHubRootProjects = [],
}: RootOptions = {}): Response => {
  const projects =
    typeof aiHubRootProjects === "function"
      ? aiHubRootProjects()
      : aiHubRootProjects;
  const allRoots = successRoot.response.map((root) =>
    root.current.rootFolderType === ROOMS_FOLDER_TYPE
      ? { ...root, new: roomsRootNew }
      : root,
  );
  const roots = withAiHub
    ? allRoots.map((root) =>
        root.current.rootFolderType === AI_HUB_FOLDER_TYPE
          ? {
              ...root,
              folders: projects as never[],
              startIndex: 0,
              count: projects.length,
              total: projects.length,
            }
          : root,
      )
    : allRoots.filter(
        (root) => root.current.rootFolderType !== AI_HUB_FOLDER_TYPE,
      );

  return new Response(
    JSON.stringify({
      ...successRoot,
      response: withPrivateRoot
        ? withPrivateRootListed(roots, privateRootNew)
        : roots,
    }),
  );
};

export const rootHandler = (port: string, options?: RootOptions) => {
  return http.get(`${BASE_URL}:${port}/${API_PREFIX}/${ROOT_PATH}`, () => {
    return rootResolve(options);
  });
};
