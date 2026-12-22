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

import type {
  TAPIPlugin,
  TMemberPlugin,
} from "@docspace/shared/api/plugins/types";

import { PluginScopes } from "SRC_DIR/helpers/plugins/enums";
import type { TPlugin } from "SRC_DIR/helpers/plugins/types";
import {
  canDeletePluginRow,
  canTogglePluginRow,
  getPluginRows,
  hasPluginRowSettings,
  isPluginRowChecked,
  type TPluginRowsSource,
} from "SRC_DIR/helpers/plugins/rows";

const ME = "me-id";

const loaded = (name: string, extra: Partial<TPlugin> = {}) =>
  ({
    name,
    pluginName: name,
    nameLocale: `${name} title`,
    descriptionLocale: `${name} description`,
    enabled: true,
    compatible: true,
    scopes: [PluginScopes.ContextMenu],
    createBy: { id: ME },
    ...extra,
  }) as TPlugin;

const api = (name: string, extra: Partial<TAPIPlugin> = {}) =>
  ({
    name,
    pluginName: name,
    nameLocale: { en: `${name} title` },
    description: `${name} description`,
    enabled: true,
    personal: true,
    createBy: { id: ME },
    ...extra,
  }) as TAPIPlugin;

const member = (name: string, userId: string) =>
  ({
    ...api(name, { createBy: { id: userId } as TAPIPlugin["createBy"] }),
    createByType: "User",
    createByIsOwner: false,
  }) as TMemberPlugin;

const source = (extra: Partial<TPluginRowsSource>): TPluginRowsSource => ({
  loaded: [],
  withWorkspace: true,
  own: [],
  members: [],
  reloadRequired: [],
  userId: ME,
  language: "en",
  isCompatible: () => true,
  ...extra,
});

const admin = { isAdmin: true, canDeleteWorkspace: true, canDeleteSystem: false };
const user = { isAdmin: false, canDeleteWorkspace: true, canDeleteSystem: false };

describe("getPluginRows", () => {
  it("lists workspace plugins, then the caller's own, then other members'", () => {
    const own = loaded("mine", { personal: true });

    const rows = getPluginRows(
      source({
        loaded: [loaded("drawio", { system: true }), own],
        own: [api("mine")],
        members: [member("theirs", "other-id")],
      }),
    );

    expect(rows.map((row) => [row.key, row.owner])).toEqual([
      ["workspace:drawio", "workspace"],
      ["me:mine", "me"],
      ["member:other-id:theirs", "member"],
    ]);
    expect(rows[1].plugin).toBe(own);
  });

  it("lists the scopes of a loaded plugin and of one read from the API", () => {
    const rows = getPluginRows(
      source({
        loaded: [loaded("drawio", { scopes: [PluginScopes.ContextMenu, PluginScopes.Settings] })],
        members: [
          { ...member("theirs", "other-id"), scopes: "ContextMenu, InfoPanel" },
        ],
      }),
    );

    expect(rows.map((row) => row.scopes)).toEqual([
      [PluginScopes.ContextMenu, PluginScopes.Settings],
      ["ContextMenu", "InfoPanel"],
    ]);
  });

  it("leaves out the empty date the server sends for a plugin never uploaded, as a system one", () => {
    const uploadedOn = new Date("2026-11-24T10:12:00Z");

    const rows = getPluginRows(
      source({
        loaded: [
          loaded("drawio", { system: true, createOn: new Date("0001-01-01T00:00:00") }),
          loaded("uploaded", { createOn: uploadedOn }),
        ],
        members: [
          { ...member("theirs", "other-id"), createOn: new Date("0001-01-01T00:00:00") },
        ],
      }),
    );

    expect(rows.map((row) => row.createOn)).toEqual([undefined, uploadedOn, undefined]);
  });

  it("leaves the caller's own plugins out of the members' list", () => {
    const rows = getPluginRows(
      source({ own: [api("mine")], members: [member("mine", ME)] }),
    );

    expect(rows.map((row) => row.key)).toEqual(["me:mine"]);
  });

  it("marks an own plugin hidden by a workspace plugin of the same name", () => {
    const workspace = loaded("hello", { version: "1.1.0" });

    const [, row] = getPluginRows(
      source({ loaded: [workspace], own: [api("hello")] }),
    );

    expect(row.shadowedBy).toBe(workspace);
    expect(row.isNotLoaded).toBe(false);
    expect(row.title).toBe("hello title");
  });

  it("marks an own plugin that waits for a page reload", () => {
    const [waiting, unloaded] = getPluginRows(
      source({
        loaded: [loaded("csp", { personal: true })],
        own: [api("csp"), api("later")],
        reloadRequired: ["csp"],
      }),
    );

    expect(waiting.isNotLoaded).toBe(true);
    expect(unloaded.isNotLoaded).toBe(true);
    expect(unloaded.plugin).toBeUndefined();
  });

  it("keeps a loaded own plugin the personal list has not returned yet", () => {
    const rows = getPluginRows(
      source({ loaded: [loaded("fresh", { personal: true })] }),
    );

    expect(rows.map((row) => row.key)).toEqual(["me:fresh"]);
  });

  it("takes the compatibility of an unloaded plugin from its manifest", () => {
    const [row] = getPluginRows(
      source({
        members: [member("old", "other-id")],
        isCompatible: () => false,
      }),
    );

    expect(row.compatible).toBe(false);
  });
});

describe("row rights", () => {
  const [workspace, system, withSettings, own, theirs] = getPluginRows(
    source({
      loaded: [
        loaded("drawio", { scopes: [PluginScopes.Settings] }),
        loaded("markdown", { system: true }),
        loaded("mine", { personal: true, scopes: [PluginScopes.Settings] }),
        loaded("plain", { personal: true }),
      ],
      own: [api("mine"), api("plain")],
      members: [member("theirs", "other-id")],
    }),
  );

  it("lets only an administrator switch, set up and delete workspace plugins", () => {
    expect(canTogglePluginRow(workspace, admin)).toBe(true);
    expect(canTogglePluginRow(workspace, user)).toBe(false);
    expect(hasPluginRowSettings(workspace, admin)).toBe(true);
    expect(hasPluginRowSettings(workspace, user)).toBe(false);
    expect(canDeletePluginRow(workspace, admin)).toBe(true);
    expect(canDeletePluginRow(workspace, user)).toBe(false);
  });

  it("keeps a system plugin unless the installation allows deleting it", () => {
    expect(canDeletePluginRow(system, admin)).toBe(false);
    expect(
      canDeletePluginRow(system, { ...admin, canDeleteSystem: true }),
    ).toBe(true);
  });

  it("lets the caller manage their own plugin", () => {
    expect(own.key).toBe("me:plain");
    expect(canTogglePluginRow(own, user)).toBe(true);
    expect(canDeletePluginRow(own, user)).toBe(true);
  });

  it("offers settings only to a plugin that declares them", () => {
    expect(hasPluginRowSettings(withSettings, user)).toBe(true);
    expect(hasPluginRowSettings(own, user)).toBe(false);
  });

  it("offers no settings while the plugin is off, since its settings do not run then", () => {
    expect(
      hasPluginRowSettings({ ...withSettings, enabled: false }, user),
    ).toBe(false);
  });

  it("gives another member's plugin no settings", () => {
    expect(theirs.owner).toBe("member");
    expect(hasPluginRowSettings(theirs, admin)).toBe(false);
    expect(canTogglePluginRow(theirs, admin)).toBe(true);
    expect(canDeletePluginRow(theirs, admin)).toBe(true);
  });
});

describe("the rows of a member who is not an administrator", () => {
  it("leave out the workspace plugins and keep the member's own, shadowing included", () => {
    const rows = getPluginRows(
      source({
        withWorkspace: false,
        loaded: [loaded("drawio"), loaded("hello")],
        own: [api("hello"), api("notes")],
      }),
    );

    expect(rows.map((row) => [row.owner, row.name])).toEqual([
      ["me", "hello"],
      ["me", "notes"],
    ]);
    expect(rows[0].shadowedBy?.nameLocale).toBe("hello title");
  });
});

describe("a shadowed own plugin", () => {
  const [, row] = getPluginRows(
    source({ loaded: [loaded("hello")], own: [api("hello")] }),
  );

  it("is shown off, cannot be switched or set up, and can be deleted", () => {
    expect(isPluginRowChecked(row)).toBe(false);
    expect(canTogglePluginRow(row, admin)).toBe(false);
    expect(hasPluginRowSettings(row, admin)).toBe(false);
    expect(canDeletePluginRow(row, admin)).toBe(true);
  });
});

describe("a member's plugin shadowed by a workspace plugin", () => {
  const [, row] = getPluginRows(
    source({
      loaded: [loaded("hello")],
      members: [member("hello", "other-id")],
    }),
  );

  it("is shown off and cannot be switched, but the administrator can delete it", () => {
    expect(row.owner).toBe("member");
    expect(isPluginRowChecked(row)).toBe(false);
    expect(canTogglePluginRow(row, admin)).toBe(false);
    expect(canDeletePluginRow(row, admin)).toBe(true);
  });
});

describe("a plugin that failed to load", () => {
  const [row] = getPluginRows(
    source({
      loaded: [
        loaded("broken", {
          enabled: false,
          loadError: { kind: "thrown", message: "boom" },
        }),
      ],
    }),
  );

  it("cannot be switched on or set up", () => {
    expect(canTogglePluginRow(row, admin)).toBe(false);
    expect(hasPluginRowSettings(row, admin)).toBe(false);
  });
});
