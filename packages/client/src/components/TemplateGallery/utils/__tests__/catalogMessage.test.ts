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

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getCatalogOrigin, parseCatalogMessage } from "../catalogMessage";

const ORIGIN = "https://templates.onlyoffice.com";

let frame: Window;
let otherFrame: Window;

const createFrameWindow = () => {
  const iframe = document.createElement("iframe");
  document.body.appendChild(iframe);
  const { contentWindow } = iframe;
  if (!contentWindow) throw new Error("jsdom gave the iframe no window");
  return contentWindow;
};

const pick = (data: Record<string, unknown>) => ({
  type: "openTemplate",
  url: "https://static-oforms.onlyoffice.com/files/en/docx/123.docx?v=1",
  name: "Invoice.docx",
  id: 123,
  ext: "docx",
  ...data,
});

beforeEach(() => {
  frame = createFrameWindow();
  otherFrame = createFrameWindow();
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("getCatalogOrigin", () => {
  it("takes the origin of the gallery address", () => {
    expect(getCatalogOrigin("https://templates.onlyoffice.com/")).toBe(ORIGIN);
  });

  it("gives no origin for an address that is not a url", () => {
    expect(getCatalogOrigin("")).toBeNull();
  });
});

describe("parseCatalogMessage", () => {
  it("reads a template pick", () => {
    expect(
      parseCatalogMessage(
        { origin: ORIGIN, source: frame, data: pick({}) },
        ORIGIN,
        frame,
      ),
    ).toEqual({
      type: "openTemplate",
      template: { id: 123, title: "Invoice", ext: "docx" },
    });
  });

  it("reads ready", () => {
    expect(
      parseCatalogMessage(
        { origin: ORIGIN, source: frame, data: { type: "ready" } },
        ORIGIN,
        frame,
      ),
    ).toEqual({ type: "ready" });
  });

  it("Message from another origin", () => {
    expect(
      parseCatalogMessage(
        { origin: "https://evil.example", source: frame, data: pick({}) },
        ORIGIN,
        frame,
      ),
    ).toBeNull();
  });

  it("ignores a message from another frame of the gallery origin", () => {
    expect(
      parseCatalogMessage(
        { origin: ORIGIN, source: otherFrame, data: pick({}) },
        ORIGIN,
        frame,
      ),
    ).toBeNull();
  });

  it("ignores everything without a known gallery origin or frame", () => {
    const event = { origin: ORIGIN, source: frame, data: pick({}) };

    expect(parseCatalogMessage(event, null, frame)).toBeNull();
    expect(parseCatalogMessage(event, ORIGIN, null)).toBeNull();
  });

  it.each([
    ["no id", { id: undefined }],
    ["a string id", { id: "123" }],
    ["a zero id", { id: 0 }],
    ["a fractional id", { id: 1.5 }],
    ["no ext", { ext: undefined }],
    ["an unknown ext", { ext: "docxf" }],
    ["no name", { name: undefined }],
    ["a name of the extension only", { name: ".docx" }],
  ])("ignores a pick with %s", (_, data) => {
    expect(
      parseCatalogMessage(
        { origin: ORIGIN, source: frame, data: pick(data) },
        ORIGIN,
        frame,
      ),
    ).toBeNull();
  });

  it("ignores an unknown type and data that is not an object", () => {
    expect(
      parseCatalogMessage(
        { origin: ORIGIN, source: frame, data: { type: "theme" } },
        ORIGIN,
        frame,
      ),
    ).toBeNull();
    expect(
      parseCatalogMessage(
        { origin: ORIGIN, source: frame, data: "ready" },
        ORIGIN,
        frame,
      ),
    ).toBeNull();
  });

  it("keeps a title whose name lacks the extension", () => {
    expect(
      parseCatalogMessage(
        {
          origin: ORIGIN,
          source: frame,
          data: pick({ name: "Lease agreement", ext: "pdf" }),
        },
        ORIGIN,
        frame,
      ),
    ).toEqual({
      type: "openTemplate",
      template: { id: 123, title: "Lease agreement", ext: "pdf" },
    });
  });
});
