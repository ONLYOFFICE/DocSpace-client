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

import type { Locator, Page, Route } from "@playwright/test";
import {
  privacyroomKeysHandlers,
  type PrivacyroomHandlerHandle,
} from "@docspace/shared/__mocks__/handlers";
import type { WorkerFixture } from "@docspace/shared/__mocks__/e2e";

import { expect, TEST_PORT } from "./base";

export type BootstrapResult = {
  keysHandle: PrivacyroomHandlerHandle;
  passphrase: string;
};

export type BootstrapOptions = {
  passphrase?: string;
  /** Runs on the passphrase step once both fields are filled, before Continue. */
  onPassphraseStep?: (dialog: Locator) => Promise<void>;
};

// Must satisfy the rules of a new passphrase (PASSPHRASE_SETTINGS): at
// least 12 characters and no common pattern.
const DEFAULT_PASSPHRASE = "Test-Horse-Battery-Staple-99!";

/** Leaves the explanation step of key setup for its passphrase step. */
export async function passKeySetupExplanation(page: Page) {
  const explanation = page.getByRole("dialog", {
    name: "Create encryption key",
  });
  await expect(explanation).toBeVisible({ timeout: 5000 });
  await explanation.getByRole("button", { name: "Get started" }).click();
}

export async function bootstrapEncryption(
  page: Page,
  mockRequest: WorkerFixture,
  baseUrl: string,
  options: BootstrapOptions = {},
): Promise<BootstrapResult> {
  const passphrase = options.passphrase ?? DEFAULT_PASSPHRASE;
  const handleRef: { current: PrivacyroomHandlerHandle | null } = {
    current: null,
  };

  mockRequest.use(
    ...privacyroomKeysHandlers(TEST_PORT, {
      initial: [],
      handle: handleRef,
    }),
  );

  await page.goto(`${baseUrl}/profile/encryption`);

  const generateBtn = page.getByRole("button", {
    name: "Create key",
    exact: true,
  });
  await expect(generateBtn).toBeVisible({ timeout: 15000 });
  await generateBtn.click();
  await completeKeySetup(page, passphrase, options.onPassphraseStep);

  await expect
    .poll(() => handleRef.current?.getKeys().length ?? 0, {
      timeout: 10000,
    })
    .toBe(1);

  return { keysHandle: handleRef.current!, passphrase };
}

const SEEDED_KEY = {
  id: "5c1f3d2e-8a4b-4f6c-9d7e-1a2b3c4d5e6f",
  userId: "66faa6e4-f133-11ea-b126-00ffeec8b4ef",
  publicKey: "U0QJl2A2x4+AZlCzt6mk43VZGClO7RS1FtiRNbsW7hY=",
  privateKeyEnc:
    "RFNFSwIBAFNECZdgNsePgGZQs7eppON1WRgpTu0UtRbYkTW7Fu4WAQMEAAEAAAZOS2z22uwWiwcbsvSYBAvxz00qMZ4FNaNQ7NyqZEudPXrA6pC/wYdkbs9Dg+KAdqW6apT8SNvelBzQmrfpoMtq5Ia5+wiBGEUsJCM=",
  privateKey: "3iHooCNmxyU4jjHdCABcxCTnfplXrNSMCeFEfhbqvi0=",
  date: "2026-10-22T14:28:00.000Z",
  cryptoEngineId: "{DC522726-5E0E-43E5-AA02-8EA156BECBC5}",
};

/** The seeded member and its key pair, for a spec that seals data to it. */
export const seededIdentity = () => {
  const bytes = (base64: string) =>
    Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return {
    userId: SEEDED_KEY.userId,
    keyId: SEEDED_KEY.id,
    keyPair: {
      publicKey: bytes(SEEDED_KEY.publicKey),
      privateKey: bytes(SEEDED_KEY.privateKey),
    },
  };
};

export async function seedEncryptionKey(
  page: Page,
  mockRequest: WorkerFixture,
  baseUrl: string,
): Promise<BootstrapResult> {
  const handleRef: { current: PrivacyroomHandlerHandle | null } = {
    current: null,
  };
  const { privateKey, ...stored } = SEEDED_KEY;

  mockRequest.use(
    ...privacyroomKeysHandlers(TEST_PORT, {
      initial: [stored],
      handle: handleRef,
    }),
  );

  await rememberKeyOnDevice(page, baseUrl, privateKey);
  await page.goto(`${baseUrl}/profile/encryption`);
  await expect(page.getByTestId("key_lock_state")).toHaveText("Key unlocked", {
    timeout: 15000,
  });
  await page.evaluate(
    (userId) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("docspace-device-unlock", 1);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("device_unlock", "readwrite");
          tx.objectStore("device_unlock").delete(userId);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        request.onerror = () => reject(request.error);
      }),
    SEEDED_KEY.userId,
  );

  return { keysHandle: handleRef.current!, passphrase: DEFAULT_PASSPHRASE };
}

async function rememberKeyOnDevice(
  page: Page,
  baseUrl: string,
  privateKey: string,
) {
  const seedUrl = `${baseUrl}/__seed-encryption-key`;
  const serveBlank = (route: Route) =>
    route.fulfill({ contentType: "text/html", body: "<html></html>" });
  await page.route(seedUrl, serveBlank);
  await page.goto(seedUrl);
  await page.unroute(seedUrl, serveBlank);

  await page.evaluate(
    async ({ userId, publicKey, privateKey }) => {
      const bytes = (base64: string) =>
        Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const publicKeyBytes = bytes(publicKey);
      const prefix = new TextEncoder().encode("dse-device-unlock-v1");
      const aad = new Uint8Array(prefix.length + publicKeyBytes.length);
      aad.set(prefix);
      aad.set(publicKeyBytes, prefix.length);

      const wrappingKey = await crypto.subtle.generateKey(
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"],
      );
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ciphertext = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: aad },
        wrappingKey,
        bytes(privateKey),
      );

      const put = async (
        name: string,
        version: number,
        storeName: string,
        record: object,
      ) => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open(name, version);
          request.onupgradeneeded = () =>
            request.result.createObjectStore(storeName, { keyPath: "userId" });
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(storeName, "readwrite");
          tx.objectStore(storeName).put(record);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        db.close();
      };

      const now = Date.now();
      await put("docspace-device-unlock", 1, "device_unlock", {
        userId,
        publicKey,
        wrappingKey,
        iv: iv.buffer,
        ciphertext,
        updatedAt: now,
      });
      await put(`docspace-tofu-${userId}`, 2, "known_keys", {
        userId,
        keys: [
          {
            publicKey,
            firstSeenAt: now,
            lastSeenAt: now,
            verifiedAt: null,
            source: "accepted",
          },
        ],
      });
    },
    {
      userId: SEEDED_KEY.userId,
      publicKey: SEEDED_KEY.publicKey,
      privateKey,
    },
  );
}

/** Walks an open key setup from its explanation to the created key. */
export async function completeKeySetup(
  page: Page,
  passphrase: string = DEFAULT_PASSPHRASE,
  onPassphraseStep?: BootstrapOptions["onPassphraseStep"],
) {
  await passKeySetupExplanation(page);

  const passphraseInput = page.getByLabel("Passphrase", { exact: true });
  await expect(passphraseInput).toBeVisible({ timeout: 5000 });
  await passphraseInput.fill(passphrase);

  const confirmInput = page.getByLabel("Confirm passphrase", { exact: true });
  await confirmInput.fill(passphrase);

  await onPassphraseStep?.(
    page.getByRole("dialog", { name: "Create passphrase" }),
  );

  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Continue" })
    .click();

  const acknowledge = page.locator("#recoveryPhraseAcknowledged");
  await expect(acknowledge).toBeVisible({ timeout: 5000 });

  const recoveryDialog = page.getByRole("dialog");
  const phraseText = await recoveryDialog
    .locator("[class*='phraseBox']")
    .textContent();
  const words = (phraseText ?? "").trim().split(/\s+/);
  expect(words).toHaveLength(24);

  // The acknowledge checkbox stays disabled until the phrase is saved
  // (printed, downloaded, or copied). Download is the only save action
  // that works reliably headless.
  const downloadPromise = page.waitForEvent("download");
  await recoveryDialog
    .getByRole("button", { name: "Download", exact: true })
    .click();
  await downloadPromise;

  await acknowledge.check();
  await recoveryDialog
    .getByRole("button", { name: "Create key", exact: true })
    .click();

  await expect(acknowledge).toBeHidden({ timeout: 5000 });
}

/**
 * The second member of the private room on the stand (task 4.8): a room
 * admin with the Editing access in room 10, keys registered on 2026-10-22.
 * Specs that need a second member with keys take this id and key entry.
 */
export const SECOND_MEMBER = {
  id: "9a80c453-04d7-4ca3-8104-d9e3825b6c59",
  displayName: "bob tester",
  email: "bob@test.com",
};

/** The second member's key entry for `roomUserKeys` and `setRoomKeys`. */
export const SECOND_MEMBER_KEY = {
  id: "aecef1bc-e786-4ec8-8a23-d0dc10e5ba68",
  userId: SECOND_MEMBER.id,
  publicKey: "BASE64_PUBLIC_KEY_FIXTURE_FOR_SECOND_MEMBER",
  privateKeyEnc: "",
  date: "2026-10-22T14:28:00.000Z",
  cryptoEngineId: "{DC522726-5E0E-43E5-AA02-8EA156BECBC5}",
};
