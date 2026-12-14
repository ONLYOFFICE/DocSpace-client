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
import { makeAutoObservable } from "mobx";

import type { IdentityKeyPair } from "@docspace/shared/services/encryption/types";

// Holds per-room private-files context (roomId, isPrivateRoomFolder) and the
// backfill of a room's file keys. Filename recovery follows the files list in
// FilenameRecoveryEffect.

const loadRoomEncryption = () =>
  import("@docspace/shared/services/private-room/room-encryption");

export class PrivateRoomFilesStore {
  roomId: string | number | null = null;
  isPrivateRoomFolder = false;
  canEditRoom = false;
  /** The user may create in the room: the pass over existing files needs it. */
  canCreateInRoom = false;
  isArchive = false;

  _backfilledRooms = new Set<string | number>();

  constructor() {
    makeAutoObservable(this, { _backfilledRooms: false });
  }

  setRoomContext = (
    roomId: string | number | null,
    isPrivate: boolean,
    canEditRoom = false,
    canCreateInRoom = false,
    isArchive = false,
  ) => {
    this.roomId = roomId;
    this.isPrivateRoomFolder = isPrivate;
    this.canEditRoom = canEditRoom;
    this.canCreateInRoom = canCreateInRoom;
    this.isArchive = isArchive;
  };

  reset = () => {
    this.roomId = null;
    this.isPrivateRoomFolder = false;
    this.canEditRoom = false;
    this.canCreateInRoom = false;
    this.isArchive = false;
  };

  maybeBackfillEncryptedRoom = async (
    userId: string,
    identity: IdentityKeyPair,
  ): Promise<void> => {
    const roomId = this.roomId;
    if (!roomId || !this.canEditRoom) return;
    if (this._backfilledRooms.has(roomId)) return;

    this._backfilledRooms.add(roomId);
    try {
      const { backfillEncryptedFilesForRoomMembers } =
        await loadRoomEncryption();
      await backfillEncryptedFilesForRoomMembers(Number(roomId), {
        currentUserId: String(userId),
        identity,
        onKeyChange: async () => "refuse",
      });
    } catch {
      this._backfilledRooms.delete(roomId);
    }
  };
}

const PrivateRoomFilesStoreContext =
  React.createContext<PrivateRoomFilesStore | null>(null);

export const PrivateRoomFilesStoreProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const store = React.useMemo(() => new PrivateRoomFilesStore(), []);
  return (
    <PrivateRoomFilesStoreContext.Provider value={store}>
      {children}
    </PrivateRoomFilesStoreContext.Provider>
  );
};

export const usePrivateRoomFilesStore = (): PrivateRoomFilesStore => {
  const store = React.useContext(PrivateRoomFilesStoreContext);
  if (!store) {
    throw new Error(
      "usePrivateRoomFilesStore must be used within a PrivateRoomFilesStoreProvider",
    );
  }
  return store;
};

// Returns null outside of a room-files page (e.g. on the rooms list).
// Used by FilenameRecoveryEffect that lives one provider level up.
export const usePrivateRoomFilesStoreOptional =
  (): PrivateRoomFilesStore | null => {
    return React.useContext(PrivateRoomFilesStoreContext);
  };
