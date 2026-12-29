import { beforeEach, describe, expect, it, vi } from "vitest";

import { FolderType, RoomsType } from "@docspace/shared/enums";
import { CategoryType } from "@docspace/shared/constants";

vi.mock("@docspace/shared/utils/userFilterUtils", () => ({
  getUserFilter: vi.fn(() => ({ sortBy: "Size", sortOrder: "ascending" })),
}));

import { createFolderNavigation } from "../createFolderNavigation";

const open = async (roomType: RoomsType, rootFolderType: FolderType) => {
  const { url } = await (
    createFolderNavigation as unknown as (
      ...args: unknown[]
    ) => Promise<{ url: string }>
  )(
    { id: 13, isRoom: true, title: "Base", roomType, rootFolderType },
    CategoryType.AiHub,
    "user-1",
  );

  return new URLSearchParams(url.split("?")[1]);
};

describe("createFolderNavigation: the sort a room opens with", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("opens a knowledge base by the date its items were added, newest first, whatever sort the rooms keep", async () => {
    const params = await open(RoomsType.KnowledgeRoom, FolderType.AiHub);

    expect(params.get("sortby")).toBe("DateAndTimeCreation");
    expect(params.get("sortorder")).toBe("descending");
  });

  it("opens any other room with the sort the rooms keep", async () => {
    const params = await open(RoomsType.CustomRoom, FolderType.Rooms);

    expect(params.get("sortby")).toBe("Size");
    expect(params.get("sortorder")).toBe("ascending");
  });
});
