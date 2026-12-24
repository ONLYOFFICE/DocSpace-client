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

import { FilesSettingsApi, FoldersApi } from "@onlyoffice/docspace-api-sdk";

import type { DeepLinkType } from "../../enums";
import type { Nullable } from "../../types";
import { request } from "../client";
import { call, createSdkApi } from "../sdk";
import type {
  TDefaultTemplate,
  TDocServiceLocation,
  TFilesSettings,
  TFilesUsedSpace,
} from "./types";

type TDefaultTemplates = { items: TDefaultTemplate[] };

const filesSettingsApi = createSdkApi(FilesSettingsApi);
const foldersApi = createSdkApi(FoldersApi);

export async function getSettingsFiles(
  headers: Nullable<Record<string, string>> = null,
) {
  return call<TFilesSettings>(
    filesSettingsApi.getFilesSettings(headers ? { headers } : {}),
  );
}

export async function updateIfExist(val: boolean) {
  return call<boolean>(
    filesSettingsApi.updateFileIfExist({ settingsRequestDto: { set: val } }),
  );
}

export async function storeOriginal(val: boolean) {
  return call<boolean>(
    filesSettingsApi.storeOriginal({ settingsRequestDto: { set: val } }),
  );
}

export async function changeDeleteConfirm(val: boolean) {
  return call<boolean>(
    filesSettingsApi.changeDeleteConfirm({ settingsRequestDto: { set: val } }),
  );
}

export async function changeKeepNewFileName(val: boolean) {
  return call<boolean>(
    filesSettingsApi.keepNewFileName({ settingsRequestDto: { set: val } }),
  );
}

export async function enableDisplayFileExtension(val: boolean) {
  return call<boolean>(
    filesSettingsApi.displayFileExtension({
      settingsRequestDto: { set: val },
    }),
  );
}

export async function changeShowQuickActions(val: boolean) {
  return call<boolean>(
    filesSettingsApi.showQuickActions({ settingsRequestDto: { set: val } }),
  );
}

export async function changeDeepLinkHandlingMode(handlingMode: DeepLinkType) {
  return call<DeepLinkType>(
    filesSettingsApi.setDeepLinkHandlingMode({
      setDeepLinkHandlingModeRequestDto: { handlingMode },
    }),
  );
}

export async function changeOpenEditorInSameTab(val: boolean) {
  return call<boolean>(
    filesSettingsApi.setOpenEditorInSameTab({
      settingsRequestDto: { set: val },
    }),
  );
}

export async function changeHideConfirmCancelOperation(val: boolean) {
  return call<boolean>(
    filesSettingsApi.hideConfirmCancelOperation({
      settingsRequestDto: { set: val },
    }),
  );
}

export async function hideConfirmConvert(save: boolean) {
  return call<boolean>(
    filesSettingsApi.hideConfirmConvert({
      hideConfirmConvertRequestDto: { save },
    }),
  );
}

export async function setFavoritesSetting(set: boolean) {
  const res = await request<boolean>({
    method: "put",
    url: "/files/settings/favorites",
    data: { set },
  });

  return res!;
}

export async function setRecentSetting(set: boolean) {
  return call<boolean>(
    filesSettingsApi.displayRecent({ displayRequestDto: { set } }),
  );
}

export async function setOrganizeGrouping(set: boolean) {
  return call<boolean>(
    filesSettingsApi.setOrganizeRoomsGrouping({ settingsRequestDto: { set } }),
  );
}

export type TAccessControlSettings = Pick<
  TFilesSettings,
  | "externalShare"
  | "defaultShareLinkInternal"
  | "externalShareApplyToDocuments"
  | "externalShareApplyToRooms"
  | "blockExistingLinksOnRestrict"
>;

export async function setAccessControlSettings(
  settings: TAccessControlSettings,
) {
  return call<TAccessControlSettings>(
    filesSettingsApi.changeExternalSharingSettings({
      externalSharingSettingsRequestDto: settings,
    }),
  );
}

/**
 * Allows or forbids external links of private rooms and of their items
 * (`SettingsController.PrivateRoomLinks`), for a DocSpace admin; answers the
 * stored value.
 */
export async function setPrivateRoomLinks(set: boolean) {
  const res = await request<boolean>({
    method: "put",
    url: "/files/settings/external/encrypted",
    data: { set },
  });

  return res!;
}

export async function getDocumentServiceLocation(
  version?: Nullable<boolean>,
  signal?: AbortSignal,
) {
  return call<TDocServiceLocation>(
    filesSettingsApi.getDocServiceUrl(
      { version: version ?? undefined },
      { signal },
    ),
  );
}

export async function changeDocumentServiceLocation(
  docServiceUrl: string | null,
  secretKey: string | null,
  authHeader: string | null,
  internalUrl: string | null,
  portalUrl: string | null,
  sslVerification: boolean,
) {
  return call<TDocServiceLocation>(
    filesSettingsApi.checkDocServiceUrl({
      checkDocServiceUrlRequestDto: {
        docServiceUrl,
        docServiceUrlInternal: internalUrl,
        docServiceUrlPortal: portalUrl,
        docServiceSignatureSecret: secretKey,
        docServiceSignatureHeader: authHeader,
        docServiceSslVerification: sslVerification,
      },
    }),
  );
}

export async function getFilesUsedSpace(signal?: AbortSignal) {
  return call<TFilesUsedSpace>(foldersApi.getFilesUsedSpace({ signal }));
}

export async function getDefaultTemplates() {
  const { items } = await call<TDefaultTemplates>(
    filesSettingsApi.getDefaultTemplates(),
  );

  return items;
}

export async function setDefaultTemplates(
  selectedFile: number | string,
  fileExtension: string,
) {
  const { items } = await call<TDefaultTemplates>(
    filesSettingsApi.setDefaultTemplate({
      defaultTemplateSettingsRequestDto: { selectedFile, fileExtension },
    }),
  );

  return items;
}

export async function resetDefaultTemplates(fileExtension: string) {
  const { items } = await call<TDefaultTemplates>(
    filesSettingsApi.resetDefaultTemplate({
      defaultTemplateSettingsResetRequestDto: { fileExtension },
    }),
  );

  return items;
}

export async function uploadTemplateFromDevice(
  file: File,
  fileExtension: string,
) {
  const { items } = await call<TDefaultTemplates>(
    filesSettingsApi.uploadDefaultTemplate({ fileExtension, file }),
  );

  return items;
}
