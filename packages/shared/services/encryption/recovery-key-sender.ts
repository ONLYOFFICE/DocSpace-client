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

import type { TRecoveryKey } from "../../api/files/types";

import { AuthenticationError, KeyCheckUnavailableError } from "./errors";
import { sameKeyId, type TofuKeyEntry, type TofuRecord, type TofuStore } from "./tofu-store";

export class OrganizationKeyNotTrustedError extends AuthenticationError {
  /** `entryClosed`: no answer of the user opens the entry on this device, only a new entry does. */
  constructor(public readonly entryClosed = false) {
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

let settingsKey: TRecoveryKey | null = null;
// Until a page read its files settings nothing is known of the keys they name.
let settingsRead: Promise<boolean> = Promise.resolve(false);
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

/** The recovery key of the files settings the page holds, with the keys before it. */
export function noteRecoveryKeyOfSettings(key: TRecoveryKey | null | undefined) {
  settingsKey = key ?? null;
  settingsRead = Promise.resolve(true);
}

/** Keeps with the device's pins that the words of a former key may be known to others. */
// Spec: private-rooms/encryption-core, "A former key whose words may be known opens no issued file"
export async function keepFormerKeyMarks(store: TofuStore): Promise<void> {
  const marked = (settingsKey?.formerKeys ?? []).filter((key) => key.phraseMayBeKnown);
  if (marked.length === 0) return;
  await store.markPhraseMayBeKnown(
    RECOVERY_KEY_PIN_NAME,
    marked.map((key) => key.id),
  );
}

/** A page hands over its read of the files settings: the check waits for it. */
export function awaitRecoveryKeyOfSettings(read: Promise<TRecoveryKey | undefined>) {
  settingsRead = read.then(
    (key) => {
      noteRecoveryKeyOfSettings(key);
      return true;
    },
    () => false,
  );
}

/**
 * The key a wrap issued under this id may be opened with: the one the device
 * pinned under that very id and the user confirmed. Null when the id is not
 * one of a recovery key, so that the sender is a peer. `closed`: nobody can
 * confirm the key any more, so the entry stays closed on this device.
 */
// Spec: private-rooms/encryption-core, "A file key issued by the organization opens only with the pinned recovery key"
export async function organizationKeyOf(
  store: TofuStore,
  senderId: string,
): Promise<{ confirmed: string | null; closed?: boolean } | null> {
  const settingsKnown = await settingsRead;
  const former = settingsKey?.formerKeys?.find((key) => sameKeyId(key.id, senderId));
  // Spec: private-rooms/encryption-core, "A former key whose words may be known opens no issued file"
  if (former?.phraseMayBeKnown) {
    await keepFormerKeyMarks(store);
    return { confirmed: null, closed: true };
  }
  const record = await store.readRecordOf(RECOVERY_KEY_PIN_NAME);
  if (record === undefined) throw new KeyCheckUnavailableError();
  const pinnedUnderId = (of: TofuRecord | null | undefined) =>
    (of?.keys ?? [])
      .filter((pin) => sameKeyId(pin.keyId, senderId))
      .reduce<TofuKeyEntry | null>(
        (latest, pin) => (latest && latest.lastSeenAt > pin.lastSeenAt ? latest : pin),
        null,
      );
  const confirmedOf = (pin: TofuKeyEntry | null) =>
    pin?.origin === "confirmed" ? pin.publicKey : null;
  const pin = pinnedUnderId(record);
  if (record?.keys.some((key) => key.phraseMayBeKnown && sameKeyId(key.keyId, senderId))) {
    return { confirmed: null, closed: true };
  }
  if (
    !pin &&
    !former &&
    !sameKeyId(trustStateKeyId(), senderId) &&
    !sameKeyId(settingsKey?.id, senderId)
  ) {
    return null;
  }
  if (!settingsKnown) throw new KeyCheckUnavailableError();
  const confirmed = confirmedOf(pin);
  // Nobody is asked about a former key: only the current one can be confirmed.
  if (confirmed || former) return { confirmed, closed: !confirmed };
  if (!(await resolveOrganizationKey(senderId))) return { confirmed };
  return {
    confirmed: confirmedOf(pinnedUnderId(await store.readRecordOf(RECOVERY_KEY_PIN_NAME))),
  };
}
