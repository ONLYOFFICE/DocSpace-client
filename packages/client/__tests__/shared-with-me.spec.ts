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

import { ShareAccessRights } from "@docspace/shared/enums";

import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";
import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";
import {
  rootHandler,
  selfActivationStatusHandler,
  settingsHandler,
  sharedWithMeHandler,
  TypeSettings,
  shareHandler,
  createLinkRouteHandler,
  shareToUserHandler,
} from "@docspace/shared/__mocks__/handlers";
import { createLinksRouteHandler } from "@docspace/shared/__mocks__/handlers/share/link";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

test.describe("Shared with me", () => {
  test.beforeEach(async ({ mockRequest }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      sharedWithMeHandler(TEST_PORT),
    );
  });

  test("should navigate to shared with me page", async ({ page, baseUrl }) => {
    // Navigate to shared with me page
    await page.goto(`${baseUrl}/shared-with-me/filter?folder=4`);

    // Wait for the page to load and table to be visible
    const table = page.getByTestId("table-body");
    await expect(table).toBeVisible();

    // Find the file link with more flexible selector (a tag anywhere within table-list-item)
    const title = table.locator(".table-list-item a").first();

    // Wait for the element to be visible and have text
    await expect(title).toBeVisible();
    await expect(title).toHaveText("share test");
  });

  test("should handle empty shared files list", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    // Create empty mock data
    mockRequest.use(
      rootHandler(TEST_PORT),
      sharedWithMeHandler(TEST_PORT, "empty"),
    );

    await page.goto(`${baseUrl}/shared-with-me/filter?folder=4`);

    const emptyView = page.getByTestId("empty-view");
    await expect(emptyView).toBeVisible();

    // Should not have any table list items

    await expectScreenshot(page, [
      "desktop",
      "shared-with-me",
      "shared-with-me-empty.png",
    ]);
  });

  test("should remove shared file via context menu and display empty state", async ({
    page,
    mockRequest,
    wsMock,
    baseUrl,
  }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithSocket),
    );

    await wsMock.setupWebSocketMock();

    await page.goto(`${baseUrl}/shared-with-me/filter?folder=4`);

    const table = page.getByTestId("table-body");
    await expect(table).toBeVisible();

    const contextMenuButton = table.getByTestId("context-menu-button").first();
    await expect(contextMenuButton).toBeVisible();

    await contextMenuButton.click();

    const removeFromListOption = page.getByTestId(
      "remove-shared-folder-or-file",
    );
    await expect(removeFromListOption).toBeVisible();

    await removeFromListOption.click();

    const deleteDialog = page.getByTestId("delete-dialog");

    const submitButton = deleteDialog.getByTestId("delete_dialog_modal_submit");

    await expect(submitButton).toBeVisible();

    mockRequest.use(shareHandler(TEST_PORT));

    submitButton.click();

    const loader = table.getByTestId("loader").first();

    await expect(loader).toBeVisible();

    wsMock.emitModifyFolder({
      cmd: "delete",
      id: 1,
      type: "file",
      data: "",
    });

    await loader.waitFor({ state: "detached" });

    const emptyView = page.getByTestId("empty-view");
    await expect(emptyView).toBeVisible();

    wsMock.closeConnection();
  });

  test("should remove shared file via header menu and display empty state", async ({
    page,
    mockRequest,
    wsMock,
    baseUrl,
  }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithSocket),
    );

    await wsMock.setupWebSocketMock();

    await page.goto(`${baseUrl}/shared-with-me/filter?folder=4`);

    const table = page.getByTestId("table-body");
    await expect(table).toBeVisible();

    const fileRow = table.locator("#file_1");
    await expect(fileRow).toBeVisible();

    const icon = fileRow.getByTestId("room-icon");

    // Under the pointer the icon turns into the row's checkbox, which takes
    // the click, as it does for a user. `force` skips only Playwright's
    // hit-target check, which used to pass because the row was a
    // role="button" drop zone.
    await icon.click({ force: true });

    const checkBox = fileRow.getByRole("checkbox");

    await checkBox.check();

    const removeFromListOption = page.locator(
      "#menu-remove-from-shared-with-me",
    );
    await expect(removeFromListOption).toBeVisible();

    await removeFromListOption.click();

    const deleteDialog = page.getByTestId("delete-dialog");

    const submitButton = deleteDialog.getByTestId("delete_dialog_modal_submit");

    await expect(submitButton).toBeVisible();

    mockRequest.use(shareHandler(TEST_PORT));

    submitButton.click();

    const loader = table.getByTestId("loader").first();

    await expect(loader).toBeVisible();

    wsMock.emitModifyFolder({
      cmd: "delete",
      id: 1,
      type: "file",
      data: "",
    });

    await loader.waitFor({ state: "detached" });

    const emptyView = page.getByTestId("empty-view");
    await expect(emptyView).toBeVisible();

    wsMock.closeConnection();
  });

  test("should display 'Shared By' column in shared with me table header", async ({
    page,
    baseUrl,
  }) => {
    await page.goto(`${baseUrl}/shared-with-me/filter?folder=4`);

    const table = page.getByTestId("table-header");
    await expect(table).toBeVisible();

    const sharedByColumn = table.getByTestId(
      "data-table-header-SharedByShareWithMe",
    );
    await expect(sharedByColumn).toBeVisible();
  });

  test("should hide 'Shared By' column when disabled in table settings", async ({
    page,
    baseUrl,
  }) => {
    await page.goto(`${baseUrl}/shared-with-me/filter?folder=4`);

    const tableHeader = page.getByTestId("table-header");
    await expect(tableHeader).toBeVisible();

    const tableSettings = tableHeader.getByTestId("data-table-settings-button");
    await expect(tableSettings).toBeVisible();

    await tableSettings.click();

    const sharedByOption = page.getByTestId(
      "data-table-settings-SharedByShareWithMe",
    );

    await expect(sharedByOption).toBeVisible();

    await sharedByOption.uncheck();

    const sharedByColumn = tableHeader.getByTestId(
      "data-table-header-SharedByShareWithMe",
    );
    await expect(sharedByColumn).not.toBeVisible();
  });

  test("should display 'Access Level' column in shared with me table header", async ({
    page,
    baseUrl,
  }) => {
    await page.goto(`${baseUrl}/shared-with-me/filter?folder=4`);

    const table = page.getByTestId("table-header");
    await expect(table).toBeVisible();

    const accessLevelColumn = table.getByTestId(
      "data-table-header-AccessLevelShareWithMe",
    );
    await expect(accessLevelColumn).toBeVisible();
  });

  test("should hide 'Access Level' column when disabled in table settings", async ({
    page,
    baseUrl,
  }) => {
    await page.goto(`${baseUrl}/shared-with-me/filter?folder=4`);

    const tableHeader = page.getByTestId("table-header");
    await expect(tableHeader).toBeVisible();

    const tableSettings = tableHeader.getByTestId("data-table-settings-button");
    await expect(tableSettings).toBeVisible();

    await tableSettings.click();

    const accessLevelOption = page.getByTestId(
      "data-table-settings-AccessLevelShareWithMe",
    );

    await expect(accessLevelOption).toBeVisible();

    await accessLevelOption.uncheck();

    const accessLevelColumn = tableHeader.getByTestId(
      "data-table-header-AccessLevelShareWithMe",
    );
    await expect(accessLevelColumn).not.toBeVisible();
  });

  test("should copy shared link to clipboard via context menu", async ({
    page,
    mockRequest,
    context,
    baseUrl,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);

    await page.goto(`${baseUrl}/shared-with-me/filter?folder=4`);

    const tableBody = page.getByTestId("table-body");
    await expect(tableBody).toBeVisible();

    const contextMenuButton = tableBody
      .getByTestId("context-menu-button")
      .first();
    await expect(contextMenuButton).toBeVisible();

    await contextMenuButton.click();

    const shareOption = page.getByTestId("share");
    await expect(shareOption).toBeVisible();

    await shareOption.click();

    const copyLinkOption = page.getByTestId("option_copy-shared-link");
    await expect(copyLinkOption).toBeVisible();

    const shareLink = `${baseUrl}/s/0000000`;

    mockRequest.use(
      createLinkRouteHandler(TEST_PORT, {
        title: "Shared link",
        shareLink: shareLink,
        access: ShareAccessRights.ReadOnly,
      }),
    );

    await copyLinkOption.click();

    await page.getByTestId("toast-content").waitFor({
      state: "attached",
    });

    const handle = await page.evaluateHandle(() =>
      navigator.clipboard.readText(),
    );

    const text = await handle.jsonValue();

    expect(text).toBe(shareLink);
  });

  test("should open info panel when clicking manage link in copy notification toast", async ({
    page,
    mockRequest,
    context,
    baseUrl,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);

    await page.goto(`${baseUrl}/shared-with-me/filter?folder=4`);

    const tableBody = page.getByTestId("table-body");
    await expect(tableBody).toBeVisible();

    const contextMenuButton = tableBody
      .getByTestId("context-menu-button")
      .first();
    await expect(contextMenuButton).toBeVisible();

    await contextMenuButton.click();

    const shareOption = page.getByTestId("share");
    await expect(shareOption).toBeVisible();

    await shareOption.click();

    const copyLinkOption = page.getByTestId("option_copy-shared-link");
    await expect(copyLinkOption).toBeVisible();

    mockRequest.use(
      createLinkRouteHandler(
        TEST_PORT,
        {
          linkId: "1",
          title: "Shared link",
          shareLink: `${baseUrl}/s/0000000`,
          access: ShareAccessRights.ReadOnly,
        },
        "POST",
      ),
    );

    await copyLinkOption.click();

    const toastContent = page.getByTestId("toast-content");
    await expect(toastContent).toBeVisible();

    await toastContent.hover();

    const manageOption = toastContent.getByTestId("link");
    await expect(manageOption).toBeVisible();

    mockRequest.use(
      createLinksRouteHandler(
        TEST_PORT,
        [
          {
            linkId: "1",
            title: "Shared link",
            shareLink: `${baseUrl}/s/0000000`,
            access: ShareAccessRights.ReadOnly,
          },
          {
            linkId: "2",
            title: "Shared link",
            shareLink: `${baseUrl}/s/0000000`,
            access: ShareAccessRights.ReadOnly,
          },
        ],
        "GET",
        true,
      ),
      shareToUserHandler(TEST_PORT),
    );

    await manageOption.click();

    const infoPanel = page.getByTestId("info_panel_files_view_share");
    await expect(infoPanel).toBeVisible();
  });
});
