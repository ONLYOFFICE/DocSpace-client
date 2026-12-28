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

import { getFolderInfo } from "@docspace/shared/api/files";
import FilesFilter from "@docspace/shared/api/files/filter";
import { RoomsType, SortByFieldName } from "@docspace/shared/enums";

/**
 * The sort an open knowledge base starts with, and returns to when its
 * filter is cleared: by when its files and websites were added, newest
 * first. The default of the other lists, the last modification, is no sort
 * a knowledge base offers, as a website has none.
 */
export const setKnowledgeBaseSort = (filter: FilesFilter) => {
  filter.sortBy = SortByFieldName.CreationDate;
  filter.sortOrder = FilesFilter.getDefault().sortOrder;
};

/**
 * The sort of a room of the AI section opened by an address that names none:
 * a link of the chat or of an agent's sources, or a saved one. The address
 * does not tell the type of the room, so the room is asked for, and a
 * knowledge base gets its own sort in place of the default of the filter.
 * An address with a sort keeps it, and so does a room that cannot be read:
 * the list reports that itself.
 */
export const setKnowledgeBaseSortOfLink = async (
  filter: FilesFilter,
  search: string,
) => {
  if (new URLSearchParams(search).has("sortby")) return;

  const room = await getFolderInfo(filter.folder, true).catch(() => null);

  if (room && "roomType" in room && room.roomType === RoomsType.KnowledgeRoom)
    setKnowledgeBaseSort(filter);
};
