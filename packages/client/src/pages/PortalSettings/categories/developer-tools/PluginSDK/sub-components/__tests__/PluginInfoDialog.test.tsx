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
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { PluginStatus } from "SRC_DIR/helpers/plugins/enums";
import type { TPluginRow } from "SRC_DIR/helpers/plugins/rows";

import PluginInfoDialog from "../PluginInfoDialog";

vi.mock("@onlyoffice/apps-ui-kit/components/modal-dialog", () => {
  const ModalDialog = ({
    children,
    dataTestId,
  }: {
    children: ReactNode;
    dataTestId?: string;
  }) => <div data-testid={dataTestId}>{children}</div>;
  ModalDialog.Header = ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  );
  ModalDialog.Body = ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  );

  return { ModalDialog, ModalDialogType: { aside: "aside" } };
});

vi.mock("@onlyoffice/apps-ui-kit/context/ThemeContext", () => ({
  useTheme: () => ({ isBase: true }),
}));

vi.mock("@onlyoffice/apps-ui-kit/utils/date/getCorrectDate", () => ({
  getCorrectDate: () => "01/01/2026",
}));

const makeRow = (overrides: Partial<TPluginRow> = {}): TPluginRow =>
  ({
    key: "me:weather",
    owner: "me",
    name: "weather",
    title: "Weather",
    version: "1.0.0",
    compatible: true,
    enabled: true,
    system: false,
    description: "",
    scopes: [],
    homePage: "",
    isNotLoaded: false,
    createBy: { id: "u1", displayName: "Anna" },
    ...overrides,
  }) as unknown as TPluginRow;

describe("PluginInfoDialog status", () => {
  it("shows shadowed status and reason even when row.plugin is absent", () => {
    render(
      <PluginInfoDialog
        row={makeRow({
          shadowedBy: {
            name: "weather",
            nameLocale: "Weather",
            version: "2.0.0",
            enabled: true,
          } as TPluginRow["shadowedBy"],
        })}
        language="en"
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByTestId("plugin_info_status_text")).toHaveTextContent(
      "WebPlugins:PluginNotInUse",
    );
    expect(screen.getByTestId("plugin_info_status_reason")).toHaveTextContent(
      "WebPlugins:PersonalPluginShadowed",
    );
  });

  it("shows not-loaded status and reload hint when row.plugin is absent", () => {
    render(
      <PluginInfoDialog
        row={makeRow({ isNotLoaded: true })}
        language="en"
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByTestId("plugin_info_status_text")).toHaveTextContent(
      "WebPlugins:PluginNotLoaded",
    );
    expect(screen.getByTestId("plugin_info_status_reason")).toHaveTextContent(
      "WebPlugins:PersonalPluginNotLoaded",
    );
  });

  it("shows load-error status and reason", () => {
    render(
      <PluginInfoDialog
        row={makeRow({
          plugin: {
            status: PluginStatus.active,
            loadError: { kind: "no-default-export" },
          } as TPluginRow["plugin"],
        })}
        language="en"
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByTestId("plugin_info_status_text")).toHaveTextContent(
      "WebPlugins:PluginLoadFailed",
    );
    expect(screen.getByTestId("plugin_info_status_reason")).toHaveTextContent(
      "WebPlugins:PluginNoDefaultExport",
    );
  });

  it("shows active status without a reason when there is no note", () => {
    render(
      <PluginInfoDialog
        row={makeRow({
          plugin: { status: PluginStatus.active } as TPluginRow["plugin"],
        })}
        language="en"
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByTestId("plugin_info_status_text")).toHaveTextContent(
      "NotNeedSettings",
    );
    expect(screen.queryByTestId("plugin_info_status_reason")).toBeNull();
  });

  it("omits the status row when there is neither a note nor a loaded plugin", () => {
    render(
      <PluginInfoDialog
        row={makeRow({ owner: "member" })}
        language="en"
        onClose={vi.fn()}
      />,
    );

    expect(screen.queryByTestId("plugin_info_status")).toBeNull();
  });
});
