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

import type { IClientReqDTO } from "../../utils/oauth/types";
import type { TSdkRequestOptions } from "../sdk";

const request = vi.fn(
  async (..._args: [TSdkRequestOptions, boolean?, boolean?]): Promise<unknown> =>
    ({}),
);

vi.mock("../client", () => ({
  request: (...args: [TSdkRequestOptions, boolean?, boolean?]) =>
    request(...args),
}));

import { describeRequest } from "../__tests__/describeRequest";
import * as oauth from ".";

const { signal } = new AbortController();
const headers = { "x-signature": "signature" };
const token = (exp: number) =>
  `header.${window.btoa(JSON.stringify({ exp }))}.sign`;
const FUTURE = 4102444800;

const client: IClientReqDTO = {
  name: "App",
  description: "",
  logo: "data:image/png;base64,AA",
  allow_pkce: true,
  terms_url: "https://a.b/terms",
  policy_url: "https://a.b/policy",
  redirect_uris: ["https://a.b/cb"],
  logout_redirect_uri: "https://a.b/logout",
  scopes: ["files:read", "files:write"],
  website_url: "https://a.b",
  allowed_origins: ["https://a.b"],
  is_public: false,
};

const answer = {
  client_id: "c1",
  client_secret: "s1",
  name: "App",
  scopes: ["files:read"],
  data: [],
};

const cases: [string, () => unknown, object][] = [
  [
    "getClient",
    () => oauth.getClient("c1"),
    { route: "GET /oauth2/clients/c1", headers, isOAuth: true },
  ],
  [
    "getClientList",
    () => oauth.getClientList(2, 50, signal),
    {
      route: "GET /oauth2/clients",
      query: ["limit=50", "page=2"],
      headers,
      isOAuth: true,
      signal,
    },
  ],
  [
    "addClient",
    () => oauth.addClient(client),
    {
      route: "POST /oauth2/clients",
      body: { ...client, logout_redirect_uri: "https://a.b" },
      headers,
      isOAuth: true,
    },
  ],
  [
    "updateClient",
    () => oauth.updateClient("c1", client),
    {
      route: "PUT /oauth2/clients/c1",
      body: client,
      headers,
      isOAuth: true,
    },
  ],
  [
    "changeClientStatus",
    () => oauth.changeClientStatus("c1", false),
    {
      route: "PATCH /oauth2/clients/c1/activation",
      body: { status: false },
      headers,
      isOAuth: true,
    },
  ],
  [
    "regenerateSecret",
    () => oauth.regenerateSecret("c1"),
    {
      route: "PATCH /oauth2/clients/c1/regenerate",
      headers,
      isOAuth: true,
    },
  ],
  [
    "deleteClient",
    () => oauth.deleteClient("c1"),
    { route: "DELETE /oauth2/clients/c1", headers, isOAuth: true },
  ],
  [
    "getScope",
    () => oauth.getScope("files:read"),
    { route: "GET /oauth2/scopes/files:read", headers, isOAuth: true },
  ],
  [
    "getScopeList",
    () => oauth.getScopeList(signal),
    { route: "GET /oauth2/scopes", headers, isOAuth: true, signal },
  ],
  [
    "getJWTToken",
    () => oauth.getJWTToken(),
    { route: "GET /security/oauth2/token" },
  ],
  [
    "getConsentList",
    () => oauth.getConsentList(),
    {
      route: "GET /oauth2/clients/consents",
      query: ["limit=50", "page=0"],
      headers,
      isOAuth: true,
    },
  ],
  [
    "revokeUserClient",
    () => oauth.revokeUserClient("c1"),
    { route: "DELETE /oauth2/clients/c1/revoke", headers, isOAuth: true },
  ],
  [
    "onOAuthSubmit",
    () => oauth.onOAuthSubmit("c1", "state", ["files:read", "openid"], "u1"),
    {
      route: "POST /oauth2/authorize",
      body: ["client_id=c1", "state=state", "scope=files:read", "scope=openid"],
      headers: { ...headers, "X-Disable-Redirect": "true" },
      isOAuth: true,
      withRedirect: true,
    },
  ],
  [
    "onOAuthCancel",
    () => oauth.onOAuthCancel("c1", "state", "u1"),
    {
      route: "POST /oauth2/authorize",
      body: ["client_id=c1", "state=state"],
      headers: { ...headers, "X-Disable-Redirect": "true" },
      isOAuth: true,
      withRedirect: true,
    },
  ],
  [
    "generateDevelopToken",
    () => oauth.generateDevelopToken("c1", "s1", ["files:read", "openid"]),
    {
      route: "POST /oauth2/token",
      body: [
        "grant_type=personal_access_token",
        "client_id=c1",
        "client_secret=s1",
        "scope=files:read openid",
      ],
      headers: { ...headers, "X-Disable-Redirect": "true" },
      isOAuth: true,
    },
  ],
  [
    "revokeDeveloperToken",
    () => oauth.revokeDeveloperToken("t1", "c1", "s1"),
    {
      route: "POST /oauth2/revoke",
      body: ["token=t1", "client_id=c1", "client_secret=s1"],
      headers,
      isOAuth: true,
    },
  ],
  [
    "introspectDeveloperToken",
    () => oauth.introspectDeveloperToken("t1"),
    {
      route: "POST /oauth2/introspect",
      body: ["token=t1"],
      headers,
      isOAuth: true,
    },
  ],
];

const clearCookies = () =>
  document.cookie.split("; ").forEach((cookie) => {
    document.cookie = `${cookie.split("=")[0]}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  });

describe("oauth API requests", () => {
  beforeEach(() => {
    clearCookies();
    localStorage.clear();
    localStorage.setItem("x-signature", "signature");
    request.mockResolvedValue(answer);
  });

  it.each(cases)("%s", async (name, run, expected) => {
    if (name.startsWith("onOAuth"))
      localStorage.setItem("x-signature-u1", token(FUTURE));

    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  });

  it("sends no signature when there is none", async () => {
    localStorage.clear();

    await oauth.deleteClient("c1");

    expect(describeRequest(request.mock.calls[0])).toEqual({
      route: "DELETE /oauth2/clients/c1",
      isOAuth: true,
    });
  });

  it("leaves the caller's client untouched", async () => {
    await oauth.addClient(client);

    expect(client.logout_redirect_uri).toBe("https://a.b/logout");
  });

  it("turns the answer into the client the app works with", async () => {
    expect(await oauth.getClient("c1")).toMatchObject({
      clientId: "c1",
      clientSecret: "s1",
      scopes: ["files:read"],
    });

    request.mockResolvedValue({ data: [answer], page: 0, limit: 50 });

    expect(await oauth.getClientList(0, 50)).toMatchObject({
      data: [{ clientId: "c1" }],
      limit: 50,
    });
  });

  it("drops the invalidated consents and those without a client", async () => {
    request.mockResolvedValue({
      data: [
        { client: answer, invalidated: false, modified_at: "2026-01-01" },
        { client: answer, invalidated: true },
        { invalidated: false },
      ],
    });

    const { consents, data } = await oauth.getConsentList();

    expect(data).toHaveLength(3);
    expect(consents).toHaveLength(1);
    expect(consents[0]).toMatchObject({
      clientId: "c1",
      clientSecret: "",
      modifiedOn: "2026-01-01",
    });
  });

  it("stores a new signature under the user and as the current one", async () => {
    const issued = token(FUTURE);
    request.mockResolvedValue(issued);

    expect(await oauth.setOAuthJWTSignature("u1")).toBe(issued);
    expect(localStorage.getItem("x-signature-u1")).toBe(issued);
    expect(localStorage.getItem("x-signature")).toBe(issued);
  });

  it("reads back a stored signature until it expires", () => {
    expect(oauth.getOAuthJWTSignature("u1")).toBeUndefined();

    localStorage.setItem("x-signature-u1", token(1));
    expect(oauth.getOAuthJWTSignature("u1")).toBeUndefined();

    const valid = token(FUTURE);
    localStorage.setItem("x-signature-u1", valid);
    expect(oauth.getOAuthJWTSignature("u1")).toBe(valid);
  });
});
