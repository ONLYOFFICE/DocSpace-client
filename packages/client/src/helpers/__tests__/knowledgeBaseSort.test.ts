import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ getFolderInfo: vi.fn() }));

vi.mock("@docspace/shared/api/files", () => api);

import FilesFilter from "@docspace/shared/api/files/filter";
import { RoomsType } from "@docspace/shared/enums";

import { setKnowledgeBaseSortOfLink } from "../knowledgeBaseSort";

const ROOM_ID = 7;

const open = async (search: string) => {
  const filter = FilesFilter.getDefault();
  filter.folder = String(ROOM_ID);

  await setKnowledgeBaseSortOfLink(filter, search);

  return filter;
};

describe("A room of the AI section opened by an address without a sort", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sorts a knowledge base by the date its items were added, newest first", async () => {
    api.getFolderInfo.mockResolvedValue({ roomType: RoomsType.KnowledgeRoom });

    const filter = await open(`?folder=${ROOM_ID}`);

    expect(api.getFolderInfo).toHaveBeenCalledWith(String(ROOM_ID), true);
    expect(filter.sortBy).toBe("DateAndTimeCreation");
    expect(filter.sortOrder).toBe("descending");
  });

  it("keeps the sort of the address, and does not ask for the room", async () => {
    const filter = await open(`?folder=${ROOM_ID}&sortby=AZ`);

    expect(api.getFolderInfo).not.toHaveBeenCalled();
    expect(filter.sortBy).toBe(FilesFilter.getDefault().sortBy);
  });

  it("leaves the sort of any other room, and of a room that cannot be read", async () => {
    api.getFolderInfo.mockResolvedValue({
      roomType: RoomsType.InstructionsRoom,
    });
    expect((await open(`?folder=${ROOM_ID}`)).sortBy).toBe("DateAndTime");

    api.getFolderInfo.mockRejectedValue(new Error("forbidden"));
    expect((await open(`?folder=${ROOM_ID}`)).sortBy).toBe("DateAndTime");
  });
});
