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

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

type TItem = { uniqueId: string; status: string; abortController: AbortController };

const store = vi.hoisted(() => {
  const state = {
    items: [] as TItem[],
    startBatch: (list: { uniqueId: string }[]) => {
      state.items = list.map((item) => ({
        ...item,
        status: "pending",
        abortController: new AbortController(),
      }));
    },
    setItemUploaded: (uniqueId: string) => {
      const item = state.items.find((i) => i.uniqueId === uniqueId);
      if (item) item.status = "uploaded";
    },
    setItemCancelled: () => {},
    setItemError: () => {},
    addUploadedBytes: () => {},
    updateItemProgress: () => {},
  };
  return state;
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options?.count !== undefined ? `${key}:${options.count}` : key,
  }),
}));

vi.mock("@docspace/shared/api/files", () => ({
  checkIsFileExist: vi.fn(),
  createFile: vi.fn(),
  createFolder: vi.fn(),
  startUploadSession: vi.fn(async () => ({ id: "session" })),
  uploadChunkParallel: vi.fn(async () => undefined),
  uploadChunkSequential: vi.fn(),
  finalizeUploadSession: vi.fn(async () => undefined),
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock("@/app/(docspace)/_store/NavigationStore", () => ({
  useNavigationStore: () => ({ currentFolderId: 15 }),
}));

vi.mock("@/app/(docspace)/_store/FilesListStore", () => ({
  useFilesListStore: () => ({ items: [] }),
}));

vi.mock("@/app/(docspace)/_store/FilesSettingsStore", () => ({
  useFilesSettingsStore: () => ({ filesSettings: {} }),
}));

vi.mock("@/app/(docspace)/_store/UploadStore", () => ({
  useUploadStore: () => store,
}));

vi.mock("@/providers/SDKConfigProvider", () => ({
  useSDKConfig: () => ({ sdkConfig: {} }),
}));

vi.mock("@/app/(docspace)/_utils/open-doc-editor", () => ({
  default: vi.fn(),
}));

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { checkIsFileExist } from "@docspace/shared/api/files";
import { ConflictResolveType } from "@docspace/shared/enums";

import useDocsActions from "./useDocsActions";

// Spec: private-rooms/sdk-surface, "SDK reports a copy of encrypted files as a copy"
describe("useDocsActions: report of the plain upload", () => {
  let root: Root | null = null;
  let actions: ReturnType<typeof useDocsActions>;

  const files = () => [new File(["a"], "memo.txt"), new File(["b"], "plan.txt")];

  beforeEach(() => {
    store.items = [];
    vi.mocked(checkIsFileExist).mockResolvedValue([] as never);
    const Probe = () => {
      actions = useDocsActions();
      return null;
    };
    root = createRoot(document.createElement("div"));
    act(() => root?.render(<Probe />));
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
  });

  it("Copy out of a private room", async () => {
    await act(() => actions.defaultUploadFilesToFolder(files(), 30, true));

    expect(toastr.success).toHaveBeenCalledTimes(1);
    expect(toastr.success).toHaveBeenCalledWith("Common:FileCopiedCount:2");
  });

  it("Copy out of a private room that continues after the name-clash dialog", async () => {
    vi.mocked(checkIsFileExist).mockResolvedValue(["memo.txt"] as never);

    await act(() => actions.defaultUploadFilesToFolder(files(), 30, true));
    expect(toastr.success).not.toHaveBeenCalled();

    await act(() => actions.confirmUploadConflict(ConflictResolveType.Duplicate));

    expect(toastr.success).toHaveBeenCalledWith("Common:FileCopiedCount:2");
  });

  it("Nothing stored: the copy skipped in the name-clash dialog reports nothing", async () => {
    vi.mocked(checkIsFileExist).mockResolvedValue(["memo.txt"] as never);

    await act(() => actions.defaultUploadFilesToFolder(files(), 30, true));
    await act(() => actions.confirmUploadConflict(ConflictResolveType.Skip));

    expect(toastr.success).not.toHaveBeenCalled();
  });

  it("Upload from the device", async () => {
    await act(() => actions.defaultUploadFilesToFolder(files(), 30));

    expect(toastr.success).toHaveBeenCalledWith(
      "Common:ItemsSuccessfullyUploaded:2",
    );
  });
});
