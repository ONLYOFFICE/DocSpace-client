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

import { useCallback, useEffect, useMemo, useState } from "react";
import type { TFunction } from "i18next";

import MediaViewer from "@onlyoffice/apps-ui-kit/media-viewer/MediaViewer";
import type {
  DecryptFileParams,
  TFile as TViewerFile,
} from "@onlyoffice/apps-ui-kit/media-viewer/MediaViewer.types";
import { getPlaylist } from "@onlyoffice/apps-ui-kit/media-viewer/utils/getPlaylist";
import { Portal } from "@onlyoffice/apps-ui-kit/components/portal";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import type { TFile } from "@docspace/shared/api/files/types";
import { triggerFileDownload } from "@docspace/shared/services/private-room/encrypted-download";
import {
  decryptVisitorFile,
  type TVisitorLink,
} from "@docspace/shared/services/private-room/private-link-visitor";

import { useStore } from "SRC_DIR/store/useStore";

/** A file the portal's media viewer opens: an image, a video or audio. */
const VIEWER_OPEN_CLASS = "private-link-viewer-open";

export const isVisitorMedia = (file: TFile) =>
  !!(file.viewAccessibility?.ImageView || file.viewAccessibility?.MediaView);


type Props = {
  t: TFunction;
  link: TVisitorLink;
  files: TFile[];
  fileId: number;
  names: Record<number, string>;
  onClose: () => void;
};

/**
 * The portal's media viewer over the page of a link: it moves between the
 * images and videos of the listed files and decrypts each in the page with
 * the key of the link. Downloading saves the decrypted file.
 *
 * Spec: private-rooms/file-operations, "A visitor opens an external link without an account"
 */
const VisitorMediaViewer = ({ t, link, files, fileId, names, onClose }: Props) => {
  const { getIcon, extsImagePreviewed } = useStore("filesSettingsStore");
  const { currentDeviceType } = useStore("settingsStore");
  const [mediaId, setMediaId] = useState(fileId);

  const viewerFiles = files as unknown as TViewerFile[];
  const playlist = useMemo(() => getPlaylist(viewerFiles), [viewerFiles]);
  const current =
    playlist.find((item) => item.fileId === mediaId) ?? playlist[0];

  const decrypt = useCallback(
    async (id: number, title: string, viewUrl: string) => {
      const result = await decryptVisitorFile(link, { id, title, viewUrl });
      if (result === "not-ready" || !result.success || !result.file) {
        throw new Error(t("Common:PrivateLinkDecryptFailed"));
      }
      return result.file;
    },
    [link, t],
  );

  const decryptFile = useCallback(
    async ({ fileId: id, title, src }: DecryptFileParams) => {
      const file = await decrypt(id, title, src);
      return { data: file, fileName: names[id] ?? file.name };
    },
    [decrypt, names],
  );

  const resolveTitle = useCallback(
    (item: { id: number; title: string }) => names[item.id] ?? item.title,
    [names],
  );

  const onClickDownload = useCallback(
    (file: TViewerFile) => {
      decrypt(file.id as number, file.title, file.viewUrl)
        .then((decrypted) =>
          triggerFileDownload(decrypted, names[file.id as number] ?? decrypted.name),
        )
        .catch(() => toastr.error(t("Common:PrivateLinkDecryptFailed")));
    },
    [decrypt, names, t],
  );

  const onDownload = useCallback(
    (id: number | string) => {
      const file = viewerFiles.find((item) => item.id === id);
      if (file) onClickDownload(file);
    },
    [viewerFiles, onClickDownload],
  );

  // The viewer's backdrop is translucent: the logo of the page would show
  // through under its title.
  const isOpen = !!current;
  useEffect(() => {
    if (!isOpen) return undefined;
    document.body.classList.add(VIEWER_OPEN_CLASS);
    return () => document.body.classList.remove(VIEWER_OPEN_CLASS);
  }, [isOpen]);

  if (!current) return null;

  return (
    <Portal
      visible
      element={
        <MediaViewer
          t={t}
          visible
          files={viewerFiles}
          playlist={playlist}
          playlistPos={current.id}
          currentFileId={current.fileId}
          getIcon={(size: number, ext: string) => getIcon(size, ext)}
          extsImagePreviewed={extsImagePreviewed}
          currentDeviceType={currentDeviceType}
          decryptFile={decryptFile}
          resolveTitle={resolveTitle}
          getDecryptionErrorMessage={() => t("Common:PrivateLinkDecryptFailed")}
          nextMedia={() => {
            const next = playlist[current.id + 1];
            if (next) setMediaId(next.fileId);
          }}
          prevMedia={() => {
            const prev = playlist[current.id - 1];
            if (prev) setMediaId(prev.fileId);
          }}
          onClickDownload={onClickDownload}
          onDownload={onDownload}
          onEmptyPlaylistError={onClose}
          onClose={onClose}
        />
      }
    />
  );
};

export default VisitorMediaViewer;
