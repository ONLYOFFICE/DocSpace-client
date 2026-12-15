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

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import FilesSelector from "@onlyoffice/apps-ui-kit/selectors/Files";
import { frameCallEvent, getFrameId } from "@docspace/shared/utils/common";
import {
  DeviceType,
  FolderType,
  RoomsType,
  FileType,
} from "@docspace/shared/enums";
import { getFileLink } from "@docspace/shared/api/files";
import { FrameAccessDenied } from "@docspace/shared/components/frame-stub";
import type { TRoom, TRoomSecurity } from "@docspace/shared/api/rooms/types";
import type { TBreadCrumb } from "@onlyoffice/apps-ui-kit/components/selector";
import type { Nullable } from "@docspace/shared/types";
import { connectFrameSocket } from "@docspace/shared/utils/oauthFrameSocket";
import type {
  TFile,
  TFilesSettings,
  TFolder,
  TFileSecurity,
  TFolderSecurity,
} from "@docspace/shared/api/files/types";
import type {
  TFilesSelectorInit,
  TSelectedFileInfo,
  FilesSelectorProps,
  FolderDtoInteger,
  SdkFolderType,
} from "@onlyoffice/apps-ui-kit/selectors/Files/FilesSelector.types";
import { getSelectFormatTranslation } from "@docspace/shared/utils";
import { useDocumentTitle } from "@docspace/shared/hooks/useDocumentTitle";

import { useSDKConfig } from "@/providers/SDKConfigProvider";
import { isUnauthorizedError } from "@/app/media-viewer/_utils";

const IS_TEST = process.env.NEXT_PUBLIC_E2E_TEST;

type FilesSelectorClientProps = {
  baseConfig: {
    acceptLabel?: string;
    breadCrumbs?: boolean;
    cancel?: boolean;
    cancelLabel?: string;
    filter?: string;
    header?: boolean;
    id?: string;
    roomType?: RoomsType | RoomsType[] | null;
    search?: boolean;
    selectorType?: string;
    subtitle?: boolean;
  };
  breadCrumbs: TBreadCrumb[];
  currentFolderId: number | string;
  filesSettings: TFilesSettings;
  foldersTree: TFolder[];
  hasNextPage: boolean;
  items: (TFile | TFolder)[] | TRoom[];
  roomsFolderId?: number;
  rootFolderType: FolderType;
  searchValue: Nullable<string>;
  selectedItemId: string | number;
  selectedItemType: "rooms" | "files";
  total: number;
  logoText: string;
  socketUrl: string;
};

export default function FilesSelectorClient({
  baseConfig,
  breadCrumbs,
  currentFolderId,
  filesSettings,
  foldersTree,
  hasNextPage,
  items,
  roomsFolderId,
  rootFolderType,
  searchValue,
  selectedItemId,
  selectedItemType,
  total,
  logoText,
  socketUrl,
}: FilesSelectorClientProps) {
  useSDKConfig();

  const { t } = useTranslation(["Common"]);

  const isInit = useRef(false);
  const [isSignedOut, setIsSignedOut] = useState(false);

  useDocumentTitle("FileSelector");

  useEffect(() => {
    frameCallEvent({ event: "onAppReady", data: { frameId: getFrameId() } });
  }, []);

  const convertToEditorType = (type: FileType) => {
    switch (type) {
      case FileType.Document:
        return "word";
      case FileType.Presentation:
        return "slide";
      case FileType.Spreadsheet:
        return "cell";
      case FileType.PDF:
        return "pdf";
      default:
        return null;
    }
  };

  const onSubmit = useCallback(
    async (
      selectedIId: string | number | undefined,
      folderTitle: string,
      isPublic: boolean,
      breadC: TBreadCrumb[],
      fileName: string,
      isChecked: boolean,
      selectedTreeNode: TFolder,
      selectedFileInfo: TSelectedFileInfo,
    ) => {
      const enrichedData = {
        ...selectedFileInfo,
        // icon: getIcon(64, selectedFileInfo.fileExst),
      } as TSelectedFileInfo & {
        documentType: FileType | string | null;
        requestTokens?: {
          id: string;
          primary: boolean;
          title: string;
          requestToken: string;
        }[];
      };

      enrichedData.documentType =
        selectedFileInfo?.fileType !== undefined
          ? convertToEditorType(
              selectedFileInfo.fileType as unknown as FileType,
            )
          : null;

      if (selectedFileInfo?.inPublic) {
        let link: Awaited<ReturnType<typeof getFileLink>>;

        try {
          link = await getFileLink(selectedFileInfo.id as number);
        } catch (error) {
          if (!isUnauthorizedError(error)) throw error;
          setIsSignedOut(true);
          return;
        }

        const { id, title, requestToken, primary } = link.sharedTo;
        enrichedData.requestTokens = [{ id, primary, title, requestToken }];
      }

      frameCallEvent({ event: "onSelectCallback", data: enrichedData });

      if (IS_TEST) {
        // DON`T REMOVE CONSOLE LOG, IT IS REQUIRED FOR TESTING
        console.log(
          JSON.stringify({
            onSelectCallback: "onSelectCallback",
            enrichedData,
          }),
        );
      }
    },
    [],
  );

  const onCancel = useCallback(() => {
    frameCallEvent({ event: "onCloseCallback" });

    if (IS_TEST) {
      // DON`T REMOVE CONSOLE LOG, IT IS REQUIRED FOR TESTING
      console.log("onCloseCallback");
    }
  }, []);

  const getIsDisabled = useCallback(
    (
      isFirstLoad: boolean,
      isSelectedParentFolder: boolean,
      selectedItemIdParam: string | number | undefined,
      selectedItemT: "rooms" | "files" | undefined,
      isRoot: boolean,
      selectedItemSecurity:
        | TFileSecurity
        | TFolderSecurity
        | TRoomSecurity
        | undefined,
      selectedFileInfo: TSelectedFileInfo,
      isDisabledFolder?: boolean,
    ) =>
      isFirstLoad ||
      !!isDisabledFolder ||
      !selectedFileInfo ||
      selectedItemT === "rooms" ||
      isRoot ||
      isSelectedParentFolder,
    [],
  );

  useEffect(() => {
    if (isInit.current) return;

    isInit.current = true;
    void connectFrameSocket(socketUrl, "");
  }, [socketUrl]);

  const getFilesArchiveError = useCallback(() => "", []);

  const initProps: TFilesSelectorInit = {
    initBreadCrumbs: breadCrumbs,
    initHasNextPage: hasNextPage,
    initItems: items as unknown as NonNullable<TFilesSelectorInit["initItems"]>,
    initSearchValue: searchValue,
    initSelectedItemId: selectedItemId,
    initSelectedItemType: selectedItemType,
    initTotal: total,
    withInit: true,
  };

  const roomTypeProps = baseConfig?.roomType
    ? { roomType: baseConfig.roomType }
    : {};

  const headerProps = baseConfig?.header
    ? {
        withHeader: true as const,
        headerProps: {
          headerLabel: t("SelectAction"),
          isCloseable: false,
          onCloseClick: onCancel,
        },
      }
    : {};

  const {
    acceptLabel,
    breadCrumbs: showBreadCrumbs,
    cancel,
    cancelLabel,
    filter,
    id,
    search,
    selectorType,
    subtitle,
  } = baseConfig;

  const selectorOpenRoot =
    selectorType !== "userFolderOnly" && selectorType !== "roomsOnly" && !id;

  const selectorProps = {
    cancelButtonLabel: cancelLabel || t("CancelButton"),
    currentDeviceType: DeviceType.desktop,
    currentFolderId,
    currentFooterInputValue: "",
    descriptionText:
      !subtitle || !filter
        ? ""
        : getSelectFormatTranslation(t, filter, logoText),
    disabledItems: [],
    embedded: true,
    filesSettings: filesSettings as unknown as NonNullable<
      FilesSelectorProps["filesSettings"]
    >,
    footerCheckboxLabel: "",
    footerInputHeader: "",
    getFilesArchiveError,
    isPanelVisible: true,
    isRoomsOnly: selectorType === "roomsOnly",
    isThirdParty: false,
    isUserOnly: selectorType === "userFolderOnly",
    openRoot: selectorOpenRoot,
    roomsFolderId,
    rootFolderType: rootFolderType as SdkFolderType,
    submitButtonLabel: acceptLabel || t("SelectAction"),
    treeFolders: foldersTree as unknown as FolderDtoInteger[],
    withBreadCrumbs: showBreadCrumbs as boolean,
    withCancelButton: cancel as boolean,
    withCreate: false,
    withFooterCheckbox: false,
    withFooterInput: false,
    withoutBackButton: true,
    withSearch: search as boolean,
    filterParam: filter,
  };

  const newProps = {
    ...headerProps,
    ...initProps,
    ...roomTypeProps,
    ...selectorProps,
  };

  if (isSignedOut) return <FrameAccessDenied isAppReadySent />;

  return (
    <FilesSelector
      {...newProps}
      getIsDisabled={getIsDisabled as FilesSelectorProps["getIsDisabled"]}
      onCancel={onCancel}
      onSubmit={onSubmit as FilesSelectorProps["onSubmit"]}
    />
  );
}
