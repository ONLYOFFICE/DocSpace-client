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

import { getPrivateLinkPagePath, isPrivateLinkPage } from "./privateLinkPage";

describe("Link of a private item", () => {
  it("is sent to the page of a visitor with its key", () => {
    expect(getPrivateLinkPagePath("a/b+c")).toBe("/share/encrypted?key=a%2Fb%2Bc");
  });

  it("keeps the folder the link names", () => {
    expect(getPrivateLinkPagePath("k", 7)).toBe("/share/encrypted?key=k&folder=7");
    expect(getPrivateLinkPagePath("k", null)).toBe("/share/encrypted?key=k");
  });
});

describe("The page of a visitor is one page with and without a closing slash", () => {
  it("Address with a closing slash", () => {
    expect(isPrivateLinkPage("/share/encrypted")).toBe(true);
    expect(isPrivateLinkPage("/share/encrypted/")).toBe(true);
  });

  it("Former address in another letter case", () => {
    expect(isPrivateLinkPage("/share/private")).toBe(true);
    expect(isPrivateLinkPage("/share/private/")).toBe(true);
    expect(isPrivateLinkPage("/Share/Private")).toBe(false);
    expect(isPrivateLinkPage("/share/Encrypted")).toBe(false);
  });

  it("Another path that begins the same", () => {
    expect(isPrivateLinkPage("/share/private-rooms")).toBe(false);
    expect(isPrivateLinkPage("/share/encrypted-rooms")).toBe(false);
    expect(isPrivateLinkPage("/share/encrypted/7")).toBe(false);
    expect(isPrivateLinkPage("/share/private/7")).toBe(false);
    expect(isPrivateLinkPage("/share/preview/9")).toBe(false);
  });
});
