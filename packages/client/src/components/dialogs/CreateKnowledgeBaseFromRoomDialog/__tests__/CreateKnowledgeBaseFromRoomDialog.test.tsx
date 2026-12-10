/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */


import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type {
  TKnowledgeBaseSkipReason,
  TKnowledgeBaseSourceFile,
  TKnowledgeBaseSourceSummary,
} from "@docspace/shared/api/rooms/types";

import {
  CreateKnowledgeBaseFromRoomDialog,
  KNOWLEDGE_BASE_TITLE_MAX_LENGTH,
} from "../index";
import { SOURCE_FILES_PAGE_SIZE } from "../sub-components/SourceFilesGroup";

/** The files a summary of these counts lists, as the server names them. */
const filesOf = (
  eligible: number,
  skipped: TKnowledgeBaseSourceSummary["skipped"],
): TKnowledgeBaseSourceFile[] => {
  let id = 0;
  const make = (count: number, reason: TKnowledgeBaseSkipReason, ext: string) =>
    Array.from({ length: count }, () => {
      id += 1;
      return { id, title: `File ${id}${ext}`, reason };
    });

  return [
    ...make(eligible, "None", ".docx"),
    ...make(skipped.unsupportedFormat, "UnsupportedFormat", ".mp4"),
    ...make(skipped.tooLarge, "TooLarge", ".pdf"),
    ...make(skipped.noAccess, "NoAccess", ".xlsx"),
  ];
};

const summaryOf = (
  over: Partial<Omit<TKnowledgeBaseSourceSummary, "files">> = {},
): TKnowledgeBaseSourceSummary => {
  const summary = {
    eligibleCount: 40,
    eligibleSize: 125829120,
    skipped: { unsupportedFormat: 6, tooLarge: 1, noAccess: 0 },
    protected: false,
    ...over,
  };

  return {
    ...summary,
    files: filesOf(summary.eligibleCount, summary.skipped),
  };
};
const nothing = (unsupportedFormat: number) =>
  summaryOf({
    eligibleCount: 0,
    eligibleSize: 0,
    skipped: { unsupportedFormat, tooLarge: 0, noAccess: 0 },
  });

const renderDialog = (
  getSummary: () => Promise<TKnowledgeBaseSourceSummary> = async () =>
    summaryOf(),
  title = "Contracts 2026",
) => {
  const start = vi.fn(
    async (
      _room: { id: number },
      _title: string,
      _confirmProtected: boolean,
      _t: unknown,
    ) => true,
  );
  const onClose = vi.fn();
  const summarySpy = vi.fn(getSummary);

  render(
    <CreateKnowledgeBaseFromRoomDialog
      room={{ id: 7, title }}
      getSummary={summarySpy}
      start={start}
      onClose={onClose}
      folderFormValidation={/[*+:"<>?|\\/]/gim}
      getIcon={(_size, fileExst) => `icon${fileExst}`}
    />,
  );

  return { start, onClose, getSummary: summarySpy, user: userEvent.setup() };
};

const confirmButton = () =>
  screen.getByRole("button", { name: "Common:Create" });
const nameField = () =>
  screen.getByTestId("create-knowledge-base-from-room-name");
const summaryText = async () =>
  (await screen.findByTestId("create-knowledge-base-from-room-summary"))
    .textContent;
const COPIED = "create-knowledge-base-from-room-copied";
const LEFT_OUT = "create-knowledge-base-from-room-left-out";
const rowsOf = (group: string) => screen.queryAllByTestId(`${group}-row`);

describe("CreateKnowledgeBaseFromRoomDialog - Summary before the start", () => {
  it("A mixed room", async () => {
    const { getSummary } = renderDialog();

    const text = await summaryText();

    expect(getSummary).toHaveBeenCalledWith(7, expect.any(AbortSignal));
    expect(text).toContain("Files:KnowledgeBaseFromRoomWillBeCopied");
    expect(text).toContain("Files:KnowledgeBaseFromRoomWillNotBeCopied");
    // The files that will be copied are closed, those left out open.
    expect(rowsOf(COPIED)).toHaveLength(0);
    expect(rowsOf(LEFT_OUT)).toHaveLength(7);
    expect(confirmButton()).toBeEnabled();
  });

  it("Each file left out is named with its reason", async () => {
    renderDialog(async () =>
      summaryOf({ skipped: { unsupportedFormat: 1, tooLarge: 1, noAccess: 1 } }),
    );
    await summaryText();

    const rows = rowsOf(LEFT_OUT).map((row) => row.textContent);

    expect(rows).toEqual([
      "File 41.mp4Files:KnowledgeBaseFromRoomReasonFormat",
      "File 42.pdfFiles:KnowledgeBaseFromRoomReasonTooLarge",
      "File 43.xlsxFiles:KnowledgeBaseFromRoomReasonNoAccess",
    ]);
  });

  it("The files that will be copied open on a click, without a reason", async () => {
    const { user } = renderDialog(async () =>
      summaryOf({ eligibleCount: 3 }),
    );
    await summaryText();

    const header = screen.getByTestId(`${COPIED}-header`);
    expect(header).toHaveAttribute("aria-expanded", "false");

    await user.click(header);

    expect(header).toHaveAttribute("aria-expanded", "true");
    expect(rowsOf(COPIED).map((row) => row.textContent)).toEqual([
      "File 1.docx",
      "File 2.docx",
      "File 3.docx",
    ]);
  });

  it("A long list grows by a page on Show more", async () => {
    const { user } = renderDialog(async () =>
      summaryOf({
        eligibleCount: 0,
        skipped: {
          unsupportedFormat: SOURCE_FILES_PAGE_SIZE + 5,
          tooLarge: 0,
          noAccess: 0,
        },
      }),
    );
    await summaryText();

    expect(rowsOf(LEFT_OUT)).toHaveLength(SOURCE_FILES_PAGE_SIZE);

    await user.click(screen.getByTestId(`${LEFT_OUT}-show-more`));

    expect(rowsOf(LEFT_OUT)).toHaveLength(SOURCE_FILES_PAGE_SIZE + 5);
    expect(screen.queryByTestId(`${LEFT_OUT}-show-more`)).toBeNull();
  });

  it("A loader and a disabled confirm button while the summary is read", async () => {
    let resolve!: (summary: TKnowledgeBaseSourceSummary) => void;
    renderDialog(
      () =>
        new Promise<TKnowledgeBaseSourceSummary>((done) => {
          resolve = done;
        }),
    );

    expect(
      screen.getByTestId("create-knowledge-base-from-room-loader"),
    ).toBeInTheDocument();
    expect(confirmButton()).toBeDisabled();

    resolve(summaryOf());

    await waitFor(() => expect(confirmButton()).toBeEnabled());
    expect(
      screen.queryByTestId("create-knowledge-base-from-room-loader"),
    ).toBeNull();
  });

  it("Closing the dialog", async () => {
    const { start, onClose, user } = renderDialog();
    await summaryText();

    await user.click(
      screen.getByRole("button", { name: "Common:CancelButton" }),
    );

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(start).not.toHaveBeenCalled();
  });

  it("The summary cannot be read", async () => {
    const { start, user } = renderDialog(async () => {
      throw {
        response: { data: { error: { message: "The required folder was not found" } } },
      };
    });

    expect(
      await screen.findByTestId("create-knowledge-base-from-room-error"),
    ).toHaveTextContent("The required folder was not found");
    expect(confirmButton()).toBeDisabled();

    await user.click(confirmButton());

    expect(start).not.toHaveBeenCalled();
  });

  it("Confirming starts the operation once and closes the dialog", async () => {
    const { start, onClose, user } = renderDialog();
    await summaryText();

    await user.click(confirmButton());

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(start).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledWith(
      { id: 7, title: "Contracts 2026" },
      "Contracts 2026",
      false,
      expect.any(Function),
    );
  });
});

describe("CreateKnowledgeBaseFromRoomDialog - Name of the new knowledge base", () => {
  it("Default name", async () => {
    renderDialog();
    await summaryText();

    expect(nameField()).toHaveValue("Contracts 2026");
  });

  it("Blank name", async () => {
    const { start, user } = renderDialog();
    await summaryText();

    await user.clear(nameField());

    expect(confirmButton()).toBeDisabled();

    await user.type(nameField(), "   ");

    expect(confirmButton()).toBeDisabled();
    expect(start).not.toHaveBeenCalled();
  });

  it("A changed name is the one sent", async () => {
    const { start, user } = renderDialog();
    await summaryText();

    await user.clear(nameField());
    await user.type(nameField(), "Legal base");
    await user.click(confirmButton());

    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    expect(start.mock.calls[0][1]).toBe("Legal base");
  });

  it("The rules of a room name: a forbidden character", async () => {
    const { user } = renderDialog();
    await summaryText();

    await user.type(nameField(), "?");

    expect(confirmButton()).toBeDisabled();
    expect(screen.getByText("Common:ContainsSpecCharacter")).toBeVisible();
  });

  it("The rules of a room name: the length limit", async () => {
    renderDialog();
    await summaryText();

    expect(nameField()).toHaveAttribute(
      "maxlength",
      String(KNOWLEDGE_BASE_TITLE_MAX_LENGTH),
    );
    expect(KNOWLEDGE_BASE_TITLE_MAX_LENGTH).toBe(170);
  });
});

describe("CreateKnowledgeBaseFromRoomDialog - Nothing suitable to copy", () => {
  it("Only images", async () => {
    const { start, user } = renderDialog(async () => nothing(12));

    const text = await summaryText();

    expect(text).toContain("Files:KnowledgeBaseFromRoomNothingToCopy");
    expect(text).toContain("Files:KnowledgeBaseFromRoomWillNotBeCopied");
    expect(text).not.toContain("Files:KnowledgeBaseFromRoomWillBeCopied");
    expect(rowsOf(LEFT_OUT)).toHaveLength(12);
    expect(confirmButton()).toBeDisabled();

    await user.click(confirmButton());

    expect(start).not.toHaveBeenCalled();
  });

  it("An empty room", async () => {
    renderDialog(async () => nothing(0));

    const text = await summaryText();

    expect(text).toContain("Files:KnowledgeBaseFromRoomNothingToCopy");
    expect(screen.queryByTestId(COPIED)).toBeNull();
    expect(screen.queryByTestId(LEFT_OUT)).toBeNull();
    expect(confirmButton()).toBeDisabled();
  });
});

describe("CreateKnowledgeBaseFromRoomDialog - The preparation is paid", () => {
  it("Files to copy", async () => {
    renderDialog();
    await summaryText();

    expect(
      screen.getByTestId("create-knowledge-base-from-room-paid-notice"),
    ).toHaveTextContent("Files:KnowledgeBaseFromRoomPaidNotice");
  });

  it("No warning when nothing will be copied", async () => {
    renderDialog(async () => nothing(12));
    await summaryText();

    expect(
      screen.queryByTestId("create-knowledge-base-from-room-paid-notice"),
    ).toBeNull();
  });
});

describe("CreateKnowledgeBaseFromRoomDialog - Confirmation for a protected room", () => {
  const protectedRoom = async () => summaryOf({ protected: true });
  const confirmation = () =>
    screen.getByRole("checkbox", {
      name: "Files:KnowledgeBaseFromRoomProtectedConfirm",
    });

  it("A Virtual Data Room", async () => {
    const { start, user } = renderDialog(protectedRoom);
    await summaryText();

    expect(
      screen.getByTestId("create-knowledge-base-from-room-protection"),
    ).toHaveTextContent("Files:KnowledgeBaseFromRoomProtectedNotice");
    expect(confirmation()).not.toBeChecked();
    expect(confirmButton()).toBeDisabled();

    await user.click(confirmButton());

    expect(start).not.toHaveBeenCalled();
  });

  it("Confirmation ticked", async () => {
    const { start, user } = renderDialog(protectedRoom);
    await summaryText();

    await user.click(confirmation());

    expect(confirmButton()).toBeEnabled();

    await user.click(confirmButton());

    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    // The creation request carries the confirmation.
    expect(start.mock.calls[0][2]).toBe(true);
  });

  it("Confirmation ticked with a blank name", async () => {
    const { user } = renderDialog(protectedRoom);
    await summaryText();

    await user.click(confirmation());
    await user.clear(nameField());

    expect(confirmButton()).toBeDisabled();
  });

  it("A room without protection", async () => {
    const { start, user } = renderDialog();
    await summaryText();

    expect(
      screen.queryByTestId("create-knowledge-base-from-room-protection"),
    ).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();

    await user.click(confirmButton());

    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    expect(start.mock.calls[0][2]).toBe(false);
  });

  it("A protected room with nothing to copy asks for no confirmation", async () => {
    renderDialog(async () => ({ ...nothing(3), protected: true }));
    await summaryText();

    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(confirmButton()).toBeDisabled();
  });
});
