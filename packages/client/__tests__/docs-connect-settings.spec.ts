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

import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";
import {
  colorThemeHandler,
  settingsHandler,
  TypeSettings,
  docsConnectConfigRefusedHandler,
  docsConnectHandlers,
  docsConnectServerErrorHandler,
  docsConnectStoredConfigHandlers,
  DOCS_CONNECT_FROZEN_NOW,
  DOCS_CONNECT_SECRET,
  DOCS_CONNECT_TENANT_ADDRESS,
  PATH_DOCS_CONNECT_CONFIG,
} from "@docspace/shared/__mocks__/handlers";
import type { BrowserContext, Page } from "@playwright/test";
import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";
import type { WorkerFixture } from "@docspace/shared/__mocks__/e2e";

test.use({ sharedContextOptions: { timezoneId: "UTC" }, freshPage: true });
test.describe.configure({ mode: "default" });

const SETTINGS_ROUTE = "/developer-tools/docs-connect/settings";
const PREVIEW_ROUTE = "/developer-tools/docs-connect/preview";
const FROZEN_NOW_MS = new Date(DOCS_CONNECT_FROZEN_NOW).getTime();
const FIRST_RENDER_TIMEOUT = 15_000;

const freezeTime = async (context: BrowserContext, frozenNowMs: number) => {
  await context.addInitScript((now: number) => {
    const OriginalDate = Date;

    window.timezone = "UTC";

    Date.now = () => now;
    Math.random = () => 0.5;

    (globalThis as unknown as Record<string, unknown>).Date = class extends (
      OriginalDate
    ) {
      constructor(...args: unknown[]) {
        if (!args.length) {
          super(now);
          return;
        }

        const value = args[0];

        if (value instanceof OriginalDate) {
          super(value);
          return;
        }

        if (typeof value === "string" || typeof value === "number") {
          super(value);
          return;
        }

        super(now);
      }

      static now() {
        return now;
      }
    };
  }, frozenNowMs);
};

const usePaidPreset = (mockRequest: WorkerFixture) => {
  mockRequest.use(
    settingsHandler(TEST_PORT, TypeSettings.AuthenticatedNoStandalone),
    colorThemeHandler(TEST_PORT),
    ...docsConnectHandlers(TEST_PORT, "paid"),
  );
};

const waitForConfigUpdate = (page: Page) =>
  page.waitForRequest(
    (request) =>
      request.method() === "PUT" &&
      request.url().includes(PATH_DOCS_CONNECT_CONFIG),
  );

test.beforeEach(async ({ context, mockRequest }) => {
  await freezeTime(context, FROZEN_NOW_MS);
  usePaidPreset(mockRequest);
});

test.describe("Docs Connect settings tab", () => {
  test("renders settings via deep link", async ({ page, baseUrl }) => {
    await page.goto(`${baseUrl}${SETTINGS_ROUTE}`);

    await expect(
      page.getByTestId("docs_connect_settings_header_input"),
    ).toHaveValue("AuthorizationJwt", { timeout: FIRST_RENDER_TIMEOUT });

    await expectScreenshot(page, [
      "desktop",
      "docs-connect",
      "settings.png",
    ]);
  });

  test("saves general settings", async ({ page, baseUrl }) => {
    await page.goto(`${baseUrl}${SETTINGS_ROUTE}`);

    const headerInput = page.getByTestId("docs_connect_settings_header_input");
    await expect(headerInput).toBeVisible({ timeout: FIRST_RENDER_TIMEOUT });

    await headerInput.fill("CustomAuthHeader");
    await page.getByTestId("docs_connect_wopi_toggle").click();
    await page.getByTestId("docs_connect_settings_limit_input").fill("1024");

    const configRequest = waitForConfigUpdate(page);

    await page.getByTestId("save-button").click();

    const body = (await configRequest).postDataJSON() as {
      security: { secret: string; header: string };
      wopi: { enable: boolean };
      server: { isAnonymousSupport: boolean; fileSizeLimit: number };
    };

    expect(body.security).toEqual({
      secret: DOCS_CONNECT_SECRET,
      header: "CustomAuthHeader",
    });
    expect(body.wopi).toEqual({ enable: true });
    expect(body.server).toEqual({
      isAnonymousSupport: true,
      fileSizeLimit: 1024,
    });

    await expect(
      page.getByText("Settings have been successfully updated"),
    ).toBeVisible();
  });

  test("disables save when secret is empty", async ({ page, baseUrl }) => {
    await page.goto(`${baseUrl}${SETTINGS_ROUTE}`);

    const secretInput = page.getByTestId("docs_connect_settings_secret_input");
    await expect(secretInput).toBeVisible({ timeout: FIRST_RENDER_TIMEOUT });

    await secretInput.fill("");

    await expect(page.getByText("You have unsaved changes")).toBeVisible();
    await expect(page.getByTestId("save-button")).toBeDisabled();
  });

  test("reverts changes on cancel", async ({ page, baseUrl }) => {
    await page.goto(`${baseUrl}${SETTINGS_ROUTE}`);

    const headerInput = page.getByTestId("docs_connect_settings_header_input");
    await expect(headerInput).toBeVisible({ timeout: FIRST_RENDER_TIMEOUT });

    await headerInput.fill("CustomAuthHeader");
    await page.getByTestId("cancel-button").click();

    await expect(headerInput).toHaveValue("AuthorizationJwt");
  });

  test("adds IP filter rule and rolls back failed deletion", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    await page.goto(`${baseUrl}${SETTINGS_ROUTE}`);

    const addRuleButton = page.getByRole("button", {
      name: "Add Rule",
      exact: true,
    });
    await expect(addRuleButton).toBeVisible({ timeout: FIRST_RENDER_TIMEOUT });
    await addRuleButton.click();

    const dialog = page.getByRole("dialog");
    await dialog
      .getByPlaceholder("Enter IP address, range, or host")
      .fill("192.168.0.0/24");

    const addRequest = waitForConfigUpdate(page);

    await dialog.getByRole("button", { name: "Add", exact: true }).click();

    const body = (await addRequest).postDataJSON() as {
      ipFilter: { rules: { address: string; allowed: boolean }[] };
    };

    expect(body.ipFilter.rules).toEqual([
      { address: "192.168.0.0/24", allowed: true },
    ]);

    await expect(page.getByText("192.168.0.0/24")).toBeVisible();

    mockRequest.use(
      docsConnectServerErrorHandler(TEST_PORT, PATH_DOCS_CONNECT_CONFIG, "put"),
    );

    const failedDelete = page.waitForResponse(
      (response) =>
        response.url().includes(PATH_DOCS_CONNECT_CONFIG) &&
        response.request().method() === "PUT" &&
        response.status() === 500,
    );

    await page.getByTestId("docs_connect_rule_delete").click();
    await failedDelete;

    await expect(page.getByText("192.168.0.0/24")).toBeVisible();
  });

  test("copies secret key to clipboard", async ({ page, baseUrl }) => {
    await page.goto(`${baseUrl}${SETTINGS_ROUTE}`);

    const copyButton = page.getByTestId("docs_connect_settings_copy_secret");
    await expect(copyButton).toBeVisible({ timeout: FIRST_RENDER_TIMEOUT });

    await copyButton.click();

    await expect(page.getByText("Copied")).toBeVisible();
  });
});

test.describe("Docs Connect preview tab", () => {
  test("renders demo code and copies it", async ({ page, baseUrl }) => {
    await page.goto(`${baseUrl}${PREVIEW_ROUTE}`);

    const demoCodeTab = page.getByText("Demo code");
    await expect(demoCodeTab).toBeVisible({ timeout: FIRST_RENDER_TIMEOUT });
    await demoCodeTab.click();

    await expect(page.locator("pre")).toContainText(
      `https://${DOCS_CONNECT_TENANT_ADDRESS}/web-apps/apps/api/documents/api.js`,
    );

    await page.mouse.move(0, 0);

    await expectScreenshot(page, 
      ["desktop", "docs-connect", "preview-code.png"],
      {
        mask: [
          page.getByText("Editor", { exact: true }),
          page.getByText("Demo code"),
        ],
      },
    );

    await page.getByTestId("docs_connect_demo_code_copy").click();

    await expect(page.getByText("Copied")).toBeVisible();
  });

  test("shows fallback when Document Server is unreachable", async ({
    page,
    baseUrl,
  }) => {
    await page.route("**/web-apps/apps/api/documents/api.js", (route) =>
      route.abort(),
    );

    await page.goto(`${baseUrl}${PREVIEW_ROUTE}`);

    // api.js is blocked, so the editor cannot load: the empty view offers a
    // page reload, which is what unblocks the tenant script.
    await expect(page.getByText("Something went wrong")).toBeVisible({
      timeout: FIRST_RENDER_TIMEOUT,
    });
    // The option renders "Reload page" as both its title and its description.
    await expect(page.getByText("Reload page").first()).toBeVisible();
  });

  test("explains that the sample document exceeds the size limits", async ({
    page,
    baseUrl,
  }) => {
    await page.route(
      "**/web-apps/apps/api/documents/api.js*",
      (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: `window.DocsAPI = {
            DocEditor: (id, config) => {
              setTimeout(() => config.events.onError({
                data: {
                  errorCode: -84,
                  errorDescription: "The file size exceeds the limitation set for your server.",
                },
              }));
              return { destroyEditor: () => {} };
            },
          };`,
        }),
      { times: 1 },
    );

    await page.goto(`${baseUrl}${PREVIEW_ROUTE}`);

    await expect(
      page.getByText(
        "The sample document exceeds the file size limits of the instance. Increase the limits in the settings.",
      ),
    ).toBeVisible({ timeout: FIRST_RENDER_TIMEOUT });

    await expect(page.getByText("Check the instance address")).toBeHidden();
    await expect(page.getByText("Reload page")).toBeHidden();
  });

  test("shows a configuration hint when the preview token cannot be signed", async ({
    page,
    baseUrl,
  }) => {
    // Break the HMAC signing of the preview config the same way an unusable
    // secret key would: a reload cannot fix this, so no reload action is shown.
    await page.addInitScript(() => {
      if (!crypto?.subtle) return;
      crypto.subtle.importKey = () =>
        Promise.reject(new Error("importKey disabled for test"));
    });

    await page.goto(`${baseUrl}${PREVIEW_ROUTE}`);

    await expect(
      page.getByText(
        "Failed to load the editor preview. Check the instance address and secret key.",
      ),
    ).toBeVisible({ timeout: FIRST_RENDER_TIMEOUT });

    await expect(page.getByText("Reload page")).toBeHidden();
  });
});

const STORED_CONVERTER = {
  maxDownloadBytes: 209715200,
  inputLimits: {
    document: 104857600,
    spreadsheet: 314572800,
    presentation: 104857600,
    diagram: 104857600,
  },
};

const LIMIT_ABOVE_MAX =
  "The limit cannot exceed 524288000 bytes (500 MB). Enter a smaller value.";
const LIMIT_BELOW_MIN =
  "Enter 1 or more, or leave the field empty to use the editor's default limit.";

const converterInput = (page: Page, field: string) =>
  page.getByTestId(`docs_connect_converter_limit_${field}`);

const openSettings = async (page: Page, baseUrl: string) => {
  await page.goto(`${baseUrl}${SETTINGS_ROUTE}`);
  await expect(converterInput(page, "maxDownloadBytes")).toBeVisible({
    timeout: FIRST_RENDER_TIMEOUT,
  });
};

const expectConverterValues = async (
  page: Page,
  [maxDownloadBytes, document, spreadsheet, presentation, diagram]: string[],
) => {
  await expect(converterInput(page, "maxDownloadBytes")).toHaveValue(
    maxDownloadBytes,
  );
  await expect(converterInput(page, "document")).toHaveValue(document);
  await expect(converterInput(page, "spreadsheet")).toHaveValue(spreadsheet);
  await expect(converterInput(page, "presentation")).toHaveValue(presentation);
  await expect(converterInput(page, "diagram")).toHaveValue(diagram);
};

test.describe("Docs Connect converter limits", () => {
  for (const [name, converter] of [
    ["the section was never set", null],
    ["the limits are cleared", { maxDownloadBytes: null, inputLimits: null }],
  ] as const) {
    test(`shows empty limits when ${name}`, async ({
      page,
      baseUrl,
      mockRequest,
    }) => {
      mockRequest.use(...docsConnectStoredConfigHandlers(TEST_PORT, converter));
      await openSettings(page, baseUrl);

      await expectConverterValues(page, ["", "", "", "", ""]);
    });
  }

  test("changes and clears one limit without touching the others", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      ...docsConnectStoredConfigHandlers(TEST_PORT, STORED_CONVERTER),
    );
    await openSettings(page, baseUrl);

    await converterInput(page, "document").fill("157286400");
    await converterInput(page, "spreadsheet").fill("");

    const configRequest = waitForConfigUpdate(page);
    await page.getByTestId("save-button").click();

    expect((await configRequest).postDataJSON()).toMatchObject({
      converter: {
        maxDownloadBytes: 209715200,
        inputLimits: {
          document: 157286400,
          spreadsheet: null,
          presentation: 104857600,
          diagram: 104857600,
        },
      },
    });
    await expect(
      page.getByText("Settings have been successfully updated"),
    ).toBeVisible();

    await openSettings(page, baseUrl);
    await expectConverterValues(page, [
      "209715200",
      "157286400",
      "",
      "104857600",
      "104857600",
    ]);
  });

  test("leaves the limits alone when other settings are saved", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    mockRequest.use(
      ...docsConnectStoredConfigHandlers(TEST_PORT, {
        ...STORED_CONVERTER,
        maxDownloadBytes: 629145600,
      }),
    );
    await openSettings(page, baseUrl);

    await page
      .getByTestId("docs_connect_settings_header_input")
      .fill("CustomAuthHeader");

    const configRequest = waitForConfigUpdate(page);
    await page.getByTestId("save-button").click();

    expect((await configRequest).postDataJSON()).not.toHaveProperty(
      "converter",
    );
    await expect(
      page.getByText("Settings have been successfully updated"),
    ).toBeVisible();

    await openSettings(page, baseUrl);
    await expect(
      page.getByTestId("docs_connect_settings_header_input"),
    ).toHaveValue("CustomAuthHeader");
    await expectConverterValues(page, [
      "629145600",
      "104857600",
      "314572800",
      "104857600",
      "104857600",
    ]);
  });

  test("refuses a limit below 1 at the field and sends nothing", async ({
    page,
    baseUrl,
  }) => {
    await openSettings(page, baseUrl);

    let updates = 0;
    page.on("request", (request) => {
      if (
        request.method() === "PUT" &&
        request.url().includes(PATH_DOCS_CONNECT_CONFIG)
      )
        updates += 1;
    });

    await converterInput(page, "maxDownloadBytes").fill("0");
    await converterInput(page, "diagram").fill("0");
    await page.getByTestId("save-button").click();

    await expect(page.getByText(LIMIT_BELOW_MIN)).toHaveCount(2);
    expect(updates).toBe(0);

    await converterInput(page, "diagram").fill("");
    await expect(page.getByText(LIMIT_BELOW_MIN)).toHaveCount(1);

    await page.getByTestId("cancel-button").click();
    await expect(page.getByText(LIMIT_BELOW_MIN)).toBeHidden();
    await expect(converterInput(page, "maxDownloadBytes")).toHaveValue(
      "209715200",
    );
  });

  test("leaves the maximum to the server on every save", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    await openSettings(page, baseUrl);
    mockRequest.use(
      docsConnectConfigRefusedHandler(TEST_PORT, {
        error: {
          message:
            "Docs Connect refused the configuration: converter.inputLimits.spreadsheet must be between 1 and 524288000 bytes",
        },
        status: 1,
        statusCode: 400,
      }),
    );

    await converterInput(page, "spreadsheet").fill("629145600");
    await page.getByTestId("save-button").click();

    await expect(page.getByText(LIMIT_ABOVE_MAX)).toBeVisible();
    await expect(converterInput(page, "spreadsheet")).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    mockRequest.use(
      ...docsConnectStoredConfigHandlers(TEST_PORT, STORED_CONVERTER),
    );
    const configRequest = waitForConfigUpdate(page);
    await page.getByTestId("save-button").click();

    expect((await configRequest).postDataJSON()).toMatchObject({
      converter: { inputLimits: { spreadsheet: 629145600 } },
    });
    await expect(
      page.getByText("Settings have been successfully updated"),
    ).toBeVisible();
    await expect(page.getByText(LIMIT_ABOVE_MAX)).toBeHidden();
  });

  test("shows a refusal without a reason as it is", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    await openSettings(page, baseUrl);
    mockRequest.use(
      docsConnectConfigRefusedHandler(TEST_PORT, {
        error: { message: "Docs Connect refused the configuration" },
        status: 1,
        statusCode: 400,
      }),
    );

    await converterInput(page, "document").fill("1024");
    await page.getByTestId("save-button").click();

    await expect(
      page.getByText("Docs Connect refused the configuration"),
    ).toBeVisible();
  });

  test("shows a validation error of the server as it is", async ({
    page,
    baseUrl,
    mockRequest,
  }) => {
    await openSettings(page, baseUrl);
    mockRequest.use(
      docsConnectConfigRefusedHandler(TEST_PORT, {
        response: {
          title: "One or more validation errors occurred.",
          status: 400,
          errors: {
            "Converter.InputLimits.Document": [
              "The field Document must be between 1 and 9223372036854775807.",
            ],
          },
        },
        error: {
          message:
            "The field Document must be between 1 and 9223372036854775807. (Parameter 'Converter.InputLimits.Document')",
        },
        status: 1,
        statusCode: 400,
      }),
    );

    await converterInput(page, "document").fill("1024");
    await page.getByTestId("save-button").click();

    await expect(
      page.getByText(
        "The field Document must be between 1 and 9223372036854775807.",
      ),
    ).toBeVisible();
    await expect(page.getByText(LIMIT_BELOW_MIN)).toBeHidden();
  });
});
