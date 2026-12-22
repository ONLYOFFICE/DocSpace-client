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
import { API_PREFIX, BASE_URL } from "../../e2e/utils";
import { ShareAccessRights } from "../../../enums";

export const PATH_AI_AGENTS = "ai/agents";

const successEmpty = {
	response: {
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
			id: 224866,
			rootFolderId: 224866,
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
			title: "AI agents",
			access: 0,
			shared: false,
			sharedForUser: false,
			parentShared: false,
			shortWebUrl: "",
			created: "2025-12-08T21:08:15.0000000+08:00",
			createdBy: {
				id: "66faa6e4-f133-11ea-b126-00ffeec8b4ef",
				displayName: "Administrator ",
				avatar:
					"/static/images/default_user_photo_size_82-82.png?hash=1731136677",
				avatarOriginal:
					"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
				avatarMax:
					"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
				avatarMedium:
					"/static/images/default_user_photo_size_48-48.png?hash=1731136677",
				avatarSmall:
					"/static/images/default_user_photo_size_32-32.png?hash=1731136677",
				profileUrl: `${BASE_URL}/accounts/people/filter?search=test@gmail.com`,
				hasAvatar: false,
				isAnonim: false,
			},
			updated: "2025-12-08T21:08:15.0000000+08:00",
			rootFolderType: 34,
			updatedBy: {
				id: "66faa6e4-f133-11ea-b126-00ffeec8b4ef",
				displayName: "Administrator ",
				avatar:
					"/static/images/default_user_photo_size_82-82.png?hash=1731136677",
				avatarOriginal:
					"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
				avatarMax:
					"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
				avatarMedium:
					"/static/images/default_user_photo_size_48-48.png?hash=1731136677",
				avatarSmall:
					"/static/images/default_user_photo_size_32-32.png?hash=1731136677",
				profileUrl: `${BASE_URL}/accounts/people/filter?search=test@gmail.com`,
				hasAvatar: false,
				isAnonim: false,
			},
		},
		pathParts: [
			{
				id: 224866,
				title: "AI agents",
				folderType: 34,
			},
		],
		startIndex: 0,
		count: 0,
		total: 0,
		new: 0,
	},
	count: 1,
	links: [
		{
			href: `${BASE_URL}/${API_PREFIX}/${PATH_AI_AGENTS}`,
			action: "GET",
		},
	],
	status: 0,
	statusCode: 200,
};

const successEmptyWithCreate = {
	response: {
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
			id: 224866,
			rootFolderId: 224866,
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
			title: "AI agents",
			access: 0,
			shared: false,
			sharedForUser: false,
			parentShared: false,
			shortWebUrl: "",
			created: "2025-12-08T21:08:15.0000000+08:00",
			createdBy: {
				id: "66faa6e4-f133-11ea-b126-00ffeec8b4ef",
				displayName: "Administrator ",
				avatar:
					"/static/images/default_user_photo_size_82-82.png?hash=1731136677",
				avatarOriginal:
					"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
				avatarMax:
					"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
				avatarMedium:
					"/static/images/default_user_photo_size_48-48.png?hash=1731136677",
				avatarSmall:
					"/static/images/default_user_photo_size_32-32.png?hash=1731136677",
				profileUrl: `${BASE_URL}/accounts/people/filter?search=test@gmail.com`,
				hasAvatar: false,
				isAnonim: false,
			},
			updated: "2025-12-08T21:08:15.0000000+08:00",
			rootFolderType: 34,
			updatedBy: {
				id: "66faa6e4-f133-11ea-b126-00ffeec8b4ef",
				displayName: "Administrator ",
				avatar:
					"/static/images/default_user_photo_size_82-82.png?hash=1731136677",
				avatarOriginal:
					"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
				avatarMax:
					"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
				avatarMedium:
					"/static/images/default_user_photo_size_48-48.png?hash=1731136677",
				avatarSmall:
					"/static/images/default_user_photo_size_32-32.png?hash=1731136677",
				profileUrl: `${BASE_URL}/accounts/people/filter?search=test@gmail.com`,
				hasAvatar: false,
				isAnonim: false,
			},
		},
		pathParts: [
			{
				id: 224866,
				title: "AI agents",
				folderType: 34,
			},
		],
		startIndex: 0,
		count: 0,
		total: 0,
		new: 0,
	},
	count: 1,
	links: [
		{
			href: `${BASE_URL}/${API_PREFIX}/${PATH_AI_AGENTS}`,
			action: "GET",
		},
	],
	status: 0,
	statusCode: 200,
};

const successListWithCreate = {
	response: {
		files: [],
		folders: [
			{
				parentId: 224866,
				filesCount: 1,
				foldersCount: 0,
				new: 0,
				mute: false,
				tags: [],
				logo: {
					original: "",
					large: "",
					medium: "",
					small: "",
					color: "1FCECB",
				},
				pinned: false,
				roomType: 9,
				private: false,
				indexing: false,
				denyDownload: false,
				inRoom: true,
				usedSpace: 35851,
				fileEntryType: 1,
				chatSettings: {
					providerId: 0,
					prompt: "",
				},
				id: 251365,
				rootFolderId: 224866,
				canShare: true,
				security: {
					Read: true,
					Create: false,
					Delete: true,
					EditRoom: true,
					Rename: true,
					CopyTo: false,
					Copy: false,
					MoveTo: false,
					Move: false,
					Pin: true,
					Mute: true,
					EditAccess: true,
					Duplicate: false,
					Download: true,
					CopySharedLink: true,
					Reconnect: false,
					CreateRoomFrom: false,
					CopyLink: true,
					Embed: false,
					ChangeOwner: true,
					IndexExport: false,
					UseChat: true,
				},
				availableShareRights: {
					ExternalLink: ["Editing", "Review", "Comment", "Read", "None"],
					PrimaryExternalLink: ["Editing", "Review", "Comment", "Read", "None"],
				},
				title: "AI agent",
				access: 0,
				sharedBy: {
					id: "4a515a15-d4d6-4b8e-828e-e0586f18f3a3",
					displayName: "profile removed",
					avatar:
						"/static/images/default_user_photo_size_82-82.png?hash=1906105280",
					avatarOriginal:
						"/static/images/default_user_photo_size_200-200.png?hash=1906105280",
					avatarMax:
						"/static/images/default_user_photo_size_200-200.png?hash=1906105280",
					avatarMedium:
						"/static/images/default_user_photo_size_48-48.png?hash=1906105280",
					avatarSmall:
						"/static/images/default_user_photo_size_32-32.png?hash=1906105280",
					profileUrl: "",
					hasAvatar: false,
					isAnonim: false,
				},
				ownedBy: {
					id: "487b33be-9a9c-4270-a61f-d23d2e4f22e4",
					displayName: "asdasd asdadsads",
					avatar:
						"/static/images/default_user_photo_size_82-82.png?hash=1927501797",
					avatarOriginal:
						"/static/images/default_user_photo_size_200-200.png?hash=1927501797",
					avatarMax:
						"/static/images/default_user_photo_size_200-200.png?hash=1927501797",
					avatarMedium:
						"/static/images/default_user_photo_size_48-48.png?hash=1927501797",
					avatarSmall:
						"/static/images/default_user_photo_size_32-32.png?hash=1927501797",
					profileUrl: "",
					hasAvatar: false,
					isAnonim: false,
				},
				shared: false,
				sharedForUser: false,
				parentShared: false,
				shortWebUrl: "",
				created: "2025-12-04T14:44:43.0000000+05:00",
				createdBy: {
					id: "487b33be-9a9c-4270-a61f-d23d2e4f22e4",
					displayName: "asdasd asdadsads",
					avatar:
						"/static/images/default_user_photo_size_82-82.png?hash=1927501797",
					avatarOriginal:
						"/static/images/default_user_photo_size_200-200.png?hash=1927501797",
					avatarMax:
						"/static/images/default_user_photo_size_200-200.png?hash=1927501797",
					avatarMedium:
						"/static/images/default_user_photo_size_48-48.png?hash=1927501797",
					avatarSmall:
						"/static/images/default_user_photo_size_32-32.png?hash=1927501797",
					profileUrl: "",
					hasAvatar: false,
					isAnonim: false,
				},
				updated: "2025-12-10T14:13:36.0000000+05:00",
				rootFolderType: 34,
				updatedBy: {
					id: "487b33be-9a9c-4270-a61f-d23d2e4f22e4",
					displayName: "asdasd asdadsads",
					avatar:
						"/static/images/default_user_photo_size_82-82.png?hash=1927501797",
					avatarOriginal:
						"/static/images/default_user_photo_size_200-200.png?hash=1927501797",
					avatarMax:
						"/static/images/default_user_photo_size_200-200.png?hash=1927501797",
					avatarMedium:
						"/static/images/default_user_photo_size_48-48.png?hash=1927501797",
					avatarSmall:
						"/static/images/default_user_photo_size_32-32.png?hash=1927501797",
					profileUrl: "",
					hasAvatar: false,
					isAnonim: false,
				},
			},
		],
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
			id: 224866,
			rootFolderId: 224866,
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
			title: "AI agents",
			access: 0,
			shared: false,
			sharedForUser: false,
			parentShared: false,
			shortWebUrl: "",
			created: "2025-12-08T21:08:15.0000000+08:00",
			createdBy: {
				id: "66faa6e4-f133-11ea-b126-00ffeec8b4ef",
				displayName: "Administrator ",
				avatar:
					"/static/images/default_user_photo_size_82-82.png?hash=1731136677",
				avatarOriginal:
					"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
				avatarMax:
					"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
				avatarMedium:
					"/static/images/default_user_photo_size_48-48.png?hash=1731136677",
				avatarSmall:
					"/static/images/default_user_photo_size_32-32.png?hash=1731136677",
				profileUrl: `${BASE_URL}/accounts/people/filter?search=test@gmail.com`,
				hasAvatar: false,
				isAnonim: false,
			},
			updated: "2025-12-08T21:08:15.0000000+08:00",
			rootFolderType: 34,
			updatedBy: {
				id: "66faa6e4-f133-11ea-b126-00ffeec8b4ef",
				displayName: "Administrator ",
				avatar:
					"/static/images/default_user_photo_size_82-82.png?hash=1731136677",
				avatarOriginal:
					"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
				avatarMax:
					"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
				avatarMedium:
					"/static/images/default_user_photo_size_48-48.png?hash=1731136677",
				avatarSmall:
					"/static/images/default_user_photo_size_32-32.png?hash=1731136677",
				profileUrl: `${BASE_URL}/accounts/people/filter?search=test@gmail.com`,
				hasAvatar: false,
				isAnonim: false,
			},
		},
		pathParts: [
			{
				id: 224866,
				title: "AI agents",
				folderType: 34,
			},
		],
		startIndex: 0,
		count: 1,
		total: 1,
		new: 0,
	},
	count: 1,
	links: [
		{
			href: `${BASE_URL}/${API_PREFIX}/${PATH_AI_AGENTS}`,
			action: "GET",
		},
	],
	status: 0,
	statusCode: 200,
};

const getItemsSecurity = (access?: ShareAccessRights, isDocAdmin?: boolean) => {
	if (isDocAdmin) {
		switch (access) {
			case ShareAccessRights.RoomManager:
				return {
					ChangeOwner: true,
					Copy: false,
					CopyLink: true,
					CopySharedLink: true,
					CopyTo: false,
					Create: false,
					CreateRoomFrom: false,
					Delete: false,
					Download: true,
					Duplicate: false,
					EditAccess: true,
					EditRoom: true,
					Embed: false,
					IndexExport: false,
					Move: false,
					MoveTo: false,
					Mute: true,
					Pin: true,
					Read: true,
					Reconnect: false,
					Rename: true,
					UseChat: true,
				};
			case ShareAccessRights.Collaborator:
				return {
					ChangeOwner: true,
					Copy: false,
					CopyLink: true,
					CopySharedLink: false,
					CopyTo: false,
					Create: false,
					CreateRoomFrom: false,
					Delete: false,
					Download: true,
					Duplicate: false,
					EditAccess: false,
					EditRoom: false,
					Embed: false,
					IndexExport: false,
					Move: false,
					MoveTo: false,
					Mute: true,
					Pin: true,
					Read: true,
					Reconnect: false,
					Rename: false,
					UseChat: true,
				};
			case ShareAccessRights.None:
				return {
					ChangeOwner: true,
					Copy: false,
					CopyLink: true,
					CopySharedLink: false,
					CopyTo: false,
					Create: false,
					CreateRoomFrom: false,
					Delete: false,
					Download: true,
					Duplicate: false,
					EditAccess: false,
					EditRoom: false,
					Embed: false,
					IndexExport: false,
					Move: false,
					MoveTo: false,
					Mute: true,
					Pin: true,
					Read: true,
					Reconnect: false,
					Rename: false,
					UseChat: false,
				};
			default:
				return {};
		}
	} else {
		switch (access) {
			case ShareAccessRights.None:
				return {
					ChangeOwner: true,
					Copy: false,
					CopyLink: true,
					CopySharedLink: true,
					CopyTo: false,
					Create: false,
					CreateRoomFrom: false,
					Delete: true,
					Download: true,
					Duplicate: false,
					EditAccess: true,
					EditRoom: true,
					Embed: false,
					IndexExport: false,
					Move: false,
					MoveTo: false,
					Mute: true,
					Pin: true,
					Read: true,
					Reconnect: false,
					Rename: true,
					UseChat: true,
				};
			case ShareAccessRights.RoomManager:
				return {
					ChangeOwner: false,
					Copy: false,
					CopyLink: true,
					CopySharedLink: true,
					CopyTo: false,
					Create: false,
					CreateRoomFrom: false,
					Delete: false,
					Download: true,
					Duplicate: false,
					EditAccess: true,
					EditRoom: true,
					Embed: false,
					IndexExport: false,
					Move: false,
					MoveTo: false,
					Mute: true,
					Pin: true,
					Read: true,
					Reconnect: false,
					Rename: true,
					UseChat: true,
				};
			case ShareAccessRights.Collaborator:
				return {
					ChangeOwner: false,
					Copy: false,
					CopyLink: true,
					CopySharedLink: false,
					CopyTo: false,
					Create: false,
					CreateRoomFrom: false,
					Delete: false,
					Download: true,
					Duplicate: false,
					EditAccess: false,
					EditRoom: false,
					Embed: false,
					IndexExport: false,
					Move: false,
					MoveTo: false,
					Mute: true,
					Pin: true,
					Read: true,
					Reconnect: false,
					Rename: false,
					UseChat: true,
				};
			default:
				return {};
		}
	}
};

const getListWithCreate = ({
	access,
	inRoom,
	isDocAdmin,
}: {
	access?: ShareAccessRights;
	inRoom?: boolean;
	isDocAdmin?: boolean;
}) => {
	const security = getItemsSecurity(access, isDocAdmin);
	return {
		response: {
			files: [],
			folders: [
				{
					parentId: 224866,
					filesCount: 1,
					foldersCount: 0,
					new: 0,
					mute: false,
					tags: [],
					logo: {
						original: "",
						large: "",
						medium: "",
						small: "",
						color: "1FCECB",
					},
					pinned: false,
					roomType: 9,
					private: false,
					indexing: false,
					denyDownload: false,
					inRoom,
					usedSpace: 35851,
					fileEntryType: 1,
					chatSettings: {
						providerId: 0,
						prompt: "",
					},
					id: 251365,
					rootFolderId: 224866,
					canShare: true,
					security,
					availableShareRights: {
						ExternalLink: ["Editing", "Review", "Comment", "Read", "None"],
						PrimaryExternalLink: [
							"Editing",
							"Review",
							"Comment",
							"Read",
							"None",
						],
					},
					title: "AI agent",
					access,
					sharedBy: {
						id: "4a515a15-d4d6-4b8e-828e-e0586f18f3a3",
						displayName: "profile removed",
						avatar:
							"/static/images/default_user_photo_size_82-82.png?hash=1906105280",
						avatarOriginal:
							"/static/images/default_user_photo_size_200-200.png?hash=1906105280",
						avatarMax:
							"/static/images/default_user_photo_size_200-200.png?hash=1906105280",
						avatarMedium:
							"/static/images/default_user_photo_size_48-48.png?hash=1906105280",
						avatarSmall:
							"/static/images/default_user_photo_size_32-32.png?hash=1906105280",
						profileUrl: "",
						hasAvatar: false,
						isAnonim: false,
					},
					ownedBy: {
						id: "487b33be-9a9c-4270-a61f-d23d2e4f22e4",
						displayName: "asdasd asdadsads",
						avatar:
							"/static/images/default_user_photo_size_82-82.png?hash=1927501797",
						avatarOriginal:
							"/static/images/default_user_photo_size_200-200.png?hash=1927501797",
						avatarMax:
							"/static/images/default_user_photo_size_200-200.png?hash=1927501797",
						avatarMedium:
							"/static/images/default_user_photo_size_48-48.png?hash=1927501797",
						avatarSmall:
							"/static/images/default_user_photo_size_32-32.png?hash=1927501797",
						profileUrl: "",
						hasAvatar: false,
						isAnonim: false,
					},
					shared: false,
					sharedForUser: false,
					parentShared: false,
					shortWebUrl: "",
					created: "2025-12-04T14:44:43.0000000+05:00",
					createdBy: {
						id: "487b33be-9a9c-4270-a61f-d23d2e4f22e4",
						displayName: "asdasd asdadsads",
						avatar:
							"/static/images/default_user_photo_size_82-82.png?hash=1927501797",
						avatarOriginal:
							"/static/images/default_user_photo_size_200-200.png?hash=1927501797",
						avatarMax:
							"/static/images/default_user_photo_size_200-200.png?hash=1927501797",
						avatarMedium:
							"/static/images/default_user_photo_size_48-48.png?hash=1927501797",
						avatarSmall:
							"/static/images/default_user_photo_size_32-32.png?hash=1927501797",
						profileUrl: "",
						hasAvatar: false,
						isAnonim: false,
					},
					updated: "2025-12-10T14:13:36.0000000+05:00",
					rootFolderType: 34,
					updatedBy: {
						id: "487b33be-9a9c-4270-a61f-d23d2e4f22e4",
						displayName: "asdasd asdadsads",
						avatar:
							"/static/images/default_user_photo_size_82-82.png?hash=1927501797",
						avatarOriginal:
							"/static/images/default_user_photo_size_200-200.png?hash=1927501797",
						avatarMax:
							"/static/images/default_user_photo_size_200-200.png?hash=1927501797",
						avatarMedium:
							"/static/images/default_user_photo_size_48-48.png?hash=1927501797",
						avatarSmall:
							"/static/images/default_user_photo_size_32-32.png?hash=1927501797",
						profileUrl: "",
						hasAvatar: false,
						isAnonim: false,
					},
				},
			],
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
				id: 224866,
				rootFolderId: 224866,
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
				title: "AI agents",
				access: 0,
				shared: false,
				sharedForUser: false,
				parentShared: false,
				shortWebUrl: "",
				created: "2025-12-08T21:08:15.0000000+08:00",
				createdBy: {
					id: "66faa6e4-f133-11ea-b126-00ffeec8b4ef",
					displayName: "Administrator ",
					avatar:
						"/static/images/default_user_photo_size_82-82.png?hash=1731136677",
					avatarOriginal:
						"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
					avatarMax:
						"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
					avatarMedium:
						"/static/images/default_user_photo_size_48-48.png?hash=1731136677",
					avatarSmall:
						"/static/images/default_user_photo_size_32-32.png?hash=1731136677",
					profileUrl: `${BASE_URL}/accounts/people/filter?search=test@gmail.com`,
					hasAvatar: false,
					isAnonim: false,
				},
				updated: "2025-12-08T21:08:15.0000000+08:00",
				rootFolderType: 34,
				updatedBy: {
					id: "66faa6e4-f133-11ea-b126-00ffeec8b4ef",
					displayName: "Administrator ",
					avatar:
						"/static/images/default_user_photo_size_82-82.png?hash=1731136677",
					avatarOriginal:
						"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
					avatarMax:
						"/static/images/default_user_photo_size_200-200.png?hash=1731136677",
					avatarMedium:
						"/static/images/default_user_photo_size_48-48.png?hash=1731136677",
					avatarSmall:
						"/static/images/default_user_photo_size_32-32.png?hash=1731136677",
					profileUrl: `${BASE_URL}/accounts/people/filter?search=test@gmail.com`,
					hasAvatar: false,
					isAnonim: false,
				},
			},
			pathParts: [
				{
					id: 224866,
					title: "AI agents",
					folderType: 34,
				},
			],
			startIndex: 0,
			count: 1,
			total: 1,
			new: 0,
		},
		count: 1,
		links: [
			{
				href: `${BASE_URL}/${API_PREFIX}/${PATH_AI_AGENTS}`,
				action: "GET",
			},
		],
		status: 0,
		statusCode: 200,
	};
};

/**
 * Overrides `Create` on the section root the list came back under.
 *
 * That one flag is what the whole create affordance hangs off — the "New agent"
 * header button and the create tile both read it (getSectionCreateButton →
 * getFolderModel → `security.Create`) — and the server answers it per role: an
 * agent list fetched by someone who cannot manage agents comes back with
 * `Create: false`. The canned payloads here all say `true`, so a test standing
 * in as anybody else has to say otherwise.
 */
type RootParams = { canCreate?: boolean; rootAccess?: ShareAccessRights };

const withRoot = <T,>(payload: T, { canCreate, rootAccess }: RootParams): T => {
	if (canCreate === undefined && rootAccess === undefined) return payload;

	const list = payload as unknown as {
		response: {
			current: { access?: number; security: Record<string, boolean> };
		};
	};

	return {
		...list,
		response: {
			...list.response,
			current: {
				...list.response.current,
				...(rootAccess !== undefined && { access: rootAccess }),
				...(canCreate !== undefined && {
					security: { ...list.response.current.security, Create: canCreate },
				}),
			},
		},
	} as unknown as T;
};

export const aiAgentsResolver = ({
	withCreate,
	withListCreate,
	aiAccess,
	inRoom = true,
	isDocAdmin,
	canCreate,
	rootAccess,
}: {
	withCreate?: boolean;
	withListCreate?: boolean;
	aiAccess?: ShareAccessRights;
	inRoom?: boolean;
	isDocAdmin?: boolean;
	canCreate?: boolean;
	rootAccess?: ShareAccessRights;
}) => {
	const root = { canCreate, rootAccess };

	if (aiAccess !== undefined) {
		return new Response(
			JSON.stringify(
				withRoot(
					getListWithCreate({ access: aiAccess, inRoom, isDocAdmin }),
					root,
				),
			),
		);
	}
	if (withCreate) {
		return new Response(
			JSON.stringify(withRoot(successEmptyWithCreate, root)),
		);
	}
	if (withListCreate) {
		return new Response(
			JSON.stringify(withRoot(successListWithCreate, root)),
		);
	}
	return new Response(JSON.stringify(withRoot(successEmpty, root)));
};

export const aiAgentsHandler = (
	port: string,
	{
		withCreate,
		withListCreate,
		aiAccess,
		inRoom,
		isDocAdmin,
		canCreate,
		rootAccess,
	}: {
		withCreate?: boolean;
		withListCreate?: boolean;
		aiAccess?: ShareAccessRights;
		inRoom?: boolean;
		isDocAdmin?: boolean;
		/**
		 * `security.Create` on the AI agents root. Left out, the payload's own
		 * value stands.
		 */
		canCreate?: boolean;
		rootAccess?: ShareAccessRights;
	} = {},
) => {
	return http.get(`${BASE_URL}:${port}/${API_PREFIX}/${PATH_AI_AGENTS}`, () => {
		return aiAgentsResolver({
			withCreate,
			withListCreate,
			aiAccess,
			inRoom,
			isDocAdmin,
			canCreate,
			rootAccess,
		});
	});
};

// GET files/folder/:id of an agent's room: the folder with its room type,
// which the SDK agent page reads before it opens the room.
export const aiAgentRoomInfoHandler = (port: string) =>
	http.get(
		`${BASE_URL}:${port}/${API_PREFIX}/files/folder/:id`,
		({ params }) =>
			new Response(
				JSON.stringify({
					response: {
						...successListWithCreate.response.folders[0],
						id: Number(params.id),
					},
				}),
			),
	);

export const aiAgentGetByIdHandler = (
	port: string,
	agent: Record<string, unknown> | null = successListWithCreate.response
		.folders[0],
) =>
	http.get(
		`${BASE_URL}:${port}/${API_PREFIX}/${PATH_AI_AGENTS}/:id`,
		({ params }) => {
			if (!agent) return new Response(null, { status: 404 });
			return new Response(
				JSON.stringify({ response: { ...agent, id: Number(params.id) } }),
			);
		},
	);
