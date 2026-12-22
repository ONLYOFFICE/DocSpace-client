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

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FilesType } from "@onlyoffice/docspace-plugin-sdk";
import type { TCurrentFile } from "@onlyoffice/docspace-plugin-sdk/react";
import { FolderType, RoomsType } from "@docspace/shared/enums";
import type { TRoom } from "@docspace/shared/api/rooms/types";

import type { IInfoPanelWidgetItemClient } from "SRC_DIR/helpers/plugins/types";
import { InfoPanelView } from "SRC_DIR/helpers/info-panel";

const stores = vi.hoisted(() => ({
  pluginStore: { infoPanelWidgetItemsList: [] as unknown[] },
  settingsStore: { enablePlugins: true },
  infoPanelStore: { getIsTrash: () => false },
  treeFoldersStore: { isPrivacyFolder: false },
}));

vi.mock("SRC_DIR/store/useStore", () => ({ useStores: () => stores }));

vi.mock("SRC_DIR/components/plugins/PluginWrappedComponent", () => ({
  default: ({
    pluginName,
    currentFile,
  }: {
    pluginName: string;
    currentFile: TCurrentFile;
  }) => (
    <p data-testid="plugin-widget">
      {pluginName}:{currentFile.id}
    </p>
  ),
}));

import PluginWidgets from "../PluginWidgets";

const room = {
  id: 42,
  title: "Planning",
  isRoom: true,
  roomType: RoomsType.CustomRoom,
  rootFolderType: FolderType.Rooms,
  security: {},
} as unknown as TRoom;

const widget = (
  key: string,
  value: Partial<IInfoPanelWidgetItemClient>,
): { key: string; value: IInfoPanelWidgetItemClient } => ({
  key,
  value: { key, component: () => null, pluginName: key, ...value },
});

describe("PluginWidgets", () => {
  it("renders each widget meant for the selection with the selection as its current file", () => {
    stores.pluginStore.infoPanelWidgetItemsList = [
      widget("meetings", { filesType: [FilesType.room] }),
      widget("files-only", { filesType: [FilesType.file] }),
      widget("crm", {}),
    ];

    render(
      <PluginWidgets selection={room} view={InfoPanelView.infoMembers} />,
    );

    expect(
      screen.getAllByTestId("plugin-widget").map((el) => el.textContent),
    ).toEqual(["meetings:42", "crm:42"]);
  });

  it("leaves no slot when no widget is meant for the selection", () => {
    stores.pluginStore.infoPanelWidgetItemsList = [
      widget("files-only", { filesType: [FilesType.file] }),
    ];

    render(
      <PluginWidgets selection={room} view={InfoPanelView.infoMembers} />,
    );

    expect(screen.queryByTestId("info_panel_plugin_widgets")).toBeNull();
  });
});
