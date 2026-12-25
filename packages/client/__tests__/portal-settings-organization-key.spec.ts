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
  encryptedFilesHandlers,
  recoveryKeyHandlers,
  settingsHandler,
  TypeSettings,
  type RecoveryKeyHandlerHandle,
} from "@docspace/shared/__mocks__/handlers";
import {
  API_PREFIX,
  BASE_URL,
  expectScreenshot,
  type WorkerFixture,
} from "@docspace/shared/__mocks__/e2e";
import { adminOnlyUser } from "@docspace/shared/__mocks__/handlers/people/self";
import { settingsAuth } from "@docspace/shared/__mocks__/handlers/settings/settings";
import { filesSettingsResolver } from "@docspace/shared/__mocks__/handlers/files/filesSettings";
import { EmployeeStatus, EmployeeType } from "@docspace/shared/enums";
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
const BOB_ID = "33333333-3333-3333-3333-333333333333";
const CAROL_ID = "44444444-4444-4444-4444-444444444444";
const DAN_ID = "55555555-5555-5555-5555-555555555555";
const NAMES: Record<string, string> = {
  [OWNER_ID]: "Administrator",
  [ADMIN_ID]: "Admin User",
  [ALICE_ID]: "Alice Moore",
  [BOB_ID]: "Bob Stone",
  [CAROL_ID]: "Carol King",
  [DAN_ID]: "Dan Wood",
};
// The hash settings of the settings mock, as createPasswordHash uses them.
const hashOf = (password: string) =>
  pbkdf2Sync(
    password,
    "4d9abe238e2f7b14a30a4565d62214a795a15abb798ed61118a69820d6a6146c",
    100000,
    32,
    "sha256",
  ).toString("hex");
const PASSWORD = "owner-password";
const PASSWORD_HASH = hashOf(PASSWORD);
const ADMIN_PASSWORD = "admin-password";
const API = `${BASE_URL}:${TEST_PORT}/${API_PREFIX}`;

type Handle = { current: RecoveryKeyHandlerHandle | null };

const peopleHandler = () =>
  http.get(`${API}/people/:userId`, ({ params }) => {
    const name = NAMES[String(params.userId)];
    if (!name) return undefined;
    return Response.json({
      response: { id: params.userId, displayName: name },
    });
  });

/** The DocSpace administrators the selector of the list offers. */
const adminsHandler = (ids: string[]) =>
  http.get(`${API}/people/filter`, () =>
    Response.json({
      response: ids.map((id) => ({
        id,
        displayName: NAMES[id],
        email: `${NAMES[id].split(" ")[0].toLowerCase()}@example.com`,
        avatar: "",
        hasAvatar: false,
        isOwner: false,
        isAdmin: true,
        isVisitor: false,
        isCollaborator: false,
        isRoomAdmin: false,
        userType: EmployeeType.Admin,
        status: EmployeeStatus.Active,
      })),
      total: ids.length,
      count: ids.length,
    }),
  );

const filesSettings = (handle: Handle) =>
  http.get(`${API}/files/settings`, () =>
    filesSettingsResolver({
      recoveryKey: handle.current?.getSettingsRecoveryKey() ?? null,
      isRecoveryAdmin: handle.current?.getSettingsRecoveryAdmin(),
    } as never),
  );

const asAdmin = (id = ADMIN_ID) =>
  http.get(`${API}/people/@self`, () =>
    Response.json({ response: { ...adminOnlyUser, id } }),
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
const createdOn = (page: Page) =>
  page.getByTestId("recovery_key_created_on");

/** Passes the three steps of the panel; returns the words shown. */
const passPanel = async (
  page: Page,
  password: string,
  wordsScreenshot?: string,
) => {
  const panel = page.getByTestId("organization_key_create_panel");
  const wordItems = panel.getByTestId("organization_key_words").locator("li");
  await expect(wordItems).toHaveCount(24);
  const words = await wordItems.allInnerTexts();
  if (wordsScreenshot) {
    await expectScreenshot(page, ["desktop", "organization-key", wordsScreenshot], {
      mask: [
        panel.getByTestId("organization_key_words"),
        panel.getByTestId("organization_key_draft_fingerprint"),
      ],
    });
  }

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

  await panel.getByTestId("organization_key_password").locator("input").fill(password);
  await panel.getByTestId("organization_key_register").click();
  await expect(panel).toBeHidden();
  return words;
};

/** Opens the panel of a change of the key and passes its first step. */
const chooseReason = async (
  page: Page,
  reason: "ordinary" | "exposed",
  screenshot?: string,
) => {
  await page.getByTestId("organization_key_replace").click();
  await page.getByTestId(`organization_key_reason_${reason}`).click();
  await expect(page.getByTestId("organization_key_reason_next")).toBeEnabled();
  await expect(page.getByTestId("organization_key_words")).toHaveCount(0);
  if (screenshot) {
    await expectScreenshot(page, ["desktop", "organization-key", screenshot], {
      mask: [fingerprint(page)],
    });
  }
  await page.getByTestId("organization_key_reason_next").click();
};

/** Answers the password dialog of a change of the list. */
const confirmListChange = async (page: Page, password: string) => {
  const dialog = page.getByTestId("organization_key_admins_password_dialog");
  await dialog.getByTestId("organization_key_admins_password").locator("input").fill(password);
  await dialog.getByTestId("organization_key_admins_password_save").click();
  await expect(page.getByTestId("organization_key_admins_password")).toHaveCount(0);
};

const addFromSelector = async (page: Page, name: string) => {
  await page.getByTestId("organization_key_admins_add").click();
  await page.locator('[data-testid^="selector-item-"]').filter({ hasText: name }).click();
  await page.getByTestId("selector_submit_button").click();
};

test.describe("Organization key tab", () => {
  test("The owner appoints an administrator on a portal without a key", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const handle: Handle = { current: null };
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      adminsHandler([ADMIN_ID, ALICE_ID]),
      peopleHandler(),
      filesSettings(handle),
      ...recoveryKeyHandlers(TEST_PORT, {
        userId: OWNER_ID,
        ownerId: OWNER_ID,
        docSpaceAdmins: [ADMIN_ID, ALICE_ID],
        recoveryAdmins: [],
        ownerPasswordHash: PASSWORD_HASH,
        handle,
      }),
    );

    await page.goto(`${baseUrl}${URL}`);
    await expect(page.getByTestId("organization_key_admins_before_key")).toBeVisible();
    await expect(fingerprint(page)).toHaveCount(0);

    await addFromSelector(page, NAMES[ADMIN_ID]);
    await expectScreenshot(page, ["desktop", "organization-key", "list-password.png"]);
    await confirmListChange(page, PASSWORD);

    await expect(page.getByTestId("organization_key_admin")).toContainText(NAMES[ADMIN_ID]);
    expect(handle.current?.getRecoveryAdmins()).toEqual([ADMIN_ID]);
    await expectScreenshot(page, ["desktop", "organization-key", "owner-before-key.png"]);
  });

  test("The guide is linked before the key is created", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const { externalResources } = settingsAuth.response;
    const { helpcenter } = externalResources;
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated, {
        externalResources: {
          ...externalResources,
          helpcenter: {
            ...helpcenter,
            entries: { ...helpcenter.entries, organizationkey: "/organization-key" },
          },
        },
      }),
      adminsHandler([]),
      peopleHandler(),
      filesSettings({ current: null }),
      ...recoveryKeyHandlers(TEST_PORT, { userId: OWNER_ID, ownerId: OWNER_ID }),
    );

    await page.goto(`${baseUrl}${URL}`);
    await expect(page.getByTestId("organization_key_create")).toBeVisible();
    const guide = page.getByTestId("organization_key_learn_more");
    await expect(guide).toHaveAttribute("href", `${helpcenter.domain}/organization-key`);
    await expect(guide).toHaveAttribute("target", "_blank");
  });

  test("The appointed administrator creates the key, adds a colleague and replaces the key", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const handle: Handle = { current: null };
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      asAdmin(),
      adminsHandler([ALICE_ID]),
      peopleHandler(),
      filesSettings(handle),
      ...recoveryKeyHandlers(TEST_PORT, {
        userId: ADMIN_ID,
        ownerId: OWNER_ID,
        docSpaceAdmins: [ADMIN_ID, ALICE_ID],
        recoveryAdmins: [ADMIN_ID],
        passwordHashes: { [ADMIN_ID]: hashOf(ADMIN_PASSWORD) },
        handle,
      }),
    );

    await page.goto(`${baseUrl}${URL}`);
    await page.getByTestId("organization_key_create").click();
    await passPanel(page, ADMIN_PASSWORD, "words.png");
    await expect(page.getByText("The organization key is registered.")).toBeVisible();
    await expect(fingerprint(page)).toBeVisible();
    const created = handle.current?.getRecoveryKey();
    expect(created).not.toBeNull();

    await addFromSelector(page, NAMES[ALICE_ID]);
    await confirmListChange(page, ADMIN_PASSWORD);
    await expect(page.getByTestId("organization_key_admin")).toHaveCount(2);
    expect(handle.current?.getRecoveryAdmins()).toEqual([ADMIN_ID, ALICE_ID]);

    await chooseReason(page, "ordinary");
    await passPanel(page, ADMIN_PASSWORD);
    await expect.poll(() => handle.current?.getRecoveryKey()?.id).not.toBe(created?.id);
    await expect(fingerprint(page)).toBeVisible();
    // No file has an entry for the former key.
    await expect(page.getByTestId("organization_key_replace")).toBeVisible();
    await expect(page.getByTestId("organization_key_change")).toHaveCount(0);

    await expectScreenshot(
      page,
      ["desktop", "organization-key", "recovery-admin.png"],
      { mask: [fingerprint(page), createdOn(page)] },
    );
  });

  test("The owner checks the secret and removes an administrator with the password", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const handle: Handle = { current: null };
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
    const words = await passPanel(page, PASSWORD);
    await expect(fingerprint(page)).toBeVisible();

    const admins = page.getByTestId("organization_key_admin");
    await expect(admins).toHaveCount(2);
    await admins
      .filter({ hasText: NAMES[ALICE_ID] })
      .getByTestId("organization_key_admin_menu")
      .click();
    await page.getByTestId("organization_key_admin_remove").click();
    await confirmListChange(page, PASSWORD);
    await expect(admins).toHaveCount(1);
    expect(handle.current?.getRecoveryAdmins()).toEqual([ADMIN_ID]);

    await page.getByTestId("organization_key_check_secret").click();
    await page.locator("#recoveryPhraseInput").fill(words.join(" "));
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByTestId("organization_key_check_result")).toHaveText(
      "These words belong to the organization key.",
    );

    await expectScreenshot(page, ["desktop", "organization-key", "owner.png"], {
      mask: [fingerprint(page), createdOn(page)],
    });
  });

  test("The fifth person cannot be added", async ({ page, mockRequest, baseUrl }) => {
    const handle: Handle = { current: null };
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      peopleHandler(),
      filesSettings(handle),
      ...recoveryKeyHandlers(TEST_PORT, {
        existing: (await newRecoveryKey()) as never,
        userId: OWNER_ID,
        ownerId: OWNER_ID,
        docSpaceAdmins: [ADMIN_ID, ALICE_ID, BOB_ID, CAROL_ID, DAN_ID],
        recoveryAdmins: [ADMIN_ID, ALICE_ID, BOB_ID, CAROL_ID],
        ownerPasswordHash: PASSWORD_HASH,
        handle,
      }),
    );

    await page.goto(`${baseUrl}${URL}`);

    await expect(page.getByTestId("organization_key_admin")).toHaveCount(4);
    await expect(page.getByTestId("organization_key_admins_add")).toBeDisabled();
    await expect(page.getByTestId("organization_key_admins_limit")).toHaveText(
      "The list holds up to 4 people besides the owner. Remove somebody to add another person.",
    );
    await expectScreenshot(page, ["desktop", "organization-key", "limit.png"], {
      mask: [fingerprint(page)],
    });
  });

  test("On a phone the owner and the administrators stand in one column", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const handle: Handle = { current: null };
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      peopleHandler(),
      filesSettings(handle),
      ...recoveryKeyHandlers(TEST_PORT, {
        existing: (await newRecoveryKey()) as never,
        userId: OWNER_ID,
        ownerId: OWNER_ID,
        docSpaceAdmins: [ADMIN_ID],
        recoveryAdmins: [ADMIN_ID],
        handle,
      }),
    );

    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(`${baseUrl}${URL}`);

    const owner = page.getByTestId("organization_key_admin_owner").locator("> *");
    const admin = page.getByTestId("organization_key_admin").locator("> *").first();
    await expect(admin).toBeVisible();
    const [ownerBox, adminBox] = [await owner.boundingBox(), await admin.boundingBox()];
    expect(ownerBox!.x).toBe(adminBox!.x);
    expect(ownerBox!.width).toBe(adminBox!.width);
  });

  test("An administrator outside the list sees no tab without a key and no action with one", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const handle: Handle = { current: null };
    const options = {
      userId: ADMIN_ID,
      ownerId: OWNER_ID,
      docSpaceAdmins: [ADMIN_ID],
      recoveryAdmins: [],
      handle,
    };
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      asAdmin(),
      peopleHandler(),
      filesSettings(handle),
      ...recoveryKeyHandlers(TEST_PORT, options),
    );

    await page.goto(`${baseUrl}${URL}`);
    await expect(page).toHaveURL(/\/portal-settings\/security\/access-portal/);
    await expect(page.getByTestId("organization_key_tab")).toHaveCount(0);

    mockRequest.use(
      ...recoveryKeyHandlers(TEST_PORT, {
        ...options,
        existing: (await newRecoveryKey()) as never,
      }),
    );
    await page.goto(`${baseUrl}${URL}`);

    await expect(fingerprint(page)).toBeVisible();
    await expect(page.getByTestId("organization_key_admins")).toHaveCount(0);
    await expect(page.getByTestId("organization_key_tab").getByRole("button")).toHaveCount(0);
  });

  // Fixed dates for the screenshots; the deletion is far enough to stay ahead.
  const DISABLED = {
    state: "disabled",
    disabledBy: ALICE_ID,
    disabledOn: "2026-12-01T10:00:00.0000000Z",
    deletesOn: "2099-12-08T10:00:00.0000000Z",
  };

  /** The tab as `caller` sees it over `existing`; collects the requests a disabled key must not cause. */
  const openWithKey = async (
    {
      page,
      mockRequest,
      baseUrl,
    }: { page: Page; mockRequest: WorkerFixture; baseUrl: string },
    caller: string,
    existing: object,
  ) => {
    const handle: Handle = { current: null };
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.Authenticated),
      ...(caller === OWNER_ID ? [] : [asAdmin()]),
      peopleHandler(),
      filesSettings(handle),
      ...recoveryKeyHandlers(TEST_PORT, {
        existing: existing as never,
        userId: caller,
        ownerId: OWNER_ID,
        docSpaceAdmins: [ADMIN_ID, ALICE_ID],
        recoveryAdmins: caller === ADMIN_ID ? [ADMIN_ID, ALICE_ID] : [ALICE_ID],
        ownerPasswordHash: PASSWORD_HASH,
        passwordHashes: { [ADMIN_ID]: hashOf(ADMIN_PASSWORD) },
        handle,
      }),
    );
    const roomRequests: string[] = [];
    page.on("request", (request) => {
      if (/recoveryKey\/(rooms|coverage|users)/.test(request.url())) {
        roomRequests.push(request.url());
      }
    });
    await page.goto(`${baseUrl}${URL}`);
    return { handle, roomRequests };
  };

  const answerStateDialog = async (page: Page, password: string) => {
    const dialog = page.getByTestId("organization_key_state_dialog");
    await dialog.getByTestId("organization_key_state_password").locator("input").fill(password);
    await dialog.getByTestId("organization_key_state_confirm").click();
  };

  /** What a change leaves in the tab, whoever made it. */
  const expectOpenChange = async (page: Page, former: string, left: string) => {
    const block = page.getByTestId("organization_key_change");
    await expect(block).toBeVisible();
    await expect(page.getByTestId("organization_key_former_fingerprint")).toHaveText(former);
    await expect(fingerprint(page)).not.toHaveText(former);
    await expect(page.getByTestId("organization_key_change_left")).toContainText(left);
    await expect(page.getByTestId("organization_key_replace")).toHaveCount(0);
    await expect(page.getByTestId("organization_key_disable")).toHaveCount(0);
  };
  const changeMasks = (page: Page) => [
    fingerprint(page),
    createdOn(page),
    page.getByTestId("organization_key_former_fingerprint"),
    page.getByTestId("organization_key_change_text"),
  ];

  test("The owner changes the key for an ordinary reason and no file is left", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const key = await newRecoveryKey();
    const { handle } = await openWithKey({ page, mockRequest, baseUrl }, OWNER_ID, key);
    const former = await fingerprint(page).innerText();
    handle.current!.setKeyHasWraps(true);

    await chooseReason(page, "ordinary");
    await passPanel(page, PASSWORD);

    await expectOpenChange(page, former, "0");
    expect(handle.current!.getSettingsRecoveryKey()?.formerKeys).toEqual([
      { id: key.id, phraseMayBeKnown: false },
    ]);
    await expectScreenshot(page, ["desktop", "organization-key", "change-owner.png"], {
      mask: changeMasks(page),
    });
  });

  test("A recovery administrator changes exposed words and another administrator sees no block", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const key = await newRecoveryKey();
    const entry = { userId: key.id, publicKeyId: key.id, privateKeyEnc: "former" };
    mockRequest.use(
      ...encryptedFilesHandlers(TEST_PORT, {
        roomId: 9701,
        ownerId: ALICE_ID,
        currentUserId: ADMIN_ID,
        title: "Contracts",
        initialFiles: [701, 702].map((id) => ({
          id,
          title: `file-${id}.txt`,
          encrypted: true,
          fileKeys: [entry],
        })),
      }),
    );
    const { handle, roomRequests } = await openWithKey(
      { page, mockRequest, baseUrl },
      ADMIN_ID,
      key,
    );
    const former = await fingerprint(page).innerText();

    await chooseReason(page, "exposed", "change-reason.png");
    await passPanel(page, ADMIN_PASSWORD);

    await expectOpenChange(page, former, "2");
    await expect(page.getByTestId("organization_key_room_former")).toContainText("2");
    expect(handle.current!.getSettingsRecoveryKey()?.formerKeys).toEqual([
      { id: key.id, phraseMayBeKnown: true },
    ]);
    await expectScreenshot(page, ["desktop", "organization-key", "change-recovery-admin.png"], {
      mask: changeMasks(page),
    });

    handle.current!.setDocSpaceAdmin(BOB_ID, true);
    handle.current!.setCaller(BOB_ID);
    mockRequest.use(asAdmin(BOB_ID));
    roomRequests.length = 0;
    await page.goto(`${baseUrl}${URL}`);
    await expect(fingerprint(page)).toBeVisible();
    await expect(page.getByTestId("organization_key_change")).toHaveCount(0);
    await expect(page.getByTestId("organization_key_tab").getByRole("button")).toHaveCount(0);
    expect(roomRequests).toEqual([]);
  });

  // Spec: private-rooms/key-management, "The tab of the organization key follows the look of the key screens"
  for (const colorScheme of ["light", "dark"] as const) {
    for (const [device, viewport] of [
      ["desktop", { width: 1280, height: 1300 }],
      ["mobile", { width: 375, height: 1600 }],
    ] as const) {
      test(`Key of the organization in the ${colorScheme} theme on ${device}`, async ({
        page,
        mockRequest,
        baseUrl,
      }) => {
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize(viewport);
        await openWithKey({ page, mockRequest, baseUrl }, ADMIN_ID, {
          ...(await newRecoveryKey()),
          createdOn: "2026-12-01T10:00:00.0000000Z",
        });

        await expect(page.getByTestId("organization_key_state")).toHaveText("Enabled");
        await expect(page.getByTestId("organization_key_danger")).toBeVisible();
        const tab = page.getByTestId("organization_key_tab");
        expect(
          await tab.evaluate((element) => element.scrollWidth - element.clientWidth),
        ).toBeLessThanOrEqual(0);
        await expectScreenshot(page, [device, "organization-key", `tab-${colorScheme}.png`], {
          mask: [fingerprint(page)],
        });
      });
    }
  }

  test("A recovery administrator disables the key and the owner decides what follows", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const { handle } = await openWithKey(
      { page, mockRequest, baseUrl },
      ADMIN_ID,
      await newRecoveryKey(),
    );

    await page.getByTestId("organization_key_disable").click();
    const dialog = page.getByTestId("organization_key_state_dialog");
    await expectScreenshot(page, ["desktop", "organization-key", "disable-dialog.png"], {
      mask: [fingerprint(page), dialog.locator("p").first()],
    });
    await answerStateDialog(page, "wrong");
    await expect(page.getByText("The password was not accepted, and nothing was changed.").first()).toBeVisible();
    expect(handle.current?.getRecoveryKey()?.state).toBe("active");

    await answerStateDialog(page, ADMIN_PASSWORD);
    await expect(page.getByTestId("organization_key_disabled")).toContainText(NAMES[ADMIN_ID]);
    expect(handle.current?.getRecoveryKey()?.state).toBe("disabled");
    await expect(page.getByText("Only the owner can enable the key again")).toBeVisible();
    await expect(page.getByTestId("organization_key_rooms")).toHaveCount(0);
  });

  test("The owner enables a disabled key again, disables it and deletes it at once", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const { handle, roomRequests } = await openWithKey(
      { page, mockRequest, baseUrl },
      OWNER_ID,
      { ...(await newRecoveryKey()), ...DISABLED },
    );
    const block = page.getByTestId("organization_key_disabled");
    await expect(block).toContainText(NAMES[ALICE_ID]);
    await expect(page.getByTestId("organization_key_admin")).toContainText(NAMES[ALICE_ID]);
    const shown = await fingerprint(page).innerText();
    await expectScreenshot(page, ["desktop", "organization-key", "disabled-owner.png"], {
      mask: [fingerprint(page)],
    });
    expect(roomRequests).toEqual([]);

    await page.getByTestId("organization_key_enable").click();
    await answerStateDialog(page, PASSWORD);
    await expect(block).toHaveCount(0);
    await expect(fingerprint(page)).toHaveText(shown);
    expect(handle.current?.getRecoveryKey()?.state).toBe("active");

    await page.getByTestId("organization_key_disable").click();
    await answerStateDialog(page, PASSWORD);
    await expect(block).toBeVisible();
    await page.getByTestId("organization_key_delete").click();
    await expectScreenshot(page, ["desktop", "organization-key", "delete-dialog.png"], {
      mask: [fingerprint(page), block],
    });
    await answerStateDialog(page, PASSWORD);
    await expect(page.getByTestId("organization_key_create")).toBeVisible();
    await expect(fingerprint(page)).toHaveCount(0);
    expect(handle.current?.getRecoveryKey()).toBeNull();
  });

  test("A recovery administrator and another administrator with a disabled key", async ({
    page,
    mockRequest,
    baseUrl,
  }) => {
    const key = { ...(await newRecoveryKey()), ...DISABLED };
    const { roomRequests } = await openWithKey({ page, mockRequest, baseUrl }, ADMIN_ID, key);
    await expect(page.getByTestId("organization_key_disabled")).toContainText(NAMES[ALICE_ID]);
    await expect(page.getByTestId("organization_key_admin")).toHaveCount(2);
    await expect(page.getByTestId("organization_key_enable")).toHaveCount(0);
    await expect(page.getByTestId("organization_key_delete")).toHaveCount(0);
    await expectScreenshot(page, ["desktop", "organization-key", "disabled-recovery-admin.png"], {
      mask: [fingerprint(page)],
    });
    expect(roomRequests).toEqual([]);

    const handle: Handle = { current: null };
    mockRequest.use(
      filesSettings(handle),
      ...recoveryKeyHandlers(TEST_PORT, {
        existing: key as never,
        userId: ADMIN_ID,
        ownerId: OWNER_ID,
        docSpaceAdmins: [ADMIN_ID],
        recoveryAdmins: [],
        handle,
      }),
    );
    await page.goto(`${baseUrl}${URL}`);
    await expect(page).toHaveURL(/\/portal-settings\/security\/access-portal/);
    await expect(page.getByText("Organization key", { exact: true })).toHaveCount(0);
    await expectScreenshot(page, ["desktop", "organization-key", "disabled-other-admin.png"]);
  });

  test("The deletion date has come", async ({ page, mockRequest, baseUrl }) => {
    await openWithKey({ page, mockRequest, baseUrl }, OWNER_ID, {
      ...(await newRecoveryKey()),
      ...DISABLED,
      deletesOn: "2026-12-08T10:00:00.0000000Z",
    });
    await expect(page.getByTestId("organization_key_disabled")).toContainText(
      "The deletion date has come.",
    );
    await expect(page.getByTestId("organization_key_admin")).toContainText(NAMES[ALICE_ID]);
    await expect(page.getByTestId("organization_key_enable")).toHaveCount(0);
    await expect(page.getByTestId("organization_key_delete")).toHaveCount(0);
    await expect(page.getByTestId("organization_key_create")).toHaveCount(0);
    await expectScreenshot(page, ["desktop", "organization-key", "being-deleted.png"], {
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

  test("Key created by somebody else while the panel is open", async ({
    page,
    mockRequest,
    baseUrl,
    wsMock,
  }) => {
    const handle: Handle = { current: null };
    const portal = (existing?: Awaited<ReturnType<typeof newRecoveryKey>>) =>
      recoveryKeyHandlers(TEST_PORT, {
        existing: existing as never,
        userId: OWNER_ID,
        ownerId: OWNER_ID,
        ownerPasswordHash: PASSWORD_HASH,
        handle,
      });
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithSocket),
      peopleHandler(),
      filesSettings(handle),
      ...portal(),
    );
    await wsMock.setupWebSocketMock();

    await page.goto(`${baseUrl}${URL}`);
    await page.getByTestId("organization_key_create").click();
    const panel = page.getByTestId("organization_key_create_panel");
    await expect(panel.getByTestId("organization_key_words").locator("li")).toHaveCount(24);

    const created = await newRecoveryKey();
    mockRequest.use(...portal(created));
    wsMock.emitSocketEvent("s:change-recovery-key", {
      id: created.id,
      state: created.state,
    } as never);

    await expect(page.getByRole("alert")).toHaveText(/Another administrator has already created a key\./);
    await expect(panel).toBeHidden();
    await expect(fingerprint(page)).toBeVisible();

    wsMock.closeConnection();
  });

  test("Removed while the tab is open", async ({
    page,
    mockRequest,
    baseUrl,
    wsMock,
  }) => {
    const handle: Handle = { current: null };
    mockRequest.use(
      settingsHandler(TEST_PORT, TypeSettings.AuthenticatedWithSocket),
      asAdmin(),
      peopleHandler(),
      filesSettings(handle),
      ...recoveryKeyHandlers(TEST_PORT, {
        existing: (await newRecoveryKey()) as never,
        userId: ADMIN_ID,
        ownerId: OWNER_ID,
        docSpaceAdmins: [ADMIN_ID, ALICE_ID],
        recoveryAdmins: [ADMIN_ID, ALICE_ID],
        ownerPasswordHash: PASSWORD_HASH,
        handle,
      }),
    );
    await wsMock.setupWebSocketMock();

    await page.goto(`${baseUrl}${URL}`);
    await expect(page.getByTestId("organization_key_admin")).toHaveCount(2);

    // The owner removes the administrator in another browser.
    handle.current!.setCaller(OWNER_ID);
    await page.evaluate(
      ({ url, ids, passwordHash }) =>
        fetch(url, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userIds: ids, passwordHash }),
        }).then(() => undefined),
      {
        url: `${API}/privacyroom/recoveryKey/admins`,
        ids: [ALICE_ID],
        passwordHash: PASSWORD_HASH,
      },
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
