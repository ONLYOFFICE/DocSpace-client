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

import type { Frame, Page } from "@playwright/test";
import {
  emptyFormsRootHandler,
  filesSettingsHandler,
  myDocumentsHandler,
  myHandler,
  roomTagsHandler,
  rootHandler,
  selfActivationStatusHandler,
  settingsHandler,
  TEMPLATE_CATALOG_ORIGIN,
  templateGalleryAvailableHandler,
  templateGallerySettings,
  TypeSettings,
} from "@docspace/shared/__mocks__/handlers";
import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const PERSONAL_FOLDER_URL = "/rooms/personal/filter?folder=12764";
const FORMS_URL = "/forms/filter";

const catalogPage = (isReady: boolean) => `<!doctype html>
<html><body><script>
${isReady ? 'parent.postMessage({ type: "ready" }, "*");' : ""}
</script></body></html>`;

const serveCatalog = async (page: Page, { isReady = true } = {}) => {
  await page.unroute(`${TEMPLATE_CATALOG_ORIGIN}/**`);
  await page.route(`${TEMPLATE_CATALOG_ORIGIN}/**`, (route) =>
    route.fulfill({ contentType: "text/html", body: catalogPage(isReady) }),
  );
};

const frameElement = (page: Page) => page.getByTestId("template_gallery_frame");

const catalogFrame = async (page: Page): Promise<Frame> => {
  const handle = await frameElement(page).elementHandle();
  const frame = await handle?.contentFrame();
  if (!frame) throw new Error("the catalog frame is not loaded");
  return frame;
};

const fileUrl = (ext: string) =>
  `https://static-oforms.onlyoffice.com/files/en/${ext}/42.${ext}?v=4.${ext}`;

const pick = async (page: Page, name: string, ext: string) => {
  const frame = await catalogFrame(page);
  await frame.evaluate((data) => window.parent.postMessage(data, "*"), {
    type: "openTemplate",
    url: fileUrl(ext),
    name,
  });
};

const commonHandlers = (available = true) => [
  rootHandler(TEST_PORT),
  filesSettingsHandler(TEST_PORT),
  settingsHandler(TEST_PORT, TypeSettings.Authenticated, templateGallerySettings()),
  selfActivationStatusHandler(TEST_PORT, null, false, true),
  templateGalleryAvailableHandler(TEST_PORT, available),
];

const openFromFolder = async (page: Page, baseUrl: string) => {
  await page.goto(`${baseUrl}${PERSONAL_FOLDER_URL}`);
  await expect(page.getByTestId("table-body")).toBeVisible();
  await page.getByTestId("main-button").click();
  await page.getByRole("menuitem", { name: "Template gallery" }).click();
};

const openFromForms = async (page: Page, baseUrl: string) => {
  await page.goto(`${baseUrl}${FORMS_URL}`);
  await expect(page.getByTestId("empty-view")).toBeVisible();
  await page.locator("#header_add-button").click();
  await page.getByRole("menuitem", { name: "Template gallery" }).click();
};

test.describe("Template gallery in a folder", () => {
  test.beforeEach(async ({ page, mockRequest }) => {
    await serveCatalog(page);
    mockRequest.use(
      ...commonHandlers(),
      myHandler(TEST_PORT, true),
      myDocumentsHandler(TEST_PORT, true),
    );
  });

  test("Opening the gallery: the catalog of the gallery address in the user's language", async ({
    page,
    baseUrl,
  }) => {
    await openFromFolder(page, baseUrl);

    await expect(frameElement(page)).toBeVisible();
    const src = new URL((await frameElement(page).getAttribute("src")) ?? "");
    expect(src.origin).toBe(TEMPLATE_CATALOG_ORIGIN);
    expect(src.searchParams.get("locale")).toMatch(/^en/);
    expect(src.searchParams.get("only")).toBeNull();
    expect(src.searchParams.get("host")).toBe("docspace");
  });

  test("Template in a folder", async ({ page, baseUrl }) => {
    await page
      .context()
      .route("**/doceditor/create**", (route) =>
        route.fulfill({ contentType: "text/html", body: "" }),
      );
    await openFromFolder(page, baseUrl);
    await expect(frameElement(page)).toBeVisible();

    await pick(page, "Invoice.docx", "docx");

    const input = page.getByTestId("new_document_text_input");
    await expect(input).toHaveValue("Invoice");

    const [request] = await Promise.all([
      page
        .context()
        .waitForEvent("request", (r) => r.url().includes("/doceditor/create")),
      page.getByTestId("new_document_save_button").click(),
    ]);
    const params = new URL(request.url()).searchParams;
    expect(params.get("formUrl")).toBe(fileUrl("docx"));
    expect(params.get("fileTitle")).toBe("Invoice.docx");
  });

  test("Message from another origin", async ({ page, baseUrl }) => {
    await openFromFolder(page, baseUrl);
    await expect(frameElement(page)).toBeVisible();

    await page.evaluate(
      (url) =>
        window.postMessage(
          { type: "openTemplate", url, name: "Invoice.docx" },
          "*",
        ),
      fileUrl("docx"),
    );

    await expect(page.getByTestId("new_document_text_input")).toHaveCount(0);
  });

  test("Esc outside the catalog", async ({ page, baseUrl }) => {
    await openFromFolder(page, baseUrl);
    await expect(frameElement(page)).toBeVisible();

    await page.getByTestId("template_gallery_close_button").focus();
    await page.keyboard.press("Escape");

    await expect(frameElement(page)).toHaveCount(0);
    await expect(page.getByTestId("table-body")).toBeVisible();
  });
});

test.describe("Template gallery in the Forms section", () => {
  test.beforeEach(async ({ page, mockRequest }) => {
    await serveCatalog(page);
    mockRequest.use(
      ...commonHandlers(),
      emptyFormsRootHandler(TEST_PORT),
      roomTagsHandler(TEST_PORT),
    );
  });

  test("Forms section", async ({ page, baseUrl }) => {
    await openFromForms(page, baseUrl);

    await expect(frameElement(page)).toBeVisible();
    const src = new URL((await frameElement(page).getAttribute("src")) ?? "");
    expect(src.searchParams.get("only")).toBe("pdf");
  });

  test("Template in the Forms section", async ({ page, baseUrl }) => {
    await openFromForms(page, baseUrl);
    await expect(frameElement(page)).toBeVisible();

    await pick(page, "Lease.pdf", "pdf");

    await expect(page.getByTestId("create_room_dialog_save")).toBeVisible();
    await expect(page.locator("#shared_room-name")).toHaveValue("Lease");
    await expect(frameElement(page)).toHaveCount(0);
  });

  test("Spreadsheet in the Forms section", async ({ page, baseUrl }) => {
    await openFromForms(page, baseUrl);
    await expect(frameElement(page)).toBeVisible();

    await pick(page, "Budget.xlsx", "xlsx");

    await expect(
      page.getByText("Only PDF form templates can be used here"),
    ).toBeVisible();
    await expect(page.getByTestId("create_room_dialog_save")).toHaveCount(0);
    await expect(frameElement(page)).toBeVisible();
  });
});

test.describe("Template gallery availability", () => {
  test("Gallery the server cannot reach", async ({ page, mockRequest, baseUrl }) => {
    await serveCatalog(page);
    mockRequest.use(
      ...commonHandlers(false),
      emptyFormsRootHandler(TEST_PORT),
      roomTagsHandler(TEST_PORT),
    );

    const catalogRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().startsWith(TEMPLATE_CATALOG_ORIGIN))
        catalogRequests.push(request.url());
    });

    await openFromForms(page, baseUrl);

    await expect(page.getByText("Gallery is temporarily unavailable")).toBeVisible();
    await expect(page.getByText("Please try again later")).toBeVisible();
    expect(catalogRequests).toEqual([]);
  });

  test("Catalog that does not load", async ({ page, mockRequest, baseUrl }) => {
    test.setTimeout(60_000);
    await serveCatalog(page, { isReady: false });
    mockRequest.use(
      ...commonHandlers(),
      emptyFormsRootHandler(TEST_PORT),
      roomTagsHandler(TEST_PORT),
    );

    await openFromForms(page, baseUrl);

    await expect(
      page.getByText("It seems there is no Internet connection"),
    ).toBeVisible({ timeout: 20_000 });
    await expect(frameElement(page)).toHaveCount(0);
  });
});
