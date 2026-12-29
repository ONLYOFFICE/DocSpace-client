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

import { FilesMetadataApi } from "@onlyoffice/docspace-api-sdk";

import { call, createSdkApi } from "../sdk";
import type {
  TAssignMetadataTemplatesRequest,
  TCustomField,
  TCustomFieldRequest,
  TEntryMetadata,
  TMetadataEntryKind,
  TMetadataField,
  TMetadataFieldRequest,
  TMetadataOperation,
  TMetadataTemplate,
  TMetadataTemplateRequest,
  TMetadataValueRequest,
  TUpdateFolderMetadataTemplateRequest,
} from "./types";

const metadataApi = createSdkApi(FilesMetadataApi);

export async function getMetadataTemplates(
  visible?: boolean,
  signal?: AbortSignal,
) {
  return call<TMetadataTemplate[]>(
    metadataApi.getTemplates({ visible }, { signal }),
  );
}

export async function createMetadataTemplate(data: TMetadataTemplateRequest) {
  return call<TMetadataTemplate>(
    metadataApi.createTemplate({ createMetadataTemplateRequestDto: data }),
  );
}

export async function updateMetadataTemplate(
  templateId: number,
  data: Partial<Pick<TMetadataTemplate, "name" | "visible">>,
) {
  return call<TMetadataTemplate>(
    metadataApi.updateTemplate({ templateId, updateMetadataTemplate: data }),
  );
}

export async function deleteMetadataTemplate(templateId: number) {
  await call(metadataApi.deleteTemplate({ templateId }));
}

export async function createMetadataField(
  templateId: number,
  data: TMetadataFieldRequest,
) {
  return call<TMetadataField>(
    metadataApi.createField({ templateId, metadataFieldRequest: data }),
  );
}

export async function updateMetadataField(
  templateId: number,
  fieldId: number,
  data: TMetadataFieldRequest,
) {
  return call<TMetadataField>(
    metadataApi.updateField({
      templateId,
      fieldId,
      updateMetadataFieldRequest: data,
    }),
  );
}

export async function deleteMetadataField(templateId: number, fieldId: number) {
  await call(metadataApi.deleteField({ templateId, fieldId }));
}

export async function getEntryMetadata(
  kind: TMetadataEntryKind,
  entryId: number,
  signal?: AbortSignal,
) {
  return call<TEntryMetadata>(
    kind === "file"
      ? metadataApi.getFileMetadata({ fileId: entryId }, { signal })
      : metadataApi.getFolderMetadata({ folderId: entryId }, { signal }),
  );
}

export async function assignMetadataTemplates(
  kind: TMetadataEntryKind,
  entryId: number,
  data: TAssignMetadataTemplatesRequest,
) {
  const res = await call<TMetadataOperation | null>(
    kind === "file"
      ? metadataApi.assignFileTemplates({
          fileId: entryId,
          assignMetadataTemplates: data,
        })
      : metadataApi.assignFolderTemplates({
          folderId: entryId,
          assignMetadataTemplates: data,
        }),
  );

  return res ?? null;
}

export async function updateFolderMetadataTemplate(
  folderId: number,
  templateId: number,
  data: TUpdateFolderMetadataTemplateRequest,
) {
  return call<TMetadataOperation>(
    metadataApi.updateFolderTemplate({
      folderId,
      templateId,
      updateFolderMetadataTemplateRequest: data,
    }),
  );
}

export async function getMetadataCascadeProgress(folderId: number) {
  return call<TMetadataOperation>(metadataApi.getCascadeProgress({ folderId }));
}

export async function unassignMetadataTemplate(
  kind: TMetadataEntryKind,
  entryId: number,
  templateId: number,
) {
  await call(
    kind === "file"
      ? metadataApi.unassignFileTemplate({ fileId: entryId, templateId })
      : metadataApi.unassignFolderTemplate({ folderId: entryId, templateId }),
  );
}

export async function setMetadataValues(
  kind: TMetadataEntryKind,
  entryId: number,
  values: TMetadataValueRequest[],
) {
  return call<TEntryMetadata>(
    kind === "file"
      ? metadataApi.setFileValues({
          fileId: entryId,
          setMetadataValues: { values },
        })
      : metadataApi.setFolderValues({
          folderId: entryId,
          setMetadataValues: { values },
        }),
  );
}

export async function setMetadataCustomFields(
  kind: TMetadataEntryKind,
  entryId: number,
  fields: TCustomFieldRequest[],
) {
  return call<TCustomField[]>(
    kind === "file"
      ? metadataApi.setFileCustomFields({
          fileId: entryId,
          setCustomFields: { fields },
        })
      : metadataApi.setFolderCustomFields({
          folderId: entryId,
          setCustomFields: { fields },
        }),
  );
}
