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


import { getFolderPath } from "../../api/files";
import {
  getEncryptionKeys,
  getPrivateItemLinks,
  getRoomMissingFileKeys,
  setPrivateItemLink,
} from "../../api/privacy";
import type { TPrivateLinkTarget } from "../../api/privacy/types";
import type { TFile, TFileLink, TFolder } from "../../api/files/types";
import type { TRoom } from "../../api/rooms/types";
import { FolderType, RoomsType, ShareAccessRights } from "../../enums";
import type { TAvailableShareRights } from "../../types";
import { isFile, isRoom } from "../../utils/typeGuards";
import {
  createLinkKey,
  generateLinkSecret,
  unwrapLinkSecret,
  wrapLinkSecret,
} from "../encryption/link-key";
import type { IdentityKeyPair } from "../encryption/types";
import { arrayBufferToBase64 } from "../encryption/utils";
import { inspectVersion2Wrap } from "../encryption/hpke";
import { requireUnlock, SecretStorage } from "../encryption/secret-storage";
import { verifyMemberKey } from "./member-key-verification";
import { loadRoomMemberKeys } from "./room-member-keys";
import { wrapFilesForLink } from "./room-encryption";

type TPrivateLinkItem = TFile | TFolder | TRoom;

/** The end date a link to one file without a password is preset to. */
export const PRIVATE_FILE_LINK_DAYS = 7;

/**
 * How many links a file or a folder of a private room holds. The server
 * reports no link settings with such an entry and counts only when a link is
 * made (`FileSecurity.GetLinksSettings`), so the number is repeated here.
 */
export const PRIVATE_ITEM_LINKS_LIMIT = 6;

/**
 * How many additional links a private Custom room holds next to its primary
 * one (the same table of the server).
 */
export const PRIVATE_ROOM_ADDITIONAL_LINKS_LIMIT = 5;

/**
 * A link of a private item reads only (the server refuses any other access),
 * whatever rights the entry reports: a folder of a private room lists them all.
 */
export const PRIVATE_LINK_RIGHTS = {
  ExternalLink: ["Read"],
  PrimaryExternalLink: ["Read"],
} as TAvailableShareRights;

// The addresses read on this page, by link id: those of the links made here
// and those whose wrapped secret was opened.
const addresses = new Map<string, string>();

export const getPrivateLinkAddress = (linkId: string | number) =>
  addresses.get(String(linkId));

/** The caller's stored key that the unlocked identity belongs to. */
const findOwnKey = async (identity: IdentityKeyPair) => {
  const publicKey = identity.publicKey
    ? arrayBufferToBase64(identity.publicKey)
    : "";
  if (!publicKey) return undefined;
  return (await getEncryptionKeys()).find((key) => key.publicKey === publicKey);
};

/**
 * The room an item of a private room lies in. An entry does not name its
 * room, so the path of its folder is read (`FoldersController.GetFolderPath`).
 */
const findRoomId = async (item: TPrivateLinkItem): Promise<number | null> => {
  if (isRoom(item)) return Number(item.id);
  const folderId = isFile(item) ? item.folderId : item.id;
  const path = await getFolderPath(Number(folderId));
  const room = path.find((folder) => folder.roomType != null);
  return room ? Number(room.id) : null;
};

const sameUser = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * The keys of other members of the room that pass the check of a member's
 * key, by user. A changed key is refused without asking: this runs beside
 * what the user is doing.
 */
const readVerifiedMemberKeys = async (
  item: TPrivateLinkItem,
  scopeUserId: string,
  userIds: string[],
) => {
  const roomId = await findRoomId(item);
  if (roomId === null) return [];
  const { keyByUserId, list } = await loadRoomMemberKeys(roomId);

  const verified: Array<{
    userId: string;
    publicKey: string;
    publicKeyId: string;
    /** Every listed key of the user: a wrap may come from an earlier one. */
    all: string[];
  }> = [];
  for (const [memberId, key] of keyByUserId) {
    if (!userIds.some((userId) => sameUser(userId, memberId))) continue;
    const checked = await verifyMemberKey({
      userId: memberId,
      scopeUserId,
      publicKey: key.publicKey,
      resolver: async () => "refuse",
    });
    if (checked.kind !== "ok" || !key.publicKeyId) continue;
    verified.push({
      userId: memberId,
      publicKey: key.publicKey,
      publicKeyId: key.publicKeyId,
      all: list
        .filter((entry) => sameUser(entry.userId, memberId))
        .map((entry) => entry.publicKey),
    });
  }
  return verified;
};

/**
 * Whether the address of a link can be given to the caller: it was read on
 * this page, or the server holds its secret wrapped for them.
 *
 * Spec: private-rooms/room-membership, "Address of an existing link is copied by the owner and the managers"
 */
export const canReadPrivateLinkAddress = (link: TFileLink) =>
  isPrivateLinkReady(link) &&
  (addresses.has(String(link.sharedTo.id)) || !!link.sharedTo.linkSecretWrap);

// The links that still lack the key of a file they cover, by link id.
const notReady = new Set<string>();
// Links created on this page: their creation, not a read of the server taken
// while it ran, settles whether they are ready. Value: the creation is running
// (null) or the step of `readinessStep` it ended at.
const created = new Map<string, number | null>();
let readinessStep = 0;
const settledSince = (linkId: string, step: number) =>
  created.has(linkId) && (created.get(linkId) ?? Infinity) >= step;

/**
 * Whether every file a link covers has its key wrapped for the link, as far
 * as this page knows: a link is taken as ready until its creation or
 * `refreshPrivateLinksReadiness` finds a file without a wrap.
 *
 * Spec: private-rooms/room-membership, "A link to a folder or a room is ready when every file has its key"
 */
export const isPrivateLinkReady = (link: TFileLink) =>
  !notReady.has(String(link.sharedTo.id));

/**
 * Reads from the server which of the links of a folder or a room still lack
 * the key of a file. A link to one file is wrapped for at its creation and
 * is not asked about. A failed read leaves what is known as it is.
 */
export async function refreshPrivateLinksReadiness(
  item: TPrivateLinkItem,
  links: TFileLink[],
): Promise<void> {
  const linkIds = links
    .map((link) => link?.sharedTo?.id)
    .filter((id) => id !== undefined && id !== null)
    .map(String);
  // The server refuses the question for an archived room, where no link works.
  const isArchived = item.rootFolderType === FolderType.Archive;
  if (isFile(item) || isArchived || linkIds.length === 0) return;

  try {
    const roomId = await findRoomId(item);
    if (roomId === null) return;
    readinessStep += 1;
    const asked = readinessStep;
    const missing = await getRoomMissingFileKeys(roomId, linkIds);
    for (const linkId of linkIds) {
      if (settledSince(linkId, asked)) continue;
      const lacks = missing.some(
        (entry) => sameUser(entry.userId, linkId) && entry.fileIds.length > 0,
      );
      if (lacks) notReady.add(linkId);
      else notReady.delete(linkId);
    }
  } catch {
    // The state of the links stays as it was known.
  }
}

/**
 * The secret of a link is wrapped for the caller, and the wrap does not open:
 * it was made for a key the caller has replaced, or its maker's key does not
 * pass the check.
 */
export class PrivateLinkAddressError extends Error {
  constructor() {
    super("The wrap of the link's secret does not open");
    this.name = "PrivateLinkAddressError";
  }
}

/** The secret of a new link could not be stored for its creator; the link was revoked. */
export class PrivateLinkNotSavedError extends Error {
  constructor() {
    super("The secret of the new link was not stored for its creator");
    this.name = "PrivateLinkNotSavedError";
  }
}

/** Opens the wrap of a link's secret the server holds for the caller. */
async function openOwnSecretWrap(
  item: TPrivateLinkItem,
  link: TFileLink,
  userId: string,
  identity: IdentityKeyPair,
): Promise<string | null> {
  const { linkSecretWrap } = link.sharedTo;
  if (!linkSecretWrap) return null;

  const own = await findOwnKey(identity);
  if (!own || own.id !== linkSecretWrap.publicKeyId) return null;

  const maker = inspectVersion2Wrap(linkSecretWrap.wrap).senderUserId;
  const senders = sameUser(maker, userId)
    ? [{ userId, publicKey: own.publicKey }]
    : (await readVerifiedMemberKeys(item, userId, [maker])).flatMap((member) =>
        member.all.map((publicKey) => ({ userId: member.userId, publicKey })),
      );

  return unwrapLinkSecret({
    wrap: linkSecretWrap.wrap,
    linkId: String(link.sharedTo.id),
    recipient: identity,
    recipientUserId: userId,
    senders,
  });
}

/**
 * The address of a link with its secret after `#`, opened from the wrap the
 * server holds for the caller, whoever of those who manage links made it.
 * Asks for the unlock first; null when it is dismissed or no wrap was made
 * for the caller. A wrap that does not open ends in PrivateLinkAddressError.
 * A manager who reads an address passes the secret on to the managers who
 * have no wrap yet.
 */
export async function readPrivateLinkAddress(
  item: TPrivateLinkItem,
  link: TFileLink,
  userId: string,
): Promise<string | null> {
  const linkId = String(link.sharedTo.id);
  const known = addresses.get(linkId);
  if (known) {
    const identity =
      SecretStorage.getCached(userId) ?? (await requireUnlock(userId));
    if (!identity) return null;
    passSecretOnce(item, link, known.slice(known.indexOf("#") + 1), userId, identity);
    return known;
  }
  if (!link.sharedTo.linkSecretWrap) return null;

  const identity = await requireUnlock(userId);
  if (!identity) return null;

  const secret = await openOwnSecretWrap(item, link, userId, identity).catch(
    () => null,
  );
  if (!secret) throw new PrivateLinkAddressError();

  const address = `${link.sharedTo.shareLink}#${secret}`;
  addresses.set(linkId, address);
  passSecretOnce(item, link, secret, userId, identity);
  return address;
}

// The managers the secret is being or was passed on to on this page, as
// `linkId:userIds`: a listing that still names them sends nothing again,
// unless the passing failed.
const passedOn = new Set<string>();

const passSecretOnce = (
  item: TPrivateLinkItem,
  link: TFileLink,
  secret: string,
  userId: string,
  identity: IdentityKeyPair,
) => {
  const lacking = link.sharedTo.managersWithoutLinkSecretWrap ?? [];
  const key = `${link.sharedTo.id}:${lacking.join(",")}`;
  if (lacking.length === 0 || passedOn.has(key)) return;
  passedOn.add(key);
  void passSecretOn(item, String(link.sharedTo.id), secret, userId, identity).then(
    (passed) => {
      // Tried again at the next listing.
      if (!passed) passedOn.delete(key);
    },
  );
};

/**
 * Wraps the secret for the managers who have none, beside what the user
 * does, with the link as the server holds it now. Resolves to false when a
 * request failed; a link gone from the server needs nothing more.
 *
 * Spec: private-rooms/encryption-core, "Wraps passed on keep the settings of a link"
 */
async function passSecretOn(
  item: TPrivateLinkItem,
  linkId: string,
  secret: string,
  userId: string,
  identity: IdentityKeyPair,
): Promise<boolean> {
  try {
    const current = (await getPrivateItemLinks(getTarget(item))).find(
      (link) => String(link.sharedTo?.id) === linkId,
    );
    if (current) await storeSecretWraps(item, current, secret, userId, identity);
    return true;
  } catch {
    return false;
  }
}

// The managers no wrap could be made for on this page, as `linkId:userId`:
// one without a key, or whose key did not pass the check, is not tried again
// at every listing.
const leftOut = new Set<string>();

/**
 * Stores the secret of a link wrapped for those who manage links and have no
 * wrap of it: the owner and the room managers the link names, the caller
 * among them. The request repeats the settings of the link, which it would
 * otherwise replace. A manager without a key, or whose key does not pass the
 * check, is left for later. A failed request rejects.
 *
 * Spec: private-rooms/encryption-core, "The secret of a link is wrapped for those who manage links"
 */
async function storeSecretWraps(
  item: TPrivateLinkItem,
  link: TFileLink,
  secret: string,
  userId: string,
  identity: IdentityKeyPair,
): Promise<TFileLink> {
  const linkId = String(link.sharedTo.id);
  const lacking = (
    link.sharedTo.managersWithoutLinkSecretWrap ?? [userId]
  ).filter((managerId) => !leftOut.has(`${linkId}:${managerId}`));
  if (lacking.length === 0) return link;

  const recipients: Array<{
    userId: string;
    publicKey: string;
    publicKeyId: string;
  }> = [];
  if (lacking.some((managerId) => sameUser(managerId, userId))) {
    const own = await findOwnKey(identity);
    if (own) {
      recipients.push({ userId, publicKey: own.publicKey, publicKeyId: own.id });
    }
  }
  const others = lacking.filter((managerId) => !sameUser(managerId, userId));
  if (others.length > 0) {
    recipients.push(...(await readVerifiedMemberKeys(item, userId, others)));
  }
  for (const managerId of lacking) {
    if (!recipients.some((r) => sameUser(r.userId, managerId))) {
      leftOut.add(`${linkId}:${managerId}`);
    }
  }
  if (recipients.length === 0) return link;

  const linkSecretWraps = [];
  for (const recipient of recipients) {
    linkSecretWraps.push({
      userId: recipient.userId,
      publicKeyId: recipient.publicKeyId,
      wrap: await wrapLinkSecret({
        secret,
        linkId,
        sender: identity,
        senderUserId: userId,
        recipientPublicKey: recipient.publicKey,
        recipientUserId: recipient.userId,
      }),
    });
  }
  return setPrivateItemLink(getTarget(item), {
    ...linkSettings(link),
    linkSecretWraps,
  });
}

/**
 * Passes the secrets of the listed links on to the managers who have no wrap
 * of them, when the caller holds a wrap and their key is unlocked already: a
 * listing asks for no unlock.
 *
 * Spec: private-rooms/encryption-core, "The secret of a link is wrapped for those who manage links"
 */
export async function shareLinkSecretsWithManagers(
  item: TPrivateLinkItem,
  links: TFileLink[],
  userId: string,
): Promise<void> {
  if (!userId || !SecretStorage.hasUnlocked(userId)) return;

  for (const link of links) {
    const lacking = link.sharedTo?.managersWithoutLinkSecretWrap ?? [];
    if (!link.sharedTo?.linkSecretWrap || lacking.length === 0) continue;
    await readPrivateLinkAddress(item, link, userId).catch(() => null);
  }
}

export type TPrivateLinkOptions = {
  password?: string;
  title?: string;
  expirationDate?: string | null;
  internal?: boolean;
  primary?: boolean;
  /** The files of a folder or a room wrapped for the link so far, of all it covers. */
  onProgress?: (processed: number, total: number) => void;
};

/**
 * Whether the user manages the external links of the items of a private room.
 * The server checks a link of a file or a folder against the room
 * (`FileSharingHelper.CanSetLinkAsync`) and reports no right with the item
 * itself, so the room answers: its owner and its room managers, outside the
 * archive.
 *
 * Nobody does while the portal forbids external links of private rooms
 * (`privateRoomLinks` of the files settings).
 *
 * Spec: private-rooms/room-membership, "No public sharing for private rooms"
 */
export const canManagePrivateLinks = (
  room: Pick<TRoom, "private" | "security" | "rootFolderType"> | null | undefined,
  portalAllowsLinks = true,
): boolean =>
  portalAllowsLinks &&
  !!room &&
  room.private === true &&
  room.security?.EditAccess === true &&
  room.rootFolderType !== FolderType.Archive;

/**
 * Whether the private room takes links to itself, which only a Custom room
 * does: a Collaboration room and a Virtual Data Room have links to their
 * files and folders only.
 *
 * Spec: private-rooms/room-membership, "External link of a private item keeps the link model of the portal"
 */
export const canManagePrivateRoomLinks = (
  room:
    | Pick<TRoom, "private" | "security" | "rootFolderType" | "roomType">
    | null
    | undefined,
  portalAllowsLinks = true,
): boolean =>
  canManagePrivateLinks(room, portalAllowsLinks) &&
  room?.roomType === RoomsType.CustomRoom;

/**
 * Whether the caller manages the links of a file or a folder of an active
 * private room, as the entry tells: the server answers its count of links
 * only to those who manage them.
 *
 * Spec: private-rooms/file-operations, "Link entries of private items are shown to those who manage links"
 */
export const managesPrivateItemLinks = (
  item: { externalLinksCount?: number | null; rootFolderType?: FolderType },
  portalAllowsLinks = true,
): boolean =>
  portalAllowsLinks &&
  item.rootFolderType !== FolderType.Archive &&
  typeof item.externalLinksCount === "number";

/**
 * Whether the links an archived private room held are shown, as not working,
 * to who managed them. An archived room reports no right to change its
 * access, so the count of links tells: the server answers it to the owner
 * and the room managers alone, in the archive as well.
 *
 * Spec: private-rooms/room-membership, "External links stop in an archived private room"
 */
export const showsArchivedPrivateRoomLinks = (
  room:
    | Pick<
        TRoom,
        "private" | "rootFolderType" | "roomType" | "externalLinksCount"
      >
    | null
    | undefined,
  portalAllowsLinks = true,
): boolean =>
  portalAllowsLinks &&
  !!room &&
  room.private === true &&
  room.rootFolderType === FolderType.Archive &&
  room.roomType === RoomsType.CustomRoom &&
  typeof room.externalLinksCount === "number";

/**
 * What a link of a private item lacks: a password, which a link to a folder
 * or a room always carries, or an end date, which stands in for the password
 * of a link to one file.
 *
 * Spec: private-rooms/room-membership, "A link without a password is limited to one file to view"
 */
export const getPrivateLinkNeed = (
  item: TPrivateLinkItem,
  { password, expirationDate }: Pick<TPrivateLinkOptions, "password" | "expirationDate">,
): "password" | "end-date" | null => {
  if (password) return null;
  if (!isFile(item)) return "password";
  return expirationDate ? null : "end-date";
};

/** The settings of a link as a change of it sends them again. */
const linkSettings = (link: TFileLink) => ({
  linkId: String(link.sharedTo.id),
  access: ShareAccessRights.ReadOnly,
  title: link.sharedTo.title,
  expirationDate: link.sharedTo.expirationDate ?? null,
  internal: link.sharedTo.internal,
  primary: link.sharedTo.primary,
});

const getTarget = (item: TPrivateLinkItem): TPrivateLinkTarget => {
  if (isRoom(item)) return { roomId: item.id };
  return isFile(item) ? { fileId: item.id } : { folderId: item.id };
};

const askBeforeLeaving = (event: BeforeUnloadEvent) => event.preventDefault();

/**
 * Creates an external link of a private item: asks for the unlock, makes the
 * key pair of the link and sends the server its public key, its sealed
 * private key and the hash of the proof. The secret and the password stay in
 * the browser; the address returned carries the secret after `#` and is the
 * only place it is kept. Resolves to null when the unlock is dismissed.
 *
 * The keys of the files the link covers are wrapped for it before the
 * address is returned; `missingFileIds` names the files that got no wrap
 * (null when they could not be listed), which the backfill covers later.
 *
 * Spec: private-rooms/room-membership, "External link of a private item keeps the link model of the portal"
 */
export async function createPrivateItemLink(
  item: TPrivateLinkItem,
  userId: string,
  options: TPrivateLinkOptions = {},
): Promise<{
  link: TFileLink;
  address: string;
  missingFileIds: number[] | null;
} | null> {
  const password = options.password || undefined;

  // A link to one file with no password and no word on its end date gets the
  // preset one; a date cleared on purpose (null) is left for the check below.
  const expirationDate =
    !password && isFile(item) && options.expirationDate === undefined
      ? new Date(
          Date.now() + PRIVATE_FILE_LINK_DAYS * 24 * 60 * 60 * 1000,
        ).toISOString()
      : options.expirationDate;

  const need = getPrivateLinkNeed(item, { password, expirationDate });
  if (need) throw new Error(`A link of a private item needs ${need}`);

  const identity = await requireUnlock(userId);
  if (!identity) return null;

  const secret = generateLinkSecret();
  const { material } = await createLinkKey(secret, password);

  // Spec: private-rooms/encryption-core, "The page asks before a new link is left without its wrapped secret"
  window.addEventListener("beforeunload", askBeforeLeaving);
  try {
    const stored = await setPrivateItemLink(getTarget(item), {
      access: ShareAccessRights.ReadOnly,
      title: options.title,
      expirationDate,
      internal: options.internal,
      primary: options.primary,
      passwordRequired: !!password,
      ...material,
    });

    const linkId = String(stored.sharedTo.id);
    const address = `${stored.sharedTo.shareLink}#${secret}`;
    addresses.set(linkId, address);
    created.set(linkId, null);

    try {
      const link = await storeSecretWraps(
        item,
        stored,
        secret,
        userId,
        identity,
      ).catch(() => null);
      // Spec: private-rooms/encryption-core, "A new link without the creator's wrap is revoked"
      if (!link?.sharedTo.linkSecretWrap) {
        addresses.delete(linkId);
        await revokePrivateItemLink(item, stored).catch(() => null);
        throw new PrivateLinkNotSavedError();
      }
      // Those who manage links can now read the address again.
      window.removeEventListener("beforeunload", askBeforeLeaving);
      const { missingFileIds } = await wrapFilesForLink(
        { id: Number(item.id), isFile: isFile(item) },
        { id: linkId, publicKey: material.linkPublicKey },
        { currentUserId: userId, identity, onProgress: options.onProgress },
      );
      if (missingFileIds === null || missingFileIds.length > 0) {
        notReady.add(linkId);
      } else {
        notReady.delete(linkId);
      }
      return { link, address, missingFileIds };
    } finally {
      readinessStep += 1;
      // A link revoked because its wrap was not stored is not settled again.
      if (created.has(linkId)) created.set(linkId, readinessStep);
    }
  } finally {
    window.removeEventListener("beforeunload", askBeforeLeaving);
  }
}

/**
 * Changes the title, the end date and the audience of a link of a private
 * item. It sends no key material and no password: the server keeps both.
 */
export const editPrivateItemLink = (item: TPrivateLinkItem, link: TFileLink) =>
  setPrivateItemLink(getTarget(item), linkSettings(link));

/** Spec: private-rooms/room-membership, "Revoking an external link" */
export const revokePrivateItemLink = async (
  item: TPrivateLinkItem,
  link: TFileLink,
) => {
  const revoked = await setPrivateItemLink(getTarget(item), {
    linkId: String(link.sharedTo.id),
    access: ShareAccessRights.None,
  });
  const linkId = String(link.sharedTo.id);
  addresses.delete(linkId);
  notReady.delete(linkId);
  created.delete(linkId);
  for (const keys of [leftOut, passedOn]) {
    keys.forEach((key) => {
      if (key.indexOf(`${linkId}:`) === 0) keys.delete(key);
    });
  }

  return revoked;
};
