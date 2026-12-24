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

import { FilesApi, FoldersApi } from "@onlyoffice/docspace-api-sdk";

import type { FormFillingManageAction } from "../../enums";
import { call, createSdkApi, sdkOptions } from "../sdk";
import type {
  TFileFillingFormStatus,
  TFormFieldChangesRequest,
  TFormRoleMappingRequest,
  UpdateXlsxResponse,
} from "./types";

const filesApi = createSdkApi(FilesApi);
const foldersApi = createSdkApi(FoldersApi);

// keepalive: sent while the page is closing, the request outlives the page instead of being cancelled with it. The
// filling waits for the report, so a server that does not answer is not waited for long.
export async function reportFormFieldChanges(
  fileId: string | number,
  data: TFormFieldChangesRequest,
  keepalive = false,
): Promise<void> {
  await call(
    filesApi.setFormFieldChanges(
      { fileId: Number(fileId), setFormFieldChangesRequest: data },
      sdkOptions({
        timeout: 10000,
        ...(keepalive && {
          adapter: "fetch",
          fetchOptions: { keepalive: true },
        }),
      }),
    ),
  );
}

export async function startFilling(fileId: string | number): Promise<void> {
  await call(filesApi.startFillingFile({ fileId }));
}

export function checkIsPDFForm(fileId: string | number) {
  return call<boolean>(filesApi.isFormPDF({ fileId }));
}

export function formRoleMapping(data: TFormRoleMappingRequest) {
  return call(
    filesApi.saveFormRoleMapping({
      fileId: String(data.formId),
      saveFormRoleMappingDto: data,
    }),
  );
}

export function manageFormFilling(
  formId: string | number,
  action: FormFillingManageAction,
) {
  const formSet: object = { formId };

  return call(
    filesApi.manageFormFilling({
      fileId: String(formId),
      manageFormFillingDto: { formId: Number(formId), action, ...formSet },
    }),
  );
}

export function getFormFillingStatus(
  formId: string | number,
): Promise<TFileFillingFormStatus[]> {
  return call<TFileFillingFormStatus[]>(
    filesApi.getAllFormRoles({ fileId: formId }),
  );
}

export function updateXlsxFile(fileId: string | number) {
  return call<UpdateXlsxResponse>(
    filesApi.generateXlsx({ fileId: Number(fileId) }),
  );
}

export function updateXlsxFolder(folderId: string | number) {
  return call<UpdateXlsxResponse>(
    foldersApi.generateXlsxByFolder({ folderId: Number(folderId) }),
  );
}

export function getProgressXlsx(itemId: string | number) {
  return call<UpdateXlsxResponse["task"]>(
    filesApi.getXlsx({ fileId: Number(itemId) }),
  );
}
