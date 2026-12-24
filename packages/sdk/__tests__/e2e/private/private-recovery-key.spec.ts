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

// The recovery key of the organization in the SDK: decided as in the client,
// shown nowhere, an entry for it on upload, and the existing files of the
// open room covered only after the user allowed them in the client.
//
// Run (after rebuilding packages/sdk):
//   cd packages/sdk
//   npx playwright test __tests__/e2e/private/private-recovery-key.spec.ts --reporter=line

import type { Page } from "@playwright/test";

import {
  API_PREFIX,
  BASE_URL,
  http,
  HttpResponse,
} from "@docspace/shared/__mocks__/e2e";

import {
  encryptedFilesHandlers,
  filesSettingsHandler,
  privacyroomAccessHandlers,
  privateRoomListHandler,
  recoveryKeyHandlers,
  type EncryptedFileSeed,
  type EncryptedFilesHandlerHandle,
  type RecoveryKeyHandlerHandle,
} from "@docspace/shared/__mocks__/handlers";
import {
  generateIdentityKeyPair,
  unlockWithPassphrase,
} from "@docspace/shared/services/encryption/identity";
import { encryptFile } from "@docspace/shared/services/encryption/file-keys";
import { sealRecoveryKeyPin } from "@docspace/shared/services/encryption/recovery-key-pin";
import { wrapDekForRecipients } from "@docspace/shared/services/encryption/room-file-access";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";

import {
  FIXTURE_IDENTITY,
  FIXTURE_PASSPHRASE,
  FIXTURE_USER_ID,
} from "../fixtures/crypto";
import { test, expect, unlock, type TMockBoth } from "./fixtures";

const PRIVATE_LIST = "/sdk/encrypted";
const OPT_IN = "?privateRooms=true";
const ROOM_ID = 7101;
const ROOM_TITLE = "Recovery Room";
const SECOND_ROOM_ID = 7102;
const SECOND_ROOM_TITLE = "Second Recovery Room";
const ALICE_ID = "11111111-1111-1111-1111-111111111111";
const FORMER_KEY_ID = "0e0e0e0e-0000-4000-8000-000000000001";
const FILE_ID = 8201;
const SECOND_FILE_ID = 8202;
// The client's notice, coverage dialog and change dialog; the SDK's second
// wordings of its texts do name the recovery key.
const NOTICE = /Your organization uses a recovery key for encrypted rooms/;
const CLIENT_DIALOGS = /Allow recovery of existing files\?|Recovery key changed/;

const OWNER_ROOM_SECURITY = {
  Read: true,
  Create: true,
  EditRoom: true,
  EditAccess: true,
  CopyTo: true,
  MoveTo: true,
};

const MY_KEY = {
  id: FIXTURE_IDENTITY.id,
  userId: FIXTURE_USER_ID,
  publicKey: FIXTURE_IDENTITY.publicKey,
  privateKeyEnc: FIXTURE_IDENTITY.privateKeyEnc,
  date: FIXTURE_IDENTITY.date as string,
  cryptoEngineId: FIXTURE_IDENTITY.cryptoEngineId as string,
};

type TPortal = {
  recoveryKey: { id: string; publicKey: string; state: string };
  room: EncryptedFilesHandlerHandle;
  secondRoom: EncryptedFilesHandlerHandle;
  pins: RecoveryKeyHandlerHandle;
};

/**
 * A portal with an active recovery key and two private rooms of the user,
 * each holding a file Alice encrypted for herself and the user. With
 * `allowedInClient` the user's record already says existing files are allowed.
 * With `formerSenderKey` the files come from a key of Alice nobody lists, with
 * `issuedByMarkedKey` from a former recovery key whose words may be known.
 */
const servePortal = async (
  mockBoth: TMockBoth,
  port: string,
  {
    allowedInClient = false,
    formerSenderKey = false,
    issuedByMarkedKey = false,
  }: {
    allowedInClient?: boolean;
    formerSenderKey?: boolean;
    issuedByMarkedKey?: boolean;
  } = {},
): Promise<TPortal> => {
  const recoveryPair = await generateIdentityKeyPair();
  const recoveryKey = {
    id: crypto.randomUUID(),
    publicKey: arrayBufferToBase64(recoveryPair.publicKey.buffer as ArrayBuffer),
    state: "active",
    ...(issuedByMarkedKey && {
      formerKeys: [{ id: FORMER_KEY_ID, phraseMayBeKnown: true }],
    }),
  };
  const alice = await generateIdentityKeyPair();
  const aliceKey = {
    id: "alice-1",
    userId: ALICE_ID,
    publicKey: arrayBufferToBase64(alice.publicKey.buffer as ArrayBuffer),
    privateKeyEnc: "",
    date: FIXTURE_IDENTITY.date as string,
    cryptoEngineId: FIXTURE_IDENTITY.cryptoEngineId as string,
  };
  const seed = async (id: number): Promise<EncryptedFileSeed> => {
    const bytes = new TextEncoder().encode(`file ${id}`);
    const { encryptedBlob, dek } = await encryptFile(bytes, {
      fileName: `file-${id}.txt`,
    });
    return {
      id,
      title: `file-${id}.txt`,
      serverTitle: `${crypto.randomUUID()}.txt`,
      size: bytes.byteLength,
      encrypted: true,
      fileKeys: await wrapDekForRecipients({
        dek,
        senderIdentity:
          formerSenderKey || issuedByMarkedKey ? await generateIdentityKeyPair() : alice,
        senderUserId: issuedByMarkedKey ? FORMER_KEY_ID : ALICE_ID,
        recipients: [
          { ...aliceKey, publicKeyId: aliceKey.id },
          { userId: FIXTURE_USER_ID, publicKey: FIXTURE_IDENTITY.publicKey },
        ],
        fileId: id,
      }),
      bytes: new Uint8Array(await encryptedBlob.arrayBuffer()),
    };
  };

  const room: { current: EncryptedFilesHandlerHandle | null } = { current: null };
  const secondRoom: { current: EncryptedFilesHandlerHandle | null } = {
    current: null,
  };
  const pins: { current: RecoveryKeyHandlerHandle | null } = { current: null };
  mockBoth(
    filesSettingsHandler(port, { recoveryKey } as never),
    ...recoveryKeyHandlers(port, {
      existing: recoveryKey as never,
      userId: FIXTURE_USER_ID,
      handle: pins,
    }),
    ...encryptedFilesHandlers(port, {
      roomId: ROOM_ID,
      title: ROOM_TITLE,
      ownerId: FIXTURE_USER_ID,
      roomSecurity: OWNER_ROOM_SECURITY,
      roomUserKeys: [aliceKey, MY_KEY],
      initialFiles: [await seed(FILE_ID)],
      withOtherRooms: true,
      handle: room,
    }),
    ...encryptedFilesHandlers(port, {
      roomId: SECOND_ROOM_ID,
      title: SECOND_ROOM_TITLE,
      ownerId: FIXTURE_USER_ID,
      roomSecurity: OWNER_ROOM_SECURITY,
      roomUserKeys: [aliceKey, MY_KEY],
      initialFiles: [await seed(SECOND_FILE_ID)],
      withOtherRooms: true,
      handle: secondRoom,
    }),
    ...privacyroomAccessHandlers(port, {
      roomKeys: {
        [ROOM_ID]: [aliceKey, MY_KEY],
        [SECOND_ROOM_ID]: [aliceKey, MY_KEY],
      },
    }),
    privateRoomListHandler(port, {
      roomId: ROOM_ID,
      title: ROOM_TITLE,
      ownerId: FIXTURE_USER_ID,
      otherPrivateRooms: [{ roomId: SECOND_ROOM_ID, title: SECOND_ROOM_TITLE }],
    }),
  );
  room.current!.setRecoveryKey({ id: recoveryKey.id, state: "active" });
  secondRoom.current!.setRecoveryKey({ id: recoveryKey.id, state: "active" });

  if (allowedInClient) {
    // The client wrote the record: the key seen, the notice shown, existing
    // files allowed.
    const keyPair = await unlockWithPassphrase(FIXTURE_IDENTITY, FIXTURE_PASSPHRASE);
    const value = await sealRecoveryKeyPin(
      {
        decision: "allowed",
        noticeShown: true,
        writtenAt: Date.now() - 60_000,
        keyId: recoveryKey.id,
        publicKey: recoveryKey.publicKey,
      },
      { userId: FIXTURE_USER_ID, keyPair },
    );
    // Answered until the SDK writes its own.
    mockBoth(
      http.get(
        `${BASE_URL}:${port}/${API_PREFIX}/privacyroom/recoveryKey/pin`,
        () =>
          pins.current!.getPins()[FIXTURE_USER_ID]
            ? undefined
            : HttpResponse.json({ response: { value }, status: 0, statusCode: 200 }),
      ),
    );
  }

  return {
    recoveryKey,
    room: room.current!,
    secondRoom: secondRoom.current!,
    pins: pins.current!,
  };
};

const entriesFor = (
  handle: EncryptedFilesHandlerHandle,
  fileId: number,
  keyId: string,
) =>
  handle.getFile(fileId).fileKeys.filter((key) => String(key.userId) === keyId)
    .length;

/** Uploads one file through the main button and unlocks for it. */
const uploadOne = async (page: Page) => {
  const chooser = page.waitForEvent("filechooser");
  await page.getByTestId("main-button").click();
  await page.getByTestId("actions_upload-files").first().click();
  await (await chooser).setFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("notes"),
  });
  await unlock(page);
};

test.describe("(private) — the recovery key of the organization", () => {
  test("Nothing about the key is shown in the SDK", async ({
    page,
    baseUrl,
    port,
    mockBoth,
  }) => {
    const portal = await servePortal(mockBoth, port);
    await page.goto(`${baseUrl}${PRIVATE_LIST}/${ROOM_ID}${OPT_IN}`);

    await uploadOne(page);

    // First sight in the SDK: pinned and recorded, nothing shown.
    await expect
      .poll(() => portal.pins.getPins()[FIXTURE_USER_ID], { timeout: 15000 })
      .toBeTruthy();
    await expect(page.getByText(NOTICE)).toHaveCount(0);
    await expect(page.getByText(CLIENT_DIALOGS)).toHaveCount(0);
  });

  test("The entry on upload", async ({ page, baseUrl, port, mockBoth }) => {
    const portal = await servePortal(mockBoth, port);
    await page.goto(`${baseUrl}${PRIVATE_LIST}/${ROOM_ID}${OPT_IN}`);

    await uploadOne(page);

    await expect
      .poll(
        () =>
          portal.room
            .getFiles()
            .filter((file) => file.id !== FILE_ID)
            .map((file) => entriesFor(portal.room, file.id, portal.recoveryKey.id)),
        { timeout: 20000 },
      )
      .toEqual([1]);
    // Existing files wait for the user's decision in the client.
    expect(entriesFor(portal.room, FILE_ID, portal.recoveryKey.id)).toBe(0);
  });

  test("A user of the SDK asks for access to a file again", async ({
    page,
    baseUrl,
    port,
    mockBoth,
  }) => {
    const portal = await servePortal(mockBoth, port, { formerSenderKey: true });
    const removals = () =>
      portal.room
        .getRequests()
        .filter((request) => request.method === "DELETE")
        .map((request) => request.url);
    await page.goto(`${baseUrl}${PRIVATE_LIST}/${ROOM_ID}${OPT_IN}`);
    await uploadOne(page);

    const action = page
      .getByTestId("request_access_again")
      .getByRole("button", { name: "Request access again" });
    const dialog = page.getByRole("dialog", { name: "Request access again" });

    await expect(action).toBeVisible({ timeout: 20000 });
    // The panel of the uploads covers the list.
    const uploads = page
      .getByRole("dialog")
      .filter({ has: page.getByRole("heading", { name: "Uploading" }) });
    await expect(uploads).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(uploads).toHaveCount(0);
    await action.click();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    expect(removals()).toEqual([]);

    await action.click();
    await dialog.getByRole("button", { name: "Request access again" }).click();
    await expect(action).toHaveCount(0);
    expect(removals()).toEqual([`/${API_PREFIX}/files/${FILE_ID}/access/own`]);
    expect(entriesFor(portal.room, FILE_ID, FIXTURE_USER_ID)).toBe(0);
  });

  test("A file issued with a former key whose words may be known", async ({
    page,
    baseUrl,
    port,
    mockBoth,
  }) => {
    const portal = await servePortal(mockBoth, port, { issuedByMarkedKey: true });
    await page.goto(`${baseUrl}${PRIVATE_LIST}/${ROOM_ID}${OPT_IN}`);
    await uploadOne(page);

    await expect(
      page
        .getByTestId("request_access_again")
        .getByRole("button", { name: "Request access again" }),
    ).toBeVisible({ timeout: 20000 });
    await expect(page.getByText(`file-${FILE_ID}.txt`)).toHaveCount(0);
    await expect(page.getByText(CLIENT_DIALOGS)).toHaveCount(0);
    expect(entriesFor(portal.room, FILE_ID, FIXTURE_USER_ID)).toBe(1);
  });

  test("The open room only, after the decision in the client", async ({
    page,
    baseUrl,
    port,
    mockBoth,
  }) => {
    const portal = await servePortal(mockBoth, port, { allowedInClient: true });
    await page.goto(`${baseUrl}${PRIVATE_LIST}/${ROOM_ID}${OPT_IN}`);

    await uploadOne(page);

    await expect
      .poll(() => entriesFor(portal.room, FILE_ID, portal.recoveryKey.id), {
        timeout: 20000,
      })
      .toBe(1);
    // The user's other room is neither listed nor covered.
    expect(
      entriesFor(portal.secondRoom, SECOND_FILE_ID, portal.recoveryKey.id),
    ).toBe(0);
  });
});
