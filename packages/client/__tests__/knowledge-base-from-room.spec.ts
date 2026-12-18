/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */


// Spec: openspec change create-knowledge-base-from-room, capability
// knowledge-base-from-room.

import type { Page } from "@playwright/test";
import { http, HttpResponse } from "msw";

import { expectScreenshot } from "@docspace/shared/__mocks__/e2e";
import { API_PREFIX, BASE_URL } from "@docspace/shared/__mocks__/e2e/utils";
import {
  settingsHandler,
  TypeSettings,
  selfActivationStatusHandler,
  selfByTypeHandler,
  aiConfigHandler,
  aiChatStoreHandlers,
  aiKnowledgeBasesHandlers,
  KNOWLEDGE_BASES,
  KNOWLEDGE_BASE_INDEXED_ID,
  rootHandler,
  filesSettingsHandler,
  roomListResolver,
  TypeRoomList,
  knowledgeBaseFromRoomHandlers,
  allSuitableSummary,
  nothingSuitableSummary,
  protectedRoomSummary,
  KNOWLEDGE_BASE_ERRORS,
  type KnowledgeBaseFromRoomHandle,
  type KnowledgeBaseFromRoomOptions,
} from "@docspace/shared/__mocks__/handlers";

import { expect, test, TEST_PORT } from "./fixtures/base";

const API = `${BASE_URL}:${TEST_PORT}/${API_PREFIX}`;
const ROOMS_URL = "/rooms/shared/filter";
const ROOM_ID = 10;
const ROOM_TITLE = "Custom without share";
const ROOM_URL = `/rooms/shared/${ROOM_ID}/filter?folder=${ROOM_ID}`;
const BASE_TITLE = KNOWLEDGE_BASES.find(
  (base) => base.id === KNOWLEDGE_BASE_INDEXED_ID,
)!.title;

type TRoomsBody = {
  response: {
    folders: Array<{ id: number; security: Record<string, boolean> }>;
  };
};

/** The Rooms list with the right set on every room the way the test wants. */
const roomsHandler = (canCreateKnowledgeBase: boolean) =>
  http.get(`${API}/files/rooms`, async ({ request }) => {
    const body = (await roomListResolver(
      TypeRoomList.ContextMenu,
      { isDocAdmin: true },
      request,
    ).json()) as TRoomsBody;

    for (const room of body.response.folders) {
      room.security = {
        ...room.security,
        CreateKnowledgeBase: canCreateKnowledgeBase,
      };
    }

    return HttpResponse.json(body);
  });

/** The opened source room, with one file and the right as asked. */
const roomHandler = (canCreateKnowledgeBase: boolean) =>
  http.get(`${API}/files/${ROOM_ID}`, async ({ request }) => {
    const list = (await roomListResolver(
      TypeRoomList.ContextMenu,
      { isDocAdmin: true },
      request,
    ).json()) as { response: { folders: Array<Record<string, unknown>> } };
    const room = list.response.folders.find((item) => item.id === ROOM_ID)!;

    return HttpResponse.json({
      response: {
        files: [],
        folders: [],
        current: {
          ...room,
          security: {
            ...(room.security as Record<string, boolean>),
            CreateKnowledgeBase: canCreateKnowledgeBase,
          },
        },
        pathParts: [
          { id: 2002, title: "Rooms", folderType: 14 },
          { id: ROOM_ID, title: ROOM_TITLE, roomType: 5, folderType: 5 },
        ],
        startIndex: 0,
        count: 0,
        total: 0,
        new: 0,
      },
    });
  });

const table = (page: Page) => page.getByTestId("table-body");
const row = (page: Page, title: string) =>
  table(page).locator("[data-testid^=table-row-]").filter({ hasText: title });
const action = (page: Page) => page.locator("#option_create-knowledge-base");
const duplicate = (page: Page) =>
  page.locator("#option_create-duplicate-room");
const dialog = (page: Page) =>
  page.getByTestId("create-knowledge-base-from-room-dialog");
const summary = (page: Page) =>
  page.getByTestId("create-knowledge-base-from-room-summary");
const leftOutRows = (page: Page) =>
  page.getByTestId("create-knowledge-base-from-room-left-out-row");
const nameField = (page: Page) =>
  page.getByTestId("create-knowledge-base-from-room-name");
const confirmButton = (page: Page) =>
  page.getByTestId("create-knowledge-base-from-room-submit");
const protection = (page: Page) =>
  page.getByTestId("create-knowledge-base-from-room-protection");
/** The name of the new base in the message of the result; it opens the base. */
const createdLink = (page: Page) =>
  page.getByTestId("knowledge_base_created_link");

/** An operation of the user that runs already, started somewhere else. */
const OTHER_BASE_TITLE = "Base from another tab";
const runningOperation = {
  id: "job-from-another-tab",
  sourceRoomId: ROOM_ID,
  roomId: KNOWLEDGE_BASE_INDEXED_ID,
  progress: 40,
  error: null,
  isCompleted: false,
  copiedCount: 16,
  skippedCount: 0,
};
/** The base that operation makes, read for its name when it ends. */
const otherBaseHandler = () =>
  http.get(`${API}/files/rooms/${KNOWLEDGE_BASE_INDEXED_ID}`, () =>
    HttpResponse.json({
      response: {
        id: KNOWLEDGE_BASE_INDEXED_ID,
        title: OTHER_BASE_TITLE,
        roomType: 11,
        rootFolderType: 34,
      },
    }),
  );

/** Opens the room's menu in the Rooms list down to the items next to Duplicate. */
const openListMenu = async (page: Page, baseUrl: string) => {
  await page.goto(`${baseUrl}${ROOMS_URL}`);
  // The first load of the list takes longer while other workers run.
  await expect(row(page, ROOM_TITLE)).toBeVisible({ timeout: 15000 });
  await row(page, ROOM_TITLE).click({ button: "right" });

  const more = page.locator("#option_more-options");
  if (await more.isVisible().catch(() => false)) await more.hover();

  await expect(duplicate(page)).toBeVisible();
};

const openDialog = async (page: Page, baseUrl: string) => {
  await openListMenu(page, baseUrl);
  await action(page).click();
  await expect(dialog(page)).toBeVisible();
};

test.describe("Rooms: a knowledge base made from a room", () => {
  let operation: { current: KnowledgeBaseFromRoomHandle | null };

  const serve = (
    mockRequest: { use: (...handlers: never[]) => void },
    opts: KnowledgeBaseFromRoomOptions = {},
    canCreateKnowledgeBase = true,
    isVectorizationDisabled = false,
  ) => {
    operation = { current: null };
    mockRequest.use(
      ...([
        rootHandler(TEST_PORT),
        filesSettingsHandler(TEST_PORT),
        settingsHandler(TEST_PORT, TypeSettings.AuthenticatedNoStandalone),
        selfActivationStatusHandler(TEST_PORT, null, false, true),
        selfByTypeHandler(TEST_PORT, "owner"),
        aiConfigHandler(TEST_PORT, false, false, isVectorizationDisabled),
        ...aiChatStoreHandlers(TEST_PORT),
        ...aiKnowledgeBasesHandlers(TEST_PORT),
        roomsHandler(canCreateKnowledgeBase),
        roomHandler(canCreateKnowledgeBase),
        ...knowledgeBaseFromRoomHandlers(TEST_PORT, {
          roomId: KNOWLEDGE_BASE_INDEXED_ID,
          ...opts,
          handle: operation,
        }),
      ] as never[]),
    );
  };

  test.describe("Where the action is offered", () => {
    test("A room admin on a Custom room", async ({
      page,
      baseUrl,
      mockRequest,
    }) => {
      serve(mockRequest as never);

      await openListMenu(page, baseUrl);

      await expect(action(page)).toBeVisible();
      await expect(action(page)).toHaveText("Create knowledge base");
      await expectScreenshot(page, [
        "desktop",
        "knowledge-base-from-room",
        "knowledge-base-from-room-menu.png",
      ]);
    });

    test("The right is absent", async ({ page, baseUrl, mockRequest }) => {
      serve(mockRequest as never, {}, false);

      await openListMenu(page, baseUrl);

      await expect(action(page)).toHaveCount(0);
      // The status read on load is the only request: no summary, no start.
      expect(
        operation
          .current!.getRequests()
          .filter((request) => !request.url.endsWith("/knowledgebase/status")),
      ).toEqual([]);
    });

    test("Header and Info panel", async ({ page, baseUrl, mockRequest }) => {
      serve(mockRequest as never);

      await page.goto(`${baseUrl}${ROOM_URL}`);
      await expect(page.locator("#header_optional-button")).toBeVisible();

      await page.locator("#header_optional-button").click();
      const more = page.locator("#option_more-options");
      if (await more.isVisible().catch(() => false)) await more.hover();
      await expect(action(page)).toBeVisible();
      await page.keyboard.press("Escape");

      if (
        !(await page
          .getByTestId("info_details_tab")
          .isVisible()
          .catch(() => false))
      ) {
        await page.locator(".info-panel-toggle").click();
      }
      await page.locator("#info-options").click();
      if (await more.isVisible().catch(() => false)) await more.hover();
      await expect(action(page)).toBeVisible();
    });
  });

  test.describe("The dialog", () => {
    test("Summary of a mixed room", async ({ page, baseUrl, mockRequest }) => {
      serve(mockRequest as never);

      await openDialog(page, baseUrl);

      await expect(summary(page)).toContainText("Will be copied");
      await expect(summary(page)).toContainText("Files: 40");
      await expect(summary(page)).toContainText("Will not be copied");
      // The files left out are listed open, each with its reason.
      await expect(leftOutRows(page)).toHaveCount(7);
      await expect(
        leftOutRows(page).filter({ hasText: "Format not supported" }),
      ).toHaveCount(6);
      await expect(
        leftOutRows(page).filter({ hasText: "File too large" }),
      ).toHaveCount(1);
      await expect(summary(page)).not.toContainText("Copying not allowed");
      await expect(nameField(page)).toHaveValue(ROOM_TITLE);
      await expect(
        page.getByTestId("create-knowledge-base-from-room-paid-notice"),
      ).toBeVisible();
      await expect(confirmButton(page)).toBeEnabled();
      await expectScreenshot(page, [
        "desktop",
        "knowledge-base-from-room",
        "knowledge-base-from-room-dialog.png",
      ]);

      // Closing the dialog creates nothing.
      await page.getByTestId("create-knowledge-base-from-room-cancel").click();
      await expect(dialog(page)).toHaveCount(0);
      // The status read on load and the summary; nothing was started.
      expect(
        operation
          .current!.getRequests()
          .some((request) => request.method === "POST"),
      ).toBe(false);
      expect(
        operation
          .current!.getRequests()
          .filter((request) => request.url.endsWith("/knowledgebase/summary")),
      ).toHaveLength(1);
      expect(operation.current!.getJob()).toBeNull();
    });

    test("Nothing suitable to copy", async ({ page, baseUrl, mockRequest }) => {
      serve(mockRequest as never, { summary: nothingSuitableSummary });

      await openDialog(page, baseUrl);

      await expect(summary(page)).toContainText(
        "This room has no files that a knowledge base can take.",
      );
      await expect(summary(page)).not.toContainText("Will be copied");
      await expect(leftOutRows(page)).toHaveCount(12);
      await expect(confirmButton(page)).toBeDisabled();
      await expect(
        page.getByTestId("create-knowledge-base-from-room-paid-notice"),
      ).toHaveCount(0);
    });

    test("Confirmation for a protected room", async ({
      page,
      baseUrl,
      mockRequest,
    }) => {
      serve(mockRequest as never, { summary: protectedRoomSummary });

      await openDialog(page, baseUrl);

      await expect(protection(page)).toBeVisible();
      await expect(confirmButton(page)).toBeDisabled();
      await expectScreenshot(page, [
        "desktop",
        "knowledge-base-from-room",
        "knowledge-base-from-room-protected.png",
      ]);

      await protection(page).getByRole("checkbox").check({ force: true });
      await expect(confirmButton(page)).toBeEnabled();

      await confirmButton(page).click();
      await expect(dialog(page)).toHaveCount(0);

      const start = operation
        .current!.getRequests()
        .find((request) => request.method === "POST");
      expect(start?.body).toEqual({
        title: ROOM_TITLE,
        confirmProtected: true,
      });
    });
  });

  test.describe("The operation", () => {
    test("Progress and the link to the base", async ({
      page,
      baseUrl,
      mockRequest,
    }) => {
      // A room where every file fits: only then nothing is reported as
      // skipped and the plain message is shown.
      serve(mockRequest as never, {
        summary: allSuitableSummary,
        progressSteps: [35, 70],
      });

      await openDialog(page, baseUrl);
      await nameField(page).fill("Contracts base");
      await confirmButton(page).click();

      await expect(dialog(page)).toHaveCount(0);
      // The message names the base and leaves the user in the Rooms list;
      // the name is the way into the base.
      await expect(createdLink(page)).toHaveText("Contracts base", {
        timeout: 15000,
      });
      await expect(page.getByText(/Files not copied/)).toHaveCount(0);
      await expect(page).toHaveURL(/\/rooms\/shared\//);

      await createdLink(page).click();
      await expect(page).toHaveURL(
        new RegExp(`/ai-rooms/${KNOWLEDGE_BASE_INDEXED_ID}/`),
      );

      const start = operation
        .current!.getRequests()
        .find((request) => request.method === "POST");
      expect(start?.url).toContain(`/files/rooms/${ROOM_ID}/knowledgebase`);
      expect(start?.body).toEqual({ title: "Contracts base" });
      // The job is followed by its id, not through the list of all jobs.
      const { id } = operation.current!.getJob()!;
      expect(
        operation
          .current!.getRequests()
          .some((request) =>
            request.url.endsWith(`/files/rooms/knowledgebase/status?id=${id}`),
          ),
      ).toBe(true);
      expect(operation.current!.getJob()).toMatchObject({
        roomId: KNOWLEDGE_BASE_INDEXED_ID,
        progress: 100,
        copiedCount: 40,
      });

      // The base opens as any knowledge base, and its own menu does not
      // offer the action: a knowledge base is never a source. That the copy
      // is a one-time snapshot is not something this test can prove.
      await expect(page.getByText(BASE_TITLE).first()).toBeVisible();
      await expect(
        table(page).locator("[data-testid^=table-row-]"),
      ).not.toHaveCount(0);
      await page.locator("#header_optional-button").click();
      await expect(page.locator(".p-contextmenu")).toBeVisible();
      await expect(action(page)).toHaveCount(0);
    });

    test("Skipped files in the result", async ({
      page,
      baseUrl,
      mockRequest,
    }) => {
      // The mixed room: 7 files the summary leaves out and 2 whose copy
      // fails. The operation reports them together.
      serve(mockRequest as never, { progressSteps: [], failedCopies: 2 });

      await openDialog(page, baseUrl);
      await confirmButton(page).click();

      await expect(page.getByText(/created\. Files not copied: 9/)).toBeVisible({
        timeout: 15000,
      });
      await expect(createdLink(page)).toHaveText(ROOM_TITLE);
      await expect(page).toHaveURL(/\/rooms\/shared\//);
    });

    test("An operation started in another tab", async ({
      page,
      baseUrl,
      mockRequest,
    }) => {
      serve(mockRequest as never, {
        summary: allSuitableSummary,
        running: runningOperation,
        progressSteps: [70, 85, 95],
      });
      mockRequest.use(otherBaseHandler() as never);

      // The page picks the operation up as it loads, so the action answers
      // that a base is being made and opens no dialog.
      await openListMenu(page, baseUrl);
      await action(page).click();

      await expect(
        page.getByText("The knowledge base is still being created."),
      ).toBeVisible();
      await expect(dialog(page)).toHaveCount(0);

      // The result names the base that operation made.
      await expect(createdLink(page)).toHaveText(OTHER_BASE_TITLE, {
        timeout: 20000,
      });
      expect(
        operation
          .current!.getRequests()
          .some((request) => request.method === "POST"),
      ).toBe(false);
    });

    test("An operation found on load", async ({
      page,
      baseUrl,
      mockRequest,
    }) => {
      serve(mockRequest as never, {
        summary: allSuitableSummary,
        running: runningOperation,
        progressSteps: [70],
      });
      mockRequest.use(otherBaseHandler() as never);

      await page.goto(`${baseUrl}${ROOMS_URL}`);

      await expect(createdLink(page)).toHaveText(OTHER_BASE_TITLE, {
        timeout: 20000,
      });
      await expect(page).toHaveURL(/\/rooms\/shared\//);
    });

    test("A failed operation", async ({ page, baseUrl, mockRequest }) => {
      serve(mockRequest as never, {
        progressSteps: [60],
        failure: "Storage is not available",
      });

      await openDialog(page, baseUrl);
      await confirmButton(page).click();

      await expect(
        page.getByText("Storage is not available").first(),
      ).toBeVisible({ timeout: 15000 });
      await expect(page).toHaveURL(/\/rooms\/shared\//);
    });

    test("A refused start: the tariff limit", async ({
      page,
      baseUrl,
      mockRequest,
    }) => {
      serve(mockRequest as never, { agentLimitReached: 5 });

      await openDialog(page, baseUrl);
      await confirmButton(page).click();

      await expect(dialog(page)).toHaveCount(0);
      await expect(
        page.getByText(
          "Cannot create a new agent, skill set or knowledge base",
        ),
      ).toBeVisible();
      await expect(page).toHaveURL(/\/rooms\/shared\//);
      expect(operation.current!.getJob()).toBeNull();
    });

    test("A refused start: indexing turned off meanwhile", async ({
      page,
      baseUrl,
      mockRequest,
    }) => {
      // The right was true when the menu was built; the start is refused and
      // the AI configuration read again reports indexing as off.
      serve(mockRequest as never, {}, true, true);

      await openDialog(page, baseUrl);
      mockRequest.use(
        ...(knowledgeBaseFromRoomHandlers(TEST_PORT, {
          canCreate: false,
        }) as never[]),
      );
      await confirmButton(page).click();

      await expect(
        page.getByText(
          "A Knowledge room can be created once vectorization works: configure an embeddings provider in the AI settings.",
        ),
      ).toBeVisible();
      await expect(
        page.getByText(KNOWLEDGE_BASE_ERRORS.security),
      ).toHaveCount(0);
      await expect(page).toHaveURL(/\/rooms\/shared\//);
    });
  });
});
