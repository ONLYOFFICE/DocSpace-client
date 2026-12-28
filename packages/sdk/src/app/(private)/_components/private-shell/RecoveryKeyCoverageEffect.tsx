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

"use client";

import React from "react";
import { observer } from "mobx-react";

import { useEncryption } from "@docspace/shared/context/encryption";
import { useRecoveryKeyTrustState } from "@docspace/shared/hooks/useRecoveryKeyTrust";
import { runRecoveryKeyPass } from "@docspace/shared/services/private-room/recovery-key-coverage";

import { usePrivateRoomFilesStoreOptional } from "../../_store/PrivateRoomFilesStore";
import { useEncryptionIdentityStore } from "../../_store/EncryptionIdentityStore";

/**
 * The pass over existing files for the open private room only, with nothing
 * shown: it runs when the user may create in the room, the room is not
 * archived and the record says the user allowed existing files in the client.
 * The lock of the pass is shared with the tabs of the client.
 * Spec: private-rooms/sdk-surface, "SDK covers existing files of the open room only"
 */
const RecoveryKeyCoverageEffect: React.FC = observer(() => {
  const { isUnlocked } = useEncryption();
  const filesStore = usePrivateRoomFilesStoreOptional();
  const identityStore = useEncryptionIdentityStore();
  const trust = useRecoveryKeyTrustState();
  const startedFor = React.useRef<string | null>(null);

  const userId = identityStore.ownerId ?? undefined;
  const roomId = filesStore?.roomId ? Number(filesStore.roomId) : undefined;
  const run =
    isUnlocked &&
    roomId &&
    filesStore?.canCreateInRoom &&
    !filesStore.isArchive &&
    trust.outcome === "trusted" &&
    !trust.key?.disabled &&
    trust.recordRead &&
    trust.decision === "allowed"
      ? `${roomId}:${trust.key?.id}`
      : undefined;

  const isRunOver =
    trust.outcome === "none" || !!trust.key?.disabled || trust.decision === "declined";
  React.useEffect(() => {
    if (!isUnlocked || isRunOver) startedFor.current = null;
    if (!run || !userId || !roomId || startedFor.current === run) return;
    startedFor.current = run;
    // A run that fails waits for the next opening; the server keeps the state.
    void runRecoveryKeyPass(userId, undefined, [roomId]).catch(() => undefined);
  }, [isUnlocked, isRunOver, run, userId, roomId]);

  return null;
});

export default RecoveryKeyCoverageEffect;
