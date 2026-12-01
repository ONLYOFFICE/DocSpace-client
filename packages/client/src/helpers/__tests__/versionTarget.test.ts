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

import { describe, it, expect } from "vitest";

import { getVersionTargets } from "../versionTarget";

const files = [
  { title: "Agenda.docx", folderId: 1, created: "2026-03-02T10:00:00Z" },
  { title: "Agenda.docx", folderId: 1, created: "2026-01-15T09:30:00Z" },
  { title: "Agenda.docx", folderId: 2, created: "2025-01-01T00:00:00Z" },
  { title: "Notes.docx", folderId: 1, created: "2025-06-01T00:00:00Z" },
];

describe("getVersionTargets", () => {
  it("names the earliest created of several same-name files in the folder", () => {
    expect(getVersionTargets(files, 1, ["Agenda.docx"])).toEqual([
      { title: "Agenda.docx", created: "2026-01-15T09:30:00Z" },
    ]);
  });

  it("names nothing when the folder holds one file with that name", () => {
    expect(getVersionTargets(files, 1, ["Notes.docx"])).toEqual([]);
    expect(getVersionTargets(files, 2, ["Agenda.docx"])).toEqual([]);
  });

  it("matches the folder id as a string or a number", () => {
    expect(getVersionTargets(files, "1", ["Agenda.docx"])).toHaveLength(1);
  });

  it("lists a repeated name once", () => {
    expect(
      getVersionTargets(files, 1, ["Agenda.docx", "Agenda.docx"]),
    ).toHaveLength(1);
  });
});
