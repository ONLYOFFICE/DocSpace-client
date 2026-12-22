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
import type { WorkerFixture } from "@docspace/shared/__mocks__/e2e";

import {
  aiChatStoreHandlers,
  aiConfigHandler,
  aiSectionsHandlers,
  capabilitiesHandler,
  createLinksRouteHandler,
  fileSharedUsersHandler,
  filesSettingsHandler,
  freeQuotaHandler,
  myHandler,
  primaryLinkHandler,
  privacyroomKeysHandlers,
  recentHandler,
  roomLinksHandler,
  roomPrimaryLinkHandler,
  rootHandler,
  selfActivationStatusHandler,
  settingsHandler,
  sharedWithMeHandler,
  tariffHandler,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import { aiChatProfilesListHandler } from "@docspace/shared/__mocks__/handlers/ai/chatStores";
import { appsHandler } from "@docspace/shared/__mocks__/handlers/apps";
import { defaultTemplatesHandler } from "@docspace/shared/__mocks__/handlers/files/defaultTemplates";
import { metadataTemplatesHandlers } from "@docspace/shared/__mocks__/handlers/files/metadata";
import { portalUsersCountHandler } from "@docspace/shared/__mocks__/handlers/portal/portalInfo";
import { quotaHandler } from "@docspace/shared/__mocks__/handlers/portal/quota";
import { buildHandler } from "@docspace/shared/__mocks__/handlers/settings/build";
import { colorThemeHandler } from "@docspace/shared/__mocks__/handlers/settings/colorTheme";
import { paymentSettingsHandler } from "@docspace/shared/__mocks__/handlers/settings/paymentSettings";
import { tfaAppSettingsHandler } from "@docspace/shared/__mocks__/handlers/settings/tfaAppSettings";
import { webPluginsHandler } from "@docspace/shared/__mocks__/handlers/settings/webplugins";
import { getEmptyInvitationLink } from "@docspace/shared/__mocks__/handlers/files/roomInvite";
import { roomTagsHandler } from "@docspace/shared/__mocks__/handlers/rooms/tags";
import { ShareAccessRights } from "@docspace/shared/enums";

import {
  designOwnerNotActivatedHandler,
  DESIGN_ROOM,
  DESIGN_VIEWER,
  designViewerHandlers,
  designAccessPortalHandlers,
  designApiKeysHandlers,
  designAuditLifetimeHandler,
  designAuditTrailHandler,
  designAuthServiceHandler,
  designFavoritesHandler,
  designLoginHistoryHandler,
  designMetadataTemplates,
  designMigrationHandlers,
  designMyDocumentsHandler,
  designOAuthClientsHandler,
  designReferenceHandlers,
  designRoomContentHandler,
  designRoomHistoryHandler,
  designRoomMembersHandler,
  designSmtpSettingsHandler,
  designTrashHandler,
  designWebhooksHandlers,
} from "@docspace/shared/__mocks__/handlers/design-reference";

import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";

import { expect as baseExpect, test, TEST_PORT } from "./fixtures/base";

/**
 * Reference screenshots for the UI kit's design system, not a test.
 *
 * The design system that agents build mock-ups from carries pictures of the
 * product's screens. They used to be taken by hand on a live portal and went
 * stale. This spec takes them from the mocked client instead, so they follow
 * the product: re-run it and the pictures are current.
 *
 * Each case compares the page with its baseline under
 * `__tests__/screenshots/chromium/design-reference/`, named as the design
 * system's Screenshots asset group names it. A failure here means the product
 * no longer looks like the picture agents copy: update the baseline
 * (`--update-snapshots`), and the UI kit's `pnpm sync-screenshots` takes the
 * committed baselines over.
 *
 * Every case shows the same portal: a standalone Community portal seen by its
 * owner, with a valid tariff and the clock pinned, so no "Subscription
 * expired" or SaaS-only entry leaks into a picture an agent will copy.
 *
 * Update the baselines in Docker, where the fonts match production:
 *   docker-compose run --rm -T tests-local pnpm exec playwright test \
 *     __tests__/design-reference.spec.ts --update-snapshots=changed
 */

/** Between the mocks' expired and active tariff due dates, as the dashboard spec pins it. */
const FIXED_NOW = new Date("2026-02-10T12:00:00.000Z");

/** The size the design system's screenshots have always had. */
const VIEWPORT = { width: 1440, height: 900 };

const MY_DOCUMENTS_URL = "/rooms/personal/filter?folder=12764";
const ROOMS_URL = "/rooms/shared/";
const PEOPLE_URL = "/accounts/people";
const CUSTOMIZATION_URL = "/portal-settings/customization/general";

test.use({ viewport: VIEWPORT, timezoneId: "UTC", locale: "en-US" });

// Eighty-odd full pages, each loaded cold: under a whole suite's load a page
// can take longer than the defaults allow, and CI runs without retries.
const expect = baseExpect.configure({ timeout: 15_000 });

test.beforeEach(async ({ page, mockRequest }) => {
  test.slow();
  mockRequest.use(
    settingsHandler(TEST_PORT, TypeSettings.Authenticated),
    selfActivationStatusHandler(TEST_PORT, null, false, true),
    // Community edition: open source, paid up, nothing to renew.
    tariffHandler(TEST_PORT, true),
    freeQuotaHandler(TEST_PORT),
    rootHandler(TEST_PORT),
    filesSettingsHandler(TEST_PORT),
  );
  // A call of its own: within one `use` the first matching handler answers,
  // and a later call goes in front. One plausible team instead of the
  // assertion data.
  mockRequest.use(...designReferenceHandlers(TEST_PORT));

  await page.clock.setSystemTime(FIXED_NOW);
});

/** Compares the page with its baseline, named as the design system names it. */
const capture = async (page: Page, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await expectScreenshot(page, ["design-reference", name], {
    timeout: 15_000,
  });
};

test("11 Files: My documents", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(
    myHandler(TEST_PORT, true),
    designMyDocumentsHandler(TEST_PORT),
  );

  await page.goto(`${baseUrl}${MY_DOCUMENTS_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await capture(page, "11-files-my-documents.png");
});

test("12 Rooms list", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}${ROOMS_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await capture(page, "12-rooms-list.png");
});

test("30 People: members", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}${PEOPLE_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await capture(page, "30-people-members.png");
});

test("104 People: invite dialog", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}${PEOPLE_URL}`);
  await page.getByTestId("main-button").click();
  await page.getByTestId("collaborator").click();
  await expect(
    page.locator("#invite_panel_modal").getByTestId("modal-dialog"),
  ).toBeVisible();

  await capture(page, "104-people-invite-dialog.png");
});

test("40 Settings: customization, general", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}${CUSTOMIZATION_URL}`);
  await expect(page.getByTestId("general_tab")).toBeVisible();

  await capture(page, "40-settings-customization-general.png");
});

// ---------- Files and Rooms ----------

/** Opens a row's three-dot menu; `option` then hovers one entry to open its submenu. */
/** The list of a section: a table on desktop, rows on a tablet or a phone. */
const listOf = (page: Page) =>
  page.getByTestId("table-body").or(page.getByTestId("row-container"));

const openRowMenu = async (page: Page, row: number, option?: string) => {
  const table = page.getByTestId("table-body");
  await expect(table).toBeVisible();
  await table
    .getByTestId(`table-row-${row}`)
    .getByTestId("context-menu-button")
    .first()
    .click();

  if (!option) return;
  const item = page.getByTestId(option).first();
  await item.hover();
  await expect(item).toBeVisible();
};

test("10 Home", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}/dashboard`);
  await expect(page.locator('[data-tour-id="dashboard-create"]')).toBeVisible({
    timeout: 15_000,
  });

  await capture(page, "10-home-dashboard.png");
});

test("21 Files: favorites", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(designFavoritesHandler(TEST_PORT));

  await page.goto(`${baseUrl}/files/favorite/filter?folder=1`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await capture(page, "21-files-favorites.png");
});

test("22 Files: recent, empty", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(recentHandler(TEST_PORT, true));

  await page.goto(`${baseUrl}/recent/filter?folder=28934`);
  await expect(page.getByTestId("empty-view")).toBeVisible();

  await capture(page, "22-files-recent.png");
});

test("23 Files: shared with me, empty", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  mockRequest.use(sharedWithMeHandler(TEST_PORT, "empty"));

  await page.goto(`${baseUrl}/shared-with-me/filter?folder=4`);
  await expect(page.getByTestId("empty-view")).toBeVisible();

  await capture(page, "23-shared-with-me.png");
});

test("26 AI: agents, empty", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(
    aiConfigHandler(TEST_PORT),
    ...aiChatStoreHandlers(TEST_PORT),
    ...aiSectionsHandlers(TEST_PORT, [], []),
  );

  await page.goto(`${baseUrl}/ai-rooms/filter`);
  await expect(page.getByTestId("empty-view")).toBeVisible();

  await capture(page, "26-ai-rooms.png");
});

test("96 Rooms: a room's menu", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}${ROOMS_URL}`);
  await openRowMenu(page, 0);

  await capture(page, "96-room-context-menu.png");
});

test("100 Files: a document's menu, Share", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  mockRequest.use(
    myHandler(TEST_PORT, true),
    designMyDocumentsHandler(TEST_PORT),
  );

  await page.goto(`${baseUrl}${MY_DOCUMENTS_URL}`);
  await openRowMenu(page, 3, "option_share");

  await capture(page, "100-file-context-menu-share.png");
});

test("109 Files: a PDF form's menu", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(
    myHandler(TEST_PORT, true),
    designMyDocumentsHandler(TEST_PORT),
  );

  await page.goto(`${baseUrl}${MY_DOCUMENTS_URL}`);
  await openRowMenu(page, 5);

  await capture(page, "109-form-context-menu.png");
});

// ---------- a room ----------

/** A room's page; a form filling room lives in the Forms section. */
const roomUrl = (roomId: number, section = "rooms/shared") =>
  `/${section}/${roomId}/filter?folder=${roomId}`;

/** Opens one of the list's rooms, filled with the team's files. */
const openRoom = async (
  page: Page,
  baseUrl: string,
  mockRequest: WorkerFixture,
  roomId: number,
  section?: string,
  viewer?: number,
) => {
  mockRequest.use(
    designRoomContentHandler(TEST_PORT, roomId, viewer),
    designRoomMembersHandler(TEST_PORT, roomId),
    designRoomHistoryHandler(TEST_PORT, roomId),
  );

  await page.goto(`${baseUrl}${roomUrl(roomId, section)}`);
  await expect(listOf(page)).toBeVisible();
};

/** Opens the info panel, unless it is already open, on one of its tabs. */
const openInfoTab = async (page: Page, tab: string, panel: string) => {
  const tabButton = page.getByTestId(tab);
  if (!(await tabButton.isVisible().catch(() => false))) {
    await page.locator(".info-panel-toggle").click();
    await expect(tabButton).toBeVisible({ timeout: 10_000 });
  }
  await tabButton.click();
  await expect(page.getByTestId(panel)).toBeVisible();
};

/** The list alone, as a room opens: the info panel can be left open from before. */
const closeInfoPanel = async (page: Page) => {
  const panel = page.getByTestId("info_panel_files_view_container");
  if (!(await panel.isVisible().catch(() => false))) return;
  await page.locator(".info-panel-toggle").click();
  await expect(panel).toBeHidden();
};

test("13 Room: collaboration contents", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  await openRoom(page, baseUrl, mockRequest, DESIGN_ROOM.q4Campaign);
  await closeInfoPanel(page);

  await capture(page, "13-room-collaboration-contents.png");
});

test("14 Room: custom", async ({ page, baseUrl, mockRequest }) => {
  await openRoom(page, baseUrl, mockRequest, DESIGN_ROOM.vendorContracts);
  await closeInfoPanel(page);

  await capture(page, "14-room-custom-vendor-contracts.png");
});

test("15 Room: virtual data room", async ({ page, baseUrl, mockRequest }) => {
  await openRoom(page, baseUrl, mockRequest, DESIGN_ROOM.investor);
  await closeInfoPanel(page);

  await capture(page, "15-room-vdr-investor.png");
});

test("16 Room: public", async ({ page, baseUrl, mockRequest }) => {
  await openRoom(page, baseUrl, mockRequest, DESIGN_ROOM.pressKit);
  await closeInfoPanel(page);

  await capture(page, "16-room-public-press-kit.png");
});

test("93 Room info: members", async ({ page, baseUrl, mockRequest }) => {
  await openRoom(page, baseUrl, mockRequest, DESIGN_ROOM.q4Campaign);
  await openInfoTab(page, "info_members_tab", "info_panel_files_view_members");

  await capture(page, "93-room-info-members.png");
});

test("94 Room info: history", async ({ page, baseUrl, mockRequest }) => {
  await openRoom(page, baseUrl, mockRequest, DESIGN_ROOM.q4Campaign);
  await openInfoTab(page, "info_history_tab", "info_panel_files_view_history");

  await capture(page, "94-room-info-history.png");
});

test("95 Room info: details", async ({ page, baseUrl, mockRequest }) => {
  await openRoom(page, baseUrl, mockRequest, DESIGN_ROOM.q4Campaign);
  await openInfoTab(page, "info_details_tab", "info_panel_files_view_details");

  await capture(page, "95-room-info-details.png");
});

test("99 VDR info: members", async ({ page, baseUrl, mockRequest }) => {
  await openRoom(page, baseUrl, mockRequest, DESIGN_ROOM.investor);
  await openInfoTab(page, "info_members_tab", "info_panel_files_view_members");

  await capture(page, "99-vdr-room-info-members.png");
});

test("97 Room: invite dialog", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(getEmptyInvitationLink(TEST_PORT));

  await page.goto(`${baseUrl}${ROOMS_URL}`);
  // Q4 Marketing Campaign, the sixth room of the list.
  await openRowMenu(page, 5);
  await page.getByTestId("option_invite-users-to-room").click();
  await expect(
    page.locator("#invite_panel_modal").getByTestId("modal-dialog"),
  ).toBeVisible();
  // The panel's link block loads after the dialog itself.
  await page.waitForTimeout(300);

  await capture(page, "97-room-invite-dialog.png");
});

test("98 Public room info: shared links", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  mockRequest.use(
    getEmptyInvitationLink(TEST_PORT),
    roomPrimaryLinkHandler(TEST_PORT, DESIGN_ROOM.pressKit, false),
    roomLinksHandler(TEST_PORT, DESIGN_ROOM.pressKit, false),
  );
  await openRoom(page, baseUrl, mockRequest, DESIGN_ROOM.pressKit);
  await openInfoTab(page, "info_members_tab", "info_panel_files_view_members");
  await expect(
    page.getByTestId("info_panel_members_links_block"),
  ).toBeVisible();

  await capture(page, "98-public-room-links.png");
});

/** My documents with a document selected and the info panel on one tab. */
const openFileInfo = async (
  page: Page,
  baseUrl: string,
  mockRequest: WorkerFixture,
  tab: string,
  panel: string,
) => {
  // Without it a lasting error toast covers the panel's tabs.
  await page.route(/\/files\/fileops\/markasread$/, (route) =>
    route.fulfill({ json: { response: [] } }),
  );
  mockRequest.use(
    myHandler(TEST_PORT, true),
    designMyDocumentsHandler(TEST_PORT),
    fileSharedUsersHandler(TEST_PORT),
    primaryLinkHandler(TEST_PORT),
    createLinksRouteHandler(
      TEST_PORT,
      { access: ShareAccessRights.ReadOnly, title: "Shared link" },
      "GET" as never,
      true,
    ),
  );

  await page.goto(`${baseUrl}${MY_DOCUMENTS_URL}`);
  const table = page.getByTestId("table-body");
  await expect(table).toBeVisible();
  await table.getByTestId("table-row-3").click();
  await openInfoTab(page, tab, panel);
};

test("101 File: sharing", async ({ page, baseUrl, mockRequest }) => {
  await openFileInfo(
    page,
    baseUrl,
    mockRequest,
    "info_share_tab",
    "info_panel_files_view_share",
  );
  await expect(
    page.getByTestId("info_panel_members_list_item_1"),
  ).toBeVisible();

  await capture(page, "101-file-share-panel.png");
});

test("102 File: info panel", async ({ page, baseUrl, mockRequest }) => {
  await openFileInfo(
    page,
    baseUrl,
    mockRequest,
    "info_details_tab",
    "info_panel_files_view_details",
  );

  await capture(page, "102-file-info-panel.png");
});

test("91 Create room: choose type", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}${ROOMS_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();
  await page.getByTestId("main-button").click();
  await expect(page.getByTestId("room-type-list-item").first()).toBeVisible();

  await capture(page, "91-create-room-choose-type.png");
});

test("92 Create room: collaboration form", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  mockRequest.use(roomTagsHandler(TEST_PORT));

  await page.goto(`${baseUrl}${ROOMS_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();
  await page.getByTestId("main-button").click();
  await page
    .getByTestId("room-type-list-item")
    .filter({ hasText: "Collaboration room" })
    .click();
  await expect(page.getByTestId("create_room_dialog_save")).toBeVisible();

  await capture(page, "92-create-room-collaboration-form.png");
});

test("25 Encrypted rooms: empty", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(
    capabilitiesHandler(TEST_PORT, true),
    ...privacyroomKeysHandlers(TEST_PORT, {
      initial: [
        {
          id: "key-1",
          userId: "66faa6e4-f133-11ea-b126-00ffeec8b4ef",
          publicKey: "BASE64_PUBLIC_KEY_FIXTURE_FOR_TEST",
          privateKeyEnc: "",
          date: "2026-01-01T00:00:00.000Z",
          cryptoEngineId: "{DC522726-5E0E-43E5-AA02-8EA156BECBC5}",
        },
      ],
    }),
  );

  await page.goto(`${baseUrl}/private/filter`);
  await expect(page.getByTestId("empty-view")).toBeVisible({ timeout: 15_000 });

  await capture(page, "25-private-rooms.png");
});

// ---------- sections ----------

test("19 Rooms: archive", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}/rooms/archived/filter`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await capture(page, "19-rooms-archive.png");
});

test("20 Files: trash", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(designTrashHandler(TEST_PORT));

  await page.goto(`${baseUrl}/files/trash/filter`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await capture(page, "20-files-trash.png");
});

test("24 Rooms: templates, empty", async ({ page, baseUrl }) => {
  // The Templates entry of the article: the rooms list narrowed to templates.
  await page.goto(`${baseUrl}${ROOMS_URL}filter?searchArea=Templates`);
  await expect(page.getByTestId("empty-view")).toBeVisible();

  await capture(page, "24-rooms-templates.png");
});

test("27 Rooms: trash", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(designTrashHandler(TEST_PORT));

  await page.goto(`${baseUrl}/rooms/trash/filter`);
  await page.waitForLoadState("networkidle");

  await capture(page, "27-rooms-trash.png");
});

test("17 Forms section", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}/forms/filter`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await capture(page, "17-forms-section.png");
});

test("18 Form filling room", async ({ page, baseUrl, mockRequest }) => {
  await openRoom(
    page,
    baseUrl,
    mockRequest,
    DESIGN_ROOM.onboardingForms,
    "forms",
  );
  await closeInfoPanel(page);

  await capture(page, "18-form-filling-room.png");
});

// ---------- People ----------

/** A person's row in the contacts table, found by name. */
const personRow = (page: Page, name: string) =>
  page
    .getByTestId("table-body")
    .locator('[data-testid*="_row_"]')
    .filter({ hasText: name })
    .first();

test("31 People: groups", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}/accounts/groups/filter`);
  await expect(page.getByTestId("contacts_table_groups_row_0")).toBeVisible();

  await capture(page, "31-people-groups.png");
});

test("32 People: guests", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}/accounts/guests/filter`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await capture(page, "32-people-guests.png");
});

test("33 Profile", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}/profile/login`);
  await expect(page.getByTestId("main-profile")).toBeVisible();
  await page.waitForLoadState("networkidle");

  await capture(page, "33-profile.png");
});

test("34 Profile: notifications", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}/profile/notifications`);
  await expect(page.getByTestId("main-profile")).toBeVisible();
  await page.waitForLoadState("networkidle");

  await capture(page, "34-profile-notifications.png");
});

test("35 Profile menu", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}${PEOPLE_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();
  await page.getByTestId("profile_user_icon_button").click();
  await expect(page.getByTestId("user-menu-profile")).toBeVisible();

  await capture(page, "35-profile-menu.png");
});

test("103 People: invite menu", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}${PEOPLE_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();
  await page.getByTestId("main-button").click();
  await expect(page.getByTestId("collaborator")).toBeVisible();

  await capture(page, "103-people-invite-menu.png");
});

test("105 People: change type", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}${PEOPLE_URL}`);
  const row = personRow(page, "Sophia Reed");
  await expect(row).toBeVisible();
  // On a desktop the type is a drop-down in the row's Type column; the row
  // menu offers it only on a phone.
  await row.getByText("User", { exact: true }).click();
  await page.waitForTimeout(500);

  await capture(page, "105-people-change-type.png");
});

test("106 People: a room admin's profile", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}${PEOPLE_URL}`);
  const row = personRow(page, "Noah Foster");
  await expect(row).toBeVisible();
  // The DataTable selects a person from the row's checkbox, not from a click
  // in the middle of the row.
  await row.locator('[data-testid*="_checkbox_cell_"]').click();
  await expect(row).toHaveAttribute("aria-selected", "true");
  const panel = page.locator(".info-panel-scroll");
  if (!(await panel.isVisible().catch(() => false)))
    await page.locator(".info-panel-toggle").click();
  await expect(panel).toContainText("Noah Foster");

  await capture(page, "106-people-profile-info.png");
});

test("107 People: a group's members", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}/accounts/groups/dr-group-marketing/filter`);
  // The group's own page lists its members only: Sophia Reed, not Ethan Brooks.
  await expect(personRow(page, "Sophia Reed")).toBeVisible();
  await expect(personRow(page, "Ethan Brooks")).toBeHidden();

  await capture(page, "107-group-members.png");
});

test("108 People: add group", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}/accounts/groups/filter`);
  await expect(page.getByTestId("contacts_table_groups_row_0")).toBeVisible();
  await page.getByTestId("main-button").click();
  await expect(page.getByTestId("create_edit_group_name")).toBeVisible();

  await capture(page, "108-create-group-dialog.png");
});

// ---------- Settings ----------

/** Opens a settings page and waits for the element that means it has loaded. */
const openSettings = async (
  page: Page,
  baseUrl: string,
  url: string,
  ready: string,
) => {
  await page.goto(`${baseUrl}${url}`);
  await expect(page.locator(ready).first()).toBeVisible({ timeout: 15_000 });
  await page.waitForLoadState("networkidle");
};

const SETTINGS = "/portal-settings";
const testId = (id: string) => `[data-testid="${id}"]`;

test("41 Settings: document templates", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  mockRequest.use(defaultTemplatesHandler(TEST_PORT));
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/customization/default-templates`,
    testId("default-template-row-0"),
  );
  await capture(page, "41-settings-customization-document-templates.png");
});

test("42 Settings: appearance", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(colorThemeHandler(TEST_PORT));
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/customization/appearance`,
    testId("appearance_save_button"),
  );
  await capture(page, "42-settings-customization-appearance.png");
});

test("44 Settings: metadata templates", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  mockRequest.use(
    ...metadataTemplatesHandlers(TEST_PORT, designMetadataTemplates),
  );
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/customization/metadata-templates`,
    testId("metadata_template_row_1"),
  );
  await capture(page, "44-settings-customization-metadata-templates.png");
});

test("50 Settings: manual backup", async ({ page, baseUrl }) => {
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/backup/data-backup`,
    testId("manual-backup-wrapper"),
  );
  await capture(page, "50-settings-backup.png");
});

test("51 Settings: automatic backup", async ({ page, baseUrl }) => {
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/backup/auto-backup`,
    testId("auto-backup"),
  );
  await capture(page, "51-settings-auto-backup.png");
});

test("52 Settings: restore", async ({ page, baseUrl }) => {
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/restore/restore-backup`,
    testId("restore-backup"),
  );
  await capture(page, "52-settings-restore.png");
});

test("53 Settings: LDAP", async ({ page, baseUrl }) => {
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/integration/ldap`,
    testId("ldap_toggle_button"),
  );
  await capture(page, "53-settings-integration-ldap.png");
});

test("54 Settings: SSO", async ({ page, baseUrl }) => {
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/integration/sso`,
    testId("enable_sso_toggle_button"),
  );
  await capture(page, "54-settings-integration-sso.png");
});

test("57 Settings: plugins", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(
    settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
    webPluginsHandler(TEST_PORT, "withData"),
  );
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/integration/plugins`,
    testId("plugin_sdk_page_button"),
  );
  await capture(page, "57-settings-integration-plugins.png");
});

test("58 Settings: Document Service", async ({ page, baseUrl }) => {
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/integration/document-service`,
    testId("editor_url_input_block"),
  );
  await capture(page, "58-settings-integration-document-service.png");
});

test("60 Settings: storage management", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  // The team's active members: everyone but the pending invitations.
  mockRequest.use(portalUsersCountHandler(TEST_PORT, 8));
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/management/disk-space`,
    testId("portal_created_date"),
  );
  await capture(page, "60-settings-storage-management.png");
});

test("61 Settings: AI models", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(aiChatProfilesListHandler(TEST_PORT));
  await page.goto(`${baseUrl}${SETTINGS}/ai-settings/ai-models`);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);
  await capture(page, "61-settings-ai-models.png");
});

test("62 Settings: apps", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(appsHandler(TEST_PORT));
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/apps`,
    testId("settings-app-toggle-ai-rooms"),
  );
  await capture(page, "62-settings-apps.png");
});

test("63 Settings: upgrade", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(
    colorThemeHandler(TEST_PORT),
    paymentSettingsHandler(TEST_PORT),
    quotaHandler(TEST_PORT, true, false),
  );
  await openSettings(page, baseUrl, `${SETTINGS}/bonus`, testId("bonus"));
  await capture(page, "63-settings-upgrade-bonus.png");
});

test("65 About this program", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(
    settingsHandler(TEST_PORT, TypeSettings.Authenticated, {
      displayAbout: true,
    }),
    buildHandler(TEST_PORT),
  );
  await openSettings(
    page,
    baseUrl,
    `${ROOMS_URL}filter?action=about`,
    testId("about-products"),
  );
  await capture(page, "65-about-this-program.png");
});

test("70 Developer Tools: JavaScript SDK", async ({ page, baseUrl }) => {
  await openSettings(
    page,
    baseUrl,
    "/developer-tools/javascript-sdk",
    testId("sdk_preset_Apps_container"),
  );
  await capture(page, "70-devtools-js-sdk.png");
});

test("71 Developer Tools: Plugin SDK", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  mockRequest.use(
    settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
    webPluginsHandler(TEST_PORT, "withData"),
  );
  await openSettings(
    page,
    baseUrl,
    "/developer-tools/plugin-sdk",
    testId("upload_plugin_button"),
  );
  await capture(page, "71-devtools-plugin-sdk.png");
});

/** The security pages' own requests: access settings and the second factor. */
const useSecurityMocks = (mockRequest: WorkerFixture) =>
  mockRequest.use(
    tfaAppSettingsHandler(TEST_PORT, false),
    ...designAccessPortalHandlers(TEST_PORT),
  );

test("43 Settings: access to the portal", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  useSecurityMocks(mockRequest);
  // Sign-up by email open to the company's own domain.
  mockRequest.use(
    settingsHandler(TEST_PORT, TypeSettings.Authenticated, {
      trustedDomainsType: 1,
      trustedDomains: ["example.com"],
    }),
  );
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/security/access-portal`,
    testId("invitation_settings_guests_checkbox"),
  );
  await capture(page, "43-settings-security-access.png");
});

test("48 Settings: login history", async ({ page, baseUrl, mockRequest }) => {
  useSecurityMocks(mockRequest);
  mockRequest.use(
    designLoginHistoryHandler(TEST_PORT),
    designAuditLifetimeHandler(TEST_PORT),
  );
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/security/login-history`,
    testId("login_history_download_report_button"),
  );
  await expect(page.getByText("Login Success").first()).toBeVisible();
  await capture(page, "48-settings-security-login-history.png");
});

test("49 Settings: audit trail", async ({ page, baseUrl, mockRequest }) => {
  useSecurityMocks(mockRequest);
  mockRequest.use(
    designAuditTrailHandler(TEST_PORT),
    designAuditLifetimeHandler(TEST_PORT),
  );
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/security/audit-trail`,
    testId("audit_trail_download_report_button"),
  );
  await expect(page.getByText("Room created").first()).toBeVisible();
  await capture(page, "49-settings-security-audit-trail.png");
});

test("55 Settings: third-party services", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  mockRequest.use(designAuthServiceHandler(TEST_PORT));
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/integration/third-party-services`,
    testId("google_item"),
  );
  await capture(page, "55-settings-integration-third-party.png");
});

test("56 Settings: SMTP", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(designSmtpSettingsHandler(TEST_PORT));
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/integration/smtp-settings`,
    testId("smtp_sender_email_input"),
  );
  await capture(page, "56-settings-integration-smtp.png");
});

test("59 Settings: data import", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(...designMigrationHandlers(TEST_PORT));
  await openSettings(
    page,
    baseUrl,
    `${SETTINGS}/data-import`,
    '[data-testid^="workspace_item_"]',
  );
  await capture(page, "59-settings-data-import.png");
});

test("72 Developer Tools: webhooks", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(...designWebhooksHandlers(TEST_PORT));
  await openSettings(
    page,
    baseUrl,
    "/developer-tools/webhooks",
    "text=CRM sync",
  );
  await capture(page, "72-devtools-webhooks.png");
});

test("73 Developer Tools: OAuth", async ({ page, baseUrl, mockRequest }) => {
  // The OAuth section is there only with the identity server on.
  mockRequest.use(
    capabilitiesHandler(TEST_PORT, true),
    designOAuthClientsHandler(TEST_PORT),
  );
  await openSettings(
    page,
    baseUrl,
    "/developer-tools/oauth",
    testId("app_scopes_tags_cell"),
  );
  await capture(page, "73-devtools-oauth.png");
});

test("74 Developer Tools: API keys", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(...designApiKeysHandlers(TEST_PORT));
  await openSettings(
    page,
    baseUrl,
    "/developer-tools/api-keys",
    testId("create_new_secret_key_button"),
  );
  await expect(page.getByText("Reporting integration")).toBeVisible();
  await capture(page, "74-devtools-api-keys.png");
});

// ---------- a member's view ----------

/** Signs Ethan Brooks in instead of the owner: a User, e-mail not activated. */
const asViewer = (mockRequest: WorkerFixture) =>
  mockRequest.use(...designViewerHandlers(TEST_PORT));

test("120 Member: home", async ({ page, baseUrl, mockRequest }) => {
  asViewer(mockRequest);
  await page.goto(`${baseUrl}/dashboard`);
  await expect(page.locator('[data-tour-id="dashboard-create"]')).toBeVisible({
    timeout: 15_000,
  });
  await page.waitForLoadState("networkidle");

  await capture(page, "120-viewer-home.png");
});

test("121 Member: rooms list", async ({ page, baseUrl, mockRequest }) => {
  asViewer(mockRequest);
  await page.goto(`${baseUrl}${ROOMS_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();

  await capture(page, "121-viewer-rooms-list.png");
});

test("122 Member: a room as its Viewer", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  asViewer(mockRequest);
  await openRoom(
    page,
    baseUrl,
    mockRequest,
    DESIGN_ROOM.q4Campaign,
    undefined,
    DESIGN_VIEWER,
  );
  await closeInfoPanel(page);

  await capture(page, "122-viewer-room-q4-read-only.png");
});

test("123 Member: a form filling room as its filler", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  asViewer(mockRequest);
  await openRoom(
    page,
    baseUrl,
    mockRequest,
    DESIGN_ROOM.onboardingForms,
    "forms",
    DESIGN_VIEWER,
  );
  await closeInfoPanel(page);

  await capture(page, "123-viewer-forms-room-filler.png");
});

test("124 Member: Files before the e-mail is activated", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  asViewer(mockRequest);
  mockRequest.use(
    myHandler(TEST_PORT, true),
    designMyDocumentsHandler(TEST_PORT, true),
  );
  await page.goto(`${baseUrl}${MY_DOCUMENTS_URL}`);
  await expect(page.getByTestId("empty-view")).toBeVisible();

  await capture(page, "124-viewer-files-before-email-activation.png");
});

test("125 Member: a file's menu as Viewer", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  asViewer(mockRequest);
  await openRoom(
    page,
    baseUrl,
    mockRequest,
    DESIGN_ROOM.q4Campaign,
    undefined,
    DESIGN_VIEWER,
  );
  await closeInfoPanel(page);
  // Campaign Brief.docx, the first file after the two folders.
  await openRowMenu(page, 2);

  await capture(page, "125-viewer-file-context-menu.png");
});

// ---------- after the setup wizard ----------

const openHome = async (page: Page, baseUrl: string) => {
  await page.goto(`${baseUrl}/dashboard`);
  await expect(page.locator('[data-tour-id="dashboard-create"]')).toBeVisible({
    timeout: 15_000,
  });
  await page.waitForLoadState("networkidle");
};

test("03 Home right after the wizard", async ({
  page,
  baseUrl,
  mockRequest,
}) => {
  mockRequest.use(designOwnerNotActivatedHandler(TEST_PORT));
  await openHome(page, baseUrl);

  await capture(page, "03-after-wizard.png");
});

test("05 Home once the e-mail is activated", async ({ page, baseUrl }) => {
  await openHome(page, baseUrl);

  await capture(page, "05-email-activated.png");
});

// ---------- the + New menu ----------

test("145 Files: the + New menu", async ({ page, baseUrl, mockRequest }) => {
  mockRequest.use(
    myHandler(TEST_PORT, true),
    designMyDocumentsHandler(TEST_PORT),
  );

  await page.goto(`${baseUrl}${MY_DOCUMENTS_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();
  await page.getByTestId("main-button").click();
  // The last item, so the whole menu has rendered.
  await expect(page.getByText("Upload folder", { exact: true })).toBeVisible();

  // Off the menu, so no item shows the pointer's hover.
  await page.mouse.move(1300, 850);
  await capture(page, "145-files-new-menu.png");
});

test("146 Room: the + New menu", async ({ page, baseUrl, mockRequest }) => {
  await openRoom(page, baseUrl, mockRequest, DESIGN_ROOM.q4Campaign);
  await closeInfoPanel(page);
  await page.getByTestId("main-button").click();
  // The last item, so the whole menu has rendered.
  await expect(page.getByText("Upload folder", { exact: true })).toBeVisible();

  // Off the menu, so no item shows the pointer's hover.
  await page.mouse.move(1300, 850);
  await capture(page, "146-room-new-menu.png");
});

// ---------- tablet and phone ----------

/** The narrowest tablet the layout has: rows instead of a table, a 60px nav. */
const TABLET = { width: 768, height: 1024 };

/** A phone: no nav panel, a top bar with a burger, a floating + button. */
const PHONE = { width: 375, height: 812 };

test.describe("Tablet", () => {
  test.use({ viewport: TABLET, hasTouch: true });

  test("130 Tablet: rooms list", async ({ page, baseUrl }) => {
    await page.goto(`${baseUrl}${ROOMS_URL}`);
    await expect(listOf(page)).toBeVisible();

    await capture(page, "130-tablet-rooms-list.png");
  });

  test("131 Tablet: My documents", async ({ page, baseUrl, mockRequest }) => {
    mockRequest.use(
      myHandler(TEST_PORT, true),
      designMyDocumentsHandler(TEST_PORT),
    );
    await page.goto(`${baseUrl}${MY_DOCUMENTS_URL}`);
    await expect(listOf(page)).toBeVisible();

    await capture(page, "131-tablet-files-my-documents.png");
  });

  test("132 Tablet: a room", async ({ page, baseUrl, mockRequest }) => {
    await openRoom(page, baseUrl, mockRequest, DESIGN_ROOM.q4Campaign);
    await closeInfoPanel(page);

    await capture(page, "132-tablet-room-contents.png");
  });
});

test.describe("Phone", () => {
  test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

  // The "get the app" banner a phone's browser shows above the portal: it is
  // not the product's screen, so it is dismissed as a user would.
  test.beforeEach(async ({ page, baseUrl }) => {
    await page
      .context()
      .addCookies([
        { name: "smartbanner-closed", value: "true", url: baseUrl },
      ]);
  });

  test("135 Phone: rooms list", async ({ page, baseUrl }) => {
    await page.goto(`${baseUrl}${ROOMS_URL}`);
    await expect(listOf(page)).toBeVisible();

    await capture(page, "135-mobile-rooms-list.png");
  });

  test("136 Phone: My documents", async ({ page, baseUrl, mockRequest }) => {
    mockRequest.use(
      myHandler(TEST_PORT, true),
      designMyDocumentsHandler(TEST_PORT),
    );
    await page.goto(`${baseUrl}${MY_DOCUMENTS_URL}`);
    await expect(listOf(page)).toBeVisible();

    await capture(page, "136-mobile-files-my-documents.png");
  });

  test("137 Phone: a room", async ({ page, baseUrl, mockRequest }) => {
    await openRoom(page, baseUrl, mockRequest, DESIGN_ROOM.q4Campaign);

    await capture(page, "137-mobile-room-contents.png");
  });

  test("138 Phone: the navigation open", async ({ page, baseUrl }) => {
    await page.goto(`${baseUrl}${ROOMS_URL}`);
    await expect(listOf(page)).toBeVisible();
    await page.locator('[name="catalog-burger"]').click();
    await expect(page.locator("#article-container")).toBeVisible();
    await page.waitForTimeout(500);

    await capture(page, "138-mobile-navigation-open.png");
  });

  test("139 Phone: the + menu", async ({ page, baseUrl, mockRequest }) => {
    mockRequest.use(
      myHandler(TEST_PORT, true),
      designMyDocumentsHandler(TEST_PORT),
    );
    await page.goto(`${baseUrl}${MY_DOCUMENTS_URL}`);
    await expect(listOf(page)).toBeVisible();
    await page.getByTestId("floating-button").click();
    await page.waitForTimeout(500);

    // Off the menu, so no item shows the pointer's hover.
    await page.mouse.move(2, 700);
    await capture(page, "139-mobile-new-menu.png");
  });

  test("140 Phone: a file's menu", async ({ page, baseUrl, mockRequest }) => {
    mockRequest.use(
      myHandler(TEST_PORT, true),
      designMyDocumentsHandler(TEST_PORT),
    );
    await page.goto(`${baseUrl}${MY_DOCUMENTS_URL}`);
    await expect(listOf(page)).toBeVisible();
    // Meeting Notes.docx, the fourth row.
    await page
      .getByTestId("files_row_3")
      .getByTestId("context-menu-button")
      .first()
      .click();
    await expect(
      page.locator('[id^="option_"]').filter({ visible: true }).first(),
    ).toBeVisible();
    await page.waitForTimeout(500);

    await capture(page, "140-mobile-file-context-menu.png");
  });
});
