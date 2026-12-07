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

import {
  confirmHandler,
  ErrorConfirm,
  settingsHandler,
  TypeSettings,
  unblockPortalHandler,
} from "@docspace/shared/__mocks__/handlers";
import { TenantStatus } from "@docspace/shared/enums";

import { getUrlWithQueryParams } from "./helpers/getUrlWithQueryParams";
import { expect, test } from "./fixtures/base";

const URL = "/login/confirm/PortalUnblock";

const QUERY_PARAMS = [
  {
    name: "type",
    value: "PortalUnblock",
  },
  {
    name: "key",
    value: "123",
  },
  {
    name: "encemail",
    value: "b5COc6kRm3veeYqA72sOfA&uid=66faa6e4-f133-11ea-b126-00ffeec8b4ef",
  },
];

const URL_WITH_PARAMS = getUrlWithQueryParams(URL, QUERY_PARAMS);

const INVALID_LINK_URL = /\/login\/error\/link-invalid$/;

test("portal unblock invalid link", async ({
  page,
  baseUrl,
  serverRequestInterceptor,
  port,
}) => {
  serverRequestInterceptor.use(confirmHandler(port, ErrorConfirm.Invalid));

  await page.goto(`${baseUrl}${URL_WITH_PARAMS}`);

  await expect(page).toHaveURL(INVALID_LINK_URL);
  await expect(page.getByText("Invalid link")).toBeVisible();
});

test("portal unblock link refused on unblock", async ({
  page,
  baseUrl,
  clientRequestInterceptor,
  port,
}) => {
  clientRequestInterceptor.use(unblockPortalHandler(port, 401));

  await page.goto(`${baseUrl}${URL_WITH_PARAMS}`);

  await page.getByTestId("unblock_portal_button").click();

  await expect(page).toHaveURL(INVALID_LINK_URL);
  await expect(page.getByText("Invalid link")).toBeVisible();
});

test("portal unblock invalid link on a blocked portal", async ({
  page,
  baseUrl,
  serverRequestInterceptor,
  port,
}) => {
  serverRequestInterceptor.use(
    confirmHandler(port, ErrorConfirm.Invalid),
    settingsHandler(port, TypeSettings.NoAuth, {
      tenantStatus: TenantStatus.PortalBlocked,
    }),
  );

  await page.goto(`${baseUrl}${URL_WITH_PARAMS}`);

  await expect(page.getByText("Invalid link")).toBeVisible();
  await expect(page).toHaveURL(INVALID_LINK_URL);
});

test("other invalid link on a blocked portal opens the unavailable page", async ({
  page,
  baseUrl,
  serverRequestInterceptor,
  port,
}) => {
  // Only the links that bring the portal back may keep the invalid link page
  // open on a blocked portal; any other invalid link ends on the unavailable
  // page, as it did before the invalid link page existed.
  serverRequestInterceptor.use(
    confirmHandler(port, ErrorConfirm.Invalid),
    settingsHandler(port, TypeSettings.NoAuth, {
      tenantStatus: TenantStatus.PortalBlocked,
    }),
  );

  const passwordChangeUrl = getUrlWithQueryParams(
    "/login/confirm/PasswordChange",
    [
      { name: "type", value: "PasswordChange" },
      { name: "key", value: "123" },
      { name: "uid", value: "123" },
    ],
  );

  await page.goto(`${baseUrl}${passwordChangeUrl}`);

  await expect(page).toHaveURL(`${baseUrl}/unavailable`);
});
