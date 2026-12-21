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

import {
  filesSettingsHandler,
  filesSettingsUnauthorizedHandler,
  privateRoomLinksHandler,
  showQuickActionsHandler,
  changeDeleteConfirmHandler,
} from "./filesSettings";
import { foldersTreeHandler } from "./foldersTree";
import { filesUsedSpaceHandler } from "./filesUsedSpace";
import {
  folderHandler,
  folderInfoHandler,
  folderPathHandler,
  thirdPartyCreateFileHandler,
  thirdPartyFolderHandler,
} from "./folder";
import {
  validatePublicRoomKeyHandler,
  validatePublicRoomKeyPasswordHandler,
} from "./validatePublicRoomKey";
import { validatePublicRoomPasswordHandler } from "./validatePublicRoomPassword";
import {
  emptyFormsRootHandler,
  roomListHandler,
  roomListResolver,
  roomListSearchUnauthorizedHandler,
  createRoomHandler,
} from "./roomList";
import {
  roomPrimaryLinkHandler,
  roomPrimaryLinkUnauthorizedHandler,
  roomLinksHandler,
  roomLinkSetHandler,
  roomFilePrimaryLinkHandler,
  roomFileGetPrimaryLinkHandler,
  roomFileLinksHandler,
  roomContentHandler,
  roomInfoHandler,
  makeRoomLink,
} from "./roomLinks";
import { getEmptyInvitationLink } from "./roomInvite";
import {
  externalLinksHandler,
  primaryLinkHandler,
  editExternalLinkHandler,
  fileSharedUsersHandler,
  externalFolderLinksHandler,
  folderSharedUsersHandler,
} from "./externalLinks";
import { thirdPartyCapabilitiesHandler } from "./thirdPartyCapabilities";
import { thirdPartyHandler } from "./thirdParty";
import { sharedWithMeHandler } from "./sharedWithMe";
import { shareHandler } from "./share";
import { rootHandler } from "./root";
import { recentHandler } from "./recent";
import { myDocumentsHandler, myHandler, getFileInfoHandler } from "./documents";
import { docServiceHandlers } from "./docservice";
import {
  favoritesHandler,
  addFileToFavoritesHandler,
  getFileHandler,
  deleteFavoritesHandler,
} from "./favorites";
import {
  defaultTemplatesHandler,
  defaultTemplatesSetHandler,
  defaultTemplatesResetHandler,
} from "./defaultTemplates";
import {
  filesWithEditorsHandler,
  filesWithManyEditorsHandler,
} from "./editorsTooltip";
import {
  roomGroupsHandler,
  roomGroupByIdHandler,
  createRoomGroupHandler,
  updateRoomGroupHandler,
  deleteRoomGroupHandler,
  updateRoomGroupIconHandler,
} from "./roomGroups";
import { encryptedFilesHandlers } from "./encryptedFiles";
import {
  privateRoomListHandler,
  privateSectionHandler,
} from "./privateRoomList";
import { roomsNewsHandler } from "./roomsNews";
import {
  folderHistoryHandler,
  folderHistoryReportHandlers,
} from "./folderHistory";

export { TypeFolder } from "./folder";
export { TypeRoomList } from "./roomList";
export {
  EMPTY_ENTRY_METADATA,
  ENTRY_METADATA,
  METADATA_FIELD,
  METADATA_OPTION,
  METADATA_TEMPLATES,
  entryMetadataHandler,
  entryMetadataSaveHandlers,
  entryTemplateHandlers,
  metadataCascadeHandlers,
  metadataTemplatesHandlers,
  myDocumentsMetadataFilterHandler,
} from "./metadata";
export {
  encryptedFilesHandlers,
  forgetRoomsOfPort,
  type EncryptedFileKey,
  type EncryptedFileSeed,
  type EncryptedFileRecord,
  type UploadSessionRecord,
  type EncryptedFilesHandlerHandle,
  type EncryptedFilesHandlerOptions,
} from "./encryptedFiles";
export {
  privateRoomListHandler,
  privateSectionHandler,
  type PrivateRoomListOptions,
  type PrivateSectionOptions,
} from "./privateRoomList";
export { roomsNewsHandler, type RoomsNewsRoom } from "./roomsNews";
export { emptyTemplateHandler } from "./emptyTemplate";

export {
  type FolderHistoryFeedSeed,
  type FolderHistoryHandlerHandle,
  type FolderHistoryHandlerOptions,
  type FolderHistoryRequestLog,
  type FolderHistoryReportHandle,
  type FolderHistoryReportHandlerOptions,
  type FolderHistoryReportRequestLog,
} from "./folderHistory";

export {
  foldersTreeHandler,
  filesSettingsHandler,
  filesSettingsUnauthorizedHandler,
  privateRoomLinksHandler,
  showQuickActionsHandler,
  changeDeleteConfirmHandler,
  validatePublicRoomKeyHandler,
  emptyFormsRootHandler,
  roomListHandler,
  roomListSearchUnauthorizedHandler,
  roomPrimaryLinkHandler,
  roomPrimaryLinkUnauthorizedHandler,
  roomLinksHandler,
  roomLinkSetHandler,
  roomFilePrimaryLinkHandler,
  roomFileGetPrimaryLinkHandler,
  roomFileLinksHandler,
  roomContentHandler,
  roomInfoHandler,
  makeRoomLink,
  folderHandler,
  folderInfoHandler,
  folderPathHandler,
  thirdPartyCreateFileHandler,
  thirdPartyFolderHandler,
  validatePublicRoomPasswordHandler,
  roomListResolver,
  externalLinksHandler,
  primaryLinkHandler,
  editExternalLinkHandler,
  fileSharedUsersHandler,
  externalFolderLinksHandler,
  folderSharedUsersHandler,
  createRoomHandler,
  thirdPartyCapabilitiesHandler,
  thirdPartyHandler,
  sharedWithMeHandler,
  shareHandler,
  rootHandler,
  recentHandler,
  myDocumentsHandler,
  myHandler,
  getFileInfoHandler,
  docServiceHandlers,
  favoritesHandler,
  addFileToFavoritesHandler,
  getFileHandler,
  deleteFavoritesHandler,
  validatePublicRoomKeyPasswordHandler,
  defaultTemplatesHandler,
  defaultTemplatesSetHandler,
  defaultTemplatesResetHandler,
  filesWithEditorsHandler,
  filesWithManyEditorsHandler,
  roomGroupsHandler,
  roomGroupByIdHandler,
  createRoomGroupHandler,
  updateRoomGroupHandler,
  deleteRoomGroupHandler,
  updateRoomGroupIconHandler,
  getEmptyInvitationLink,
  folderHistoryHandler,
  folderHistoryReportHandlers,
  filesUsedSpaceHandler,
};

// Note: recentHandler, sharedWithMeHandler, favoritesHandler are NOT included here
// because they use files/:id pattern which conflicts with folderHandler.
// They should be added explicitly in tests that need them.

export const filesHandlers = (port: string) => [
  // Ahead of the folder handlers: their `files/:id` pattern also swallows
  // named endpoints under files/, and the first match wins.
  filesUsedSpaceHandler(port),
  //foldersTreeHandler(port),
  rootHandler(port),
  filesSettingsHandler(port),
  showQuickActionsHandler(port),
  changeDeleteConfirmHandler(port),
  validatePublicRoomKeyHandler(port),
  roomListHandler(port),
  folderHandler(port),
  folderInfoHandler(port),
  validatePublicRoomPasswordHandler(port),
  thirdPartyCapabilitiesHandler(port),
  thirdPartyHandler(port),
  shareHandler(port),
  externalFolderLinksHandler(port),
  folderSharedUsersHandler(port),
  getFileInfoHandler(port),
  docServiceHandlers(port),
  addFileToFavoritesHandler(port),
  getFileHandler(port),
  deleteFavoritesHandler(port),
  validatePublicRoomKeyPasswordHandler(port),
  defaultTemplatesHandler(port),
  defaultTemplatesSetHandler(port),
  roomGroupsHandler(port, false),
  updateRoomGroupIconHandler(port),
  roomGroupByIdHandler(port),
  createRoomGroupHandler(port),
  updateRoomGroupHandler(port),
  deleteRoomGroupHandler(port),
];
