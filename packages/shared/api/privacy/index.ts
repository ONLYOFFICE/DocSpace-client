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

import { ShareAccessRights, ShareLinkType } from "../../enums";
import { request } from "../client";
import type { TFileLink, TRecoveryKey } from "../files/types";
import type { TValidateShareRoom } from "../rooms/types";
import type {
  TPrivateLinkRequest,
  TPrivateLinkTarget,
  TPrivacyRoomRequest,
  TEncryptionKeyPair,
  TMemberEncryptionKey,
  TRoomCandidateKey,
  TRoomMissingFileKeys,
  TRecoveryKeyMissingFiles,
  TRecoveryKeyCoverage,
  TRecoveryKeyPin,
  TRecoveryKeyAdmins,
  TRecoveryRooms,
  TRecoveryFiles,
  TRecoveryWrap,
  TRecoveryUserKey,
  TRecoveryAccessItem,
  TRecoveryAccessWritten,
  TRecoveryKeyRooms,
  TRecoveryRoomMember,
  TRecoveryRoomOwner,
  TRecoveryKeyRoomWraps,
  TRecoveryKeyFileHeader,
  TRecoveryKeyWrapsDeleted,
  TRecoveryKeyVerified,
  TRecoveryKeyPhraseConfirmed,
  TRecoveryKeyWrapItem,
  TFormerRecoveryKeyUsers,
} from "./types";

export async function setEncryptionKeys(data: TPrivacyRoomRequest) {
  const res = (await request({
    method: "post",
    url: "privacyroom/keys",
    data,
  })) as TEncryptionKeyPair[];

  return res ?? [];
}

export async function updateEncryptionKeys(data: TPrivacyRoomRequest) {
  const res = (await request({
    method: "put",
    url: "privacyroom/keys",
    data,
  })) as TEncryptionKeyPair[];

  return res ?? [];
}

/**
 * Registers the public half of the portal's recovery key (createRecoveryKey).
 * `passwordHash` is the owner's password hashed as for the sign-in.
 */
export async function createRecoveryKey(publicKey: string, passwordHash: string) {
  return (await request({
    method: "post",
    url: "privacyroom/recoveryKey",
    data: { publicKey, passwordHash },
  })) as TRecoveryKey;
}

/**
 * One page of the files of a private room that hold the caller's entry and
 * none for the recovery key (getRoomRecoveryKeyMissingFiles).
 */
export async function getRoomRecoveryKeyMissingFiles(
  roomId: number,
  afterFileId: number,
  count: number,
) {
  return (await request({
    method: "get",
    url: `privacyroom/${roomId}/recoveryKey/missing`,
    params: { afterFileId, count },
  })) as TRecoveryKeyMissingFiles;
}

/** The coverage of the portal by its recovery key, for a recovery administrator (getRecoveryKeyCoverage). */
export async function getRecoveryKeyCoverage(startIndex: number, count: number) {
  return (await request({
    method: "get",
    url: "privacyroom/recoveryKey/coverage",
    params: { startIndex, count },
  })) as TRecoveryKeyCoverage;
}

/** The caller's pin record of the recovery key, sealed to the caller (getRecoveryKeyPin). */
export async function getRecoveryKeyPin() {
  return ((await request({
    method: "get",
    url: "privacyroom/recoveryKey/pin",
  })) ?? {}) as TRecoveryKeyPin;
}

/** Stores the caller's pin record, base64 of at most 1024 bytes (setRecoveryKeyPin). */
export async function setRecoveryKeyPin(value: string) {
  return (await request({
    method: "put",
    url: "privacyroom/recoveryKey/pin",
    data: { value },
  })) as TRecoveryKeyPin;
}

/** The portal owner and the listed recovery administrators (GetRecoveryKeyAdmins). */
export async function getRecoveryKeyAdmins() {
  return (await request({
    method: "get",
    url: "privacyroom/recoveryKey/admins",
  })) as TRecoveryKeyAdmins;
}

/**
 * Replaces the list of recovery administrators (SetRecoveryKeyAdmins), by the
 * owner or a listed administrator, with the hash of the caller's own password
 * as the sign-in sends it.
 */
export async function setRecoveryKeyAdmins(userIds: string[], passwordHash?: string) {
  return (await request({
    method: "put",
    url: "privacyroom/recoveryKey/admins",
    data: passwordHash === undefined ? { userIds } : { userIds, passwordHash },
  })) as TRecoveryKeyAdmins;
}

const recoveryUserUrl = (userId: string) =>
  `privacyroom/recoveryKey/users/${encodeURIComponent(userId)}`;

/** One page of a user's private rooms with files to recover (GetRecoveryRooms). */
export async function getRecoveryRooms(
  userId: string,
  startIndex: number,
  count: number,
) {
  return (await request({
    method: "get",
    url: `${recoveryUserUrl(userId)}/rooms`,
    params: { startIndex, count },
  })) as TRecoveryRooms;
}

/** One page of the files of a room that have an entry of the recovery key (GetRecoveryFiles). */
export async function getRecoveryFiles(
  userId: string,
  roomId: number,
  afterFileId: number,
  count: number,
) {
  return (await request({
    method: "get",
    url: `${recoveryUserUrl(userId)}/rooms/${roomId}/files`,
    params: { afterFileId, count },
  })) as TRecoveryFiles;
}

/** The entries of the recovery key of at most 200 files of one room (GetRecoveryWraps). */
export async function getRecoveryWraps(
  userId: string,
  roomId: number,
  fileIds: number[],
) {
  const res = (await request({
    method: "post",
    url: `${recoveryUserUrl(userId)}/rooms/${roomId}/wraps`,
    data: { fileIds },
  })) as TRecoveryWrap[];
  return res ?? [];
}

/** The key pairs a user holds now, without their private halves (GetRecoveryUserKeys). */
export async function getRecoveryUserKeys(userId: string) {
  const res = (await request({
    method: "get",
    url: `${recoveryUserUrl(userId)}/keys`,
  })) as TRecoveryUserKey[];
  return res ?? [];
}

/** Stores at most 200 entries of a user's files of one room, answered per file (SetRecoveryAccess). */
export async function setRecoveryAccess(
  userId: string,
  roomId: number,
  items: TRecoveryAccessItem[],
) {
  const res = (await request({
    method: "put",
    url: `${recoveryUserUrl(userId)}/rooms/${roomId}/access`,
    data: items,
  })) as TRecoveryAccessWritten[];
  return res ?? [];
}

/** One page of the private rooms of the portal, after `afterRoomId` (getRecoveryKeyRooms). */
export async function getRecoveryKeyRooms(afterRoomId = 0, count?: number) {
  return (await request({
    method: "get",
    url: "privacyroom/recoveryKey/rooms",
    params: count === undefined ? { afterRoomId } : { afterRoomId, count },
  })) as TRecoveryKeyRooms;
}

/** Adds a user to a private room on behalf of the organization (addRecoveryRoomMember). */
export async function addRecoveryRoomMember(
  roomId: number,
  userId: string,
  access: ShareAccessRights,
) {
  return (await request({
    method: "put",
    url: `privacyroom/recoveryKey/rooms/${roomId}/members`,
    data: { userId, access },
  })) as TRecoveryRoomMember;
}

/** Makes a member the owner of a private room (SetRecoveryRoomOwner). */
export async function setRecoveryRoomOwner(roomId: number, userId: string) {
  return (await request({
    method: "put",
    url: `privacyroom/recoveryKey/rooms/${roomId}/owner`,
    data: { userId },
  })) as TRecoveryRoomOwner;
}

const recoveryRoomUrl = (roomId: number) => `privacyroom/recoveryKey/rooms/${roomId}`;

/**
 * One page of the entries of the recovery key of a room, after `afterFileId`
 * (getRecoveryKeyRoomWraps): of the current key, or of the former key `keyId`.
 */
export async function getRecoveryKeyRoomWraps(
  roomId: number,
  afterFileId = 0,
  count?: number,
  keyId?: string,
) {
  return (await request({
    method: "get",
    url: `${recoveryRoomUrl(roomId)}/wraps`,
    params: {
      afterFileId,
      ...(count === undefined ? {} : { count }),
      ...(keyId === undefined ? {} : { keyId }),
    },
  })) as TRecoveryKeyRoomWraps;
}

/**
 * The first 4096 bytes of at most 50 files of a room that have an entry
 * (getRecoveryKeyFileHeaders): for the current key, or for the former key `keyId`.
 */
export async function getRecoveryKeyFileHeaders(
  roomId: number,
  fileIds: number[],
  keyId?: string,
) {
  return ((await request({
    method: "post",
    url: `${recoveryRoomUrl(roomId)}/headers`,
    data: keyId === undefined ? { fileIds } : { fileIds, keyId },
  })) ?? []) as TRecoveryKeyFileHeader[];
}

/** Stores at most 200 entries for the current key `keyId` of files of a room, answered per file (setRecoveryKeyRoomWraps). */
export async function setRecoveryKeyRoomWraps(
  roomId: number,
  keyId: string,
  wraps: TRecoveryKeyWrapItem[],
) {
  return ((await request({
    method: "put",
    url: `${recoveryRoomUrl(roomId)}/wraps`,
    data: { id: keyId, wraps },
  })) ?? []) as TRecoveryAccessWritten[];
}

/** Deletes the entries of the recovery key `keyId` of at most 200 files of a room, with the caller's password hash (deleteRecoveryKeyWraps). */
export async function deleteRecoveryKeyWraps(
  roomId: number,
  keyId: string,
  fileIds: number[],
  passwordHash: string,
) {
  return (await request({
    method: "delete",
    url: `${recoveryRoomUrl(roomId)}/wraps`,
    data: { id: keyId, fileIds, passwordHash },
  })) as TRecoveryKeyWrapsDeleted;
}

/** Stores `startedOn`, the `readOn` of the first page a finished check of the key `keyId` read, sent back unchanged (setRecoveryKeyVerified). */
export async function setRecoveryKeyVerified(keyId: string, startedOn: string) {
  return (await request({
    method: "put",
    url: "privacyroom/recoveryKey/verified",
    data: { id: keyId, startedOn },
  })) as TRecoveryKeyVerified;
}

/** Stores the time the recovery phrase of the key `keyId` was confirmed; the words are never sent (setRecoveryKeyPhraseConfirmed). */
export async function setRecoveryKeyPhraseConfirmed(keyId: string) {
  return (await request({
    method: "put",
    url: "privacyroom/recoveryKey/phraseConfirmed",
    data: { id: keyId },
  })) as TRecoveryKeyPhraseConfirmed;
}

/** Disables the active key `keyId`, for a recovery administrator with their own password hash (disableRecoveryKey). */
export async function disableRecoveryKey(keyId: string, passwordHash: string) {
  return (await request({
    method: "put",
    url: "privacyroom/recoveryKey/disable",
    data: { id: keyId, passwordHash },
  })) as TRecoveryKey;
}

/** Makes the disabled key `keyId` active again, for the portal owner with their own password hash (enableRecoveryKey). */
export async function enableRecoveryKey(keyId: string, passwordHash: string) {
  return (await request({
    method: "put",
    url: "privacyroom/recoveryKey/enable",
    data: { id: keyId, passwordHash },
  })) as TRecoveryKey;
}

/** Deletes the disabled key `keyId` with its entries, for the portal owner with their own password hash (deleteRecoveryKey). */
export async function deleteRecoveryKey(keyId: string, passwordHash: string) {
  await request({
    method: "delete",
    url: "privacyroom/recoveryKey",
    data: { id: keyId, passwordHash },
  });
}

/**
 * Changes the recovery key `keyId` (replaceRecoveryKey); the entries of that
 * key stay. `phraseMayBeKnown` marks it for good.
 */
export async function replaceRecoveryKey(
  keyId: string,
  publicKey: string,
  passwordHash: string,
  phraseMayBeKnown?: boolean,
) {
  return (await request({
    method: "put",
    url: "privacyroom/recoveryKey",
    data:
      phraseMayBeKnown === undefined
        ? { id: keyId, publicKey, passwordHash }
        : { id: keyId, publicKey, passwordHash, phraseMayBeKnown },
  })) as TRecoveryKey;
}

/** Deletes every entry of the former key `keyId`, which ends the change, for the portal owner with their own password hash (deleteFormerRecoveryKeyWraps). */
export async function deleteFormerRecoveryKeyWraps(keyId: string, passwordHash: string) {
  await request({
    method: "delete",
    url: "privacyroom/recoveryKey/former",
    data: { id: keyId, passwordHash },
  });
}

/** One page of the users who hold file keys issued with a former key, after `afterUserId` (getFormerRecoveryKeyUsers). */
export async function getFormerRecoveryKeyUsers(afterUserId?: string, count?: number) {
  return (await request({
    method: "get",
    url: "privacyroom/recoveryKey/former/users",
    params: {
      ...(afterUserId === undefined ? {} : { afterUserId }),
      ...(count === undefined ? {} : { count }),
    },
  })) as TFormerRecoveryKeyUsers;
}

export async function getEncryptionKeys() {
  const res = (await request({
    method: "get",
    url: "privacyroom/keys",
  })) as TEncryptionKeyPair[];
  return res ?? [];
}

export async function getRoomEncryptionKeys(roomId: string | number) {
  const res = (await request({
    method: "get",
    url: `privacyroom/${roomId}/access`,
  })) as TMemberEncryptionKey[];
  return res ?? [];
}

/**
 * At most this many users per request: their ids travel in the query string,
 * which the portal's proxy caps.
 */
export const CANDIDATE_KEYS_BATCH_SIZE = 40;

export async function getRoomCandidateKeys(
  roomId: string | number,
  userIds: string[],
) {
  const params = new URLSearchParams();
  for (const userId of userIds) params.append("userIds", userId);

  const res = (await request({
    method: "get",
    url: `privacyroom/${roomId}/access/candidates?${params.toString()}`,
  })) as TRoomCandidateKey[];
  return res ?? [];
}

export async function getRoomMissingFileKeys(
  roomId: string | number,
  userIds: string[] = [],
) {
  const params = new URLSearchParams();
  for (const userId of userIds) params.append("userIds", userId);
  const query = params.toString();

  const res = (await request({
    method: "get",
    url: `privacyroom/${roomId}/access/missing${query ? `?${query}` : ""}`,
  })) as TRoomMissingFileKeys[];
  return res ?? [];
}

/**
 * Opens an external link of a private item with the proof its page derived
 * from the secret of the address, and from the password when the link has
 * one (`SecurityController.ApplyExternalSharePassword`). A matching proof
 * opens the session of the link and answers its sealed private key; a wrong
 * one answers the status of a wrong password, and is counted as one.
 */
export async function openPrivateLink(
  key: string,
  proof: string,
  signal?: AbortSignal,
) {
  return (await request({
    method: "post",
    url: `files/share/${key}/password`,
    data: { proof },
    signal,
  })) as TValidateShareRoom;
}

/**
 * The keys of a file. To a visitor of an external link, who is not a member
 * of the room, the answer holds the public keys of the members and one entry
 * of the link with `fileKeyEnc`; the link is named by the request token.
 */
export async function getFilePublicKeys(fileId: string | number) {
  const res = (await request({
    method: "get",
    url: `files/file/${fileId}/publickeys`,
  })) as TMemberEncryptionKey[];
  return res;
}

/** `PrivacyRoomController.DeleteKeys` answers 204 without a body. */
export async function deleteEncryptionKey(keyId: string): Promise<void> {
  await request({
    method: "delete",
    url: `privacyroom/keys/${keyId}`,
  });
}

/**
 * Sets, changes or revokes an external link of a private room, or of a
 * folder or a file of one (`setRoomLink`, `setFolderPrimaryExternalLink`,
 * `setFileExternalLink`). Such a link reads only, and its password stays in
 * the browser: the server gets `passwordRequired` and the key material.
 */
const privateItemLinksUrl = (target: TPrivateLinkTarget) =>
  "roomId" in target
    ? `/files/rooms/${target.roomId}/links`
    : "folderId" in target
      ? `/files/folder/${target.folderId}/links`
      : `/files/file/${target.fileId}/links`;

/**
 * The external links of a private room, or of a folder or a file of one, as
 * the server holds them (`VirtualRoomsController.GetRoomLinks` with the
 * external type, `getFolderLinks`, `getFileLinks`).
 */
export async function getPrivateItemLinks(target: TPrivateLinkTarget) {
  const res = (await request({
    method: "get",
    url: `${privateItemLinksUrl(target)}${
      "roomId" in target ? `?type=${ShareLinkType.External}` : ""
    }`,
  })) as TFileLink[] | { items: TFileLink[] };
  return Array.isArray(res) ? res : (res?.items ?? []);
}

export async function setPrivateItemLink(
  target: TPrivateLinkTarget,
  link: TPrivateLinkRequest,
) {
  const url = privateItemLinksUrl(target);

  return (await request(
    {
      method: "put",
      url,
      data: {
        access: ShareAccessRights.ReadOnly,
        ...("roomId" in target && { linkType: ShareLinkType.External }),
        ...link,
      },
    },
    true,
  )) as TFileLink;
}
