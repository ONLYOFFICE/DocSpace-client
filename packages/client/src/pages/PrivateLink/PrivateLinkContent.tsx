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

import { useCallback, useEffect, useState } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

import { EmptyView } from "@onlyoffice/apps-ui-kit/components/empty-view";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import { RowsSkeleton } from "@onlyoffice/apps-ui-kit/components/rows";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { useTheme } from "@onlyoffice/apps-ui-kit/context/ThemeContext";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";

import {
  getFileInfo,
  getFolder,
  getSettingsFiles,
} from "@docspace/shared/api/files";
import {
  FilesRow,
  FilesRowContainer,
  FilesRowContent,
  FilesRowWrapper,
} from "@docspace/shared/components/files-row";
import FilesFilter from "@docspace/shared/api/files/filter";
import type { TFile, TFolder } from "@docspace/shared/api/files/types";
import { triggerFileDownload } from "@docspace/shared/services/private-room/encrypted-download";
import { combineUrl } from "@docspace/shared/utils/combineUrl";
import {
  decryptVisitorFile,
  readVisitorFileName,
  type TVisitorLink,
} from "@docspace/shared/services/private-room/private-link-visitor";

import ArrowPathReactSvgUrl from "PUBLIC_DIR/images/arrow.path.react.svg?url";
import EyeReactSvgUrl from "PUBLIC_DIR/images/eye.react.svg?url";
import DownloadReactSvgUrl from "PUBLIC_DIR/images/icons/16/download.react.svg?url";
import EmptyFolderDark from "PUBLIC_DIR/images/emptyview/empty.default.folder.user.dark.svg";
import EmptyFolderLight from "PUBLIC_DIR/images/emptyview/empty.default.folder.user.light.svg";

import type { RootStore } from "SRC_DIR/store";
import { useStore } from "SRC_DIR/store/useStore";

import styles from "./PrivateLink.module.scss";
import VisitorMediaViewer, { isVisitorMedia } from "./VisitorMediaViewer";

type TFilesSettingsStore = RootStore["filesSettingsStore"];

// The lists of formats behind the icons of images, sounds and archives and
// behind the media viewer. The store's own loading of them also reads
// third-party storage, which a visitor has no access to, so the page reads
// them once with the key of the link. Without them a file keeps the plain icon.
let settingsRequest: Promise<void> | null = null;
const loadVisitorFilesSettings = (store: TFilesSettingsStore) => {
  settingsRequest ??= getSettingsFiles()
    .then((settings) => store.setFilesSettings(settings))
    .catch(() => {
      settingsRequest = null;
    });
  return settingsRequest;
};

/**
 * The address of the editor for a document reached through a link. The part
 * after # goes with it, as on this page: the editor opens the key of the
 * file with it.
 */
const getEditorAddress = (link: TVisitorLink, fileId: number) =>
  `${combineUrl(
    window.ClientConfig?.proxy?.url,
    `/doceditor?fileid=${fileId}&share=${encodeURIComponent(link.key)}&action=view`,
  )}${window.location.hash}`;

type TName = string | null | "not-ready";

/** The real name of a file, decrypted with the key of the link. */
const useVisitorFileName = (link: TVisitorLink, file: TFile | null): TName => {
  const [name, setName] = useState<TName>(null);

  useEffect(() => {
    if (!file) return undefined;
    let cancelled = false;
    readVisitorFileName(link, file)
      .then((value) => {
        if (!cancelled) setName(value);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [link, file]);

  return name;
};

/** The second line of a row, as the file list of the portal shows it. */
const useRowDetails = (item: TFile | TFolder) => {
  const { i18n } = useTranslation();
  // Spec: private-rooms/file-operations, "The visitor's page shows dates in the time zone of the browser"
  const date = item.updated
    ? getCorrectDate(
        i18n.language,
        item.updated,
        "L",
        "LT",
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      )
    : "";
  const size = "contentLength" in item ? item.contentLength : "";
  return [date, size].filter(Boolean).join(" | ");
};

type FileProps = {
  t: TFunction;
  link: TVisitorLink;
  file: TFile;
  /** Opens the file in the media viewer. */
  onOpenMedia: (fileId: number) => void;
  /** Reports the real name once it is read. */
  onName: (fileId: number, name: string) => void;
};

/**
 * One file reached through a link, as a row of the portal's file list: its
 * real name, the media viewer for an image or a video, the editor for a
 * document, and a download of the decrypted file. The decrypted bytes stay
 * in the page.
 *
 * Spec: private-rooms/file-operations, "A visitor opens an external link without an account"
 */
export const VisitorFile = ({
  t,
  link,
  file,
  onOpenMedia,
  onName,
}: FileProps) => {
  const name = useVisitorFileName(link, file);
  const { getIcon, extsWebEncrypt, extsMustConvert } =
    useStore("filesSettingsStore");
  const details = useRowDetails(file);
  const [isBusy, setIsBusy] = useState(false);
  const [notReady, setNotReady] = useState(false);

  const isNotReady = notReady || name === "not-ready";
  const title = typeof name === "string" && !isNotReady ? name : file.title;
  const isMedia = isVisitorMedia(file);
  // Spec: private-rooms/file-operations, "A visitor is offered the editor only for a format it opens encrypted"
  const extension = title.slice(title.lastIndexOf(".")).toLowerCase();
  const canPreview =
    isMedia ||
    (extsWebEncrypt.includes(extension) &&
      !extsMustConvert.includes(extension));

  useEffect(() => {
    if (typeof name === "string" && name !== "not-ready") onName(file.id, name);
  }, [name, file.id, onName]);

  const decrypt = async () => {
    setIsBusy(true);
    try {
      const result = await decryptVisitorFile(link, file);
      if (result === "not-ready") {
        setNotReady(true);
        return null;
      }
      if (!result.success || !result.file) {
        toastr.error(t("Common:PrivateLinkDecryptFailed"));
        return null;
      }
      return result.file;
    } catch {
      toastr.error(t("Common:PrivateLinkDecryptFailed"));
      return null;
    } finally {
      setIsBusy(false);
    }
  };

  const onDownload = async () => {
    if (isBusy) return;
    const decrypted = await decrypt();
    if (decrypted) triggerFileDownload(decrypted, title);
  };

  const onPreview = () => {
    if (isBusy) return;
    if (isMedia) {
      onOpenMedia(file.id);
      return;
    }
    window.open(getEditorAddress(link, file.id), "_blank");
  };

  const previewOption = {
    key: "preview",
    label: t("Common:Preview"),
    icon: EyeReactSvgUrl,
    onClick: onPreview,
    dataTestId: `private_link_open_${file.id}`,
  };
  const downloadOption = {
    key: "download",
    label: t("Common:Download"),
    icon: DownloadReactSvgUrl,
    onClick: onDownload,
  };
  const contextOptions = isNotReady
    ? []
    : canPreview
      ? [previewOption, downloadOption]
      : [downloadOption];

  const onRowClick = isNotReady
    ? undefined
    : canPreview
      ? onPreview
      : onDownload;

  return (
    <FilesRowWrapper>
      <FilesRow
        dataTestId={`private_link_file_${file.id}`}
        element={
          <img
            className={styles.icon}
            src={getIcon(32, file.fileExst)}
            alt=""
          />
        }
        inProgress={isBusy}
        contextOptions={contextOptions}
        contextTitle={t("Common:Actions")}
        onRowClick={onRowClick}
        contentElement={
          isNotReady ? null : (
            <IconButton
              iconName={DownloadReactSvgUrl}
              size={16}
              title={t("Common:Download")}
              onClick={onDownload}
              isDisabled={isBusy}
              dataTestId={`private_link_download_${file.id}`}
            />
          )
        }
      >
        <FilesRowContent>
          <Text fontSize="15px" fontWeight={600} truncate title={title}>
            {title}
          </Text>
          <span />
          <Text fontSize="12px" fontWeight={400}>
            {isNotReady ? t("Common:PrivateLinkFileNotReady") : details}
          </Text>
        </FilesRowContent>
      </FilesRow>
    </FilesRowWrapper>
  );
};

/**
 * The real names read by the rows and the file open in the media viewer,
 * shared by the rows of one list and the viewer over it.
 */
const useVisitorMedia = () => {
  const [names, setNames] = useState<Record<number, string>>({});
  const [mediaFileId, setMediaFileId] = useState<number | null>(null);
  const onName = useCallback((fileId: number, name: string) => {
    setNames((prev) => (prev[fileId] === name ? prev : { ...prev, [fileId]: name }));
  }, []);
  return { names, onName, mediaFileId, setMediaFileId };
};

type FolderRowProps = { t: TFunction; folder: TFolder; onOpen: () => void };

/** A folder reached through a link, as a row of the portal's file list. */
const VisitorFolderRow = ({ t, folder, onOpen }: FolderRowProps) => {
  const { getFolderIcon } = useStore("filesSettingsStore");
  const details = useRowDetails(folder);

  return (
    <FilesRowWrapper>
      <FilesRow
        dataTestId={`private_link_folder_${folder.id}`}
        element={
          <img className={styles.icon} src={getFolderIcon(32)} alt="" />
        }
        contextOptions={[
          { key: "open", label: t("Common:Open"), onClick: onOpen },
        ]}
        contextTitle={t("Common:Actions")}
        onRowClick={onOpen}
      >
        <FilesRowContent>
          <Text fontSize="15px" fontWeight={600} truncate title={folder.title}>
            {folder.title}
          </Text>
          <span />
          <Text fontSize="12px" fontWeight={400}>
            {details}
          </Text>
        </FilesRowContent>
      </FilesRow>
    </FilesRowWrapper>
  );
};

type SingleFileProps = { t: TFunction; link: TVisitorLink; fileId: number };

/** A link to one file. */
export const VisitorSingleFile = ({ t, link, fileId }: SingleFileProps) => {
  const [file, setFile] = useState<TFile | null>(null);
  const [failed, setFailed] = useState(false);
  const { names, onName, mediaFileId, setMediaFileId } = useVisitorMedia();
  const filesSettingsStore = useStore("filesSettingsStore");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getFileInfo(fileId, link.key),
      loadVisitorFilesSettings(filesSettingsStore),
    ])
      .then(([info]) => {
        if (!cancelled) setFile(info as TFile);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [fileId, link.key, filesSettingsStore]);

  if (failed) return <Text>{t("Common:LinkNoLongerAvailable")}</Text>;
  if (!file) return <RowsSkeleton count={1} />;
  return (
    <>
      <FilesRowContainer useReactWindow={false}>
        {[
          <VisitorFile
            key={file.id}
            t={t}
            link={link}
            file={file}
            onOpenMedia={setMediaFileId}
            onName={onName}
          />,
        ]}
      </FilesRowContainer>
      {mediaFileId !== null ? (
        <VisitorMediaViewer
          t={t}
          link={link}
          files={[file]}
          fileId={mediaFileId}
          names={names}
          onClose={() => setMediaFileId(null)}
        />
      ) : null}
    </>
  );
};

type FolderProps = { t: TFunction; link: TVisitorLink; folderId: number };

// shortcut: the first hundred entries of a folder are listed; add paging when a linked folder holds more.
const PAGE_SIZE = 100;

/**
 * A link to a folder or a room: its folders, which open in place, and its
 * files under their real names, listed as the portal lists files. Nothing
 * but reading is offered, and the address of the page is not touched.
 *
 * Spec: private-rooms/file-operations, "What a visitor of an external link can do"
 */
export const VisitorFolder = ({ t, link, folderId }: FolderProps) => {
  const { isBase } = useTheme();
  const [path, setPath] = useState<number[]>([folderId]);
  const [entries, setEntries] = useState<{
    title: string;
    folders: TFolder[];
    files: TFile[];
  } | null>(null);
  const [failed, setFailed] = useState(false);
  const { names, onName, mediaFileId, setMediaFileId } = useVisitorMedia();
  const filesSettingsStore = useStore("filesSettingsStore");
  const current = path[path.length - 1];

  useEffect(() => {
    let cancelled = false;
    setEntries(null);
    setFailed(false);
    const filter = FilesFilter.getDefault({ pageCount: PAGE_SIZE });
    Promise.all([
      getFolder(current, filter, undefined, link.key),
      loadVisitorFilesSettings(filesSettingsStore),
    ])
      .then(([data]) => {
        if (cancelled) return;
        setEntries({
          title: data.current?.title ?? "",
          folders: data.folders ?? [],
          files: data.files ?? [],
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [current, link.key, filesSettingsStore]);

  const isEmpty =
    !!entries && entries.folders.length === 0 && entries.files.length === 0;

  return (
    <div className={styles.folder}>
      <div className={styles.folderHeader}>
        {path.length > 1 ? (
          <IconButton
            iconName={ArrowPathReactSvgUrl}
            size={17}
            title={t("Common:Back")}
            onClick={() => setPath(path.slice(0, -1))}
            dataTestId="private_link_back"
          />
        ) : null}
        <Text fontSize="21px" fontWeight={700} lineHeight="28px" truncate>
          {entries?.title ?? ""}
        </Text>
      </div>

      {failed ? <Text>{t("Common:LinkNoLongerAvailable")}</Text> : null}

      {entries || failed ? null : <RowsSkeleton count={3} />}

      {isEmpty ? (
        <EmptyView
          icon={isBase ? <EmptyFolderLight /> : <EmptyFolderDark />}
          title={t("Common:EmptyScreenFolder")}
          description=""
          options={null}
        />
      ) : null}

      {entries && !isEmpty ? (
        <FilesRowContainer useReactWindow={false}>
          {[
            ...entries.folders.map((folder) => (
              <VisitorFolderRow
                key={`folder-${folder.id}`}
                t={t}
                folder={folder}
                onOpen={() => setPath([...path, Number(folder.id)])}
              />
            )),
            ...entries.files.map((file) => (
              <VisitorFile
                key={`file-${file.id}`}
                t={t}
                link={link}
                file={file}
                onOpenMedia={setMediaFileId}
                onName={onName}
              />
            )),
          ]}
        </FilesRowContainer>
      ) : null}

      {entries && mediaFileId !== null ? (
        <VisitorMediaViewer
          t={t}
          link={link}
          files={entries.files}
          fileId={mediaFileId}
          names={names}
          onClose={() => setMediaFileId(null)}
        />
      ) : null}
    </div>
  );
};
