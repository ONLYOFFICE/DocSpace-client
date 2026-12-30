// (c) Copyright Ascensio System SIA 2009-2026
//
// This program is a free software product.
// You can redistribute it and/or modify it under the terms
// of the GNU Affero General Public License (AGPL) version 3 as published by the Free Software
// Foundation. In accordance with Section 7(a) of the GNU AGPL its Section 15 shall be amended
// to the effect that Ascensio System SIA expressly excludes the warranty of non-infringement of
// any third-party rights.
//
// This program is distributed WITHOUT ANY WARRANTY, without even the implied warranty
// of MERCHANTABILITY or FITNESS FOR A PARTICULAR  PURPOSE. For details, see
// the GNU AGPL at: http://www.gnu.org/licenses/agpl-3.0.html
//
// You can contact Ascensio System SIA at Lubanas st. 125a-25, Riga, Latvia, EU, LV-1021.
//
// The  interactive user interfaces in modified source and object code versions of the Program must
// display Appropriate Legal Notices, as required under Section 5 of the GNU AGPL version 3.
//
// Pursuant to Section 7(b) of the License you must retain the original Product logo when
// distributing the program. Pursuant to Section 7(e) we decline to grant you any rights under
// trademark law for use of our trademarks.
//
// All the Product's GUI elements, including illustrations and icon sets, as well as technical writing
// content are licensed under the terms of the Creative Commons Attribution-ShareAlike 4.0
// International. See the License terms at http://creativecommons.org/licenses/by-sa/4.0/legalcode

import type { Page } from "@playwright/test";

import {
  filesSettingsHandler,
  myDocumentsHandler,
  myHandler,
  roomContentHandler,
  roomListHandler,
  roomMembersHandlers,
  rootHandler,
  selfActivationStatusHandler,
  settingsHandler,
  TypeRoomList,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";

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

const PERSONAL_FOLDER_URL = "/rooms/personal/filter?folder=12764";
const ROOM_ID = 33;
const ROOM_URL = `/rooms/shared/${ROOM_ID}/filter?folder=${ROOM_ID}`;

const ROW_DOCX = 3;
const ROW_FOLDER = 0;
const DOCX_TITLE = "ONLYOFFICE Document Sample.docx";

type TFakeWidgetPlugin = {
  name: string;
  item?: { filesType?: string[]; tabs?: string[] };
  withTab?: boolean;
};

const fakePluginSource = (plugin: TFakeWidgetPlugin) => `
import { jsx } from "react/jsx-runtime";
import { Text } from "@onlyoffice/apps-ui-kit";
import { useCurrentFile } from "@onlyoffice/docspace-plugin-sdk/react";

const config = ${JSON.stringify(plugin)};

const ReviewStatus = () => {
  const file = useCurrentFile();

  return jsx("div", {
    id: config.name + "-status",
    style: { padding: 12, border: "1px solid var(--border-service-color)", borderRadius: 6 },
    children: jsx(Text, { fontWeight: 600, children: "Under review: " + (file ? file.title : "") }),
  });
};

const ReviewTab = () =>
  jsx("div", {
    id: config.name + "-tab",
    children: jsx(Text, { children: "Review comments" }),
  });

const widgets = new Map([
  [config.name + "-status", { key: config.name + "-status", component: ReviewStatus, ...config.item }],
]);

const tabs = new Map(
  config.withTab
    ? [[config.name + "-tab", { key: config.name + "-tab", subMenu: { name: "Review" }, component: ReviewTab }]]
    : [],
);

export default {
  status: "active",
  onLoadCallback: async () => {},
  updateStatus: () => {},
  getStatus: () => "active",
  setOnLoadCallback: () => {},
  infoPanelWidgetItems: widgets,
  addInfoPanelWidgetItem: (item) => widgets.set(item.key, item),
  getInfoPanelWidgetItems: () => widgets,
  updateInfoPanelWidgetItem: (item) => widgets.set(item.key, item),
  infoPanelItems: tabs,
  addInfoPanelItem: (item) => tabs.set(item.key, item),
  getInfoPanelItems: () => tabs,
  updateInfoPanelItem: (item) => tabs.set(item.key, item),
};
`;

const fakePluginHandlers = (
  plugins: TFakeWidgetPlugin[],
  scopes = "InfoPanelWidget",
) => fakePlugins(plugins, scopes, fakePluginSource);

const widget = (page: Page, name: string) => page.locator(`#${name}-status`);

async function selectRow(page: Page, rowIndex: number) {
  const row = page.getByTestId("table-body").getByTestId(`table-row-${rowIndex}`);
  await expect(row).toBeVisible();
  await row.getByTestId("room-icon-image").click({ force: true });
}

async function openInfoPanel(page: Page) {
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("SHOW_INFO_PANEL_EVENT"));
  });
  await expect(page.getByTestId("info_panel_aside_header")).toBeVisible();
}

async function openTab(page: Page, tab: string) {
  await page.getByTestId(`${tab}_tab`).click();
  await expect(page.getByTestId(`${tab}_tab`)).toHaveAttribute(
    "aria-selected",
    "true",
  );
}

test.describe("Info panel widget plugin scope", () => {
  test.beforeEach(({ mockRequest }) => {
    mockRequest.use(
      rootHandler(TEST_PORT),
      filesSettingsHandler(TEST_PORT),
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
      selfActivationStatusHandler(TEST_PORT, null, false, true),
      myHandler(TEST_PORT, true),
      myDocumentsHandler(TEST_PORT, true),
    );
  });

  test("The widget sits under the item's title on every tab, with the selection as its current file", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const plugins = [{ name: "review", item: { filesType: ["file"] } }];
    mockRequest.use(...fakePluginHandlers(plugins));

    await openWithPlugins(page, `${baseUrl}${PERSONAL_FOLDER_URL}`, plugins);
    await selectRow(page, ROW_DOCX);
    await openInfoPanel(page);

    const status = widget(page, "review");
    await expect(status).toHaveText(`Under review: ${DOCX_TITLE}`);

    const slot = page.getByTestId("info_panel_plugin_widgets");
    const header = await page.getByTestId("info_panel_aside_header").boundingBox();
    const slotBox = await slot.boundingBox();

    if (!header || !slotBox) throw new Error("The info panel is not laid out");

    await page.mouse.move(0, 0);
    await expectScreenshot(
      page,
      ["desktop", "plugins-info-panel-widget", "info-panel-widget_docx.png"],
      {
        clip: {
          x: header.x,
          y: header.y,
          width: header.width,
          height: slotBox.y + slotBox.height + 16 - header.y,
        },
      },
    );

    await openTab(page, "info_history");
    await expect(status).toBeVisible();

    await page.keyboard.press("Escape");
    await selectRow(page, ROW_FOLDER);
    await expect(
      page.getByTestId("info_panel_files_view_container"),
    ).toContainText("New folder");
    await expect(slot).toHaveCount(0);
  });

  test("A widget that names tabs is shown only on those", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const plugins = [{ name: "review", item: { tabs: ["info_details"] } }];
    mockRequest.use(...fakePluginHandlers(plugins));

    await openWithPlugins(page, `${baseUrl}${PERSONAL_FOLDER_URL}`, plugins);
    await selectRow(page, ROW_DOCX);
    await openInfoPanel(page);

    await openTab(page, "info_details");
    await expect(widget(page, "review")).toBeVisible();

    await openTab(page, "info_history");
    await expect(widget(page, "review")).toHaveCount(0);
  });

  test("Widget on a plugin tab", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const plugins = [{ name: "review", withTab: true }];
    mockRequest.use(
      ...fakePluginHandlers(plugins, "InfoPanel,InfoPanelWidget"),
    );

    await openWithPlugins(page, `${baseUrl}${PERSONAL_FOLDER_URL}`, plugins);
    await selectRow(page, ROW_DOCX);
    await openInfoPanel(page);

    await openTab(page, "info_details");
    await expect(widget(page, "review")).toBeVisible();

    await openTab(page, "info_plugin-review-tab");
    await expect(page.locator("#review-tab")).toBeVisible();
    await expect(widget(page, "review")).toHaveCount(0);
  });

  test("The members of a room stay in place under a widget that grows later", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    const plugins = [{ name: "review", item: { filesType: ["room"] } }];
    mockRequest.use(
      ...fakePluginHandlers(plugins),
      ...roomMembersHandlers(TEST_PORT, ROOM_ID, {
        initial: Array.from({ length: 80 }, (_, i) => ({ id: `member-${i}` })),
      }),
      roomListHandler(TEST_PORT, TypeRoomList.IsDefault),
      roomContentHandler(TEST_PORT, ROOM_ID, 200),
    );

    await openWithPlugins(page, `${baseUrl}${ROOM_URL}`, plugins);
    await openInfoPanel(page);
    await openTab(page, "info_members");

    const member = (index: number) =>
      page.getByTestId(`info_panel_members_list_item_${index}`);
    await expect(member(0)).toBeInViewport();

    await growWidgets(page, 700);
    await scrollInfoPanel(page, 2000);
    await expect(member(30)).toBeInViewport();
  });
});
