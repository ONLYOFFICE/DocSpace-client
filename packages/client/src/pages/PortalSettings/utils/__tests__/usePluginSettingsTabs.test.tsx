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

import React from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsSection } from "SRC_DIR/helpers/plugins/enums";
import { PLUGIN_TAB_WAIT_MS } from "SRC_DIR/helpers/plugins/tabs";
import type { ISettingsTabItemClient } from "SRC_DIR/helpers/plugins/types";

const state = vi.hoisted(() => ({
  pathname: "/portal-settings/security/access-portal",
  enablePlugins: true,
  isLoaded: true,
  items: [] as { key: string; value: ISettingsTabItemClient }[],
}));

vi.mock("react-router", () => ({
  useLocation: () => ({ pathname: state.pathname }),
  Navigate: ({ to, replace }: { to: string; replace?: boolean }) => (
    <div data-testid="navigate" data-to={to} data-replace={String(!!replace)} />
  ),
}));

vi.mock("SRC_DIR/store/useStore", () => ({
  useStores: () => ({
    pluginStore: {
      get isLoaded() {
        return state.isLoaded;
      },
      get settingsTabItemsList() {
        return state.items;
      },
    },
    settingsStore: {
      get enablePlugins() {
        return state.enablePlugins;
      },
    },
  }),
}));

vi.mock("SRC_DIR/components/plugins/PluginWrappedComponent", () => ({
  default: ({ pluginName }: { pluginName: string }) => (
    <div data-testid={`plugin-content-${pluginName}`} />
  ),
}));

vi.mock("../../categories/common/sub-components/loaderTabs", () => ({
  default: () => <div data-testid="loader-tabs" />,
}));

vi.mock("SRC_DIR/helpers/utils", () => ({
  setDocumentTitle: (title: string) => {
    document.title = title;
  },
}));

const { usePluginSettingsTabs } = await import("../usePluginSettingsTabs");

const makeItem = (
  key: string,
  section: SettingsSection,
  label: string,
  pluginName = "test-plugin",
): { key: string; value: ISettingsTabItemClient } => ({
  key,
  value: {
    key,
    label,
    section,
    component: () => null,
    pluginName,
  },
});

const Harness = ({ section }: { section: SettingsSection }) => {
  const { tabs, tabId, fallback } = usePluginSettingsTabs(section);

  if (fallback) return fallback;

  return (
    <div>
      <span data-testid="tab-id">{tabId ?? ""}</span>
      <ul>
        {tabs.map((tab) => (
          <li key={tab.id} data-testid={`tab-${tab.id}`}>
            <span data-testid={`tab-name-${tab.id}`}>{tab.name}</span>
            {tab.content}
          </li>
        ))}
      </ul>
    </div>
  );
};

describe("usePluginSettingsTabs", () => {
  beforeEach(() => {
    document.title = "Security";
    state.pathname = "/portal-settings/security/access-portal";
    state.enablePlugins = true;
    state.isLoaded = true;
    state.items = [];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps only the tabs belonging to the requested section and wraps their components", () => {
    state.items = [
      makeItem("dlp-rules", SettingsSection.Security, "DLP", "dlp-plugin"),
      makeItem("s3-target", SettingsSection.Backup, "S3", "backup-plugin"),
    ];

    render(<Harness section={SettingsSection.Security} />);

    expect(screen.getByTestId("tab-p/dlp-rules")).toBeInTheDocument();
    expect(screen.getByTestId("tab-name-p/dlp-rules")).toHaveTextContent("DLP");
    expect(
      screen.getByTestId("plugin-content-dlp-plugin"),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("tab-p/s3-target")).not.toBeInTheDocument();
  });

  it("sets document.title to the active plugin tab label and restores it on unmount", () => {
    state.items = [
      makeItem("dlp-rules", SettingsSection.Security, "DLP Rules"),
    ];
    state.pathname = "/portal-settings/security/p/dlp-rules";

    const { unmount } = render(<Harness section={SettingsSection.Security} />);

    expect(screen.getByTestId("tab-id")).toHaveTextContent("p/dlp-rules");
    expect(document.title).toBe("DLP Rules");

    unmount();

    expect(document.title).toBe("Security");
  });

  it("shows LoaderTabs while plugins are pending and redirects once the wait expires", () => {
    vi.useFakeTimers();
    state.isLoaded = false;
    state.pathname = "/portal-settings/security/p/missing-tab";

    render(<Harness section={SettingsSection.Security} />);

    expect(screen.getByTestId("loader-tabs")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(PLUGIN_TAB_WAIT_MS);
    });

    const nav = screen.getByTestId("navigate");
    expect(nav).toHaveAttribute("data-to", "/portal-settings/security");
    expect(nav).toHaveAttribute("data-replace", "true");
  });

  it("redirects immediately to the section root when plugins are loaded and the tab is absent", () => {
    state.isLoaded = true;
    state.pathname = "/portal-settings/ai-settings/p/missing-tab";

    render(<Harness section={SettingsSection.AI} />);

    const nav = screen.getByTestId("navigate");
    expect(nav).toHaveAttribute("data-to", "/portal-settings/ai-settings");
    expect(nav).toHaveAttribute("data-replace", "true");
  });

  it("redirects immediately when plugins are disabled on the portal", () => {
    state.enablePlugins = false;
    state.isLoaded = false;
    state.pathname = "/portal-settings/backup/p/s3-target";

    render(<Harness section={SettingsSection.Backup} />);

    const nav = screen.getByTestId("navigate");
    expect(nav).toHaveAttribute("data-to", "/portal-settings/backup");
  });
});
