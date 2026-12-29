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

import type { ReactElement } from "react";
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { TFile, TFolder } from "@docspace/shared/api/files/types";

import type { IFilesSelectorItemClient } from "SRC_DIR/helpers/plugins/types";

import usePluginSections from "../usePluginSections";

const getItems = vi.fn<IFilesSelectorItemClient["getItems"]>();
const onCopy = vi.fn<IFilesSelectorItemClient["onCopy"]>();
const onCreateFolder =
  vi.fn<NonNullable<IFilesSelectorItemClient["onCreateFolder"]>>();
const dispatchMessage = vi.fn();
const onCopied = vi.fn();

const FILE = { id: 1, fileExst: ".docx" } as TFile;
const FOLDER = { id: 2, parentId: 5 } as TFolder;

const Q1 = {
  folderId: "q1",
  folderTitle: "Q1",
  files: [],
  fileName: "",
  isChecked: false,
};

const crm = (
  extra: Partial<IFilesSelectorItemClient> = {},
): IFilesSelectorItemClient => ({
  key: "deals",
  label: "CRM",
  icon: "crm.svg",
  pluginName: "crm",
  getItems,
  onCopy,
  ...extra,
});

const renderSections = (items?: IFilesSelectorItemClient[]) =>
  renderHook(() =>
    usePluginSections({
      items,
      selection: [FILE, FOLDER],
      getPluginIconUrl: (pluginName, icon) => `/${pluginName}/${icon}`,
      dispatchMessage,
      onCopied,
    }),
  );

describe("usePluginSections", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("gives no sections where the portal passes no items", () => {
    expect(renderSections().result.current).toEqual([]);
  });

  it("draws an SVG icon inline, so it takes the portal's color, and any other as a picture", () => {
    const { result } = renderSections([crm(), crm({ icon: "crm.png" })]);

    const [svg, png] = result.current.map(
      ({ icon }) => icon as ReactElement<{ src: string }>,
    );

    expect(svg.type).not.toBe("img");
    expect(svg.props.src).toBe("/crm/crm.svg");
    expect(png.type).toBe("img");
    expect(png.props.src).toBe("/crm/crm.png");
  });

  it("passes the request to the plugin and its page to the selector", async () => {
    getItems.mockResolvedValue({
      items: [
        { id: "q1", label: "Q1", isDisabled: true },
        { id: 7, label: "Price.xlsx", itemType: "file", icon: "price.svg" },
      ],
      hasNextPage: true,
      isSubmitDisabled: true,
      isCreateFolderDisabled: true,
    });
    const { result } = renderSections([crm()]);
    const request = { folderId: "deals", search: "q", startIndex: 10 };

    const page = await result.current[0].getItems(request);

    expect(getItems).toHaveBeenCalledWith(request);
    expect(page).toEqual({
      items: [
        { id: "q1", label: "Q1", isFile: false, isDisabled: true },
        {
          id: 7,
          label: "Price.xlsx",
          isFile: true,
          icon: "/crm/price.svg",
        },
      ],
      hasNextPage: true,
      isSubmitDisabled: true,
      isCreateDisabled: true,
    });
  });

  it("offers a new folder only when the plugin can create one", async () => {
    onCreateFolder.mockResolvedValue({ id: "new", label: "Q2" });
    const { result } = renderSections([crm(), crm({ onCreateFolder })]);
    const [without, withCreate] = result.current;

    const folder = await withCreate.createFolder?.({
      folderId: "deals",
      title: "Q2",
    });

    expect(without.createFolder).toBeUndefined();
    expect(onCreateFolder).toHaveBeenCalledWith({
      folderId: "deals",
      label: "Q2",
    });
    expect(folder).toMatchObject({ id: "new", label: "Q2", isFile: false });
  });

  it("gives the plugin the files and folders to copy, then closes the window and shows its message", async () => {
    const message = { actions: [] };
    onCopy.mockResolvedValue(message);
    const { result } = renderSections([crm()]);

    await result.current[0].onSubmit(Q1);

    expect(onCopy).toHaveBeenCalledWith({
      items: [
        { id: 1, itemType: "file" },
        { id: 2, itemType: "folder" },
      ],
      folderId: "q1",
      folderTitle: "Q1",
    });
    expect(onCopied).toHaveBeenCalledOnce();
    expect(dispatchMessage).toHaveBeenCalledWith({
      message,
      pluginName: "crm",
    });
  });

  it("calls the plugin's methods on its own item", async () => {
    const calls: unknown[] = [];
    const item = crm({
      async getItems() {
        calls.push(this);
        return { items: [] };
      },
      async onCreateFolder() {
        calls.push(this);
        return { id: "new", label: "Q2" };
      },
      async onCopy() {
        calls.push(this);
        return { actions: [] };
      },
    });
    const [section] = renderSections([item]).result.current;

    await section.getItems({ search: "", startIndex: 0 });
    await section.createFolder?.({ title: "Q2" });
    await section.onSubmit(Q1);

    expect(calls).toEqual([item, item, item]);
  });

  it("keeps the window when the plugin fails to copy", async () => {
    onCopy.mockRejectedValue(new Error("This deal is closed"));
    const { result } = renderSections([crm()]);

    await expect(
      result.current[0].onSubmit(Q1),
    ).rejects.toThrow("This deal is closed");

    expect(onCopied).not.toHaveBeenCalled();
    expect(dispatchMessage).not.toHaveBeenCalled();
  });

  it("shows the message but closes nothing when the user left the window while copying", async () => {
    let finish = (_: object) => {};
    onCopy.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }) as ReturnType<typeof onCopy>,
    );
    const { result, unmount } = renderSections([crm()]);

    const copying = result.current[0].onSubmit(Q1);
    unmount();
    finish({ actions: [] });
    await copying;

    expect(onCopied).not.toHaveBeenCalled();
    expect(dispatchMessage).toHaveBeenCalledOnce();
  });
});
