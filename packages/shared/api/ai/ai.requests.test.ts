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
  getAuthToken: vi.fn(),
  resolveOAuthToken: vi.fn(),
  refreshOAuthToken: vi.fn(),
}));

import { KnowledgeType } from "./enums";
import * as ai from ".";

const documentAgent = {
  enabled: true,
  profileId: null,
  reasoning: "low" as const,
  maxToolCalls: 10,
  maxFileBytes: 1024,
  taskLog: true,
  taskLogFolderId: "15",
};

describe("AI requests", () => {
  beforeEach(() => {
    request.mockClear();
  });

  it.each([
    [
      "retryVectorization",
      () => ai.retryVectorization([5, 6]),
      { route: "POST /ai/vectorization/tasks", body: { files: [5, 6] } },
    ],
    ["getAIConfig", () => ai.getAIConfig(), { route: "GET /ai/config" }],
    [
      "getKnowledgeConfig",
      () => ai.getKnowledgeConfig(),
      { route: "GET /ai/config/vectorization" },
    ],
    [
      "updateKnowledgeConfig",
      () => ai.updateKnowledgeConfig(KnowledgeType.OpenAi, "key"),
      {
        route: "PUT /ai/config/vectorization",
        body: { type: KnowledgeType.OpenAi, key: "key" },
      },
    ],
    [
      "getDocumentAgentSettings",
      () => ai.getDocumentAgentSettings(),
      { route: "GET /ai/document-agent/settings" },
    ],
    [
      "updateDocumentAgentSettings",
      () => ai.updateDocumentAgentSettings(documentAgent),
      { route: "PUT /ai/document-agent/settings", body: documentAgent },
    ],
    [
      "getAIUserConfig",
      () => ai.getAIUserConfig(),
      { route: "GET /ai/config/user" },
    ],
    [
      "updateAIUserConfig",
      () => ai.updateAIUserConfig({ chatRecommendedModelVisible: false }),
      {
        route: "PUT /ai/config/user",
        body: { chatRecommendedModelVisible: false },
      },
    ],
  ])("%s", async (_name, run, expected) => {
    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  });
});
