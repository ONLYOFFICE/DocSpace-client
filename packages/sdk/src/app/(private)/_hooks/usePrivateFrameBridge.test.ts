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

import { sectionFromPathname, withoutSearchText } from "./usePrivateFrameBridge";

describe("usePrivateFrameBridge / sectionFromPathname", () => {
  it("maps the archive route to 'archive'", () => {
    expect(sectionFromPathname("/encrypted-rooms/archive")).toBe("archive");
    expect(sectionFromPathname("/encrypted-rooms/archive?foo=bar")).toBe("archive");
  });

  it("maps the rooms list to 'rooms'", () => {
    expect(sectionFromPathname("/encrypted-rooms")).toBe("rooms");
  });

  it("maps a room-files sub-route to 'rooms' (still under the active section)", () => {
    expect(sectionFromPathname("/encrypted-rooms/12345")).toBe("rooms");
    expect(sectionFromPathname("/encrypted-rooms/12345?folder=678")).toBe("rooms");
  });

  it("falls back to 'rooms' for unexpected paths", () => {
    expect(sectionFromPathname("")).toBe("rooms");
    expect(sectionFromPathname("/something-else")).toBe("rooms");
  });

  it("treats the /encrypted-rooms/archive prefix as the archive section", () => {
    expect(sectionFromPathname("/encrypted-rooms/archived-room")).toBe("archive");
  });
});

describe("usePrivateFrameBridge / withoutSearchText", () => {
  it("Open location from the history: the host message carries no search text", () => {
    expect(
      withoutSearchText("?folder=7002&search=Quarterly%20report&privateRooms=true"),
    ).toBe("?folder=7002&privateRooms=true");
    expect(withoutSearchText("?search=Quarterly")).toBe("");
  });

  it("Navigation after a search of the private rooms list", () => {
    expect(
      withoutSearchText(
        "?filterValue=Board%20plans&sortBy=Title&searchArea=PrivateRooms&privateRooms=true",
      ),
    ).toBe("?sortBy=Title&searchArea=PrivateRooms&privateRooms=true");
    expect(withoutSearchText("?filterValue=Board&search=Q1")).toBe("");
  });

  it("passes a query without a search text through unchanged", () => {
    expect(withoutSearchText("?folder=7002&privateRooms=true")).toBe(
      "?folder=7002&privateRooms=true",
    );
    expect(withoutSearchText("")).toBe("");
  });
});
