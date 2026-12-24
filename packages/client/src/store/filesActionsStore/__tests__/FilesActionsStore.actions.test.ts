// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it, expect, vi } from "vitest";

vi.mock("../helpers", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  setPinAction: vi.fn(async () => undefined),
  changeCustomFilter: vi.fn(async () => undefined),
}));
vi.mock("@docspace/shared/api/files", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  lockFile: vi.fn(async () => ({ id: 1, locked: true })),
}));
vi.mock("@docspace/shared/api/rooms", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  retryKnowledgeWebsitesVectorization: vi.fn(async () => ({})),
}));
vi.mock("@docspace/shared/api/settings", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  muteRoomNotification: vi.fn(async () => ({})),
}));

import { setPinAction, changeCustomFilter } from "../helpers";
import api from "@docspace/shared/api";
import { retryKnowledgeWebsitesVectorization } from "@docspace/shared/api/rooms";
import { RoomsType, VectorizationStatus } from "@docspace/shared/enums";
import { createTestFilesActionsStore, t } from "./testHarness";
// After the harness on purpose: the harness mocks the toast module.
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

describe("FilesActionsStore — actions (batch 4)", () => {
  it("setPinAction / changeCustomFilter delegate to helpers", async () => {
    const store = createTestFilesActionsStore();
    await store.setPinAction("pin", 1, t);
    expect(setPinAction).toHaveBeenCalledTimes(1);
    await store.changeCustomFilter({ id: 1 } as never, t);
    expect(changeCustomFilter).toHaveBeenCalledTimes(1);
  });

  it("setFavoriteAction('mark') marks then closes selection", async () => {
    const markAsFavorite = vi
      .spyOn(api.files, "markAsFavorite")
      .mockResolvedValue(undefined as never);
    const setSelected = vi.fn();
    const store = createTestFilesActionsStore({
      filesStore: {
        setSelected,
        getFileInfo: vi.fn(async () => ({})),
        getFolderInfo: vi.fn(async () => ({})),
      },
    });
    await store.setFavoriteAction("mark", [{ id: 1, fileExst: ".docx" }] as never);
    expect(markAsFavorite).toHaveBeenCalledTimes(1);
    expect(setSelected).toHaveBeenCalledWith("close");
    markAsFavorite.mockRestore();
  });

  it("setMuteAction updates the matching room's mute flag", () => {
    const updateRoomMute = vi.fn();
    const store = createTestFilesActionsStore({
      filesStore: { folders: [{ id: 1 }], updateRoomMute },
      treeFoldersStore: { treeFolders: [{ id: 10, newItems: 5 }] },
    });
    store.setMuteAction("mute", { id: 1, rootFolderId: 10, new: 2 } as never, t);
    expect(updateRoomMute).toHaveBeenCalledWith(0, true);
  });

  it("setMuteAction adds the count a badge passes as text to the section's counter", () => {
    const store = createTestFilesActionsStore({
      filesStore: { folders: [], updateRoomMute: vi.fn() },
      treeFoldersStore: { treeFolders: [{ id: 10, newItems: 3 }] },
    });
    store.setMuteAction(
      "unmute",
      { id: 1, rootFolderId: 10, new: "2" } as never,
      t,
    );
    expect(store.treeFoldersStore.treeFolders[0].newItems).toBe(5);
  });

  it.each([
    [RoomsType.AiProjectRoom, "mute", "Common:AIAgentNotificationsDisabled"],
    [RoomsType.AiProjectRoom, "unmute", "Common:AIAgentNotificationsEnabled"],
    [RoomsType.CustomRoom, "mute", "Common:RoomNotificationsDisabled"],
  ] as const)(
    "setMuteAction of a room of type %s says %s in its notice",
    async (roomType, action, notice) => {
      const store = createTestFilesActionsStore({
        filesStore: { folders: [], updateRoomMute: vi.fn() },
        treeFoldersStore: { treeFolders: [] },
      });
      store.setMuteAction(action, { id: 1, roomType } as never, t);
      await vi.waitFor(() =>
        expect(toastr.success).toHaveBeenLastCalledWith(notice),
      );
    },
  );

  it("lockFileAction locks via API and stores the result", async () => {
    const setFile = vi.fn();
    const store = createTestFilesActionsStore({ filesStore: { setFile } });
    await store.lockFileAction(1, true);
    expect(setFile).toHaveBeenCalledWith({ id: 1, locked: true });
  });

  it("selectRowAction selects on checked, deselects otherwise", () => {
    const selectFile = vi.fn();
    const deselectFile = vi.fn();
    const base = {
      filesStore: {
        selectFile,
        deselectFile,
        setBufferSelection: vi.fn(),
        setHotkeyCaret: vi.fn(),
        setHotkeyCaretStart: vi.fn(),
      },
    };
    createTestFilesActionsStore(base).selectRowAction(true, { id: 1 } as never);
    expect(selectFile).toHaveBeenCalledTimes(1);
    createTestFilesActionsStore(base).selectRowAction(false, { id: 1 } as never);
    expect(deselectFile).toHaveBeenCalledTimes(1);
  });

  it("retryVectorization is a no-op when nothing is vectorizable", async () => {
    const updateFileVectorizationStatus = vi.fn();
    const store = createTestFilesActionsStore({
      filesStore: { updateFileVectorizationStatus },
    });
    await store.retryVectorization([{ id: 1, security: {} }] as never);
    expect(updateFileVectorizationStatus).not.toHaveBeenCalled();
  });

  it("retryVectorization indexes the files and the websites of a selection, each by its own call", async () => {
    const retry = vi
      .spyOn(api.ai, "retryVectorization")
      .mockResolvedValue(undefined as never);
    const updateFileVectorizationStatus = vi.fn();
    const updateWebsiteVectorizationStatus = vi.fn();
    const store = createTestFilesActionsStore({
      filesStore: {
        updateFileVectorizationStatus,
        updateWebsiteVectorizationStatus,
      },
      selectedFolderStore: { id: 17 },
    });
    await store.retryVectorization([
      { id: 1, security: { Vectorization: true } },
      { id: "website-2", websiteId: 2, isWebsite: true, security: { Vectorization: true } },
      { id: "website-3", websiteId: 3, isWebsite: true, security: { Vectorization: false } },
    ] as never);
    expect(retry).toHaveBeenCalledWith([1]);
    expect(retryKnowledgeWebsitesVectorization).toHaveBeenCalledWith(17, [2]);
    expect(updateWebsiteVectorizationStatus).toHaveBeenCalledWith(
      2,
      VectorizationStatus.InProgress,
    );
    expect(updateFileVectorizationStatus).toHaveBeenCalledWith(
      1,
      VectorizationStatus.InProgress,
    );
    retry.mockRestore();
  });

  it("retryVectorization marks the websites failed again when the server refuses", async () => {
    vi.mocked(retryKnowledgeWebsitesVectorization).mockRejectedValueOnce(
      "not found",
    );
    const updateWebsiteVectorizationStatus = vi.fn();
    const store = createTestFilesActionsStore({
      filesStore: { updateWebsiteVectorizationStatus },
      selectedFolderStore: { id: 17 },
    });
    await store.retryVectorization([
      { id: "website-2", websiteId: 2, isWebsite: true, security: { Vectorization: true } },
    ] as never);
    expect(updateWebsiteVectorizationStatus).toHaveBeenLastCalledWith(
      2,
      VectorizationStatus.Failed,
    );
    expect(toastr.error).toHaveBeenCalledWith("not found");
  });

  it("retryVectorization sends the websites 100 a request and marks failed those of the refused request and after", async () => {
    vi.mocked(retryKnowledgeWebsitesVectorization)
      .mockClear()
      .mockResolvedValueOnce([] as never)
      .mockRejectedValueOnce("too many");
    const updateWebsiteVectorizationStatus = vi.fn();
    const store = createTestFilesActionsStore({
      filesStore: { updateWebsiteVectorizationStatus },
      selectedFolderStore: { id: 17 },
    });
    const ids = Array.from({ length: 250 }, (_, i) => i + 1);

    await store.retryVectorization(
      ids.map((id) => ({
        id: `website-${id}`,
        websiteId: id,
        isWebsite: true,
        security: { Vectorization: true },
      })) as never,
    );

    const calls = vi.mocked(retryKnowledgeWebsitesVectorization).mock.calls;
    // The third request is not sent after the second is refused.
    expect(calls.map(([, sent]) => sent.length)).toEqual([100, 100]);
    expect(calls[1][1][0]).toBe(101);

    const failed = updateWebsiteVectorizationStatus.mock.calls
      .filter(([, status]) => status === VectorizationStatus.Failed)
      .map(([id]) => id);
    expect(failed).toEqual(ids.slice(100));
    expect(toastr.error).toHaveBeenCalledWith("too many");
  });

  it("retryVectorization asks nothing for websites only that may not be indexed again", async () => {
    const retry = vi.spyOn(api.ai, "retryVectorization");
    const store = createTestFilesActionsStore({
      filesStore: { updateWebsiteVectorizationStatus: vi.fn() },
      selectedFolderStore: { id: 17 },
    });
    await store.retryVectorization([
      { id: "website-2", websiteId: 2, isWebsite: true, security: {} },
    ] as never);
    expect(retryKnowledgeWebsitesVectorization).not.toHaveBeenCalled();
    expect(retry).not.toHaveBeenCalled();
    retry.mockRestore();
  });

  it("onMarkAsRead drives the read progress bar", () => {
    const setSecondaryProgressBarData = vi.fn();
    const store = createTestFilesActionsStore({
      uploadDataStore: {
        secondaryProgressDataStore: {
          setSecondaryProgressBarData,
          clearSecondaryProgressData: vi.fn(),
          isOperationStopped: vi.fn(() => false),
        },
      },
    });
    store.onMarkAsRead({ id: 1 } as never);
    expect(setSecondaryProgressBarData).toHaveBeenCalled();
  });
});
