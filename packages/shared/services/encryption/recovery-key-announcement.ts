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

import SocketHelper, { SocketEvents } from "@onlyoffice/apps-ui-kit/utils/socket";

import type { TFilesSettings } from "../../api/files/types";

/**
 * When the n-th read after an announcement (from 0) found no announced key,
 * the time since the announcement of the next read: 2, 5 and 10 seconds, then
 * every 30 seconds; null once five minutes would be passed.
 */
const rereadAfterMs = (attempt: number) => {
  const at = attempt < 3 ? [2000, 5000, 10000][attempt] : 10000 + 30000 * (attempt - 2);
  return at <= 300000 ? at : null;
};

/**
 * Reads the files settings again when the portal announces its recovery key,
 * and gives them to `apply`; returns the unsubscribe.
 *
 * Only the answer to the latest announcement is applied. Another instance of
 * the files service may still serve settings without the announced key, so
 * they are read again with pauses until its id shows.
 */
// Spec: private-rooms/encryption-core, "An announced recovery key the settings do not show yet is read again"
export function onRecoveryKeyAnnounced(
  readSettings: () => Promise<TFilesSettings>,
  apply: (settings: TFilesSettings) => void,
): () => void {
  let latestAnnouncement = 0;
  let rereadTimer: ReturnType<typeof setTimeout> | undefined;
  // Not in ui-kit's SocketEvents; carries the key's id and state only.
  const event = "s:change-recovery-key" as unknown as SocketEvents;
  const onAnnounced = ((data?: { id?: string }) => {
    const announcement = ++latestAnnouncement;
    clearTimeout(rereadTimer);
    const announcedId = data?.id?.toLowerCase();
    const announcedAt = Date.now();

    const read = (attempt: number) => {
      readSettings()
        .then((settings) => {
          if (announcement !== latestAnnouncement) return false;
          apply(settings);
          return settings.recoveryKey?.id?.toLowerCase() === announcedId;
        })
        .catch(() => false)
        .then((settled) => {
          if (settled || !announcedId || announcement !== latestAnnouncement) {
            return;
          }
          const at = rereadAfterMs(attempt);
          if (at === null) return;
          rereadTimer = setTimeout(
            () => read(attempt + 1),
            Math.max(0, announcedAt + at - Date.now()),
          );
        });
    };
    read(0);
  }) as () => void;

  SocketHelper?.on(event, onAnnounced);
  return () => {
    latestAnnouncement += 1;
    clearTimeout(rereadTimer);
    SocketHelper?.off(event, onAnnounced);
  };
}
