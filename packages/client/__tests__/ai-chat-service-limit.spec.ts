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

import type { Locator, Page } from "@playwright/test";

import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";
import {
  settingsHandler,
  TypeSettings,
  selfActivationStatusHandler,
  selfByTypeHandler,
  aiConfigHandler,
  aiChatStoreHandlers,
  aiChatSendWithStreamHandler,
  aiChatServiceLimitExceededEvent,
  rootHandler,
  filesSettingsHandler,
  roomListHandler,
  TypeRoomList,
} from "@docspace/shared/__mocks__/handlers";
import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";

// The reset time is rendered in the portal's timezone, which the mocked
// settings leave unset, so the browser's own zone decides it.
test.use({ sharedContextOptions: { timezoneId: "UTC" }, freshPage: true });
test.describe.configure({ mode: "default" });

/**
 * A round refused by an AI spending limit, in the AI Chat panel opened from
 * the rooms list header.
 *
 * The AI gateway relays the accounting service's 403 inside the stream and
 * the chat library turns it into a generic "auth" error. The answer keeps a
 * past-tense note (Shell's formatChatError), and the state goes to the
 * notice above the composer (useAiChatNotice), which names when the limit
 * resets and leaves sending open: the limit also resets with its period, and
 * nothing tells a regular user about it. Only admins can change the limit,
 * so the notice gives them a button to AI settings -> Limits; everyone else
 * is pointed to the Full admin. The limit comes as an "auth" error, which
 * the library never offers to retry.
 */

/** The rooms list (roomListHandler); its header carries the AI Chat button. */
const ROOMS_URL = "/rooms/shared/";
const LIMITS_URL = "/portal-settings/ai-settings/limits";
const DESKTOP = { width: 1440, height: 1024 };

/** The reset instant as the accounting service writes it. */
const RESET_AT = "2026-10-23 23:59:59Z";
/** The same instant the standard way, for an en-US account in UTC. */
const RESET_AT_SHOWN = "10/23/2026 11:59 PM";

/** Ids of the selfByTypeHandler accounts the two tests sign in as. */
const OWNER_ID = "66faa6e4-f133-11ea-b126-00ffeec8b4ef";
const REGULAR_USER_ID = "regular-user-id";

const errorBox = (page: Page) => page.getByTestId("chat-error");
const notice = (page: Page) => page.getByTestId("composer-notice");

/**
 * A chat without a remembered model raises the "Model updated" notice over the
 * picker; it has nothing to do with the limit, so it is marked as already
 * dismissed for the account (ModelUpdatedBanner's per-account flag).
 */
const dismissModelUpdatedNotice = (page: Page, userId: string) =>
  page.addInitScript((key) => {
    window.localStorage.setItem(key, "true");
  }, `ai_chat_model_updated_bar_dismissed_${userId}`);

/** Opens the rooms list, docks the AI Chat panel from the header and sends. */
const openChatAndSend = async (page: Page, baseUrl: string) => {
  await page.setViewportSize(DESKTOP);
  await page.goto(`${baseUrl}${ROOMS_URL}`);

  await page.getByTestId("ai-chat-button").click();
  await expect(page.getByTestId("ai-chat-slot")).toHaveAttribute(
    "data-open",
    "true",
  );

  await page.getByTestId("composer-input").fill("Summarize my rooms");
  await page.getByTestId("send-button").click();

  await expect(errorBox(page)).toBeVisible();
  await expect(notice(page)).toBeVisible();
};

/** The notice does not hold the composer: a new message can be sent. */
const expectSendingOpen = async (page: Page) => {
  await page.getByTestId("composer-input").fill("Try again");
  await expect(page.getByTestId("send-button")).toBeEnabled();
};

/**
 * Waits until the locator stops moving: the message list lays the error box
 * out over a few frames after it first appears.
 */
const waitToSettle = async (page: Page, locator: Locator) => {
  let previous = await locator.boundingBox();

  for (let attempt = 0; attempt < 30; attempt++) {
    await page.waitForTimeout(100);
    const current = await locator.boundingBox();

    if (
      previous &&
      current &&
      previous.x === current.x &&
      previous.y === current.y &&
      previous.width === current.width &&
      previous.height === current.height
    ) {
      return;
    }

    previous = current;
  }
};

/** The whole desktop window: navigation, the rooms list and the chat panel. */
const shootDesktop = async (page: Page, name: string) => {
  await waitToSettle(page, errorBox(page));
  await expectScreenshot(page, ["desktop", "ai-chat-service-limit", name]);
};

test.describe("AI chat: spending limit reached", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      filesSettingsHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedNoStandalone),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      aiConfigHandler(TEST_PORT),
      roomListHandler(TEST_PORT, TypeRoomList.ContextMenu),
      ...aiChatStoreHandlers(TEST_PORT),
      aiChatSendWithStreamHandler(TEST_PORT, [
        aiChatServiceLimitExceededEvent(RESET_AT),
      ]),
    );
  });

  test("an admin is told when it resets and is sent to the limits", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(selfByTypeHandler(TEST_PORT, "owner", "en-US"));
    await dismissModelUpdatedNotice(page, OWNER_ID);

    await openChatAndSend(page, baseUrl);

    await expect(page.getByTestId("chat-error-title")).toHaveText(
      "Response interrupted: the AI spending limit was reached",
    );
    // No Retry for an "auth" error.
    await expect(errorBox(page).getByRole("button")).toHaveCount(0);

    await expect(page.getByTestId("composer-notice-title")).toHaveText(
      "AI spending limit reached",
    );
    await expect(page.getByTestId("composer-notice-description")).toHaveText(
      `AI requests are paused until ${RESET_AT_SHOWN}. Raise the limit in the AI settings to continue now.`,
    );
    // The host's Button drops the library's data-testid, so the notice's
    // button is found by role.
    const action = notice(page).getByRole("button");
    await expect(action).toHaveCount(1);
    await expect(action).toHaveText("Change AI limit");

    await shootDesktop(page, "admin-change-limit.png");

    await expectSendingOpen(page);

    await action.click();
    await expect(page).toHaveURL(new RegExp(`${LIMITS_URL}$`));
  });

  test("a user is told when it resets and to contact the Full admin", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(selfByTypeHandler(TEST_PORT, "regular", "en-US"));
    await dismissModelUpdatedNotice(page, REGULAR_USER_ID);

    await openChatAndSend(page, baseUrl);

    await expect(page.getByTestId("chat-error-title")).toHaveText(
      "Response interrupted: the AI spending limit was reached",
    );
    await expect(errorBox(page).getByRole("button")).toHaveCount(0);

    await expect(page.getByTestId("composer-notice-title")).toHaveText(
      "AI spending limit reached",
    );
    await expect(page.getByTestId("composer-notice-description")).toHaveText(
      `AI requests are paused until ${RESET_AT_SHOWN}. Contact the Full admin to raise the limit.`,
    );
    await expect(notice(page).getByRole("button")).toHaveCount(0);

    await shootDesktop(page, "user-contact-admin.png");

    await expectSendingOpen(page);
  });
});
