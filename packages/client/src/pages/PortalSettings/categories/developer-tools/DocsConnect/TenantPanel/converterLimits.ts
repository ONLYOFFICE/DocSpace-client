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

import type { TDocsConnectConverter } from "@docspace/shared/api/docs-connect/types";

export type TInputLimitField =
  | "document"
  | "spreadsheet"
  | "presentation"
  | "diagram";

export type TConverterField = "maxDownloadBytes" | TInputLimitField;

export type TConverterLimits = Record<TConverterField, string>;

export type TConverterError =
  | { reason: "belowMin" }
  | { reason: "aboveMax"; max: number };

export type TConverterErrors = Partial<Record<TConverterField, TConverterError>>;

export const CONVERTER_LIMIT_MAX_DIGITS = 15;

export const INPUT_LIMIT_FIELDS: TInputLimitField[] = [
  "document",
  "spreadsheet",
  "presentation",
  "diagram",
];

const CONVERTER_FIELDS: TConverterField[] = [
  "maxDownloadBytes",
  ...INPUT_LIMIT_FIELDS,
];

const toText = (value?: number | null) => (value == null ? "" : String(value));

const toLimit = (value: string) => (value === "" ? null : Number(value));

const findConverterField = (path: string) => {
  const [name, ...parents] = path.toLowerCase().split(".").reverse();

  return parents.includes("converter")
    ? CONVERTER_FIELDS.find((field) => field.toLowerCase() === name)
    : undefined;
};

export const getConverterLimits = (
  converter?: TDocsConnectConverter | null,
): TConverterLimits => ({
  maxDownloadBytes: toText(converter?.maxDownloadBytes),
  document: toText(converter?.inputLimits?.document),
  spreadsheet: toText(converter?.inputLimits?.spreadsheet),
  presentation: toText(converter?.inputLimits?.presentation),
  diagram: toText(converter?.inputLimits?.diagram),
});

export const getConverterPayload = (
  limits: TConverterLimits,
): TDocsConnectConverter => ({
  maxDownloadBytes: toLimit(limits.maxDownloadBytes),
  inputLimits: {
    document: toLimit(limits.document),
    spreadsheet: toLimit(limits.spreadsheet),
    presentation: toLimit(limits.presentation),
    diagram: toLimit(limits.diagram),
  },
});

export const hasConverterChanges = (
  current: TConverterLimits,
  saved: TConverterLimits,
) => CONVERTER_FIELDS.some((field) => current[field] !== saved[field]);

export const validateConverterLimits = (
  limits: TConverterLimits,
  saved: TConverterLimits,
): TConverterErrors => {
  const errors: TConverterErrors = {};

  CONVERTER_FIELDS.forEach((field) => {
    if (limits[field] === saved[field]) return;

    const limit = toLimit(limits[field]);

    if (limit !== null && limit < 1) errors[field] = { reason: "belowMin" };
  });

  return errors;
};

export const parseConverterRefusal = (message?: string) => {
  const match = /([\w.]+)\s+must be between\s+\d+\s+and\s+(\d+)/i.exec(
    message ?? "",
  );
  const field = match ? findConverterField(match[1]) : undefined;

  return match && field ? { field, max: Number(match[2]) } : undefined;
};
