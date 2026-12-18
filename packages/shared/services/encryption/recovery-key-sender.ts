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

import { AuthenticationError, KeyCheckUnavailableError } from "./errors";
import type { TofuKeyEntry, TofuRecord, TofuStore } from "./tofu-store";

const latestFirst = (pins: TofuKeyEntry[]) =>
  pins
    .slice()
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    .map((pin) => pin.publicKey);

export class OrganizationKeyNotTrustedError extends AuthenticationError {
  constructor() {
    super("issued by a recovery key the device does not trust");
    this.name = "OrganizationKeyNotTrustedError";
  }
}

export const RECOVERY_KEY_PIN_NAME = "portal-recovery-key";

export type OrganizationKeyResolver = (keyId: string) => Promise<boolean>;
const organizationKeyResolvers = new Set<OrganizationKeyResolver>();

export function registerOrganizationKeyResolver(resolver: OrganizationKeyResolver) {
  organizationKeyResolvers.add(resolver);
  return () => {
    organizationKeyResolvers.delete(resolver);
  };
}

export async function resolveOrganizationKey(keyId: string): Promise<boolean> {
  const resolver = Array.from(organizationKeyResolvers).pop();
  if (!resolver) return false;
  try {
    return await resolver(keyId);
  } catch {
    return false;
  }
}

let trustStateKeyId: () => string | undefined = () => undefined;

export function bindTrustStateKeyId(read: () => string | undefined) {
  trustStateKeyId = read;
}

let settingsKeyId: string | null = null;
let issuedListener: ((fileId: number) => void) | null = null;

export function onIssuedFileOpened(listener: (fileId: number) => void) {
  issuedListener = listener;
  return () => {
    if (issuedListener === listener) issuedListener = null;
  };
}

export function noteIssuedFile(fileId: number) {
  issuedListener?.(fileId);
}

let unopenableListener: ((fileId: number) => void) | null = null;

export function onUnopenableOwnEntry(listener: (fileId: number) => void) {
  unopenableListener = listener;
  return () => {
    if (unopenableListener === listener) unopenableListener = null;
  };
}

// Spec: private-rooms/encryption-core, "An own entry for the current key that does not open is removed"
export function noteUnopenableOwnEntry(fileId: number) {
  unopenableListener?.(fileId);
}

export function noteRecoveryKeyOfSettings(id: string | null) {
  settingsKeyId = id;
}

// Spec: private-rooms/encryption-core, "A file key issued by the organization opens only with the pinned recovery key"
export async function organizationKeysOf(
  store: TofuStore,
  senderId: string,
): Promise<string[] | null> {
  const record = await store.readRecordOf(RECOVERY_KEY_PIN_NAME);
  if (record === undefined) throw new KeyCheckUnavailableError();
  const sender = senderId.toLowerCase();
  const known = [
    record?.extras?.keyId,
    trustStateKeyId(),
    settingsKeyId,
  ];
  if (!known.some((id) => id?.toLowerCase() === sender)) return null;
  const confirmedKeys = (pin: TofuRecord | null | undefined) =>
    pin?.extras?.origin === "confirmed" && pin.extras.keyId?.toLowerCase() === sender
      ? latestFirst(pin.keys)
      : [];
  const pinned = confirmedKeys(record);
  if (pinned.length > 0 || !(await resolveOrganizationKey(senderId))) return pinned;
  return confirmedKeys(await store.readRecordOf(RECOVERY_KEY_PIN_NAME));
}
