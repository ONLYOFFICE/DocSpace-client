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

import { describe, expect, it, vi } from "vitest";

import { AvatarRole } from "@onlyoffice/apps-ui-kit/components/avatar";

import type { TTranslation } from "@docspace/shared/types";
import type { TPluginRow } from "SRC_DIR/helpers/plugins/rows";

vi.mock("@docspace/shared/constants/brands", () => ({
  getBrandName: (key: string) => `brand:${key}`,
}));

const {
  getAuthorAvatarRole,
  getAuthorName,
  getPluginImageUrl,
  getPluginRowDetails,
  getPluginRowNote,
  readHiddenColumns,
  saveHiddenColumns,
  getHomePageUrl,
  sortPluginRows,
} = await import("../utils");

const row = (
  name: string,
  title: string,
  author: string,
  createOn: string,
  system = false,
): TPluginRow =>
  ({
    key: name,
    name,
    title,
    system,
    createOn,
    createBy: { id: author, displayName: author },
  }) as unknown as TPluginRow;

const rows = [
  row("weather-now", "Погода сейчас", "Смирнова Анна", "2026-11-25T13:00:00Z"),
  row("exchange-rates", "Курсы валют", "test test user", "2026-11-25T12:00:00Z"),
  row("copy-item-id", "Копирование ID", "test test user", "2026-11-25T14:00:00Z"),
  row("editor-link", "Ссылка на редактор", "Иванов Борис", "2026-11-25T11:00:00Z"),
];

const names = (list: TPluginRow[]) => list.map((p) => p.name);

describe("getHomePageUrl", () => {
  it("keeps an http or https address and drops any other", () => {
    expect(getHomePageUrl("https://plugin.example.com/docs")).toBe(
      "https://plugin.example.com/docs",
    );
    expect(getHomePageUrl("http://plugin.example.com")).toBe(
      "http://plugin.example.com",
    );
    expect(getHomePageUrl("javascript:alert(1)")).toBeNull();
    expect(getHomePageUrl("data:text/html,x")).toBeNull();
    expect(getHomePageUrl("plugin.example.com")).toBeNull();
    expect(getHomePageUrl(undefined)).toBeNull();
  });
});

describe("sortPluginRows", () => {
  it("sorts by the plugin name in the interface language", () => {
    expect(
      names(sortPluginRows(rows, { sortBy: "name", descending: false }, "ru")),
    ).toEqual(["copy-item-id", "exchange-rates", "weather-now", "editor-link"]);
  });

  it("groups an author's plugins by name, authors in alphabetical order", () => {
    expect(
      names(sortPluginRows(rows, { sortBy: "author", descending: false }, "ru")),
    ).toEqual(["editor-link", "weather-now", "copy-item-id", "exchange-rates"]);
  });

  it("puts the newest change first when descending", () => {
    expect(
      names(sortPluginRows(rows, { sortBy: "modified", descending: true }, "ru")),
    ).toEqual(["copy-item-id", "weather-now", "exchange-rates", "editor-link"]);
  });

  it("sorts system plugins under the organization name", () => {
    const system = row("drawio", "draw.io", "admin", "2026-11-25T11:00:00Z", true);
    const zed = row("zed", "Zed", "zzz", "2026-11-25T11:00:00Z");

    expect(
      names(
        sortPluginRows([zed, system], { sortBy: "author", descending: false }, "en"),
      ),
    ).toEqual(["drawio", "zed"]);
  });

  it("puts workspace plugins before personal ones, each group by name", () => {
    const withOwner = (owner: TPluginRow["owner"], base: TPluginRow) =>
      ({ ...base, owner }) as TPluginRow;
    const list = [
      withOwner("member", rows[0]),
      withOwner("workspace", rows[1]),
      withOwner("me", rows[2]),
      withOwner("workspace", rows[3]),
    ];

    expect(
      names(sortPluginRows(list, { sortBy: "access", descending: false }, "ru")),
    ).toEqual(["exchange-rates", "editor-link", "copy-item-id", "weather-now"]);
    expect(
      names(sortPluginRows(list, { sortBy: "access", descending: true }, "ru")),
    ).toEqual(["weather-now", "copy-item-id", "editor-link", "exchange-rates"]);
  });

  it("leaves the list it was given untouched", () => {
    const copy = [...rows];
    sortPluginRows(rows, { sortBy: "name", descending: true }, "ru");

    expect(rows).toEqual(copy);
  });
});

describe("getAuthorAvatarRole", () => {
  it("marks the owner, admins and room admins, and nobody else", () => {
    expect(
      getAuthorAvatarRole({ createByType: "DocSpaceAdmin", createByIsOwner: true }),
    ).toBe(AvatarRole.owner);
    expect(
      getAuthorAvatarRole({ createByType: "DocSpaceAdmin", createByIsOwner: false }),
    ).toBe(AvatarRole.admin);
    expect(
      getAuthorAvatarRole({ createByType: "RoomAdmin", createByIsOwner: false }),
    ).toBe(AvatarRole.manager);
    expect(
      getAuthorAvatarRole({ createByType: "User", createByIsOwner: false }),
    ).toBe(AvatarRole.user);
    expect(
      getAuthorAvatarRole({ createByType: "Guest", createByIsOwner: false }),
    ).toBe(AvatarRole.user);
  });
});

describe("getAuthorName", () => {
  it("decodes the name the server sends HTML-encoded", () => {
    expect(
      getAuthorName({
        system: false,
        createBy: { displayName: "O&#39;Brien &amp; Co" },
      } as TPluginRow),
    ).toBe("O'Brien & Co");
  });

  it("names the organization as the author of a system plugin", () => {
    expect(getAuthorName({ system: true } as TPluginRow)).toBe(
      "brand:OrganizationName",
    );
  });
});

describe("getPluginRowDetails", () => {
  const t = ((key: string) => key) as unknown as TTranslation;

  it("joins the author, the access and the version, marking the user's own plugin", () => {
    const own = {
      owner: "me",
      system: false,
      createBy: { displayName: "Anna" },
      version: "1.0.0",
    } as TPluginRow;

    expect(getPluginRowDetails(t, own, true)).toBe(
      "Anna (Common:MeLabel) | WebPlugins:AccessPersonal | 1.0.0",
    );
    expect(getPluginRowDetails(t, { ...own, owner: "workspace" }, false)).toBe(
      "Anna | WebPlugins:AccessWorkspace | 1.0.0",
    );
  });

  it("leaves out an author that is not known", () => {
    expect(
      getPluginRowDetails(
        t,
        { owner: "workspace", version: "1.0.0" } as TPluginRow,
        false,
      ),
    ).toBe("WebPlugins:AccessWorkspace | 1.0.0");
  });
});

describe("hidden columns", () => {
  it("keeps only the columns that can be hidden", () => {
    saveHiddenColumns("columns", ["Version", "Description"]);
    localStorage.setItem(
      "broken",
      JSON.stringify(["Name", "State", "Version", 7]),
    );

    expect(readHiddenColumns("columns")).toEqual(["Description", "Version"]);
    expect(readHiddenColumns("broken")).toEqual(["Version"]);
  });

  it("hides only the description and the scopes until the columns are changed", () => {
    localStorage.setItem("garbage", "{not json");
    saveHiddenColumns("shown", []);

    expect(readHiddenColumns("missing")).toEqual(["Description", "Scopes"]);
    expect(readHiddenColumns("garbage")).toEqual(["Description", "Scopes"]);
    expect(readHiddenColumns("shown")).toEqual([]);
  });
});

describe("getPluginImageUrl", () => {
  const icon = { image: "logo.svg", url: "/plugins/p/plugin.js", version: "1.0.0" };

  it("points at the plugin's own icon", () => {
    expect(
      getPluginImageUrl({ ...icon, owner: "workspace" } as TPluginRow),
    ).toContain("/plugins/p/assets/logo.svg?hash=1.0.0");
  });

  it("asks for the icon with the hash of the script address, not the version", () => {
    expect(
      getPluginImageUrl({
        ...icon,
        url: "/plugins/p/plugin.js?hash=639000000000000000",
        owner: "workspace",
      } as TPluginRow),
    ).toContain("/plugins/p/assets/logo.svg?hash=639000000000000000");
  });

  it("asks nothing of a member's plugin, whose files only its owner may read", () => {
    expect(getPluginImageUrl({ ...icon, owner: "member" } as TPluginRow)).toBeNull();
  });
});

describe("getPluginRowNote", () => {
  const t = ((key: string, params?: Record<string, unknown>) =>
    params ? `${key} ${JSON.stringify(params)}` : key) as unknown as TTranslation;

  const shadowedBy = {
    name: "weather",
    nameLocale: "Weather",
    version: "2.0.0",
    enabled: true,
  } as TPluginRow["shadowedBy"];

  it("returns null when the row has no errors, shadow or pending reload", () => {
    expect(getPluginRowNote(t, { isNotLoaded: false })).toBeNull();
  });

  it("prioritizes loadError > initError > shadowedBy > isNotLoaded", () => {
    const loadError = { kind: "no-default-export" } as const;
    const initError = { kind: "thrown", message: "boom" } as const;

    expect(
      getPluginRowNote(t, {
        plugin: { loadError, initError } as TPluginRow["plugin"],
        shadowedBy,
        isNotLoaded: true,
      }),
    ).toEqual({
      kind: "load",
      title: "WebPlugins:PluginLoadFailed",
      text: "WebPlugins:PluginNoDefaultExport",
    });

    expect(
      getPluginRowNote(t, {
        plugin: { initError } as TPluginRow["plugin"],
        shadowedBy,
        isNotLoaded: true,
      }),
    ).toEqual({
      kind: "init",
      title: "WebPlugins:PluginInitFailed",
      text: "boom",
    });

    expect(
      getPluginRowNote(t, {
        shadowedBy,
        isNotLoaded: true,
      }),
    ).toEqual({
      kind: "shadowed",
      title: "WebPlugins:PluginNotInUse",
      text: 'WebPlugins:PersonalPluginShadowed {"pluginName":"Weather","version":"2.0.0"}',
    });

    expect(
      getPluginRowNote(t, {
        isNotLoaded: true,
      }),
    ).toEqual({
      kind: "notLoaded",
      title: "WebPlugins:PluginNotLoaded",
      text: "WebPlugins:PersonalPluginNotLoaded",
    });
  });
});
