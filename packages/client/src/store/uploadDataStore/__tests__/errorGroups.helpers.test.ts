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

import { describe, expect, it } from "vitest";

import { makeUploadFile } from "./testHarness";
import {
  getUploadErrorGroup,
  getUploadSummary,
  splitUploadHistory,
} from "../errorGroups.helpers";

describe("getUploadErrorGroup", () => {
  it.each([
    ["password", { action: "convert", error: "password", needPassword: true }],
    ["storage", { error: "Quota exceeded", isQuotaError: true }],
    ["size", { error: "Maximum file size exceeded", isTooLarge: true }],
    ["failed", { error: "Server error" }],
    ["failed", { action: "converted", error: "Failed to convert" }],
  ] as const)("puts a failed file into %s", (group, file) => {
    expect(getUploadErrorGroup(makeUploadFile({ ...file }))).toBe(group);
  });

  it("keeps a file in its group while it is retried and lets it go once done", () => {
    const retried = { error: "", retryGroup: "storage" } as const;

    expect(getUploadErrorGroup(makeUploadFile(retried))).toBe("storage");
    expect(
      getUploadErrorGroup(makeUploadFile({ ...retried, action: "uploaded" })),
    ).toBeNull();
  });

  it("keeps a protected file in its group while its password is checked", () => {
    const file = makeUploadFile({
      action: "convert",
      error: null,
      needPassword: true,
    });

    expect(getUploadErrorGroup(file)).toBe("password");
  });

  it("leaves a file that is still uploading out of the groups", () => {
    expect(getUploadErrorGroup(makeUploadFile({ error: null }))).toBeNull();
  });
});

describe("splitUploadHistory", () => {
  it("orders the groups as password, storage, failed, size and drops the empty ones", () => {
    const history = [
      makeUploadFile({ uniqueId: "l", error: "Too large", isTooLarge: true }),
      makeUploadFile({ uniqueId: "f", error: "Server error" }),
      makeUploadFile({ uniqueId: "ok", action: "uploaded" }),
      makeUploadFile({ uniqueId: "p", error: "password", needPassword: true }),
    ];

    expect(
      splitUploadHistory(history).groups.map(({ group, files }) => [
        group,
        files.map((f) => f.uniqueId),
      ]),
    ).toEqual([
      ["password", ["p"]],
      ["failed", ["f"]],
      ["size", ["l"]],
    ]);
  });
});

describe("getUploadSummary", () => {
  it("counts by files and leaves the failed ones out of the total", () => {
    const history = [
      makeUploadFile({ uniqueId: "a", action: "uploaded" }),
      makeUploadFile({ uniqueId: "b", action: "converted" }),
      makeUploadFile({ uniqueId: "c" }),
      makeUploadFile({ uniqueId: "d" }),
      makeUploadFile({ uniqueId: "e", error: "Server error" }),
      makeUploadFile({
        uniqueId: "p",
        fileId: 7,
        error: "password",
        needPassword: true,
      }),
    ];
    const files = [makeUploadFile({ uniqueId: "c", inAction: true })];

    expect(getUploadSummary(splitUploadHistory(history), files)).toEqual({
      total: 4,
      uploaded: 2,
      inProgress: 1,
      waiting: 1,
      percent: 50,
      notUploaded: 1,
    });
  });

  it("does not change while a password is checked", () => {
    const uploaded = makeUploadFile({ uniqueId: "a", action: "uploaded" });
    const needPassword = {
      uniqueId: "p",
      fileId: 7,
      action: "convert",
      needPassword: true,
    } as const;
    const getSummary = (file: Parameters<typeof makeUploadFile>[0]) =>
      getUploadSummary(
        splitUploadHistory([uploaded, makeUploadFile({ ...needPassword, ...file })]),
        [],
      );

    expect(getSummary({ error: null, inConversion: true })).toEqual(
      getSummary({ error: "password" }),
    );
    expect(getSummary({ action: "converted", error: "" })).toMatchObject({
      total: 2,
      uploaded: 2,
    });
  });

  it("counts a retried file as in progress", () => {
    const retried = { uniqueId: "r", error: "", inAction: true } as const;
    const history = [
      makeUploadFile({ uniqueId: "a", action: "uploaded" }),
      makeUploadFile({ ...retried, retryGroup: "storage" }),
    ];

    expect(
      getUploadSummary(splitUploadHistory(history), [makeUploadFile(retried)]),
    ).toMatchObject({ total: 2, uploaded: 1, inProgress: 1, percent: 50 });
  });

  it("shows 100 percent only when every file is uploaded", () => {
    const done = Array.from({ length: 999 }, (_, i) =>
      makeUploadFile({ uniqueId: `u${i}`, action: "uploaded" }),
    );

    expect(getUploadSummary(splitUploadHistory([...done, makeUploadFile()]), [])
        .percent).toBe(99);
    expect(getUploadSummary(splitUploadHistory(done), []).percent).toBe(100);
  });

  it("counts a stored file whose conversion failed only in its group", () => {
    const split = splitUploadHistory([
      makeUploadFile({ uniqueId: "a", action: "uploaded" }),
      makeUploadFile({
        uniqueId: "c",
        action: "converted",
        fileId: 7,
        error: "Failed to convert",
      }),
    ]);

    expect(split.groups.map(({ group }) => group)).toEqual(["failed"]);
    expect(getUploadSummary(split, [])).toMatchObject({
      total: 1,
      uploaded: 1,
      notUploaded: 0,
    });
  });
});
