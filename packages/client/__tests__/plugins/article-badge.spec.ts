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
  roomListHandler,
  roomsNewsHandler,
  selfActivationStatusHandler,
  settingsHandler,
  TypeRoomList,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import {
  expectElementScreenshot,
  expectScreenshot,
  type WorkerFixture,
} from "@docspace/shared/__mocks__/e2e";

import { TEST_PORT } from "../fixtures/base";
import { expect, test } from "../fixtures/shared-page";
import { fakePlugins, openWithPlugins } from "../helpers/plugins";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const MESSENGER = { name: "messenger" };
const OFFLINE = { name: "offline" };
const PAGE_URL = "/rooms/personal/filter?folder=12764";

const ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><path d="M2 3h16v11H8l-4 4v-4H2z"/></svg>';

const MESSENGER_ITEMS = `
const today = new Date().setHours(9, 30, 0, 0);

const message = (id, title, minutes) => ({
  id,
  title,
  date: new Date(today - minutes * 60000).toISOString(),
  text: "Message of " + title,
  onClick: () => ({
    actions: ["show-toast"],
    toastProps: [{ type: "success", title: "Opened " + title }],
  }),
});

const markAsRead = (key) => async () => {
  items.set(key, { ...items.get(key), count: 0 });
  return { actions: ["update-article-badge-items"] };
};

const item = (key, section, count, messages) => [
  key,
  {
    key,
    section,
    label: "Messenger",
    count,
    notifications: {
      onLoad: async () => ({ notifications: messages }),
      onMarkAsRead: markAsRead(key),
    },
  },
];

const items = new Map([
  item("rooms-chats", "rooms", 4, [
    message("design", "Design team", 0),
    message("kate", "Kate Morgan", 5),
    message("sales", "Sales", 10),
    {
      ...message("board", "Board", 15),
      attachments: [
        {
          title: "Minutes.docx",
          onLocationClick: () => ({
            actions: ["show-toast"],
            toastProps: [{ type: "success", title: "Opened its room" }],
          }),
        },
      ],
    },
  ]),
]);
`;

const OFFLINE_ITEMS = `
const items = new Map([
  [
    "offline-tasks",
    {
      key: "offline-tasks",
      section: "rooms",
      label: "Tasks",
      count: 1,
      notifications: { onLoad: () => Promise.reject(new Error("offline")) },
    },
  ],
]);
`;

const ROOM_CHATS = { name: "room-chats" };

const ROOM_CHATS_ITEMS = `
const message = (roomId, title) => ({
  id: "chat-" + roomId,
  roomId,
  title,
  date: new Date().toISOString(),
  text: "Ann: hello",
  onClick: () => ({
    actions: ["show-toast"],
    toastProps: [{ type: "success", title: "Opened " + title }],
  }),
});

const items = new Map([
  [
    "room-chats",
    {
      key: "room-chats",
      section: "rooms",
      label: "Room chat",
      count: 2,
      rooms: { 10: 3, 11: 1 },
      notifications: {
        onLoad: async () => ({
          notifications: [message("10", "First room"), message("11", "Second room")],
        }),
        onMarkAsRead: async () => {},
      },
    },
  ],
]);
`;

const SOURCES: Record<string, string> = {
  messenger: MESSENGER_ITEMS,
  offline: OFFLINE_ITEMS,
  "room-chats": ROOM_CHATS_ITEMS,
};

const pluginSource = ({ name }: { name: string }) => `
${SOURCES[name]}

export default {
  status: "active",
  onLoadCallback: async () => {},
  updateStatus: () => {},
  getStatus: () => "active",
  setOnLoadCallback: () => {},
  articleBadgeItems: items,
  addArticleBadgeItem: (item) => items.set(item.key, item),
  getArticleBadgeItems: () => items,
  updateArticleBadgeItem: (item) => items.set(item.key, item),
};
`;

const ROOMS_ID = "2002";

const badge = (page: Page, itemId: string) =>
  page
    .locator(`[data-item-id="${itemId}"]`)
    .locator("xpath=ancestor::li[1]")
    .getByTestId("badge");

const panel = (page: Page) => page.locator(".new-files-panel");

const group = (page: Page, label: string) =>
  panel(page).getByRole("region", { name: label });

type PortalFixtures = {
  mockRequest: WorkerFixture;
  page: Page;
  baseUrl: string;
};

test.describe("Plugin messages in the portal's sections", () => {
  const openPortal = async (
    { mockRequest, page, baseUrl }: PortalFixtures,
    plugins: { name: string }[],
    roomsRootNew = 0,
  ) => {
    mockRequest.use(
      rootHandler(TEST_PORT, { roomsRootNew }),
      roomsNewsHandler(TEST_PORT, [{ roomId: 31, title: "Contracts" }]),
      filesSettingsHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      myHandler(TEST_PORT, true),
      myDocumentsHandler(TEST_PORT, true),
      ...fakePlugins(plugins, "ArticleBadge", pluginSource, ICON_SVG),
    );

    await openWithPlugins(page, `${baseUrl}${PAGE_URL}`, plugins);
  };

  test("A section with no new files shows the plugin's messages, and marking them as read clears its badge", async ({
    mockRequest,
    page,
    baseUrl,
  }) => {
    await openPortal({ mockRequest, page, baseUrl }, [MESSENGER]);

    await expect(badge(page, ROOMS_ID)).toHaveText("4");
    await badge(page, ROOMS_ID).click();

    const messages = group(page, "Messenger");
    await expect(messages).toHaveText(/Design team.*Kate Morgan.*Sales/);
    await expect(messages).not.toContainText("Board");

    await page.mouse.move(0, 0);
    await expectScreenshot(page, [
      "desktop",
      "plugins-article-badge",
      "article-badge_messages.png",
    ]);

    await messages.locator(".more-items__link").click();
    await expect(messages).toContainText("Board");

    await panel(page).getByTestId("mark_as_read_button").click();

    await expect(panel(page)).toHaveCount(0);
    await expect(badge(page, ROOMS_ID)).toHaveCount(0);
  });

  test("A section with new files adds the messages to its count and lists them above the files", async ({
    mockRequest,
    page,
    baseUrl,
  }) => {
    await openPortal({ mockRequest, page, baseUrl }, [MESSENGER, OFFLINE], 2);

    await expect(badge(page, ROOMS_ID)).toHaveText("7");
    await badge(page, ROOMS_ID).click();

    await expect(
      page.getByTestId("toast-content").filter({ hasText: "Tasks" }),
    ).toContainText("Something went wrong.");
    await expect(group(page, "Tasks")).toHaveCount(0);
    await expect(panel(page)).toHaveText(/Messenger.*Design team.*Contracts/);

    await page.mouse.move(0, 0);
    await expectElementScreenshot(panel(page), [
      "desktop",
      "plugins-article-badge",
      "article-badge_messages-and-files.png",
    ]);
  });

  test("The panel opens inside a window with no room for the whole panel beside, above or below the badge", async ({
    mockRequest,
    page,
    baseUrl,
  }) => {
    const window = { width: 630, height: 700 };
    await page.setViewportSize(window);
    await openPortal({ mockRequest, page, baseUrl }, [MESSENGER]);

    await page.getByRole("button", { name: "Show menu" }).click();
    await badge(page, ROOMS_ID).click();
    await expect(group(page, "Messenger")).toContainText("Design team");

    const { x, y, width, height } = (await panel(page).boundingBox())!;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(x + width).toBeLessThanOrEqual(window.width);
    expect(y + height).toBeLessThanOrEqual(window.height);
  });

  test("A message runs its plugin's action and closes the panel", async ({
    mockRequest,
    page,
    baseUrl,
  }) => {
    await openPortal({ mockRequest, page, baseUrl }, [MESSENGER]);

    await badge(page, ROOMS_ID).click();
    await page.getByTestId("plugin_notification_kate").click();

    await expect(page.getByText("Opened Kate Morgan")).toBeVisible();
    await expect(panel(page)).toHaveCount(0);
  });

  test("The location of an attachment that has no other action is opened from the keyboard", async ({
    mockRequest,
    page,
    baseUrl,
  }) => {
    await openPortal({ mockRequest, page, baseUrl }, [MESSENGER]);

    await badge(page, ROOMS_ID).click();
    await group(page, "Messenger").locator(".more-items__link").click();
    await page.mouse.move(0, 0);

    const board = page.getByTestId("plugin_notification_board");
    const location = board.getByRole("button", { name: "Open location" });
    await expect(location).toHaveCSS("opacity", "0");

    await board.getByRole("button", { name: "Message of Board" }).focus();
    await page.keyboard.press("Tab");

    await expect(location).toBeFocused();
    await expect(location).toHaveCSS("opacity", "1");
    await page.keyboard.press("Enter");

    await expect(page.getByText("Opened its room")).toBeVisible();
    await expect(panel(page)).toHaveCount(0);
  });

  test("A room in the list has the plugin's number, and its panel lists the messages of that room only", async ({
    mockRequest,
    page,
    baseUrl,
  }) => {
    await openPortal({ mockRequest, page, baseUrl }, [ROOM_CHATS]);
    mockRequest.use(roomListHandler(TEST_PORT, TypeRoomList.ContextMenu));
    await openWithPlugins(page, `${baseUrl}/rooms/shared/`, [ROOM_CHATS]);

    await expect(badge(page, ROOMS_ID)).toHaveText("2");

    const rows = page.getByTestId("table-body");
    const numbers = rows.locator(".new-items");
    await expect(numbers).toHaveText(["3", "1"]);

    await numbers.first().click();
    await expect(group(page, "Room chat")).toContainText("First room");
    await expect(panel(page)).not.toContainText("Second room");
    await expect(panel(page).getByTestId("mark_as_read_button")).toHaveCount(0);

    await page.getByTestId("plugin_notification_chat-10").click();
    await expect(page.getByText("Opened First room")).toBeVisible();
    await expect(panel(page)).toHaveCount(0);
  });
});
