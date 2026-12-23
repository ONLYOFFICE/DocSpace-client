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

import { OPERATIONS_NAME } from "@docspace/shared/constants";

import { createTestFilesStore } from "../filesStore/__tests__/testHarness";
import PrimaryProgressDataStore from "../PrimaryProgressDataStore";

vi.mock("SRC_DIR/helpers/filesUtils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("SRC_DIR/helpers/filesUtils")>()),
  getOperationsProgressTitle: (operation: string, progress?: number) =>
    progress ? `${operation} ${progress}%` : operation,
}));

const operation = OPERATIONS_NAME.upload;

const createStore = () => {
  const filesStore = createTestFilesStore();

  return new PrimaryProgressDataStore(
    filesStore,
    filesStore.selectedFolderStore,
  );
};

describe("PrimaryProgressDataStore label of the upload", () => {
  let store: PrimaryProgressDataStore;
  const label = () => store.primaryOperationsArray[0].label;

  beforeEach(() => {
    store = createStore();
    store.setPrimaryProgressBarData({ operation, completed: false });
    store.setPrimaryProgressBarData({ operation, percent: 16.7 });
  });

  it("names the percent while files are being uploaded", () => {
    expect(label()).toBe("upload 16%");
  });

  it("drops the percent once the upload is over with errors", () => {
    store.setPrimaryProgressBarData({ operation, alert: true, errorCount: 5 });
    store.setPrimaryProgressBarData({ operation, completed: true });

    expect(label()).toBe("upload");
  });

  it("has no percent after the failed files are skipped", () => {
    store.setPrimaryProgressBarData({ operation, completed: true });
    store.setPrimaryProgressBarData({
      operation,
      alert: false,
      errorCount: 0,
      completed: true,
    });

    expect(label()).toBe("upload");
  });

  it("names the percent again when the failed files are retried", () => {
    store.setPrimaryProgressBarData({ operation, completed: true });
    store.setPrimaryProgressBarData({
      operation,
      completed: false,
      percent: 40,
    });

    expect(label()).toBe("upload 40%");
  });

  it("keeps the label of a cancelled upload", () => {
    store.setPrimaryProgressBarData({
      operation,
      completed: true,
      canceled: true,
      label: "Canceled",
    });
    store.setPrimaryProgressBarData({ operation, completed: true });

    expect(label()).toBe("Canceled");
  });
});
