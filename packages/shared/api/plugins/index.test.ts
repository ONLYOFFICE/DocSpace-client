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

import { describe, it, expect, vi, beforeEach } from "vitest";

import type { TSdkRequestOptions } from "../sdk";
import { describeRequest } from "../__tests__/describeRequest";

const request = vi.fn(async (_options: TSdkRequestOptions) => ({}));

vi.mock("../client", () => ({
  request: (options: TSdkRequestOptions) => request(options),
}));

import {
  addPlugin,
  deleteMemberPlugin,
  deletePlugin,
  getMembersPlugins,
  getPersonalPlugins,
  getPlugin,
  MEMBERS_PLUGINS_MAX_PAGES,
  getPlugins,
  updateMemberPlugin,
  updatePlugin,
} from ".";

const urlOf = () => request.mock.calls.at(-1)?.[0].url;
const sent = () => request.mock.calls.map((args) => describeRequest(args));

describe("plugins API", () => {
  beforeEach(() => {
    request.mockClear();
  });

  it("asks for the workspace list or the caller's own", async () => {
    await getPlugins(null);
    expect(urlOf()).toBe("/settings/webplugins");

    await getPlugins(true);
    expect(urlOf()).toBe("/settings/webplugins?enabled=true");

    await getPersonalPlugins();
    expect(urlOf()).toBe("/settings/webplugins?personal=true");
  });

  it("asks for one plugin", async () => {
    await getPlugin("hello");
    expect(sent()).toEqual([{ route: "GET /settings/webplugins/hello" }]);
  });

  it("uploads the file as it was given", async () => {
    const data = new FormData();
    data.append("file", "content");

    await addPlugin(data);
    expect(request.mock.calls[0][0].data).toBe(data);
    expect(sent()[0]).toEqual({
      route: "POST /settings/webplugins",
      body: ["file=content"],
    });
  });

  it("sends the state and the settings of a plugin together", async () => {
    await updatePlugin("hello", true, '{"a":1}');
    await updatePlugin("hello", false);

    expect(sent()).toEqual([
      {
        route: "PUT /settings/webplugins/hello",
        body: { enabled: true, settings: '{"a":1}' },
      },
      {
        route: "PUT /settings/webplugins/hello",
        body: { enabled: false, settings: "" },
      },
    ]);
  });

  it("uploads for the workspace or for the caller alone", async () => {
    await addPlugin(new FormData());
    expect(urlOf()).toBe("/settings/webplugins");

    await addPlugin(new FormData(), true);
    expect(urlOf()).toBe("/settings/webplugins?personal=true");
  });

  it("switches a workspace plugin or the caller's own", async () => {
    await updatePlugin("hello", true, "");
    expect(urlOf()).toBe("/settings/webplugins/hello");

    await updatePlugin("hello", true, "", true);
    expect(urlOf()).toBe("/settings/webplugins/hello?personal=true");
  });

  it("deletes a workspace plugin or the caller's own", async () => {
    await deletePlugin("hello");
    expect(urlOf()).toBe("/settings/webplugins/hello");

    await deletePlugin("hello", true);
    expect(urlOf()).toBe("/settings/webplugins/hello?personal=true");
  });

  it("reads the plugins of members page by page until the total", async () => {
    request
      .mockResolvedValueOnce({ items: [{ name: "a" }, { name: "b" }], total: 3 })
      .mockResolvedValueOnce({ items: [{ name: "c" }], total: 3 });

    const plugins = await getMembersPlugins();

    expect(plugins.map((p) => p.name)).toEqual(["a", "b", "c"]);
    expect(sent()).toEqual([
      {
        route: "GET /settings/personalwebplugins/plugins",
        query: ["count=100", "startIndex=0"],
      },
      {
        route: "GET /settings/personalwebplugins/plugins",
        query: ["count=100", "startIndex=2"],
      },
    ]);
  });

  it("lists a plugin once when an insert between pages repeats it", async () => {
    request
      .mockResolvedValueOnce({
        items: [
          { name: "a", createBy: { id: "u1" } },
          { name: "b", createBy: { id: "u1" } },
        ],
        total: 4,
      })
      .mockResolvedValueOnce({
        items: [
          { name: "b", createBy: { id: "u1" } },
          { name: "c", createBy: { id: "u1" } },
        ],
        total: 4,
      });

    const plugins = await getMembersPlugins();

    expect(plugins.map((p) => p.name)).toEqual(["a", "b", "c"]);
  });

  it("stops at an empty page when plugins of members were deleted meanwhile", async () => {
    request
      .mockResolvedValueOnce({ items: [{ name: "a" }], total: 5 })
      .mockResolvedValueOnce({ items: [], total: 1 });

    const plugins = await getMembersPlugins();

    expect(plugins.map((p) => p.name)).toEqual(["a"]);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("stops after the last page it allows when the total keeps growing", async () => {
    let next = 0;
    request.mockImplementation(async () => {
      next += 1;
      return { items: [{ name: `p${next}`, createBy: { id: "u1" } }], total: next + 1 };
    });

    const plugins = await getMembersPlugins();

    expect(request).toHaveBeenCalledTimes(MEMBERS_PLUGINS_MAX_PAGES);
    expect(plugins).toHaveLength(MEMBERS_PLUGINS_MAX_PAGES);
    request.mockReset();
    request.mockImplementation(async () => ({}));
  });

  it("switches and deletes the plugins of members", async () => {
    await updateMemberPlugin("u1", "hello", false);
    await deleteMemberPlugin("u1", "hello");

    expect(sent()).toEqual([
      {
        route: "PUT /settings/personalwebplugins/plugins/u1/hello",
        body: { enabled: false },
      },
      { route: "DELETE /settings/personalwebplugins/plugins/u1/hello" },
    ]);
  });

  it("reports a refused delete to the caller", async () => {
    request.mockRejectedValueOnce(new Error("Access denied"));

    await expect(deletePlugin("hello", true)).rejects.toThrow("Access denied");
  });
});
