// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it, vi } from "vitest";

// The real client unwraps the answer: an envelope with a total comes out as
// { total, items }, not as an array.
vi.mock("../client", async () => {
  const { default: AxiosClient } = await import("../../utils/axiosClient");
  const client = new AxiosClient();

  client.client!.defaults.adapter = async (config) => ({
    data: {
      response: [{ id: 7, url: "https://example.com" }],
      count: 1,
      total: 1,
    },
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  });

  return { request: client.request };
});

import { getKnowledgeWebsites } from ".";

describe("getKnowledgeWebsites", () => {
  it("gives the websites of the paged answer as an array", async () => {
    await expect(getKnowledgeWebsites(54)).resolves.toEqual([
      { id: 7, url: "https://example.com" },
    ]);
  });
});
