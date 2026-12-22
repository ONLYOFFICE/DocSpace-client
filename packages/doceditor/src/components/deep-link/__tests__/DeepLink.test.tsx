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
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TFile } from "@docspace/shared/api/files/types";
import { DeepLinkType } from "@docspace/shared/enums";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("next/image", () => ({ default: () => null }));

vi.mock("@onlyoffice/apps-ui-kit/context/ThemeContext", () => ({
  useTheme: () => ({ currentColorScheme: undefined }),
}));

vi.mock("@onlyoffice/apps-ui-kit/components/portal-logo/PortalLogo", () => ({
  default: () => null,
}));

vi.mock("@onlyoffice/apps-ui-kit/components/scrollbar", () => ({
  Scrollbar: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("@onlyoffice/apps-ui-kit/components/form-wrapper", () => ({
  FormWrapper: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("@onlyoffice/apps-ui-kit/components/text", () => ({
  Text: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
}));

vi.mock("@onlyoffice/apps-ui-kit/components/checkbox", () => ({
  Checkbox: ({ label, onChange }: { label: string; onChange: () => void }) => (
    <button type="button" onClick={onChange}>
      {label}
    </button>
  ),
}));

vi.mock("@onlyoffice/apps-ui-kit/components/button", () => ({
  ButtonSize: { medium: "medium" },
  Button: ({ label, onClick }: { label: string; onClick: () => void }) => (
    <button type="button" onClick={onClick}>
      {label}
    </button>
  ),
}));

vi.mock("@onlyoffice/apps-ui-kit/components/link", () => ({
  LinkType: { action: "action" },
  Link: ({
    children,
    onClick,
  }: {
    children: React.ReactNode;
    onClick: () => void;
  }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
}));

vi.mock("@docspace/shared/hooks/useResolvedFileTitle", () => ({
  useResolvedFileTitle: () => "Report.docx",
}));

const changeDeepLinkHandlingMode = vi.fn();
vi.mock("@docspace/shared/api/files", () => ({
  changeDeepLinkHandlingMode: (...args: unknown[]) =>
    changeDeepLinkHandlingMode(...args),
}));

const getDeepLink = vi.fn();
vi.mock("../DeepLink.helper", () => ({
  getDeepLink: (...args: unknown[]) => getDeepLink(...args),
  redirectToStore: vi.fn(),
}));

import DeepLink from "../index";

const file = { id: 1, title: "Report.docx", fileExst: ".docx" } as TFile;

describe("DeepLink - remembering the choice never holds up the document", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  const setIsShowDeepLink = vi.fn();

  const render = (isAuthenticated: boolean) => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() =>
      root!.render(
        <DeepLink
          fileInfo={file}
          userEmail="user@example.com"
          isAuthenticated={isAuthenticated}
          setIsShowDeepLink={setIsShowDeepLink}
          deepLinkSettings={DeepLinkType.Choice}
        />,
      ),
    );
  };

  const click = (label: string) => {
    const button = [...host!.querySelectorAll("button")].find(
      (b) => b.textContent === label,
    );
    act(() => button!.click());
  };

  beforeEach(() => {
    localStorage.clear();
    // The save never answers: the action must not wait for it.
    changeDeepLinkHandlingMode.mockReturnValue(new Promise(() => {}));
  });

  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;
    vi.clearAllMocks();
  });

  it("opens the app at once while the profile save is still pending", () => {
    render(true);

    click("DeepLink:RememberChoice");
    click("DeepLink:OpenInApp");

    expect(changeDeepLinkHandlingMode).toHaveBeenCalledWith(DeepLinkType.App);
    expect(getDeepLink).toHaveBeenCalledTimes(1);
  });

  it("stays in the browser at once while the profile save is still pending", () => {
    render(true);

    click("DeepLink:RememberChoice");
    click("DeepLink:StayInBrowser");

    expect(changeDeepLinkHandlingMode).toHaveBeenCalledWith(DeepLinkType.Web);
    expect(setIsShowDeepLink).toHaveBeenCalledWith(false);
  });

  it("remembers an anonymous visitor's choice on the device, not in a profile", () => {
    render(false);

    click("DeepLink:RememberChoice");
    click("DeepLink:StayInBrowser");

    expect(changeDeepLinkHandlingMode).not.toHaveBeenCalled();
    expect(localStorage.getItem("defaultOpenDocument")).toBe("web");
  });

  it("saves nothing when the choice is not to be remembered", () => {
    render(true);

    click("DeepLink:OpenInApp");

    expect(changeDeepLinkHandlingMode).not.toHaveBeenCalled();
    expect(getDeepLink).toHaveBeenCalledTimes(1);
  });
});
