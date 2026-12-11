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

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TFile } from "@docspace/shared/api/files/types";
import type { TSettings } from "@docspace/shared/api/settings/types";
import { DeepLinkType } from "@docspace/shared/enums";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

vi.mock("react-device-detect", () => ({ isMobile: true }));

const getDeepLink = vi.fn();
vi.mock("../../components/deep-link/DeepLink.helper", () => ({
  getDeepLink: (...args: unknown[]) => getDeepLink(...args),
}));

import useDeepLink, { type UseDeepLinkProps } from "../useDeepLink";

const settings = {
  deepLink: {
    androidPackageName: "com.example.app",
    iosPackageId: "123",
    url: "oo://open",
  },
} as TSettings;

const REMEMBERED = "defaultOpenDocument";

describe("useDeepLink — portal mode, then the personal one", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  let isShowDeepLink = false;
  const userAgent = window.navigator.userAgent;

  const run = (props: Omit<UseDeepLinkProps, "settings">) => {
    const Probe = () => {
      isShowDeepLink = useDeepLink({ settings, ...props }).isShowDeepLink;
      return null;
    };

    host = document.createElement("div");
    root = createRoot(host);
    act(() => root!.render(<Probe />));
  };

  beforeEach(() => {
    isShowDeepLink = false;
    localStorage.clear();
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    host = null;
    getDeepLink.mockReset();
    Object.defineProperty(window.navigator, "userAgent", {
      value: userAgent,
      configurable: true,
    });
  });

  it("asks a signed-in user whose profile says Always ask", () => {
    run({
      deepLinkSettings: DeepLinkType.Choice,
      isAuthenticated: true,
      userDeepLinkMode: DeepLinkType.Choice,
    });

    expect(isShowDeepLink).toBe(true);
    expect(getDeepLink).not.toHaveBeenCalled();
  });

  it("ignores a device-remembered choice for a signed-in user", () => {
    localStorage.setItem(REMEMBERED, "app");

    run({
      deepLinkSettings: DeepLinkType.Choice,
      isAuthenticated: true,
      userDeepLinkMode: DeepLinkType.Choice,
    });

    expect(isShowDeepLink).toBe(true);
    expect(getDeepLink).not.toHaveBeenCalled();
  });

  it("opens the app straight away for a profile set to the mobile app", () => {
    run({
      deepLinkSettings: DeepLinkType.Choice,
      isAuthenticated: true,
      userDeepLinkMode: DeepLinkType.App,
    });

    expect(isShowDeepLink).toBe(false);
    expect(getDeepLink).toHaveBeenCalledTimes(1);
  });

  it("stays in the browser for a profile set to the browser", () => {
    run({
      deepLinkSettings: DeepLinkType.Choice,
      isAuthenticated: true,
      userDeepLinkMode: DeepLinkType.Web,
    });

    expect(isShowDeepLink).toBe(false);
    expect(getDeepLink).not.toHaveBeenCalled();
  });

  it("lets a portal forced to the browser override a personal app choice", () => {
    run({
      deepLinkSettings: DeepLinkType.Web,
      isAuthenticated: true,
      userDeepLinkMode: DeepLinkType.App,
    });

    expect(isShowDeepLink).toBe(false);
    expect(getDeepLink).not.toHaveBeenCalled();
  });

  it("lets a portal forced to the app override a personal browser choice", () => {
    run({
      deepLinkSettings: DeepLinkType.App,
      isAuthenticated: true,
      userDeepLinkMode: DeepLinkType.Web,
    });

    expect(isShowDeepLink).toBe(true);
    expect(getDeepLink).toHaveBeenCalledTimes(1);
  });

  it("keeps the device-remembered choice for an anonymous visitor", () => {
    localStorage.setItem(REMEMBERED, "web");

    run({ deepLinkSettings: DeepLinkType.Choice, isAuthenticated: false });

    expect(isShowDeepLink).toBe(false);
    expect(getDeepLink).not.toHaveBeenCalled();
  });

  it("never sends the app's own web view back to the app", () => {
    Object.defineProperty(window.navigator, "userAgent", {
      value: `${userAgent} AscAndroidWebView`,
      configurable: true,
    });

    run({
      deepLinkSettings: DeepLinkType.Choice,
      isAuthenticated: true,
      userDeepLinkMode: DeepLinkType.App,
    });

    expect(isShowDeepLink).toBe(false);
    expect(getDeepLink).not.toHaveBeenCalled();
  });
});

describe("useDeepLink — visitors of a private room's external link", () => {
  // 43 characters of the alphabet, ending in one of the sixteen a secret ends in.
  const SECRET = `${"a".repeat(42)}A`;

  let root: Root | null = null;
  let shown = false;

  const render = (
    address: string,
    file: Partial<TFile>,
    deepLinkSettings: DeepLinkType,
  ) => {
    window.history.replaceState(null, "", address);
    const Probe = () => {
      shown = useDeepLink({
        settings,
        fileInfo: file as TFile,
        email: "",
        deepLinkSettings,
      }).isShowDeepLink;
      return null;
    };
    root = createRoot(document.createElement("div"));
    act(() => root?.render(<Probe />));
  };

  beforeEach(() => {
    getDeepLink.mockReset();
    localStorage.clear();
    shown = false;
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    window.history.replaceState(null, "", "/");
  });

  it("Visitor on a phone", () => {
    render(`/doceditor?fileId=7&share=key#${SECRET}`, { id: 7 }, DeepLinkType.Choice);

    expect(shown).toBe(false);
    expect(getDeepLink).not.toHaveBeenCalled();
  });

  it("Portal opens documents in the app only", () => {
    render(`/doceditor?fileId=7&share=key#${SECRET}`, { id: 7 }, DeepLinkType.App);

    expect(shown).toBe(false);
    expect(getDeepLink).not.toHaveBeenCalled();
  });

  it("Visitor on a phone, the address without its secret", () => {
    render("/doceditor?fileId=7&share=key", { id: 7, encrypted: true }, DeepLinkType.App);

    expect(shown).toBe(false);
    expect(getDeepLink).not.toHaveBeenCalled();
  });

  it("Member of the room on a phone", () => {
    render("/doceditor?fileId=7", { id: 7, encrypted: true }, DeepLinkType.Choice);

    expect(shown).toBe(true);
  });

  it("offers the app for a public link of an ordinary file", () => {
    render("/doceditor?fileId=7&share=key", { id: 7 }, DeepLinkType.App);

    expect(getDeepLink).toHaveBeenCalled();
  });
});
