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

import React, { useEffect } from "react";
import { withTranslation } from "react-i18next";
import { observer, inject } from "mobx-react";

import {
  clearEdgeScrollingTimer,
  isMobile,
  isTablet,
  onEdgeScrolling,
} from "@docspace/shared/utils";

import { isElementInViewport } from "@docspace/shared/utils/common";
import { EMPTY_ARRAY } from "@docspace/shared/constants";
import { DeviceType, VDRIndexingAction } from "@docspace/shared/enums";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import {
  useAttachHostFilesToChat,
  notifyAlreadyAttached,
  notifyAttachmentLimit,
} from "@onlyoffice/apps-ui-kit/ai-agent/providers/files";
import FilesRowContainer from "./RowsView/FilesRowContainer";
import FilesTileContainer from "./TilesView/FilesTileContainer";
import ClientSearchProgress from "./ClientSearchProgress";
import KnowledgeVectorizationBar from "./KnowledgeVectorizationBar";
import PrivateRoomLockedBlock from "./PrivateRoomLockedBlock";
import PrivateRoomRecoveryKeyBlock from "./PrivateRoomRecoveryKeyBlock";
import PrivateRoomReplacedKeyNotice from "./PrivateRoomReplacedKeyNotice";
import { NoAccessContainerType } from "../../../../components/EmptyContainer/NoAccessContainer";
import EmptyContainer from "../../../../components/EmptyContainer";
import EmptyRoomGroupContainer from "../../../../components/EmptyContainer/EmptyRoomGroupContainer";
import withLoader from "../../../../HOCs/withLoader";
import DataTableView from "./DataTableView";
import { FILES_DATA_TABLE_LIST_CLASS } from "./DataTableView/listClass";
import withHotkeys from "../../../../HOCs/withHotkeys";
import { useRowFocus } from "../../Hooks/useRowFocus";
import NoAccessContainer from "../../../../components/EmptyContainer/NoAccessContainer";

const separatorStyles = `width: 100vw;  position: absolute; height: 3px; z-index: 1;`;
const sectionClass = "section-wrapper-content";
// The AI chat panel region (Section.ChatPanel). Dropping a file-list drag here
// attaches the dragged files to the chat composer instead of moving them.
const chatPanelSelector = "#ChatPanelWrapper";

let currentDroppable = null;
let droppableSeparator = null;
let isDragActive = false;

const fileViews = {
  tile: FilesTileContainer,
  table: DataTableView,
  row: FilesRowContainer,
};

const SectionBodyContent = (props) => {
  const {
    t,
    // tReady,
    isEmptyFilesList,
    folderId,
    dragging,
    setDragging,
    startDrag,
    setStartDrag,
    setTooltipPosition,
    isRecycleBinFolder,
    moveDragItems,
    viewAs,
    setSelection,
    setBufferSelection,
    tooltipPageX,
    tooltipPageY,
    setHotkeyCaretStart,
    setHotkeyCaret,
    hotkeyCaret,
    getSelection,
    scrollToItem,
    setScrollToItem,
    filesList,
    uploaded,
    onClickBack,
    isEmptyPage,
    currentDeviceType,
    isIndexEditingMode,
    changeIndex,
    isErrorRoomNotAvailable,
    setDropTargetPreview,
    roomsFilterGroupId,
    setEditRoomGroupsDialogVisible,
    isFilterOrSearchActive,
    isRoomsFolder,
    isFormsFolder,
    draggedFiles,
    setIsChatDropTarget,
  } = props;

  // A row the keyboard focused as a whole, coming into the list, becomes the
  // selection and the caret. A selection of several items the row is part of
  // is kept: passing through the list with Tab moves the caret only. A row
  // outside it takes the selection, so the focus and the selection agree -
  // unless it only stands in for a caret row scrolled away: then a selection
  // of several, which the user made, is kept and the row takes the caret. A
  // single selected item is replaced still, as anywhere else in the list: one
  // item is what a click selects, and the focused row taking over from it
  // loses nothing a keyboard user built.
  const onRowFocus = React.useCallback(
    ({ id, isFolder }, { standIn = false } = {}) => {
      const item = filesList.find(
        (file) => String(file.id) === id && !!file.isFolder === isFolder,
      );
      if (!item) return;
      const selection = getSelection();
      const isSelected = selection.some(
        (file) => file.id === item.id && !!file.isFolder === isFolder,
      );
      if (!isSelected && !(standIn && selection.length > 1))
        setSelection([item]);
      setHotkeyCaret(item);
      setHotkeyCaretStart(item);
    },
    [filesList, getSelection, setSelection, setHotkeyCaret, setHotkeyCaretStart],
  );

  // The real focus follows the keyboard caret, and the list is one Tab stop.
  useRowFocus(hotkeyCaret, onRowFocus);

  const attachFilesToChat = useAttachHostFilesToChat();

  const isDataTable = viewAs === "table";

  useEffect(() => {
    return () => window?.getSelection()?.removeAllRanges();
  }, []);

  useEffect(() => {
    const customScrollElm = document.querySelector(
      "#customScrollBar > .scroll-wrapper > .scroller",
    );

    if (isTablet() || isMobile() || currentDeviceType !== DeviceType.desktop) {
      customScrollElm && customScrollElm.scrollTo(0, 0);
    }
  }, [currentDeviceType]);

  useEffect(() => {
    // The DataTable view scrolls to the item by its index itself.
    if (scrollToItem && !isDataTable) {
      const { type, id } = scrollToItem;

      const targetElement = document.getElementById(`${type}_${id}`);

      if (!targetElement) return;

      const isInViewport = isElementInViewport(targetElement);

      if (!isInViewport || viewAs === "table") {
        const bodyScroll =
          isMobile() || currentDeviceType === DeviceType.mobile
            ? document.querySelector(
                "#customScrollBar > .scroll-wrapper > .scroller",
              )
            : document.querySelector(".section-scroll");

        const count =
          filesList.findIndex((elem) => elem.id === scrollToItem.id) *
          (isMobile() || currentDeviceType === DeviceType.mobile
            ? 57
            : viewAs === "table"
              ? 40
              : 48);

        bodyScroll.scrollTo(0, count);
      }
      setScrollToItem(null);
    }
  }, [scrollToItem, currentDeviceType]);

  const onBeforeunload = (e) => {
    if (!uploaded) {
      e.preventDefault();
      e.returnValue = "";
    }
  };

  const isHeaderOptionButton = (event) => {
    const parent = document.querySelector("#header_optional-button");

    if (!parent || !event.target) return false;

    return parent.contains(event.target);
  };

  const onMouseDown = (e) => {
    if (
      (e.target.closest(".scroll-body") &&
        !e.target.closest(".files-item") &&
        !e.target.closest(".not-selectable") &&
        !e.target.closest(".info-panel") &&
        !e.target.closest(".table-container_group-menu") &&
        !e.target.closest(".document-catalog") &&
        !e.target.closest("#share_calendar")) ||
      e.target.closest(".files-main-button") ||
      e.target.closest(".add-button") ||
      e.target.closest('[data-testid="filter_search_input"]') ||
      isHeaderOptionButton(e)
    ) {
      setSelection(EMPTY_ARRAY);
      setBufferSelection(null);
      setHotkeyCaretStart(null);
      setHotkeyCaret(null);
    }
  };

  const onMouseMove = (e) => {
    if (
      Math.abs(e.pageX - tooltipPageX) < 5 &&
      Math.abs(e.pageY - tooltipPageY) < 5
    ) {
      return false;
    }

    isDragActive = true;
    if (!dragging) {
      document.body.classList.add("drag-cursor");
      setDragging(true);
    }

    onEdgeScrolling(e);
    setTooltipPosition(e.pageX, e.pageY);
    const wrapperElement = document.elementFromPoint(e.clientX, e.clientY);
    if (!wrapperElement) {
      return;
    }

    setIsChatDropTarget(
      draggedFiles.length > 0 && !!wrapperElement.closest(chatPanelSelector),
    );

    droppableSeparator && droppableSeparator.remove();

    const droppable = wrapperElement.closest(".droppable");
    const tableItem = wrapperElement.closest(".table-list-item");
    const styles = tableItem && window.getComputedStyle(tableItem);
    const indexSeparatorNode = document.createElement("div");
    indexSeparatorNode.classList.add("indexing-separator");

    // The list the rows are positioned in, where the reorder line goes.
    const parent = document.querySelector(
      isDataTable
        ? `.${FILES_DATA_TABLE_LIST_CLASS}`
        : ".ReactVirtualized__Grid__innerScrollContainer",
    );

    if (styles) {
      indexSeparatorNode.setAttribute("style", separatorStyles);
      indexSeparatorNode.style.top = styles.top;
    }
    if (currentDroppable !== droppable) {
      if (currentDroppable) {
        if (viewAs === "table") {
          const value = currentDroppable.getAttribute("value");

          const documentTitle = currentDroppable.getAttribute(
            "data-document-title",
          );
          setDropTargetPreview(documentTitle);

          const classElements = document.getElementsByClassName(value);

          // add check for column with width = 0, because without it dark theme d`n`d have bug color
          // 30 - it`s column padding
          Array.from(classElements).forEach((cl) => {
            if (cl.clientWidth - 30) {
              cl.classList.remove("droppable-hover");
            }
          });
          if (isIndexEditingMode) {
            droppableSeparator.remove();
          }
        } else {
          const documentTitle = currentDroppable.getAttribute(
            "data-document-title",
          );
          setDropTargetPreview(documentTitle);

          currentDroppable.classList.remove("droppable-hover");
        }
      }
      currentDroppable = droppable;
      droppableSeparator = indexSeparatorNode;
      if (currentDroppable) {
        if (viewAs === "table") {
          const value = currentDroppable.getAttribute("value");

          const documentTitle = currentDroppable.getAttribute(
            "data-document-title",
          );
          setDropTargetPreview(documentTitle);

          const classElements = document.getElementsByClassName(value);

          // add check for column with width = 0, because without it dark theme d`n`d have bug color
          // 30 - it`s column padding
          Array.from(classElements).forEach((cl) => {
            if (cl.clientWidth - 30) {
              cl.classList.add("droppable-hover");
            }
          });
          if (isIndexEditingMode) {
            parent.insertBefore(indexSeparatorNode, tableItem);
          }
        } else {
          currentDroppable.classList.add("droppable-hover");
          currentDroppable = droppable;
          droppableSeparator = indexSeparatorNode;

          const documentTitle = currentDroppable.getAttribute(
            "data-document-title",
          );
          setDropTargetPreview(documentTitle);
        }
      } else {
        setDropTargetPreview(null);
      }
    } else if (isIndexEditingMode) {
      droppableSeparator && droppableSeparator.remove();

      const wrappedClass = wrapperElement && wrapperElement.className;
      droppableSeparator = indexSeparatorNode;

      if (wrappedClass === sectionClass) {
        indexSeparatorNode.setAttribute(
          "style",
          `${separatorStyles}bottom: 0px;`,
        );
        return parent.append(indexSeparatorNode);
      }

      parent.insertBefore(indexSeparatorNode, tableItem);
    }
  };

  const onMoveTo = (destFolderId, title) => {
    const id = Number.isNaN(+destFolderId) ? destFolderId : +destFolderId;
    moveDragItems(id, title);
  };

  const onMouseUp = (e) => {
    clearEdgeScrollingTimer();
    setStartDrag(false);
    setIsChatDropTarget(false);

    const droppedOnChatPanel = !!e.target.closest(chatPanelSelector);

    setTimeout(() => {
      isDragActive = false;
      setDragging(false);
      document.body.classList.remove("drag-cursor");
      droppableSeparator && droppableSeparator.remove();
    }, 0);

    if (droppedOnChatPanel) {
      // A folder-only drag lands here as a no-op: nothing to attach, and the
      // panel is not a `.droppable`, so the move path below must not run either.
      if (isDragActive && draggedFiles.length > 0) {
        attachFilesToChat(draggedFiles)
          .then(({ skippedOverLimit, duplicates, cap }) => {
            // Files that did not make it onto the composer — capped or
            // already there — must not vanish without a word. The cap is
            // per section, so quote the one that applied.
            notifyAlreadyAttached(t, duplicates);
            notifyAttachmentLimit(t, skippedOverLimit, cap);
          })
          .catch((error) => toastr.error(error));
      }

      return;
    }

    const treeElem = e.target.closest(".tree-drag");
    const treeDataValue = treeElem?.dataset?.value;
    const splitValue = treeDataValue && treeDataValue.split(" ");
    const isDragging = splitValue && splitValue.includes("dragging");
    const treeValue = isDragging ? splitValue[0] : null;

    const elem = isIndexEditingMode
      ? e.target.closest(".files-item") || e.target.closest(`.${sectionClass}`)
      : e.target.closest(".droppable");

    const title = elem && elem.dataset.title;
    const value = elem && elem.getAttribute("value");
    if (
      ((!value && !treeValue) || isRecycleBinFolder || !isDragActive) &&
      !isIndexEditingMode
    ) {
      return;
    }

    const selectedFolderId = value
      ? value.split("_").slice(1, -3).join("_")
      : treeValue;

    if (!isIndexEditingMode && selectedFolderId) {
      return onMoveTo(selectedFolderId, title);
    }
    if (filesList.length === 1) return;

    const replaceableItemId = Number.isNaN(+selectedFolderId)
      ? selectedFolderId
      : +selectedFolderId;

    const replaceableItemType = value && value.split("_").slice(0, 1).join("_");
    const isSectionTarget = elem && elem.className === sectionClass;

    let replaceable;
    if (isSectionTarget) {
      replaceable = filesList[filesList.length - 1];
    } else {
      const replaceableItemIndex = filesList.findIndex((i) =>
        replaceableItemType === "file"
          ? i.id === replaceableItemId && !i.isFolder
          : i.id === replaceableItemId && i.isFolder,
      );

      if (replaceableItemIndex > -1) {
        replaceable = filesList[replaceableItemIndex];
      }
    }

    if (!replaceable) return;

    changeIndex(VDRIndexingAction.MoveIndex, replaceable, t, isSectionTarget);
  };

  const onDropEvent = () => {
    setDragging(false);
  };

  const onDragOver = (e) => {
    e.preventDefault();

    const hasFiles =
      e.dataTransfer.types.includes("Files") ||
      e.dataTransfer.types.includes("application/x-moz-file");

    if (hasFiles && e.dataTransfer.dropEffect !== "none") {
      setDragging(true);
    }
  };

  const onDragLeaveDoc = (e) => {
    e.preventDefault();

    const hasFiles =
      e.dataTransfer.types.includes("Files") ||
      e.dataTransfer.types.includes("application/x-moz-file");

    if (!e.relatedTarget || !hasFiles) {
      setDragging(false);
    }
  };

  useEffect(() => {
    window.addEventListener("beforeunload", onBeforeunload);
    window.addEventListener("mousedown", onMouseDown);
    startDrag && window.addEventListener("mouseup", onMouseUp);
    startDrag && document.addEventListener("mousemove", onMouseMove);

    document.addEventListener("dragover", onDragOver);
    document.addEventListener("dragleave", onDragLeaveDoc);
    document.addEventListener("drop", onDropEvent, true);

    return () => {
      window.removeEventListener("beforeunload", onBeforeunload);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("mousemove", onMouseMove);

      document.removeEventListener("dragover", onDragOver);
      document.removeEventListener("dragleave", onDragLeaveDoc);
      document.removeEventListener("drop", onDropEvent, true);
    };
  }, [
    onMouseUp,
    onMouseMove,
    onClickBack,
    startDrag,
    folderId,
    viewAs,
    uploaded,
    currentDeviceType,
    filesList,
  ]);

  if (isErrorRoomNotAvailable)
    return <NoAccessContainer type={NoAccessContainerType.Room} />;

  if (isEmptyFilesList) {
    if (
      roomsFilterGroupId &&
      !isFilterOrSearchActive &&
      (isRoomsFolder || isFormsFolder)
    ) {
      const onManageGroups = () => {
        setEditRoomGroupsDialogVisible?.(true);
      };

      return (
        <EmptyRoomGroupContainer
          onManageGroups={onManageGroups}
          isFormsSection={isFormsFolder}
        />
      );
    }
    return (
      <>
        <KnowledgeVectorizationBar />
        {/* Spec: private-rooms/key-management, "A locked key is reported by a block in a private room" */}
        <PrivateRoomRecoveryKeyBlock />
        <PrivateRoomLockedBlock
          fallback={<EmptyContainer isEmptyPage={isEmptyPage} />}
        />
      </>
    );
  }

  const FileViewComponent = fileViews[viewAs] ?? FilesRowContainer;

  return (
    <>
      <KnowledgeVectorizationBar />
      {/* The table reads from here whether a notice stands above it. */}
      <div data-files-notices="" style={{ display: "contents" }}>
        <PrivateRoomLockedBlock />
        <PrivateRoomRecoveryKeyBlock />
        <PrivateRoomReplacedKeyNotice />
      </div>
      <ClientSearchProgress />
      {/* Where the list is for useRowFocus in every layout: the mobile one
          has no section scroller to find it by. No box of its own, so the
          view lays out as before. */}
      <div data-files-list="" style={{ display: "contents" }}>
        <FileViewComponent />
      </div>
    </>
  );
};

export default inject(
  ({
    settingsStore,
    filesStore,
    selectedFolderStore,
    treeFoldersStore,
    filesActionsStore,
    uploadDataStore,
    indexingStore,
    dialogsStore,
  }) => {
    const {
      isEmptyFilesList,
      dragging,
      setDragging,
      viewAs,
      setTooltipPosition,
      startDrag,
      setStartDrag,
      setSelection,
      tooltipPageX,
      tooltipPageY,
      setBufferSelection,
      setHotkeyCaretStart,
      setHotkeyCaret,
      hotkeyCaret,
      scrollToItem,
      setScrollToItem,
      filesList,
      isEmptyPage,
      isErrorRoomNotAvailable,
      draggedFiles,
      setIsChatDropTarget,
    } = filesStore;

    const { setEditRoomGroupsDialogVisible } = dialogsStore;

    const { roomsFilter } = filesStore;

    const { primaryProgressDataStore, uploaded } = uploadDataStore;
    const { setDropTargetPreview } = primaryProgressDataStore;

    return {
      dragging,
      startDrag,
      setStartDrag,

      isEmptyFilesList,
      setDragging,
      folderId: selectedFolderStore.id,
      setTooltipPosition,
      isRecycleBinFolder: treeFoldersStore.isRecycleBinFolder,
      isRoomsFolder: treeFoldersStore.isRoomsFolder,
      isFormsFolder: treeFoldersStore.isFormsFolder,
      moveDragItems: filesActionsStore.moveDragItems,
      changeIndex: filesActionsStore.changeIndex,
      viewAs,
      draggedFiles,
      setSelection,
      setBufferSelection,
      setIsChatDropTarget,
      tooltipPageX,
      tooltipPageY,
      setHotkeyCaretStart,
      setHotkeyCaret,
      hotkeyCaret,
      // Read when a row takes the focus, not on render: the body need not
      // re-render with every change of the selection.
      getSelection: () => filesStore.selection,
      scrollToItem,
      setScrollToItem,
      filesList,
      uploaded,
      onClickBack: filesActionsStore.onClickBack,
      currentDeviceType: settingsStore.currentDeviceType,
      isEmptyPage,
      isIndexEditingMode: indexingStore.isIndexEditingMode,
      isErrorRoomNotAvailable,
      setDropTargetPreview,
      roomsFilterGroupId: roomsFilter?.groupId,
      setEditRoomGroupsDialogVisible,
      // Check if any filter or search is active (excluding sorting and groupId)
      isFilterOrSearchActive: !!(
        roomsFilter?.filterValue ||
        roomsFilter?.type ||
        roomsFilter?.subjectId ||
        roomsFilter?.subjectOwnerId ||
        roomsFilter?.provider ||
        roomsFilter?.quotaFilter ||
        (roomsFilter?.tags && roomsFilter?.tags.length > 0) ||
        roomsFilter?.withoutTags
      ),
    };
  },
)(
  withTranslation(["Files", "Common", "Translations"])(
    withHotkeys(withLoader(observer(SectionBodyContent))()),
  ),
);
