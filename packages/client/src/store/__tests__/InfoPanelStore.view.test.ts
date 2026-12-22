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

import { describe, expect, it, vi } from "vitest";

// The store pulls in the client i18n bootstrap, which loads locales over HTTP.
vi.mock("SRC_DIR/i18n", () => ({
  default: { t: (key: string) => key, language: "en" },
}));

import { RoomsType } from "@docspace/shared/enums";
import type { UserStore } from "@docspace/shared/store/UserStore";

import { InfoPanelView } from "SRC_DIR/helpers/info-panel";

import InfoPanelStore from "../InfoPanelStore";
import type FilesStore from "../FilesStore";
import type SelectedFolderStore from "../SelectedFolderStore";

/** A store whose open folder is `folder`, with nothing selected in the list. */
const storeIn = (folder: Record<string, unknown>) => {
  const store = new InfoPanelStore({} as UserStore);
  store.selectedFolderStore = {
    isRootFolder: false,
    ...folder,
  } as unknown as SelectedFolderStore;
  store.filesStore = {
    selection: [],
    bufferSelection: null,
  } as unknown as FilesStore;
  store.filesSettingsStore = {
    getIcon: () => "",
  } as unknown as InfoPanelStore["filesSettingsStore"];
  return store;
};

describe("InfoPanelStore.setIsVisible - the tab the panel opens on", () => {
  it("opens a room's own panel on its members", () => {
    const store = storeIn({
      id: 10,
      roomType: RoomsType.CustomRoom,
      parentRoomType: RoomsType.CustomRoom,
    });
    store.setIsVisible(true);
    expect(store.roomsView).toBe("info_members");
  });

  // Spec: ai-agent-page, "Agent info"
  it("opens an agent's page on Context, even for those who manage its members", () => {
    const store = storeIn({
      id: 777310,
      roomType: RoomsType.AiProjectRoom,
      parentRoomType: RoomsType.AiProjectRoom,
    });
    store.setIsVisible(true);
    expect(store.currentRoomsView).toBe("info_context");
  });

  it.each([
    ["a skill set", RoomsType.InstructionsRoom],
    ["a knowledge base", RoomsType.KnowledgeRoom],
  ])("opens %s on Details", (_name, roomType) => {
    const store = storeIn({ id: 12, roomType, parentRoomType: roomType });
    store.setIsVisible(true);
    expect(store.currentRoomsView).toBe("info_details");
  });
});

describe("InfoPanelStore - the tab of an agent, a skill set and a knowledge base", () => {
  const agent = () =>
    storeIn({ id: 5, roomType: RoomsType.AiProjectRoom, isRoom: true });

  it("keeps a tab picked for an agent to agents, and one picked for a room to rooms", () => {
    const store = agent();
    store.setView(InfoPanelView.infoMembers);
    expect(store.currentRoomsView).toBe("info_members");
    expect(store.roomsView).toBe("info_members");

    store.setView(InfoPanelView.infoDetails);
    expect(store.currentRoomsView).toBe("info_details");
    // The rooms' own tab did not follow the agent's.
    expect(store.roomsView).toBe("info_members");

    const room = storeIn({ id: 6, roomType: RoomsType.CustomRoom, isRoom: true });
    room.setView(InfoPanelView.infoHistory);
    expect(room.currentRoomsView).toBe("info_history");
    expect(room.agentView).toBe("info_context");
    expect(room.aiSourceRoomView).toBe("info_details");
  });

  it("puts an agent back on Context when the panel is opened again", () => {
    const store = agent();
    store.setView(InfoPanelView.infoDetails);
    store.setIsVisible(true);
    expect(store.currentRoomsView).toBe("info_context");
  });

  it("opens on the room's own first tab when no tab is named, as Agent info does", () => {
    const store = agent();
    store.setView(InfoPanelView.infoDetails);
    store.setView(undefined as never);
    expect(store.currentRoomsView).toBe("info_context");

    const skillSet = storeIn({ id: 7, roomType: RoomsType.InstructionsRoom });
    skillSet.setView(InfoPanelView.infoMembers);
    skillSet.setView(undefined as never);
    expect(skillSet.currentRoomsView).toBe("info_details");
  });
});

describe("InfoPanelStore - the tab of a skill", () => {
  /** A store with `file` selected in the open skill set `folder`. */
  const storeWith = (file: Record<string, unknown>) => {
    const store = storeIn({ id: 12, roomType: RoomsType.InstructionsRoom });
    store.filesStore = {
      selection: [file],
      bufferSelection: null,
    } as unknown as FilesStore;
    return store;
  };
  const skill = { id: 1, title: "review.md", fileExst: ".md", folderId: 12 };
  const document = { id: 2, title: "notes.docx", fileExst: ".docx", folderId: 12 };

  it("opens a skill on its Details while other files keep History", () => {
    expect(storeWith(skill).currentFileView).toBe("info_details");
    expect(storeWith(document).currentFileView).toBe("info_history");
  });

  it("keeps a tab picked for a skill to skills, and one picked for a file to files", () => {
    const store = storeWith(skill);
    store.setView(InfoPanelView.infoMetadata);
    expect(store.currentFileView).toBe("info_metadata");
    expect(store.fileView).toBe("info_history");

    const other = storeWith(document);
    other.setView(InfoPanelView.infoShare);
    expect(other.currentFileView).toBe("info_share");
    expect(other.skillView).toBe("info_details");
  });
});
