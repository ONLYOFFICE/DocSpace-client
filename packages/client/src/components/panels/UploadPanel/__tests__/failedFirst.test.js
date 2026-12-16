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

import { failedFirst, isFailedRow } from "../failedFirst";

const ids = (items) => items.map((item) => item.uniqueId);

describe("isFailedRow", () => {
	it("treats a row with an error as failed", () => {
		expect(isFailedRow({ error: "Quota exceeded" }, false)).toBe(true);
	});

	it("treats a row without a file id as failed only after the upload ends", () => {
		expect(isFailedRow({}, false)).toBe(false);
		expect(isFailedRow({}, true)).toBe(true);
	});

	it("does not treat an uploaded row as failed", () => {
		expect(isFailedRow({ fileId: 1, error: "" }, true)).toBe(false);
	});
});

describe("failedFirst", () => {
	it("moves failed rows to the top and keeps the upload order in both groups", () => {
		const files = [
			{ uniqueId: "a", fileId: 1 },
			{ uniqueId: "b", error: "Quota exceeded" },
			{ uniqueId: "c", fileId: 3 },
			{ uniqueId: "d", error: "Too many requests" },
			{ uniqueId: "e", fileId: 5 },
		];

		const { items, failedKey } = failedFirst(files, false);

		expect(ids(items)).toEqual(["b", "d", "a", "c", "e"]);
		expect(failedKey).toBe("b,d");
	});

	it("returns the same list when nothing failed", () => {
		const files = [
			{ uniqueId: "a", fileId: 1 },
			{ uniqueId: "b" },
		];

		const { items, failedKey } = failedFirst(files, false);

		expect(items).toBe(files);
		expect(failedKey).toBe("");
	});

	it("moves rows left without a file id to the top once the upload ends", () => {
		const files = [
			{ uniqueId: "a", fileId: 1 },
			{ uniqueId: "b" },
		];

		expect(ids(failedFirst(files, false).items)).toEqual(["a", "b"]);
		expect(ids(failedFirst(files, true).items)).toEqual(["b", "a"]);
	});

	it("returns a retried row to its place once its error is cleared", () => {
		const files = [
			{ uniqueId: "a", fileId: 1 },
			{ uniqueId: "b", error: "Quota exceeded" },
			{ uniqueId: "c", fileId: 3 },
		];

		expect(ids(failedFirst(files, false).items)).toEqual(["b", "a", "c"]);

		files[1].error = "";

		expect(ids(failedFirst(files, false).items)).toEqual(["a", "b", "c"]);
	});
});
