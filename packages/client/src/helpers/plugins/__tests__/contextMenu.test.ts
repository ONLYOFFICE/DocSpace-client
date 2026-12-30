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

import { getPluginGroupOptions, getPluginOptions } from "../contextMenu";
import type { IContextMenuItemClient } from "../types";

const item = (key: string, value: Partial<IContextMenuItemClient> = {}) =>
  ({
    key,
    label: key,
    icon: `${key}.svg`,
    pluginName: "calls",
    ...value,
  }) as IContextMenuItemClient;

const shown =
  (...keys: string[]) =>
  (key: string) =>
    keys.includes(key);

describe("getPluginOptions", () => {
  it("gives the shown items without the group actions", () => {
    const items = [
      item("call", { placement: "top" }),
      item("hidden"),
      item("call-all", { isGroupAction: true }),
    ];

    expect(getPluginOptions(items, shown("call", "call-all"), vi.fn())).toEqual([
      {
        key: "call",
        id: "call",
        label: "call",
        icon: "call.svg",
        placement: "top",
        onClick: expect.any(Function),
      },
    ]);
  });

  it("keeps the shown nested items and drops a submenu left without any", () => {
    const items = [
      item("chat", { items: [item("write"), item("mute")] }),
      item("meet", { items: [item("call")] }),
    ];

    const options = getPluginOptions(
      items,
      shown("chat", "write", "meet"),
      vi.fn(),
    );

    expect(options).toHaveLength(1);
    expect(options[0].key).toBe("chat");
    expect(options[0].items?.map(({ key }) => key)).toEqual(["write"]);
  });

  it("tells which item was clicked", () => {
    const onClick = vi.fn();
    const call = item("call");

    getPluginOptions([call], shown("call"), onClick)[0].onClick?.();

    expect(onClick).toHaveBeenCalledWith(call);
  });
});

describe("getPluginGroupOptions", () => {
  it("gives only the group actions, nested ones in the same row", () => {
    const callAll = item("call-all", { isGroupAction: true });
    const items = [
      item("call"),
      callAll,
      item("chat", {
        items: [
          item("write"),
          item("write-all", { isGroupAction: true }),
          item("hidden", { isGroupAction: true }),
        ],
      }),
    ];
    const onClick = vi.fn();

    const options = getPluginGroupOptions(
      items,
      shown("call", "call-all", "chat", "write", "write-all"),
      onClick,
    );

    expect(options.map(({ key }) => key)).toEqual(["call-all", "write-all"]);

    options[0].onClick?.();
    expect(onClick).toHaveBeenCalledWith(callAll);
  });
});
