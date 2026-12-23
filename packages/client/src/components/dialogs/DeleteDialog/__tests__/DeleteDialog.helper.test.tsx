// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it, expect } from "vitest";


import { getDeletableSelection, getDialogContent } from "../DeleteDialog.helper";

// Bug 82886: a private room bypasses the recycle bin on purpose
// (delete.helpers.ts: immediately = !!(isRecycleBinFolder || isPrivacyFolder)),
// but the note still read "You are about to move X to Trash. The file will be
// permanently deleted in 30 days." The user agreed to a reversible action and
// got an irreversible one, so the note must follow the same predicate as the
// delete call.

const t = (key: string) => key;

/** Collect every i18n key and literal string the note is built from, without
 *  rendering (the note contains <Trans> interpolation objects). */
const keysOf = (node: unknown, out: string[] = []): string[] => {
  if (node == null || typeof node === "boolean") return out;
  if (typeof node === "string" || typeof node === "number") {
    out.push(String(node));
    return out;
  }
  if (Array.isArray(node)) {
    for (const child of node) keysOf(child, out);
    return out;
  }
  if (typeof node === "object") {
    const props = (node as { props?: Record<string, unknown> }).props;
    if (props) {
      if (typeof props.i18nKey === "string") out.push(props.i18nKey);
      if ("children" in props) keysOf(props.children, out);
    }
  }
  return out;
};

const file = { id: 1, title: "New document.docx", fileExst: ".docx" };
const folder = { id: 2, title: "New folder", isFolder: true, parentId: 3 };

type ContentArgs = {
  selection: object[];
  isRecycleBinFolder?: boolean;
  isRoom?: boolean;
  isPrivacyFolder?: boolean;
};

const noteKeys = ({
  selection,
  isRecycleBinFolder = false,
  isRoom = true,
  isPrivacyFolder = false,
}: ContentArgs) =>
  keysOf(
    getDialogContent(
      t,
      selection,
      false, // isTemplate
      false, // isRoomDelete
      isRecycleBinFolder,
      false, // isPersonalRoom
      isRoom,
      false, // isTemplatesFolder
      false, // isSharedWithMeFolderRoot
      false, // unsubscribe
      isPrivacyFolder,
    ),
  );

describe("getDialogContent — deleting from a private room", () => {
  it("warns about permanent deletion instead of promising Trash", () => {
    const keys = noteKeys({ selection: [file], isPrivacyFolder: true });

    expect(keys).toContain("Common:DeleteItemForever");
    expect(keys).not.toContain("MoveItemToTrash");
    expect(keys).not.toContain("Common:TrashSection");
  });

  it("names the item being deleted", () => {
    const keys = noteKeys({ selection: [file], isPrivacyFolder: true });

    expect(keys).toContain("DeleteItemForeverConfirm");
  });

  it("uses the plural permanent wording for several items", () => {
    const keys = noteKeys({
      selection: [file, folder],
      isPrivacyFolder: true,
    });

    expect(keys).toContain("Common:DeleteItemsForever");
    expect(keys).not.toContain("MoveFilesAndFoldersToTrash");
    expect(keys).not.toContain("Common:TrashSection");
  });

  it("still promises Trash in an ordinary room", () => {
    const keys = noteKeys({ selection: [file] });

    expect(keys).toContain("MoveItemToTrash");
  });

  it("picks the Trash wording that matches a mixed selection", () => {
    expect(noteKeys({ selection: [file, file] })).toEqual(["MoveFilesToTrash"]);
    expect(noteKeys({ selection: [folder, folder] })).toEqual([
      "MoveFoldersToTrash",
    ]);
    expect(noteKeys({ selection: [file, folder] })).toEqual([
      "MoveFilesAndFoldersToTrash",
    ]);
  });

  it("leaves the recycle-bin wording untouched", () => {
    const keys = noteKeys({
      selection: [file],
      isRecycleBinFolder: true,
      isRoom: false,
    });

    expect(keys).toContain("DeleteItemForeverConfirm");
    expect(keys).toContain("FilePermanentlyDeleted");
  });
});

// ai-agent-naming, "Agent dialogs use the agent texts".
describe("getDialogContent — deleting agents", () => {
  const agent = { id: 4, title: "Legal Reviewer", isFolder: true, roomType: 12 };

  const roomNoteKeys = (selection: object[], isAgentDelete: boolean) =>
    keysOf(
      getDialogContent(
        t,
        selection,
        false, // isTemplate
        true, // isRoomDelete
        false, // isRecycleBinFolder
        false, // isPersonalRoom
        true, // isRoom
        false, // isTemplatesFolder
        false, // isSharedWithMeFolderRoot
        false, // unsubscribe
        false, // isPrivacyFolder
        false, // isFormSpace
        isAgentDelete,
      ),
    );

  it("names the agent that will be deleted", () => {
    const keys = roomNoteKeys([agent], true);

    expect(keys).toContain("DeleteAIAgentDescription");
    expect(keys).toContain("Common:WantToContinue");
    expect(keys).not.toContain("DeleteRoomConfirm");
  });

  it("counts several agents as agents", () => {
    const keys = roomNoteKeys([agent, { ...agent, id: 5 }], true);

    expect(keys).toContain("DeleteAIAgents");
    expect(keys).not.toContain("DeleteRooms");
  });

  it("keeps the room note for a room", () => {
    expect(roomNoteKeys([agent], false)).toContain("DeleteRoomConfirm");
  });
});

describe("getDialogContent - deleting knowledge bases and skill sets", () => {
  const room = { id: 6, title: "Handbook", isFolder: true };

  const roomNoteKeys = (selection: object[], aiRoomKind: string | null) =>
    keysOf(
      getDialogContent(
        t,
        selection,
        false, // isTemplate
        true, // isRoomDelete
        false, // isRecycleBinFolder
        false, // isPersonalRoom
        true, // isRoom
        false, // isTemplatesFolder
        false, // isSharedWithMeFolderRoot
        false, // unsubscribe
        false, // isPrivacyFolder
        false, // isFormSpace
        false, // isAgentDelete
        aiRoomKind as never,
      ),
    );

  it.each([
    ["knowledgeBase", "DeleteKnowledgeBaseConfirm", "DeleteKnowledgeBases"],
    ["skillSet", "DeleteSkillSetConfirm", "DeleteSkillSets"],
  ])("names a %s, one or several, not a room", (kind, single, several) => {
    const one = roomNoteKeys([room], kind);
    expect(one).toContain(single);
    expect(one).toContain("Common:WantToContinue");
    expect(one).not.toContain("DeleteRoomConfirm");

    const many = roomNoteKeys([room, { ...room, id: 7 }], kind);
    expect(many).toContain(several);
    expect(many).not.toContain("DeleteRooms");
  });

  it("keeps the room note without a kind", () => {
    expect(roomNoteKeys([room], null)).toContain("DeleteRoomConfirm");
  });
});

describe("getDeletableSelection - what the dialog counts", () => {
  const own = { ...file, security: { Delete: true } };
  const foreign = { ...file, id: 5, security: { Delete: false } };

  it("drops the items the user has no right to delete", () => {
    expect(getDeletableSelection([own, foreign, foreign])).toEqual([own]);
  });

  it("drops a file that is being edited and an item without rights data", () => {
    expect(
      getDeletableSelection([{ ...own, isEditing: true }, file, null, own]),
    ).toEqual([own]);
  });

  it("makes the note count only the deletable files", () => {
    const selection = getDeletableSelection([
      own,
      { ...own, id: 6 },
      foreign,
    ]);

    expect(selection).toHaveLength(2);
    expect(noteKeys({ selection })).toContain("MoveFilesToTrash");
  });
});
