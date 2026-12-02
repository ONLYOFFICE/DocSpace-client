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

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TFile } from "@docspace/shared/api/files/types";
import type { TSettings } from "@docspace/shared/api/settings/types";
import { DeepLinkType } from "@docspace/shared/enums";

import useDeepLink from "../useDeepLink";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const getDeepLink = vi.hoisted(() => vi.fn());

vi.mock("react-device-detect", () => ({ isMobile: true }));
vi.mock("../../components/deep-link/DeepLink.helper", () => ({ getDeepLink }));

// 43 characters of the alphabet, ending in one of the sixteen a secret ends in.
const SECRET = `${"a".repeat(42)}A`;

const settings = {
  deepLink: { androidPackageName: "app.android", iosPackageId: "1", url: "app://open" },
} as unknown as TSettings;

describe("useDeepLink", () => {
  let root: Root | null = null;
  let shown = false;

  const render = (address: string, file: Partial<TFile>, deepLinkSettings: DeepLinkType) => {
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
