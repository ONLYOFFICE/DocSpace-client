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

const location = vi.hoisted(() => ({ pathname: "", search: "", hash: "" }));

vi.mock("react-router", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  Navigate: ({ to }: { to: string }) => (
    <div data-testid="redirect" data-to={to} />
  ),
  useLocation: () => location,
}));

const { matchRoutes } = await import("react-router");

const { default: FormerAddressRedirect } = await import(
  "../FormerAddressRedirect"
);

const redirectOf = (
  address: string,
  from: string,
  to: string,
): string | null => {
  const url = new URL(address, "https://portal.test");
  Object.assign(location, {
    pathname: url.pathname,
    search: url.search,
    hash: url.hash,
  });
  render(<FormerAddressRedirect from={from} to={to} />);
  return screen.getByTestId("redirect").getAttribute("data-to");
};

describe("The former address of the visitor's page leads to it for one release", () => {
  it("Link handed out before the change", () => {
    expect(
      redirectOf(
        "/share/private?key=k&folder=7#the-secret",
        "/share/private",
        "/share/encrypted",
      ),
    ).toBe("/share/encrypted?key=k&folder=7#the-secret");
  });

  it("keeps a closing slash", () => {
    expect(
      redirectOf("/share/private/?key=k", "/share/private", "/share/encrypted"),
    ).toBe("/share/encrypted/?key=k");
  });
});

describe("Former section addresses lead to the section for one release", () => {
  const section = (address: string) =>
    redirectOf(address, "/private", "/encrypted");

  it("Former list address", () => {
    expect(section("/private/filter")).toBe("/encrypted/filter");
  });

  it("Former room address from a letter", () => {
    expect(section("/private/12/filter?folder=12")).toBe(
      "/encrypted/12/filter?folder=12",
    );
  });

  it("Former archive address", () => {
    expect(section("/private/archived/filter?folder=12")).toBe(
      "/encrypted/archived/filter?folder=12",
    );
  });

  it("Former root path of an embedding frame", () => {
    expect(section("/private/")).toBe("/encrypted/");
  });

  it("A path that only begins the same", () => {
    // The route of the redirect in routes/client.js.
    const routes = [{ path: "private/*" }];

    expect(matchRoutes(routes, "/private")).not.toBeNull();
    expect(matchRoutes(routes, "/private-notes")).toBeNull();
  });
});

describe("The former address of the encryption tab leads to it for one release", () => {
  it("Bookmark from before the change", () => {
    expect(
      redirectOf(
        "/profile/keys-management?x=1#key",
        "/profile/keys-management",
        "/profile/encryption",
      ),
    ).toBe("/profile/encryption?x=1#key");
  });
});
