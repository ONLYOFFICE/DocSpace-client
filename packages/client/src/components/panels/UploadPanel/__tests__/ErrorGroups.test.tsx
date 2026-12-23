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

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { TUploadFile } from "SRC_DIR/store/UploadDataStore";
import { splitUploadHistory } from "SRC_DIR/store/uploadDataStore/errorGroups.helpers";

const { stores } = vi.hoisted(() => ({
  stores: {
    uploadDataStore: {} as Record<string, unknown>,
    filesSettingsStore: { getIconSrc: () => "icon.svg" },
    currentQuotaStore: { maxFileSizeByQuota: 1024 },
  },
}));

vi.mock("SRC_DIR/store/useStore", () => ({ useStores: () => stores }));

import ErrorGroupFooter from "../ErrorGroupFooter";
import ErrorGroups from "../ErrorGroups";
import { LEAVE_DURATION } from "../useLeavingRows";

const file = (name: string, overrides: Partial<TUploadFile> = {}) =>
  ({
    uniqueId: name,
    file: new File(["x"], name),
    fileId: null,
    action: "upload",
    percent: 0,
    ...overrides,
  }) as TUploadFile;

const setStore = (files: TUploadFile[]) => {
  const items = observable(files);
  const uploadErrorGroups = splitUploadHistory(items).groups;

  Object.assign(stores.uploadDataStore, {
    isUploadFinished: true,
    uploadErrorGroups,
    uploadErrorsCount: files.length,
    uploadSummary: {
      total: 5,
      uploaded: 5,
      inProgress: 0,
      waiting: 0,
      percent: 100,
      notUploaded: files.length,
    },
    setUploadPanelView: vi.fn(),
    retryUploadErrors: vi.fn(),
    skipUploadErrors: vi.fn(),
    setPasswordInputVisible: vi.fn(),
    setPasswordDraft: (uniqueId: string, password: string) =>
      runInAction(() => {
        items
          .filter((item) => item.uniqueId === uniqueId)
          .forEach((item) => {
            item.passwordDraft = password;
            item.passwordTried = false;
          });
      }),
    submitUploadPassword: vi.fn(),
  });

  return uploadErrorGroups;
};

const renderGroups = (files: TUploadFile[]) => {
  setStore(files);

  return render(<ErrorGroups />);
};

const renderFooter = (files: TUploadFile[]) => {
  const [currentGroup] = setStore(files);

  return render(<ErrorGroupFooter {...currentGroup} />);
};

const failedFiles = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    file(`report-${i}.pdf`, { error: "Server error" }),
  );

const protectedFiles = (count: number, overrides: Partial<TUploadFile> = {}) =>
  Array.from({ length: count }, (_, i) =>
    file(`contract-${i}.doc`, {
      action: "convert",
      error: "password",
      needPassword: true,
      ...overrides,
    }),
  );

beforeEach(() => {
  stores.uploadDataStore = {};
});

describe("ErrorGroups", () => {
  it("lists up to three failed files with the server's reason", () => {
    renderGroups(failedFiles(3));

    expect(screen.getAllByTestId("upload_error_file")).toHaveLength(3);
    expect(screen.getAllByText("Server error")).toHaveLength(3);
    expect(screen.queryByTestId("upload_error_show_failed")).toBeNull();
  });

  it("replaces a longer list with a link to it", () => {
    renderGroups(failedFiles(4));

    expect(screen.queryByTestId("upload_error_file")).toBeNull();
    expect(screen.getByText("UploadFailedDescription")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("upload_error_show_failed"));

    expect(stores.uploadDataStore.setUploadPanelView).toHaveBeenCalledWith(
      "failed",
    );
  });

  it("keeps three protected files on screen and links to the rest", () => {
    renderGroups(protectedFiles(5));

    expect(screen.getAllByTestId("upload_error_enter_password")).toHaveLength(3);
    expect(screen.getByTestId("upload_error_show_password")).toBeInTheDocument();
    expect(screen.queryByTestId("upload_error_retry_password")).toBeNull();
  });

  it("retries and skips the whole group", () => {
    renderGroups(failedFiles(2));

    fireEvent.click(screen.getByTestId("upload_error_retry_failed"));
    fireEvent.click(screen.getByTestId("upload_error_skip_failed"));

    const { retryUploadErrors, skipUploadErrors } = stores.uploadDataStore;
    expect(retryUploadErrors).toHaveBeenCalledWith(
      expect.anything(),
      "failed",
    );
    expect(skipUploadErrors).toHaveBeenCalledWith("failed");
  });

  it.each([
    [1, "Common:ArbiterRetry", "Common:Skip"],
    [2, "RetryAll", "SkipAll"],
  ])("names the actions for a group of %i", (count, retry, skip) => {
    renderGroups(failedFiles(count));

    expect(
      screen.getByTestId("upload_error_retry_failed").textContent,
    ).toBe(retry);
    expect(screen.getByTestId("upload_error_skip_failed").textContent).toBe(
      skip,
    );
  });

  it("names the limit for files that are too large and offers only the skip", () => {
    renderGroups(
      failedFiles(2).map((item) => ({ ...item, isTooLarge: true })),
    );

    const group = within(screen.getByTestId("upload_error_group_size"));
    expect(group.getByText("FileTooLarge")).toBeInTheDocument();
    expect(group.getByText("FileTooLargeDescription")).toBeInTheDocument();
    expect(group.getAllByText(/^1 /)).toHaveLength(2);
    expect(group.queryByTestId("upload_error_retry_size")).toBeNull();

    fireEvent.click(group.getByTestId("upload_error_skip_size"));

    expect(stores.uploadDataStore.skipUploadErrors).toHaveBeenCalledWith(
      "size",
    );
  });

  it("shows that files are being retried and offers no skip", () => {
    renderGroups(
      failedFiles(5).map((item) => ({
        ...item,
        error: "",
        retryGroup: "failed" as const,
      })),
    );

    const button = screen.getByTestId("upload_error_retry_failed");
    expect(button).toBeDisabled();
    expect(button.textContent).toBe("Retrying");
    expect(screen.queryByTestId("upload_error_skip_failed")).toBeNull();
  });

  it("keeps the label and the open field while a password is checked", () => {
    const [checked, waiting] = protectedFiles(2, {
      passwordInputVisible: true,
      passwordDraft: "secret",
    });
    renderGroups([{ ...checked, error: null, passwordTried: true }, waiting]);

    expect(screen.getByTestId("upload_error_skip_password")).toHaveTextContent(
      "SkipAll",
    );
    expect(screen.queryByRole("alert")).toBeNull();

    const [checkedInput, waitingInput] = screen.getAllByRole("textbox");
    expect(checkedInput).toBeDisabled();
    expect(waitingInput).toBeEnabled();
  });

  it("keeps the typed password when the row is mounted again", () => {
    const { unmount } = renderGroups(
      protectedFiles(1, { passwordInputVisible: true }),
    );
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "secret" },
    });

    unmount();
    render(<ErrorGroups />);

    expect(screen.getByRole("textbox")).toHaveValue("\u2022".repeat(6));
    expect(screen.getByTestId("upload_error_password_submit")).toBeEnabled();
  });

  it("reports a wrong password and sends the new one", () => {
    renderGroups(
      protectedFiles(1, { passwordInputVisible: true, passwordTried: true }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Common:IncorrectPassword",
    );

    const row = within(screen.getByTestId("upload_error_file"));
    fireEvent.change(row.getByRole("textbox"), { target: { value: "secret" } });
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(row.getByTestId("upload_error_password_submit"));

    expect(stores.uploadDataStore.submitUploadPassword).toHaveBeenCalledWith(
      expect.anything(),
      "contract-0.doc",
      "secret",
    );
  });
});

describe("ErrorGroupFooter", () => {
  it("retries and skips the whole group", () => {
    renderFooter(failedFiles(5));

    fireEvent.click(screen.getByTestId("upload_error_retry_failed"));
    fireEvent.click(screen.getByTestId("upload_error_skip_failed"));

    const { retryUploadErrors, skipUploadErrors } = stores.uploadDataStore;
    expect(retryUploadErrors).toHaveBeenCalledWith(
      expect.anything(),
      "failed",
    );
    expect(skipUploadErrors).toHaveBeenCalledWith("failed");
  });

  it.each([
    [1, "Common:ArbiterRetry"],
    [5, "RetryAllCount"],
  ])("names the retry of %i files", (count, label) => {
    renderFooter(failedFiles(count));

    expect(
      screen.getByTestId("upload_error_retry_failed").textContent,
    ).toBe(label);
  });

  it("offers only the skip for protected files", () => {
    renderFooter(protectedFiles(5));

    expect(screen.queryByTestId("upload_error_retry_password")).toBeNull();
    expect(screen.getByTestId("upload_error_skip_password")).toBeEnabled();
  });
});

describe("ErrorGroups after a password that did not help", () => {
  it("shows the reason of the failure instead of a wrong password", () => {
    renderGroups(
      protectedFiles(1, {
        error: "Network Error",
        passwordInputVisible: true,
        passwordTried: true,
        passwordDraft: "secret",
      }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Network Error");
    expect(screen.queryByText("Common:IncorrectPassword")).toBeNull();
    expect(screen.getByTestId("upload_error_password_submit")).toBeEnabled();
  });
});

describe("ErrorGroups after one of four protected files is unlocked", () => {
  it("collapses the link to the rest together with the unlocked file", () => {
    vi.useFakeTimers();

    try {
      const [{ group, files }] = setStore(protectedFiles(4));
      stores.uploadDataStore = observable(stores.uploadDataStore, undefined, {
        deep: false,
      });
      render(<ErrorGroups />);

      act(() =>
        runInAction(() => {
          files[0].error = undefined;
          files[0].needPassword = false;
          stores.uploadDataStore.uploadErrorGroups = [
            { group, files: files.slice(1) },
          ];
        }),
      );

      const link = screen.getByTestId("upload_error_show_password");
      expect(link.closest("[aria-hidden]")).not.toBeNull();
      expect(screen.getAllByTestId("upload_error_file")).toHaveLength(4);

      act(() => {
        vi.advanceTimersByTime(LEAVE_DURATION);
      });

      expect(screen.queryByTestId("upload_error_show_password")).toBeNull();
      expect(screen.getAllByTestId("upload_error_file")).toHaveLength(3);
    } finally {
      vi.useRealTimers();
    }
  });
});
