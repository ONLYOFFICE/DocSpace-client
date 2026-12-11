/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */


import { beforeEach, describe, expect, it, vi } from "vitest";

import type { TKnowledgeBaseCreatingStatus } from "@docspace/shared/api/rooms/types";
import { OPERATIONS_NAME } from "@docspace/shared/constants";
import { FolderType, RoomsType } from "@docspace/shared/enums";

const api = vi.hoisted(() => ({
  createKnowledgeBaseFromRoom: vi.fn(),
  getKnowledgeBaseCreatingStatus: vi.fn(),
  getKnowledgeBaseSourceSummary: vi.fn(),
  getRoomInfo: vi.fn(),
}));
const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  clear: vi.fn(),
}));
const i18n = vi.hoisted(() => ({
  loadNamespaces: vi.fn(async () => undefined),
  t: (key: string, options?: Record<string, unknown>) =>
    options ? `${key} ${JSON.stringify(options)}` : key,
}));

vi.mock("@docspace/shared/api/rooms", () => api);
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({ toastr: toast }));
vi.mock("../../i18n", () => ({ default: i18n }));
// The body of the message is a component of its own; here only what the
// store hands to it matters.
vi.mock("../../components/KnowledgeBaseCreatedToast", () => ({
  default: function KnowledgeBaseCreatedToast() {
    return null;
  },
}));

const {
  default: KnowledgeBaseFromRoomStore,
  KNOWLEDGE_BASE_POLL_FAILURES_LIMIT,
} = await import("../KnowledgeBaseFromRoomStore");

const t = ((key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${JSON.stringify(options)}` : key) as never;

const JOB_ID = "3f2a9c1e5b7d4e8fa0c6b1d2e3f4a5b6";

const status = (
  over: Partial<TKnowledgeBaseCreatingStatus> = {},
): TKnowledgeBaseCreatingStatus => ({
  id: JOB_ID,
  sourceRoomId: 7,
  roomId: -1,
  progress: 0,
  error: null,
  isCompleted: false,
  copiedCount: 0,
  skippedCount: 0,
  ...over,
});
const done = (over: Partial<TKnowledgeBaseCreatingStatus> = {}) =>
  status({
    roomId: 812,
    progress: 100,
    isCompleted: true,
    copiedCount: 40,
    ...over,
  });
/** The answer of the status route: a list of the jobs' records. */
const list = (...jobs: TKnowledgeBaseCreatingStatus[]) => jobs;
/** What the last success message was given: the props of its body. */
const created = () =>
  (
    toast.success.mock.calls.at(-1)?.[0] as {
      props: { title: string; skippedCount: number; onOpen: () => void };
    }
  ).props;
const refusal = (statusCode: number, message: string) => ({
  response: { status: statusCode, data: { error: { message } } },
  message,
});

/** The steps the progress panel was given, oldest first. */
type TStep = {
  operation: string;
  operationId?: string;
  label?: string;
  percent?: number;
  completed?: boolean;
  alert?: boolean;
};

const setup = (
  over: {
    isAdmin?: boolean;
    isOwner?: boolean;
    vectorizationAfterRefusal?: boolean;
    getAIConfigFails?: boolean;
  } = {},
) => {
  const steps: TStep[] = [];
  const setQuotaWarningDialogVisible = vi.fn();
  const fetchPortalQuota = vi.fn(async () => undefined);
  const onOpenNewRoom = vi.fn(async () => undefined);
  const settingsStore = {
    aiConfig: { vectorizationEnabled: true } as {
      vectorizationEnabled: boolean;
    } | null,
    getAIConfig: vi.fn(async () => {
      if (over.getAIConfigFails) throw new Error("AI config failed");
      settingsStore.aiConfig = {
        vectorizationEnabled: over.vectorizationAfterRefusal ?? true,
      };
    }),
  };
  // Every wait of the poll loop is held until the test lets it go, so the
  // test sees each step of the progress.
  const waits: Array<() => void> = [];
  const wait = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        waits.push(resolve);
      }),
  );
  const store = new KnowledgeBaseFromRoomStore(
    { setSecondaryProgressBarData: (step: TStep) => steps.push(step) } as never,
    { setQuotaWarningDialogVisible } as never,
    { fetchPortalQuota } as never,
    settingsStore as never,
    {
      user: { isAdmin: over.isAdmin ?? false, isOwner: over.isOwner ?? false },
    } as never,
    { onOpenNewRoom } as never,
    wait,
  );
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  const tick = async () => {
    await flush();
    waits.shift()?.();
    await flush();
  };

  return {
    store,
    steps,
    tick,
    flush,
    wait,
    settingsStore,
    setQuotaWarningDialogVisible,
    fetchPortalQuota,
    onOpenNewRoom,
  };
};

beforeEach(() => {
  api.createKnowledgeBaseFromRoom.mockReset();
  api.getKnowledgeBaseCreatingStatus.mockReset();
  api.getRoomInfo.mockReset();
  toast.success.mockClear();
  toast.error.mockClear();
  toast.info.mockClear();
  toast.clear.mockClear();
});

describe("KnowledgeBaseFromRoomStore - Progress of the operation", () => {
  it("Running", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValue(
      list(status({ progress: 35 })),
    );
    const { store, steps, tick } = setup();

    const started = await store.start({ id: 7 }, " Contracts ", false, t);
    await tick();

    expect(started).toBe(true);
    expect(api.createKnowledgeBaseFromRoom).toHaveBeenCalledWith(7, {
      title: "Contracts",
    });
    expect(steps.at(-1)).toMatchObject({
      operation: OPERATIONS_NAME.createKnowledgeBase,
      operationId: JOB_ID,
      label: "Files:CreatingKnowledgeBase",
      percent: 35,
    });
    expect(steps.at(-1)?.completed).not.toBe(true);
    expect(store.isRunning).toBe(true);
  });

  it("The operation has its own name in the operations progress", () => {
    const others = Object.entries(OPERATIONS_NAME)
      .filter(([key]) => key !== "createKnowledgeBase")
      .map(([, value]) => value);

    expect(others).not.toContain(OPERATIONS_NAME.createKnowledgeBase);
  });

  it("The status is read until the operation ends", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus
      .mockResolvedValueOnce(list(status({ progress: 35 })))
      .mockResolvedValueOnce(list(status({ progress: 70 })))
      .mockResolvedValueOnce(list(done()));
    const { store, steps, tick, wait } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    await tick();
    await tick();
    await tick();

    expect(steps.map((step) => step.percent)).toEqual([0, 35, 70, 100]);
    expect(steps.at(-1)).toMatchObject({ completed: true });
    // One read for each step, each of the job by its id.
    expect(api.getKnowledgeBaseCreatingStatus).toHaveBeenCalledTimes(3);
    expect(api.getKnowledgeBaseCreatingStatus.mock.calls).toEqual([
      [JOB_ID],
      [JOB_ID],
      [JOB_ID],
    ]);
    expect(wait).toHaveBeenCalledTimes(3);
    expect(store.isRunning).toBe(false);
  });

  it("A second start", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValue(list(status()));
    const { store, flush } = setup();
    await store.start({ id: 7 }, "Contracts", false, t);
    await flush();

    const again = await store.start({ id: 9 }, "Another", false, t);

    expect(again).toBe(false);
    expect(api.createKnowledgeBaseFromRoom).toHaveBeenCalledTimes(1);
    expect(toast.info).toHaveBeenCalledWith("Files:KnowledgeBaseIsBeingCreated");
    expect(store.refuseWhileRunning(t)).toBe(true);
  });

  it("A double click starts one job", async () => {
    let answer: (value: TKnowledgeBaseCreatingStatus) => void = () => {};
    api.createKnowledgeBaseFromRoom.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    api.getKnowledgeBaseCreatingStatus.mockResolvedValue(list(status()));
    const { store, flush } = setup();

    const first = store.start({ id: 7 }, "Contracts", false, t);
    const second = await store.start({ id: 7 }, "Contracts", false, t);
    answer(status());
    await first;
    await flush();

    expect(second).toBe(false);
    expect(api.createKnowledgeBaseFromRoom).toHaveBeenCalledTimes(1);
  });

  it("A start answered with a body that is not a record", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(
      "<!DOCTYPE html><html></html>",
    );
    const { store, steps } = setup();

    const started = await store.start({ id: 7 }, "Contracts", false, t);

    expect(started).toBe(false);
    expect(steps).toEqual([]);
    expect(api.getKnowledgeBaseCreatingStatus).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(store.isRunning).toBe(false);
  });

  it("A record of another job in the answer is not taken for this one", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(
      list(done({ id: "another-job" })),
    );
    const { store, steps, tick } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    await tick();

    expect(toast.success).not.toHaveBeenCalled();
    expect(steps.at(-1)).toMatchObject({
      label: "Common:UnexpectedError",
      alert: true,
    });
  });

  it("The confirmation of a protected room is sent with the start", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValue(list(status()));
    const { store } = setup();

    await store.start({ id: 7 }, "Deal", true, t);

    expect(api.createKnowledgeBaseFromRoom).toHaveBeenCalledWith(7, {
      title: "Deal",
      confirmProtected: true,
    });
  });
});

describe("KnowledgeBaseFromRoomStore - Result of the operation", () => {
  it("All files copied", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(
      list(done()),
    );
    const { store, tick, onOpenNewRoom, fetchPortalQuota } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    await tick();

    expect(created()).toMatchObject({ title: "Contracts", skippedCount: 0 });
    expect(fetchPortalQuota).toHaveBeenCalledWith(true);
    // The user stays where they are until they follow the link.
    expect(onOpenNewRoom).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("The name of the base in the message opens it", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(
      list(done()),
    );
    const { store, tick, onOpenNewRoom } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    await tick();
    created().onOpen();

    expect(toast.clear).toHaveBeenCalledTimes(1);
    expect(onOpenNewRoom).toHaveBeenCalledWith({
      id: 812,
      title: "Contracts",
      roomType: RoomsType.KnowledgeRoom,
      rootFolderType: FolderType.AiHub,
    });
  });

  it("Some files skipped", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(
      list(done({ copiedCount: 38, skippedCount: 2 })),
    );
    const { store, tick, onOpenNewRoom } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    await tick();

    expect(created()).toMatchObject({ title: "Contracts", skippedCount: 2 });
    expect(onOpenNewRoom).not.toHaveBeenCalled();
  });
});

describe("KnowledgeBaseFromRoomStore - An operation found on load", () => {
  it("A running operation is picked up", async () => {
    api.getKnowledgeBaseCreatingStatus
      .mockResolvedValueOnce(list(status({ roomId: 640, progress: 45 })))
      .mockResolvedValueOnce(list(done({ roomId: 640, skippedCount: 3 })));
    api.getRoomInfo.mockResolvedValue({ id: 640, title: "Contracts base" });
    const { store, steps, tick, onOpenNewRoom } = setup();

    const resumed = store.resume();
    await tick();
    await resumed;

    // The list is read once on load; the job is then read by its id.
    expect(api.getKnowledgeBaseCreatingStatus.mock.calls).toEqual([
      [],
      [JOB_ID],
    ]);
    expect(steps[0]).toMatchObject({
      operation: OPERATIONS_NAME.createKnowledgeBase,
      operationId: JOB_ID,
      label: "Files:CreatingKnowledgeBase",
      percent: 45,
      completed: false,
    });
    expect(steps.at(-1)).toMatchObject({ percent: 100, completed: true });
    expect(created()).toMatchObject({
      title: "Contracts base",
      skippedCount: 3,
    });
    expect(onOpenNewRoom).not.toHaveBeenCalled();
    expect(api.createKnowledgeBaseFromRoom).not.toHaveBeenCalled();
    expect(store.isRunning).toBe(false);
  });

  it("Every running job is picked up, an ended one is left alone", async () => {
    const first = status({ id: "job-a", roomId: 640, progress: 45 });
    const second = status({ id: "job-b", progress: 10 });
    api.getKnowledgeBaseCreatingStatus.mockImplementation(
      async (id?: string) => {
        if (!id) return list(done({ id: "job-old" }), first, second);
        return list(
          done({ id, roomId: id === "job-a" ? 640 : 641, copiedCount: 40 }),
        );
      },
    );
    api.getRoomInfo.mockImplementation(async (roomId: number) => ({
      id: roomId,
      title: `Base ${roomId}`,
    }));
    const { store, steps, tick, flush } = setup();

    const resumed = store.resume();
    await flush();
    await flush();

    expect(store.isRunning).toBe(true);
    expect(steps.map((step) => step.operationId)).toEqual(["job-a", "job-b"]);

    await tick();
    await tick();
    await resumed;

    expect(api.getKnowledgeBaseCreatingStatus).not.toHaveBeenCalledWith(
      "job-old",
    );
    expect(
      toast.success.mock.calls.map(
        ([message]) => (message as { props: { title: string } }).props.title,
      ),
    ).toEqual(["Base 640", "Base 641"]);
    expect(store.isRunning).toBe(false);
  });

  it("A job this tab follows is not picked up again", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValue(list(status()));
    const { store, steps, flush } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    await store.resume();
    await flush();

    expect(steps.filter((step) => step.completed === false)).toHaveLength(1);
  });

  it("A second start is refused while the picked up operation runs", async () => {
    api.getKnowledgeBaseCreatingStatus.mockResolvedValue(
      list(status({ roomId: 640, progress: 45 })),
    );
    const { store, flush } = setup();

    void store.resume();
    await flush();

    expect(store.refuseWhileRunning(t)).toBe(true);
  });

  it("No operation", async () => {
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(list());
    const { store, steps } = setup();

    await store.resume();

    expect(steps).toEqual([]);
    expect(store.isRunning).toBe(false);
  });

  it.each([
    ["a folder", { files: [], folders: [], current: { id: 2002 } }],
    ["a page", "<!DOCTYPE html><html></html>"],
    ["a single record, not a list", status({ progress: 45 })],
    ["a list of records without an id", [{ ...status(), id: undefined }]],
    ["no body", undefined],
  ])("An answer that is not a list of records: %s", async (_, answer) => {
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(answer);
    const { store, steps } = setup();

    await store.resume();

    expect(steps).toEqual([]);
    expect(store.isRunning).toBe(false);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("An operation that has ended is not reported again", async () => {
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(list(done()));
    const { store, steps } = setup();

    await store.resume();

    expect(steps).toEqual([]);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("The status cannot be read on load", async () => {
    api.getKnowledgeBaseCreatingStatus.mockRejectedValueOnce(
      new Error("Network Error"),
    );
    const { store, steps } = setup();

    await store.resume();

    expect(steps).toEqual([]);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("The name of the base cannot be read", async () => {
    api.getKnowledgeBaseCreatingStatus
      .mockResolvedValueOnce(list(status({ roomId: 640, progress: 45 })))
      .mockResolvedValueOnce(list(done({ roomId: 640 })));
    api.getRoomInfo.mockRejectedValue(new Error("Network Error"));
    const { store, tick } = setup();

    const resumed = store.resume();
    await tick();
    await resumed;

    expect(created().title).toBe("#640");
  });
});

describe("KnowledgeBaseFromRoomStore - A failed operation", () => {
  it("Tariff limit reached", async () => {
    api.createKnowledgeBaseFromRoom.mockRejectedValue(
      refusal(402, "The number of AI agents should not exceed 5"),
    );
    const { store, steps, setQuotaWarningDialogVisible, onOpenNewRoom } =
      setup();

    const started = await store.start({ id: 7 }, "Contracts", false, t);

    expect(started).toBe(false);
    expect(setQuotaWarningDialogVisible).toHaveBeenCalledWith(true, "aiAgents");
    expect(steps).toEqual([]);
    expect(onOpenNewRoom).not.toHaveBeenCalled();
    expect(store.isRunning).toBe(false);
  });

  it("The server's error is shown for another refusal", async () => {
    const error = refusal(400, "The room has no file that a knowledge base accepts");
    api.createKnowledgeBaseFromRoom.mockRejectedValue(error);
    const { store, onOpenNewRoom, settingsStore } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);

    expect(toast.error).toHaveBeenCalledWith(error);
    expect(settingsStore.getAIConfig).not.toHaveBeenCalled();
    expect(onOpenNewRoom).not.toHaveBeenCalled();
  });

  it("The operation fails midway", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(
      list(
        status({
          progress: 60,
          isCompleted: true,
          error: "Storage is not available",
        }),
      ),
    );
    const { store, steps, tick, onOpenNewRoom, fetchPortalQuota } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    await tick();

    expect(steps.at(-1)).toMatchObject({
      label: "Storage is not available",
      percent: 60,
      completed: true,
      alert: true,
    });
    expect(toast.error).toHaveBeenCalledWith("Storage is not available");
    expect(toast.success).not.toHaveBeenCalled();
    expect(onOpenNewRoom).not.toHaveBeenCalled();
    expect(fetchPortalQuota).not.toHaveBeenCalled();
    expect(store.isRunning).toBe(false);
  });

  it("A read of the status that fails once does not end the operation", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce(list(status({ progress: 40 })))
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce(list(done()));
    const { store, steps, tick } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    await tick();
    await tick();

    expect(store.isRunning).toBe(true);
    expect(steps.some((step) => step.alert)).toBe(false);

    await tick();
    expect(steps.at(-1)).toMatchObject({ percent: 40 });

    // The count of failed reads starts again after an answer.
    await tick();
    await tick();
    await tick();

    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(store.isRunning).toBe(false);
  });

  it("The status cannot be read", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockRejectedValue(
      new Error("Network Error"),
    );
    const { store, steps, tick, onOpenNewRoom } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    for (let read = 0; read < KNOWLEDGE_BASE_POLL_FAILURES_LIMIT; read += 1) {
      await tick();
    }

    expect(api.getKnowledgeBaseCreatingStatus).toHaveBeenCalledTimes(
      KNOWLEDGE_BASE_POLL_FAILURES_LIMIT,
    );

    expect(steps.at(-1)).toMatchObject({
      label: "Network Error",
      completed: true,
      alert: true,
    });
    expect(onOpenNewRoom).not.toHaveBeenCalled();
    expect(store.isRunning).toBe(false);
  });

  it("The record of the operation is gone", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    // The record of a job whose worker stopped is gone: the read by its id
    // answers with an empty list.
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(list());
    const { store, steps, tick, onOpenNewRoom } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    await tick();

    expect(steps.at(-1)).toMatchObject({
      label: "Common:UnexpectedError",
      alert: true,
    });
    expect(onOpenNewRoom).not.toHaveBeenCalled();
  });

  it("A new start is possible after a failure", async () => {
    api.createKnowledgeBaseFromRoom
      .mockRejectedValueOnce(refusal(400, "Bad request."))
      .mockResolvedValueOnce(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValue(list(status()));
    const { store } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);

    expect(await store.start({ id: 7 }, "Contracts", false, t)).toBe(true);
  });
});

describe("KnowledgeBaseFromRoomStore - A start refused while indexing is off", () => {
  const SECURITY = "You don't have enough permission to perform the operation";

  it("Indexing turned off meanwhile", async () => {
    api.createKnowledgeBaseFromRoom.mockRejectedValue(refusal(403, SECURITY));
    const { store, settingsStore, onOpenNewRoom } = setup({
      vectorizationAfterRefusal: false,
    });

    const started = await store.start({ id: 7 }, "Contracts", false, t);

    expect(started).toBe(false);
    expect(settingsStore.getAIConfig).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(
      "Common:KnowledgeRoomCreationNeedsVectorizationUser",
    );
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(onOpenNewRoom).not.toHaveBeenCalled();
  });

  it("A DocSpace admin is told to set indexing up", async () => {
    api.createKnowledgeBaseFromRoom.mockRejectedValue(refusal(403, SECURITY));
    const { store } = setup({ isAdmin: true, vectorizationAfterRefusal: false });

    await store.start({ id: 7 }, "Contracts", false, t);

    expect(toast.error).toHaveBeenCalledWith(
      "Common:KnowledgeRoomCreationNeedsVectorizationAdmin",
    );
  });

  it("The owner of the portal is told to set indexing up", async () => {
    api.createKnowledgeBaseFromRoom.mockRejectedValue(refusal(403, SECURITY));
    const { store } = setup({ isOwner: true, vectorizationAfterRefusal: false });

    await store.start({ id: 7 }, "Contracts", false, t);

    expect(toast.error).toHaveBeenCalledWith(
      "Common:KnowledgeRoomCreationNeedsVectorizationAdmin",
    );
  });

  it("The right was taken away meanwhile", async () => {
    const error = refusal(403, SECURITY);
    api.createKnowledgeBaseFromRoom.mockRejectedValue(error);
    const { store, settingsStore } = setup({ vectorizationAfterRefusal: true });

    await store.start({ id: 7 }, "Contracts", false, t);

    expect(settingsStore.getAIConfig).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(error);
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it("The AI configuration cannot be read", async () => {
    const error = refusal(403, SECURITY);
    api.createKnowledgeBaseFromRoom.mockRejectedValue(error);
    const { store } = setup({ getAIConfigFails: true });

    await store.start({ id: 7 }, "Contracts", false, t);

    expect(toast.error).toHaveBeenCalledWith(error);
  });
});
