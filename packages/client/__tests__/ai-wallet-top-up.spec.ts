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

import type { Page } from "@playwright/test";

import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";
import {
  type AiChatProfile,
  aiChatAssignmentsHandler,
  aiChatProfilesListHandler,
  aiChatSendWithStreamHandler,
  aiChatStoreHandlers,
  aiConfigHandler,
  aiMetaFillHandler,
  entryMetadataHandler,
  filesSettingsHandler,
  myDocumentsHandler,
  myHandler,
  roomListHandler,
  rootHandler,
  selfActivationStatusHandler,
  TypeRoomList,
} from "@docspace/shared/__mocks__/handlers";
import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";
import { useSaasBilling } from "./helpers/billing";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

/**
 * The portal wallet running dry under an AI request. The Payer gets a
 * "Top up wallet" button - above the chat composer (useAiChatNotice) and in
 * the Metadata AI panel - and it opens the top-up dialog in place: the chat
 * and the panel stay where they are.
 */

const ROOMS_URL = "/rooms/shared/";
const MY_DOCUMENTS_URL = "/rooms/personal/filter?folder=12764";
const DOCX_ROW = "table-row-3";
const DESKTOP = { width: 1440, height: 1024 };

/** The selfByTypeHandler owner, who is also the Payer here. */
const OWNER_ID = "66faa6e4-f133-11ea-b126-00ffeec8b4ef";

/** A model of the portal's own AI: only its 402 means an empty wallet. */
const PORTAL_MODEL: AiChatProfile = {
  id: "33333333-3333-3333-3333-333333333333",
  name: "Portal model",
  providerType: "onlyoffice",
  baseUrl: "",
  modelId: "portal-model",
  capabilities: 257,
};

const WALLET_EMPTY_EVENT = {
  type: "message-incomplete",
  message: {
    role: "assistant",
    content: "",
    status: {
      type: "incomplete",
      reason: "error",
      error: {
        code: "insufficient_funds",
        message: "402 Insufficient funds",
      },
    },
    id: "00000000-0000-0000-0000-000000000001",
  },
};

const WALLET_EMPTY_ERROR = {
  error: "The model request failed",
  code: "insufficient_funds",
  providerMessage: "402 Insufficient funds",
};

const topUpAmount = (page: Page) =>
  page.getByTestId("top_up_amount_input").first();

test.describe("AI: top up an empty wallet in place", () => {
  test.beforeEach(({ mockRequest }) => {
    useSaasBilling(mockRequest, { user: "owner", payer: "self-owner" });
    mockRequest.use(
      rootHandler(TEST_PORT),
      filesSettingsHandler(TEST_PORT),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      aiChatProfilesListHandler(TEST_PORT, { profiles: [PORTAL_MODEL] }),
      aiChatAssignmentsHandler(TEST_PORT, {
        assignments: { Default: PORTAL_MODEL.id },
      }),
    );
  });

  test("the chat notice opens the top-up dialog over the chat", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      aiConfigHandler(TEST_PORT),
      roomListHandler(TEST_PORT, TypeRoomList.ContextMenu),
      aiChatSendWithStreamHandler(TEST_PORT, [WALLET_EMPTY_EVENT]),
      // The first handler of a call wins: the portal model goes ahead of the
      // bundle's own profiles and assignments.
      aiChatProfilesListHandler(TEST_PORT, { profiles: [PORTAL_MODEL] }),
      aiChatAssignmentsHandler(TEST_PORT, {
        assignments: { Default: PORTAL_MODEL.id },
      }),
      ...aiChatStoreHandlers(TEST_PORT),
    );
    await page.addInitScript((key) => {
      window.localStorage.setItem(key, "true");
    }, `ai_chat_model_updated_bar_dismissed_${OWNER_ID}`);

    await page.setViewportSize(DESKTOP);
    await page.goto(`${baseUrl}${ROOMS_URL}`);

    await page.getByTestId("ai-chat-button").click();
    await expect(page.getByTestId("ai-chat-slot")).toHaveAttribute(
      "data-open",
      "true",
    );

    await page.getByTestId("composer-input").fill("Summarize my rooms");
    await page.getByTestId("send-button").click();

    const notice = page.getByTestId("composer-notice");
    await expect(page.getByTestId("composer-notice-title")).toHaveText(
      "AI is paused",
    );

    const action = notice.getByRole("button");
    await expect(action).toHaveText("Top up wallet");
    await action.click();

    await expect(topUpAmount(page)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${ROOMS_URL}`));
    await expect(notice).toBeVisible();

    await expectScreenshot(page, [
      "desktop",
      "ai-wallet-top-up",
      "chat-top-up-dialog.png",
    ]);
  });

  test("the Metadata AI panel opens the top-up dialog and stays open", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      // Ahead of the folder handlers, whose route would answer these too.
      rootHandler(TEST_PORT),
      filesSettingsHandler(TEST_PORT),
      myHandler(TEST_PORT, true),
      myDocumentsHandler(TEST_PORT, true),
      entryMetadataHandler(TEST_PORT),
      aiMetaFillHandler(TEST_PORT, { status: 502, error: WALLET_EMPTY_ERROR }),
    );

    const aiConfigLoaded = page.waitForResponse((res) =>
      new URL(res.url()).pathname.endsWith("/ai/config"),
    );
    await page.setViewportSize(DESKTOP);
    await page.goto(`${baseUrl}${MY_DOCUMENTS_URL}`);

    const table = page.getByTestId("table-body");
    await expect(table).toBeVisible();
    await aiConfigLoaded;

    await table
      .getByTestId(DOCX_ROW)
      .getByTestId("context-menu-button")
      .first()
      .click();
    await page.getByTestId("option_ai-tools").hover();
    await page.getByTestId("option_fill-metadata-ai").click();

    const panel = page.getByTestId("metadata_ai_panel");
    await panel.getByTestId("metadata_ai_run_button").click();

    await expect(panel.getByTestId("metadata_ai_wallet_notice")).toContainText(
      "AI is paused",
    );
    await panel.getByTestId("metadata_ai_top_up_button").click();

    await expect(topUpAmount(page)).toBeVisible();
    await expect(panel.getByTestId("metadata_ai_wallet_notice")).toBeVisible();

    await expectScreenshot(page, [
      "desktop",
      "ai-wallet-top-up",
      "metadata-top-up-dialog.png",
    ]);
  });
});
