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
import { http, HttpResponse } from "msw";

import {
  filesSettingsHandler,
  groupHandler,
  groupsHandler,
  peopleHandler,
  rootHandler,
  selfActivationStatusHandler,
  selfByTypeHandler,
  settingsHandler,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import { successPeople } from "@docspace/shared/__mocks__/handlers/people/people";

import { TEST_PORT } from "../fixtures/base";
import { expect, test } from "../fixtures/shared-page";
import {
  fakePlugins,
  growWidgets,
  openWithPlugins,
  scrollInfoPanel,
} from "../helpers/plugins";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const PEOPLE_URL = "/accounts/people/filter";
const GROUPS_URL = "/accounts/groups/filter";

const PLUGINS = [{ name: "calls" }];

const PLUGIN_SOURCE = `
import { jsx } from "react/jsx-runtime";
import { Button } from "@onlyoffice/apps-ui-kit";
import { usePluginRuntime } from "@onlyoffice/docspace-plugin-sdk/react";

const toast = (title) => ({
  actions: ["show-toast"],
  toastProps: [{ type: "success", title }],
});

const CallDialog = () => {
  const { currentContact } = usePluginRuntime();

  return jsx("div", {
    id: "calls-dialog",
    children: "Calling " + currentContact.displayName,
  });
};

const CallBlock = () => {
  const { currentContact, actions } = usePluginRuntime();
  const { displayName, email, type } = currentContact;

  return jsx(Button, {
    id: "calls-block",
    scale: true,
    label: ["Call", displayName, email, type].filter(Boolean).join(" | "),
    onClick: () =>
      actions.showModal({
        dialogHeader: "Call",
        dialogBodyComponent: CallDialog,
      }),
  });
};

const contactTypes = ["member", "group"];

const menuItems = new Map(
  [
    {
      key: "calls-one",
      contactTypes,
      onItemClick: (id) => toast("Call " + id),
    },
    {
      key: "calls-several",
      contactTypes,
      isGroupAction: true,
      onGroupClick: (items) =>
        toast("Call " + items.map(({ id, itemType }) => itemType + " " + id).join(", ")),
    },
    {
      key: "calls-more",
      contactTypes,
      items: [
        {
          key: "calls-nested",
          label: "calls-nested",
          icon: "icon.svg",
          onItemClick: (id) => toast("Call later " + id),
        },
      ],
    },
    { key: "calls-files", onItemClick: () => {} },
  ].map((item) => [item.key, { label: item.key, icon: "icon.svg", ...item }]),
);

const widgets = new Map([
  ["calls-block", { key: "calls-block", component: CallBlock, contactTypes }],
  ["calls-files-block", { key: "calls-files-block", component: () => "Files only" }],
]);

export default {
  status: "active",
  onLoadCallback: async () => {},
  updateStatus: () => {},
  getStatus: () => "active",
  setOnLoadCallback: () => {},
  contextMenuItems: menuItems,
  addContextMenuItem: (item) => menuItems.set(item.key, item),
  getContextMenuItems: () => menuItems,
  getContextMenuItemsKeys: () => Array.from(menuItems.keys()),
  updateContextMenuItem: (item) => menuItems.set(item.key, item),
  infoPanelWidgetItems: widgets,
  addInfoPanelWidgetItem: (item) => widgets.set(item.key, item),
  getInfoPanelWidgetItems: () => widgets,
  updateInfoPanelWidgetItem: (item) => widgets.set(item.key, item),
};
`;

const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="6"/></svg>';

const menuItem = (page: Page, name: string) =>
  page.getByRole("menuitem", { name, exact: true });

const toast = (page: Page, text: string) =>
  page.getByTestId("toast-content").filter({ hasText: text });

const openRowMenu = (page: Page, row: string) =>
  page.getByTestId(row).getByTestId("context-menu-button").click();

const openInfoPanel = async (page: Page) => {
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("SHOW_INFO_PANEL_EVENT"));
  });
  await expect(page.getByTestId("info_panel_aside_header")).toBeVisible();
};

const block = (page: Page) => page.getByTestId("info_panel_plugin_widgets");

test.describe("Plugin items in Contacts", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      filesSettingsHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      peopleHandler(TEST_PORT),
      groupsHandler(TEST_PORT),
      groupHandler(TEST_PORT),
      ...fakePlugins(
        PLUGINS,
        "ContextMenu,InfoPanelWidget",
        () => PLUGIN_SOURCE,
        ICON,
      ),
    );
  });

  test("The menu of a person has the item for their type, and the click gets their id", async ({
    page,
    baseUrl,
  }) => {
    await openWithPlugins(page, `${baseUrl}${PEOPLE_URL}`, PLUGINS);

    await openRowMenu(page, "contacts_users_row_1");
    await expect(menuItem(page, "calls-one")).toBeVisible();
    await expect(menuItem(page, "calls-several")).toHaveCount(0);
    await expect(menuItem(page, "calls-files")).toHaveCount(0);

    await menuItem(page, "calls-one").click();
    await expect(toast(page, "Call user-2")).toBeVisible();

    // The fourth person is a guest, and the item is not for guests.
    await openRowMenu(page, "contacts_users_row_3");
    await expect(menuItem(page, "Info")).toBeVisible();
    await expect(menuItem(page, "calls-one")).toHaveCount(0);
  });

  test("Several people get the group action with all of their ids", async ({
    page,
    baseUrl,
  }) => {
    await openWithPlugins(page, `${baseUrl}${PEOPLE_URL}`, PLUGINS);

    await page.getByTestId("contacts_users_checkbox_cell_1").click();
    await page.getByTestId("contacts_users_checkbox_cell_2").click();
    await page
      .getByTestId("contacts_users_row_2")
      .click({ button: "right", position: { x: 300, y: 10 } });

    await expect(menuItem(page, "calls-several")).toBeVisible();
    await expect(menuItem(page, "calls-one")).toHaveCount(0);

    await menuItem(page, "calls-several").click();
    await expect(
      toast(page, "Call member user-2, member user-3"),
    ).toBeVisible();
  });

  test("The info panel shows the block between the name and the data of a person", async ({
    page,
    baseUrl,
  }) => {
    await openWithPlugins(page, `${baseUrl}${PEOPLE_URL}`, PLUGINS);
    await openInfoPanel(page);

    await page.getByTestId("contacts_users_checkbox_cell_1").click();
    await expect(block(page)).toHaveText(
      "Call | Sarah Johnson | sarah.johnson@example.com | member",
    );

    const avatar = await page
      .getByTestId("info_panel_contacts_user_avatar")
      .boundingBox();
    const slot = await block(page).boundingBox();
    const data = await page
      .locator(".info-panel-scroll")
      .getByText("Data", { exact: true })
      .boundingBox();
    if (!avatar || !slot || !data)
      throw new Error("The info panel is not laid out");
    expect(slot.y).toBeGreaterThanOrEqual(avatar.y + avatar.height);
    expect(slot.y + slot.height).toBeLessThanOrEqual(data.y);

    await page.locator("#calls-block").click();
    await expect(page.locator("#calls-dialog")).toHaveText(
      "Calling Sarah Johnson",
    );
    await page.keyboard.press("Escape");

    await page.getByTestId("contacts_users_checkbox_cell_1").click();
    await page.getByTestId("contacts_users_checkbox_cell_3").click();
    await expect(
      page.locator(".info-panel-scroll").getByText("Emily Davis"),
    ).toBeVisible();
    await expect(block(page)).toHaveCount(0);
  });

  test("A room admin, who has no other actions on a group, gets the menu of the info panel with the item", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(selfByTypeHandler(TEST_PORT, "roomAdmin"));
    await openWithPlugins(page, `${baseUrl}${GROUPS_URL}`, PLUGINS);
    await openInfoPanel(page);

    await page.getByTestId("contacts_table_groups_checkbox_0").click();
    await expect(block(page)).toHaveText("Call | Sales | group");

    await page.locator("#info-accounts-options").click();
    await expect(menuItem(page, "calls-one")).toBeVisible();
    await expect(menuItem(page, "Delete")).toHaveCount(0);

    await menuItem(page, "calls-more").hover();
    await menuItem(page, "calls-nested").click();
    await expect(toast(page, "Call later sales-group-id")).toBeVisible();
  });

  for (const [name, url, row] of [
    ["a person", PEOPLE_URL, "contacts_users_row_1"],
    ["a group", GROUPS_URL, "contacts_groups_row_0"],
  ]) {
    test(`On a phone the submenu in the info panel of ${name} has the way back`, async ({
      page,
      baseUrl,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await openWithPlugins(page, `${baseUrl}${url}`, PLUGINS);

      await openRowMenu(page, row);
      await menuItem(page, "Info").click();
      await page.locator("#info-accounts-options").click();

      await menuItem(page, "calls-more").click();
      await expect(menuItem(page, "calls-nested")).toBeVisible();
      await expect(menuItem(page, "calls-one")).toHaveCount(0);

      await page.getByRole("button", { name: "Back", exact: true }).click();
      await expect(menuItem(page, "calls-one")).toBeVisible();
    });
  }

  test("The page of a group opened from the list has the item in the menu of its header", async ({
    page,
    baseUrl,
  }) => {
    await openWithPlugins(page, `${baseUrl}${GROUPS_URL}`, PLUGINS);

    await page.getByTestId("contacts_table_groups_name_link_0").click();
    await expect(page).toHaveURL(/\/accounts\/groups\/sales-group-id\//);
    await expect(page.getByTestId("contacts_users_row_1")).toBeVisible();

    await page.locator("#header_optional-button").click();
    await expect(menuItem(page, "calls-one")).toBeVisible();
    await expect(menuItem(page, "Delete")).toBeVisible();
  });

  test("The members of a group stay in place under a block that grows later", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const items = Array.from({ length: 80 }, (_, i) => ({
      ...successPeople.items[1],
      id: `member-${i}`,
    }));
    mockRequest.use(
      http.get("*/people/filter*", () =>
        HttpResponse.json({
          response: { ...successPeople, items, total: items.length },
        }),
      ),
    );
    await openWithPlugins(page, `${baseUrl}${GROUPS_URL}`, PLUGINS);
    await openInfoPanel(page);
    await page.getByTestId("contacts_table_groups_checkbox_0").click();

    const member = (index: number) =>
      page.getByTestId(`info_panel_contacts_group_member_item_${index}`);
    await expect(member(0)).toBeInViewport();

    await growWidgets(page, 700);
    await scrollInfoPanel(page, 2000);
    await expect(member(30)).toBeInViewport();
  });
});
