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

// Shared classification of the current Home section for the "quick actions"
// banner (ported from the SDK). Used by both the section layout (to decide
// which set of action tiles to render) and the section header (to hide the
// redundant `+` button across the whole Files/Rooms experience). Keeping the
// logic in one place guarantees the layout and the header always agree.

export type QuickActionsSection =
  // Personal files ("My documents") or a regular (non-private) room: offer the
  // four file-creation tiles (document / spreadsheet / presentation / PDF).
  | "files"
  // Rooms list root: offer the create-room tile (+ disabled use-template tile).
  | "rooms"
  // Forms section root: offer the collect-forms tile + from-template tile.
  | "forms"
  // Inside a Form Filling room (or its subfolders): only PDF forms can be
  // created here, so offer the single blank-PDF-form tile.
  | "form-room"
  // Private room: file-creation tiles wired to the client-side encryption flow.
  | "private"
  // Archive / trash / templates / favorites / recent / contacts / profile /
  // settings: no quick-actions banner.
  | null;

export type SectionFlags = {
  // Folder-type getters from TreeFoldersStore (current selected folder).
  isDocumentsFolder?: boolean; // rootFolderType === USER ("My documents" tree)
  isRoom?: boolean; // anywhere inside the Rooms tree
  isFormRoom?: boolean; // inside a Form Filling room (root or its subfolders)
  isRoomsFolder?: boolean; // exactly the rooms list root
  isPrivacyFolder?: boolean; // inside an encrypted/private room
  isArchiveFolder?: boolean;
  isRecycleBinFolder?: boolean;
  isTemplatesFolder?: boolean;
  isFavoritesFolder?: boolean;
  isRecentFolder?: boolean;
  // View-level flags (already computed in Home/Header).
  isFormsSection?: boolean; // the "Forms" section root (CategoryType.Forms)
  isPrivateRoomsSection?: boolean; // the Private list address (CategoryType.PrivateRooms)
  isPrivateRoute?: boolean; // any `/encrypted-rooms` address
  // The "AI Rooms" section root and an AI project room: no tile set applies
  // (the room tiles are the ordinary room types; a project holds no files).
  isAiProjectsSection?: boolean;
  isContactsPage?: boolean;
  isProfile?: boolean;
  isSettingsPage?: boolean;
};

// Returns which quick-actions tile set (if any) applies to the current section.
export const getQuickActionsSection = (
  flags: SectionFlags,
): QuickActionsSection => {
  const {
    isDocumentsFolder,
    isRoom,
    isFormRoom,
    isRoomsFolder,
    isPrivacyFolder,
    isArchiveFolder,
    isRecycleBinFolder,
    isTemplatesFolder,
    isFavoritesFolder,
    isRecentFolder,
    isFormsSection,
    isPrivateRoomsSection,
    isPrivateRoute,
    isAiProjectsSection,
    isContactsPage,
    isProfile,
    isSettingsPage,
  } = flags;

  // Never inside non-files areas or read-only / special folders.
  if (isContactsPage || isProfile || isSettingsPage) return null;
  if (isAiProjectsSection) return null;
  if (
    isArchiveFolder ||
    isRecycleBinFolder ||
    isTemplatesFolder ||
    isFavoritesFolder ||
    isRecentFolder
  )
    return null;

  // Forms section root → collect-forms + from-template tiles.
  if (isFormsSection) return "forms";

  // Private list root → no banner: the create button of the section creates
  // the private room. It is a Rooms list root too, so it must be checked
  // first; a room named by the list address's query is not.
  // Spec: private-rooms/sidebar-section, "Quick actions in the section"
  if (isPrivateRoomsSection && isRoomsFolder) return null;

  // Rooms list root → room tiles. A `/encrypted-rooms` address still holding the rooms
  // root, as under its no-access view, gets none.
  // Spec: private-rooms/sidebar-section, "Navigation up and out stays in the section"
  if (isRoomsFolder) return isPrivateRoute ? null : "rooms";

  // Encrypted/private room → handled separately (no banner for now).
  if (isPrivacyFolder) return "private";

  // Inside a Form Filling room → only PDF forms can be created, so this must
  // be checked before the generic room/files fallback (a FormRoom is also a
  // `isRoom`, which would otherwise show the regular file-creation tiles).
  if (isFormRoom) return "form-room";

  // "My documents" tree or inside a regular room → file tiles.
  if (isDocumentsFolder || isRoom) return "files";

  return null;
};

export const isEmptyRoomGroup = ({
  isEmptyPage,
  roomsFilterGroupId,
  isRoomsFolder,
  isFormsSection,
}: {
  isEmptyPage?: boolean;
  roomsFilterGroupId?: number | string | null;
  isRoomsFolder?: boolean;
  isFormsSection?: boolean;
}): boolean =>
  !!isEmptyPage && !!roomsFilterGroupId && !!(isRoomsFolder || isFormsSection);

// Whether the current section belongs to the Files/Rooms experience. The `+`
// header button is hidden across ALL of these (including archive / trash /
// templates / favorites / recent), per product decision — the quick-actions
// tiles replace creation there.
export const isFilesRoomsArea = (flags: SectionFlags): boolean => {
  const { isContactsPage, isProfile, isSettingsPage } = flags;

  if (isContactsPage || isProfile || isSettingsPage) return false;

  return true;
};
