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

/** A file of an upload that the Files service converts on upload. */
export type TConversionFile = {
  uniqueId: string;
  file: { name: string };
};

export type TConversionGroupKind =
  | "document"
  | "spreadsheet"
  | "presentation"
  | "other";

export type TConversionGroup = {
  kind: TConversionGroupKind;
  /** The extension the files of the group become: `.docx`, `.xlsx`, `.pptx`. */
  format: string;
  files: TConversionFile[];
};

/** The extension of a file name with its dot, lower-cased: `.doc`. */
export const extensionOf = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : "";
};

const ORDER: TConversionGroupKind[] = [
  "document",
  "spreadsheet",
  "presentation",
  "other",
];

/**
 * The files an upload converts, grouped by what they become: documents,
 * spreadsheets and presentations, in that order; a file of none of them
 * (a type the client does not know) goes to "other" with no format.
 */
export const groupConversionFiles = (
  files: TConversionFile[],
  kindOf: (extension: string) => TConversionGroupKind,
  formatOf: (kind: TConversionGroupKind) => string,
): TConversionGroup[] => {
  const groups = new Map<TConversionGroupKind, TConversionFile[]>();
  files.forEach((item) => {
    const kind = kindOf(extensionOf(item.file.name));
    groups.set(kind, [...(groups.get(kind) ?? []), item]);
  });
  return ORDER.filter((kind) => groups.has(kind)).map((kind) => ({
    kind,
    format: formatOf(kind),
    files: groups.get(kind) ?? [],
  }));
};
