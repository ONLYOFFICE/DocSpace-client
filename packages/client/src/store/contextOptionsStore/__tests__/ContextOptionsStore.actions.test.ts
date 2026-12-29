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

import { createTestContextOptionsStore, t } from "./testHarness";

// The onXxx handlers are thin delegators to the injected stores. A vi.fn passed
// via an override keeps its identity through the store (MobX does not wrap the
// function values of a nested observable object), so asserting the held spy is
// reliable — unlike spying the store's own action fields.
const item = (over: Record<string, unknown> = {}) =>
  ({ id: 1, isFolder: false, fileExst: ".docx", ...over }) as never;

describe("ContextOptionsStore — action handler delegation", () => {
  it("onSelect -> filesActionsStore.onSelectItem", () => {
    const onSelectItem = vi.fn();
    const store = createTestContextOptionsStore({
      filesActionsStore: { onSelectItem },
    });
    store.onSelect(item());
    expect(onSelectItem).toHaveBeenCalledWith(
      { id: 1, isFolder: false },
      true,
      false,
    );
  });

  it("onOpenLocation -> filesActionsStore.checkAndOpenLocationAction", () => {
    const checkAndOpenLocationAction = vi.fn();
    const store = createTestContextOptionsStore({
      filesActionsStore: { checkAndOpenLocationAction },
    });
    store.onOpenLocation(item());
    expect(checkAndOpenLocationAction).toHaveBeenCalledTimes(1);
  });

  it("onDuplicate -> filesActionsStore.duplicateAction", () => {
    const duplicateAction = vi.fn();
    const store = createTestContextOptionsStore({
      filesActionsStore: { duplicateAction },
    });
    store.onDuplicate(item(), t);
    expect(duplicateAction).toHaveBeenCalledTimes(1);
  });

  it("onDuplicate of a knowledge base checks the AI agents limit, not the rooms one", () => {
    const duplicateAction = vi.fn();
    const setQuotaWarningDialogVisible = vi.fn();
    const store = createTestContextOptionsStore({
      filesActionsStore: { duplicateAction },
      currentQuotaStore: {
        isWarningRoomsDialog: true,
        isWarningAIAgentsDialog: true,
      },
      dialogsStore: { setQuotaWarningDialogVisible },
    });
    store.onDuplicate(item({ isRoom: true, roomType: 11 }), t);
    expect(setQuotaWarningDialogVisible).toHaveBeenCalledWith(true, "aiAgents");
    expect(duplicateAction).not.toHaveBeenCalled();
  });

  it("onClickPin -> filesActionsStore.setPinAction", () => {
    const setPinAction = vi.fn();
    const store = createTestContextOptionsStore({
      filesActionsStore: { setPinAction },
    });
    store.onClickPin("pin" as never, item(), t);
    expect(setPinAction).toHaveBeenCalledTimes(1);
    expect(setPinAction.mock.calls[0][0]).toBe("pin");
  });

  it("onClickMarkRead -> filesActionsStore.markAsRead", () => {
    const markAsRead = vi.fn();
    const store = createTestContextOptionsStore({
      filesActionsStore: { markAsRead },
    });
    store.onClickMarkRead(item());
    expect(markAsRead).toHaveBeenCalledTimes(1);
  });

  it("onExportRoomIndex -> filesActionsStore.exportRoomIndex", () => {
    const exportRoomIndex = vi.fn();
    const store = createTestContextOptionsStore({
      filesActionsStore: { exportRoomIndex },
    });
    store.onExportRoomIndex(t, 42);
    expect(exportRoomIndex).toHaveBeenCalledWith(t, 42);
  });

  it("gotoDocEditor -> filesStore.openDocEditor", () => {
    const openDocEditor = vi.fn();
    const store = createTestContextOptionsStore({
      filesStore: { openDocEditor },
    });
    store.gotoDocEditor(item());
    expect(openDocEditor).toHaveBeenCalledTimes(1);
    expect(openDocEditor.mock.calls[0][0]).toBe(1);
  });

  it("onChangeRoomOwner -> dialogsStore.setChangeRoomOwnerIsVisible(true)", () => {
    const setChangeRoomOwnerIsVisible = vi.fn();
    const store = createTestContextOptionsStore({
      dialogsStore: { setChangeRoomOwnerIsVisible },
    });
    store.onChangeRoomOwner();
    expect(setChangeRoomOwnerIsVisible).toHaveBeenCalledWith(true);
  });

  it("onLeaveRoom -> dialogsStore.setLeaveRoomDialogVisible(true)", () => {
    const setLeaveRoomDialogVisible = vi.fn();
    const store = createTestContextOptionsStore({
      dialogsStore: { setLeaveRoomDialogVisible },
    });
    store.onLeaveRoom();
    expect(setLeaveRoomDialogVisible).toHaveBeenCalledWith(true);
  });

  it("onRestoreAction -> dialogsStore.setRestorePanelVisible(true)", () => {
    const setRestorePanelVisible = vi.fn();
    const store = createTestContextOptionsStore({
      dialogsStore: { setRestorePanelVisible },
    });
    store.onRestoreAction();
    expect(setRestorePanelVisible).toHaveBeenCalledWith(true);
  });

  it("onEmptyTrashAction -> dialogsStore.setEmptyTrashDialogVisible(true) when idle", () => {
    const setEmptyTrashDialogVisible = vi.fn();
    const store = createTestContextOptionsStore({
      dialogsStore: { setEmptyTrashDialogVisible },
      filesStore: { activeFiles: [], activeFolders: [] },
      filesActionsStore: { emptyTrashInProgress: false },
    });
    store.onEmptyTrashAction();
    expect(setEmptyTrashDialogVisible).toHaveBeenCalledWith(true);
  });

  it("onEmptyTrashAction is a no-op while an operation is in progress", () => {
    const setEmptyTrashDialogVisible = vi.fn();
    const store = createTestContextOptionsStore({
      dialogsStore: { setEmptyTrashDialogVisible },
      filesStore: { activeFiles: [], activeFolders: [] },
      filesActionsStore: { emptyTrashInProgress: true },
    });
    store.onEmptyTrashAction();
    expect(setEmptyTrashDialogVisible).not.toHaveBeenCalled();
  });
});

describe("ContextOptionsStore — action handler delegation (batch 2)", () => {
  it("onEditIndex -> indexingStore.setIsIndexEditingMode(true)", () => {
    const setIsIndexEditingMode = vi.fn();
    const store = createTestContextOptionsStore({
      indexingStore: { setIsIndexEditingMode },
    });
    store.onEditIndex();
    expect(setIsIndexEditingMode).toHaveBeenCalledWith(true);
  });

  it("onClickMute -> filesActionsStore.setMuteAction", () => {
    const setMuteAction = vi.fn();
    const store = createTestContextOptionsStore({
      filesActionsStore: { setMuteAction },
    });
    store.onClickMute("mute" as never, item(), t);
    expect(setMuteAction.mock.calls[0][0]).toBe("mute");
  });

  it("onClickRemoveFromRecent -> filesActionsStore.removeFilesFromRecent", () => {
    const removeFilesFromRecent = vi.fn();
    const store = createTestContextOptionsStore({
      filesActionsStore: { removeFilesFromRecent },
    });
    store.onClickRemoveFromRecent(item(), t);
    expect(removeFilesFromRecent).toHaveBeenCalledWith([1], t);
  });

  it("onMediaFileClick -> mediaViewerDataStore.setMediaViewerData", () => {
    const setMediaViewerData = vi.fn();
    const changeUrl = vi.fn();
    const store = createTestContextOptionsStore({
      mediaViewerDataStore: { setMediaViewerData, changeUrl },
    });
    store.onMediaFileClick(5, item());
    expect(setMediaViewerData).toHaveBeenCalledWith({ visible: true, id: 5 });
  });

  it("onAddRoomsToGroup -> dialogsStore.updateRoomGroup", async () => {
    const updateRoomGroup = vi.fn(async () => {});
    const store = createTestContextOptionsStore({
      dialogsStore: { updateRoomGroup },
    });
    await store.onAddRoomsToGroup([1], "g1", t, "Group");
    expect(updateRoomGroup).toHaveBeenCalledWith("g1", expect.anything());
  });

  it("onClickDeleteSelectedFolder opens the delete dialog when confirmDelete is on", () => {
    const setDeleteDialogVisible = vi.fn();
    const store = createTestContextOptionsStore({
      dialogsStore: {
        setDeleteDialogVisible,
        setIsFolderActions: vi.fn(),
        setIsRoomDelete: vi.fn(),
      },
      filesActionsStore: { isDeleteConfirmationForced: true },
      selectedFolderStore: { getSelectedFolder: () => ({}) },
      filesStore: { setBufferSelection: vi.fn(), isThirdPartySelection: false },
    });
    store.onClickDeleteSelectedFolder(t, false);
    expect(setDeleteDialogVisible).toHaveBeenCalledWith(true);
  });
});

// A forced confirmation stands for a private room with confirmDelete off; the
// getter has its own cases in FilesActionsStore.deleteDownload.test.ts.
const deleteSetup = (isDeleteConfirmationForced: boolean) => {
  const setDeleteDialogVisible = vi.fn();
  const deleteAction = vi.fn(async () => {});
  const store = createTestContextOptionsStore({
    dialogsStore: {
      setDeleteDialogVisible,
      setIsFolderActions: vi.fn(),
      setIsRoomDelete: vi.fn(),
    },
    filesActionsStore: {
      isDeleteConfirmationForced,
      deleteAction,
      deleteRoomsAction: vi.fn(async () => {}),
    },
    filesSettingsStore: { confirmDelete: false },
    selectedFolderStore: { id: 7, getSelectedFolder: () => ({ id: 7 }) },
    filesStore: {
      setBufferSelection: vi.fn(),
      isThirdPartySelection: false,
      selection: [1, 2].map((id) => ({
        id,
        fileExst: ".docx",
        security: {},
        contextOptions: ["delete"],
      })),
    },
  });
  return { store, setDeleteDialogVisible, deleteAction };
};

describe("ContextOptionsStore — delete from the menu of a selection", () => {
  const clickDelete = (store: ReturnType<typeof deleteSetup>["store"]) =>
    (
      store.getGroupContextOptions(t) as Array<{
        key?: string;
        onClick?: () => void;
      }>
    )
      .find((option) => option.key === "delete")
      ?.onClick?.();

  it("Confirmation disabled in settings", () => {
    const { store, setDeleteDialogVisible, deleteAction } = deleteSetup(true);

    clickDelete(store);

    expect(setDeleteDialogVisible).toHaveBeenCalledWith(true);
    expect(deleteAction).not.toHaveBeenCalled();
  });

  it("deletes without the dialog when the confirmation is not forced", () => {
    const { store, setDeleteDialogVisible, deleteAction } = deleteSetup(false);

    clickDelete(store);

    expect(setDeleteDialogVisible).not.toHaveBeenCalled();
    expect(deleteAction).toHaveBeenCalledTimes(1);
  });
});

describe("ContextOptionsStore — move from the menu of a selection", () => {
  const website = {
    id: 9,
    isWebsite: true,
    security: { Read: true, Delete: true },
    contextOptions: ["open-website", "delete"],
  };
  const file = (moveTo: boolean) => ({
    id: 1,
    fileExst: ".docx",
    security: {},
    contextOptions: moveTo ? ["move-to", "delete"] : ["delete"],
  });
  const moveDisabled = (selection: object[]) =>
    (
      createTestContextOptionsStore({
        filesStore: { isThirdPartySelection: false, selection },
      }).getGroupContextOptions(t) as Array<{
        key?: string;
        disabled?: boolean;
      }>
    ).find((option) => option.key === "move-to")?.disabled;

  it("a website does not block the move of the rest of the selection", () => {
    expect(moveDisabled([website, file(true)])).toBe(false);
    expect(moveDisabled([website, file(false)])).toBe(true);
  });

  it("a selection of websites only cannot be moved", () => {
    expect(moveDisabled([website])).toBe(true);
  });
});

describe("ContextOptionsStore — delete from the menu of the open folder", () => {
  it("Confirmation disabled in settings", () => {
    const { store, setDeleteDialogVisible, deleteAction } = deleteSetup(true);

    store.onClickDeleteSelectedFolder(t, false);

    expect(setDeleteDialogVisible).toHaveBeenCalledWith(true);
    expect(deleteAction).not.toHaveBeenCalled();
  });

  it("deletes without the dialog when the confirmation is not forced", () => {
    const { store, setDeleteDialogVisible, deleteAction } = deleteSetup(false);

    store.onClickDeleteSelectedFolder(t, false);

    expect(setDeleteDialogVisible).not.toHaveBeenCalled();
    expect(deleteAction).toHaveBeenCalledTimes(1);
  });
});
