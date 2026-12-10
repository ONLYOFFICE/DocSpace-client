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
import { MemoryRouter, useLocation } from "react-router";
import { describe, expect, it } from "vitest";

import { PrivateRoute } from "./Route.private";
import type { PrivateRouteProps } from "./Routers.types";

const LocationProbe = () => {
  const location = useLocation();

  return <span data-testid="pathname">{location.pathname}</span>;
};

const renderAt = (
  pathname: string,
  isAdmin: boolean,
  extra: Partial<PrivateRouteProps> = {},
) => {
  const props = {
    ...extra,
    isAdmin,
    isLoaded: true,
    isAuthenticated: true,
    wizardCompleted: true,
    restricted: true,
    user: { id: "user-id", isOwner: false, isAdmin },
  } as unknown as PrivateRouteProps;

  render(
    <MemoryRouter initialEntries={[pathname]}>
      <LocationProbe />
      <PrivateRoute {...props}>content</PrivateRoute>
    </MemoryRouter>,
  );

  return {
    pathname: () => screen.getByTestId("pathname").textContent,
    rendered: () => screen.queryByText("content") !== null,
  };
};

describe("PrivateRoute on a plugin tab address", () => {
  it("keeps a restricted page closed to a non-admin when the plugin tab key starts with accounts", () => {
    const view = renderAt("/portal-settings/security/p/accounts-sync", false);

    expect(view.rendered()).toBe(false);
    expect(view.pathname()).toBe("/error/401");
  });

  it("opens the same plugin tab to an admin", () => {
    const view = renderAt("/portal-settings/security/p/accounts-sync", true);

    expect(view.rendered()).toBe(true);
  });

  it("still lets a non-admin into the accounts pages", () => {
    expect(renderAt("/accounts/people", false).rendered()).toBe(true);
  });

  it("still lets a non-admin into a plugin page of the accounts section", () => {
    expect(renderAt("/accounts/p/crm", false).rendered()).toBe(true);
  });

  it("sends an admin of an unpaid portal to billing when the plugin tab key holds wallet", () => {
    const view = renderAt("/portal-settings/security/p/wallet-sync", true, {
      isNotPaidPeriod: true,
    });

    expect(view.pathname()).toBe("/billing/tariff-plan");
  });
});
