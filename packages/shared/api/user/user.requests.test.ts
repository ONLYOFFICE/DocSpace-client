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

import { RecaptchaType } from "../../enums";
import type { TSdkRequestOptions } from "../sdk";
import { describeRequest } from "../__tests__/describeRequest";

const request = vi.fn(
  async (..._args: [TSdkRequestOptions, boolean?, boolean?]): Promise<unknown> =>
    true,
);
const setWithCredentialsStatus = vi.fn();

vi.mock("../client", () => ({
  request: (...args: [TSdkRequestOptions, boolean?, boolean?]) =>
    request(...args),
  setWithCredentialsStatus: (state: boolean) => setWithCredentialsStatus(state),
}));

import * as user from ".";

const cases: [string, () => unknown, object][] = [
  [
    "login",
    () =>
      user.login(
        "a@b.c",
        "hash",
        "pwd",
        true,
        "captcha",
        RecaptchaType.hCaptcha,
        "en-US",
      ),
    {
      route: "POST /authentication",
      body: {
        userName: "a@b.c",
        passwordHash: "hash",
        password: "pwd",
        session: true,
        recaptchaResponse: "captcha",
        recaptchaType: 3,
        culture: "en-US",
      },
      skipLogout: true,
    },
  ],
  [
    "login with the hash alone",
    () => user.login("a@b.c", "hash"),
    {
      route: "POST /authentication",
      body: { userName: "a@b.c", passwordHash: "hash" },
      skipLogout: true,
    },
  ],
  [
    "thirdPartyLogin",
    () => user.thirdPartyLogin("profile", "de"),
    {
      route: "POST /authentication",
      body: { serializedProfile: "profile", culture: "de" },
      skipLogout: true,
    },
  ],
  ["logout", () => user.logout(), { route: "POST /authentication/logout" }],
  [
    "checkConfirmLink",
    () => user.checkConfirmLink({ type: "LinkInvite", key: "k", uid: "u1" }),
    {
      route: "POST /authentication/confirm",
      body: { type: "LinkInvite", key: "k", uid: "u1" },
    },
  ],
  [
    "checkIsAuthenticated",
    () => user.checkIsAuthenticated(),
    { route: "GET /authentication", withCredentials: true },
  ],
  [
    "loginWithTfaCode",
    () => user.loginWithTfaCode("a@b.c", "hash", "123456"),
    {
      route: "POST /authentication/123456",
      body: { userName: "a@b.c", passwordHash: "hash", code: "123456" },
      skipLogout: true,
    },
  ],
  [
    "loginWithConfirmKey",
    () =>
      user.loginWithConfirmKey({
        ConfirmData: { Email: "a@b.c", Key: "k", First: true },
      }),
    {
      route: "POST /authentication",
      body: { confirmData: { email: "a@b.c", key: "k", first: true } },
      skipLogout: true,
    },
  ],
];

describe("user API requests", () => {
  beforeEach(() => {
    request.mockResolvedValue(true);
  });

  it.each(cases)("%s", async (_name, run, expected) => {
    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  });

  it("keeps the credentials status in step with the session", async () => {
    request.mockResolvedValue(false);

    expect(await user.checkIsAuthenticated()).toBe(false);
    expect(setWithCredentialsStatus).toHaveBeenCalledWith(false);
  });
});
