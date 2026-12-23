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

import {
  filesSettingsHandler,
  myDocumentsHandler,
  myHandler,
  rootHandler,
  selfActivationStatusHandler,
  settingsHandler,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import {
  expectElementScreenshot,
  expectScreenshot,
} from "@docspace/shared/__mocks__/e2e";

import { TEST_PORT } from "../fixtures/base";
import { expect, test } from "../fixtures/shared-page";
import { fakePlugins, openWithPlugins } from "../helpers/plugins";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const PLUGIN = { name: "messenger" };
const PAGE_URL = "/rooms/personal/filter?folder=12764";

const CHAT_KEY = "messenger-chat";
const PLAIN_KEY = "messenger-plain";
const BROKEN_KEY = "messenger-broken";
const MAIL_KEY = "messenger-mail";
const INBOX_KEY = "messenger-mail-inbox";

const ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><path d="M2 3h16v11H8l-4 4v-4H2z"/></svg>';

const messengerSource = () => `
import { jsx } from "react/jsx-runtime";

const daysAgo = (days) => {
  const date = new Date();
  date.setHours(9, 30, 0, 0);
  date.setDate(date.getDate() - days);
  return date.toISOString();
};

const item = (key, label, extra) => [
  key,
  {
    key,
    label,
    icon: "icon.svg",
    appears: ["Files"],
    component: () => jsx("p", { id: key + "-page", children: "Page of " + key }),
    ...extra,
  },
];

const inbox = (badge) => ({
  key: "messenger-mail-inbox",
  label: "Inbox",
  icon: "icon.svg",
  component: () => jsx("p", { id: "messenger-mail-inbox-page", children: "Inbox" }),
  badge,
  notifications: {
    onLoad: async () => ({
      notifications: [{ id: "invoice", date: daysAgo(0), title: "Invoice 17" }],
    }),
    onMarkAsRead: () => {
      entries.set("messenger-mail", { ...entries.get("messenger-mail"), items: [inbox(0)] });
      return { actions: ["update-article-navigation-items"] };
    },
  },
});

const entries = new Map([
  item("messenger-chat", "Chat", {
    badge: 4,
    notifications: {
      onLoad: async () => ({
        notifications: [
          {
            id: "support",
            date: daysAgo(1),
            title: "Support",
            text: "Ticket 4821 was escalated",
          },
          {
            id: "kate",
            date: daysAgo(0),
            title: "Kate Morgan",
            text: "The final numbers for the fourth quarter are in the attachment. Can you look through them today and tell me whether the travel budget still fits, before I send the sheet to finance?",
            avatar: "",
            attachments: [
              {
                title: "Q4 budget.xlsx",
                icon: "icon.svg",
                onClick: () => ({
                  actions: ["show-toast"],
                  toastProps: [{ type: "success", title: "Opened the budget" }],
                }),
                onLocationClick: () => ({
                  actions: ["show-toast"],
                  toastProps: [{ type: "success", title: "Opened its room" }],
                }),
              },
            ],
            onClick: () => ({
              actions: ["navigate"],
              navigatePath: "/p/messenger-chat",
            }),
          },
        ],
      }),
      onMarkAsRead: async () => {
        entries.set("messenger-chat", { ...entries.get("messenger-chat"), badge: 0 });
        return { actions: ["update-article-navigation-items"] };
      },
    },
  }),
  item("messenger-plain", "Plain", { badge: 7 }),
  item("messenger-broken", "Broken", {
    badge: 1,
    notifications: { onLoad: () => Promise.reject(new Error("offline")) },
  }),
  item("messenger-mail", "Mail", { items: [inbox(2)] }),
]);

export default {
  status: "active",
  onLoadCallback: async () => {},
  updateStatus: () => {},
  getStatus: () => "active",
  setOnLoadCallback: () => {},
  articleNavigationItems: entries,
  addArticleNavigationItem: (item) => entries.set(item.key, item),
  getArticleNavigationItems: () => entries,
  updateArticleNavigationItem: (item) => entries.set(item.key, item),
};
`;

const badge = (page: Page, key: string) =>
  page
    .locator(`[data-item-id="plugin-navigation-${key}"]`)
    .locator("xpath=ancestor::li[1]")
    .getByTestId("badge");

const panel = (page: Page) => page.locator(".new-files-panel");

const message = (page: Page, id: string) =>
  page.getByTestId(`plugin_notification_${id}`);

/** Opens a panel right after another one closed: a badge ignores clicks for a moment then. */
const openPanel = (page: Page, key: string) =>
  expect(async () => {
    await badge(page, key).click();
    await expect(panel(page)).toBeVisible({ timeout: 500 });
  }).toPass();

test.describe("Plugin notifications in the sidebar", () => {
  test.beforeEach(async ({ mockRequest, page, baseUrl }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      filesSettingsHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      myHandler(TEST_PORT, true),
      myDocumentsHandler(TEST_PORT, true),
      ...fakePlugins([PLUGIN], "ArticleNavigation", messengerSource, ICON_SVG),
    );

    await openWithPlugins(page, `${baseUrl}${PAGE_URL}`, [PLUGIN]);
  });

  test("The badge opens the messages by day, and marking them as read clears it", async ({
    page,
  }) => {
    await expect(badge(page, CHAT_KEY)).toHaveText("4");
    await badge(page, CHAT_KEY).click();

    await expect(message(page, "kate")).toContainText("Q4 budget.xlsx");
    await expect(panel(page)).toHaveText(/Today.*Kate Morgan.*Yesterday.*Support/s);

    await page.mouse.move(0, 0);
    await expectScreenshot(page, [
      "desktop",
      "plugins-article-notifications",
      "article-notifications_messages.png",
    ]);

    await panel(page).getByTestId("mark_as_read_button").click();

    await expect(panel(page)).toHaveCount(0);
    await expect(badge(page, CHAT_KEY)).toHaveCount(0);
  });

  test("A message opens the page its plugin names and closes the panel", async ({
    page,
  }) => {
    await badge(page, CHAT_KEY).click();
    await message(page, "kate").getByText("Kate Morgan").click();

    await page.waitForURL("**/p/messenger-chat");
    await expect(page.locator(`#${CHAT_KEY}-page`)).toBeVisible();
    await expect(panel(page)).toHaveCount(0);
  });

  test("An attachment runs its own actions: the file on a click, its location on the icon shown on hover", async ({
    page,
  }) => {
    await badge(page, CHAT_KEY).click();
    await message(page, "kate").getByText("Q4 budget.xlsx").click();

    await expect(page.getByText("Opened the budget")).toBeVisible();
    await expect(panel(page)).toHaveCount(0);

    await openPanel(page, CHAT_KEY);
    const location = message(page, "kate").getByRole("button", {
      name: "Open location",
    });
    await expect(location).toHaveCSS("opacity", "0");

    await message(page, "kate").getByText("Q4 budget.xlsx").hover();
    await expect(location).toHaveCSS("opacity", "1");
    await expectElementScreenshot(message(page, "kate"), [
      "desktop",
      "plugins-article-notifications",
      "article-notifications_attachment-hover.png",
    ]);
    await location.click();

    await expect(page.getByText("Opened its room")).toBeVisible();
    await expect(panel(page)).toHaveCount(0);
  });

  test("A plugin that fails to load closes its own panel with an error toast", async ({
    page,
  }) => {
    await badge(page, BROKEN_KEY).click();

    await expect(
      page.getByTestId("toast-content").filter({ hasText: "Broken" }),
    ).toContainText("Something went wrong.");
    await expect(panel(page)).toHaveCount(0);

    await openPanel(page, CHAT_KEY);
    await expect(message(page, "support")).toBeVisible();
  });

  test("A sub-item opens its own messages, and marking them as read clears its counter", async ({
    page,
  }) => {
    await page
      .locator(`[data-item-id="plugin-navigation-${MAIL_KEY}"]`)
      .click();
    await expect(badge(page, INBOX_KEY)).toHaveText("2");

    await openPanel(page, INBOX_KEY);
    await expect(message(page, "invoice")).toContainText("Invoice 17");

    await page.mouse.move(0, 0);
    await expectScreenshot(page, [
      "desktop",
      "plugins-article-notifications",
      "article-notifications_sub-item.png",
    ]);

    await page.getByTestId("mark_as_read_button").click();

    await expect(panel(page)).toHaveCount(0);
    await expect(badge(page, INBOX_KEY)).toHaveCount(0);
    await expect(badge(page, CHAT_KEY)).toHaveText("4");
  });

  test("A counter without notifications opens nothing", async ({ page }) => {
    await expect(badge(page, PLAIN_KEY)).toHaveText("7");
    await badge(page, PLAIN_KEY).click();
    await badge(page, CHAT_KEY).click();

    await expect(panel(page)).toHaveCount(1);
    await expect(message(page, "kate")).toBeVisible();
  });
});
