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

import { getCrashReport } from "./crashReport";

describe("getCrashReport", () => {
  it("adds the error's cause when it has one", () => {
    const error = new Error("An unexpected error occurred", {
      cause: "SyntaxError: Unexpected token '<'",
    });

    const report = getCrashReport("user", "4.1.0", "en", error);

    expect(report).toMatchObject({
      errorMessage: "An unexpected error occurred",
      errorCause: "SyntaxError: Unexpected token '<'",
    });
  });

  // Firebase refuses a report with an undefined value in it.
  it("leaves errorCause out when there is no cause", () => {
    const report = getCrashReport("user", "4.1.0", "en", new Error("x"));

    expect(report).not.toHaveProperty("errorCause");
  });

  it("Error report", () => {
    window.history.replaceState(null, "", "/share/encrypted?key=k#the-secret");

    const report = getCrashReport("user", "4.1.0", "en", new Error("x"));

    expect(report.errorUrl).toBe(`${window.location.origin}/share/encrypted?key=k`);
    expect(JSON.stringify(report)).not.toContain("the-secret");
    window.history.replaceState(null, "", "/");
  });
});
