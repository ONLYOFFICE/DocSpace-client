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

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TUploadFile } from "SRC_DIR/store/UploadDataStore";
import type { TUploadErrorGroup } from "SRC_DIR/store/uploadDataStore/errorGroups.helpers";

import { LEAVE_DURATION, useLeavingRows } from "../useLeavingRows";

const file = (uniqueId: string) =>
  ({
    uniqueId,
    action: "convert",
    error: "password",
    needPassword: true,
  }) as TUploadFile;

const accept = (item: TUploadFile) =>
  Object.assign(item, { action: "converted", error: "" });

const renderRows = (
  files: TUploadFile[],
  group: TUploadErrorGroup = "password",
) =>
  renderHook((props: TUploadFile[]) => useLeavingRows({ group, files: props }), {
    initialProps: files,
  });

const view = (rows: ReturnType<typeof useLeavingRows>) =>
  rows.map((row) => (row.isLeaving ? "-" : "") + row.file.uniqueId);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useLeavingRows", () => {
  it("keeps a file with an accepted password in its place until it has left", () => {
    const [a, b, c, d] = ["a", "b", "c", "d"].map(file);
    const { result, rerender } = renderRows([a, b, c]);

    accept(b);
    rerender([a, c, d]);
    expect(view(result.current)).toEqual(["a", "-b", "c", "d"]);

    act(() => vi.advanceTimersByTime(LEAVE_DURATION));
    expect(view(result.current)).toEqual(["a", "c", "d"]);
  });

  it("keeps the order when the next file leaves before the first has gone", () => {
    const [a, b, c] = ["a", "b", "c"].map(file);
    const { result, rerender } = renderRows([a, b, c]);

    accept(a);
    rerender([b, c]);
    accept(b);
    rerender([c]);
    expect(view(result.current)).toEqual(["-a", "-b", "c"]);

    act(() => vi.advanceTimersByTime(LEAVE_DURATION));
    expect(view(result.current)).toEqual(["c"]);
  });

  it("drops a skipped file at once", () => {
    const [a, b] = ["a", "b"].map(file);
    const { result, rerender } = renderRows([a, b]);

    rerender([b]);

    expect(view(result.current)).toEqual(["b"]);
  });

  it("drops the files of the other groups at once", () => {
    const [a, b] = ["a", "b"].map(file);
    const { result, rerender } = renderRows([a, b], "failed");

    accept(a);
    rerender([b]);

    expect(view(result.current)).toEqual(["b"]);
  });
});

describe("useLeavingRows with a file that takes the free place", () => {
  it("marks the new file as entering until the accepted one has left", () => {
    const [a, b, c, d] = ["a", "b", "c", "d"].map(file);
    const { result, rerender } = renderRows([a, b, c]);
    const entering = () =>
      result.current
        .filter(({ isEntering }) => isEntering)
        .map((row) => row.file.uniqueId);

    accept(a);
    rerender([b, c, d]);
    expect(entering()).toEqual(["d"]);

    act(() => vi.advanceTimersByTime(LEAVE_DURATION));
    expect(entering()).toEqual([]);
  });

  it("does not animate a file that takes the place of a skipped one", () => {
    const [a, b, c] = ["a", "b", "c"].map(file);
    const { result, rerender } = renderRows([a, b]);

    rerender([b, c]);

    expect(result.current.some(({ isEntering }) => isEntering)).toBe(false);
  });
});
