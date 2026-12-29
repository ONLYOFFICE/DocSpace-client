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

import useSessionToken from "./useSessionToken";

const { setAuthToken, isOAuthFrame } = vi.hoisted(() => ({
  setAuthToken: vi.fn(),
  isOAuthFrame: vi.fn(),
}));

vi.mock("@docspace/shared/api/client", () => ({ setAuthToken }));
vi.mock("@docspace/shared/utils/oauthToken", () => ({ isOAuthFrame }));

let root: Root;

const Probe = ({ token }: { token: string }) => {
  useSessionToken(token);
  return null;
};

const render = (token: string) => act(() => root.render(<Probe token={token} />));

describe("useSessionToken", () => {
  beforeEach(() => {
    isOAuthFrame.mockReturnValue(false);
    root = createRoot(document.createElement("div"));
  });

  afterEach(() => {
    act(() => root.unmount());
    document.cookie = "asc_auth_key=; path=/; max-age=0";
  });

  it("hands the token to the API client and keeps it out of document.cookie", () => {
    render("token");
    render("token");

    expect(setAuthToken).toHaveBeenCalledExactlyOnceWith("token");
    expect(document.cookie).not.toContain("asc_auth_key");
  });

  it("hands over a token that has changed", () => {
    render("token");
    render("renewed");

    expect(setAuthToken).toHaveBeenLastCalledWith("renewed");
  });

  it("does nothing without a token", () => {
    render("");

    expect(setAuthToken).not.toHaveBeenCalled();
  });

  it("leaves the token alone in an OAuth frame", () => {
    isOAuthFrame.mockReturnValue(true);

    render("token");

    expect(setAuthToken).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain("asc_auth_key");
  });
});
