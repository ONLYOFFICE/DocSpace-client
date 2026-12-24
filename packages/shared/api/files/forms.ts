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

import type { FormFillingManageAction } from "../../enums";
import { request } from "../client";
import type {
  TFileFillingFormStatus,
  TFormFieldChangesRequest,
  TFormRoleMappingRequest,
  UpdateXlsxResponse,
} from "./types";

// keepalive: sent while the page is closing, the request outlives the page instead of being cancelled with it. The
// filling waits for the report, so a server that does not answer is not waited for long.
export async function reportFormFieldChanges(
  fileId: string | number,
  data: TFormFieldChangesRequest,
  keepalive = false,
): Promise<void> {
  await request({
    method: "put",
    url: `files/file/${fileId}/fieldchanges`,
    data,
    timeout: 10000,
    ...(keepalive && { adapter: "fetch", fetchOptions: { keepalive: true } }),
  });
}

export async function startFilling(fileId: string | number): Promise<void> {
  const options: AxiosRequestConfig = {
    method: "put",
    url: `files/file/${fileId}/startfilling`,
  };

  await request(options);
}

export async function checkIsPDFForm(fileId: string | number) {
  return request({
    method: "get",
    url: `/files/file/${fileId}/isformpdf`,
  }) as Promise<boolean>;
}

export async function formRoleMapping(data: TFormRoleMappingRequest) {
  return request({
    method: "post",
    url: `files/file/${data.formId}/formrolemapping`,
    data,
  });
}

export async function manageFormFilling(
  formId: string | number,
  action: FormFillingManageAction,
) {
  return request({
    method: "put",
    url: `files/file/${formId}/manageformfilling`,
    data: {
      formId,
      action,
    },
  });
}

export async function getFormFillingStatus(
  formId: string | number,
): Promise<TFileFillingFormStatus[]> {
  const res = (await request({
    method: "get",
    url: `/files/file/${formId}/formroles`,
  })) as TFileFillingFormStatus[];

  return res;
}

export async function updateXlsxFile(fileId: string | number) {
  return request<UpdateXlsxResponse>({
    method: "POST",
    url: `/files/file/${fileId}/xlsx`,
  });
}

export async function updateXlsxFolder(folderId: string | number) {
  return request<UpdateXlsxResponse>({
    method: "POST",
    url: `/files/folder/${folderId}/xlsx`,
  });
}

export async function getProgressXlsx(itemId: string | number) {
  return request<UpdateXlsxResponse["task"]>({
    method: "GET",
    url: `/files/file/${itemId}/xlsx`,
  });
}
