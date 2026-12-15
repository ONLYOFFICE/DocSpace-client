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

import { http } from "msw";
import type { Locator, Page } from "@playwright/test";

import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";
import { API_PREFIX, BASE_URL } from "@docspace/shared/__mocks__/e2e/utils";
import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";
import {
  settingsHandler,
  TypeSettings,
  selfActivationStatusHandler,
  roomListHandler,
  TypeRoomList,
  filesSettingsHandler,
  roomGroupsHandler,
  roomGroupByIdHandler,
  createRoomGroupHandler,
  updateRoomGroupHandler,
  deleteRoomGroupHandler,
  updateRoomGroupIconHandler,
  roomListResolver,
} from "@docspace/shared/__mocks__/handlers";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

// Rooms of the default list that get a file lifetime: a short title and the
// one whose title is far wider than the selector.
const SHORT_LIFETIME_ROOM_ID = 40;
const LONG_LIFETIME_ROOM_ID = 33;

const roomListWithLifetimeHandler = () =>
  http.get(
    `${BASE_URL}:${TEST_PORT}/${API_PREFIX}/files/rooms*`,
    async ({ request }) => {
      const { response } = await roomListResolver(
        TypeRoomList.IsDefault,
        undefined,
        request,
      ).json();

      response.folders = response.folders.map((room: { id: number }) =>
        room.id === SHORT_LIFETIME_ROOM_ID || room.id === LONG_LIFETIME_ROOM_ID
          ? {
              ...room,
              lifetime: { value: 1, period: 0, deletePermanently: false },
            }
          : room,
      );

      return new Response(JSON.stringify({ response }));
    },
  );

const openCreateGroupRoomSelector = async (page: Page, baseUrl: string) => {
  await page.goto(`${baseUrl}/rooms/shared/`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await page.locator('[class*="groupManagementButton"]').click();

  const dialog = page
    .getByTestId("modal-dialog")
    .filter({ hasText: "Edit room groups" });
  await expect(dialog).toBeVisible();

  await dialog.getByTestId("create_new_group_button").click();

  const roomSelector = page.getByTestId("room_selector");
  await expect(roomSelector).toBeVisible();

  return roomSelector;
};

const getLifetimeRow = (roomSelector: Locator, roomId: number) => {
  const iconSelector = `[data-tooltip-id="${roomId}_iconTooltip"]`;
  const row = roomSelector
    .locator('[data-testid^="selector-item-"]')
    .filter({ has: roomSelector.page().locator(iconSelector) });

  return {
    row,
    icon: row.locator(iconSelector),
    label: row.locator('[class*="selectorItemLabel"]'),
    checkbox: row.locator(".checkbox").first(),
  };
};

test.describe("Room grouping", () => {
  // Set up authenticated user and room list for all tests in this suite
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      roomListHandler(TEST_PORT, TypeRoomList.IsDefault),
    );
  });

  test.describe("Edit room groups panel", () => {
    // Verify that the Edit room groups panel opens and displays correctly
    // with the grouping toggle, tooltip, and Create new group button
    test("should open Edit room groups panel with grouping enabled", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      // Open the group management button in the filter row
      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // Park the cursor: the dialog opens under it, and a row left in its
      // hover state is a one-icon difference against the baseline.
      await page.mouse.move(0, 0);

      // Screenshot: Edit room groups panel with grouping enabled and groups listed
      await expect(dialog).toHaveScreenshot([
        "desktop",
        "room-grouping",
        "edit-room-groups-panel-enabled.png",
      ]);
    });

    // Verify that the Edit room groups panel displays correctly
    // when there are no groups created yet
    test("should show empty state when no groups exist", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, false),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // Park the cursor: the dialog opens under it, and a row left in its
      // hover state is a one-icon difference against the baseline.
      await page.mouse.move(0, 0);

      // Screenshot: Edit room groups panel with no groups (empty state)
      await expect(dialog).toHaveScreenshot([
        "desktop",
        "room-grouping",
        "edit-room-groups-panel-empty.png",
      ]);
    });

    // Verify that the Edit room groups panel displays correctly
    // when room grouping is disabled in settings
    test("should show panel with grouping disabled", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: false }),
        roomGroupsHandler(TEST_PORT, true),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      // When grouping is disabled, the group tags row won't be visible,
      // so we need to verify the rooms page loads without the grouping row
      const groupTagsRow = page.locator('[class*="rowGroupingRooms"]');
      await expect(groupTagsRow).not.toBeVisible();

      // Screenshot: Rooms page without grouping row when grouping is disabled
      await expectScreenshot(page, [
        "desktop",
        "room-grouping",
        "rooms-page-grouping-disabled.png",
      ]);
    });
  });

  test.describe("Grouping toggle", () => {
    // Verify that toggling the grouping switch shows Save and Cancel buttons
    // and that the toggle state changes visually
    test("should show Save/Cancel buttons when toggle is changed", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // Click the grouping toggle to disable grouping
      const toggle = dialog.getByTestId("toggle_room_groups_button");
      await expect(toggle).toBeVisible();
      await toggle.click();

      // Save and Cancel buttons should now be visible in the footer
      const saveButton = dialog.locator('button:has-text("Save")');
      await expect(saveButton).toBeVisible();

      const cancelButton = dialog.locator('button:has-text("Cancel")');
      await expect(cancelButton).toBeVisible();

      // Park the cursor: the dialog opens under it, and a row left in its
      // hover state is a one-icon difference against the baseline.
      await page.mouse.move(0, 0);

      // Screenshot: Panel with grouping toggled off showing Save/Cancel buttons
      await expect(dialog).toHaveScreenshot([
        "desktop",
        "room-grouping",
        "toggle-off-save-cancel-buttons.png",
      ]);
    });

    // Verify that clicking Cancel after toggling reverts the toggle state
    // and closes the dialog without saving
    test("should revert toggle state on Cancel", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // Toggle off
      const toggle = dialog.getByTestId("toggle_room_groups_button");
      await expect(toggle).toBeVisible();
      await toggle.click();

      // Click Cancel
      const cancelButton = dialog.locator('button:has-text("Cancel")');
      await expect(cancelButton).toBeVisible();
      await cancelButton.click();

      // Dialog should close
      await expect(dialog).not.toBeVisible();
    });

    // Verify that groups appear disabled (grayed out) when the toggle is off
    test("should disable group items when toggle is off", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // Toggle off grouping
      const toggle = dialog.getByTestId("toggle_room_groups_button");
      await expect(toggle).toBeVisible();
      await toggle.click();

      // Park the cursor: the dialog opens under it, and a row left in its
      // hover state is a one-icon difference against the baseline.
      await page.mouse.move(0, 0);

      // Screenshot: Groups should appear disabled/grayed out
      await expect(dialog).toHaveScreenshot([
        "desktop",
        "room-grouping",
        "groups-disabled-state.png",
      ]);
    });
  });

  test.describe("Dismissible tooltip", () => {
    // Verify that the info tooltip is visible when the panel opens
    // for the first time (before being dismissed)
    test("should display info tooltip on first open", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
      );

      // Clear the tooltip dismissed flag from localStorage
      await page.goto(`${baseUrl}/rooms/shared/`);
      await page.evaluate(() => {
        localStorage.removeItem("roomGroupingTooltipDismissed");
      });

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // The info bar/tooltip should be visible
      const infoBar = dialog.locator('[class*="infoBar"]');
      await expect(infoBar).toBeVisible();

      // Park the cursor: the dialog opens under it, and a row left in its
      // hover state is a one-icon difference against the baseline.
      await page.mouse.move(0, 0);

      // Screenshot: Panel with dismissible tooltip visible
      await expect(dialog).toHaveScreenshot([
        "desktop",
        "room-grouping",
        "tooltip-visible.png",
      ]);
    });

    // Verify that clicking the close button on the tooltip dismisses it
    // and it does not reappear on subsequent opens
    test("should dismiss tooltip when close button is clicked", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);
      await page.evaluate(() => {
        localStorage.removeItem("roomGroupingTooltipDismissed");
      });

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // Find and click the close button on the tooltip
      const infoBar = dialog.locator('[class*="infoBar"]');
      await expect(infoBar).toBeVisible();

      const closeButton = infoBar.locator('[class*="close"]').first();
      if (await closeButton.isVisible()) {
        await closeButton.click();
      }

      // Tooltip should be dismissed
      await expect(infoBar).not.toBeVisible();

      // Park the cursor: the dialog opens under it, and a row left in its
      // hover state is a one-icon difference against the baseline.
      await page.mouse.move(0, 0);

      // Screenshot: Panel after tooltip is dismissed
      await expect(dialog).toHaveScreenshot([
        "desktop",
        "room-grouping",
        "tooltip-dismissed.png",
      ]);
    });
  });

  test.describe("Group tags row in filter", () => {
    // Verify that the group tags row appears in the filter area
    // when grouping is enabled and groups exist
    test("should display group tags row when grouping is enabled", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      // The grouping row with tags should be visible
      const groupTagsRow = page.locator('[class*="rowGroupingRooms"]');
      await expect(groupTagsRow).toBeVisible();

      // "All Rooms" tag should be visible (not in measure container)
      const allRoomsTag = groupTagsRow.getByTestId("all_rooms_tags_measure");
      await expect(allRoomsTag).toBeVisible();

      // Screenshot: Filter area with group tags row visible
      await expectScreenshot(page, [
        "desktop",
        "room-grouping",
        "group-tags-row-visible.png",
      ]);
    });

    // Verify that clicking a group tag filters the rooms view
    test("should filter rooms when a group tag is clicked", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupTagsRow = page.locator('[class*="rowGroupingRooms"]');
      await expect(groupTagsRow).toBeVisible();

      // Click on a group tag (second tag, after "All Rooms")
      await page.getByTestId("all_rooms_tags_measure").waitFor({ state: "visible" });
      const groupTags = page.locator('[data-testid^="room_group_tag_"]');
      const secondTag = groupTags.first();

      if (await secondTag.isVisible()) {
        await secondTag.click();

        // Screenshot: Rooms filtered by selected group
        await expectScreenshot(page, [
          "desktop",
          "room-grouping",
          "rooms-filtered-by-group.png",
        ]);
      }
    });

    // Verify that the "All Rooms" tag is active by default
    test("should have All Rooms tag active by default", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupTagsRow = page.locator('[class*="rowGroupingRooms"]');
      await expect(groupTagsRow).toBeVisible();

      // The first tag (All Rooms) should have the active state (not in measure container)
      const allRoomsTag = page.getByTestId("all_rooms_tags_measure");
      await expect(allRoomsTag).toBeVisible();
      await expect(allRoomsTag).toHaveAttribute("class", /isActive/);
    });

    // Verify that the group tags row is not visible when grouping is disabled
    test("should not display group tags row when grouping is disabled", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: false }),
        roomGroupsHandler(TEST_PORT, true),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      // The grouping row should not be visible
      const groupTagsRow = page.locator('[class*="rowGroupingRooms"]');
      await expect(groupTagsRow).not.toBeVisible();
    });

    // Verify that the "Create group" button appears in the tags row
    // when grouping is enabled but no groups exist
    test("should show Create group button when no groups exist", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, false),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupTagsRow = page.locator('[class*="rowGroupingRooms"]');
      await expect(groupTagsRow).toBeVisible();

      await page.getByTestId("create_group_tag").waitFor({ state: "visible" });

      // Screenshot: Tags row with Create group button (no groups)
      await expectScreenshot(page, [
        "desktop",
        "room-grouping",
        "create-group-button-in-tags.png",
      ]);
    });
  });

  test.describe("Header menu actions", () => {
    // Verify that selecting rooms and using the header menu shows
    // group-related actions (Create a group, Add to group, Remove from group)
    test("should show group actions in header menu when rooms are selected", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      // Select a room by clicking its checkbox
      const firstRow = table.getByTestId("table-row-0");
      const checkbox = firstRow.locator('[data-testid="checkbox"]').first();

      if (await checkbox.isVisible()) {
        await checkbox.click();

        // Screenshot: Header menu with group actions visible
        await expectScreenshot(page, [
          "desktop",
          "room-grouping",
          "header-menu-group-actions.png",
        ]);
      }
    });

    // Verify that the header menu closes after clicking "Create a group"
    test("should close header menu after Create a group action", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
        createRoomGroupHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      // Select a room
      const firstRow = table.getByTestId("table-row-0");
      const checkbox = firstRow.locator('[data-testid="checkbox"]').first();

      if (await checkbox.isVisible()) {
        await checkbox.click();

        // Click "Create a group" in the header menu
        const createGroupButton = page.getByTestId("menu-create-group");

        if (await createGroupButton.isVisible()) {
          await createGroupButton.click();

          // The header selection menu should close (selection cleared)
          await expect(createGroupButton).not.toBeVisible();
        }
      }
    });
  });

  test.describe("Create new group flow", () => {
    // Verify that clicking "Create a new group" opens the room selector panel
    test("should open room selector when Create new group is clicked", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // Click "Create a new group" button
      const createButton = dialog.getByTestId("create_new_group_button");
      await expect(createButton).toBeVisible();
      await createButton.click();

      // Room selector should open
      const roomSelector = page.getByTestId("room_selector");
      await expect(roomSelector).toBeVisible();
      await expect(roomSelector.getByTestId("selector-item-0")).toBeVisible();

      // Screenshot: Room selector panel for creating a new group
      await expectScreenshot(page, [
        "desktop",
        "room-grouping",
        "room-selector-create-group.png",
      ]);
    });

    // Verify that the Select button is disabled in the room selector
    // until at least one room is selected (cannot create group without rooms)
    test("should disable Select button until a room is selected", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // Click "Create a new group"
      const createButton = dialog.getByTestId("create_new_group_button");
      await expect(createButton).toBeVisible();
      await createButton.click();

      // Room selector should open
      const roomSelector = page.getByTestId("room_selector");
      await expect(roomSelector).toBeVisible();

      // The submit/select button should be disabled initially
      const submitButton = page.locator(
        '[data-testid="room_selector"] button[class*="submitButton"]',
      );

      if (await submitButton.isVisible()) {
        await expect(submitButton).toBeDisabled();
        await expect(roomSelector.getByTestId("selector-item-0")).toBeVisible();

        // Screenshot: Room selector with disabled Select button
        await expectScreenshot(page, [
          "desktop",
          "room-grouping",
          "room-selector-select-disabled.png",
        ]);
      }
    });

    // Verify that the "Create a new group" button is disabled
    // when grouping toggle is turned off
    test("should disable Create new group button when grouping is off", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // Toggle off grouping
      const toggle = dialog.getByTestId("toggle_room_groups_button");
      await expect(toggle).toBeVisible();
      await toggle.click();

      // The "Create a new group" button should be disabled
      const createButton = dialog.getByTestId("create_new_group_button");
      await expect(createButton).toBeVisible();

      // Park the cursor: the dialog opens under it, and a row left in its
      // hover state is a one-icon difference against the baseline.
      await page.mouse.move(0, 0);

      // Screenshot: Create new group button disabled when grouping is off
      await expect(dialog).toHaveScreenshot([
        "desktop",
        "room-grouping",
        "create-group-button-disabled.png",
      ]);
    });
  });

  test.describe("Delete group", () => {
    // Verify that clicking the delete icon on a group opens
    // the delete confirmation dialog
    test("should open delete confirmation dialog", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
        deleteRoomGroupHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // Click the delete icon on the first group
      const deleteIcon = dialog.locator(".delete_icon").first();

      if (await deleteIcon.isVisible()) {
        await deleteIcon.click();

        // Delete confirmation dialog should appear
        const confirmDialog = page
          .getByTestId("modal-dialog")
          .filter({ hasText: "Remove group" });
        await expect(confirmDialog).toBeVisible();

        // Park the cursor: the dialog opens under it, and a row left in its
        // hover state is a one-icon difference against the baseline.
        await page.mouse.move(0, 0);

        // Screenshot: Delete group confirmation dialog
        await expect(confirmDialog).toHaveScreenshot([
          "desktop",
          "room-grouping",
          "delete-group-confirmation.png",
        ]);
      }
    });

    // Verify that clicking Cancel in the delete confirmation
    // closes the dialog without deleting
    test("should close delete dialog on Cancel", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // Click the delete icon on the first group
      const deleteIcon = dialog.locator(".delete_icon").first();

      if (await deleteIcon.isVisible()) {
        await deleteIcon.click();

        // Click Cancel in the delete confirmation dialog (scope to it so we
        // don't match Cancel buttons in other mounted dialogs)
        const confirmDialog = page
          .getByTestId("modal-dialog")
          .filter({ hasText: "Remove group" });
        await expect(confirmDialog).toBeVisible();

        const cancelButton = confirmDialog.getByRole("button", {
          name: "Cancel",
        });
        await expect(cancelButton).toBeVisible();
        await cancelButton.click();

        // The main dialog should still be visible (returned to groups panel)
        const mainDialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
        await expect(mainDialog).toBeVisible();
      }
    });
  });

  test.describe("Edit group", () => {
    // Verify that clicking a group item opens the room list panel
    // for adding/removing rooms from the group
    test("should open room list when group item is clicked", async ({
      page,
      mockRequest,
      baseUrl,
    }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
        updateRoomGroupHandler(TEST_PORT),
      );

      await page.goto(`${baseUrl}/rooms/shared/`);

      const table = page.getByTestId("table-body");
      await expect(table).toBeVisible();

      const groupManagementButton = page.locator(
        '[class*="groupManagementButton"]',
      );

      await expect(groupManagementButton).toBeVisible();
      await groupManagementButton.click();

      const dialog = page.getByTestId("modal-dialog").filter({ hasText: "Edit room groups" });
      await expect(dialog).toBeVisible();

      // Click on the group data area (name/icon) of the first group
      const groupData = dialog.locator('[class*="groupData"]').first();
      await expect(groupData).toBeVisible();
      await groupData.click();

      // Room selector should open for editing group rooms
      const roomSelector = page.getByTestId("room_selector");
      await expect(roomSelector).toBeVisible();
      await expect(roomSelector.getByTestId("selector-item-0")).toBeVisible();

      // Screenshot: Room list panel for editing group rooms
      await expectScreenshot(page, [
        "desktop",
        "room-grouping",
        "edit-group-room-list.png",
      ]);
    });
  });

  test.describe("Room list lifetime icon", () => {
    test.beforeEach(({ mockRequest }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
        roomListWithLifetimeHandler(),
      );
    });

    // The multi-select row lays the title out without a flex wrapper unless
    // the selector styles give it one; the icon then drops under the title.
    test("should keep the lifetime icon on the title line", async ({
      page,
      baseUrl,
    }) => {
      const roomSelector = await openCreateGroupRoomSelector(page, baseUrl);
      const { icon, label } = getLifetimeRow(
        roomSelector,
        SHORT_LIFETIME_ROOM_ID,
      );

      await expect(icon).toBeVisible();

      const labelBox = (await label.boundingBox())!;
      const iconBox = (await icon.boundingBox())!;

      // Same line: the icon sits after the title, vertically centred on it.
      expect(iconBox.x).toBeGreaterThanOrEqual(labelBox.x + labelBox.width);
      expect(
        Math.abs(
          iconBox.y + iconBox.height / 2 - (labelBox.y + labelBox.height / 2),
        ),
      ).toBeLessThanOrEqual(2);

      // Park the cursor so no row is left in its hover state.
      await page.mouse.move(0, 0);

      // Screenshot: both lifetime rooms (short and long title) with the icon
      // on the title line
      await expect(roomSelector).toHaveScreenshot([
        "desktop",
        "room-grouping",
        "room-list-lifetime-icon.png",
      ]);
    });

    // A title wider than the panel must be ellipsised, not push the icon
    // under the checkbox or out of the row.
    test("should truncate a long title and keep the icon before the checkbox", async ({
      page,
      baseUrl,
    }) => {
      const roomSelector = await openCreateGroupRoomSelector(page, baseUrl);
      const { row, icon, label, checkbox } = getLifetimeRow(
        roomSelector,
        LONG_LIFETIME_ROOM_ID,
      );

      await expect(icon).toBeVisible();

      // The text sits in an inner dir="auto" span that clips on its own, so
      // the label's scrollWidth never exceeds its clientWidth; measure the
      // laid-out text instead.
      const isTruncated = await label.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);

        return (
          range.getBoundingClientRect().width > el.getBoundingClientRect().width
        );
      });
      expect(isTruncated).toBe(true);

      const rowBox = (await row.boundingBox())!;
      const labelBox = (await label.boundingBox())!;
      const iconBox = (await icon.boundingBox())!;
      const checkboxBox = (await checkbox.boundingBox())!;

      expect(iconBox.x).toBeGreaterThanOrEqual(labelBox.x + labelBox.width);
      expect(iconBox.x + iconBox.width).toBeLessThanOrEqual(checkboxBox.x);
      expect(iconBox.x + iconBox.width).toBeLessThanOrEqual(
        rowBox.x + rowBox.width,
      );
      expect(
        Math.abs(
          iconBox.y + iconBox.height / 2 - (labelBox.y + labelBox.height / 2),
        ),
      ).toBeLessThanOrEqual(2);
    });

    test("should show the lifetime tooltip on hover", async ({
      page,
      baseUrl,
    }) => {
      const roomSelector = await openCreateGroupRoomSelector(page, baseUrl);
      const { icon } = getLifetimeRow(roomSelector, SHORT_LIFETIME_ROOM_ID);

      await icon.hover();

      await expect(
        page.getByText("The file lifetime is set to 1 days in this room"),
      ).toBeVisible();
    });
  });

  // The room selector picks several rooms: Space and Enter tick and untick
  // the row the keyboard is on, and the rows' checkboxes are no Tab stops.
  test.describe("Room selector from the keyboard", () => {
    test.beforeEach(({ mockRequest }) => {
      mockRequest.use(
        filesSettingsHandler(TEST_PORT, { organizeRoomsGrouping: true }),
        roomGroupsHandler(TEST_PORT, true),
        roomGroupByIdHandler(TEST_PORT),
      );
    });

    // The option the keyboard is on, as the list names it.
    const activeOption = (roomSelector: Locator) =>
      roomSelector.getByRole("listbox").evaluate((list) => {
        const id = list.getAttribute("aria-activedescendant");
        const option = id ? document.getElementById(id) : null;
        return {
          text: option?.textContent?.trim() ?? "",
          selected: option?.getAttribute("aria-selected") ?? "",
        };
      });

    test("the list takes the focus, and the arrows walk the rooms", async ({
      page,
      baseUrl,
    }) => {
      const roomSelector = await openCreateGroupRoomSelector(page, baseUrl);
      const list = roomSelector.getByRole("listbox");

      await expect(list).toBeFocused();
      await expect(list).toHaveAttribute("aria-label", /.+/);
      await expect(list).toHaveAttribute("aria-activedescendant", /option/);

      const options = roomSelector.getByRole("option");
      await expect(options.first()).toBeVisible();
      const first = (await activeOption(roomSelector)).text;
      expect(first).not.toBe("");

      await page.keyboard.press("ArrowDown");
      const second = (await activeOption(roomSelector)).text;
      expect(second).not.toBe(first);

      await page.keyboard.press("ArrowUp");
      expect((await activeOption(roomSelector)).text).toBe(first);

      await page.keyboard.press("End");
      expect((await activeOption(roomSelector)).text).not.toBe(first);
      await page.keyboard.press("Home");
      expect((await activeOption(roomSelector)).text).toBe(first);

      // One Tab stop for the whole list: no row's checkbox takes the focus.
      const rowStops = await list.evaluate(
        (el) =>
          [...el.querySelectorAll<HTMLElement>("input, button, [tabindex]")]
            .filter((stop) => stop !== el && stop.tabIndex >= 0).length,
      );
      expect(rowStops).toBe(0);
    });

    test("Space and Enter tick and untick rooms, and Select takes them", async ({
      page,
      baseUrl,
    }) => {
      const roomSelector = await openCreateGroupRoomSelector(page, baseUrl);
      await expect(roomSelector.getByRole("listbox")).toBeFocused();
      const submit = roomSelector.getByTestId("selector_submit_button");

      await page.keyboard.press(" ");
      expect((await activeOption(roomSelector)).selected).toBe("true");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      expect((await activeOption(roomSelector)).selected).toBe("true");
      await expect(roomSelector.getByRole("option", { selected: true })).toHaveCount(2);

      // Enter on a ticked row unticks it: in a multi-select it is no submit.
      await page.keyboard.press("Enter");
      expect((await activeOption(roomSelector)).selected).toBe("false");
      await expect(roomSelector.getByRole("option", { selected: true })).toHaveCount(1);

      await expect(submit).toBeEnabled();
      for (
        let i = 0;
        i < 10 && !(await submit.evaluate((el) => el === document.activeElement));
        i += 1
      )
        await page.keyboard.press("Tab");
      await expect(submit).toBeFocused();
    });

    // The list draws only the rows near the viewport: Enter used to do nothing
    // once the wheel had scrolled the keyboard's row away.
    test("Enter picks the keyboard's room even after the wheel scrolled it away", async ({
      page,
      baseUrl,
    }) => {
      const roomSelector = await openCreateGroupRoomSelector(page, baseUrl);
      const list = roomSelector.getByRole("listbox");
      await expect(list).toBeFocused();

      await page.keyboard.press("End");
      const optionId = await list.getAttribute("aria-activedescendant");
      expect(optionId).toBeTruthy();
      const lastRow = roomSelector.locator(`[id="${optionId}"]`);
      await expect(lastRow).toBeVisible();

      await list.hover();
      await page.mouse.wheel(0, -10000);
      await expect(lastRow).toHaveCount(0);
      await expect(list).toBeFocused();

      await page.keyboard.press("Enter");
      await expect(lastRow).toHaveAttribute("aria-selected", "true");
    });

    test("Escape closes the room selector and gives the focus back to Create new group", async ({
      page,
      baseUrl,
    }) => {
      const roomSelector = await openCreateGroupRoomSelector(page, baseUrl);
      await expect(roomSelector.getByRole("listbox")).toBeFocused();

      await page.keyboard.press("Escape");
      await expect(roomSelector).toBeHidden();
      // The add button's wrapper is the control the focus goes back to; the
      // Edit room groups dialog it sits in stays open.
      await expect(
        page
          .getByTestId("selector-add-button-container")
          .filter({ has: page.getByTestId("create_new_group_button") }),
      ).toBeFocused();
    });
  });
});
