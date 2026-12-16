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

import { describe, it, expect, vi } from "vitest";

vi.mock("@docspace/shared/api/people", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  getUserById: vi.fn(),
}));

import { getUserById } from "@docspace/shared/api/people";

import { createTestFilesStore } from "./testHarness";
import { wsModifyKnowledgeWebsiteImpl } from "../knowledgeWebsites.helpers";
import type { TItem } from "../types";

const ROOM_ID = 1; // the harness opens folder 1

const createEvent = (id: number, creatorId: string) => ({
  cmd: "create" as const,
  id,
  roomId: ROOM_ID,
  // As the server sends it: who added the website comes as an id alone.
  data: JSON.stringify({
    id,
    url: `https://example.com/${id}`,
    created: "2026-12-16T10:00:00.0000000Z",
    createdBy: { id: creatorId },
  }),
});

const setup = () =>
  createTestFilesStore({
    userStore: { user: { id: "me", displayName: "Me", hasAvatar: false } },
  });

const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

describe("wsModifyKnowledgeWebsiteImpl", () => {
  it("adds the row of this user's own website at once, with the name", () => {
    const store = setup();

    wsModifyKnowledgeWebsiteImpl(store, createEvent(7, "me"));

    expect(store.websites).toHaveLength(1);
    expect(store.websites[0].createdBy?.displayName).toBe("Me");
    expect(getUserById).not.toHaveBeenCalled();
  });

  it("adds the row of another member's website only once the name is known", async () => {
    let resolveUser: (user: unknown) => void = () => {};
    vi.mocked(getUserById).mockReturnValue(
      new Promise((resolve) => {
        resolveUser = resolve;
      }) as never,
    );
    const store = setup();

    wsModifyKnowledgeWebsiteImpl(store, createEvent(7, "other"));

    // No row without the name the "Added by" cell reads.
    expect(store.websites).toHaveLength(0);

    resolveUser({ id: "other", displayName: "Other member", hasAvatar: false });
    await flush();

    expect(store.websites).toHaveLength(1);
    expect(store.websites[0].createdBy?.displayName).toBe("Other member");
    expect(store.filesList[0].createdBy?.displayName).toBe("Other member");
  });

  it("adds the row with an empty name when the member cannot be read", async () => {
    vi.mocked(getUserById).mockRejectedValue(new Error("forbidden"));
    const store = setup();

    wsModifyKnowledgeWebsiteImpl(store, createEvent(7, "other"));
    await flush();

    expect(store.websites).toHaveLength(1);
    expect(store.websites[0].createdBy?.displayName).toBe("");
  });

  it("adds no row for a website deleted while the name was being read", async () => {
    let resolveUser: (user: unknown) => void = () => {};
    vi.mocked(getUserById).mockReturnValue(
      new Promise((resolve) => {
        resolveUser = resolve;
      }) as never,
    );
    const store = setup();

    wsModifyKnowledgeWebsiteImpl(store, createEvent(7, "other"));
    wsModifyKnowledgeWebsiteImpl(store, {
      cmd: "delete",
      id: 7,
      roomId: ROOM_ID,
    });

    resolveUser({ id: "other", displayName: "Other member" });
    await flush();

    expect(store.websites).toHaveLength(0);
  });

  it("reads the member once for an event that comes twice", async () => {
    vi.mocked(getUserById).mockResolvedValue({
      id: "other",
      displayName: "Other member",
    } as never);
    const store = setup();

    wsModifyKnowledgeWebsiteImpl(store, createEvent(7, "other"));
    wsModifyKnowledgeWebsiteImpl(store, createEvent(7, "other"));
    await flush();

    expect(getUserById).toHaveBeenCalledTimes(1);
    expect(store.websites).toHaveLength(1);
  });
});

describe("FilesStore.sortedFiles with a website in the selection", () => {
  it("leaves the website out of the Download as groups", () => {
    const no = () => false;
    const store = createTestFilesStore({
      filesSettingsStore: {
        isSpreadsheet: no,
        isPresentation: no,
        isMasterFormExtension: no,
        isDiagram: no,
        isDocument: () => true,
      },
    });
    store.setWebsites([{ id: 3, url: "https://example.com/3" }] as never);

    const website = store.filesList[0];
    const file = {
      id: 10,
      title: "Report",
      fileExst: ".docx",
      viewAccessibility: { CanConvert: true },
    } as unknown as TItem;

    expect(website.isWebsite).toBe(true);
    store.setSelection([website, file] as never);

    const groups = store.sortedFiles;
    const all = Object.values(groups).flat() as TItem[];

    expect(all.map((item) => item.id)).toEqual([10]);
    expect(groups.other).toHaveLength(0);
  });
});
