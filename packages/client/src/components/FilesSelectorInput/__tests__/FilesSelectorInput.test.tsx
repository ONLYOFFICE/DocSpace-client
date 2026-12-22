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

import { act, render } from "@testing-library/react";
import { observable } from "mobx";
import { Provider } from "mobx-react";
import { describe, expect, it, vi } from "vitest";

import type { FilesSelectorInputProps } from "@docspace/shared/components/files-selector-input/FilesSelectorInput.types";

const captured = vi.hoisted(() => {
  const state: { props: FilesSelectorInputProps | null } = { props: null };
  return state;
});

vi.mock("@docspace/shared/components/files-selector-input", () => ({
  FilesSelectorInput: (props: FilesSelectorInputProps) => {
    captured.props = props;
    return null;
  },
}));

const { default: FilesSelectorInput } = await import("..");

const renderInput = (installed: Record<string, boolean>) => {
  const apps = observable(installed);
  const appsStore = { isInstalled: (id: string) => apps[id] ?? true };

  render(
    <Provider
      appsStore={appsStore}
      filesSelectorInput={{}}
      settingsStore={{}}
      filesSettingsStore={{ getIcon: vi.fn(), filesSettings: {} }}
      dialogsStore={{}}
    >
      <FilesSelectorInput isSelect />
    </Provider>,
  );

  return apps;
};

const sections = () => {
  const settings = captured.props?.filesSelectorSettings;
  return {
    withRoomsTreeFolder: settings?.withRoomsTreeFolder,
    withFormsTreeFolder: settings?.withFormsTreeFolder,
  };
};

describe("Folder picker of the settings pages follows the apps", () => {
  it.each([
    ["both apps on", true, true],
    ["Rooms off", false, true],
    ["Forms off", true, false],
    ["both apps off", false, false],
  ])("%s", (_name, rooms, forms) => {
    renderInput({ "ai-rooms": rooms, "ai-forms": forms });

    expect(sections()).toEqual({
      withRoomsTreeFolder: rooms,
      withFormsTreeFolder: forms,
    });
  });

  it("follows an app switched off while the page is open", () => {
    const apps = renderInput({ "ai-rooms": true, "ai-forms": true });

    act(() => {
      apps["ai-rooms"] = false;
    });

    expect(sections()).toEqual({
      withRoomsTreeFolder: false,
      withFormsTreeFolder: true,
    });
  });
});
