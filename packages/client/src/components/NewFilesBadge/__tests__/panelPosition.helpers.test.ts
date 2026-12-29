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

import { getPanelPlacement } from "../panelPosition.helpers";

const badgeAt = (left: number, top: number) => ({
  left,
  right: left + 24,
  top,
  bottom: top + 18,
  width: 24,
});

describe("getPanelPlacement", () => {
  it.each([
    [
      "right of the badge",
      { badge: badgeAt(191, 410), width: 1400, height: 1000 },
      { direction: "right", left: 219, top: 410, maxHeight: 500 },
    ],
    [
      "left of the badge near the right edge",
      { badge: badgeAt(530, 100), width: 630, height: 912 },
      { direction: "left", left: 126, top: 100, maxHeight: 500 },
    ],
    [
      "beside a low badge, lifted to fit",
      { badge: badgeAt(191, 700), width: 1400, height: 912 },
      { direction: "right", left: 219, top: 370, maxHeight: 500 },
    ],
    [
      "beside the badge in a low window, shortened",
      { badge: badgeAt(191, 100), width: 1400, height: 400 },
      { direction: "right", left: 219, top: 42, maxHeight: 316 },
    ],
    [
      "beside the badge, lifted off the window's bottom edge",
      { badge: badgeAt(191, 416), width: 1400, height: 912 },
      { direction: "right", left: 219, top: 370, maxHeight: 500 },
    ],
    [
      "under the badge of a narrow window",
      { badge: badgeAt(191, 187), width: 623, height: 855 },
      { direction: "center", left: 203, top: 209, maxHeight: 500 },
    ],
    [
      "above the badge of a narrow window",
      { badge: badgeAt(191, 600), width: 630, height: 700 },
      { direction: "center", left: 203, top: 96, maxHeight: 500 },
    ],
    [
      "under the badge, shortened to the larger space",
      { badge: badgeAt(191, 410), width: 630, height: 912 },
      { direction: "center", left: 203, top: 432, maxHeight: 438 },
    ],
    [
      "above the badge, shortened to the larger space",
      { badge: badgeAt(191, 500), width: 630, height: 912 },
      { direction: "center", left: 203, top: 42, maxHeight: 454 },
    ],
    [
      "over the badge of a window too low for either side",
      { badge: badgeAt(380, 140), width: 800, height: 390 },
      { direction: "center", left: 392, top: 42, maxHeight: 306 },
    ],
    [
      "under the badge, moved back from the right edge",
      { badge: badgeAt(300, 100), width: 630, height: 912 },
      { direction: "center", left: 222, top: 122, maxHeight: 500 },
    ],
  ])("puts the panel %s", (_, { badge, width, height }, expected) => {
    const { position, direction } = getPanelPlacement(badge, width, height);

    expect({ direction, ...position }).toEqual(expected);
  });
});
