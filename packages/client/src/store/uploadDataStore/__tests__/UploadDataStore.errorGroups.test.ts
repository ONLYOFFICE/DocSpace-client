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

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { TTranslation } from "@docspace/shared/types";

import "../../filesStore/__tests__/testHarness";
import {
  createTestUploadDataStore,
  installWindowGlobals,
  makeUploadFile,
} from "./testHarness";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import {
  convertFile,
  finalizeUploadSession,
  getFileConversationProgress,
  startUploadSession,
} from "@docspace/shared/api/files";

const t = ((key: string) => key) as unknown as TTranslation;
const asMock = (fn: unknown) => fn as ReturnType<typeof vi.fn>;

const quota = (uniqueId: string) => ({
  uniqueId,
  error: "Quota exceeded",
  isQuotaError: true,
  inAction: true,
});
const failed = (uniqueId: string) => ({
  uniqueId,
  error: "Server error",
  inAction: true,
});

const createStore = (files: Parameters<typeof makeUploadFile>[0][]) => {
  const clearPrimaryProgressData = vi.fn();
  const { store, fakes } = createTestUploadDataStore({
    primaryProgressDataStore: { clearPrimaryProgressData },
  });
  const parallelUploading = vi.fn();
  store.parallelUploading = parallelUploading;
  store.files = files.map((f) => makeUploadFile(f));
  store.uploadedFilesHistory = files.map((f) => makeUploadFile(f));
  store.uploaded = true;

  return {
    store,
    parallelUploading,
    clearPrimaryProgressData,
    setProgress: fakes.primaryProgressDataStore.setPrimaryProgressBarData,
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  installWindowGlobals();
});

describe("UploadDataStore panel view", () => {
  it("opens on the list while nothing has failed", () => {
    const { store } = createStore([{ uniqueId: "a", action: "uploaded" }]);

    store.setUploadPanelVisible(true);

    expect(store.uploadPanelView).toBe("list");
  });

  it("opens on the error groups once a file has failed", () => {
    const { store } = createStore([failed("a")]);

    store.setUploadPanelVisible(true);

    expect(store.uploadPanelView).toBe("errors");
  });

  it("stays on the list when a file fails while the panel is open", () => {
    const { store } = createStore([{ uniqueId: "a" }]);

    store.setUploadPanelVisible(true);
    store.uploadedFilesHistory[0].error = "Server error";
    store.setUploadPanelVisible(true);

    expect(store.uploadErrorsCount).toBe(1);
    expect(store.uploadPanelView).toBe("list");
    expect(store.uploadListFiles).toHaveLength(0);
  });
});

describe("UploadDataStore.retryUploadErrors", () => {
  it("re-uploads only the files of the group and keeps them in it", async () => {
    const { store, parallelUploading } = createStore([
      quota("q1"),
      failed("f1"),
      failed("f2"),
    ]);

    await store.retryUploadErrors(t, "failed");

    expect(parallelUploading).toHaveBeenCalledTimes(1);
    expect(
      parallelUploading.mock.calls[0][0].map(
        (f: { uniqueId: string }) => f.uniqueId,
      ),
    ).toEqual(["f1", "f2"]);
    expect(store.uploadErrorGroups.map(({ group }) => group)).toEqual([
      "storage",
      "failed",
    ]);
    expect(store.uploadErrorGroups[1].files.every((f) => !f.error)).toBe(true);
  });

  it("converts again the files whose conversion failed, uploading none of them", async () => {
    const { store, parallelUploading } = createStore([
      { uniqueId: "c1", fileId: 1, action: "convert", error: "Failed" },
      { uniqueId: "c2", fileId: 2, action: "converted", error: "Failed" },
    ]);
    const convertFile = vi.fn();
    store.convertFile = convertFile;

    await store.retryUploadErrors(t, "failed");

    expect(convertFile).toHaveBeenCalledTimes(2);
    expect(parallelUploading).not.toHaveBeenCalled();
  });
});

describe("UploadDataStore error count of the progress button", () => {
  it("leaves out the retried files while other uploads still run", async () => {
    const { store, setProgress } = createStore([
      quota("q1"),
      failed("f1"),
      failed("f2"),
      { uniqueId: "running" },
    ]);
    store.uploaded = false;

    await store.retryUploadErrors(t, "failed");
    expect(setProgress).toHaveBeenLastCalledWith(
      expect.objectContaining({ alert: true, errorCount: 1 }),
    );

    await store.retryUploadErrors(t, "storage");
    expect(setProgress).toHaveBeenLastCalledWith(
      expect.objectContaining({ alert: false, errorCount: 0 }),
    );
  });

  it("starts from one when the first retried file fails again", async () => {
    const { store, setProgress } = createStore([
      failed("f1"),
      failed("f2"),
      failed("f3"),
    ]);
    asMock(startUploadSession).mockRejectedValueOnce(new Error("boom"));
    asMock(startUploadSession).mockImplementation(() => new Promise(() => {}));

    await store.retryUploadErrors(t, "failed");
    await store.startSessionFunc(0, t);

    expect(setProgress).toHaveBeenLastCalledWith(
      expect.objectContaining({
        completed: false,
        alert: true,
        errorCount: 1,
      }),
    );
  });
});

describe("UploadDataStore.cancelUpload during a retry", () => {
  it("returns the retried files to their groups as they were", async () => {
    const { store } = createStore([
      quota("q1"),
      { ...failed("f1"), errorShown: true, percent: 40 },
      { uniqueId: "ok", action: "uploaded" },
    ]);
    const before = store.uploadErrorGroups.map(({ group, files }) => [
      group,
      files.map((f) => [f.uniqueId, f.error, f.percent, f.errorShown]),
    ]);

    await store.retryUploadErrors(t, "storage");
    await store.retryUploadErrors(t, "failed");
    store.cancelUpload();

    expect(
      store.uploadErrorGroups.map(({ group, files }) => [
        group,
        files.map((f) => [f.uniqueId, f.error, f.percent, f.errorShown]),
      ]),
    ).toEqual(before);
    expect(store.files[1]).toMatchObject({
      error: "Server error",
      cancel: true,
      inAction: true,
    });
    expect(store.isUploadFinished).toBe(true);
  });

  it("still drops the files that were uploading for the first time", async () => {
    const { store } = createStore([failed("f1"), { uniqueId: "new" }]);

    await store.retryUploadErrors(t, "failed");
    store.cancelUpload();

    expect(store.uploadedFilesHistory.map((f) => f.uniqueId)).toEqual(["f1"]);
  });

  it("counts the restored errors again", async () => {
    const { store, setProgress } = createStore([failed("f1"), failed("f2")]);

    await store.retryUploadErrors(t, "failed");
    store.cancelUpload();

    expect(setProgress).toHaveBeenLastCalledWith(
      expect.objectContaining({ canceled: true, errorCount: 2 }),
    );
  });

  it("uploads the files when they are retried after the cancel", async () => {
    const { store, parallelUploading } = createStore([failed("f1")]);

    await store.retryUploadErrors(t, "failed");
    store.cancelUpload();
    await store.retryUploadErrors(t, "failed");

    expect(parallelUploading).toHaveBeenCalledTimes(2);
    expect(store.files[0]).toMatchObject({ cancel: false, error: "" });
    expect(store.uploaded).toBe(false);
  });

  it("ignores the session of the cancelled retry once the file is retried again", async () => {
    const { store } = createStore([failed("f1")]);
    const uploadFileChunks = vi.fn();
    store.uploadFileChunks = uploadFileChunks;
    const answers: ((session: unknown) => void)[] = [];
    asMock(startUploadSession).mockImplementation(
      () => new Promise((resolve) => answers.push(resolve)),
    );

    await store.retryUploadErrors(t, "failed");
    const cancelled = store.startSessionFunc(0, t);
    store.cancelUpload();
    await store.retryUploadErrors(t, "failed");
    const current = store.startSessionFunc(0, t);

    answers[0]({ id: "old", path: [1] });
    await cancelled;
    expect(uploadFileChunks).not.toHaveBeenCalled();

    answers[1]({ id: "new", path: [1] });
    await current;
    expect(uploadFileChunks).toHaveBeenCalledTimes(1);
    expect(uploadFileChunks.mock.calls[0][0]).toBe("new");
  });

  it("returns a protected file whose password was waiting for its check", () => {
    const { store } = createStore([
      {
        uniqueId: "p",
        fileId: 7,
        action: "convert",
        error: "password",
        needPassword: true,
      },
    ]);
    store.startConversion = vi.fn();

    store.setPasswordDraft("p", "secret");
    store.submitUploadPassword(t, "p", "secret");
    store.cancelUpload();

    expect(store.uploadErrorGroups[0]).toMatchObject({
      group: "password",
      files: [
        { uniqueId: "p", error: "password", passwordDraft: "secret" },
      ],
    });
    expect(store.uploadedFilesHistory[0].passwordTried).toBe(false);
  });
});

describe("UploadDataStore.skipUploadErrors", () => {
  it("drops the group, keeps the rest and never uploads the skipped files", () => {
    const { store, setProgress } = createStore([
      quota("q1"),
      failed("f1"),
      { uniqueId: "ok", action: "uploaded" },
    ]);

    store.skipUploadErrors("storage");

    expect(store.uploadedFilesHistory.map((f) => f.uniqueId)).toEqual([
      "f1",
      "ok",
    ]);
    expect(store.files[0]).toMatchObject({
      uniqueId: "q1",
      cancel: true,
      isQuotaError: false,
      inAction: true,
    });
    expect(setProgress).toHaveBeenCalledWith(
      expect.objectContaining({ alert: true, errorCount: 1 }),
    );
  });

  it("clears the alert once no error is left", () => {
    const { store, setProgress } = createStore([
      failed("f1"),
      { uniqueId: "ok", action: "uploaded" },
    ]);

    store.skipUploadErrors("failed");

    expect(setProgress).toHaveBeenCalledWith(
      expect.objectContaining({ alert: false, errorCount: 0 }),
    );
  });

  it("does not report the upload as completed while a file is converted", () => {
    const { store, setProgress } = createStore([
      failed("f1"),
      { uniqueId: "c", fileId: 1, action: "convert", inConversion: true },
    ]);
    store.converted = false;

    store.skipUploadErrors("failed");

    expect(setProgress).toHaveBeenCalledWith({
      operation: "upload",
      alert: false,
      errorCount: 0,
    });
  });

  it("closes the panel when nothing is left in it", () => {
    const { store, clearPrimaryProgressData } = createStore([failed("f1")]);
    store.setUploadPanelVisible(true);

    store.skipUploadErrors("failed");

    expect(store.uploadPanelVisible).toBe(false);
    expect(clearPrimaryProgressData).toHaveBeenCalled();
  });
});

describe("UploadDataStore.submitUploadPassword", () => {
  it("converts the file with the password and marks the attempt", () => {
    const { store } = createStore([
      {
        uniqueId: "p",
        fileId: 7,
        action: "convert",
        error: "password",
        needPassword: true,
      },
    ]);
    const convertFile = vi.fn();
    store.convertFile = convertFile;

    store.submitUploadPassword(t, "p", "secret");

    expect(store.uploadedFilesHistory[0].passwordTried).toBe(true);
    expect(convertFile).toHaveBeenCalledWith(
      expect.objectContaining({ uniqueId: "p", fileId: 7, password: "secret" }),
      t,
    );
  });
});

describe("UploadDataStore password check", () => {
  const protectedFile = {
    uniqueId: "p",
    fileId: 7,
    action: "convert",
    error: "password",
    needPassword: true,
  } as const;

  it("keeps the upload finished while a password is checked, unlike a repeated conversion", () => {
    const { store } = createStore([
      { uniqueId: "ok", action: "uploaded" },
      protectedFile,
    ]);
    store.converted = false;
    store.uploadedFilesHistory[1].error = null;

    expect(store.isUploadFinished).toBe(true);

    store.uploadedFilesHistory[1].needPassword = false;

    expect(store.isUploadFinished).toBe(false);
  });

  it("keeps the typed password and drops the wrong password mark on edit", () => {
    const { store } = createStore([{ ...protectedFile, passwordTried: true }]);

    store.setPasswordDraft("p", "secret");

    expect(store.uploadedFilesHistory[0]).toMatchObject({
      passwordDraft: "secret",
      passwordTried: false,
    });
  });

  it("reports nothing when the panel is cleared during the check", async () => {
    const { store, setProgress } = createStore([protectedFile]);
    let answer!: (value: unknown) => void;
    asMock(convertFile).mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );

    store.submitUploadPassword(t, "p", "secret");
    store.clearUploadData();
    asMock(setProgress).mockClear();
    answer([{ progress: 0 }]);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(getFileConversationProgress).not.toHaveBeenCalled();
    expect(setProgress).not.toHaveBeenCalled();
    expect(toastr.success).not.toHaveBeenCalled();
    expect(store.converted).toBe(true);
  });
});

describe("UploadDataStore finish toast", () => {
  it.each([
    [true, 0],
    [false, 1],
  ])("with the panel open: %s shows %i error toasts", (visible, count) => {
    const { store } = createStore([failed("f1")]);
    store.setUploadPanelVisible(visible);

    store.finishUploadFiles(t);

    expect(toastr.error).toHaveBeenCalledTimes(count);
  });

  it.each([
    ["the panel is opened", "open"],
    ["the uploads are cleared", "clear"],
  ])("closes the quota toast once %s", (_, action) => {
    asMock(toastr.error).mockReturnValueOnce("quota-toast");
    const { store } = createStore([quota("q1")]);

    store.finishUploadFiles(t);
    expect(toastr.dismiss).not.toHaveBeenCalled();

    if (action === "open") store.setUploadPanelVisible(true);
    else store.clearUploadData();

    expect(asMock(toastr.dismiss).mock.calls).toEqual([["quota-toast"]]);
  });
});

describe("UploadDataStore retry of a finished upload", () => {
  const unfinalized = (uniqueId: string) => ({
    ...failed(uniqueId),
    pendingFinalize: { sessionId: `session-${uniqueId}`, path: [1] },
  });

  it("keeps counting the failed files that are not retried", async () => {
    const { store, setProgress } = createStore([
      quota("q1"),
      failed("f1"),
      failed("f2"),
    ]);

    await store.retryUploadErrors(t, "failed");

    expect(setProgress).toHaveBeenLastCalledWith(
      expect.objectContaining({ completed: false, alert: true, errorCount: 1 }),
    );
  });

  it("finalizes no more files once everything is cancelled", async () => {
    const { store } = createStore([
      { ...unfinalized("a"), cancel: true },
      { ...unfinalized("b"), cancel: true },
    ]);
    let answer: ((value: unknown) => void) | undefined;
    asMock(finalizeUploadSession).mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );

    const retry = store.retryUploadErrors(t, "failed");
    await vi.waitFor(() => expect(answer).toBeDefined());
    store.cancelUpload();
    answer?.({ uploaded: false });
    await retry;

    expect(asMock(finalizeUploadSession).mock.calls).toHaveLength(1);
    expect(store.files[1]).toMatchObject({ error: "Server error", cancel: true });
  });

  it("closes the previous quota toast before it shows a new one", () => {
    asMock(toastr.error)
      .mockReturnValueOnce("first-toast")
      .mockReturnValueOnce("second-toast");
    const { store } = createStore([quota("q1")]);

    store.finishUploadFiles(t);
    store.uploadedFilesHistory[0].errorShown = false;
    store.finishUploadFiles(t);

    expect(asMock(toastr.dismiss).mock.calls).toEqual([["first-toast"]]);
  });
});

describe("UploadDataStore repeated finalize of the same session", () => {
  const stored = { uploaded: true, id: 777, file: { id: 777, folderId: 1 } };
  const sessionGone = Object.assign(new Error("Not found"), {
    isAxiosError: true,
    response: { status: 404 },
  });

  const retryTwice = async (needConvert = false, ids = ["a"]) => {
    const { store, parallelUploading, setProgress } = createStore(
      ids.map((id) => ({
        ...failed(id),
        needConvert,
        pendingFinalize: { sessionId: `session-${id}`, path: [1] },
      })),
    );
    store.refreshFiles = vi.fn();
    const answers: {
      resolve: (value: unknown) => void;
      reject: (error: unknown) => void;
    }[] = [];
    asMock(finalizeUploadSession).mockImplementation(
      () =>
        new Promise((resolve, reject) => {
          answers.push({ resolve, reject });
        }),
    );

    const first = store.retryUploadErrors(t, "failed");
    await vi.waitFor(() => expect(answers).toHaveLength(1));
    store.cancelUpload();
    const second = store.retryUploadErrors(t, "failed");
    await vi.waitFor(() => expect(answers).toHaveLength(2));

    return { store, parallelUploading, setProgress, answers, first, second };
  };

  it.each([
    ["is gone", sessionGone],
    ["is stored again", null],
  ])(
    "keeps the file uploaded when the first answer stores it and the session %s",
    async (_, error) => {
      const { store, parallelUploading, answers, first, second } =
        await retryTwice();

      answers[0].resolve(stored);
      await first;
      if (error) answers[1].reject(error);
      else answers[1].resolve(stored);
      await second;

      expect(parallelUploading).not.toHaveBeenCalled();
      expect(store.files[0]).toMatchObject({
        action: "uploaded",
        fileId: 777,
        error: "",
      });
      expect(store.currentUploadNumber).toBe(0);
    },
  );

  it("shows the file as uploaded when the first answer comes after the second one failed", async () => {
    const { store, setProgress, answers, first, second } = await retryTwice();

    answers[1].reject(new Error("Network Error"));
    await second;
    answers[0].resolve(stored);
    await first;

    expect(store.uploadErrorGroups).toEqual([]);
    expect(store.uploadedFilesHistory[0]).toMatchObject({
      action: "uploaded",
      fileId: 777,
    });
    expect(store.currentUploadNumber).toBe(0);
    expect(setProgress).toHaveBeenLastCalledWith(
      expect.objectContaining({ alert: false, errorCount: 0 }),
    );
  });

  it("leaves the new upload alone when the first answer comes after its session was gone", async () => {
    const { store, parallelUploading, answers, first, second } =
      await retryTwice();

    answers[1].reject(sessionGone);
    await second;
    answers[0].resolve(stored);
    await first;

    expect(parallelUploading).toHaveBeenCalledTimes(1);
    expect(store.files[0]).toMatchObject({ action: "upload", fileId: null });
    expect(store.currentUploadNumber).toBe(0);
  });

  it.each([
    ["converts", true, "convert"],
    ["refreshes the folder for", false, "uploaded"],
  ] as const)(
    "%s a file stored by the first answer after the second one failed",
    async (_, needConvert, action) => {
      const { store, answers, first, second } = await retryTwice(needConvert);
      const startConversion = vi.fn();
      const refreshFiles = vi.fn();
      store.startConversion = startConversion;
      store.refreshFiles = refreshFiles;
      store.filesToConversion = [makeUploadFile({ uniqueId: "done" })];

      answers[1].reject(new Error("Network Error"));
      await second;
      answers[0].resolve(stored);
      await first;

      expect(store.files[0]).toMatchObject({ action, fileId: 777, path: [1] });
      expect(store.uploadedFilesHistory[0].action).toBe(action);
      expect(startConversion).toHaveBeenCalledTimes(needConvert ? 1 : 0);
      expect(store.filesToConversion.map((f) => f.uniqueId)).toEqual([
        needConvert ? "a" : "done",
      ]);
      expect(refreshFiles).toHaveBeenCalledTimes(needConvert ? 0 : 1);
    },
  );

  it("does not send again a file that the cancelled group retry has already stored", async () => {
    const { store, parallelUploading, answers, first, second } =
      await retryTwice(false, ["a", "b"]);

    answers[0].resolve(stored);
    await vi.waitFor(() => expect(answers).toHaveLength(3));
    answers[2].resolve({ ...stored, id: 778, file: { id: 778, folderId: 1 } });
    await first;
    answers[1].reject(sessionGone);
    await second;

    expect(parallelUploading).not.toHaveBeenCalled();
    expect(store.files.map((f) => [f.action, f.fileId])).toEqual([
      ["uploaded", 777],
      ["uploaded", 778],
    ]);
    expect(store.currentUploadNumber).toBe(0);
  });
});
