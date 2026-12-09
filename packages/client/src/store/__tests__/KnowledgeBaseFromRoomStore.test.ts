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
}));
const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
}));

vi.mock("@docspace/shared/api/rooms", () => api);
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({ toastr: toast }));

const { default: KnowledgeBaseFromRoomStore, KNOWLEDGE_BASE_POLL_FAILURES_LIMIT } =
  await import(
  "../KnowledgeBaseFromRoomStore"
);

const t = ((key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${JSON.stringify(options)}` : key) as never;

const status = (
  over: Partial<TKnowledgeBaseCreatingStatus> = {},
): TKnowledgeBaseCreatingStatus => ({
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
const refusal = (statusCode: number, message: string) => ({
  response: { status: statusCode, data: { error: { message } } },
  message,
});

/** The steps the progress panel was given, oldest first. */
type TStep = {
  operation: string;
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
});

describe("KnowledgeBaseFromRoomStore - Progress of the operation", () => {
  it("Running", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValue(
      status({ progress: 35 }),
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
      .mockResolvedValueOnce(status({ progress: 35 }))
      .mockResolvedValueOnce(status({ progress: 70 }))
      .mockResolvedValueOnce(done());
    const { store, steps, tick, wait } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    await tick();
    await tick();
    await tick();

    expect(steps.map((step) => step.percent)).toEqual([0, 35, 70, 100]);
    expect(steps.at(-1)).toMatchObject({ completed: true });
    expect(api.getKnowledgeBaseCreatingStatus).toHaveBeenCalledTimes(3);
    expect(wait).toHaveBeenCalledTimes(3);
    expect(store.isRunning).toBe(false);
  });

  it("A second start", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValue(status());
    const { store, flush } = setup();
    await store.start({ id: 7 }, "Contracts", false, t);
    await flush();

    const again = await store.start({ id: 9 }, "Another", false, t);

    expect(again).toBe(false);
    expect(api.createKnowledgeBaseFromRoom).toHaveBeenCalledTimes(1);
    expect(toast.info).toHaveBeenCalledWith("Files:KnowledgeBaseIsBeingCreated");
    expect(store.refuseWhileRunning(t)).toBe(true);
  });

  it("An operation started in another tab", async () => {
    // The server answers the start with the operation that already runs.
    api.createKnowledgeBaseFromRoom.mockResolvedValue(
      status({ progress: 60 }),
    );
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(done());
    const { store, steps, tick, onOpenNewRoom } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);

    expect(steps[0]).toMatchObject({ percent: 60 });

    await tick();

    expect(api.createKnowledgeBaseFromRoom).toHaveBeenCalledTimes(1);
    expect(onOpenNewRoom).toHaveBeenCalledTimes(1);
  });

  it("The confirmation of a protected room is sent with the start", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValue(status());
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
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(done());
    const { store, tick, onOpenNewRoom, fetchPortalQuota } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    await tick();

    expect(toast.success).toHaveBeenCalledWith("Files:KnowledgeBaseFromRoomCreated");
    expect(fetchPortalQuota).toHaveBeenCalledWith(true);
    expect(onOpenNewRoom).toHaveBeenCalledWith({
      id: 812,
      title: "Contracts",
      roomType: RoomsType.KnowledgeRoom,
      rootFolderType: FolderType.AiHub,
    });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("Some files skipped", async () => {
    api.createKnowledgeBaseFromRoom.mockResolvedValue(status());
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(
      done({ copiedCount: 38, skippedCount: 2 }),
    );
    const { store, tick, onOpenNewRoom } = setup();

    await store.start({ id: 7 }, "Contracts", false, t);
    await tick();

    expect(toast.success).toHaveBeenCalledWith(
      'Files:KnowledgeBaseCreatedFilesSkipped {"count":2}',
    );
    expect(onOpenNewRoom).toHaveBeenCalledTimes(1);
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
      status({
        progress: 60,
        isCompleted: true,
        error: "Storage is not available",
      }),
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
      .mockResolvedValueOnce(status({ progress: 40 }))
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce(done());
    const { store, steps, tick, onOpenNewRoom } = setup();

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
    expect(onOpenNewRoom).toHaveBeenCalled();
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
    api.getKnowledgeBaseCreatingStatus.mockResolvedValueOnce(undefined);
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
    api.getKnowledgeBaseCreatingStatus.mockResolvedValue(status());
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
