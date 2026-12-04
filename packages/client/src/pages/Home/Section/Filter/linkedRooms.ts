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

import { getRoomInfo, getRooms } from "@docspace/shared/api/rooms";
import RoomsFilter from "@docspace/shared/api/rooms/filter";
import { RoomSearchArea, RoomsType } from "@docspace/shared/enums";
import type { TTranslation } from "@docspace/shared/types";

export const SKILL_SET_FILTER_GROUP = "filter-skill-set";

export const KNOWLEDGE_BASE_FILTER_GROUP = "filter-knowledge-base";

const LIST_PAGE_COUNT = 100;

export type TLinkedRoom = { id: number | string; title: string };

export type TLinkedRooms = {
  skillSets: TLinkedRoom[];
  knowledgeBases: TLinkedRoom[];
};

type TFilterValue = { key: unknown; group: string };

type TLinkedRoomsFields = Pick<RoomsFilter, "skillSetId" | "knowledgeBaseId">;

const fetchRoomsOfType = async (
  roomType: RoomsType,
): Promise<TLinkedRoom[]> => {
  const filter = RoomsFilter.clean();
  filter.searchArea = RoomSearchArea.AiHub;
  filter.type = [String(roomType)];
  filter.pageCount = LIST_PAGE_COUNT;

  const { folders } = await getRooms(filter);

  return folders
    .map(({ id, title }) => ({ id, title }))
    .sort((a, b) => a.title.localeCompare(b.title));
};

export const fetchLinkedRooms = async (): Promise<TLinkedRooms> => {
  const [skillSets, knowledgeBases] = await Promise.all([
    fetchRoomsOfType(RoomsType.InstructionsRoom).catch(() => []),
    fetchRoomsOfType(RoomsType.KnowledgeRoom).catch(() => []),
  ]);

  return { skillSets, knowledgeBases };
};

const toGroup = (
  group: string,
  label: string,
  rooms: TLinkedRoom[],
  isLast: boolean,
) =>
  rooms.length
    ? [
        { key: group, group, label, isHeader: true, isLast },
        ...rooms.map((room) => ({
          id: `${group}-${room.id}`,
          key: String(room.id),
          group,
          label: room.title,
        })),
      ]
    : [];

export const getLinkedRoomsFilterOptions = (
  t: TTranslation,
  { skillSets, knowledgeBases }: TLinkedRooms,
  isLast: boolean,
) => [
  ...toGroup(
    SKILL_SET_FILTER_GROUP,
    t("Common:SkillSets"),
    skillSets,
    isLast && !knowledgeBases.length,
  ),
  ...toGroup(
    KNOWLEDGE_BASE_FILTER_GROUP,
    t("Common:AIProjectKnowledgeRooms"),
    knowledgeBases,
    isLast,
  ),
];

const getGroupKey = (data: TFilterValue[], group: string) => {
  const key = data.find((item) => item.group === group)?.key;
  return key === undefined || key === null ? null : String(key);
};

export const applyLinkedRoomsFilter = (
  filter: TLinkedRoomsFields,
  data: TFilterValue[],
) => {
  filter.skillSetId = getGroupKey(data, SKILL_SET_FILTER_GROUP);
  filter.knowledgeBaseId = getGroupKey(data, KNOWLEDGE_BASE_FILTER_GROUP);
};

export const dropLinkedRoomChip = (
  filter: TLinkedRoomsFields,
  group: string,
) => {
  if (group === SKILL_SET_FILTER_GROUP) filter.skillSetId = null;
  if (group === KNOWLEDGE_BASE_FILTER_GROUP) filter.knowledgeBaseId = null;
};

const getRoomTitle = (id: string) =>
  getRoomInfo(id)
    .then((room) => room.title)
    .catch(() => id);

export const getLinkedRoomsSelectedItems = async ({
  skillSetId,
  knowledgeBaseId,
}: TLinkedRoomsFields) => {
  const selected = [
    { id: skillSetId, group: SKILL_SET_FILTER_GROUP },
    { id: knowledgeBaseId, group: KNOWLEDGE_BASE_FILTER_GROUP },
  ].filter((item): item is { id: string; group: string } => !!item.id);

  return Promise.all(
    selected.map(async ({ id, group }) => ({
      key: id,
      group,
      label: await getRoomTitle(id),
    })),
  );
};
