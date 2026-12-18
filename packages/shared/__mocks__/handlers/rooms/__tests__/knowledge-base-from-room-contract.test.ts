/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { afterEach, describe, expect, it } from "vitest";

import { setupServer } from "../../../e2e/msw-compat";
import { API_PREFIX, BASE_URL } from "../../../e2e/utils";
import {
  emptyRoomSummary,
  KNOWLEDGE_BASE_ERRORS,
  type KnowledgeBaseFromRoomHandle,
  type KnowledgeBaseFromRoomOptions,
  knowledgeBaseFromRoomHandlers,
  knowledgeBaseNoOperationHandler,
  allSuitableSummary,
  mixedRoomSummary,
  nothingSuitableSummary,
  protectedRoomSummary,
} from "../knowledgeBaseFromRoom";

const PORT = "3204";
const ROOMS_URL = `${BASE_URL}:${PORT}/${API_PREFIX}/files/rooms`;
const ROOM_ID = 7;

const call = async (
  method: "GET" | "POST",
  url: string,
  body?: Record<string, unknown>,
) => {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body && { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: await res.json() };
};
const getSummary = () =>
  call("GET", `${ROOMS_URL}/${ROOM_ID}/knowledgebase/summary`);
const start = (body: Record<string, unknown> = { title: "Contracts" }) =>
  call("POST", `${ROOMS_URL}/${ROOM_ID}/knowledgebase`, body);
const getStatus = (id?: string) =>
  call(
    "GET",
    `${ROOMS_URL}/knowledgebase/status${id ? `?id=${encodeURIComponent(id)}` : ""}`,
  );
/** The record of one job, read by its id: what a client's poll sees. */
const readJob = async (id: string) => {
  const { body } = await getStatus(id);
  return body.response[0];
};

/** One mock server per variant of the room, closed after the test. */
const servers: Array<{ close: () => void }> = [];
const serve = (opts: KnowledgeBaseFromRoomOptions = {}) => {
  const handle: { current: KnowledgeBaseFromRoomHandle | null } = {
    current: null,
  };
  const server = setupServer(
    ...knowledgeBaseFromRoomHandlers(PORT, { ...opts, handle }),
  );
  server.listen({ onUnhandledRequest: "error" });
  servers.push(server);
  return handle.current!;
};

afterEach(() => {
  while (servers.length) servers.pop()!.close();
});

describe("knowledgeBaseFromRoom mock - GET rooms/{id}/knowledgebase/summary (mirrors KnowledgeBaseFromRoomController.GetKnowledgeBaseSourceSummary)", () => {
  it("A mixed room", async () => {
    serve();

    const { status, body } = await getSummary();

    expect(status).toBe(200);
    expect(body.response).toEqual(mixedRoomSummary);
    expect(body.response).toMatchObject({
      eligibleCount: 40,
      skipped: { unsupportedFormat: 6, tooLarge: 1, noAccess: 0 },
      protected: false,
    });
  });

  it("The files are named", async () => {
    serve();

    const { body } = await getSummary();
    const reasons = (body.response.files as Array<{ reason: string }>).map(
      (file) => file.reason,
    );

    // One entry per counted file, under the reason it is counted for.
    expect(reasons.filter((reason) => reason === "None")).toHaveLength(40);
    expect(
      reasons.filter((reason) => reason === "UnsupportedFormat"),
    ).toHaveLength(6);
    expect(reasons.filter((reason) => reason === "TooLarge")).toHaveLength(1);
    expect(reasons).not.toContain("NoAccess");
  });

  it.each([
    ["only images", nothingSuitableSummary],
    ["no files", emptyRoomSummary],
  ])("A room with nothing suitable: %s", async (_, summary) => {
    serve({ summary });

    const { status, body } = await getSummary();

    expect(status).toBe(200);
    expect(body.response.eligibleCount).toBe(0);
  });

  it("A protected room", async () => {
    serve({ summary: protectedRoomSummary });

    const { body } = await getSummary();

    expect(body.response.protected).toBe(true);
  });

  it("A room without the right", async () => {
    serve({ canCreate: false });

    const { status, body } = await getSummary();

    expect(status).toBe(403);
    expect(body.error.message).toBe(KNOWLEDGE_BASE_ERRORS.security);
  });

  it("An id that names no room", async () => {
    serve({ roomExists: false, canCreate: false });

    const { status } = await getSummary();

    expect(status).toBe(404);
  });

  it("The summary starts nothing", async () => {
    const handle = serve();

    await getSummary();

    expect(handle.getJob()).toBeNull();
    expect((await getStatus()).body.response).toEqual([]);
  });
});

describe("knowledgeBaseFromRoom mock - POST rooms/{id}/knowledgebase (mirrors KnowledgeBaseFromRoomService.StartAsync)", () => {
  it("A start answers with the record of its job", async () => {
    const handle = serve();

    const { status, body } = await start();

    expect(status).toBe(200);
    expect(body.response).toEqual({
      id: expect.any(String),
      sourceRoomId: ROOM_ID,
      roomId: -1,
      progress: 0,
      error: null,
      isCompleted: false,
      copiedCount: 0,
      skippedCount: 0,
    });
    expect(handle.getRequests().at(-1)?.body).toEqual({ title: "Contracts" });
  });

  it.each([
    ["no title", {}],
    ["a blank title", { title: "   " }],
    ["a title of 171 characters", { title: "a".repeat(171) }],
  ])("A bad title: %s", async (_, body) => {
    const handle = serve();

    const { status } = await start(body);

    expect(status).toBe(400);
    expect(handle.getJob()).toBeNull();
  });

  it("A title of 170 characters", async () => {
    serve();

    expect((await start({ title: "a".repeat(170) })).status).toBe(200);
  });

  it("A second start while a job runs makes a job of its own", async () => {
    const handle = serve({ progressSteps: [35, 70] });
    const first = (await start()).body.response;
    await readJob(first.id);

    const { status, body } = await start({ title: "Another" });

    expect(status).toBe(200);
    expect(body.response.id).not.toBe(first.id);
    expect(body.response).toMatchObject({ progress: 0, isCompleted: false });
    expect(handle.getJobs()).toHaveLength(2);
  });

  it("A room without the right", async () => {
    const handle = serve({ canCreate: false, agentLimitReached: 5 });

    const { status, body } = await start();

    expect(status).toBe(403);
    expect(body.error.message).toBe(KNOWLEDGE_BASE_ERRORS.security);
    expect(handle.getJob()).toBeNull();
  });

  it("An id that names no room", async () => {
    serve({ roomExists: false });

    expect((await start()).status).toBe(404);
  });

  it("The tariff limit goes before the protection and the files", async () => {
    const handle = serve({
      agentLimitReached: 5,
      summary: { ...protectedRoomSummary, eligibleCount: 0 },
    });

    const { status, body } = await start();

    expect(status).toBe(402);
    expect(body.error.message).toBe(KNOWLEDGE_BASE_ERRORS.agentLimit(5));
    expect(handle.getJob()).toBeNull();
  });

  it("A protected room without the confirmation", async () => {
    const handle = serve({
      summary: { ...protectedRoomSummary, eligibleCount: 0 },
    });

    const { status, body } = await start({ title: "Deal" });

    expect(status).toBe(400);
    expect(body.error.message).toBe(KNOWLEDGE_BASE_ERRORS.protectedRoom);
    expect(handle.getJob()).toBeNull();
  });

  it("A protected room with the confirmation", async () => {
    serve({ summary: protectedRoomSummary });

    const { status } = await start({ title: "Deal", confirmProtected: true });

    expect(status).toBe(200);
  });

  it("The confirmation is ignored for a room without protection", async () => {
    serve();

    expect((await start({ title: "A", confirmProtected: true })).status).toBe(
      200,
    );
  });

  it("A room with nothing suitable", async () => {
    const handle = serve({ summary: nothingSuitableSummary });

    const { status, body } = await start();

    expect(status).toBe(400);
    expect(body.error.message).toBe(KNOWLEDGE_BASE_ERRORS.noEligibleFiles);
    expect(handle.getJob()).toBeNull();
  });
});

describe("knowledgeBaseFromRoom mock - GET rooms/knowledgebase/status (mirrors KnowledgeBaseFromRoomController.GetKnowledgeBaseCreatingStatus)", () => {
  it("No job", async () => {
    serve();

    const { status, body } = await getStatus();

    expect(status).toBe(200);
    expect(body.response).toEqual([]);
  });

  it("An id that names no job", async () => {
    serve();
    await start();

    const { status, body } = await getStatus("not-a-job");

    expect(status).toBe(200);
    expect(body.response).toEqual([]);
  });

  it("The list names every job, oldest first, and moves none of them on", async () => {
    serve({ progressSteps: [35] });
    const first = (await start()).body.response;
    const second = (await start({ title: "Another" })).body.response;

    const { body } = await getStatus();

    expect(body.response.map((job: { id: string }) => job.id)).toEqual([
      first.id,
      second.id,
    ]);
    expect(body.response.map((job: { progress: number }) => job.progress)).toEqual([0, 0]);
  });

  it("Progress and a successful end", async () => {
    serve({
      summary: allSuitableSummary,
      progressSteps: [35, 70],
      roomId: 812,
    });
    const { id } = (await start()).body.response;

    expect(await readJob(id)).toMatchObject({
      roomId: -1,
      progress: 35,
      isCompleted: false,
    });
    expect((await readJob(id)).progress).toBe(70);
    expect(await readJob(id)).toEqual({
      id,
      sourceRoomId: ROOM_ID,
      roomId: 812,
      progress: 100,
      error: null,
      isCompleted: true,
      copiedCount: 40,
      skippedCount: 0,
    });
  });

  // CreateKnowledgeBaseOperation.DoJob: SkippedCount starts as the files of
  // the room that are not eligible, before a single copy is made.
  it("Files the summary leaves out are counted as skipped", async () => {
    serve({ progressSteps: [35] });

    const { id, skippedCount } = (await start()).body.response;

    expect(skippedCount).toBe(0);
    expect(await readJob(id)).toMatchObject({
      progress: 35,
      skippedCount: 7,
    });
    expect(await readJob(id)).toMatchObject({
      progress: 100,
      error: null,
      copiedCount: 40,
      skippedCount: 7,
    });
  });

  it("Files skipped during the copy are added to them", async () => {
    serve({ progressSteps: [], failedCopies: 2 });
    const { id } = (await start()).body.response;

    expect(await readJob(id)).toMatchObject({
      progress: 100,
      error: null,
      copiedCount: 38,
      skippedCount: 9,
    });
  });

  it("An operation that ends with an error", async () => {
    serve({ progressSteps: [60], failure: "Storage is not available" });
    const { id } = (await start()).body.response;
    await readJob(id);

    expect(await readJob(id)).toMatchObject({
      roomId: -1,
      progress: 60,
      error: "Storage is not available",
      isCompleted: true,
    });
  });

  it("No file could be copied", async () => {
    serve({ progressSteps: [], failedCopies: 40 });
    const { id } = (await start()).body.response;

    const job = await readJob(id);

    expect(job).toMatchObject({
      roomId: -1,
      error: KNOWLEDGE_BASE_ERRORS.nothingCopied,
      isCompleted: true,
      skippedCount: 47,
    });
    expect(job.progress).toBeLessThan(100);
  });

  it("A job that already runs", async () => {
    const running = {
      id: "job-from-another-tab",
      sourceRoomId: 3,
      roomId: 640,
      progress: 40,
      error: null,
      isCompleted: false,
      copiedCount: 16,
      skippedCount: 0,
    };
    serve({ summary: allSuitableSummary, running, progressSteps: [70] });

    // It is listed as it is, and a read by its id moves it on.
    expect((await getStatus()).body.response).toEqual([running]);
    expect(await readJob(running.id)).toMatchObject({
      roomId: 640,
      progress: 70,
      isCompleted: false,
    });
    expect(await readJob(running.id)).toMatchObject({
      progress: 100,
      isCompleted: true,
    });

    // A start makes a job of its own beside it.
    const { body } = await start();
    expect(body.response.id).not.toBe(running.id);
    expect((await getStatus()).body.response).toHaveLength(2);
  });

  it("The default handler answers with no job", async () => {
    const server = setupServer(knowledgeBaseNoOperationHandler(PORT));
    server.listen({ onUnhandledRequest: "error" });
    servers.push(server);

    const { status, body } = await getStatus();

    expect(status).toBe(200);
    expect(body.response).toEqual([]);
  });

  it("The record of an ended job stays beside a new start", async () => {
    serve({ progressSteps: [] });
    const first = (await start()).body.response;

    expect((await readJob(first.id)).isCompleted).toBe(true);

    const { body } = await start({ title: "Again" });

    expect(body.response).toMatchObject({ roomId: -1, isCompleted: false });
    expect(await readJob(first.id)).toMatchObject({ isCompleted: true });
  });
});
