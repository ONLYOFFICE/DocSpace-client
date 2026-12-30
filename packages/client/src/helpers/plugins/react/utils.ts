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

// Narrows portal entities down to the fields the plugin runtime exposes.

import { decode } from "he";

import { RoomsType } from "@docspace/shared/enums";
import { isFolder, isRoom } from "@docspace/shared/utils/typeGuards";
import type { TGroup } from "@docspace/shared/api/groups/types";
import type { TUser } from "@docspace/shared/api/people/types";
import type { TRoom } from "@docspace/shared/api/rooms/types";
import type { TFile, TFolder } from "@docspace/shared/api/files/types";
import {
  ContactType,
  RoomsType as PluginRoomsType,
} from "@onlyoffice/docspace-plugin-sdk";
import type {
  TCurrentContact,
  TCurrentUser,
  TCurrentFile,
} from "@onlyoffice/docspace-plugin-sdk/react";

export const pluginRoomTypes: Partial<Record<RoomsType, PluginRoomsType>> = {
  [RoomsType.FormRoom]: PluginRoomsType.FormRoom,
  [RoomsType.EditingRoom]: PluginRoomsType.EditingRoom,
  [RoomsType.CustomRoom]: PluginRoomsType.CustomRoom,
  [RoomsType.PublicRoom]: PluginRoomsType.PublicRoom,
  [RoomsType.VirtualDataRoom]: PluginRoomsType.VirtualDataRoom,
};

export function toCurrentUser(user: TUser): TCurrentUser {
  return {
    id: user.id,
    displayName: user.displayName,
    email: user.email,
    isOwner: !!user.isOwner,
    isAdmin: !!user.isAdmin,
    isRoomAdmin: !!user.isRoomAdmin,
  };
}

// The server sends the names of people HTML-encoded, those of groups as they are.
export function toCurrentPerson(
  user: Pick<TUser, "id" | "displayName" | "email" | "isVisitor">,
): TCurrentContact {
  return {
    id: user.id,
    displayName: decode(user.displayName || "").trim() || user.email,
    email: user.email,
    type: user.isVisitor ? ContactType.guest : ContactType.member,
  };
}

export function toCurrentGroup(
  group: Pick<TGroup, "id" | "name">,
): TCurrentContact {
  return {
    id: group.id,
    displayName: group.name,
    type: ContactType.group,
  };
}

export function toCurrentFile(
  selection: TRoom | TFile | TFolder,
): TCurrentFile {
  const room = isRoom(selection);

  return {
    id: selection.id,
    title: selection.title,
    fileExst: "fileExst" in selection ? selection.fileExst : undefined,
    isFolder: isFolder(selection),
    isRoom: room,
    roomType: room
      ? (pluginRoomTypes[selection.roomType] ?? String(selection.roomType))
      : undefined,
  };
}
