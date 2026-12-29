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

import type { TPanelDirection, TPanelPosition } from "./NewFilesBadge.types";

export const PANEL_WIDTH = 400;

const PANEL_HEIGHT = 500;
const MIN_PANEL_HEIGHT = 200;
const MARGIN_BADGE = 4;
const MARGIN_WINDOW = 42;
const MARGIN_WINDOW_SIDE = 8;

type BadgeRect = Pick<DOMRect, "left" | "right" | "top" | "bottom" | "width">;

type PanelPlacement = {
  position: TPanelPosition;
  direction: TPanelDirection;
};

const getTallestHeight = (windowHeight: number) =>
  Math.min(PANEL_HEIGHT, windowHeight - 2 * MARGIN_WINDOW);

const placeBeside = (
  badge: BadgeRect,
  direction: "left" | "right",
  windowHeight: number,
): PanelPlacement => {
  const maxHeight = getTallestHeight(windowHeight);
  const isLevelWithBadge = windowHeight - badge.top >= maxHeight;

  return {
    direction,
    position: {
      left:
        direction === "right"
          ? badge.right + MARGIN_BADGE
          : badge.left - PANEL_WIDTH - MARGIN_BADGE,
      top: isLevelWithBadge
        ? badge.top
        : windowHeight - MARGIN_WINDOW - maxHeight,
      maxHeight,
    },
  };
};

const placeAboveOrBelow = (
  badge: BadgeRect,
  windowWidth: number,
  windowHeight: number,
): PanelPlacement => {
  const margins = MARGIN_BADGE + MARGIN_WINDOW;
  const spaceAbove = badge.top - margins;
  const spaceBelow = windowHeight - badge.bottom - margins;
  const isAbove = spaceAbove >= Math.min(PANEL_HEIGHT, spaceBelow);
  const maxHeight = Math.min(PANEL_HEIGHT, isAbove ? spaceAbove : spaceBelow);
  const tallestHeight = getTallestHeight(windowHeight);
  const left = Math.min(
    badge.left + badge.width / 2,
    windowWidth - PANEL_WIDTH - MARGIN_WINDOW_SIDE,
  );

  if (maxHeight < Math.min(MIN_PANEL_HEIGHT, tallestHeight))
    return {
      direction: "center",
      position: { left, top: MARGIN_WINDOW, maxHeight: tallestHeight },
    };

  return {
    direction: "center",
    position: {
      left,
      top: isAbove
        ? badge.top - MARGIN_BADGE - maxHeight
        : badge.bottom + MARGIN_BADGE,
      maxHeight,
    },
  };
};

export const getPanelPlacement = (
  badge: BadgeRect,
  windowWidth: number,
  windowHeight: number,
): PanelPlacement => {
  const neededWidth = PANEL_WIDTH + MARGIN_BADGE + MARGIN_WINDOW;

  if (windowWidth - badge.right >= neededWidth)
    return placeBeside(badge, "right", windowHeight);

  if (badge.left >= neededWidth)
    return placeBeside(badge, "left", windowHeight);

  return placeAboveOrBelow(badge, windowWidth, windowHeight);
};
