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
  folderHandler,
  myDocumentsHandler,
  myHandler,
  rootHandler,
  selfActivationStatusHandler,
  settingsHandler,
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

const CRM = { name: "crm" };
const OFFLINE = { name: "offline" };
const ATTACH = { name: "attach" };
const ATTACH_MANY = { name: "attach-many" };
const PAGE_URL = "/rooms/personal/filter?folder=12764";
const DOCX_ROW = 3;

const ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><path d="M2 2h12v12H2z" fill="currentColor"/><circle cx="8" cy="8" r="3" fill="rgb(71, 129, 209)"/></svg>';

const CRM_SECTION = `
const folders = {
  root: ["Deals", "Contacts"],
  Deals: ["Northwind renewal", "Contoso pilot", "Closed deal", "Locked deal", "Price list.xlsx"],
  Contacts: ["Partners.xlsx", "Suppliers.xlsx"],
};

const section = {
  key: "crm-files",
  label: "CRM",
  icon: "icon.svg",
  getItems: async ({ folderId, search }) => {
    if (search === "offline") throw new Error("The search is off");

    return {
      items: (folders[folderId ?? "root"] ?? [])
        .filter((label) => label.toLowerCase().includes(search.toLowerCase()))
        .map((label) => ({
          id: label,
          label,
          itemType: label.endsWith(".xlsx") ? "file" : "folder",
          isDisabled: label === "Locked deal",
        })),
      isSubmitDisabled: folderId === undefined,
      isCreateFolderDisabled: folderId === "Contacts",
    };
  },
  onCreateFolder: async ({ folderId, label }) => {
    const siblings = folders[folderId ?? "root"];

    if (siblings.includes(label)) throw new Error("This name is taken");

    siblings.push(label);

    return { id: label, label };
  },
};
`;

const CRM_ITEM = `
${CRM_SECTION}

const item = {
  ...section,
  onCopy: async ({ items, folderId, folderTitle }) => {
    if (folderId === "Closed deal") throw new Error("This deal is closed");

    return {
      actions: ["show-toast"],
      toastProps: [
        {
          type: "success",
          title: items.map(({ itemType }) => itemType) + " copied to " + folderTitle,
        },
      ],
    };
  },
};
`;

const OFFLINE_ITEM = `
const item = {
  key: "offline-files",
  label: "Storage",
  icon: "icon.svg",
  getItems: () => Promise.reject(new Error("Sign in to Storage")),
  onCopy: () => {},
};
`;

const LIFECYCLE = `
  status: "active",
  onLoadCallback: async () => {},
  updateStatus: () => {},
  getStatus: () => "active",
  setOnLoadCallback: () => {},
`;

const pluginSource = ({ name }: { name: string }) => `
${name === "crm" ? CRM_ITEM : OFFLINE_ITEM}

const items = new Map([[item.key, item]]);

export default {
  ${LIFECYCLE}
  filesSelectorItems: items,
  addFilesSelectorItem: (added) => items.set(added.key, added),
  getFilesSelectorItems: () => items,
  updateFilesSelectorItem: (updated) => items.set(updated.key, updated),
};
`;

const attachSource = ({ name }: { name: string }) => `
${CRM_SECTION}

const attached = (title) => ({
  actions: ["show-toast", "close-selector"],
  toastProps: [{ type: "success", title }],
});

const item = {
  key: "attach-file",
  label: "Attach a file",
  icon: "icon.svg",
  onItemClick: () => ({
    actions: ["show-selector"],
    selectorProps: {
      type: "files",
      props: {
        submitButtonLabel: "Attach",
        openRoot: true,
        withBreadCrumbs: true,
        filterParam: 3,
        isMultiSelect: ${name === ATTACH_MANY.name},
        getIsDisabled: ({ selectedItemId, selectedFileInfo }) =>
          !selectedItemId || !selectedFileInfo,
        onSubmit: ({ selectedFileInfo }) =>
          attached(selectedFileInfo.title + " from the portal"),
        sections: [
          {
            ...section,
            getItems: async (request) => ({
              ...(await section.getItems(request)),
              isSubmitDisabled: true,
            }),
            onSubmit: ({ files, folderTitle }) =>
              attached(files.map(({ id }) => id) + " from " + folderTitle),
          },
        ],
      },
    },
  }),
};

const items = new Map([[item.key, item]]);

export default {
  ${LIFECYCLE}
  contextMenuItems: items,
  addContextMenuItem: (added) => items.set(added.key, added),
  getContextMenuItems: () => items,
  getContextMenuItemsKeys: () => [...items.keys()],
  updateContextMenuItem: (updated) => items.set(updated.key, updated),
};
`;

const row = (page: Page, label: string) =>
  page.getByTestId(/^selector-item-\d+$/).filter({ hasText: label });

const crumb = (page: Page, label: string) =>
  page.getByTestId(/^selector_bread_crumb_item_/).filter({ hasText: label });

const copyHere = (page: Page) => page.locator("#select-file-modal-submit");

const toast = (page: Page, text: string) =>
  page.getByTestId("toast-content").filter({ hasText: text });

const openMenu = (page: Page) =>
  page
    .getByTestId("table-body")
    .getByTestId(`table-row-${DOCX_ROW}`)
    .getByTestId("context-menu-button")
    .first()
    .click();

const openWindow = async (page: Page, option: "copy-to" | "move-to") => {
  await openMenu(page);
  await page.locator("#option_move-or-copy").hover();
  await page.locator(`#option_${option}`).click();

  await crumb(page, "Apps").click();
  await expect(row(page, "Rooms")).toBeVisible();
};

type PortalFixtures = {
  mockRequest: WorkerFixture;
  page: Page;
  baseUrl: string;
};

const portalHandlers = () => [
  rootHandler(TEST_PORT),
  filesSettingsHandler(TEST_PORT),
  settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithPlugins),
  selfActivationStatusHandler(TEST_PORT, null, false, true),
  folderHandler(TEST_PORT),
  myHandler(TEST_PORT, true),
  myDocumentsHandler(TEST_PORT, true),
];

test.describe("Plugin sections in the copy window", () => {
  test.beforeEach(
    async ({ mockRequest, page, baseUrl }: PortalFixtures) => {
      const plugins = [CRM, OFFLINE];

      mockRequest.use(
        ...portalHandlers(),
        ...fakePlugins(plugins, "FilesSelector", pluginSource, ICON_SVG),
      );

      await openWithPlugins(page, `${baseUrl}${PAGE_URL}`, plugins);
    },
  );

  test("A file is copied to a folder of the plugin's section", async ({
    page,
  }) => {
    await openWindow(page, "copy-to");
    await expect(row(page, "CRM")).toBeVisible();
    await expectScreenshot(page, [
      "desktop",
      "plugins-files-selector",
      "files-selector_sections.png",
    ]);

    await row(page, "CRM").click();
    await expect(row(page, "Contacts")).toBeVisible();
    await expect(copyHere(page)).toBeDisabled();

    await row(page, "Deals").click();
    await expect(row(page, "Contoso pilot")).toBeVisible();
    await expect(copyHere(page)).toBeEnabled();
    await expectScreenshot(page, [
      "desktop",
      "plugins-files-selector",
      "files-selector_section-folder.png",
    ]);

    await expect(row(page, "Price list")).toBeDisabled();
    await expect(row(page, "Locked deal")).toBeDisabled();
    await expect(row(page, "Northwind renewal")).toBeEnabled();

    await row(page, "Contoso pilot").click();
    await expect(crumb(page, "Contoso pilot")).toBeVisible();
    await expect(copyHere(page)).toBeEnabled();
    await copyHere(page).click();

    await expect(toast(page, "file copied to Contoso pilot")).toBeVisible();
    await expect(copyHere(page)).toHaveCount(0);
  });

  test("The section icon takes the portal's color only where it asks for it", async ({
    page,
  }) => {
    await openWindow(page, "copy-to");

    const portalColor = await row(page, "Rooms")
      .locator("svg path")
      .first()
      .evaluate((path) => getComputedStyle(path).fill);

    await expect(row(page, "CRM").locator("svg path")).toHaveCSS(
      "fill",
      portalColor,
    );
    await expect(row(page, "CRM").locator("svg circle")).toHaveCSS(
      "fill",
      "rgb(71, 129, 209)",
    );
  });

  test("A failed copy shows the plugin's error and keeps the window", async ({
    page,
  }) => {
    await openWindow(page, "copy-to");
    await row(page, "CRM").click();
    await row(page, "Deals").click();
    await row(page, "Closed deal").click();
    await expect(copyHere(page)).toBeEnabled();
    await copyHere(page).click();

    await expect(toast(page, "This deal is closed")).toBeVisible();
    await expect(crumb(page, "Closed deal")).toBeVisible();
    await expect(copyHere(page)).toBeEnabled();
  });

  test("A new folder is created in the plugin's section", async ({ page }) => {
    const newFolder = page.getByRole("option", { name: "New folder" });
    const name = page.getByTestId("selector_input_item");
    const create = async (label: string) => {
      await newFolder.click();
      await name.fill(label);
      await page.getByTestId("selector_new_item_accept").click();
    };

    await openWindow(page, "copy-to");
    await row(page, "CRM").click();
    await create("Partners");
    await expect(row(page, "Partners")).toHaveCount(1);

    await row(page, "Deals").click();
    await expect(row(page, "Contoso pilot")).toBeVisible();
    await create("Contoso pilot");
    await expect(toast(page, "This name is taken")).toBeVisible();
    await expect(name).toHaveCount(0);

    await create("Fabrikam");
    await expect(row(page, "Fabrikam")).toHaveCount(1);

    await row(page, "Fabrikam").click();
    await expect(crumb(page, "Fabrikam")).toBeVisible();
    await expect(copyHere(page)).toBeEnabled();

    await crumb(page, "Deals").click();
    await expect(row(page, "Fabrikam")).toBeVisible();

    await crumb(page, "CRM").click();
    await expect(row(page, "Partners")).toBeVisible();
    await expect(row(page, "Fabrikam")).toHaveCount(0);

    await row(page, "Contacts").click();
    await expect(crumb(page, "Contacts")).toBeVisible();
    await expect(row(page, "Deals")).toHaveCount(0);
    await expect(newFolder).toHaveCount(0);
  });

  test("The search asks the plugin, and a failed one keeps the folder", async ({
    page,
  }) => {
    const search = page
      .getByTestId("selector_search_input")
      .getByRole("textbox");

    await openWindow(page, "copy-to");
    await row(page, "CRM").click();
    await row(page, "Deals").click();
    await expect(row(page, "Northwind renewal")).toBeVisible();

    await search.fill("contoso");
    await expect(row(page, "Northwind renewal")).toHaveCount(0);
    await expect(row(page, "Contoso pilot")).toBeVisible();

    await search.fill("offline");
    await expect(toast(page, "The search is off")).toBeVisible();
    await expect(crumb(page, "Deals")).toBeVisible();
    await expect(row(page, "Contoso pilot")).toBeVisible();
  });

  test("A section that fails to load returns to the list of sections", async ({
    page,
  }) => {
    await openWindow(page, "copy-to");
    await row(page, "Storage").click();

    await expect(toast(page, "Sign in to Storage")).toBeVisible();
    await expect(row(page, "Rooms")).toBeVisible();
    await expect(crumb(page, "Storage")).toHaveCount(0);

    await row(page, "CRM").click();
    await expect(row(page, "Deals")).toBeVisible();
  });

  test("The move window lists only the portal's sections", async ({ page }) => {
    await openWindow(page, "move-to");

    await expect(row(page, "CRM")).toHaveCount(0);
  });
});

test.describe("Plugin sections in the selector the plugin opens", () => {
  const submit = (page: Page) => page.getByTestId("selector_submit_button");

  const openSelector = async (
    { mockRequest, page, baseUrl }: PortalFixtures,
    plugin: { name: string },
  ) => {
    mockRequest.use(
      ...portalHandlers(),
      ...fakePlugins([plugin], "ContextMenu", attachSource, ICON_SVG),
    );

    await openWithPlugins(page, `${baseUrl}${PAGE_URL}`, [plugin]);
    await openMenu(page);
    await page.getByTestId("option_info").hover();
    await page.locator("#attach-file").click();
    await expect(row(page, "CRM")).toBeVisible();
  };

  test("A file of the plugin's section is given to the plugin", async ({
    mockRequest,
    page,
    baseUrl,
  }: PortalFixtures) => {
    await openSelector({ mockRequest, page, baseUrl }, ATTACH);
    await row(page, "CRM").click();
    await row(page, "Deals").click();
    await expect(row(page, "Locked deal")).toBeDisabled();
    await expect(submit(page)).toBeDisabled();

    await row(page, "Price list").click();
    await expect(submit(page)).toBeEnabled();
    await expectScreenshot(page, [
      "desktop",
      "plugins-files-selector",
      "files-selector_section-file.png",
    ]);

    await submit(page).click();
    await expect(toast(page, "Price list.xlsx from Deals")).toBeVisible();
    await expect(submit(page)).toHaveCount(0);
  });

  test("Files ticked in several folders of the section are given to the plugin together", async ({
    mockRequest,
    page,
    baseUrl,
  }: PortalFixtures) => {
    await openSelector({ mockRequest, page, baseUrl }, ATTACH_MANY);

    await row(page, "CRM").click();
    await row(page, "Deals").click();
    await row(page, "Price list").click();
    await expect(submit(page)).toHaveText("Attach (1)");

    await crumb(page, "CRM").click();
    await row(page, "Contacts").click();
    await row(page, "Partners").click();
    await row(page, "Suppliers").click();
    await expect(submit(page)).toHaveText("Attach (3)");
    await row(page, "Suppliers").click();
    await expect(submit(page)).toHaveText("Attach (2)");
    await expectScreenshot(page, [
      "desktop",
      "plugins-files-selector",
      "files-selector_section-files.png",
    ]);

    await submit(page).click();
    await expect(
      toast(page, "Price list.xlsx,Partners.xlsx from Contacts"),
    ).toBeVisible();
    await expect(submit(page)).toHaveCount(0);
  });

  test("Files ticked in the section and in the portal are not mixed", async ({
    mockRequest,
    page,
    baseUrl,
  }: PortalFixtures) => {
    await openSelector({ mockRequest, page, baseUrl }, ATTACH_MANY);

    await row(page, "Files").click();
    await row(page, "ONLYOFFICE Sample Document").first().click();
    await expect(submit(page)).toHaveText("Attach (1)");
    await crumb(page, "Apps").click();

    await row(page, "CRM").click();
    await expect(row(page, "Contacts")).toBeVisible();
    await expect(submit(page)).toHaveText("Attach");
    await expect(submit(page)).toBeDisabled();
    await row(page, "Contacts").click();
    await row(page, "Partners").click();
    await submit(page).click();

    await expect(toast(page, "Partners.xlsx from Contacts")).toBeVisible();
  });

  test("A file of the portal is still given to the selector's own callback", async ({
    mockRequest,
    page,
    baseUrl,
  }: PortalFixtures) => {
    await openSelector({ mockRequest, page, baseUrl }, ATTACH);

    await row(page, "CRM").click();
    await row(page, "Deals").click();
    await row(page, "Price list").click();
    await expect(submit(page)).toBeEnabled();

    await crumb(page, "Apps").click();
    await expect(row(page, "Rooms")).toBeVisible();
    await expect(submit(page)).toBeDisabled();

    await row(page, "Files").click();
    await row(page, "ONLYOFFICE Sample Document").first().click();
    await submit(page).click();

    await expect(toast(page, "from the portal")).toBeVisible();
    await expect(submit(page)).toHaveCount(0);
  });
});
