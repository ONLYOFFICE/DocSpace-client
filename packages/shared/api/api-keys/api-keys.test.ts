// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AxiosRequestConfig } from "axios";

const request = vi.fn(
  async (_options: AxiosRequestConfig): Promise<unknown> => undefined,
);

vi.mock("../client", () => ({
  request: (options: AxiosRequestConfig) => request(options),
}));

import {
  changeApiKeyStatus,
  createApiKey,
  deleteApiKey,
  getApiKeyPermissions,
  getApiKeys,
} from "./index";

const KEY_ID = "0b7f3c1e-6d7c-4f0e-9c55-3b0f1f3a2d11";

const sent = () => {
  expect(request).toHaveBeenCalledTimes(1);
  const { method, url, data, signal } = request.mock.calls[0][0];
  return {
    method: method?.toLowerCase(),
    url,
    body: typeof data === "string" ? JSON.parse(data) : data,
    signal,
  };
};

describe("api-keys", () => {
  beforeEach(() => {
    request.mockReset();
  });

  it("lists the keys and forwards the abort signal", async () => {
    const keys = [{ id: KEY_ID, name: "key" }];
    request.mockResolvedValue(keys);
    const { signal } = new AbortController();

    await expect(getApiKeys(signal)).resolves.toBe(keys);
    expect(sent()).toEqual({
      method: "get",
      url: "/keys",
      body: undefined,
      signal,
    });
  });

  it("creates a key", async () => {
    const key = { id: KEY_ID, name: "key", key: "sk-1" };
    request.mockResolvedValue(key);

    await expect(
      createApiKey({ name: "key", permissions: ["*"] }),
    ).resolves.toBe(key);
    expect(sent()).toEqual({
      method: "post",
      url: "/keys",
      body: { name: "key", permissions: ["*"] },
      signal: undefined,
    });
  });

  it("sends the lifetime of a new key", async () => {
    await createApiKey({ name: "key", expiresInDays: "30" });

    expect(Number(sent().body.expiresInDays)).toBe(30);
  });

  it("updates a key", async () => {
    request.mockResolvedValue(true);

    await expect(
      changeApiKeyStatus(KEY_ID, { isActive: false }),
    ).resolves.toBe(true);
    expect(sent()).toEqual({
      method: "put",
      url: `/keys/${KEY_ID}`,
      body: { isActive: false },
      signal: undefined,
    });
  });

  it("deletes a key", async () => {
    request.mockResolvedValue(true);

    await expect(deleteApiKey(KEY_ID)).resolves.toBe(true);
    expect(sent()).toEqual({
      method: "delete",
      url: `/keys/${KEY_ID}`,
      body: undefined,
      signal: undefined,
    });
  });

  it("lists the permissions and forwards the abort signal", async () => {
    request.mockResolvedValue(["*"]);
    const { signal } = new AbortController();

    await expect(getApiKeyPermissions(signal)).resolves.toEqual(["*"]);
    expect(sent()).toEqual({
      method: "get",
      url: "/keys/permissions",
      body: undefined,
      signal,
    });
  });

  it("rejects when the request fails", async () => {
    const error = new Error("denied");
    request.mockRejectedValue(error);

    await expect(getApiKeys()).rejects.toBe(error);
  });
});
