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
import { strToU8, zipSync } from "fflate";

import { parsePluginManifest } from "../manifest";

const zip = (files: Record<string, string>) =>
  zipSync(
    Object.fromEntries(
      Object.entries(files).map(([name, text]) => [name, strToU8(text)]),
    ),
  );

describe("parsePluginManifest", () => {
  it("reads the name and the version from config.json at the root", () => {
    expect(
      parsePluginManifest(
        zip({
          "config.json": JSON.stringify({ name: "invoice-parser", version: "0.3.2" }),
          "plugin.js": "export default {}",
        }),
      ),
    ).toEqual({ name: "invoice-parser", version: "0.3.2" });
  });

  it("reads the localized names and drops the ones that are not text", () => {
    expect(
      parsePluginManifest(
        zip({
          "config.json": JSON.stringify({
            name: "speech-to-text",
            version: "1.0.0",
            nameLocale: { en: "Speech to text", de: 5 },
          }),
        }),
      ),
    ).toEqual({
      name: "speech-to-text",
      version: "1.0.0",
      nameLocale: { en: "Speech to text" },
    });
  });

  it("keeps a manifest without a version", () => {
    expect(
      parsePluginManifest(zip({ "config.json": JSON.stringify({ name: "a" }) })),
    ).toEqual({ name: "a", version: "" });
  });

  it.each([
    ["no config.json at the root", zip({ "plugin/config.json": '{"name":"a"}' })],
    ["a config.json without a name", zip({ "config.json": '{"version":"1.0.0"}' })],
    ["a config.json that is not JSON", zip({ "config.json": "{" })],
    ["bytes that are not a zip", strToU8("dummy zip data")],
  ])("returns null for %s", (_, archive) => {
    expect(parsePluginManifest(archive)).toBeNull();
  });
});
