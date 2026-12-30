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

import { beforeEach, describe, expect, it, vi } from "vitest";

import { describeRequest } from "@docspace/shared/api/__tests__/describeRequest";
import type { TSdkRequestOptions } from "@docspace/shared/api/sdk";

const request = vi.fn(
  async (
    ..._args: [TSdkRequestOptions, boolean?, boolean?]
  ): Promise<unknown> => ({}),
);

vi.mock("@docspace/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@docspace/shared/api/client")
  >()),
  request: (...args: [TSdkRequestOptions, boolean?, boolean?]) =>
    request(...args),
}));

import * as dbSettings from "./dbSettings";

const form = {
  databaseType: "MySql",
  host: "db.example.com",
  port: "3306",
  databaseName: "forms",
  user: "root",
  password: "secret",
  useSsl: true,
};

describe("database settings requests", () => {
  beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({});
  });

  it.each([
    [
      "saveDbConfig",
      () => dbSettings.saveDbConfig(form),
      {
        route: "POST /settings/authservice",
        body: {
          name: "externaldb",
          props: [
            { name: "databaseType", value: "mysql" },
            { name: "dbHost", value: "db.example.com" },
            { name: "dbPort", value: "3306" },
            { name: "dbName", value: "forms" },
            { name: "dbUser", value: "root" },
            { name: "dbPassword", value: "secret" },
            { name: "dbSsl", value: "true" },
          ],
        },
      },
    ],
    [
      "testDbConnection",
      () => dbSettings.testDbConnection(form),
      {
        route: "POST /settings/authservice/externaldb/test",
        body: {
          databaseType: "mysql",
          dbHost: "db.example.com",
          dbPort: 3306,
          dbName: "forms",
          dbUser: "root",
          dbPassword: "secret",
          dbSsl: true,
        },
      },
    ],
    [
      "setRoomFormSettings",
      () => dbSettings.setRoomFormSettings(7, { sendFormToExternalDB: false }),
      { route: "PUT /files/rooms/7", body: { sendFormToExternalDB: false } },
    ],
    [
      "loadRoomFormSettings",
      () => dbSettings.loadRoomFormSettings(7),
      { route: "GET /files/rooms/7" },
    ],
    [
      "exportFileAsXlsx",
      () => dbSettings.exportFileAsXlsx(5),
      { route: "POST /files/file/5/xlsx" },
    ],
  ])("%s", async (_name, run, expected) => {
    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  });

  it("reads the room settings, off when the room has none", async () => {
    request.mockResolvedValueOnce({ sendFormToExternalDB: true });

    expect(await dbSettings.loadRoomFormSettings(7)).toEqual({
      sendFormToExternalDB: true,
      saveFormAsXLSX: false,
    });

    request.mockResolvedValueOnce(undefined);

    expect(await dbSettings.loadRoomFormSettings(7)).toEqual({
      sendFormToExternalDB: false,
      saveFormAsXLSX: false,
    });
  });

  it("finds the database among the authorization services", async () => {
    const props = [{ name: "dbHost", value: "db.example.com" }];
    request.mockResolvedValueOnce([{ name: "externaldb", props }]);

    expect(await dbSettings.loadDbConfig()).toEqual(props);
    expect(describeRequest(request.mock.calls[0])).toEqual({
      route: "GET /settings/authservice",
    });

    request.mockResolvedValueOnce(null);
    expect(await dbSettings.loadDbConfig()).toBeNull();
  });
});
