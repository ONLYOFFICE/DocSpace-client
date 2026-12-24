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

// @ts-nocheck

import type { AxiosRequestConfig } from "axios";

import type { DeepLinkType } from "../../enums";
import { request } from "../client";
import type {
  TDefaultTemplate,
  TDocServiceLocation,
  TFilesSettings,
  TFilesUsedSpace,
} from "./types";

export async function getSettingsFiles(headers = null) {
  const options: AxiosRequestConfig = { method: "get", url: `/files/settings` };

  if (headers) options.headers = headers;

  const res = (await request(options)) as TFilesSettings;

  return res;
}

export async function updateIfExist(val: boolean) {
  const data = { set: val };
  const res = (await request({
    method: "put",
    url: "files/updateifexist",
    data,
  })) as boolean;

  return res;
}

export async function storeOriginal(val: boolean) {
  const data = { set: val };
  const res = (await request({
    method: "put",
    url: "files/storeoriginal",
    data,
  })) as boolean;

  return res;
}

export async function changeDeleteConfirm(val: boolean) {
  const data = { set: val };
  const res = await request({
    method: "put",
    url: "files/changedeleteconfrim",
    data,
  });

  return res;
}

export async function changeKeepNewFileName(val: boolean) {
  const data = { set: val };
  const res = (await request({
    method: "put",
    url: "files/keepnewfilename",
    data,
  })) as boolean;

  return res;
}

export async function enableDisplayFileExtension(val: boolean) {
  const data = { set: val };
  const res = (await request({
    method: "put",
    url: "files/displayfileextension",
    data,
  })) as boolean;

  return res;
}

export async function changeShowQuickActions(val: boolean) {
  const data = { set: val };
  const res = (await request({
    method: "put",
    url: "files/showquickactions",
    data,
  })) as boolean;

  return res;
}

export async function changeDeepLinkHandlingMode(handlingMode: DeepLinkType) {
  const res = (await request({
    method: "put",
    url: "files/deepLinkHandlingMode",
    data: { handlingMode },
  })) as DeepLinkType;

  return res;
}

export async function changeOpenEditorInSameTab(val: boolean) {
  const data = { set: val };
  const res = (await request({
    method: "put",
    url: "files/settings/openeditorinsametab",
    data,
  })) as boolean;

  return res;
}

export async function changeHideConfirmCancelOperation(val: boolean) {
  const data = { set: val };
  const res = (await request({
    method: "put",
    url: "files/hideconfirmcanceloperation",
    data,
  })) as boolean;

  return res;
}

export async function hideConfirmConvert(save: boolean) {
  const res = (await request({
    method: "put",
    url: "/files/hideconfirmconvert",
    data: { save },
  })) as boolean;

  return res;
}

export async function setFavoritesSetting(set: boolean) {
  const res = (await request({
    method: "put",
    url: "/files/settings/favorites",
    data: { set },
  })) as boolean;

  return res;
}

export async function setRecentSetting(set: boolean) {
  const res = (await request({
    method: "put",
    url: "/files/displayRecent",
    data: { set },
  })) as boolean;

  return res;
}

export async function setOrganizeGrouping(set: boolean) {
  const res = await request({
    method: "put",
    url: "/files/settings/organizegrouping",
    data: { set },
  });

  return res as boolean;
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
  const res = (await request({
    method: "put",
    url: "/files/settings/externalsharingsettings",
    data: settings,
  })) as TAccessControlSettings;

  return res;
}

/**
 * Allows or forbids external links of private rooms and of their items
 * (`SettingsController.PrivateRoomLinks`), for a DocSpace admin; answers the
 * stored value.
 */
export async function setPrivateRoomLinks(set: boolean) {
  return (await request({
    method: "put",
    url: "/files/settings/external/encrypted",
    data: { set },
  })) as boolean;
}

export async function getDocumentServiceLocation(
  version?: number | string,
  signal?: AbortSignal,
) {
  const params: { version?: string | number } = {};

  if (version !== undefined) {
    params.version = version;
  }

  const res = (await request({
    method: "get",
    url: `/files/docservice`,
    params,
    signal,
  })) as TDocServiceLocation;

  return res;
}

export async function changeDocumentServiceLocation(
  docServiceUrl: string | null,
  secretKey: string | null,
  authHeader: string | null,
  internalUrl: string | null,
  portalUrl: string | null,
  sslVerification: boolean,
) {
  const res = (await request({
    method: "put",
    url: `files/docservice`,
    data: {
      DocServiceUrl: docServiceUrl,
      DocServiceUrlInternal: internalUrl,
      DocServiceUrlPortal: portalUrl,
      DocServiceSignatureSecret: secretKey,
      DocServiceSignatureHeader: authHeader,
      DocServiceSslVerification: sslVerification,
    },
  })) as TDocServiceLocation;

  return res;
}

export async function getFilesUsedSpace(signal?: AbortSignal) {
  const options: AxiosRequestConfig = {
    method: "get",
    url: `/files/filesusedspace`,
    signal,
  };

  const res = (await request(options)) as TFilesUsedSpace;

  return res;
}

export async function getDefaultTemplates() {
  const res = await request({
    method: "get",
    url: "/files/settings/defaulttemplate",
  });

  return res.items as TDefaultTemplate[];
}

export async function setDefaultTemplates(
  selectedFile: number | null,
  fileExtension: string,
) {
  const res = await request({
    method: "put",
    url: "/files/settings/defaulttemplate",
    data: {
      selectedFile,
      fileExtension,
    },
  });

  return res.items as TDefaultTemplate[];
}

export async function resetDefaultTemplates(fileExtension: string) {
  const res = await request({
    method: "delete",
    url: "/files/settings/defaulttemplate",
    data: {
      fileExtension,
    },
  });

  return res.items as TDefaultTemplate[];
}

export async function uploadTemplateFromDevice(
  file: File,
  fileExtension: string,
) {
  const formData = new FormData();
  formData.append("File", file);
  const res = await request({
    method: "post",
    url: `/files/settings/defaulttemplate?FileExtension=${encodeURIComponent(fileExtension)}`,
    data: formData,
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return res.items as TDefaultTemplate[];
}
