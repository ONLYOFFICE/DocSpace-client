import { describe, expect, it } from "vitest";

import { RoomsType } from "@docspace/shared/enums";

import {
  getCopyTargetRoomTypes,
  getRoomSectionTreeFolders,
  offersPluginSections,
  offersPrivateSection,
} from "../utils";

const VECTORIZED = [".txt", ".md", ".docx", ".pdf"];

const ordinary = [
  RoomsType.EditingRoom,
  RoomsType.CustomRoom,
  RoomsType.PublicRoom,
  RoomsType.VirtualDataRoom,
];

describe("getCopyTargetRoomTypes", () => {
  it("offers the ordinary rooms for an empty selection", () => {
    expect(getCopyTargetRoomTypes([], VECTORIZED, true)).toEqual(ordinary);
  });

  it("adds Instructions and Knowledge rooms for Markdown files", () => {
    const types = getCopyTargetRoomTypes(
      [{ fileExst: ".md" }, { fileExst: ".MD" }],
      VECTORIZED,
      true,
    );
    expect(types).toEqual([
      ...ordinary,
      RoomsType.InstructionsRoom,
      RoomsType.KnowledgeRoom,
    ]);
  });

  it("adds only a Knowledge room for other vectorized formats", () => {
    const types = getCopyTargetRoomTypes(
      [{ fileExst: ".docx" }, { fileExst: ".pdf" }],
      VECTORIZED,
      true,
    );
    expect(types).toEqual([...ordinary, RoomsType.KnowledgeRoom]);
  });

  it("keeps a Knowledge room out while vectorization is off", () => {
    const types = getCopyTargetRoomTypes([{ fileExst: ".docx" }], VECTORIZED, false);
    expect(types).toEqual(ordinary);
  });

  it("offers neither when one file cannot land there", () => {
    const types = getCopyTargetRoomTypes(
      [{ fileExst: ".md" }, { fileExst: ".png" }],
      VECTORIZED,
      true,
    );
    expect(types).toEqual(ordinary);
  });

  it("offers neither when a folder is selected", () => {
    const types = getCopyTargetRoomTypes(
      [{ fileExst: ".md" }, { isFolder: true }],
      VECTORIZED,
      true,
    );
    expect(types).toEqual(ordinary);
  });
});

// Bug 84825: Move to / Copy listed Rooms with its "New room" while the Rooms
// app was switched off, so a file could go into a room nobody can open.
describe("getRoomSectionTreeFolders", () => {
  const installedExcept =
    (...off: string[]) =>
    (id: string) =>
      !off.includes(id);

  it("lists Rooms and Forms while both apps are on", () => {
    expect(getRoomSectionTreeFolders(installedExcept(), {})).toEqual({
      withRoomsTreeFolder: true,
      withFormsTreeFolder: true,
    });
  });

  it("drops Rooms while the Rooms app is off", () => {
    expect(getRoomSectionTreeFolders(installedExcept("ai-rooms"), {})).toEqual(
      { withRoomsTreeFolder: false, withFormsTreeFolder: true },
    );
  });

  it("drops Forms while the Forms app is off", () => {
    expect(getRoomSectionTreeFolders(installedExcept("ai-forms"), {})).toEqual(
      { withRoomsTreeFolder: true, withFormsTreeFolder: false },
    );
  });

  it("keeps what the caller asked for", () => {
    expect(
      getRoomSectionTreeFolders(installedExcept("ai-rooms", "ai-forms"), {
        withRoomsTreeFolder: true,
        withFormsTreeFolder: true,
      }),
    ).toEqual({ withRoomsTreeFolder: true, withFormsTreeFolder: true });
  });
});

describe("offersPrivateSection", () => {
  const copyFromPrivateRoom = {
    isCopy: true,
    sourceInPrivateRoom: true,
    isPrivateRoomsSectionAvailable: true,
  };

  it("Destination picker in a private room", () => {
    expect(offersPrivateSection(copyFromPrivateRoom)).toBe(true);
  });

  it("is off for a Move, which stays in its room", () => {
    expect(
      offersPrivateSection({ ...copyFromPrivateRoom, isCopy: false }),
    ).toBe(false);
  });

  it("is off for a source outside private rooms", () => {
    expect(
      offersPrivateSection({
        ...copyFromPrivateRoom,
        sourceInPrivateRoom: false,
      }),
    ).toBe(false);
  });

  it("is off while the section is not available", () => {
    expect(
      offersPrivateSection({
        ...copyFromPrivateRoom,
        isPrivateRoomsSectionAvailable: false,
      }),
    ).toBe(false);
  });
});

describe("offersPluginSections", () => {
  const copy = {
    isCopy: true,
    sourceInPrivateRoom: false,
    selection: [{ id: 1 }, { id: 2, encrypted: false }],
  };

  it("is on for a copy of ordinary files", () => {
    expect(offersPluginSections(copy)).toBe(true);
  });

  it("is off for any other window", () => {
    expect(offersPluginSections({ ...copy, isCopy: undefined })).toBe(false);
  });

  it("is off in a private room", () => {
    expect(offersPluginSections({ ...copy, sourceInPrivateRoom: true })).toBe(
      false,
    );
  });

  it("is off when one selected item is private, wherever it is listed", () => {
    const withItem = (item: object) =>
      offersPluginSections({ ...copy, selection: [...copy.selection, item] });

    expect(withItem({ encrypted: true })).toBe(false);
    expect(withItem({ private: true })).toBe(false);
  });
});
