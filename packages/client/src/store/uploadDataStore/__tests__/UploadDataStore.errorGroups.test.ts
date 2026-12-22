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

const t = ((key: string) => key) as unknown as TTranslation;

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
});
