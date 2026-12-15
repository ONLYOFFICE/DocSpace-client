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

import { http } from "msw";

import { BASE_URL, API_PREFIX } from "../../e2e/utils";
import type { RequestLog } from "../privacyroom";

/** KnowledgeBaseSkipReason, as the summary sends it: by name. */
export type KnowledgeBaseSkipReason =
  | "None"
  | "NoAccess"
  | "UnsupportedFormat"
  | "TooLarge";

/** KnowledgeBaseSourceFileDto. */
export type KnowledgeBaseSourceFile = {
  id: number;
  title: string;
  reason: KnowledgeBaseSkipReason;
};

/** KnowledgeBaseSourceSummaryDto. */
export type KnowledgeBaseSourceSummary = {
  eligibleCount: number;
  eligibleSize: number;
  skipped: { unsupportedFormat: number; tooLarge: number; noAccess: number };
  protected: boolean;
  files: KnowledgeBaseSourceFile[];
};

/**
 * The files a summary of these counts names, as the server lists them: one
 * entry per counted file, its reason the one it is counted under.
 */
const filesOf = (
  eligible: number,
  skipped: KnowledgeBaseSourceSummary["skipped"],
): KnowledgeBaseSourceFile[] => {
  let id = 1000;
  const make = (
    count: number,
    reason: KnowledgeBaseSkipReason,
    title: (n: number) => string,
  ) =>
    Array.from({ length: count }, (_, i) => ({
      id: ++id,
      title: title(i + 1),
      reason,
    }));

  return [
    ...make(eligible, "None", (n) => `Document ${n}.docx`),
    ...make(skipped.unsupportedFormat, "UnsupportedFormat", (n) => `Video ${n}.mp4`),
    ...make(skipped.tooLarge, "TooLarge", (n) => `Annual report ${n}.pdf`),
    ...make(skipped.noAccess, "NoAccess", (n) => `Budget ${n}.xlsx`),
  ];
};

const summaryOf = (
  summary: Omit<KnowledgeBaseSourceSummary, "files">,
): KnowledgeBaseSourceSummary => ({
  ...summary,
  files: filesOf(summary.eligibleCount, summary.skipped),
});

/** KnowledgeBaseCreatingStatusDto: the record of one job. */
export type KnowledgeBaseCreatingStatus = {
  id: string;
  sourceRoomId: number;
  roomId: number;
  progress: number;
  error: string | null;
  isCompleted: boolean;
  copiedCount: number;
  skippedCount: number;
};

/** A room with files of every kind: 40 fit, 6 of a wrong format, 1 too large. */
export const mixedRoomSummary: KnowledgeBaseSourceSummary = summaryOf({
  eligibleCount: 40,
  eligibleSize: 125829120,
  skipped: { unsupportedFormat: 6, tooLarge: 1, noAccess: 0 },
  protected: false,
});

/** A room of 40 files, each of which a knowledge base accepts. */
export const allSuitableSummary: KnowledgeBaseSourceSummary = summaryOf({
  eligibleCount: 40,
  eligibleSize: 125829120,
  skipped: { unsupportedFormat: 0, tooLarge: 0, noAccess: 0 },
  protected: false,
});

/** A room of 12 images: nothing a knowledge base accepts. */
export const nothingSuitableSummary: KnowledgeBaseSourceSummary = summaryOf({
  eligibleCount: 0,
  eligibleSize: 0,
  skipped: { unsupportedFormat: 12, tooLarge: 0, noAccess: 0 },
  protected: false,
});

/** A room with no files at all. */
export const emptyRoomSummary: KnowledgeBaseSourceSummary = summaryOf({
  eligibleCount: 0,
  eligibleSize: 0,
  skipped: { unsupportedFormat: 0, tooLarge: 0, noAccess: 0 },
  protected: false,
});

/** A Virtual Data Room, or a room with a watermark or a download restriction. */
export const protectedRoomSummary: KnowledgeBaseSourceSummary = summaryOf({
  eligibleCount: 8,
  eligibleSize: 4194304,
  skipped: { unsupportedFormat: 0, tooLarge: 0, noAccess: 2 },
  protected: true,
});

export const KNOWLEDGE_BASE_ERRORS = {
  /** FilesCommonResource.ErrorMessage_SecurityException. */
  security: "You don't have enough permission to perform the operation",
  /** FilesCommonResource.ErrorMessage_FolderNotFound. */
  notFound: "The required folder was not found",
  /** FilesCommonResource.ErrorMessage_KnowledgeBaseProtectedRoom. */
  protectedRoom:
    "The room protects its content, and a knowledge base does not keep that protection. Confirm it to continue",
  /** FilesCommonResource.ErrorMessage_KnowledgeBaseNoEligibleFiles. */
  noEligibleFiles: "The room has no file that a knowledge base accepts",
  /** FilesCommonResource.ErrorMessage_KnowledgeBaseNothingCopied. */
  nothingCopied: "No file of the room could be copied into the knowledge base",
  /** Resource.TariffsFeature_aiagent_exception with the limit put in. */
  agentLimit: (limit: number) =>
    `The number of AI agents should not exceed ${limit}`,
} as const;

/** The longest title CreateKnowledgeBaseFromRoomRequest accepts. */
export const KNOWLEDGE_BASE_TITLE_MAX_LENGTH = 170;

export type KnowledgeBaseFromRoomHandle = {
  getRequests: () => RequestLog[];
  /** The record of the caller's latest job, as the status route would answer. */
  getJob: () => KnowledgeBaseCreatingStatus | null;
  /** The records of all the caller's jobs, oldest first. */
  getJobs: () => KnowledgeBaseCreatingStatus[];
  reset: () => void;
};

export type KnowledgeBaseFromRoomOptions = {
  /** What the room holds; the mixed room when left out. */
  summary?: KnowledgeBaseSourceSummary;
  /** `false` serves an id that names no room: 404 from both room routes. */
  roomExists?: boolean;
  /**
   * `false` serves a room whose `CreateKnowledgeBase` right is false for the
   * caller: a room that is never a source, a caller who may not do it, or
   * vectorization that is not set up. All three are the same 403.
   */
  canCreate?: boolean;
  /** The tariff limit of AI rooms the portal has reached: 402 on a start. */
  agentLimitReached?: number;
  /**
   * The progress each read of a job by its id reports while the job runs,
   * one value per read; after the last one the job is over. One read at 50
   * percent when left out. Every job runs through these steps.
   */
  progressSteps?: number[];
  /**
   * Files of the eligible ones whose copy fails. The operation counts them
   * as skipped on top of the files the summary leaves out.
   */
  failedCopies?: number;
  /** An error the operation ends with after it had started. */
  failure?: string;
  /** The id of the knowledge base the operation makes. */
  roomId?: number;
  /**
   * A job of the caller that is already running when the handlers are set
   * up: one started in another tab or before the page was loaded again. It
   * runs through `progressSteps` as a started one does.
   */
  running?: KnowledgeBaseCreatingStatus;
  handle?: { current: KnowledgeBaseFromRoomHandle | null };
};

const okResponse = <T>(response?: T): Response =>
  new Response(JSON.stringify({ response, status: 0, statusCode: 200 }), {
    headers: { "Content-Type": "application/json" },
  });

const errorResponse = (status: number, message: string): Response =>
  new Response(
    JSON.stringify({ error: { message }, status: 1, statusCode: status }),
    { status, headers: { "Content-Type": "application/json" } },
  );

/** A job of the mock: its record and the progress its next reads report. */
type TJob = { record: KnowledgeBaseCreatingStatus; steps: number[] };

/**
 * The three routes of a knowledge base made from a room
 * (KnowledgeBaseFromRoomController of ASC.Files, read at server commit
 * 47c367e93c). Each start makes a job of its own, named by an id; the jobs
 * of one caller are kept together.
 */
export const knowledgeBaseFromRoomHandlers = (
  port: string,
  opts: KnowledgeBaseFromRoomOptions = {},
) => {
  const summary = opts.summary ?? mixedRoomSummary;
  const requests: RequestLog[] = [];
  let jobs: TJob[] = opts.running
    ? [
        {
          record: { ...opts.running },
          steps: [...(opts.progressSteps ?? [50])],
        },
      ]
    : [];
  let lastId = 0;

  const handle: KnowledgeBaseFromRoomHandle = {
    getRequests: () => [...requests],
    getJob: () => {
      const job = jobs.at(-1);
      return job ? { ...job.record } : null;
    },
    getJobs: () => jobs.map((job) => ({ ...job.record })),
    reset: () => {
      requests.length = 0;
      jobs = [];
    },
  };
  if (opts.handle) opts.handle.current = handle;

  const rooms = `${BASE_URL}:${port}/${API_PREFIX}/files/rooms`;

  /** KnowledgeBaseSourceReader.GetSourceRoomAsync: 404, then 403. */
  const refuseRoom = () => {
    if (opts.roomExists === false) {
      return errorResponse(404, KNOWLEDGE_BASE_ERRORS.notFound);
    }
    if (opts.canCreate === false) {
      return errorResponse(403, KNOWLEDGE_BASE_ERRORS.security);
    }
    return null;
  };

  /**
   * Mirrors KnowledgeBaseFromRoomController.GetKnowledgeBaseSourceSummary:
   * 404 for an id that names no room, 403 without the right, else the
   * counts. It reads only.
   */
  const getSummary = http.get(
    `${rooms}/:roomId/knowledgebase/summary`,
    ({ params }) => {
      requests.push({
        method: "GET",
        url: `${rooms}/${params.roomId}/knowledgebase/summary`,
      });

      return refuseRoom() ?? okResponse(summary);
    },
  );

  /**
   * Mirrors KnowledgeBaseFromRoomController.CreateKnowledgeBaseFromRoom ->
   * KnowledgeBaseFromRoomService.StartAsync, in the server's order: 400 for
   * a blank or too long title (model validation); 404 and 403 of the room;
   * 402 at the tariff limit of AI rooms; 400 for a protected room without
   * `confirmProtected`; 400 for a room with nothing eligible. Otherwise a new
   * job, whatever other jobs of the caller run. The order is held by the
   * contract test; do not reorder the steps.
   */
  const start = http.post(
    `${rooms}/:roomId/knowledgebase`,
    async ({ params, request }) => {
      const body = (await request.json()) as {
        title?: string;
        confirmProtected?: boolean;
      };
      requests.push({
        method: "POST",
        url: `${rooms}/${params.roomId}/knowledgebase`,
        body,
      });

      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (!title || title.length > KNOWLEDGE_BASE_TITLE_MAX_LENGTH) {
        return errorResponse(400, "Bad request.");
      }

      const refused = refuseRoom();
      if (refused) return refused;

      if (opts.agentLimitReached !== undefined) {
        return errorResponse(
          402,
          KNOWLEDGE_BASE_ERRORS.agentLimit(opts.agentLimitReached),
        );
      }

      if (summary.protected && body.confirmProtected !== true) {
        return errorResponse(400, KNOWLEDGE_BASE_ERRORS.protectedRoom);
      }

      if (summary.eligibleCount === 0) {
        return errorResponse(400, KNOWLEDGE_BASE_ERRORS.noEligibleFiles);
      }

      lastId += 1;
      const job: TJob = {
        record: {
          id: `knowledge-base-job-${lastId}`,
          sourceRoomId: Number(params.roomId),
          roomId: -1,
          progress: 0,
          error: null,
          isCompleted: false,
          copiedCount: 0,
          skippedCount: 0,
        },
        steps: [...(opts.progressSteps ?? [50])],
      };
      jobs.push(job);

      return okResponse(job.record);
    },
  );

  /**
   * One step of a job, taken by a read of it by its id. `skippedCount` is
   * what CreateKnowledgeBaseOperation.DoJob counts: every file of the room
   * that is not eligible, from the moment the job has read the room, plus
   * every eligible file whose copy failed. It is 0 only for a room where
   * each file was copied. A failed job, and one that copied nothing, ends
   * with `roomId` -1 and the error; only a successful one reaches 100
   * percent.
   */
  const advance = (job: TJob) => {
    if (job.record.isCompleted) return;

    const leftOut =
      summary.skipped.unsupportedFormat +
      summary.skipped.tooLarge +
      summary.skipped.noAccess;

    const progress = job.steps.shift();
    if (progress !== undefined) {
      job.record = { ...job.record, progress, skippedCount: leftOut };
      return;
    }

    const failed = Math.min(opts.failedCopies ?? 0, summary.eligibleCount);
    const copied = summary.eligibleCount - failed;
    const error =
      opts.failure ?? (copied === 0 ? KNOWLEDGE_BASE_ERRORS.nothingCopied : null);

    job.record = error
      ? {
          ...job.record,
          roomId: -1,
          error,
          isCompleted: true,
          skippedCount: leftOut + failed,
        }
      : {
          ...job.record,
          roomId: opts.roomId ?? 500,
          progress: 100,
          error: null,
          isCompleted: true,
          copiedCount: copied,
          skippedCount: leftOut + failed,
        };
  };

  /**
   * Mirrors KnowledgeBaseFromRoomController.GetKnowledgeBaseCreatingStatus:
   * the caller's jobs, oldest first, kept after they end; with `id`, only
   * that job's record. The list is empty when there is none. A read by id
   * moves the job one step on, as the poll of a client sees it; the list
   * read on load shows the jobs as they are.
   */
  const getStatus = http.get(`${rooms}/knowledgebase/status`, ({ request }) => {
    const id = new URL(request.url).searchParams.get("id");
    requests.push({
      method: "GET",
      url: `${rooms}/knowledgebase/status${id ? `?id=${id}` : ""}`,
    });

    if (!id) return okResponse(jobs.map((job) => job.record));

    const job = jobs.find((item) => item.record.id === id);
    if (!job) return okResponse([]);

    advance(job);
    return okResponse([job.record]);
  });

  // The status route goes first: its path would otherwise be read as a room
  // id by a handler of `rooms/:roomId` registered before it.
  return [getStatus, getSummary, start];
};

/**
 * The status route for a caller with no job: an empty list. The client
 * reads the status once it has loaded, so every spec is served this one
 * unless it sets up its own.
 */
export const knowledgeBaseNoOperationHandler = (port: string) =>
  http.get(
    `${BASE_URL}:${port}/${API_PREFIX}/files/rooms/knowledgebase/status`,
    () => okResponse([]),
  );
