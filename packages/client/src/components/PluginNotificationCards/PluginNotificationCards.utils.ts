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

import type { KeyboardEvent } from "react";

import { ButtonKeys } from "@docspace/shared/enums";

const MAX_TIMER_MS = 2 ** 31 - 1;
const CARDS_HEIGHT = "--plugin-cards-height";

export const MAX_VISIBLE_CARDS = 3;
export const MAX_CARD_BUTTONS = 2;

/** A timer of the browser fires at once for a longer delay, `Infinity` included. */
export const getCardTimeout = (timeout = 0) =>
  timeout > 0 && timeout <= MAX_TIMER_MS ? timeout : undefined;

/** Keeps the autorepeat of a held Enter from the page: the answered card is gone and no longer stops it. */
export const stopEnterRepeat = (e: KeyboardEvent) => {
  if (e.key !== ButtonKeys.enter) return;

  const held = new AbortController();

  const onKeyDown = (down: globalThis.KeyboardEvent) => {
    if (!down.repeat) {
      held.abort();
      return;
    }

    down.preventDefault();
    down.stopPropagation();
  };

  window.addEventListener("keydown", onKeyDown, {
    capture: true,
    signal: held.signal,
  });
};

/** A ref that publishes the height of the cards, so that the toasts go under them. */
export const publishCardsHeight = (element: HTMLElement | null) => {
  if (!element) return undefined;

  const root = document.documentElement;
  const observer = new ResizeObserver(() =>
    root.style.setProperty(CARDS_HEIGHT, `${element.offsetHeight}px`),
  );

  observer.observe(element);

  return () => {
    observer.disconnect();
    root.style.removeProperty(CARDS_HEIGHT);
  };
};
