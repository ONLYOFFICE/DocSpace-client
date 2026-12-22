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


import { afterEach, describe, expect, it } from "vitest";

import { changesStylesheets } from "../usePluginTheme";

const recordsOf = (change: () => void) => {
  const observer = new MutationObserver(() => {});

  observer.observe(document.head, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  change();

  const records = observer.takeRecords();

  observer.disconnect();

  return records;
};

const addStyle = (id = "") => {
  const style = document.createElement("style");

  style.id = id;
  style.textContent = ".dark { color: red; }";
  document.head.appendChild(style);

  return style;
};

describe("changesStylesheets", () => {
  afterEach(() => {
    document.head.innerHTML = "";
  });

  it("skips a change of the page title", () => {
    const title = document.createElement("title");
    document.head.appendChild(title);

    expect(
      recordsOf(() => {
        title.textContent = "Rooms";
      }).some(changesStylesheets),
    ).toBe(false);
  });

  it("skips a link that is not a stylesheet", () => {
    const link = document.createElement("link");
    link.rel = "modulepreload";

    expect(
      recordsOf(() => document.head.appendChild(link)).some(changesStylesheets),
    ).toBe(false);
  });

  it("reports a stylesheet added or removed", () => {
    const link = document.createElement("link");
    link.rel = "stylesheet";

    expect(
      recordsOf(() => document.head.appendChild(link)).some(changesStylesheets),
    ).toBe(true);
    expect(recordsOf(() => addStyle().remove()).some(changesStylesheets)).toBe(
      true,
    );
  });

  it("reports a new text of a stylesheet", () => {
    const style = addStyle();

    expect(
      recordsOf(() => {
        style.textContent = ".dark { color: blue; }";
      }).some(changesStylesheets),
    ).toBe(true);
    expect(
      recordsOf(() => {
        (style.firstChild as Text).data = ".dark { color: green; }";
      }).some(changesStylesheets),
    ).toBe(true);
  });

  it("skips the palette style of the plugin theme", () => {
    const own = addStyle("plugin-theme-palette");
    addStyle();

    expect(
      recordsOf(() => {
        own.textContent = ".dark { color: blue; }";
        document.head.appendChild(own);
      }).some(changesStylesheets),
    ).toBe(false);
  });
});
