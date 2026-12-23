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

import {
  DEFAULT_MAX_CONVERTER_LIMIT,
  getConverterLimits,
  getConverterPayload,
  hasConverterChanges,
  parseConverterRefusal,
  splitValidationErrors,
  validateConverterLimits,
} from "../TenantPanel/converterLimits";

const EMPTY = {
  maxDownloadBytes: "",
  document: "",
  spreadsheet: "",
  presentation: "",
  diagram: "",
};

const FILLED = {
  maxDownloadBytes: "209715200",
  document: "104857600",
  spreadsheet: "314572800",
  presentation: "104857601",
  diagram: "104857602",
};

describe("getConverterLimits", () => {
  it("shows empty fields when no limits are set", () => {
    expect(getConverterLimits(undefined)).toEqual(EMPTY);
    expect(getConverterLimits(null)).toEqual(EMPTY);
    expect(
      getConverterLimits({ maxDownloadBytes: null, inputLimits: null }),
    ).toEqual(EMPTY);
  });

  it("keeps the unset limits of a partly filled group empty", () => {
    expect(
      getConverterLimits({
        maxDownloadBytes: null,
        inputLimits: {
          document: 157286400,
          spreadsheet: null,
          presentation: null,
          diagram: null,
        },
      }),
    ).toEqual({ ...EMPTY, document: "157286400" });
  });
});

describe("getConverterPayload", () => {
  it("sends all five limits", () => {
    expect(getConverterPayload(FILLED)).toEqual({
      maxDownloadBytes: 209715200,
      inputLimits: {
        document: 104857600,
        spreadsheet: 314572800,
        presentation: 104857601,
        diagram: 104857602,
      },
    });
  });

  it("sends an empty field as null, never as zero", () => {
    expect(getConverterPayload({ ...FILLED, document: "" })).toEqual({
      maxDownloadBytes: 209715200,
      inputLimits: {
        document: null,
        spreadsheet: 314572800,
        presentation: 104857601,
        diagram: 104857602,
      },
    });
  });
});

describe("hasConverterChanges", () => {
  it("compares every field", () => {
    expect(hasConverterChanges(FILLED, { ...FILLED })).toBe(false);
    expect(hasConverterChanges({ ...FILLED, diagram: "" }, FILLED)).toBe(true);
  });
});

describe("validateConverterLimits", () => {
  it("accepts empty fields and both bounds", () => {
    expect(
      validateConverterLimits(
        { ...EMPTY, document: "1", diagram: "524288000" },
        DEFAULT_MAX_CONVERTER_LIMIT,
      ),
    ).toEqual({});
  });

  it("reports each value outside the bounds", () => {
    expect(
      validateConverterLimits(
        { ...EMPTY, maxDownloadBytes: "524288001", spreadsheet: "0" },
        DEFAULT_MAX_CONVERTER_LIMIT,
      ),
    ).toEqual({ maxDownloadBytes: "aboveMax", spreadsheet: "belowMin" });
  });
});

describe("splitValidationErrors", () => {
  it("separates converter fields from the rest", () => {
    const secret = ["The field Secret must be a string."];

    expect(
      splitValidationErrors({
        "Converter.MaxDownloadBytes": ["out of range"],
        "converter.inputLimits.document": "out of range",
        "Security.Secret": secret,
      }),
    ).toEqual({
      converterErrors: { maxDownloadBytes: "belowMin", document: "belowMin" },
      otherErrors: { "Security.Secret": secret },
    });
  });

  it("returns nothing without errors", () => {
    expect(splitValidationErrors(undefined)).toEqual({
      converterErrors: {},
      otherErrors: {},
    });
  });
});

describe("parseConverterRefusal", () => {
  it("reads the field and the maximum", () => {
    expect(
      parseConverterRefusal(
        "Docs Connect refused the configuration: converter.maxDownloadBytes must be between 1 and 524288000 bytes",
      ),
    ).toEqual({ field: "maxDownloadBytes", max: 524288000 });
    expect(
      parseConverterRefusal(
        "Docs Connect refused the configuration: converter.inputLimits.spreadsheet must be between 1 and 1000 bytes",
      ),
    ).toEqual({ field: "spreadsheet", max: 1000 });
  });

  it("ignores the bound of the type in a validation message", () => {
    expect(
      parseConverterRefusal(
        "The field MaxDownloadBytes must be between 1 and 9223372036854775807. (Parameter 'Converter.MaxDownloadBytes')",
      ),
    ).toBeUndefined();
  });

  it("ignores a refusal without a reason or about another field", () => {
    expect(parseConverterRefusal(undefined)).toBeUndefined();
    expect(
      parseConverterRefusal("Docs Connect refused the configuration"),
    ).toBeUndefined();
    expect(
      parseConverterRefusal(
        "Docs Connect refused the configuration: server.fileSizeLimit must be between 0 and 209715200",
      ),
    ).toBeUndefined();
  });
});
