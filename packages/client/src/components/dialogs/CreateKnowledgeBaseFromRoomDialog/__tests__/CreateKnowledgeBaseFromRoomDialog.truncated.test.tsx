/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type {
  TKnowledgeBaseSourceFile,
  TKnowledgeBaseSourceSummary,
} from "@docspace/shared/api/rooms/types";

import { CreateKnowledgeBaseFromRoomDialog } from "../index";

// The shared mock drops the options of t(); here the count is kept, so the
// headers can be checked for the number they show.
vi.mock("react-i18next", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options?.count === undefined ? key : `${key}(${options.count})`,
    i18n: { language: "en", changeLanguage: vi.fn() },
    ready: true,
  }),
}));

// The server lists at most the first 1000 files of a room.
const LISTED = 1000;

const COPIED = "create-knowledge-base-from-room-copied";
const LEFT_OUT = "create-knowledge-base-from-room-left-out";

const renderDialog = (summary: TKnowledgeBaseSourceSummary) =>
  render(
    <CreateKnowledgeBaseFromRoomDialog
      room={{ id: 7, title: "Archive" }}
      getSummary={async () => summary}
      start={vi.fn(async () => true)}
      onClose={vi.fn()}
      folderFormValidation={/[*+:"<>?|\\/]/gim}
      getIcon={(_size, fileExst) => `icon${fileExst}`}
    />,
  );

const headerOf = (group: string) =>
  screen.getByTestId(`${group}-header`).textContent;

describe("CreateKnowledgeBaseFromRoomDialog - A room with more files than the list holds", () => {
  it("The headers count the totals and the groups show even without listed rows", async () => {
    // Only files left out made it into the list; thousands will be copied.
    const files: TKnowledgeBaseSourceFile[] = Array.from(
      { length: LISTED },
      (_, index) => ({
        id: index + 1,
        title: `Clip ${index + 1}.mp4`,
        reason: "UnsupportedFormat",
      }),
    );

    renderDialog({
      eligibleCount: 2500,
      eligibleSize: 125829120,
      skipped: { unsupportedFormat: 1200, tooLarge: 30, noAccess: 5 },
      protected: false,
      files,
    });

    await screen.findByTestId("create-knowledge-base-from-room-summary");

    expect(headerOf(COPIED)).toContain(
      "Files:KnowledgeBaseFromRoomFilesCount(2500)",
    );
    expect(headerOf(LEFT_OUT)).toContain(
      "Files:KnowledgeBaseFromRoomFilesCount(1235)",
    );
  });
});
