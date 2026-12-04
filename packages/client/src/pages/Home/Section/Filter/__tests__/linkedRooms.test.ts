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

import RoomsFilter from "@docspace/shared/api/rooms/filter";
import { RoomSearchArea, RoomsType } from "@docspace/shared/enums";
import type { TTranslation } from "@docspace/shared/types";

import {
  KNOWLEDGE_BASE_FILTER_GROUP,
  SKILL_SET_FILTER_GROUP,
  applyLinkedRoomsFilter,
  dropLinkedRoomChip,
  fetchLinkedRooms,
  getLinkedRoomsFilterOptions,
  getLinkedRoomsSelectedItems,
} from "../linkedRooms";

const api = vi.hoisted(() => ({
  getRooms: vi.fn(),
  getRoomInfo: vi.fn(),
}));

vi.mock("@docspace/shared/api/rooms", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@docspace/shared/api/rooms")>()),
  getRooms: api.getRooms,
  getRoomInfo: api.getRoomInfo,
}));

const t: TTranslation = (key) => key;

const roomsOf = (filter: RoomsFilter) => {
  const type = Array.isArray(filter.type) ? filter.type[0] : filter.type;
  return type === String(RoomsType.InstructionsRoom)
    ? [
        { id: 12, title: "Writing" },
        { id: 11, title: "Review" },
      ]
    : [{ id: 21, title: "Contracts" }];
};

describe("fetchLinkedRooms", () => {
  beforeEach(() => {
    api.getRooms.mockImplementation(async (filter: RoomsFilter) => ({
      folders: roomsOf(filter),
    }));
  });

  it("lists the skill sets and the knowledge bases of the AI section by title", async () => {
    const rooms = await fetchLinkedRooms();

    expect(rooms.skillSets).toEqual([
      { id: 11, title: "Review" },
      { id: 12, title: "Writing" },
    ]);
    expect(rooms.knowledgeBases).toEqual([{ id: 21, title: "Contracts" }]);

    const asked = api.getRooms.mock.calls.map(([filter]) => filter);
    expect(asked.map((filter) => filter.searchArea)).toEqual([
      RoomSearchArea.AiHub,
      RoomSearchArea.AiHub,
    ]);
    expect(asked.map((filter) => filter.type)).toEqual([
      [String(RoomsType.InstructionsRoom)],
      [String(RoomsType.KnowledgeRoom)],
    ]);
  });

  it("leaves a list that failed to load empty", async () => {
    api.getRooms.mockImplementation(async (filter: RoomsFilter) => {
      if (filter.type?.includes(String(RoomsType.KnowledgeRoom))) {
        throw new Error("Network Error");
      }
      return { folders: roomsOf(filter) };
    });

    const rooms = await fetchLinkedRooms();

    expect(rooms.skillSets).toHaveLength(2);
    expect(rooms.knowledgeBases).toEqual([]);
  });
});

describe("getLinkedRoomsFilterOptions", () => {
  const rooms = {
    skillSets: [{ id: 11, title: "Review" }],
    knowledgeBases: [{ id: 21, title: "Contracts" }],
  };

  it("offers a group of skill sets and a group of knowledge bases", () => {
    const options = getLinkedRoomsFilterOptions(t, rooms, true);

    expect(options).toEqual([
      {
        key: SKILL_SET_FILTER_GROUP,
        group: SKILL_SET_FILTER_GROUP,
        label: "Common:SkillSets",
        isHeader: true,
        isLast: false,
      },
      {
        id: `${SKILL_SET_FILTER_GROUP}-11`,
        key: "11",
        group: SKILL_SET_FILTER_GROUP,
        label: "Review",
      },
      {
        key: KNOWLEDGE_BASE_FILTER_GROUP,
        group: KNOWLEDGE_BASE_FILTER_GROUP,
        label: "Common:AIProjectKnowledgeRooms",
        isHeader: true,
        isLast: true,
      },
      {
        id: `${KNOWLEDGE_BASE_FILTER_GROUP}-21`,
        key: "21",
        group: KNOWLEDGE_BASE_FILTER_GROUP,
        label: "Contracts",
      },
    ]);
  });

  it("leaves out a group with no room and marks the other as last", () => {
    const options = getLinkedRoomsFilterOptions(
      t,
      { ...rooms, knowledgeBases: [] },
      true,
    );

    expect(options.map((option) => option.group)).toEqual([
      SKILL_SET_FILTER_GROUP,
      SKILL_SET_FILTER_GROUP,
    ]);
    expect(options[0]).toMatchObject({ isHeader: true, isLast: true });
  });

  it("marks no group as last when other groups follow", () => {
    const options = getLinkedRoomsFilterOptions(t, rooms, false);

    expect(options.filter((option) => "isLast" in option && option.isLast)).toEqual([]);
  });
});

describe("applyLinkedRoomsFilter and dropLinkedRoomChip", () => {
  it("take one room of each group from the chosen items", () => {
    const filter = RoomsFilter.getDefault(undefined, RoomSearchArea.AiHub);

    applyLinkedRoomsFilter(filter, [
      { key: "41", group: SKILL_SET_FILTER_GROUP },
      { key: ["Legal"], group: "filter-tags" },
      { key: 42, group: KNOWLEDGE_BASE_FILTER_GROUP },
    ]);

    expect(filter.skillSetId).toBe("41");
    expect(filter.knowledgeBaseId).toBe("42");

    dropLinkedRoomChip(filter, SKILL_SET_FILTER_GROUP);

    expect(filter.skillSetId).toBeNull();
    expect(filter.knowledgeBaseId).toBe("42");

    applyLinkedRoomsFilter(filter, []);

    expect(filter.hasLinkedRoomsFilter()).toBe(false);
  });
});

describe("getLinkedRoomsSelectedItems", () => {
  it("names each chosen room by its title", async () => {
    api.getRoomInfo.mockImplementation(async (id: string) => ({
      id: +id,
      title: id === "41" ? "Review" : "Contracts",
    }));

    const items = await getLinkedRoomsSelectedItems({
      skillSetId: "41",
      knowledgeBaseId: "42",
    });

    expect(items).toEqual([
      { key: "41", group: SKILL_SET_FILTER_GROUP, label: "Review" },
      { key: "42", group: KNOWLEDGE_BASE_FILTER_GROUP, label: "Contracts" },
    ]);
  });

  it("names a room that cannot be read by its id", async () => {
    api.getRoomInfo.mockRejectedValue(new Error("Forbidden"));

    const items = await getLinkedRoomsSelectedItems({
      skillSetId: null,
      knowledgeBaseId: "42",
    });

    expect(items).toEqual([
      { key: "42", group: KNOWLEDGE_BASE_FILTER_GROUP, label: "42" },
    ]);
  });
});
