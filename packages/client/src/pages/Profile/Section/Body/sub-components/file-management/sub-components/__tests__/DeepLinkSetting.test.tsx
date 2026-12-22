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

import type React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { Provider } from "mobx-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DeepLinkType } from "@docspace/shared/enums";

type TOption = { value: number; label: string };

vi.mock("@onlyoffice/apps-ui-kit/components/radio-button-group", () => ({
  RadioButtonGroup: ({
    options,
    selected,
    onClick,
  }: {
    options: TOption[];
    selected: number;
    onClick: (e: { target: { value: string } }) => void;
  }) => (
    <ul data-testid="group" data-selected={selected}>
      {options.map((option) => (
        <li key={option.value}>
          <button
            type="button"
            onClick={() => onClick({ target: { value: `${option.value}` } })}
          >
            {option.label}
          </button>
        </li>
      ))}
    </ul>
  ),
}));

const getDeepLinkSettings = vi.fn();

import { DeepLinkSetting } from "../DeepLinkSetting";

const Setting = DeepLinkSetting as unknown as React.ComponentType;

const APP_CONFIG = {
  androidPackageName: "com.onlyoffice.documents",
  iosPackageId: "944896972",
  url: "oodocuments://openfile",
};

const renderSetting = (
  portalMode: DeepLinkType | Promise<never>,
  deepLink: Partial<typeof APP_CONFIG> | null = APP_CONFIG,
) => {
  // Mirrors CommonStore: the portal mode is unknown until the read stores it.
  const common = observable({
    deepLinkSettings: null as number | null,
    getDeepLinkSettings,
  });
  getDeepLinkSettings.mockImplementation(() =>
    portalMode instanceof Promise
      ? portalMode
      : Promise.resolve().then(() =>
          runInAction(() => {
            common.deepLinkSettings = portalMode;
          }),
        ),
  );
  const setDeepLinkHandlingMode = vi.fn(async () => true);

  render(
    <Provider
      filesSettingsStore={{
        deepLinkHandlingMode: DeepLinkType.Choice,
        setDeepLinkHandlingMode,
      }}
      settingsStore={{ deepLink }}
      common={common}
    >
      <Setting />
    </Provider>,
  );

  return setDeepLinkHandlingMode;
};

// The block shows up only once the portal mode has been read, so a check that
// it is hidden must wait for that read to finish - or it passes while the
// page is still loading, whatever the code does.
const settle = async () => {
  await waitFor(() => expect(getDeepLinkSettings).toHaveBeenCalled());
  await act(async () => {
    await getDeepLinkSettings.mock.results[0].value;
  });
};

describe("DeepLinkSetting — personal file opening in a mobile browser", () => {
  beforeEach(() => {
    getDeepLinkSettings.mockReset();
  });

  it("offers the three modes while the portal leaves the choice to users", async () => {
    renderSetting(DeepLinkType.Choice);

    expect(
      await screen.findByText("Common:ConfigureFileOpening"),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("button").map((button) => button.textContent),
    ).toEqual([
      "Common:DeepLinkAlwaysAsk",
      "Common:DeepLinkStayInBrowser",
      "Common:DeepLinkMobileApp",
    ]);
    expect(screen.getByTestId("group").dataset.selected).toBe(
      `${DeepLinkType.Choice}`,
    );
  });

  it("saves the picked mode at once, without a save button", async () => {
    const setDeepLinkHandlingMode = renderSetting(DeepLinkType.Choice);

    fireEvent.click(
      await screen.findByRole("button", { name: "Common:DeepLinkMobileApp" }),
    );

    await waitFor(() =>
      expect(setDeepLinkHandlingMode).toHaveBeenCalledWith(DeepLinkType.App),
    );
  });

  it.each([
    ["web", DeepLinkType.Web],
    ["app", DeepLinkType.App],
  ])("is hidden while an admin forces %s", async (_, portalMode) => {
    renderSetting(portalMode);

    await settle();

    expect(screen.queryByText("Common:ConfigureFileOpening")).toBeNull();
  });

  it.each([
    ["no config", null],
    ["no app link", { ...APP_CONFIG, url: "" }],
    ["no Android package", { ...APP_CONFIG, androidPackageName: "" }],
    ["no iOS package", { ...APP_CONFIG, iosPackageId: "" }],
  ])("is hidden when the portal has %s for the mobile app", async (_, deepLink) => {
    renderSetting(DeepLinkType.Choice, deepLink);

    await settle();

    expect(screen.queryByText("Common:ConfigureFileOpening")).toBeNull();
  });

  it("stays hidden until the portal mode is known", () => {
    renderSetting(new Promise<never>(() => {}));

    expect(screen.queryByText("Common:ConfigureFileOpening")).toBeNull();
  });
});
