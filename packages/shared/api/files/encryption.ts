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

import { FilesApi, PrivacyRoomApi } from "@onlyoffice/docspace-api-sdk";

import { request } from "../client";
import { call, createSdkApi } from "../sdk";
import type { TFileEncryptionInfo, TFileKeysWritten } from "./types";

const filesApi = createSdkApi(FilesApi);
const privacyRoomApi = createSdkApi(PrivacyRoomApi);

// TODO: Need update res type
export async function setEncryptionKeys(keys: {
  [key: string]: string | boolean;
}) {
  const encryptionKeyRequestDto: object = {
    publicKey: keys.publicKey,
    privateKeyEnc: keys.privateKeyEnc,
    enable: keys.enable,
    update: keys.update,
  };

  return call(privacyRoomApi.replaceKey({ encryptionKeyRequestDto }));
}

export async function getEncryptionKeys() {
  return call<{ [key: string]: string | boolean }>(
    privacyRoomApi.getUserKeys(),
  );
}

// TODO: Need update res type
export async function getEncryptionAccess(fileId: number | string) {
  const res = await request<{ [key: string]: string | boolean }>({
    method: "get",
    url: `privacyroom/access/${fileId}`,
    data: fileId,
  });

  return res!;
}

export async function getFileEncryptionAccess(fileId: number | string) {
  return call<TFileEncryptionInfo>(filesApi.getEncryptionInfo({ fileId }));
}

export async function setFileEncryptionKeys(
  fileId: number | string,
  keys: Array<{
    userId: string;
    publicKeyId: string;
    privateKeyEnc: string;
  }>,
): Promise<TFileKeysWritten> {
  const res = await call<Partial<TFileKeysWritten> | undefined>(
    filesApi.setEncryptionInfo({ fileId, accessRequestKeyDto: keys }),
  );

  return { skippedUserIds: res?.skippedUserIds ?? [] };
}
