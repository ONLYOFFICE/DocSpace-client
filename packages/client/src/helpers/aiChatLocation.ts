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

import { isAgent } from "./aiWorkspace";

/** Where the chat is open: the room or folder its rounds are sent with. */
export type TChatLocation = {
  id: string;
  name: string;
  kind: "room" | "folder";
};

/**
 * The chat's location by name, as the chat is told it (`contextFolder` of
 * the chat providers, which keep it among the chat's data sources): from the
 * id the rounds are sent with and what the folder's path says of it, its
 * name and, for a room, its type. `null` without an id or before the name is
 * known, and for an agent's room: an agent's page has no location, and until
 * the agent is read its room is still the selected folder - connected then,
 * it would be remembered as the folder the agent's chat works in.
 */
export const toChatLocation = (
  id: string | undefined,
  name: string | undefined,
  roomType: number | null | undefined,
): TChatLocation | null =>
  !id || !name || isAgent({ roomType })
    ? null
    : { id, name, kind: roomType == null ? "folder" : "room" };
