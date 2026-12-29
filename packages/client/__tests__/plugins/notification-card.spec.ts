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
  type PlaywrightWebSocketMock,
} from "@docspace/shared/__mocks__/e2e";

import { TEST_PORT } from "../fixtures/base";
import { expect, test } from "../fixtures/shared-page";
import { fakePlugins, openWithPlugins } from "../helpers/plugins";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const PAGE_URL = "/rooms/personal/filter?folder=12764";

const CALLS = {
  name: "calls",
  card: `{
    id: "call-42",
    avatar: "",
    title: "Alice Sherman is calling",
    text: "Video call",
    buttons: [
      { label: "Accept", primary: true, onClick: () => toast("Call accepted") },
      { label: "Decline", onClick: () => toast("Call declined") },
    ],
    onClose: () => toast("Call missed"),
  }`,
};

const APPROVALS = {
  name: "approvals",
  card: `{
    id: "contract",
    title: "Supply contract needs your approval",
    text: "Legal department, until Friday",
    buttons: [{ label: "Open", onClick: () => toast("Contract opened") }],
  }`,
};

const INVITES = {
  name: "invites",
  card: `{
    id: "invite",
    title: "Kate Morgan invites you to a room",
    text: "Marketing",
    buttons: [{ label: "Join", primary: true, onClick: () => toast("Joined") }],
  }`,
};

const TASKS = {
  name: "tasks",
  card: `{
    id: "task",
    title: "Add the task to the list?",
    buttons: [{
      label: "Add",
      primary: true,
      onClick: () => ({
        actions: ["show-create-dialog-modal"],
        createDialogProps: {
          title: "New task",
          startValue: "Task",
          visible: true,
          isCreateDialog: true,
          isCloseAfterCreate: true,
          onSave: (e, value) => toast("Saved: " + value),
        },
      }),
    }],
  }`,
};

const PLUGINS = [CALLS, APPROVALS, INVITES, TASKS];

const ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><path d="M2 3h16v11H8l-4 4v-4H2z"/></svg>';

const pluginSource = ({ name, card }: typeof CALLS) => `
const toast = (title) => ({
  actions: ["show-toast"],
  toastProps: [{ type: "success", title }],
});

const card = ${card};

export default {
  status: "active",
  onLoadCallback: async () => {},
  updateStatus: () => {},
  getStatus: () => "active",
  setOnLoadCallback: () => {},
  setModuleEvents: (events) => {
    events.on("${name}", "ask", () => ({
      actions: ["show-notification-card"],
      notificationCardProps: card,
    }));
    events.on("${name}", "answered", () => ({
      actions: ["close-notification-card"],
      notificationCardId: card.id,
    }));
  },
};
`;

const card = (page: Page, { name }: { name: string }) =>
  page.getByTestId(`plugin_notification_card_${name}`);

const toast = (page: Page, text: string) =>
  page.getByTestId("toast-content").filter({ hasText: text });

const send = (
  wsMock: PlaywrightWebSocketMock,
  { name }: { name: string },
  event: "ask" | "answered",
) => wsMock.emitSocketEvent(`plugin:${name}:${event}`, { message: "" });

// The plugin may not listen yet when the page has just opened; the same card
// asked for twice only updates itself.
const ask = (
  page: Page,
  wsMock: PlaywrightWebSocketMock,
  plugin: { name: string },
) =>
  expect(async () => {
    send(wsMock, plugin, "ask");
    await expect(card(page, plugin)).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 15000 });

const taskName = (page: Page) => page.getByTestId("new_folder_text_input");

const expectTaskNotSaved = async (page: Page) => {
  await taskName(page).fill("Report");
  await page.keyboard.press("Enter");

  await expect(toast(page, "Saved: Report")).toBeVisible();
  await expect(toast(page, "Saved: Task")).toHaveCount(0);
};

test.describe("Notification cards of plugins", () => {
  test.beforeEach(async ({ mockRequest, wsMock, page, baseUrl }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      filesSettingsHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins, {
        socketUrl: "/socket.io",
      }),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      myHandler(TEST_PORT, true),
      myDocumentsHandler(TEST_PORT, true),
      ...fakePlugins(PLUGINS, "", pluginSource, ICON_SVG),
    );

    await wsMock.setupWebSocketMock();
    await openWithPlugins(page, `${baseUrl}${PAGE_URL}`, PLUGINS);
    await expect
      .poll(() => wsMock.isWebSocketConnected(), { timeout: 15000 })
      .toBe(true);
  });

  test("Cards of two plugins stand over the page, and an answer closes its card and shows its toast under the other", async ({
    page,
    wsMock,
  }) => {
    await ask(page, wsMock, CALLS);
    await ask(page, wsMock, APPROVALS);

    await expectScreenshot(page, [
      "desktop",
      "plugins-notification-card",
      "notification-card_two-plugins.png",
    ]);

    await card(page, CALLS).getByRole("button", { name: "Accept" }).click();

    await expect(card(page, CALLS)).toHaveCount(0);
    await expect(toast(page, "Call accepted")).toBeVisible();

    const cardBox = await card(page, APPROVALS).boundingBox();
    const toastBox = await toast(page, "Call accepted").boundingBox();
    expect(toastBox!.y).toBeGreaterThan(cardBox!.y + cardBox!.height);
  });

  test("A card answered elsewhere is taken back by its plugin and is not reported as missed", async ({
    page,
    wsMock,
  }) => {
    await ask(page, wsMock, CALLS);
    await ask(page, wsMock, APPROVALS);

    send(wsMock, CALLS, "answered");

    await expect(card(page, CALLS)).toHaveCount(0);
    await card(page, APPROVALS).getByRole("button", { name: "Open" }).click();
    await expect(toast(page, "Contract opened")).toBeVisible();
    await expect(toast(page, "Call missed")).toHaveCount(0);
  });

  test("A card stands above an open dialog and is answered without closing it", async ({
    page,
    wsMock,
  }) => {
    await page.getByTestId("main-button").first().click();
    await page.getByText("Folder", { exact: true }).first().click();

    const folderName = page.getByTestId("new_folder_text_input");
    await expect(folderName).toBeVisible();

    await ask(page, wsMock, CALLS);
    await card(page, CALLS).getByRole("button", { name: "Decline" }).click();

    await expect(toast(page, "Call declined")).toBeVisible();
    await expect(folderName).toBeVisible();
  });

  test("A card takes no focus, and Escape inside it closes it without an answer", async ({
    page,
    wsMock,
  }) => {
    await ask(page, wsMock, CALLS);

    const close = card(page, CALLS).getByRole("button", { name: "Close" });
    const accept = card(page, CALLS).getByRole("button", { name: "Accept" });

    await expect(card(page, CALLS).locator(":focus")).toHaveCount(0);

    await close.focus();
    await page.keyboard.press("Tab");
    await expect(accept).toBeFocused();
    await page.keyboard.press("Escape");

    await expect(card(page, CALLS)).toHaveCount(0);
    await expect(toast(page, "Call missed")).toBeVisible();
  });

  test("A double click answers one card, not the next one that takes its place", async ({
    page,
    wsMock,
  }) => {
    await ask(page, wsMock, APPROVALS);
    await ask(page, wsMock, INVITES);

    const join = card(page, INVITES).getByRole("button", { name: "Join" });

    await card(page, APPROVALS).getByRole("button", { name: "Open" }).dblclick();

    await expect(toast(page, "Contract opened")).toBeVisible();
    await expect(card(page, APPROVALS)).toHaveCount(0);
    await expect(join.and(page.locator(":hover"))).toBeVisible();
    await expect(toast(page, "Joined")).toHaveCount(0);
  });

  test("Enter on an answer does not confirm the dialog that the answer opens", async ({
    page,
    wsMock,
  }) => {
    await ask(page, wsMock, TASKS);
    await card(page, TASKS).getByRole("button", { name: "Add" }).focus();

    await page.keyboard.down("Enter");
    await expect(taskName(page)).toBeVisible();
    await page.keyboard.up("Enter");

    await expectTaskNotSaved(page);
  });

  test("Enter on an answer does not confirm the dialog under the card", async ({
    page,
    wsMock,
  }) => {
    await ask(page, wsMock, TASKS);
    await card(page, TASKS).getByRole("button", { name: "Add" }).click();
    await expect(taskName(page)).toBeVisible();

    await ask(page, wsMock, CALLS);
    await card(page, CALLS).getByRole("button", { name: "Accept" }).focus();
    await page.keyboard.press("Enter");
    await expect(toast(page, "Call accepted")).toBeVisible();

    await expectTaskNotSaved(page);
  });

  test("Enter held on a card does not open the folder selected on the page", async ({
    page,
    wsMock,
  }) => {
    const url = page.url();
    await page.keyboard.press("ArrowDown");

    for (const [button, answer] of [
      ["Accept", "Call accepted"],
      ["Close", "Call missed"],
    ]) {
      await ask(page, wsMock, CALLS);
      await card(page, CALLS).getByRole("button", { name: button }).focus();

      for (let i = 0; i < 5; i++) await page.keyboard.down("Enter");
      await expect(toast(page, answer)).toBeVisible();
      await page.keyboard.up("Enter");

      await expect(page).toHaveURL(url);
    }

    await page.keyboard.press("Enter");
    await expect(page).not.toHaveURL(url);
  });

  test.describe("in the dark theme", () => {
    test.use({ colorScheme: "dark" });

    test("A card is drawn in the dark theme", async ({ page, wsMock }) => {
      await ask(page, wsMock, CALLS);

      await expectElementScreenshot(card(page, CALLS), [
        "desktop",
        "plugins-notification-card",
        "notification-card_dark.png",
      ]);
    });
  });

  test.describe("on a low screen", () => {
    test.use({ viewport: { width: 780, height: 360 } });

    test("The cards scroll to the last one and leave room for its toast", async ({
      page,
      wsMock,
    }) => {
      await ask(page, wsMock, CALLS);
      await ask(page, wsMock, APPROVALS);
      await ask(page, wsMock, INVITES);

      const join = card(page, INVITES).getByRole("button", { name: "Join" });
      await expect(join).not.toBeInViewport();

      await expectScreenshot(page, [
        "mobile",
        "plugins-notification-card",
        "notification-card_low-screen.png",
      ]);

      await card(page, CALLS).hover();
      await page.mouse.wheel(0, 600);
      await expect(join).toBeInViewport({ ratio: 1 });

      await join.click();
      await expect(toast(page, "Joined")).toBeInViewport({ ratio: 1 });
    });
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 375, height: 800 } });

    test("A card takes the width of the screen", async ({ page, wsMock }) => {
      await ask(page, wsMock, CALLS);

      await expectScreenshot(page, [
        "mobile",
        "plugins-notification-card",
        "notification-card_phone.png",
      ]);
    });
  });
});
