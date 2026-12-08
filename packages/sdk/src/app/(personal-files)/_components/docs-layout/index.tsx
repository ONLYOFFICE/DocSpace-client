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

"use client";

import React from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import type {
  TFile,
  TFilesSettings,
  TFolder,
} from "@docspace/shared/api/files/types";
import type { TSettings } from "@docspace/shared/api/settings/types";
import type { TPathParts } from "@docspace/shared/types";
import { FolderType, DeviceType } from "@docspace/shared/enums";
import { RoomsType } from "@docspace/shared/enums";
import FilesSelector from "@onlyoffice/apps-ui-kit/selectors/Files";
import { usePickerFileTitles } from "@docspace/shared/hooks/usePickerFileTitles";
import type {
  FilesSelectorProps,
  FolderDtoInteger,
  TSelectedFileInfo,
  FileEntryDtoIntegerAllOfSecurity,
} from "@onlyoffice/apps-ui-kit/selectors/Files/FilesSelector.types";
import type { TBreadCrumb } from "@onlyoffice/apps-ui-kit/components/selector";
import { FloatingButton } from "@onlyoffice/apps-ui-kit/components/floating-button";
import { QuickActions } from "@onlyoffice/apps-ui-kit/components/quick-actions";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import WarningComponent from "@onlyoffice/apps-ui-kit/components/navigation/sub-components/WarningComponent";
import EmptyPrivateRoomView from "@docspace/shared/components/empty-views/empty-private-room";
import { isFolder as isFolderBelowRoom } from "@docspace/shared/utils/typeGuards";

import { SectionWrapper } from "@/app/(docspace)/_components/section";
import Header from "@/app/(docspace)/_components/header";
import useFrameHeaderConfig from "@/hooks/useFrameHeaderConfig";
import useShowFilterParam from "@/hooks/useShowFilterParam";
import useDeviceType from "@/hooks/useDeviceType";
import { Filter } from "@/app/(docspace)/_components/filter";
import SelectionArea from "@/app/(docspace)/_components/selection-area";
import FilesMediaViewer from "@/app/(docspace)/_components/FilesMediaViewer";
import { DeviceTypeObserver } from "@/app/(docspace)/_components/DeviceTypeObserver";
import Dialogs from "@/app/(docspace)/_components/dialogs";
import RootScrollbar from "@/app/(docspace)/_components/RootScrollbar";
import List from "@/app/(docspace)/(files)/_components/list";
import { OpenFileContext } from "@/app/(docspace)/_contexts/OpenFileContext";
import openDocEditor from "@/app/(docspace)/_utils/open-doc-editor";
import { ShareContext } from "@/app/(docspace)/_contexts/ShareContext";
import { CopyShareLinkContext } from "@/app/(docspace)/_contexts/CopyShareLinkContext";
import { ShareLinkService } from "@docspace/shared/services/share-link.service";
import { copyShareLink } from "@docspace/shared/components/share/Share.helpers";
import { InfoContext } from "@/app/(docspace)/_contexts/InfoContext";
import { DeleteContext } from "@/app/(docspace)/_contexts/DeleteContext";
import { FileOperationsContext } from "@/app/(docspace)/_contexts/FileOperationsContext";
import { RenameContext } from "@/app/(docspace)/_contexts/RenameContext";
import { VersionHistoryContext } from "@/app/(docspace)/_contexts/VersionHistoryContext";
import { ConvertContext } from "@/app/(docspace)/_contexts/ConvertContext";
import { AskAIContext } from "@/app/(docspace)/_contexts/AskAIContext";
import type {
  TFileItem,
  TFolderItem,
} from "@/app/(docspace)/_hooks/useItemList";
import { useSettingsStore } from "@/app/(docspace)/_store/SettingsStore";
import { useFilesListStore } from "@/app/(docspace)/_store/FilesListStore";
import RoomDialogs from "@/app/(rooms)/_components/room-dialogs";
import useRoomActions from "@/app/(rooms)/_hooks/useRoomActions";
import {
  InfoPanelBody as DocsInfoPanelBody,
  InfoPanelHeader as DocsInfoPanelHeader,
  InfoPanelEditLinkDialog,
  InfoPanelEmbeddingDialog,
} from "@/app/(docspace)/_components/info-panel";
import {
  InfoPanelView,
  useInfoPanelStore,
} from "@/app/(docspace)/_store/InfoPanelStore";
import { useUploadStore } from "@/app/(docspace)/_store/UploadStore";

import { useSDKConfig } from "@/providers/SDKConfigProvider";

import ConvertDialog from "../convert-dialog";
import CreateFileDialog from "../create-file-dialog";
import DocsMainButton from "../main-button";
import VersionHistoryPanel from "../version-history-panel";
import { useVersionHistoryStore } from "../../_store/VersionHistoryStore";

import useDocsActions, {
  type TDocumentExtension,
} from "../../_hooks/useDocsActions";
import { useDocsMenuModels } from "../../_hooks/useDocsMenuModels";

import useTrashActions from "../../_hooks/useTrashActions";
import useFileOperations from "../../_hooks/useFileOperations";
import useRenameActions from "../../_hooks/useRenameActions";
import useConvertActions from "../../_hooks/useConvertActions";
import { useDocsSettingsStore } from "../../_store/DocsSettingsStore";
import { useDocsUserStore } from "../../_store/DocsUserStore";
import type { SelectorMode } from "../../_hooks/useFileOperations";
import { useDocsFrameBridge } from "../../_hooks/useDocsFrameBridge";

import DropZone from "../drop-zone";
import ConflictResolveDialog from "../conflict-resolve-dialog";
import DeleteDialog from "../delete-dialog";
import RenameDialog from "../rename-dialog";
import UploadPanel from "../upload-panel";
import ShareSelector from "../share-selector";
import useDocsHotkeys from "../../_hooks/useDocsHotkeys";
import useDragActions from "../../_hooks/useDragActions";
import { useDragStore } from "../../_store/DragStore";
import { DragContext } from "@/app/(docspace)/_contexts/DragContext";
import DragTooltip from "../drag-tooltip";

import {
  getPrivateFileContextOptions,
  PRIVATE_FOLDER_CONTEXT_OPTIONS,
} from "../../_constants/private-context-options";
import { getEncryptedOpenRefusal } from "@docspace/shared/services/private-room/private-menu-rules";

import {
  useOpenAiChat,
  useAiChatPanel,
  type AiChatPanelBindings,
} from "@onlyoffice/apps-ui-kit/ai-agent/ai-chat-panel";
import { usePanelExclusivity } from "@/app/(docspace)/_hooks/usePanelExclusivity";
import {
  useAttachHostFilesToChat,
  notifyAlreadyAttached,
  notifyAttachmentLimit,
} from "@onlyoffice/apps-ui-kit/ai-agent/providers/files";

import styles from "./DocsLayout.module.scss";
import { makeDropUpload } from "./drop-upload";
import { makeOpenFile } from "./open-encrypted";

type DocsLayoutProps = {
  folders: TFolder[];
  files: TFile[];
  total: number;
  current: TFolder;
  pathParts: TPathParts[];
  filesSettings: TFilesSettings;
  portalSettings: TSettings;
  filesFilter: string;
  /** Hide "Add to favorites" in context menus (rooms internals, trash). */
  withoutFavorite?: boolean;
  infoPanelHeader?: React.ReactNode;
  infoPanelBody?: React.ReactNode;
  /**
   * Enables private-room semantics: slim main-button (folder + upload),
   * no quick-actions, filtered context menu, encrypted empty-view, drag-drop
   * unblocked for rooms. Caller still owns `uploadFilesToFolder`.
   */
  isPrivate?: boolean;
  /**
   * When true the room is archived (read-only). Narrows the context-menu
   * to the archive whitelist and hides all upload/create actions.
   * Only meaningful when `isPrivate` is also true.
   */
  isArchive?: boolean;
  /**
   * Override the upload pipeline (private rooms swap in encrypted upload);
   * gets the folder row the files were dropped on, if any.
   */
  uploadFilesToFolder?: (
    files: FileList | File[],
    targetFolderId?: number | string,
  ) => Promise<void>;
  /** Creates documents in place of the editor (private rooms create them encrypted). */
  createFileInFolder?: (
    folderId: number | string,
    title: string,
    extension: TDocumentExtension,
  ) => Promise<boolean>;
  /** Root-room id for HPKE-Auth unwrap of encrypted previews. */
  currentRoomId?: number | string | null;
  /** Whether the current user has loaded their E2EE key pair. */
  hasEncryptionKeys?: boolean;
};

// Shared panel bindings (button/content/visibility) plus the Personal
// Files-specific "Ask AI" file-attach handler layered on top.
type DocsLayoutAiBindings = AiChatPanelBindings & {
  onAskAI: (item: TFileItem) => void;
};

// The picker refetches its list whenever one of these props changes, and a
// loaded list re-renders this layout (the decrypted names of the picker), so
// they keep one identity: inline values would make it refetch without end.
const NO_TREE_FOLDERS: FolderDtoInteger[] = [];
const noArchiveError = () => "";
const isPrivateRoom = (room: FolderDtoInteger) => room?.private === true;

const getSubmitLabel = (mode: SelectorMode, t: (key: string) => string) => {
  if (mode === "copy") return t("Common:CopyHere");
  if (mode === "move") return t("Common:MoveHere");
  return t("Common:RestoreHere");
};

const DocsLayoutCore = observer(
  ({
    folders,
    files,
    total,
    current,
    pathParts,
    filesSettings,
    portalSettings,
    filesFilter,
    withoutFavorite,
    infoPanelHeader,
    infoPanelBody,
    isPrivate,
    isArchive,
    uploadFilesToFolder: uploadFilesToFolderOverride,
    createFileInFolder,
    currentRoomId,
    hasEncryptionKeys,
    ai,
  }: DocsLayoutProps & { ai?: DocsLayoutAiBindings }) => {
    const { t } = useTranslation(["Common"]);
    const { isEmptyList } = useSettingsStore();
    const { rootFolderType } = useFilesListStore();
    const infoPanelStore = useInfoPanelStore();
    const versionHistoryStore = useVersionHistoryStore();
    const docsUserStore = useDocsUserStore();
    const { sdkConfig } = useSDKConfig();
    // Spec: private-rooms/sdk-surface, "Decrypted titles in lists and history"
    const pickerFileTitles = usePickerFileTitles(docsUserStore.user?.id);

    const { roomChanged } = useRoomActions();

    const onInfoPanelRoomUpdated = React.useCallback(() => {
      const sel = infoPanelStore.selection;
      if (!sel || !("isRoom" in sel) || !sel.isRoom) return;
      roomChanged(sel.id as number);
    }, [infoPanelStore, roomChanged]);

    const { headerOffset, frameHeaderVars } = useFrameHeaderConfig();
    const showFilter = useShowFilterParam();
    const { currentDeviceType } = useDeviceType();
    const isMobile = currentDeviceType === DeviceType.mobile;

    const isMyDocuments = rootFolderType === FolderType.USER;
    const isInRooms =
      rootFolderType === FolderType.Rooms ||
      rootFolderType === FolderType.Archive;
    const isCanCreate = !!current.security?.Create;
    // Archived private rooms are read-only; never show the action button.
    const isActionButtonEnabled =
      (isMyDocuments || isInRooms) &&
      !sdkConfig?.disableActionButton &&
      isCanCreate &&
      !(isPrivate && isArchive);

    const privateCreate = React.useMemo(
      () =>
        isPrivate ? { canCreateFiles: !!hasEncryptionKeys } : undefined,
      [isPrivate, hasEncryptionKeys],
    );

    const docsActions = useDocsActions({
      uploadFilesToFolderOverride,
      createFileOverride: createFileInFolder,
      privateCreate,
    });
    const {
      uploadFilesToFolder,
      openCreateDialog,
      closeCreateDialog,
      onSaveCreate,
      dialogVisible,
      dialogType,
      isCreating,
      onUploadFiles,
      onUploadFolder,
      uploadConflictDialogVisible,
      uploadConflictItems,
      confirmUploadConflict,
      closeUploadConflictDialog,
    } = docsActions;

    const isAiChatPanelVisible = ai?.isChatPanelVisible ?? false;
    const isAiChatPanelFullscreen = ai?.isChatPanelFullscreen ?? false;

    const { desktopModel, quickActionItems } = useDocsMenuModels({
      openCreateDialog,
      onUploadFiles,
      onUploadFolder,
      privateCreate,
    });
    const showQuickActions =
      isActionButtonEnabled && quickActionItems.length > 0;

    const docsSettingsStore = useDocsSettingsStore();
    const { filesSettings: portalFilesSettings } = docsSettingsStore;

    // Private rooms, active and archived alike, filter each item's options;
    // non-private rooms have no filter.
    const allowedContextOptions = React.useMemo(
      () =>
        isPrivate
          ? (file: TFile) =>
              getPrivateFileContextOptions({
                notOpenable:
                  getEncryptedOpenRefusal(
                    file,
                    portalFilesSettings?.extsWebEncrypt,
                  ) !== null,
                hasKeys: !!hasEncryptionKeys,
              })
          : undefined,
      [isPrivate, hasEncryptionKeys, portalFilesSettings],
    );
    const allowedFolderContextOptions = isPrivate
      ? PRIVATE_FOLDER_CONTEXT_OPTIONS
      : undefined;

    const handleCreateFolder = React.useCallback(
      () => openCreateDialog("folder"),
      [openCreateDialog],
    );

    const emptyView = React.useMemo(() => {
      if (!isPrivate) return undefined;
      return (
        <EmptyPrivateRoomView
          canCreate={isActionButtonEnabled}
          onCreateFolder={handleCreateFolder}
          onUploadFiles={onUploadFiles}
          isFolder={isFolderBelowRoom(current)}
        />
      );
    }, [
      isPrivate,
      isActionButtonEnabled,
      handleCreateFolder,
      onUploadFiles,
      current,
    ]);

    useDocsFrameBridge({
      isReady: true,
      uploadFilesToFolder,
      openCreateDialog,
      enabled: !isPrivate,
    });

    const uploadStore = useUploadStore();

    const {
      renameDialogVisible,
      renameInitialName,
      isRenaming,
      requestRename,
      closeRenameDialog,
      confirmRename,
    } = useRenameActions();

    const { defaultUploadFilesToFolder } = docsActions;
    const uploadDecryptedCopies = React.useCallback(
      (files: File[], folderId: number | string) =>
        defaultUploadFilesToFolder(files, folderId, true),
      [defaultUploadFilesToFolder],
    );

    const {
      selectorDialogVisible,
      selectorMode,
      hasRooms,
      foldersTree,
      selectorInitData,
      disabledItems,
      selectorPinnedRootId,
      showEncryptedTransferBanner,
      getSelectorIsDisabled,
      operationProgress,
      trackOperation,
      requestCopy,
      requestCopyItems,
      requestMove,
      requestMoveItems,
      requestRestore,
      requestRestoreItems,
      requestDuplicate,
      closeSelectorDialog,
      confirmOperation,
      conflictDialogVisible,
      conflictItems,
      closeConflictDialog,
      confirmConflict,
    } = useFileOperations({
      uploadDecryptedFiles: uploadDecryptedCopies,
    });

    const {
      isTrash,
      isPermanentDelete,
      requestDeleteItem,
      requestDelete,
      deleteDialogVisible,
      deleteDialogItemCount,
      isDeleting,
      closeDeleteDialog,
      confirmDelete,
      requestEmptyTrash,
      emptyTrashDialogVisible,
      isEmptyingTrash,
      closeEmptyTrashDialog,
      confirmEmptyTrash,
    } = useTrashActions(trackOperation);

    const deleteHandler = React.useMemo(
      () => ({
        deleteItem: requestDeleteItem,
        deleteItems: requestDelete,
        emptyTrash: requestEmptyTrash,
      }),
      [requestDeleteItem, requestDelete, requestEmptyTrash],
    );

    const guardedRename = React.useCallback(
      (item: TFileItem | TFolderItem) => {
        if (isPrivate && !item.isFolder && (item as TFileItem).encrypted) {
          toastr.info(t("Common:PrivateRoomRenameNotSupported"));
          return;
        }
        requestRename(item);
      },
      [requestRename, isPrivate, t],
    );

    const renameHandler = React.useMemo(
      () => ({ renameItem: guardedRename }),
      [guardedRename],
    );

    const fileOperationsHandler = React.useMemo(
      () => ({
        copyItem: requestCopy,
        moveItem: requestMove,
        duplicateItem: requestDuplicate,
        restoreItem: requestRestore,
        copyItems: requestCopyItems,
        moveItems: requestMoveItems,
        restoreItems: requestRestoreItems,
      }),
      [
        requestCopy,
        requestCopyItems,
        requestMove,
        requestMoveItems,
        requestDuplicate,
        requestRestore,
        requestRestoreItems,
      ],
    );

    const openFileInEditor = React.useCallback(
      (file: TFileItem, preview?: boolean) => {
        openDocEditor({
          fileId: file.id,
          action: preview ? "view" : undefined,
          openInSameTab:
            sdkConfig?.openEditorInSameTab ?? filesSettings.openEditorInSameTab,
          frameConfig: sdkConfig,
          file,
        });
      },
      [filesSettings.openEditorInSameTab, sdkConfig],
    );

    const {
      convertDialogVisible,
      convertTarget,
      isConverting,
      convertProgress,
      requestConvert,
      closeConvertDialog,
      confirmConvert,
      onChangeStoreOriginal,
    } = useConvertActions();

    const { onItemMouseDown } = useDragActions({ trackOperation });
    const dragStore = useDragStore();

    const dropUpload = makeDropUpload({
      isPrivate: !!isPrivate,
      privateUpload: uploadFilesToFolderOverride,
      genericUpload: uploadFilesToFolder,
      canCreate: isCanCreate && !isArchive,
    });

    const dragContextValue: React.ContextType<typeof DragContext> = {
      onItemMouseDown,
      isDragging: dragStore.dragging || dragStore.osDragging,
      onFilesDroppedToFolder: (files, folderId) => dropUpload(files, folderId),
      onFilesDroppedToCurrentFolder: (files) => dropUpload(files),
      // Hovered sub-folder overrides the current-folder default in the
      // "Drop to" label; clearing it falls back to the current folder.
      onFolderDragOver: dragStore.setOsHoveredFolderTitle,
      onFolderDragLeave: () => dragStore.setOsHoveredFolderTitle(null),
    };

    const storeOriginalFiles =
      portalFilesSettings?.storeOriginalFiles ?? false;

    const openFileHandler = React.useMemo(
      () =>
        makeOpenFile({
          isPrivate,
          filesSettings: portalFilesSettings,
          t,
          info: (message) => toastr.info(message),
          requestConvert,
          openFileInEditor,
        }),
      [openFileInEditor, requestConvert, isPrivate, portalFilesSettings, t],
    );
    const shareHandler = React.useCallback(
      (item: TFileItem | TFolderItem) => {
        infoPanelStore.open(item);
        infoPanelStore.setView(InfoPanelView.infoShare);
      },
      [infoPanelStore],
    );

    const copyShareLinkHandler = React.useCallback(
      async (item: TFileItem | TFolderItem) => {
        const primaryLink = await ShareLinkService.getPrimaryLink(item);
        if (primaryLink) {
          copyShareLink(item, primaryLink, t);
          infoPanelStore.setShareChanged(true);
        }
      },
      [t, infoPanelStore],
    );

    const infoHandler = React.useCallback(
      (item: TFileItem | TFolderItem) => {
        infoPanelStore.open(item);
        infoPanelStore.setView(InfoPanelView.infoDetails);
      },
      [infoPanelStore],
    );

    const versionHistoryHandler = React.useCallback(
      (item: TFileItem) => {
        versionHistoryStore.open(item as TFile);
      },
      [versionHistoryStore],
    );

    const layoutMode =
      isAiChatPanelVisible && isAiChatPanelFullscreen
        ? "ai-fullscreen"
        : "default";

    useDocsHotkeys({
      onOpenFile: (item) => {
        if (!item.isFolder) openFileHandler(item as TFileItem);
      },
      onRenameItem: guardedRename,
      onDeleteItems: requestDelete,
      onCreateFile: openCreateDialog,
      onUploadFiles,
      onUploadFolder,
    });

    return (
      <DragContext.Provider value={dragContextValue}>
        <OpenFileContext.Provider value={openFileHandler}>
          <InfoContext.Provider value={infoHandler}>
            <ShareContext.Provider value={shareHandler}>
              <CopyShareLinkContext.Provider value={copyShareLinkHandler}>
                <DeleteContext.Provider value={deleteHandler}>
                  <RenameContext.Provider value={renameHandler}>
                    <FileOperationsContext.Provider
                      value={fileOperationsHandler}
                    >
                      <VersionHistoryContext.Provider
                        value={versionHistoryHandler}
                      >
                        <ConvertContext.Provider value={requestConvert}>
                          <AskAIContext.Provider value={ai?.onAskAI ?? null}>
                            <div
                              className={styles.root}
                              style={frameHeaderVars}
                              data-layout-mode={layoutMode}
                              data-no-filter={showFilter ? undefined : ""}
                            >
                              <DropZone
                                onFilesDropped={dropUpload}
                                disabled={
                                  (!isMyDocuments && !isPrivate) ||
                                  (isPrivate && !!isArchive)
                                }
                                currentFolderTitle={current.title}
                                canCreate={isCanCreate}
                              >
                                <RootScrollbar>
                                  <SectionWrapper
                                    sectionHeaderContent={
                                      <Header
                                        current={current}
                                        pathParts={pathParts}
                                        isEmptyList={isEmptyList}
                                        isInfoPanelVisible={
                                          infoPanelStore.isVisible
                                        }
                                        onToggleInfoPanel={
                                          infoPanelStore.toggle
                                        }
                                        headerOffset={headerOffset}
                                      />
                                    }
                                    stickyTableHeader
                                    scrollableBanner={showQuickActions}
                                    sectionBannerContent={
                                      showQuickActions ? (
                                        <div
                                          className={styles.createNewSection}
                                        >
                                          <QuickActions
                                            items={quickActionItems}
                                            className={styles.quickActions}
                                            prevLabel={t("Common:Previous")}
                                            nextLabel={t("Common:Next")}
                                          />
                                        </div>
                                      ) : undefined
                                    }
                                    sectionWarningContent={
                                      isTrash ? (
                                        <WarningComponent
                                          title={t(
                                            "Common:TrashAutoDeleteWarning",
                                            {
                                              sectionName: t(
                                                "Common:TrashSection",
                                              ),
                                            },
                                          )}
                                        />
                                      ) : undefined
                                    }
                                    sectionFilterContent={
                                      <Filter
                                        filesFilter={filesFilter}
                                        currentFolderId={current.id}
                                        hideSearch={isPrivate}
                                        showMainButton={
                                          isActionButtonEnabled && !isMobile
                                        }
                                        mainButtonProps={
                                          isActionButtonEnabled && !isMobile
                                            ? {
                                                isDropdown: true,
                                                model: desktopModel,
                                                text: t("Common:New"),
                                              }
                                            : undefined
                                        }
                                      />
                                    }
                                    sectionBodyContent={
                                      <List
                                        total={total}
                                        folders={folders}
                                        files={files}
                                        filesSettings={filesSettings}
                                        portalSettings={portalSettings}
                                        filesFilter={filesFilter}
                                        current={current}
                                        currentUserId={docsUserStore.user?.id}
                                        infoPanelVisible={
                                          infoPanelStore.isVisible ||
                                          isAiChatPanelVisible
                                        }
                                        allowedContextOptions={
                                          allowedContextOptions
                                        }
                                        allowedFolderContextOptions={
                                          allowedFolderContextOptions
                                        }
                                        emptyView={emptyView}
                                        isPrivate={isPrivate}
                                        hasEncryptionKeys={hasEncryptionKeys}
                                      />
                                    }
                                    infoPanelHeaderContent={
                                      infoPanelHeader ?? <DocsInfoPanelHeader />
                                    }
                                    infoPanelBodyContent={
                                      infoPanelBody ?? (
                                        <DocsInfoPanelBody
                                          onTagsChanged={onInfoPanelRoomUpdated}
                                          onRoomUpdated={onInfoPanelRoomUpdated}
                                        />
                                      )
                                    }
                                    isInfoPanelVisible={
                                      infoPanelStore.isVisible
                                    }
                                    setIsInfoPanelVisible={(v: boolean) => {
                                      if (v) {
                                        if (!infoPanelStore.isVisible) {
                                          infoPanelStore.toggle();
                                        }
                                      } else {
                                        infoPanelStore.close();
                                      }
                                    }}
                                    chatPanelContent={ai?.chatPanelContent}
                                    isChatPanelVisible={isAiChatPanelVisible}
                                    setIsChatPanelVisible={(v: boolean) => {
                                      if (!v) ai?.closeChatPanel();
                                    }}
                                    isEmptyPage={isEmptyList}
                                    filesFilter={filesFilter}
                                  />
                                  <SelectionArea />
                                  <FilesMediaViewer
                                    filesSettings={filesSettings}
                                    currentRoomId={currentRoomId}
                                  />
                                  <DeviceTypeObserver />
                                  <Dialogs />
                                </RootScrollbar>
                              </DropZone>
                              {isActionButtonEnabled && isMobile ? (
                                <DocsMainButton
                                  mode="mobile"
                                  actions={docsActions}
                                />
                              ) : null}
                              <InfoPanelEditLinkDialog />
                              <InfoPanelEmbeddingDialog
                                isAdmin={
                                  !!(
                                    docsUserStore.user?.isAdmin ||
                                    docsUserStore.user?.isOwner
                                  )
                                }
                              />
                              {isInRooms && !isPrivate ? <RoomDialogs /> : null}
                              <ShareSelector />
                              <VersionHistoryPanel />
                              <CreateFileDialog
                                visible={dialogVisible}
                                type={dialogType}
                                isCreating={isCreating}
                                onClose={closeCreateDialog}
                                onSave={onSaveCreate}
                              />
                              <DeleteDialog
                                visible={deleteDialogVisible}
                                isLoading={isDeleting}
                                itemCount={deleteDialogItemCount}
                                isTrash={isTrash}
                                isPermanentDelete={isPermanentDelete}
                                onClose={closeDeleteDialog}
                                onConfirm={confirmDelete}
                              />
                              <DeleteDialog
                                visible={emptyTrashDialogVisible}
                                isLoading={isEmptyingTrash}
                                itemCount={0}
                                isTrash
                                isEmptyTrash
                                onClose={closeEmptyTrashDialog}
                                onConfirm={confirmEmptyTrash}
                              />
                              {selectorDialogVisible && selectorInitData && (
                                <FilesSelector
                                  {...pickerFileTitles}
                                  isPanelVisible={selectorDialogVisible}
                                  embedded={false}
                                  currentDeviceType={DeviceType.desktop}
                                  currentFolderId={
                                    selectorInitData.currentFolderId
                                  }
                                  rootFolderType={
                                    selectorInitData.rootFolderType as unknown as Parameters<
                                      typeof FilesSelector
                                    >[0]["rootFolderType"]
                                  }
                                  treeFolders={
                                    (foldersTree ??
                                      NO_TREE_FOLDERS) as unknown as FolderDtoInteger[]
                                  }
                                  filesSettings={
                                    filesSettings as unknown as NonNullable<
                                      FilesSelectorProps["filesSettings"]
                                    >
                                  }
                                  isUserOnly={
                                    !hasRooms && selectorMode !== "restore"
                                  }
                                  isRoomsOnly={false}
                                  isThirdParty={false}
                                  openRoot={selectorMode === "restore"}
                                  // Spec: private-rooms/sdk-surface, "SDK copy picker lists private rooms under a Private entry"
                                  withPrivateTreeFolder={
                                    !!isPrivate && selectorMode === "copy"
                                  }
                                  // withInit
                                  // initItems={
                                  //   selectorInitData.items as unknown as FolderDtoInteger[]
                                  // }
                                  // initBreadCrumbs={selectorInitData.breadCrumbs}
                                  // initSelectedItemType="files"
                                  // initSelectedItemId={
                                  //   selectorInitData.currentFolderId
                                  // }
                                  // initSearchValue={null}
                                  // initTotal={selectorInitData.total}
                                  // initHasNextPage={selectorInitData.hasNextPage}
                                  submitButtonLabel={getSubmitLabel(
                                    selectorMode,
                                    t,
                                  )}
                                  cancelButtonLabel={t("Common:CancelButton")}
                                  withCancelButton
                                  withBreadCrumbs
                                  // Spec: private-rooms/sdk-surface, "No search in private rooms"
                                  withSearch={!isPrivate}
                                  withCreate={!!selectorMode}
                                  createDefineRoomType={RoomsType.CustomRoom}
                                  withFooterInput={false}
                                  withFooterCheckbox={false}
                                  withoutBackButton
                                  footerInputHeader=""
                                  currentFooterInputValue=""
                                  footerCheckboxLabel=""
                                  descriptionText=""
                                  withInfoBar={showEncryptedTransferBanner}
                                  infoBarData={
                                    showEncryptedTransferBanner
                                      ? {
                                          title: t(
                                            "Common:EncryptedTransferBannerTitle",
                                          ),
                                          description: t(
                                            "Common:EncryptedTransferBannerDescription",
                                          ),
                                        }
                                      : undefined
                                  }
                                  disabledItems={disabledItems}
                                  isRoomDisabled={
                                    !isPrivate ? isPrivateRoom : undefined
                                  }
                                  getFilesArchiveError={noArchiveError}
                                  pinnedRootId={selectorPinnedRootId}
                                  getIsDisabled={
                                    getSelectorIsDisabled as unknown as FilesSelectorProps["getIsDisabled"]
                                  }
                                  onCancel={closeSelectorDialog}
                                  onSubmit={(
                                    selectedItemId: string | number | undefined,
                                    folderTitle: string,
                                  ) => {
                                    if (selectedItemId !== undefined) {
                                      confirmOperation(
                                        selectedItemId as number,
                                        folderTitle,
                                      );
                                    }
                                  }}
                                />
                              )}
                              {operationProgress && (
                                <FloatingButton
                                  icon={operationProgress.icon}
                                  percent={operationProgress.percent}
                                  completed={operationProgress.completed}
                                  alert={operationProgress.alert}
                                />
                              )}
                              {uploadStore.hasItems && (
                                <FloatingButton
                                  icon="upload"
                                  percent={uploadStore.percent}
                                  completed={
                                    uploadStore.uploaded &&
                                    uploadStore.errorsCount === 0
                                  }
                                  alert={uploadStore.errorsCount > 0}
                                  onClick={() =>
                                    uploadStore.setPanelVisible(true)
                                  }
                                />
                              )}
                              {convertProgress && (
                                <FloatingButton
                                  icon="refresh"
                                  percent={convertProgress.percent}
                                  completed={convertProgress.completed}
                                  alert={convertProgress.alert}
                                />
                              )}
                              <UploadPanel />
                              <RenameDialog
                                visible={renameDialogVisible}
                                initialName={renameInitialName}
                                isRenaming={isRenaming}
                                onClose={closeRenameDialog}
                                onSave={confirmRename}
                              />
                              <ConflictResolveDialog
                                visible={
                                  conflictDialogVisible ||
                                  uploadConflictDialogVisible
                                }
                                conflictItems={
                                  conflictDialogVisible
                                    ? conflictItems
                                    : uploadConflictItems
                                }
                                onClose={
                                  conflictDialogVisible
                                    ? closeConflictDialog
                                    : closeUploadConflictDialog
                                }
                                onSubmit={
                                  conflictDialogVisible
                                    ? confirmConflict
                                    : confirmUploadConflict
                                }
                              />
                              <ConvertDialog
                                visible={convertDialogVisible}
                                fileExst={convertTarget?.fileExst ?? ""}
                                storeOriginalFiles={storeOriginalFiles}
                                isConverting={isConverting}
                                onChangeStoreOriginal={onChangeStoreOriginal}
                                onClose={closeConvertDialog}
                                onConfirm={confirmConvert}
                              />
                              <DragTooltip />
                            </div>
                          </AskAIContext.Provider>
                        </ConvertContext.Provider>
                      </VersionHistoryContext.Provider>
                    </FileOperationsContext.Provider>
                  </RenameContext.Provider>
                </DeleteContext.Provider>
              </CopyShareLinkContext.Provider>
            </ShareContext.Provider>
          </InfoContext.Provider>
        </OpenFileContext.Provider>
      </DragContext.Provider>
    );
  },
);

const DocsLayoutAi = observer((props: DocsLayoutProps) => {
  const { t } = useTranslation(["Common"]);
  const attachToChat = useAttachHostFilesToChat();
  const openChat = useOpenAiChat();

  // No `chatProps`: without an AI profile the panel shows the chat widget's own
  // setup screen, which configures a provider in place. That beats the client's
  // branded empty view here, whose CTA would have to jump the embedded frame
  // out to the AI-agents settings section.
  const aiChatPanel = useAiChatPanel();
  // Info-panel exclusivity is host policy (it owns the InfoPanelStore), so it
  // stays here rather than inside the shared ui-kit panel hook.
  usePanelExclusivity();

  const askAIHandler = React.useCallback(
    (item: TFileItem) => {
      openChat();

      // The shared hook owns the whole attach contract — duplicate filter,
      // attachment cap, loading chip, image bucket — so this action only has
      // to report what it left out.
      attachToChat([
        {
          id: item.id,
          title: item.title,
          fileExst: item.fileExst,
          fileType: item.fileType,
          // Carry the form metadata: the hook reads it to decide whether
          // the chat offers the form-specific hints.
          isForm: item.isForm,
          externalDbTableName: item.externalDbTableName,
        },
      ])
        .then(({ duplicates, skippedOverLimit, cap }) => {
          notifyAlreadyAttached(t, duplicates);
          notifyAttachmentLimit(t, skippedOverLimit, cap);
        })
        .catch((e: unknown) => toastr.error(e as string));
    },
    [openChat, attachToChat, t],
  );

  const ai: DocsLayoutAiBindings = {
    ...aiChatPanel,
    onAskAI: askAIHandler,
  };

  return <DocsLayoutCore {...props} ai={ai} />;
});

const DocsLayout = (props: DocsLayoutProps) =>
  props.isPrivate ? <DocsLayoutCore {...props} /> : <DocsLayoutAi {...props} />;

export default DocsLayout;
