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

import { makeAutoObservable, observable, runInAction } from "mobx";

import {
  MEDIA_VIEW_URL,
  PUBLIC_MEDIA_VIEW_URL,
  thumbnailStatuses,
} from "@docspace/shared/constants";
import { combineUrl } from "@docspace/shared/utils/combineUrl";
import { isNullOrUndefined } from "@docspace/shared/utils/typeGuards";
import FilesFilter from "@docspace/shared/api/files/filter";
import type { TFile } from "@docspace/shared/api/files/types";
import { askIssuedKeyAgain } from "@docspace/shared/services/encryption/recovery-key-trust";
import type { PlaylistType } from "@docspace/shared/components/media-viewer/MediaViewer.types";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { getCategoryUrl } from "SRC_DIR/helpers/utils";
import { matchesUserRole } from "SRC_DIR/helpers/plugins/roles";
import { isSameId } from "SRC_DIR/helpers/plugins/utils";

import {
  findNearestIndex,
  isVideo,
} from "@onlyoffice/apps-ui-kit/media-viewer/MediaViewer.utils";

import type PluginStore from "./PluginStore";
import type PublicRoomStore from "./PublicRoomStore";
import type FilesStore from "./FilesStore";

type TFilesStore = FilesStore;

export type TPreviewFile = TFile & { canOpenPlayer: boolean };

type TCurrentItem = {
  fileId: number;
  fileInfo: TFile;
};

type TMediaViewerData = {
  id: number | string | null;
  visible: boolean;
};

// `pdfViewer` exists in public/scripts/config.json but is
// missing from the duplicated Window.ClientConfig declarations
// (packages/shared/types/index.ts and ui-kit's
// utils/openingNewTab/index.ts). Both declarations must be updated in sync
// (TS2717) and ui-kit is a separate repository, so a local cast is used here
// until the field can be added to both.
type TClientConfigWithPdfViewer = NonNullable<Window["ClientConfig"]> & {
  pdfViewer?: boolean;
};

const VIEWER_HISTORY_STATE = { isMediaViewer: true };

const isViewerHistoryEntry = () => window.history.state?.isMediaViewer === true;

const isMediaViewUrl = () => window.location.pathname.includes(MEDIA_VIEW_URL);

class MediaViewerDataStore {
  filesStore: TFilesStore;

  publicRoomStore: PublicRoomStore;

  pluginStore: PluginStore;

  autoPlay = true;

  id: number | string | null = null;

  visible = false;

  previewFile: TPreviewFile | null = null;

  currentItem: TCurrentItem | null = null;

  prevPostionIndex = 0;

  isOpenedByPlugin = false;

  handledPluginViewerProps: PluginStore["pluginMediaViewerProps"] = null;

  constructor(
    filesStore: TFilesStore,
    publicRoomStore: PublicRoomStore,
    pluginStore: PluginStore,
  ) {
    makeAutoObservable(this, { handledPluginViewerProps: observable.ref });
    this.filesStore = filesStore;
    this.publicRoomStore = publicRoomStore;
    this.pluginStore = pluginStore;
  }

  setMediaViewerVisible = (value: boolean) => {
    this.visible = value;
  };

  setAutoPlay = (value: boolean) => {
    this.autoPlay = value;
  };

  setMediaViewerData = (mediaData: TMediaViewerData) => {
    this.id = mediaData.id;
    this.visible = mediaData.visible;
    this.setAutoPlay(true);

    if (!mediaData.visible) this.setCurrentItem(null);
    else if (this.filesStore.files.some((f) => f.encrypted && isSameId(f.id, mediaData.id)))
      askIssuedKeyAgain();
  };

  openPluginViewer = (id: number | string) => {
    this.isOpenedByPlugin = true;
    this.handledPluginViewerProps = this.pluginStore.pluginMediaViewerProps;
    this.setMediaViewerData({ visible: true, id });
    this.writeViewerHistoryEntry();
  };

  showPluginFile = (id: number | string) => {
    this.handledPluginViewerProps = this.pluginStore.pluginMediaViewerProps;
    this.setCurrentId(id);
  };

  closePluginViewer = () => {
    this.isOpenedByPlugin = false;
    this.handledPluginViewerProps = null;
    this.setMediaViewerData({ visible: false, id: null });
    this.removeViewerHistoryEntry();
  };

  fetchPreviewMediaFile = (
    id: number | string,
    fetchDefaultFiles: () => void,
  ) => {
    const isMediaViewer = window.location.pathname.includes(
      PUBLIC_MEDIA_VIEW_URL,
    );
    const isEmptyPlaylist = this.playlist.length === 0;

    if (isEmptyPlaylist && isMediaViewer && !this.visible) {
      this.filesStore
        .getFileInfo(id)
        .then((data) => {
          const canOpenPlayer =
            data.viewAccessibility.ImageView ||
            data.viewAccessibility.MediaView;
          const file = { ...data, canOpenPlayer };
          this.setToPreviewFile(file, true);
          this.filesStore.setIsPreview(true);
        })
        .catch((err) => {
          toastr.error(err as string);
          fetchDefaultFiles();
        });
      return true;
    }

    return false;
  };

  setToPreviewFile = (file: TPreviewFile | null, visible: boolean) => {
    if (file === null) {
      this.previewFile = null;
      this.id = null;
      this.visible = false;
      return;
    }

    if (
      !file.canOpenPlayer &&
      // `!file.fileExst === ".pdf"` compares a boolean to a
      // string and is always false (likely meant `file.fileExst !== ".pdf"`).
      // Cast keeps the original runtime behavior unchanged.
      (!file.fileExst as unknown as string) === ".pdf" &&
      (window.ClientConfig as TClientConfigWithPdfViewer | undefined)
        ?.pdfViewer
    )
      return;

    this.setAutoPlay(false);
    this.previewFile = file;
    this.id = file.id;
    this.visible = visible;
  };

  setCurrentItem = (item: TCurrentItem | null) => {
    this.currentItem = item;
  };

  setCurrentId = (id: number | string | null) => {
    this.id = id;
  };

  getUrl = (id: number | string) => {
    if (this.publicRoomStore.isPublicRoom) {
      const key = this.publicRoomStore.publicRoomKey;
      const filterObj = FilesFilter.getFilter(window.location);

      if (!filterObj.key) {
        filterObj.key = key;
      }

      return `${combineUrl("/rooms/share", MEDIA_VIEW_URL, id)}?${filterObj.toUrlParams()}`;
    }

    return combineUrl(MEDIA_VIEW_URL, id);
  };

  getFirstUrl = () => {
    if (this.publicRoomStore.isPublicRoom) {
      const key = this.publicRoomStore.publicRoomKey;
      const filterObj = FilesFilter.getFilter(window.location);

      if (!filterObj.key) {
        filterObj.key = key;
      }

      const url = `${combineUrl("/rooms/share")}?${filterObj.toUrlParams()}`;

      return url;
    }

    const filter = this.filesStore.filter;

    const queryParams = filter.toUrlParams();

    const url: string = getCategoryUrl(
      this.filesStore.categoryType,
      filter.folder,
    );

    const pathname = `${url}?${queryParams}`;

    return pathname;
  };

  changeUrl = (id: number | string) => {
    if (this.isPluginViewerActive) return;

    this.writeViewerHistoryEntry(this.getUrl(id));
  };

  removeViewerHistoryEntry = () => {
    if (isViewerHistoryEntry()) {
      window.history.back();
      return;
    }

    if (!isMediaViewUrl()) return;

    window.history.replaceState(window.history.state, "", this.getFirstUrl());
  };

  private writeViewerHistoryEntry = (url?: string) => {
    if (isViewerHistoryEntry() || isMediaViewUrl()) {
      window.history.replaceState(window.history.state, "", url);
      return;
    }

    window.history.pushState(VIEWER_HISTORY_STATE, "", url);
  };

  nextMedia = async () => {
    const { setBufferSelection, files } = this.filesStore;

    const postionIndex = (this.currentPostionIndex + 1) % this.playlist.length;

    if (postionIndex === 0) {
      return;
    }

    // Call plugin navigation callback if plugin viewer is active
    if (this.isPluginViewerActive) {
      const { pluginMediaViewerProps, dispatchMessage } = this.pluginStore;

      if (pluginMediaViewerProps?.navigation?.onNext) {
        const pluginName = pluginMediaViewerProps.pluginName;
        const message = await pluginMediaViewerProps.navigation.onNext();
        dispatchMessage({ message, pluginName });
      }
    }

    this.setAutoPlay(false);

    const currentFileId = this.playlist[postionIndex].fileId;

    const targetFile = files.find((item) => item.id === currentFileId);

    if (!isNullOrUndefined(targetFile)) setBufferSelection(targetFile);

    const fileId = this.playlist[postionIndex].fileId;

    // Call plugin file change callback if plugin viewer is active
    if (this.isPluginViewerActive) {
      const { pluginMediaViewerProps, dispatchMessage } = this.pluginStore;

      if (pluginMediaViewerProps?.navigation?.onFileChange) {
        const pluginName = pluginMediaViewerProps.pluginName;
        const message = await pluginMediaViewerProps.navigation.onFileChange({
          fileId,
        });

        dispatchMessage({ message, pluginName });
      }
    }

    this.setCurrentId(fileId);
    this.changeUrl(fileId);
  };

  prevMedia = async () => {
    const { setBufferSelection, files } = this.filesStore;

    const currentPlaylistPos = this.currentPostionIndex - 1;

    if (currentPlaylistPos === -1) {
      return;
    }

    // Call plugin navigation callback if plugin viewer is active
    if (this.isPluginViewerActive) {
      const { pluginMediaViewerProps, dispatchMessage } = this.pluginStore;

      if (pluginMediaViewerProps?.navigation?.onPrevious) {
        const pluginName = pluginMediaViewerProps.pluginName;
        const message = await pluginMediaViewerProps.navigation.onPrevious();

        dispatchMessage({ message, pluginName });
      }
    }

    this.setAutoPlay(false);

    const currentFileId = this.playlist[currentPlaylistPos].fileId;

    const targetFile = files.find((item) => item.id === currentFileId);

    if (!isNullOrUndefined(targetFile)) setBufferSelection(targetFile);

    const fileId = this.playlist[currentPlaylistPos].fileId;

    // Call plugin file change callback if plugin viewer is active
    if (this.isPluginViewerActive) {
      const { pluginMediaViewerProps, dispatchMessage } = this.pluginStore;

      if (pluginMediaViewerProps?.navigation?.onFileChange) {
        const pluginName = pluginMediaViewerProps.pluginName;
        const message = await pluginMediaViewerProps.navigation.onFileChange({
          fileId,
        });

        dispatchMessage({ message, pluginName });
      }
    }

    this.setCurrentId(fileId);
    this.changeUrl(fileId);
  };

  get isViewerOpen() {
    return this.visible && this.playlist.length > 0;
  }

  get isPluginViewerActive() {
    return (
      this.pluginStore?.pluginMediaViewerVisible &&
      !!this.pluginStore?.pluginMediaViewerProps
    );
  }

  get isPluginViewerClosing() {
    return this.isOpenedByPlugin && !this.isPluginViewerActive;
  }

  get pendingPluginFileId() {
    const fileId = this.requestedPluginFileId;
    const isHandled =
      this.pluginStore.pluginMediaViewerProps === this.handledPluginViewerProps;

    if (!this.isOpenedByPlugin || isNullOrUndefined(fileId)) return undefined;

    if (isHandled) return undefined;

    return fileId;
  }

  get isPluginFileOutsidePlaylist() {
    const fileId = this.requestedPluginFileId;

    if (isNullOrUndefined(fileId)) return false;

    return !this.playlist.some((entry) => isSameId(entry.fileId, fileId));
  }

  private get requestedPluginFileId() {
    if (!this.isPluginViewerActive) return undefined;

    return this.pluginStore.pluginMediaViewerProps?.fileId;
  }

  filterFilesByPluginCriteria = (files: TFile[]) => {
    if (!this.isPluginViewerActive) return files;

    const { pluginMediaViewerProps, getCurrentDevice, getUserRole } =
      this.pluginStore;

    const playlistFilter = pluginMediaViewerProps?.playlistFilter;

    if (!playlistFilter) return files;

    const { filesExsts, filesSecurity, usersTypes, devices } = playlistFilter;

    return files.filter((file) => {
      // Check extension filter
      if (filesExsts && filesExsts.length > 0) {
        const normalizedAllowed = filesExsts.map((ext) =>
          ext.startsWith(".") ? ext.toLowerCase() : `.${ext.toLowerCase()}`,
        );

        if (!normalizedAllowed.includes(file.fileExst.toLowerCase())) {
          return false;
        }
      }

      // Check security filter
      if (filesSecurity && filesSecurity.length > 0 && file.security) {
        if (!filesSecurity.every((key) => file.security[key])) return false;
      }

      // Check device type
      if (devices && devices.length > 0) {
        const currentDevice = getCurrentDevice();
        if (!devices.includes(currentDevice)) {
          return false;
        }
      }

      // Check user type
      if (usersTypes && usersTypes.length > 0) {
        if (!matchesUserRole(usersTypes, getUserRole())) {
          return false;
        }
      }

      return true;
    });
  };

  get currentPostionIndex() {
    if (this.playlist.length === 0) {
      return 0;
    }

    let index = this.playlist.find((file) =>
      isSameId(file.fileId, this.id),
    )?.id;

    if (isNullOrUndefined(index)) {
      index = findNearestIndex(this.playlist, this.prevPostionIndex);
    }

    runInAction(() => {
      this.prevPostionIndex = index;
    });

    return index;
  }

  get playlist() {
    const { files } = this.filesStore;

    const filesList = [...files];

    // Apply plugin filter if plugin viewer is active
    if (this.isPluginViewerActive) {
      const pluginPlaylist = this.filterFilesByPluginCriteria(filesList);

      return pluginPlaylist.map((file, index) => {
        // plugin playlist items genuinely lack `thumbnailUrl`
        // at runtime although PlaylistType requires it — cast preserves the
        // original runtime shape.
        return {
          id: index,
          fileId: file.id,
          src: file.viewUrl,
          title: file.title,
          fileExst: file.fileExst,
          fileStatus: file.fileStatus,
          canShare: file.canShare,
          version: file.version,
        } as PlaylistType;
      });
    }

    const playlist: PlaylistType[] = [];
    const itemsWithoutThumb: TFile[] = [];
    let id = 0;

    if (this.currentItem) {
      // this playlist item genuinely lacks `thumbnailUrl` and
      // `version` at runtime although PlaylistType requires them — cast
      // preserves the original runtime shape.
      playlist.push({
        id,
        fileId: this.currentItem.fileId,
        src: this.currentItem.fileInfo.viewUrl,
        title: this.currentItem.fileInfo.title,
        fileExst: this.currentItem.fileInfo.fileExst,
        fileStatus: this.currentItem.fileInfo.fileStatus,
        canShare: this.currentItem.fileInfo.canShare,
        encrypted: this.currentItem.fileInfo.encrypted || false,
      } as unknown as PlaylistType);

      return playlist;
    }

    if (filesList.length > 0) {
      filesList.forEach((file) => {
        const canOpenPlayer =
          (file.viewAccessibility?.ImageView ||
            file.viewAccessibility?.MediaView ||
            (file.fileExst === ".pdf" &&
              (window.ClientConfig as TClientConfigWithPdfViewer | undefined)
                ?.pdfViewer)) &&
          !file.isLinkExpired;

        if (canOpenPlayer) {
          playlist.push({
            id,
            fileId: file.id,
            src: file.viewUrl,
            title: file.title,
            fileExst: file.fileExst,
            fileStatus: file.fileStatus,
            canShare: file.canShare,
            version: file.version,
            thumbnailUrl:
              !file.providerItem && file.thumbnailUrl ? file.thumbnailUrl : "",
            encrypted: file.encrypted || false,
          });

          const thumbnailIsNotCreated =
            file.thumbnailStatus === thumbnailStatuses.WAITING;

          const isVideoOrImage =
            file.viewAccessibility?.ImageView || isVideo(file.fileExst);

          if (thumbnailIsNotCreated && isVideoOrImage)
            itemsWithoutThumb.push(file);

          id++;
        }
      });
      if (this.previewFile) {
        runInAction(() => {
          this.previewFile = null;
        });
      }
    } else if (this.previewFile) {
      playlist.push({
        ...this.previewFile,
        id,
        fileId: this.previewFile.id,
        src: this.previewFile.viewUrl,
        version: this.previewFile.version,
        thumbnailUrl:
          !this.previewFile.providerItem && this.previewFile.thumbnailUrl
            ? this.previewFile.thumbnailUrl
            : "",
        encrypted: this.previewFile.encrypted || false,
      });

      if (this.previewFile.viewAccessibility.ImageView) {
        itemsWithoutThumb.push(this.previewFile);
      }
    }

    if (itemsWithoutThumb.length > 0) {
      this.filesStore.createThumbnails(itemsWithoutThumb);
    }

    return playlist;
  }
}

export default MediaViewerDataStore;

