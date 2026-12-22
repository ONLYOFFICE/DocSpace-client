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
import { fireEvent, render, screen } from "@testing-library/react";

import ConversionFileGroups, {
  extensionOf,
  groupConversionFiles,
  type TConversionGroupKind,
} from "../ConversionFileGroups";

const file = (name: string) => ({ uniqueId: name, file: { name } });

const kinds: Record<string, TConversionGroupKind> = {
  ".doc": "document",
  ".rtf": "document",
  ".xls": "spreadsheet",
  ".ppt": "presentation",
};
const kindOf = (extension: string) => kinds[extension] ?? "other";
const formatOf = (kind: TConversionGroupKind) =>
  ({ document: ".docx", spreadsheet: ".xlsx", presentation: ".pptx", other: "" })[kind];
const getIcon = (extension: string) => `/icons/${extension.slice(1)}.svg`;

describe("groupConversionFiles", () => {
  it("groups the files by what they become, documents first", () => {
    const groups = groupConversionFiles(
      [file("Budget.xls"), file("Contract.doc"), file("Notes.RTF"), file("Deck.ppt"), file("Odd.abc")],
      kindOf,
      formatOf,
    );
    expect(groups.map((g) => [g.kind, g.format, g.files.map((f) => f.file.name)])).toEqual([
      ["document", ".docx", ["Contract.doc", "Notes.RTF"]],
      ["spreadsheet", ".xlsx", ["Budget.xls"]],
      ["presentation", ".pptx", ["Deck.ppt"]],
      ["other", "", ["Odd.abc"]],
    ]);
  });

  it("reads the extension lower-cased, and none from a name without one", () => {
    expect(extensionOf("Report.Final.DOC")).toBe(".doc");
    expect(extensionOf("README")).toBe("");
    expect(extensionOf(".hidden")).toBe("");
  });
});

describe("ConversionFileGroups", () => {
  it("shows a group of one file as that file's row with its format", () => {
    render(<ConversionFileGroups groups={groupConversionFiles([file("Budget.xls")], kindOf, formatOf)} getIcon={getIcon} />);
    const row = screen.getByTestId("convert_dialog_file_row");
    expect(row).toHaveTextContent("Budget.xls");
    expect(row).toHaveTextContent("\u2192 .xlsx");
    expect(screen.queryByTestId("convert_dialog_group_spreadsheet")).toBeNull();
  });

  it("folds a group of several files to its name, count and format, and opens it on a click or a key", () => {
    const groups = groupConversionFiles([file("A.doc"), file("B.doc"), file("C.rtf")], kindOf, formatOf);
    render(<ConversionFileGroups groups={groups} getIcon={getIcon} />);
    const header = screen.getByTestId("convert_dialog_group_document");
    expect(header).toHaveTextContent("Common:Documents");
    expect(header).toHaveTextContent("3");
    expect(header).toHaveTextContent("\u2192 .docx");
    expect(header).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryAllByTestId("convert_dialog_file_row")).toHaveLength(0);

    fireEvent.click(header);
    expect(header).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByTestId("convert_dialog_file_row").map((r) => r.textContent)).toEqual(["A.doc", "B.doc", "C.rtf"]);

    fireEvent.keyDown(header, { key: "Enter" });
    expect(screen.queryAllByTestId("convert_dialog_file_row")).toHaveLength(0);
  });
});
