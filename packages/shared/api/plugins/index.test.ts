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

const request = vi.fn(async (_options: unknown) => ({}));

vi.mock("../client", () => ({
  request: (options: unknown) => request(options),
}));

// eslint-disable-next-line import/first
import {
  addPlugin,
  deleteMemberPlugin,
  deletePlugin,
  getMembersPlugins,
  getPersonalPlugins,
  getPlugins,
  updateMemberPlugin,
  updatePlugin,
} from ".";

const urlOf = () =>
  (request.mock.calls.at(-1)?.[0] as { url: string } | undefined)?.url;

describe("plugins API", () => {
  beforeEach(() => {
    request.mockClear();
  });

  it("asks for the workspace list or the caller's own", async () => {
    await getPlugins(null);
    expect(urlOf()).toBe("/settings/webplugins");

    await getPersonalPlugins();
    expect(urlOf()).toBe("/settings/webplugins?personal=true");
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

  it("reads, switches and deletes the plugins of members", async () => {
    await getMembersPlugins();
    expect(urlOf()).toBe("/settings/personalwebplugins/plugins");

    await updateMemberPlugin("u1", "hello", false);
    expect(request).toHaveBeenLastCalledWith({
      method: "PUT",
      url: "/settings/personalwebplugins/plugins/u1/hello",
      data: { enabled: false },
    });

    await deleteMemberPlugin("u1", "hello");
    expect(request).toHaveBeenLastCalledWith({
      method: "DELETE",
      url: "/settings/personalwebplugins/plugins/u1/hello",
    });
  });

  it("reports a refused delete to the caller", async () => {
    request.mockRejectedValueOnce(new Error("Access denied"));

    await expect(deletePlugin("hello", true)).rejects.toThrow("Access denied");
  });
});
