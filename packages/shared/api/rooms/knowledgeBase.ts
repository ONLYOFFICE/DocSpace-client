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

import type { AxiosRequestConfig } from "axios";
import type { TReqOption } from "../../utils/axiosClient";
import { request } from "../client";
import type { TKnowledgeWebsite } from "../files/types";
import type { TCreateKnowledgeBaseFromRoomData, TKnowledgeBaseCreatingStatus, TKnowledgeBaseSourceSummary } from "./types";

export function getKnowledgeBaseSourceSummary(
  roomId: number,
  signal?: AbortSignal,
) {
  const options: TReqOption & AxiosRequestConfig = {
    method: "get",
    url: `/files/rooms/${roomId}/knowledgebase/summary`,
    signal,
    skipForbidden: true,
  };

  return request(options) as Promise<TKnowledgeBaseSourceSummary>;
}

// Each call starts a job of its own, whatever other jobs of the caller run,
// and answers with its record; its `id` names it to the status route.
export function createKnowledgeBaseFromRoom(
  roomId: number,
  data: TCreateKnowledgeBaseFromRoomData,
) {
  const options: TReqOption & AxiosRequestConfig = {
    method: "post",
    url: `/files/rooms/${roomId}/knowledgebase`,
    data,
    skipForbidden: true,
  };

  return request(options) as Promise<TKnowledgeBaseCreatingStatus>;
}

// The records of the caller's jobs, oldest first; with `id`, only that job's.
// The list is empty when there is none, or when the job's record is gone.
export function getKnowledgeBaseCreatingStatus(id?: string) {
  const options: TReqOption & AxiosRequestConfig = {
    method: "get",
    url: `/files/rooms/knowledgebase/status`,
    ...(id && { params: { id } }),
    skipForbidden: true,
  };

  return request(options) as Promise<TKnowledgeBaseCreatingStatus[]>;
}

// The newest websites of a knowledge base (a Knowledge room), the last added
// first, up to the 100 the server gives on one page.
export async function getKnowledgeWebsites(roomId: number | string) {
  const options: TReqOption & AxiosRequestConfig = {
    method: "get",
    url: `/files/rooms/${roomId}/websites`,
    skipForbidden: true,
  };

  // The answer carries a total, so the client gives it as a page of items.
  const { items } = (await request(options)) as {
    total: number;
    items: TKnowledgeWebsite[];
  };

  return items;
}

// Adds the address of a public web page to a knowledge base (a Knowledge
// room). 400 for an address that is not an absolute http(s) URL, 409 when the
// knowledge base already holds it.
export function addKnowledgeWebsite(roomId: number | string, url: string) {
  const options: TReqOption & AxiosRequestConfig = {
    method: "post",
    url: `/files/rooms/${roomId}/websites`,
    data: { url },
    skipForbidden: true,
  };

  return request(options) as Promise<TKnowledgeWebsite>;
}

export function deleteKnowledgeWebsite(
  roomId: number | string,
  websiteId: number,
) {
  const options: TReqOption & AxiosRequestConfig = {
    method: "delete",
    url: `/files/rooms/${roomId}/websites/${websiteId}`,
    skipForbidden: true,
  };

  return request(options) as Promise<void>;
}

// Queues the indexing of websites of a knowledge base again: those whose
// indexing failed or stopped; the server skips the others. 1 to 100 ids.
export function retryKnowledgeWebsitesVectorization(
  roomId: number | string,
  websiteIds: number[],
) {
  const options: TReqOption & AxiosRequestConfig = {
    method: "post",
    url: `/files/rooms/${roomId}/websites/vectorization`,
    data: { websiteIds },
    skipForbidden: true,
  };

  return request(options) as Promise<TKnowledgeWebsite[]>;
}
