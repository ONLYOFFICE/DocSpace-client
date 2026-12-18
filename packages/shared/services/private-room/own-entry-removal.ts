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

import { deleteOwnFileEncryptionKey } from "../../api/files";
import { onUnopenableOwnEntry } from "../encryption/recovery-key-sender";

export const OWN_ENTRY_REMOVAL_DELAY_MS = 2000;

type Registration = { userId: string; keyId: () => string | null | undefined };

let registered: Registration | null = null;
// Files whose removal was asked on this page, refused or not.
const requested = new Set<number>();

/** The id of the unlocked key pair of the user, while the removal is registered for them. */
export function reportKeyIdOf(userId: string): string | undefined {
  if (!registered || registered.userId.toLowerCase() !== userId.toLowerCase()) {
    return undefined;
  }
  return registered.keyId() ?? undefined;
}

// Spec: private-rooms/encryption-core, "An own entry for the current key that does not open is removed"
export function registerOwnEntryRemoval(
  userId: string,
  keyId: () => string | null | undefined,
): () => void {
  const registration: Registration = { userId, keyId };
  registered = registration;
  const pending = new Set<number>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> = Promise.resolve();
  let stopped = false;

  const send = async (fileIds: number[]) => {
    for (const fileId of fileIds) {
      if (stopped) return;
      try {
        await deleteOwnFileEncryptionKey(fileId);
      } catch {
        // A refused removal waits for the next page.
      }
    }
  };

  const stopListening = onUnopenableOwnEntry((fileId) => {
    if (requested.has(fileId)) return;
    requested.add(fileId);
    pending.add(fileId);
    if (timer) return;
    timer = setTimeout(() => {
      timer = undefined;
      const fileIds = Array.from(pending);
      pending.clear();
      running = running.then(() => send(fileIds));
    }, OWN_ENTRY_REMOVAL_DELAY_MS);
  });

  return () => {
    stopped = true;
    stopListening();
    if (timer) clearTimeout(timer);
    for (const fileId of Array.from(pending)) requested.delete(fileId);
    if (registered === registration) registered = null;
  };
}
