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

import type { ShareAccessRights } from "../../enums";

export type TPrivacyRoomRequest = {
  id?: string;
  publicKey: string;
  privateKeyEnc: string;
};

export type TEncryptionKeyPair = {
  id: string;
  privateKeyEnc: string;
  publicKey: string;
  userId: string;
  date?: string;
  cryptoEngineId?: string;
};

/**
 * A key in the key set of a room or a file (`EncryptionKeyDto`): the private
 * half comes back only on the caller's own entries and is absent on another
 * member's, since the server does not write a null property.
 *
 * An entry with `isLink` is an external link of the room or of an item in it,
 * a recipient of file keys and not a member: `id` and `userId` are the id of
 * the link. To a visitor of a link the entry of that link carries
 * `fileKeyEnc`, the wrap of the file key made for it, or null when no member
 * has made one.
 */
export type TMemberEncryptionKey = Omit<TEncryptionKeyPair, "privateKeyEnc"> & {
  privateKeyEnc?: string;
  isLink?: boolean;
  fileKeyEnc?: string | null;
};

/** A key of a prospective member: the answer never carries the private half. */
export type TRoomCandidateKey = Omit<TEncryptionKeyPair, "privateKeyEnc">;

/** The room, the folder or the file of a private room a link belongs to. */
export type TPrivateLinkTarget =
  | { roomId: number | string }
  | { folderId: number | string }
  | { fileId: number | string };

/**
 * An external link of a private item. The key material comes with a new link
 * and with a new password; `access: ShareAccessRights.None` with the `linkId`
 * revokes the link. The password itself is never sent.
 */
export type TPrivateLinkRequest = {
  linkId?: string;
  access?: ShareAccessRights;
  title?: string;
  expirationDate?: string | null;
  internal?: boolean;
  primary?: boolean;
  passwordRequired?: boolean;
  linkPublicKey?: string;
  linkPrivateKeyEnc?: string;
  linkProofHash?: string;
  /** The secret of the link wrapped for the owner and the room managers, one wrap per user. */
  linkSecretWraps?: TLinkSecretWrapRequest[];
};

export type TLinkSecretWrapRequest = {
  userId: string;
  /** The id of the user's key the wrap was made for. */
  publicKeyId: string;
  wrap: string;
};

/**
 * `RoomMissingFileKeysDto`: a user and the encrypted files of a room that
 * hold no key for them. With `isLink`, `userId` is the id of an external link
 * and the files are those the link covers.
 */
export type TRoomMissingFileKeys = {
  userId: string;
  fileIds: number[];
  isLink?: boolean;
};

/** One page of a room's files without an entry for the recovery key (RecoveryKeyMissingFilesDto). */
export type TRecoveryKeyMissingFiles = {
  /** Ascending; ask for the next page after the last one while `hasMore`. */
  fileIds: number[];
  hasMore: boolean;
};

/** One room of the coverage summary with files the recovery key cannot open (RecoveryKeyCoverageRoomDto). */
export type TRecoveryKeyCoverageRoom = {
  roomId: number;
  title: string;
  totalFiles: number;
  uncoveredFiles: number;
  /** Those with an entry newer than the start of the last finished check, or every one with an entry while there was none. */
  uncheckedFiles: number;
  /** Those of `uncoveredFiles` with an entry for the former key; absent when the server does not count them. */
  formerKeyFiles?: number;
  archived: boolean;
  ownerId: string;
  /** The account of the room's owner no longer exists. */
  ownerRemoved: boolean;
};

/** The coverage of the portal by its recovery key (RecoveryKeyCoverageDto). */
export type TRecoveryKeyCoverage = {
  /** Over every private room, whatever the page. */
  totalFiles: number;
  uncoveredFiles: number;
  /** Those with an entry newer than the start of the last finished check, or every one with an entry while there was none. */
  uncheckedFiles: number;
  /** Those of `uncoveredFiles` with an entry for the former key; absent when the server does not count them. */
  formerKeyFiles?: number;
  /** When the last finished full check of the entries began; absent while none finished. */
  verifiedOn?: string;
  /** Only rooms with uncovered files, ascending by id. */
  rooms: TRecoveryKeyCoverageRoom[];
};

/** The caller's pin record of the recovery key (RecoveryKeyPinDto); no `value` when none is stored. */
export type TRecoveryKeyPin = { value?: string };

/** RecoveryKeyAdminsDto: who may give users access back with the recovery key. */
export type TRecoveryKeyAdmins = {
  /** Always a recovery administrator; never part of `userIds`. */
  ownerId: string;
  /** The DocSpace admins the portal owner listed who are recovery administrators now. */
  userIds: string[];
};

/** RecoveryRoomDto: a private room of a user with files whose access has to be restored. */
export type TRecoveryRoom = {
  roomId: number;
  title: string;
  /** Encrypted files the user holds no entry for under a current key. */
  filesToRecover: number;
  /** Those of them with an entry of the recovery key. */
  recoverableFiles: number;
  archived: boolean;
};

/** RecoveryRoomsDto: one page, ascending by `roomId`. */
export type TRecoveryRooms = { rooms: TRecoveryRoom[] };

/** RecoveryFilesDto: one page of file ids, ascending. */
export type TRecoveryFiles = { fileIds: number[]; hasMore: boolean };

/** RecoveryWrapDto: the entry of the recovery key of one file. */
export type TRecoveryWrap = { fileId: number; privateKeyEnc: string };

/** RecoveryUserKeyDto: a key pair the user holds now, without its private half; `date` is the one the user's own list gives the pair. */
export type TRecoveryUserKey = { id: string; publicKey: string; date: string };

/** SetRecoveryAccessItemRequest: the user's entry of one file. */
export type TRecoveryAccessItem = {
  fileId: number;
  publicKeyId: string;
  privateKeyEnc: string;
};

/** RecoveryAccessWrittenDto: `error` is set only when the entry was not stored. */
export type TRecoveryAccessWritten = {
  fileId: number;
  error?: { statusCode: number; message: string };
};

/** One private room of the portal as a recovery administrator lists it (RecoveryKeyRoomDto). */
export type TRecoveryKeyRoom = {
  roomId: number;
  title: string;
  ownerId: string;
  ownerDisabled: boolean;
  ownerRemoved: boolean;
  archived: boolean;
  /** The encrypted files of the room. */
  totalFiles: number;
  /** Those of them without an entry for the recovery key. */
  uncoveredFiles: number;
  /** Those with an entry newer than the start of the last finished check, or every one with an entry while there was none. */
  uncheckedFiles: number;
  /** Those of `uncoveredFiles` with an entry for the former key; absent when the server does not count them. */
  formerKeyFiles?: number;
};

/** One page of the private rooms of the portal (RecoveryKeyRoomsDto). */
export type TRecoveryKeyRooms = {
  /** The private rooms of the portal. */
  total: number;
  hasMore: boolean;
  /** When the last finished full check of the entries began; absent while none finished. */
  verifiedOn?: string;
  /** The server's time before it read the page. */
  readOn: string;
  rooms: TRecoveryKeyRoom[];
};

/** A member the organization added to a private room (RecoveryRoomMemberDto). */
export type TRecoveryRoomMember = {
  roomId: number;
  userId: string;
  access: ShareAccessRights;
};

/** The owner the organization assigned to a private room (RecoveryRoomOwnerDto). */
export type TRecoveryRoomOwner = { roomId: number; ownerId: string };

/** One entry of the recovery key of a file of a room, with the user whose app made it (RecoveryKeyRoomWrapDto). */
export type TRecoveryKeyRoomWrap = { fileId: number; privateKeyEnc: string; makerId: string };

/** One page of the entries of the recovery key of a room (RecoveryKeyRoomWrapsDto). */
export type TRecoveryKeyRoomWraps = { wraps: TRecoveryKeyRoomWrap[]; hasMore: boolean };

/** The first 4096 bytes of a file, as base64 (RecoveryKeyFileHeaderDto). */
export type TRecoveryKeyFileHeader = { fileId: number; header: string };

/** The files whose entry of the recovery key was deleted (RecoveryKeyWrapsDeletedDto). */
export type TRecoveryKeyWrapsDeleted = { fileIds: number[] };

/** The start of a finished check stored for a key (RecoveryKeyVerifiedDto). */
export type TRecoveryKeyVerified = { id: string; verifiedOn: string };

/** The time the recovery phrase of a key was reported as confirmed (RecoveryKeyPhraseConfirmedDto). */
export type TRecoveryKeyPhraseConfirmed = { id: string; phraseConfirmedOn: string };

/** SetRecoveryKeyWrapRequest: an entry for the current recovery key of one file. */
export type TRecoveryKeyWrapItem = { fileId: number; privateKeyEnc: string };

/** One page of the users who hold file keys issued with a former recovery key, ascending by id (FormerRecoveryKeyUsersDto). */
export type TFormerRecoveryKeyUsers = {
  users: Array<{ userId: string; files: number }>;
  hasMore: boolean;
};
