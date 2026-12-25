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
import { http } from "msw";

import {
  filesSettingsHandler,
  roomListResolver,
  selfActivationStatusHandler,
  settingsHandler,
  TypeRoomList,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import {
  expectScreenshot,
  type WorkerFixture,
} from "@docspace/shared/__mocks__/e2e";

import { TEST_PORT } from "../fixtures/base";
import { expect, test } from "../fixtures/shared-page";
import { fakePlugins, openWithPlugins } from "../helpers/plugins";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const MEETINGS = { name: "meetings" };
const APPROVALS = { name: "approvals" };
const PAGE_URL = "/rooms/shared/filter";
const LONG_NAME_ROOM_ID = 33;
const ROOM_ID = 40;
const COUNTED_ROOM_ID = 41;
const PHONE = { width: 428, height: 830 };

const ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><path d="M1 4h9v8H1zM11 7l4-2v6l-4-2z"/></svg>';

const MEETINGS_ITEMS = `
let people = 3;

const showPeople = () => {
  items.set("meetings", {
    key: "meetings",
    rooms: {
      ${LONG_NAME_ROOM_ID}: {
        icon: "icon.svg",
        label: "A long state",
        tooltip: "Meeting of the whole company",
      },
      ${COUNTED_ROOM_ID}: {
        icon: "icon.svg",
        label: 12,
        tooltip: "Weekly meeting",
      },
      ${ROOM_ID}: {
        icon: "icon.svg",
        label: people,
        tooltip: "Meeting is running",
        onClick: () => {
          people += 1;
          showPeople();

          return {
            actions: ["show-toast", "update-item-badge-items"],
            toastProps: [{ type: "success", title: "Joined the meeting" }],
          };
        },
      },
    },
  });
};

const items = new Map();
showPeople();
`;

const APPROVALS_ITEMS = `
const items = new Map([
  [
    "approvals",
    {
      key: "approvals",
      rooms: { ${ROOM_ID}: { icon: "icon.svg", tooltip: "Waiting for approval" } },
    },
  ],
]);
`;

const pluginSource = ({ name }: { name: string }) => `
${name === MEETINGS.name ? MEETINGS_ITEMS : APPROVALS_ITEMS}

export default {
  status: "active",
  onLoadCallback: async () => {},
  updateStatus: () => {},
  getStatus: () => "active",
  setOnLoadCallback: () => {},
  itemBadgeItems: items,
  addItemBadgeItem: (item) => items.set(item.key, item),
  getItemBadgeItems: () => items,
  updateItemBadgeItem: (item) => items.set(item.key, item),
};
`;

const roomsWithOwnBadgesHandler = () =>
  http.get("*/files/rooms*", async ({ request }) => {
    const { response } = await roomListResolver(
      TypeRoomList.IsDefault,
      undefined,
      request,
    ).json();

    return Response.json({
      response: {
        ...response,
        folders: response.folders.map((room: { id: number }) =>
          room.id === ROOM_ID
            ? { ...room, title: "Design team", new: 5, pinned: true }
            : room,
        ),
      },
    });
  });

type PortalFixtures = {
  mockRequest: WorkerFixture;
  page: Page;
  baseUrl: string;
};

test.describe("Plugin badges on the rooms", () => {
  const openRooms = async (
    { mockRequest, page, baseUrl }: PortalFixtures,
    plugins: { name: string }[],
    view: "table" | "tile" = "table",
  ) => {
    await page.addInitScript(
      (viewAs) => window.localStorage.setItem("viewAs", viewAs),
      view,
    );
    mockRequest.use(
      roomsWithOwnBadgesHandler(),
      filesSettingsHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      ...fakePlugins(plugins, "ItemBadge", pluginSource, ICON_SVG),
    );

    await openWithPlugins(page, `${baseUrl}${PAGE_URL}`, plugins);
  };

  const roomBadge = (page: Page, name: string) =>
    page.getByTestId("plugin_item_badge").and(page.getByLabel(name));

  test("A click on a badge runs its plugin's action, redraws the badge and leaves the room closed", async ({
    mockRequest,
    page,
    baseUrl,
  }) => {
    await openRooms({ mockRequest, page, baseUrl }, [MEETINGS]);

    const badge = roomBadge(page, "Meeting is running");
    await expect(badge).toHaveText("3");
    const listUrl = page.url();

    await badge.dblclick();

    await expect(page.getByText("Joined the meeting").first()).toBeVisible();
    await expect(badge).toHaveText("4");
    expect(page.url()).toBe(listUrl);
  });

  test("A click on a badge without an action explains it and neither selects nor opens the room", async ({
    mockRequest,
    page,
    baseUrl,
  }) => {
    await openRooms({ mockRequest, page, baseUrl }, [APPROVALS]);
    const listUrl = page.url();
    const badge = page.getByRole("img", { name: "Waiting for approval" });
    const row = page.locator(".table-list-item", { has: badge });
    const checkbox = row.locator("input[type=checkbox]");

    await badge.click();

    await expect(page.getByTestId("info-tooltip-container")).toContainText(
      "Waiting for approval",
    );
    await expect(checkbox).not.toBeChecked();

    await badge.dblclick();
    await row.click();
    await expect(checkbox).toBeChecked();
    expect(page.url()).toBe(listUrl);

    await row.dblclick();
    await expect(page).toHaveURL(new RegExp(`folder=${ROOM_ID}`));
  });

  test("On a phone a badge shows its icon only", async ({
    mockRequest,
    page,
    baseUrl,
  }) => {
    await page.setViewportSize(PHONE);
    await openRooms({ mockRequest, page, baseUrl }, [MEETINGS]);

    const badge = roomBadge(page, "Meeting is running");
    await expect(badge).toBeVisible();
    await expect(badge.getByText("3")).toBeHidden();

    await page.mouse.move(0, 0);
    await expectScreenshot(page, [
      "mobile",
      "plugins-item-badge",
      "item-badge_phone.png",
    ]);
  });

  test("In a tile a badge keeps a number and leaves out a text, apart from the room's own number", async ({
    mockRequest,
    page,
    baseUrl,
  }) => {
    await openRooms(
      { mockRequest, page, baseUrl },
      [MEETINGS, APPROVALS],
      "tile",
    );

    await expect(roomBadge(page, "Weekly meeting")).toHaveText("12");
    await expect(roomBadge(page, "Meeting of the whole company")).toHaveText("");
    await expect(page.getByTestId("plugin_item_badges_more")).toHaveText("+1");

    await page.mouse.move(0, 0);
    await expectScreenshot(page, [
      "desktop",
      "plugins-item-badge",
      "item-badge_tile.png",
    ]);
  });

  test("The badges of several plugins on one room open from the counter", async ({
    mockRequest,
    page,
    baseUrl,
  }) => {
    await openRooms({ mockRequest, page, baseUrl }, [MEETINGS, APPROVALS]);

    await expect(
      page.getByRole("img", { name: "Waiting for approval" }),
    ).toBeVisible();

    const more = page.getByTestId("plugin_item_badges_more");
    await expect(more).toHaveText("+1");

    const meeting = page
      .getByTestId("plugin_item_badges_menu")
      .getByText("Meeting is running");
    await more.click();
    await expect(meeting).toBeVisible();
    await more.click();
    await expect(meeting).toBeHidden();

    await more.click();
    await expect(meeting).toBeVisible();
    await expectScreenshot(page, [
      "desktop",
      "plugins-item-badge",
      "item-badge_table.png",
    ]);

    await meeting.click();

    await expect(page.getByText("Joined the meeting")).toBeVisible();
  });
});
