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

import type { TSdkRequestOptions } from "../sdk";
import { describeRequest } from "../__tests__/describeRequest";

const request = vi.fn(
  async (
    ..._args: [TSdkRequestOptions, boolean?, boolean?]
  ): Promise<unknown> => ({}),
);

vi.mock("../client", () => ({
  request: (...args: [TSdkRequestOptions, boolean?, boolean?]) =>
    request(...args),
}));

import { cancelBackup, getBackupsCount, getServiceState } from ".";

const { signal } = new AbortController();

describe("backup requests", () => {
  beforeEach(() => {
    request.mockClear();
  });

  it.each([
    [
      "getBackupsCount",
      () => getBackupsCount(),
      { route: "GET /backup/getbackupscount" },
    ],
    [
      "getBackupsCount with the period",
      () =>
        getBackupsCount(
          "2026-12-01T00:00:00.000Z",
          "2026-12-31T23:59:59.000+03:00",
          signal,
        ),
      {
        route: "GET /backup/getbackupscount",
        query: [
          "from=2026-12-01T00:00:00.000Z",
          "to=2026-12-31T23:59:59.000+03:00",
        ],
        signal,
      },
    ],
    [
      "getBackupsCount with empty dates",
      () => getBackupsCount("", ""),
      { route: "GET /backup/getbackupscount" },
    ],
    [
      "getServiceState",
      () => getServiceState(),
      { route: "GET /backup/getservicestate" },
    ],
    [
      "cancelBackup",
      () => cancelBackup(),
      { route: "POST /backup/cancelbackup" },
    ],
  ])("%s", async (_name, run, expected) => {
    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  });
});
