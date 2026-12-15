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
import {
  getRecoveryKeyTrustState,
  RECOVERY_KEY_PIN_NAME,
} from "./recovery-key-trust";
import type { TofuStore } from "./tofu-store";

/** A file key issued by the organization that no pinned recovery key opens. */
export class OrganizationKeyNotTrustedError extends AuthenticationError {
  constructor() {
    super("issued by a recovery key the device does not trust");
    this.name = "OrganizationKeyNotTrustedError";
  }
}

let settingsKeyId: string | null = null;

/** The id of the recovery key of the files settings where no trust state holds it (the editor). */
export function noteRecoveryKeyOfSettings(id: string | null) {
  settingsKeyId = id;
}

/**
 * The public keys the device pinned for the recovery key, the latest first,
 * when `senderId` is the id of the organization's key; null for a peer.
 */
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
    getRecoveryKeyTrustState().key?.id,
    settingsKeyId,
  ];
  if (!known.some((id) => id?.toLowerCase() === sender)) return null;
  return (record?.keys ?? [])
    .slice()
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    .map((pin) => pin.publicKey);
}
