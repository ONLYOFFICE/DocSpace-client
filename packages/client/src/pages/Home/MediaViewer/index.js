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

import React, { useEffect, useCallback } from "react";
import { inject, observer } from "mobx-react";
import { withTranslation } from "react-i18next";
import { useNavigate, useLocation } from "react-router";

import { UrlActionType } from "@docspace/shared/enums";
import { MEDIA_VIEW_URL } from "@docspace/shared/constants";
import { useEventCallback } from "@docspace/shared/hooks/useEventCallback";
import { getIssuedFileHint } from "@docspace/shared/services/encryption/error-i18n";

import MediaViewer from "@docspace/shared/components/media-viewer/MediaViewer";
import { Portal } from "@onlyoffice/apps-ui-kit/components/portal";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { isSameId } from "SRC_DIR/helpers/plugins/utils";

import { resolveMediaDownload } from "./mediaDownload.helpers";
import { usePlugin } from "./hooks/usePlugin";

const FilesMediaViewer = (props) => {
  const {
    t,
    files,
    playlist,
    currentPostionIndex,
    visible,
    currentMediaFileId,
    currentRoomId,
    deleteItemAction,
    setMediaViewerData,

    setRemoveMediaItem,
    userAccess,
    deleteDialogVisible,
    previewFile,
    fetchFiles,
    setIsLoading,

    setToPreviewFile,
    setScrollToItem,
    setCurrentId,

    setBufferSelection,

    archiveRoomsId,

    onShowInfoPanel,
    onClickDownload,

    onClickLinkEdit,
    onPreviewClick,
    onCopyLink,
    onClickRename,
    onClickDelete,
    onMoveAction,
    onCopyAction,
    getIcon,
    onDuplicate,
    extsImagePreviewed,
    setIsPreview,
    isPreview,
    nextMedia,
    prevMedia,
    resetUrl,
    firstLoad,
    setSelection,
    activeFiles,
    activeFolders,
    onClickDownloadAs,
    setActiveFiles,
    isOpenMediaViewer,
    currentDeviceType,
    changeUrl,
    fetchPublicRoom,
    isPublicRoom,
    openUrl,
    autoPlay,
    pluginMediaViewerVisible,
    pluginMediaViewerProps,
    pluginContextMenuItemsList,
    getFilesContextOptions,
    dispatchMessage,
    userId,
    isPluginFileOutsidePlaylist,
    isOpenedByPlugin,
    isPluginViewerClosing,
    openPluginViewer,
    closePluginViewer,
    pendingPluginFileId,
    showPluginFile,
    removeViewerHistoryEntry,
  } = props;

  const navigate = useNavigate();
  const location = useLocation();

  // Plugin logic
  const { handlePluginClose, pluginContent, pluginContextMenuItems } =
    usePlugin({
      pluginMediaViewerVisible,
      pluginMediaViewerProps,
      contextMenuItemsList: pluginContextMenuItemsList,
      files,
      getFilesContextOptions,
      currentMediaFileId,
      playlist,
      dispatchMessage,
      isPluginFileOutsidePlaylist,
      isOpenedByPlugin,
      isPluginViewerClosing,
      openPluginViewer,
      closePluginViewer,
      pendingPluginFileId,
      showPluginFile,
    });

  useEffect(() => {
    if (previewFile) {
      // fetch file after preview with

      if (isPublicRoom) {
        fetchPublicRoom(fetchFiles);
        return;
      }

      fetchFiles(previewFile.folderId).finally(() => {
        setIsLoading(false);
      });
    }
  }, [previewFile]);

  const onButtonBackHandler = useEventCallback(() => {
    const [, fileId] = window.location.pathname.split(MEDIA_VIEW_URL);

    if (fileId) {
      setMediaViewerData({ visible: true, id: fileId });
      return;
    }

    if (isOpenMediaViewer) onMediaViewerClose();
  });

  useEffect(() => {
    window.addEventListener("popstate", onButtonBackHandler);

    return () => window.removeEventListener("popstate", onButtonBackHandler);
  }, [onButtonBackHandler]);

  const onChangeUrl = useCallback(
    (id) => {
      changeUrl(id);
      setCurrentId(id);
    },
    [setCurrentId, changeUrl],
  );

  const resetSelection = () => {
    setSelection([]);
  };

  useEffect(() => {
    if (visible) {
      resetSelection();
    }
  }, [visible]);

  const removeQuery = (queryName) => {
    const queryParams = new URLSearchParams(location.search);

    if (queryParams.has(queryName)) {
      queryParams.delete(queryName);
      window.location.replace({
        search: queryParams.toString(),
      });
    }
  };

  const onMediaFileClick = (id) => {
    // const itemId = typeof id !== "object" ? id : this.props.selection[0].id; TODO:

    if (typeof id !== "object") {
      const item = { visible: true, id };
      setMediaViewerData(item);
    }
  };

  useEffect(() => {
    const previewId = new URLSearchParams(location.search).get("preview");

    if (previewId) {
      removeQuery("preview");
      onMediaFileClick(+previewId);
    }
  }, [removeQuery, onMediaFileClick]);

  const onDeleteMediaFile = useCallback(
    (id) => {
      if (files.length > 0) {
        const file = files.find((f) => f.id === id);
        if (file) {
          // try to fix with one check later (see deleteAction)
          const isActiveFile = activeFiles.find((elem) => elem.id === file.id);
          const isActiveFolder = activeFolders.find(
            (elem) => elem.id === file.id,
          );

          if (isActiveFile || isActiveFolder) return;

          setRemoveMediaItem(file);
          deleteItemAction(file.id, file.title, {}, true, file.providerKey);
        }
      }
    },
    [
      files,
      t,
      activeFiles,
      activeFolders,
      setRemoveMediaItem,
      deleteItemAction,
    ],
  );

  const onDownloadMediaFile = useCallback(
    (id) => {
      const download = resolveMediaDownload({
        id,
        playlist,
        files,
        previewFile,
      });

      if (download.kind === "decrypt") return onClickDownload(download.file, t);
      if (download.kind === "missing") {
        return toastr.error(t("Common:EncryptionDownloadFailed"));
      }
      if (download.kind === "plain") {
        return openUrl(download.src, UrlActionType.Download);
      }
    },
    [playlist, files, previewFile, onClickDownload, openUrl, t],
  );

  const onMediaViewerClose = useCallback(async () => {
    if (pluginMediaViewerVisible) {
      await handlePluginClose();
      setMediaViewerData({ visible: false, id: null });

      const targetFile = files.find((item) =>
        isSameId(item.id, currentMediaFileId),
      );

      if (targetFile) {
        setBufferSelection(targetFile);
        setScrollToItem({ id: targetFile.id, type: "file" });
      }
      return;
    }

    if (isPreview) {
      setIsPreview(false);
      resetUrl();
      if (previewFile) {
        setScrollToItem({ id: previewFile.id, type: "file" });
        setBufferSelection(previewFile);
      }
      setToPreviewFile(null);
    }

    setMediaViewerData({ visible: false, id: null });

    const targetFile = files.find((item) =>
      isSameId(item.id, currentMediaFileId),
    );
    if (targetFile) {
      setBufferSelection(targetFile);
      setScrollToItem({ id: targetFile.id, type: "file" });
    }

    removeViewerHistoryEntry();
  }, [
    files,
    isPreview,
    previewFile,

    resetUrl,
    navigate,
    removeViewerHistoryEntry,
    setIsPreview,
    setScrollToItem,
    setToPreviewFile,
    setMediaViewerData,
    setBufferSelection,
    handlePluginClose,
    pluginMediaViewerVisible,
  ]);

  useEffect(() => {
    const isPlaylistEmpty = playlist.length === 0;

    if (!isOpenMediaViewer || !isPlaylistEmpty) return;

    if (isPluginFileOutsidePlaylist) return;

    onMediaViewerClose();
  }, [
    isOpenMediaViewer,
    isPluginFileOutsidePlaylist,
    onMediaViewerClose,
    playlist.length,
  ]);

  const getDecryptionErrorMessage = useCallback(
    (error) => getIssuedFileHint(t, error),
    [t],
  );

  return (
    visible && (
      <Portal
        visible
        element={
          <>
            <MediaViewer
              t={t}
              getDecryptionErrorMessage={getDecryptionErrorMessage}
              files={files}
              getIcon={getIcon}
              visible={visible}
              autoPlay={autoPlay}
              playlist={playlist}
              prevMedia={prevMedia}
              nextMedia={nextMedia}
              onCopyLink={onCopyLink}
              userAccess={userAccess}
              onChangeUrl={onChangeUrl}
              isPreviewFile={firstLoad}
              onDuplicate={onDuplicate}
              onMoveAction={onMoveAction}
              onCopyAction={onCopyAction}
              onClose={onMediaViewerClose}
              onDelete={onDeleteMediaFile}
              onClickRename={onClickRename}
              onClickDelete={onClickDelete}
              setActiveFiles={setActiveFiles}
              archiveRoomsId={archiveRoomsId}
              onPreviewClick={onPreviewClick}
              onDownload={onDownloadMediaFile}
              onClickLinkEdit={onClickLinkEdit}
              onClickDownload={onClickDownload}
              onShowInfoPanel={onShowInfoPanel}
              playlistPos={currentPostionIndex}
              currentFileId={currentMediaFileId}
              onClickDownloadAs={onClickDownloadAs}
              currentDeviceType={currentDeviceType}
              extsImagePreviewed={extsImagePreviewed}
              setBufferSelection={setBufferSelection}
              onEmptyPlaylistError={onMediaViewerClose}
              deleteDialogVisible={deleteDialogVisible}
              pluginContextMenuItems={pluginContextMenuItems}
              pluginViewerContent={pluginContent}
              pluginFileId={
                pluginMediaViewerProps?.fileId ?? currentMediaFileId
              }
              pluginTitle={pluginMediaViewerProps?.title}
              userId={userId}
              currentRoomId={currentRoomId}
            />
          </>
        }
      />
    )
  );
};

export default inject(
  ({
    filesStore,
    mediaViewerDataStore,
    filesActionsStore,
    filesSettingsStore,
    dialogsStore,
    treeFoldersStore,
    contextOptionsStore,
    clientLoadingStore,
    pluginStore,
    settingsStore,
    publicRoomStore,
    userStore,
    selectedFolderStore,
  }) => {
    const { currentDeviceType, openUrl } = settingsStore;
    const {
      firstLoad,

      setIsSectionFilterLoading,
    } = clientLoadingStore;

    const { fetchPublicRoom, isPublicRoom } = publicRoomStore;

    const setIsLoading = (param) => {
      setIsSectionFilterLoading(param);
    };

    const {
      files,
      userAccess,
      fetchFiles,

      setScrollToItem,
      setBufferSelection,
      setIsPreview,
      isPreview,
      resetUrl,
      setSelection,
      setAlreadyFetchingRooms,
      activeFiles,
      activeFolders,

      setActiveFiles,
      getFilesContextOptions,
    } = filesStore;
    const {
      visible,
      id: currentMediaFileId,
      currentPostionIndex,
      setMediaViewerData,
      removeViewerHistoryEntry,
      playlist,
      previewFile,
      setToPreviewFile,
      setCurrentId,
      nextMedia,
      prevMedia,
      changeUrl,
      autoPlay,
      isPluginViewerActive,
      isPluginFileOutsidePlaylist,
      isOpenedByPlugin,
      isPluginViewerClosing,
      openPluginViewer,
      closePluginViewer,
      pendingPluginFileId,
      showPluginFile,
    } = mediaViewerDataStore;

    const { deleteItemAction } = filesActionsStore;
    const { getIcon, extsImagePreviewed, extsMediaPreviewed } =
      filesSettingsStore;
    const { isFavoritesFolder, archiveRoomsId } = treeFoldersStore;

    const {
      onClickFavorite,
      onShowInfoPanel,
      onClickDownloadAs,
      onClickDownload,
      onClickRename,
      onClickDelete,
      onMoveAction,
      onCopyAction,
      onDuplicate,
      onClickLinkEdit,
      onPreviewClick,
      onCopyLink,
    } = contextOptionsStore;

    const {
      contextMenuItemsList,
      pluginMediaViewerProps,
      setPluginMediaViewerVisible,
      setPluginMediaViewerProps,
      dispatchMessage,
    } = pluginStore;

    const hasPlaylist = playlist.length > 0;
    const isOpen = visible && !isPluginViewerClosing;
    const isPluginViewerShown =
      isPluginViewerActive && !isPluginFileOutsidePlaylist;

    return {
      files,
      autoPlay,
      playlist,
      currentPostionIndex,
      nextMedia,
      prevMedia,
      userAccess,
      isOpenMediaViewer: isOpen || isPluginViewerActive,
      visible: (hasPlaylist && isOpen) || isPluginViewerShown,
      currentMediaFileId,
      isPluginFileOutsidePlaylist,
      isOpenedByPlugin,
      isPluginViewerClosing,
      openPluginViewer,
      closePluginViewer,
      pendingPluginFileId,
      showPluginFile,
      removeViewerHistoryEntry,
      deleteItemAction,
      setMediaViewerData,
      extsImagePreviewed,
      extsMediaPreviewed,
      setRemoveMediaItem: dialogsStore.setRemoveMediaItem,
      deleteDialogVisible: dialogsStore.deleteDialogVisible,
      fetchFiles,
      previewFile,
      setIsLoading,
      firstLoad,

      setToPreviewFile,
      setIsPreview,
      resetUrl,
      isPreview,
      setScrollToItem,
      setCurrentId,
      setBufferSelection,
      setAlreadyFetchingRooms,
      isFavoritesFolder,
      onClickFavorite,
      onClickDownloadAs,
      onClickDelete,
      onClickDownload,
      onShowInfoPanel,
      onClickLinkEdit,
      onPreviewClick,
      onCopyLink,
      onClickRename,
      onMoveAction,
      getIcon,
      onCopyAction,
      onDuplicate,
      archiveRoomsId,
      setSelection,
      activeFiles,
      activeFolders,
      setActiveFiles,
      currentDeviceType,
      changeUrl,
      fetchPublicRoom,
      isPublicRoom,
      openUrl,
      pluginMediaViewerVisible: isPluginViewerActive,
      pluginMediaViewerProps,
      setPluginMediaViewerVisible,
      setPluginMediaViewerProps,
      pluginContextMenuItemsList: contextMenuItemsList,
      getFilesContextOptions,
      dispatchMessage,
      userId: userStore?.user?.id ? String(userStore.user.id) : undefined,
      currentRoomId:
        selectedFolderStore?.navigationPath?.find((r) => r.isRoom)?.id ??
        (selectedFolderStore?.isRoom ? selectedFolderStore.id : null),
    };
  },
)(withTranslation(["Files", "Translations", "Common"])(observer(FilesMediaViewer)));

