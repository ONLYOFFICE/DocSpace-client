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

import axios, { type AxiosResponse } from "axios";
import { FoldersApi, OperationsApi } from "@onlyoffice/docspace-api-sdk";
import type { TFile } from "@onlyoffice/apps-ui-kit/types";

import { request } from "../client";
import { call, createSdkApi, sdkOptions } from "../sdk";
import type { TUploadBackup, TUploadOperation } from "./types";

const foldersApi = createSdkApi(FoldersApi);
const operationsApi = createSdkApi(OperationsApi);

export function startUploadSession(
  folderId: string | number,
  fileName: string,
  fileSize: number,
  relativePath: string,
  encrypted: boolean,
  createOn: Date | string | undefined,
  createNewIfExist: boolean,
  signal?: AbortSignal,
) {
  const dateSet: object = { createOn };

  return call<TUploadOperation>(
    operationsApi.createUploadSessionInFolder(
      {
        folderId,
        sessionRequest: {
          fileName,
          fileSize,
          relativePath,
          encrypted,
          createNewIfExist,
          ...dateSet,
        },
      },
      sdkOptions({ skipForbidden: true, signal }),
    ),
  );
}

const CHUNK_UPLOAD_ATTEMPTS = 3;

const CHUNK_RETRY_DELAY_MS = 1000;

const CHUNK_RETRY_JITTER_MS = 500;

const isRetryableChunkError = (error: unknown) => {
  if (!axios.isAxiosError(error) || axios.isCancel(error)) return false;

  const status = error.response?.status;

  return !status || status === 502 || status === 503 || status === 504;
};

const waitBeforeChunkRetry = (attempt: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(
      done,
      CHUNK_RETRY_DELAY_MS * attempt + Math.random() * CHUNK_RETRY_JITTER_MS,
    );
    signal?.addEventListener("abort", done);
  });

const chunkFile = (data: FormData) => {
  const file = data.get("file");

  return file instanceof File ? file : undefined;
};

export async function uploadChunkParallel(
  folderId: string | number,
  sessionId: string,
  chunkNumber: number,
  data: FormData,
  signal?: AbortSignal,
) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await call(
        operationsApi.uploadAsyncSession(
          { folderId, sessionId, chunkNumber, file: chunkFile(data) },
          { signal },
        ),
      );
    } catch (error) {
      if (
        attempt >= CHUNK_UPLOAD_ATTEMPTS ||
        signal?.aborted ||
        !isRetryableChunkError(error)
      )
        throw error;

      await waitBeforeChunkRetry(attempt, signal);
    }
  }
}

export function uploadChunkSequential(
  folderId: string | number,
  sessionId: string,
  data: FormData,
) {
  return call(
    operationsApi.uploadSession({ folderId, sessionId, file: chunkFile(data) }),
  );
}

export function finalizeUploadSession(
  folderId: string | number,
  sessionId: string,
  signal?: AbortSignal,
) {
  return call(
    operationsApi.finalizeSession({ folderId, sessionId }, { signal }),
  );
}

export function abortUploadSession(
  folderId: string | number,
  sessionId: string,
) {
  return call(operationsApi.abortUploadSession({ folderId, sessionId }));
}

// TODO: Need update res type and remove unknown
export function uploadFile(url: string, data: unknown) {
  return axios.post(url, data);
}

// TODO: Need update res type and remove unknown
export function uploadBackup(url: string, data?: unknown) {
  return axios.post<unknown, AxiosResponse<TUploadBackup>>(url, data);
}

/**
 * A new file in the folder with the given content, in one multipart request.
 * A same-named file gets a numbered title, nothing is overwritten.
 */
export function insertFile(
  folderId: number | string,
  title: string,
  content: Blob,
) {
  return call<TFile>(
    foldersApi.insertFile({
      folderId,
      insertFileFile: new File([content], title, { type: content.type }),
      insertFileTitle: title,
      insertFileCreateNewIfExist: true,
    }),
  );
}

export async function updateFileStream(
  fileId: number | string,
  file: File,
  encrypted: boolean,
  forcesave: boolean,
) {
  const fd = new FormData();

  fd.append("file", file);
  fd.append("encrypted", String(encrypted));
  fd.append("forcesave", String(forcesave));

  const res = await request({
    method: "put",
    url: `/files/${fileId}/update`,
    data: fd,
  });

  return res;
}
