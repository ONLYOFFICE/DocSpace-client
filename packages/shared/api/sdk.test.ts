// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";

const { requestAuthToken, isOAuthFrame } = vi.hoisted(() => ({
  requestAuthToken: vi.fn(),
  isOAuthFrame: vi.fn(() => false),
}));

vi.mock("../utils/oauthToken", () => ({
  isOAuthFrame,
  requestAuthToken,
  onAuthTokenPush: () => () => {},
}));

import { ApiKeysApi } from "@onlyoffice/docspace-api-sdk";

import AxiosClient from "../utils/axiosClient";

const adapter = vi.fn();

vi.mock("../utils/axiosClient", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../utils/axiosClient")>();

  return {
    ...original,
    default: class extends original.default {
      constructor() {
        super();
        clients.push(this);
      }
    },
  };
});

const clients = vi.hoisted((): AxiosClient[] => []);

import { interceptRoute, setAuthToken, setForbiddenHandler } from "./client";
import { call, createSdkApi, sdkOptions } from "./sdk";

const api = createSdkApi(ApiKeysApi);

const answer =
  (data: unknown, headers = {}) =>
  async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => ({
    data,
    status: 200,
    statusText: "OK",
    headers,
    config,
  });

const fail = (status: number, data?: unknown) => async () => {
  throw { response: { status, data } };
};

const sent = (index = 0): InternalAxiosRequestConfig =>
  adapter.mock.calls[index][0];

describe("SDK transport", () => {
  beforeEach(() => {
    adapter.mockReset();
    requestAuthToken.mockReset();
    isOAuthFrame.mockReturnValue(false);
    setForbiddenHandler(null);
    setAuthToken(null);
    clients.forEach(({ client }) => {
      if (client) client.defaults.adapter = adapter;
    });
  });

  it("sends the path without the prefix the base URL already has", async () => {
    adapter.mockImplementation(answer({ response: [] }));

    await call(api.getApiKeys());

    expect(sent().url).toBe("/keys");
    expect(sent().baseURL).toMatch(/\/api\/2\.0$/);
    expect(sent().method).toBe("get");
  });

  it("sends a JSON body once encoded", async () => {
    adapter.mockImplementation(answer({ response: {} }));

    await call(api.createApiKey({ createApiKeyRequestDto: { name: "key" } }));

    expect(sent().data).toBe('{"name":"key"}');
    expect(sent().headers.getContentType()).toContain("application/json");
  });

  it("unwraps the response envelope", async () => {
    adapter.mockImplementation(answer({ response: ["*"], count: 1 }));

    await expect(call(api.getAllPermissions())).resolves.toEqual(["*"]);
  });

  it("returns the items and the total of a paged list", async () => {
    adapter.mockImplementation(answer({ response: [1, 2], total: "7" }));

    await expect(call(api.getApiKeys())).resolves.toEqual({
      items: [1, 2],
      total: 7,
    });
  });

  it("returns an OAuth answer that has no envelope as it is", async () => {
    adapter.mockImplementation(answer({ client_id: "1" }));

    await expect(
      call(api.getApiKeys(sdkOptions({ isOAuth: true }))),
    ).resolves.toEqual({ client_id: "1" });
  });

  it("explains a failed OAuth request with its problem detail", async () => {
    adapter.mockImplementation(fail(400, { detail: "Limit reached" }));

    await expect(
      call(api.getApiKeys(sdkOptions({ isOAuth: true }))),
    ).rejects.toMatchObject({
      response: { data: { error: { message: "Limit reached" } } },
    });
  });

  it("rejects a 401 when the logout is skipped", async () => {
    adapter.mockImplementation(fail(401));

    await expect(
      call(api.getApiKeys(sdkOptions({ skipLogout: true }))),
    ).rejects.toMatchObject({ response: { status: 401 } });
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it("swallows a 401 when unauthorized is skipped", async () => {
    adapter.mockImplementation(fail(401));

    await expect(
      call(api.getApiKeys(sdkOptions({ skipUnauthorized: true }))),
    ).resolves.toBeUndefined();
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["calls the forbidden handler", {}, 1],
    ["skips it with skipForbidden", { skipForbidden: true }, 0],
    ["skips it with skipRedirect", { skipRedirect: true }, 0],
  ])("on a 403 in a room %s", async (_title, options, calls) => {
    window.history.replaceState({}, "", "/rooms/shared/1");
    const handler = vi.fn();
    setForbiddenHandler(handler);
    adapter.mockImplementation(fail(403));

    await expect(
      call(api.getApiKeys(sdkOptions(options))),
    ).rejects.toMatchObject({ response: { status: 403 } });
    expect(handler).toHaveBeenCalledTimes(calls);

    window.history.replaceState({}, "", "/");
  });

  it("repeats the request with a fresh OAuth token", async () => {
    isOAuthFrame.mockReturnValue(true);
    requestAuthToken.mockResolvedValue("fresh");
    setAuthToken("stale");
    adapter
      .mockImplementationOnce(fail(401))
      .mockImplementationOnce(answer({ response: ["*"] }));

    await expect(call(api.getAllPermissions())).resolves.toEqual(["*"]);
    expect(sent(1).url).toBe("/keys/permissions");
    expect(sent(1).headers.Authorization).toBe("Bearer fresh");
  });

  it("forwards the abort signal and extra headers", async () => {
    adapter.mockImplementation(answer({ response: [] }));
    const { signal } = new AbortController();

    await call(
      api.getApiKeys({ signal, headers: { "Request-Token": "token" } }),
    );

    expect(sent().signal).toBe(signal);
    expect(sent().headers["Request-Token"]).toBe("token");
  });

  it("does not send an aborted request", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      call(api.getApiKeys({ signal: controller.signal })),
    ).rejects.toMatchObject({ code: "ERR_CANCELED" });
    expect(adapter).not.toHaveBeenCalled();
  });

  it("lets a route mock answer", async () => {
    const release = interceptRoute({
      match: ({ url, method }) => url === "/keys" && method === "get",
      fulfill: () => ({ response: ["mock"] }),
    });

    await expect(call(api.getApiKeys())).resolves.toEqual(["mock"]);
    expect(adapter).not.toHaveBeenCalled();

    release();
  });

  it("rejects before sending when a path parameter is missing", async () => {
    await expect(
      call(api.deleteApiKey(JSON.parse("{}"))),
    ).rejects.toMatchObject({ name: "RequiredError" });
    expect(adapter).not.toHaveBeenCalled();
  });
});
