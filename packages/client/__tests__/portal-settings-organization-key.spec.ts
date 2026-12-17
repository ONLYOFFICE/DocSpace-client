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


import { pbkdf2Sync } from "node:crypto";
import {
  recoveryKeyHandlers,
  settingsHandler,
  TypeSettings,
  type RecoveryKeyHandlerHandle,
} from "@docspace/shared/__mocks__/handlers";
import {
  API_PREFIX,
  BASE_URL,
  expectScreenshot,
} from "@docspace/shared/__mocks__/e2e";
import { adminOnlyUser } from "@docspace/shared/__mocks__/handlers/people/self";
import { filesSettingsResolver } from "@docspace/shared/__mocks__/handlers/files/filesSettings";
import { generateIdentityKeyPair } from "@docspace/shared/services/encryption/identity";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";
import { http } from "msw";
import type { Page } from "@playwright/test";
import { TEST_PORT } from "./fixtures/base";
import { expect, test } from "./fixtures/shared-page";

test.use({ freshPage: true });
test.describe.configure({ mode: "default" });

const URL = "/portal-settings/security/organization-key";
const OWNER_ID = "66faa6e4-f133-11ea-b126-00ffeec8b4ef";
const ADMIN_ID = "22222222-2222-2222-2222-222222222222";
const ALICE_ID = "11111111-1111-1111-1111-111111111111";
const NAMES: Record<string, string> = {
  [OWNER_ID]: "Administrator",
  [ADMIN_ID]: "Admin User",
  [ALICE_ID]: "Alice Moore",
};
const PASSWORD = "owner-password";
// The hash settings of the settings mock, as createPasswordHash uses them.
const PASSWORD_HASH = pbkdf2Sync(
  PASSWORD,
  "4d9abe238e2f7b14a30a4565d62214a795a15abb798ed61118a69820d6a6146c",
  100000,
  32,
  "sha256",
).toString("hex");
const API = `${BASE_URL}:${TEST_PORT}/${API_PREFIX}`;

const peopleHandler = () =>
  http.get(`${API}/people/:userId`, ({ params }) => {
    const name = NAMES[String(params.userId)];
    if (!name) return undefined;
    return Response.json({
      response: { id: params.userId, displayName: name },
    });
  });

const filesSettings = (handle: { current: RecoveryKeyHandlerHandle | null }) =>
  http.get(`${API}/files/settings`, () =>
    filesSettingsResolver({
      recoveryKey: handle.current?.getSettingsRecoveryKey() ?? null,
    } as never),
  );

const newRecoveryKey = async () => {
  const pair = await generateIdentityKeyPair();
  return {
    id: crypto.randomUUID(),
    publicKey: arrayBufferToBase64(pair.publicKey.buffer as ArrayBuffer),
    state: "active",
  };
};

const fingerprint = (page: Page) =>
  page.getByTestId("organization_key_fingerprint");

test.describe("Organization key tab", () => {
  test("The owner creates the key, changes the list and checks the secret", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const handle: { current: RecoveryKeyHandlerHandle | null } = {
      current: null,
    };
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      peopleHandler(),
      filesSettings(handle),
      ...recoveryKeyHandlers(TEST_PORT, {
        userId: OWNER_ID,
        ownerId: OWNER_ID,
        docSpaceAdmins: [ADMIN_ID, ALICE_ID],
        recoveryAdmins: [ADMIN_ID, ALICE_ID],
        ownerPasswordHash: PASSWORD_HASH,
        handle,
      }),
    );

    await page.goto(`${baseUrl}${URL}`);
    await page.getByTestId("organization_key_create").click();

    const panel = page.getByTestId("organization_key_create_panel");
    const wordItems = panel.getByTestId("organization_key_words").locator("li");
    await expect(wordItems).toHaveCount(24);
    const words = await wordItems.allInnerTexts();
    await expectScreenshot(page, ["desktop", "organization-key", "words.png"], {
      mask: [
        panel.getByTestId("organization_key_words"),
        panel.getByTestId("organization_key_draft_fingerprint"),
      ],
    });

    await panel.getByTestId("organization_key_words_next").click();
    const confirmInputs = panel.locator(
      '[data-testid^="organization_key_confirm_word_"]',
    );
    await expect(confirmInputs.first()).toBeVisible();
    for (const input of await confirmInputs.all()) {
      const testId = (await input.getAttribute("data-testid")) ?? "";
      const position = Number(testId.split("_").pop());
      await input.fill(words[position - 1].trim());
    }
    await panel.getByTestId("organization_key_confirm_next").click();

    await panel.getByTestId("organization_key_password").fill(PASSWORD);
    await panel.getByTestId("organization_key_register").click();

    await expect(page.getByText("The organization key is registered.")).toBeVisible();
    await expect(panel).toBeHidden();
    await expect(fingerprint(page)).toBeVisible();
    expect(handle.current?.getRecoveryKey()).not.toBeNull();

    const admins = page.getByTestId("organization_key_admin");
    await expect(admins).toHaveCount(2);
    await admins
      .filter({ hasText: NAMES[ALICE_ID] })
      .getByRole("button", { name: "Remove" })
      .click();
    await expect(admins).toHaveCount(1);
    expect(handle.current?.getRecoveryAdmins()).toEqual([ADMIN_ID]);

    await page.getByTestId("organization_key_check_secret").click();
    await page.locator("#recoveryPhraseInput").fill(words.join(" "));
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByTestId("organization_key_check_result")).toHaveText(
      "These words belong to the organization key.",
    );

    await expectScreenshot(page, ["desktop", "organization-key", "owner.png"], {
      mask: [fingerprint(page)],
    });
  });

  test("The tab is absent on SaaS and its address leads to the first tab", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedNoStandalone),
    );

    await page.goto(`${baseUrl}${URL}`);

    await expect(page).toHaveURL(/\/portal-settings\/security\/access-portal/);
    await expect(page.getByTestId("organization_key_tab")).toHaveCount(0);
  });

  test("A recovery administrator sees the fingerprint and the list with no controls", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const handle: { current: RecoveryKeyHandlerHandle | null } = {
      current: null,
    };
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      http.get(`${API}/people/@self`, () =>
        Response.json({ response: { ...adminOnlyUser, id: ADMIN_ID } }),
      ),
      peopleHandler(),
      filesSettings(handle),
      ...recoveryKeyHandlers(TEST_PORT, {
        existing: (await newRecoveryKey()) as never,
        userId: ADMIN_ID,
        ownerId: OWNER_ID,
        docSpaceAdmins: [ADMIN_ID],
        recoveryAdmins: [ADMIN_ID],
        handle,
      }),
    );

    await page.goto(`${baseUrl}${URL}`);

    await expect(fingerprint(page)).toBeVisible();
    await expect(page.getByTestId("organization_key_admin")).toHaveText(
      NAMES[ADMIN_ID],
    );
    await expect(page.getByTestId("organization_key_check_secret")).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(0);
    await expect(page.getByTestId("organization_key_admins_add")).toHaveCount(0);
    await expect(page.getByTestId("organization_key_replace")).toHaveCount(0);
    await expect(page.getByTestId("organization_key_create")).toHaveCount(0);

    await expectScreenshot(
      page,
      ["desktop", "organization-key", "recovery-admin.png"],
      { mask: [fingerprint(page)] },
    );
  });

  test("Removed while the tab is open", async ({
    page,
    mockRequest,
    baseUrl,
    wsMock,
  }) => {
    const handle: { current: RecoveryKeyHandlerHandle | null } = {
      current: null,
    };
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithSocket),
      http.get(`${API}/people/@self`, () =>
        Response.json({ response: { ...adminOnlyUser, id: ADMIN_ID } }),
      ),
      peopleHandler(),
      filesSettings(handle),
      ...recoveryKeyHandlers(TEST_PORT, {
        existing: (await newRecoveryKey()) as never,
        userId: ADMIN_ID,
        ownerId: OWNER_ID,
        docSpaceAdmins: [ADMIN_ID, ALICE_ID],
        recoveryAdmins: [ADMIN_ID, ALICE_ID],
        handle,
      }),
    );
    await wsMock.setupWebSocketMock();

    await page.goto(`${baseUrl}${URL}`);
    await expect(page.getByTestId("organization_key_admin")).toHaveCount(2);

    // The owner removes the administrator in another browser.
    handle.current!.setCaller(OWNER_ID);
    await page.evaluate(
      ({ url, ids }) =>
        fetch(url, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userIds: ids }),
        }).then(() => undefined),
      { url: `${API}/privacyroom/recoveryKey/admins`, ids: [ALICE_ID] },
    );
    handle.current!.setCaller(ADMIN_ID);
    expect(handle.current!.getAdminAnnouncements()).toEqual([
      [OWNER_ID, ALICE_ID, ADMIN_ID],
    ]);

    wsMock.emitSocketEvent("s:change-recovery-key-admins");

    await expect(page.getByTestId("organization_key_admins")).toHaveCount(0);
    await expect(fingerprint(page)).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);

    wsMock.closeConnection();
  });
});
