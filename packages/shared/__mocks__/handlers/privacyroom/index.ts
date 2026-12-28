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

// In-memory mock of the privacyroom API surface. Each call to
// `privacyroomKeysHandlers()` closes over fresh state, so tests are isolated.
//
// SOURCE OF TRUTH (server, looked up with CodeGraph and read in the source):
//   - Controller: server/products/ASC.Files/Server/Api/PrivacyRoomController.cs
//     (PrivacyRoomControllerCommon: SetKeys, ReplaceKey, GetUserKeys,
//     GetUserKeysForRoom, GetRoomCandidateKeys, DeleteKeys)
//   - Helper:     server/products/ASC.Files/Core/Core/Entries/EncryptionKeyPairDto.cs
//     (EncryptionKeyPairDtoHelper: CreateKeyPairAsync, ReplaceKeyPairAsync,
//     GetKeyPairAsync, GetKeyPairForRoomAsync,
//     GetKeyPairForRoomCandidatesAsync, DeleteAsync)
//   - Envelope:   server/common/ASC.Api.Core/Middleware/CommonApiResponse.cs
//
// Last compared with the server at commit 5f7f6698f4 of its branch
// feature/private-rooms-organization-key.
//
// Contract tests: ./__tests__/contract.test.ts.

import { http } from "msw";

import { BASE_URL, API_PREFIX } from "../../e2e/utils";
import type { TEncryptionKeyPair } from "../../../api/privacy/types";
import type { TRecoveryKey } from "../../../api/files/types";
import {
  coverageOfPort,
  rangedQuery,
  roomsOfPort,
  validationProblem,
  recoveryWrapMakerOf,
  type RoomCoverage,
} from "../files/encryptedFiles";

/** The server's default `EncryptionKeyDto.CryptoEngineId`. */
const DEFAULT_CRYPTO_ENGINE_ID = "{DC522726-5E0E-43E5-AA02-8EA156BECBC5}";
const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";
const DEFAULT_USER_ID = "66faa6e4-f133-11ea-b126-00ffeec8b4ef"; // matches successSelf

/** SuccessApiResponse: a null response is left out of the JSON. */
const okResponse = <T>(response: T | null, statusCode = 200): Response =>
  new Response(
    JSON.stringify({
      ...(response === null ? {} : { response }),
      count: Array.isArray(response)
        ? response.length
        : response === null
          ? 0
          : 1,
      status: 0,
      statusCode,
    }),
    { status: statusCode, headers: { "Content-Type": "application/json" } },
  );

/** ErrorApiResponse, with the status ResponseWrapper maps the exception to. */
const errorResponse = (statusCode: number, message: string, type?: string): Response =>
  new Response(
    JSON.stringify({
      error: type === undefined ? { message } : { message, type },
      status: 1,
      statusCode,
    }),
    {
      status: statusCode,
      headers: { "Content-Type": "application/json" },
    },
  );

export type RequestLog = {
  method: "GET" | "POST" | "PUT" | "DELETE";
  url: string;
  body?: unknown;
};

export type PrivacyroomHandlerHandle = {
  /** Snapshot of keys currently stored on the mock server. */
  getKeys: () => TEncryptionKeyPair[];
  /** All requests observed since this handler set was installed. */
  getRequests: () => RequestLog[];
  /**
   * Makes the caller a guest, whom the server refuses every key write
   * (DemandKeyOwnerAsync); `reset` makes them a user again.
   */
  setGuest: (isGuest: boolean) => void;
  /**
   * Makes the read of the caller's key list fail with a 500. It stands for
   * any failed request; no particular server error is modelled.
   */
  setListFails: (fails: boolean) => void;
  /** Drops every key and request, back to a user who never stored a key. */
  reset: () => void;
};

export type PrivacyroomHandlersOptions = {
  /** Existing keys the server already knows about (for replace/recover flows). */
  initial?: TEncryptionKeyPair[];
  /** Auth user id to put on freshly created keys. */
  userId?: string;
  /** The caller is a guest (see `setGuest`). */
  isGuest?: boolean;
  /** The read of the key list fails (see `setListFails`). */
  listFails?: boolean;
  /** Optional handle the caller can read after interaction. */
  handle?: { current: PrivacyroomHandlerHandle | null };
};

type KeyRequestBody = {
  id?: string;
  publicKey?: string;
  privateKeyEnc?: string;
};

/** ValidateKeyPair: both halves are mandatory (ArgumentException -> 400). */
const blankHalf = (body: KeyRequestBody): string | null => {
  if (!body.publicKey?.trim()) return "The public key is not specified";
  if (!body.privateKeyEnc?.trim()) {
    return "The encrypted private key is not specified";
  }
  return null;
};

/**
 * EncryptionLoginProvider.MaxProfileLength: the stored sign-in profile holds
 * the encrypted key set, and a longer one is refused (ArgumentException ->
 * 400) before anything is stored. The mock cannot encrypt, so it measures the
 * key set's JSON; the encrypted profile is longer, so the server refuses at
 * least every set the mock refuses.
 */
const MAX_PROFILE_LENGTH = 65535;
const tooLarge = (keys: TEncryptionKeyPair[]) =>
  new TextEncoder().encode(JSON.stringify(keys)).length > MAX_PROFILE_LENGTH;
const TOO_LARGE_MESSAGE = "The encryption keys are too large to be stored";

export const privacyroomKeysHandlers = (
  port: string,
  opts: PrivacyroomHandlersOptions = {},
) => {
  const state: TEncryptionKeyPair[] = [...(opts.initial ?? [])];
  // The server keeps no record until the first save; after that an emptied
  // list is stored as "[]" and read back as an empty array.
  let hasRecord = state.length > 0;
  const requests: RequestLog[] = [];
  const userId = opts.userId ?? DEFAULT_USER_ID;
  let isGuest = !!opts.isGuest;
  let listFails = !!opts.listFails;

  if (opts.handle) {
    opts.handle.current = {
      getKeys: () => [...state],
      getRequests: () => [...requests],
      setGuest: (value) => {
        isGuest = value;
      },
      setListFails: (value) => {
        listFails = value;
      },
      reset: () => {
        state.length = 0;
        requests.length = 0;
        hasRecord = false;
        isGuest = !!opts.isGuest;
        listFails = !!opts.listFails;
      },
    };
  }

  const base = `${BASE_URL}:${port}/${API_PREFIX}/privacyroom/keys`;

  // The request DTO carries no date: the mapped EncryptionKeyDto stamps
  // DateTime.Now and the default crypto engine id on create and replace.
  const toStored = (id: string, body: KeyRequestBody): TEncryptionKeyPair => ({
    id,
    userId,
    publicKey: body.publicKey as string,
    privateKeyEnc: body.privateKeyEnc as string,
    date: new Date().toISOString(),
    cryptoEngineId: DEFAULT_CRYPTO_ENGINE_ID,
  });

  return [
    /**
     * Mirrors PrivacyRoomControllerCommon.GetUserKeys -> GetKeyPairAsync
     * (HttpGet "keys"): the caller's keys; no `response` at all for a user who
     * never stored one.
     */
    http.get(base, () => {
      requests.push({ method: "GET", url: base });
      if (listFails) return errorResponse(500, "Internal server error");
      return okResponse(hasRecord ? [...state] : null);
    }),

    /**
     * Mirrors PrivacyRoomControllerCommon.SetKeys -> CreateKeyPairAsync
     * (HttpPost "keys"): 201 with the full list; in the server's order, 403 for
     * a guest (DemandKeyOwnerAsync), 400 for a blank half, 409 for an id
     * already stored, 400 for a set too large to store (SetKeysAsync). A
     * missing id binds to Guid.Empty.
     */
    http.post(base, async ({ request }) => {
      const body = (await request.json()) as KeyRequestBody;
      requests.push({ method: "POST", url: base, body });
      if (isGuest) return errorResponse(403, "Access denied");
      const invalid = blankHalf(body);
      if (invalid) return errorResponse(400, invalid);
      const id = body.id ?? EMPTY_GUID;
      if (state.some((k) => k.id === id)) {
        return errorResponse(409, `The encryption key ${id} already exists`);
      }
      const stored = toStored(id, body);
      if (tooLarge(state.concat(stored))) {
        return errorResponse(400, TOO_LARGE_MESSAGE);
      }
      state.push(stored);
      hasRecord = true;
      return okResponse([...state], 201);
    }),

    /**
     * Mirrors PrivacyRoomControllerCommon.ReplaceKey -> ReplaceKeyPairAsync
     * (HttpPut "keys"): replaces the entry in place and answers the full list;
     * in the server's order, 403 for a guest, 400 for a blank half, 404 for
     * an id not stored, 400 for a set too large to store.
     */
    http.put(base, async ({ request }) => {
      const body = (await request.json()) as KeyRequestBody;
      requests.push({ method: "PUT", url: base, body });
      if (isGuest) return errorResponse(403, "Access denied");
      const invalid = blankHalf(body);
      if (invalid) return errorResponse(400, invalid);
      const id = body.id ?? EMPTY_GUID;
      const index = state.findIndex((k) => k.id === id);
      if (index < 0) {
        return errorResponse(404, `The encryption key ${id} is not found`);
      }
      const stored = toStored(id, body);
      const next = state.map((k, i) => (i === index ? stored : k));
      if (tooLarge(next)) return errorResponse(400, TOO_LARGE_MESSAGE);
      state[index] = stored;
      return okResponse([...state]);
    }),

    /**
     * Mirrors PrivacyRoomControllerCommon.DeleteKeys -> DeleteAsync
     * (HttpDelete "keys/{id}"): 204 with no body; 403 for a guest
     * (DemandKeyOwnerAsync), 404 for an id not stored.
     */
    http.delete(`${base}/:keyId`, ({ params }) => {
      const keyId = String(params.keyId);
      requests.push({ method: "DELETE", url: `${base}/${keyId}` });
      if (isGuest) return errorResponse(403, "Access denied");
      const index = state.findIndex((k) => k.id === keyId);
      if (index < 0) {
        return errorResponse(404, `The encryption key ${keyId} is not found`);
      }
      state.splice(index, 1);
      hasRecord = true;
      return new Response(null, { status: 204 });
    }),
  ];
};

export type PrivacyroomAccessHandlerHandle = {
  getRoomKeys: (roomId: number | string) => TEncryptionKeyPair[];
  /** Registers a private room and the keys of its directly shared members. */
  setRoomKeys: (roomId: number | string, keys: TEncryptionKeyPair[]) => void;
  /** Registers a room that exists but is not private. */
  setNonPrivateRoom: (roomId: number | string) => void;
  /** Registers a private room that lies in the archive. */
  setArchivedRoom: (roomId: number | string) => void;
  /**
   * The users who may change the room's access (its owner and managers).
   * Until a room gets this list, every member with a key in it may.
   */
  setRoomAccessManagers: (roomId: number | string, userIds: string[]) => void;
  /**
   * The stored keys of a portal user who may be invited, member or not. A
   * user with no keys registered here or as a member is absent from the
   * candidates answer, as a guest, a terminated user or somebody outside the
   * portal is.
   */
  setUserKeys: (userId: string, keys: TEncryptionKeyPair[]) => void;
  /** The working external links of a room and of the items in it. */
  setRoomLinks: (
    roomId: number | string,
    links: Array<{ id: string; publicKey: string }>,
  ) => void;
  /** Answers as another signed-in user until `reset`. */
  setCurrentUserId: (userId: string) => void;
  getRequests: () => RequestLog[];
  reset: () => void;
};

export type PrivacyroomAccessOptions = {
  roomKeys?: Record<string, TEncryptionKeyPair[]>;
  /** The caller, whose own entries keep their private half. */
  userId?: string;
  handle?: { current: PrivacyroomAccessHandlerHandle | null };
};

export const privacyroomAccessHandlers = (
  port: string,
  opts: PrivacyroomAccessOptions = {},
) => {
  const roomKeys = new Map<string, TEncryptionKeyPair[]>(
    Object.entries(opts.roomKeys ?? {}),
  );
  const nonPrivateRooms = new Set<string>();
  const archivedRooms = new Set<string>();
  const accessManagers = new Map<string, Set<string>>();
  const userKeys = new Map<string, TEncryptionKeyPair[]>();
  const roomLinks = new Map<string, Array<{ id: string; publicKey: string }>>();
  const requests: RequestLog[] = [];
  let callerId = opts.userId ?? DEFAULT_USER_ID;

  const handle: PrivacyroomAccessHandlerHandle = {
    getRoomKeys: (id) => [...(roomKeys.get(String(id)) ?? [])],
    setRoomKeys: (id, keys) => {
      roomKeys.set(String(id), [...keys]);
    },
    setNonPrivateRoom: (id) => {
      nonPrivateRooms.add(String(id));
    },
    setArchivedRoom: (id) => {
      archivedRooms.add(String(id));
    },
    setRoomAccessManagers: (id, userIds) => {
      accessManagers.set(String(id), new Set(userIds.map(String)));
    },
    setUserKeys: (userId, keys) => {
      userKeys.set(String(userId), [...keys]);
    },
    setRoomLinks: (id, links) => {
      roomLinks.set(String(id), [...links]);
    },
    setCurrentUserId: (userId) => {
      callerId = userId;
    },
    getRequests: () => [...requests],
    reset: () => {
      roomKeys.clear();
      nonPrivateRooms.clear();
      archivedRooms.clear();
      accessManagers.clear();
      userKeys.clear();
      roomLinks.clear();
      requests.length = 0;
      callerId = opts.userId ?? DEFAULT_USER_ID;
    },
  };
  if (opts.handle) opts.handle.current = handle;

  const base = `${BASE_URL}:${port}/${API_PREFIX}/privacyroom`;

  return [
    /**
     * Mirrors PrivacyRoomControllerCommon.GetUserKeysForRoom ->
     * GetKeyPairForRoomAsync (HttpGet "{roomId:int}/access"): one entry per key
     * of each directly shared member. 404 for an unknown room, 400 for a room
     * that is not private, 403 when the caller holds no entry; then
     * SanitizeAccessKeys drops entries without a public key and keeps the
     * private half only on the caller's entries. After the members comes one
     * entry per working link of the room or of an item in it
     * (EncryptionKeyMapper.ToLinkKey): `isLink`, the id of the link as `id`
     * and `userId`, its public key and no private half.
     */
    http.get(`${base}/:roomId(\\d+)/access`, ({ params, request }) => {
      const id = String(params.roomId);
      requests.push({ method: "GET", url: new URL(request.url).pathname });
      if (nonPrivateRooms.has(id)) {
        return errorResponse(400, `The room ${id} is not private`);
      }
      const keys = roomKeys.get(id);
      if (!keys) return errorResponse(404, `The room ${id} is not found`);
      if (keys.every((k) => String(k.userId) !== callerId)) {
        return errorResponse(403, "Access denied");
      }
      const sanitized = keys
        .filter((k) => !!k.publicKey?.trim())
        .map((k) => {
          if (String(k.userId) === callerId) return { ...k };
          const { privateKeyEnc: _privateKeyEnc, ...rest } = k;
          return rest;
        });
      const linkKeys = (roomLinks.get(id) ?? []).map((link) => ({
        id: link.id,
        userId: link.id,
        publicKey: link.publicKey,
        isLink: true,
      }));
      return okResponse([...sanitized, ...linkKeys]);
    }),

    /**
     * Mirrors PrivacyRoomControllerCommon.GetRoomCandidateKeys ->
     * GetKeyPairForRoomCandidatesAsync (HttpGet "{roomId:int}/access/candidates",
     * `userIds` repeated once per user): the keys of the named users, members
     * or not, for a caller who may change the room's access. In order: 404 for
     * an unknown room, 403 when the caller cannot read it, 400 for a room that
     * is not private, 403 when the caller may not change its access (a member
     * without the right, a non-member, every caller on an archived room); a
     * malformed id is 400 from model binding. A user without stored keys, a
     * guest, a terminated user or somebody outside the portal is left out, an
     * id counts once, and no entry carries `privateKeyEnc`, the caller's own
     * included. The mock has no roles, so the managers come from
     * `setRoomAccessManagers` and, without that list, every member with a key
     * in the room passes; a user is "outside the portal" when no keys were
     * registered for them.
     */
    http.get(
      `${base}/:roomId(\\d+)/access/candidates`,
      ({ params, request }) => {
        const id = String(params.roomId);
        const url = new URL(request.url);
        requests.push({ method: "GET", url: url.pathname + url.search });
        const keys = roomKeys.get(id);
        if (!keys && !nonPrivateRooms.has(id)) {
          return errorResponse(404, `The room ${id} is not found`);
        }
        const members = new Set((keys ?? []).map((k) => String(k.userId)));
        if (!members.has(callerId) && !accessManagers.get(id)?.has(callerId)) {
          return errorResponse(403, "Access denied");
        }
        if (nonPrivateRooms.has(id)) {
          return errorResponse(400, "This action is only available in a private room");
        }
        const managers = accessManagers.get(id);
        const mayInvite = managers
          ? managers.has(callerId)
          : members.has(callerId);
        if (archivedRooms.has(id) || !mayInvite) {
          return errorResponse(403, "Access denied");
        }
        const guidRe =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        const requested = url.searchParams.getAll("userIds");
        if (requested.some((userId) => !guidRe.test(userId))) {
          return errorResponse(400, "The value is not valid");
        }
        const answer: Array<Omit<TEncryptionKeyPair, "privateKeyEnc">> = [];
        for (const userId of Array.from(
          new Set(requested.map((u) => u.toLowerCase())),
        )) {
          const stored =
            userKeys.get(userId) ??
            (keys ?? []).filter((k) => String(k.userId).toLowerCase() === userId);
          for (const k of stored) {
            if (!k.publicKey?.trim()) continue;
            const { privateKeyEnc: _privateKeyEnc, ...rest } = k;
            answer.push(rest);
          }
        }
        return okResponse(answer);
      },
    ),
  ];
};

export type RecoveryKeyHandlerHandle = {
  /** The key the mock server holds; give it to `filesSettingsHandler` for the settings. */
  getRecoveryKey: () => TRecoveryKey | null;
  getRequests: () => RequestLog[];
  /** What `s:change-recovery-key` carried, in order: the id and the state only. */
  getAnnouncements: () => Array<{ id: string; state: string }>;
  /** Whether a file no room of the port serves holds a wrap for the current key; a replacement then opens a change. */
  setKeyHasWraps: (hasWraps: boolean) => void;
  /** The signed-in caller; null for a link visitor without a session. */
  setCaller: (userId: string | null) => void;
  /** The pin records stored, by user. */
  getPins: () => Record<string, string>;
  /** The users `s:change-recovery-key-pin` reached, one per stored pin record, in order. */
  getPinAnnouncements: () => string[];
  /** The key as the files settings give it to the caller, with the caller's flag. */
  getSettingsRecoveryKey: () => TRecoveryKey | null;
  /** The listed recovery administrators, the owner left out. */
  getRecoveryAdmins: () => string[];
  /** Makes a user a DocSpace admin or not; a demoted one stays stored until the list is read again. */
  setDocSpaceAdmin: (userId: string, isAdmin: boolean) => void;
  /** The users each change of the list announced `s:change-recovery-key-admins` to, in order. */
  getAdminAnnouncements: () => string[][];
  /** The key pairs a user holds now, each with the date the user's own list gives it; a user the mock was given no pairs for holds none. */
  setUserKeys: (userId: string, keys: Array<{ id: string; publicKey: string; date?: string }>) => void;
  /** Users who are not active (disabled or deleted); the recovery routes answer 404 for them, and they leave the list of recovery administrators. */
  setInactiveUsers: (userIds: string[]) => void;
  /** Users whose stored key set cannot be read. */
  setUnreadableKeySets: (userIds: string[]) => void;
  /** Users who stop reading their rooms, or are disabled, while a write of the recovery runs. */
  setLostDuringWrite: (userIds: string[]) => void;
  /** The private rooms app; on until set. */
  setPrivateRoomsApp: (on: boolean) => void;
  /**
   * The top-level `isRecoveryAdmin` of the files settings: true for a listed
   * active DocSpace admin while the portal has no key, else undefined.
   */
  getSettingsRecoveryAdmin: () => true | undefined;
  /** Users whose account was removed; they are not active either. */
  setRemovedUsers: (userIds: string[]) => void;
  /** Users of the guest type. */
  setGuests: (userIds: string[]) => void;
  /** Users of the user type (EmployeeType.User); every other known user is a room admin or a DocSpace admin. */
  setUsers: (userIds: string[]) => void;
  /** Ids that name groups, not users. */
  setGroups: (ids: string[]) => void;
  /** The time of the last finished check the list of the rooms carries; absent while null. */
  setVerifiedOn: (at: string | null) => void;
  /** The entries the recovery routes wrote into the history of the rooms, in order. */
  getRoomHistory: () => Array<{ roomId: number; action: string; userId: string; by: string }>;
  /** The emails the recovery routes sent, in order, each naming the room by its link. */
  getEmails: () => Array<{ to: string; roomId: number; roomLink: string }>;
  /** Blocks or unblocks the password attempts of a user. */
  setPasswordBlocked: (userId: string, blocked: boolean) => void;
  /** Moves the date of the deletion of a disabled key; a date in the past refuses its enabling. */
  setDeletesOn: (at: string) => void;
  /** The audit events of the recovery routes, in order. */
  getAudit: () => Array<{ action: string; userId: string; roomId: number; fileIds: number[] }>;
  reset: () => void;
};

export type RecoveryKeyHandlersOptions = {
  /** The caller owns the portal; true when left out. */
  isOwner?: boolean;
  /** A SaaS portal, where the key does not exist. */
  isSaas?: boolean;
  /** The end-to-end encrypted rooms app is turned off. */
  isAppOff?: boolean;
  /** A key the portal already has. */
  existing?: TRecoveryKey;
  /** The keys the portal had before, oldest first, with no entry of their own left. */
  formerKeyIds?: string[];
  /** The signed-in caller, whose pin record the pin routes keep; "user" when left out. */
  userId?: string;
  /** The portal owner; the first caller when left out, and nobody when `isOwner` is false. */
  ownerId?: string;
  /** The active DocSpace admins of the portal, the owner left out. */
  docSpaceAdmins?: string[];
  /** The recovery administrators the owner listed before. */
  recoveryAdmins?: string[];
  /** The owner's password hashed as for the sign-in; `RECOVERY_KEY_OWNER_PASSWORD_HASH` when left out. */
  ownerPasswordHash?: string;
  /** The password hash of any other user, `recoveryPasswordHashOf(userId)` when left out. */
  passwordHashes?: Record<string, string>;
  handle?: { current: RecoveryKeyHandlerHandle | null };
};

export const RECOVERY_KEY_OWNER_PASSWORD_HASH = "owner-password-hash";
/** The `error.type` of a wrong password (RecoveryKeyPasswordRefusedException). */
export const PASSWORD_REFUSED_TYPE = "ASC.Files.Core.Helpers.RecoveryKeyPasswordRefusedException";
/** The `error.type` of blocked password attempts (RecoveryKeyPasswordBlockedException). */
export const PASSWORD_BLOCKED_TYPE = "ASC.Files.Core.Helpers.RecoveryKeyPasswordBlockedException";
/** The password hash of a user who is not the owner, unless `passwordHashes` names another. */
export const recoveryPasswordHashOf = (userId: string) => `password-hash-${userId.toLowerCase()}`;
/** The most recovery administrators the list holds besides the owner. */
export const RECOVERY_ADMINS_LIMIT = 4;

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * RecoveryKeyManager._smallOrderPoints as 32 little-endian bytes, the top bit
 * cleared: 0, 1, p - 1, the two points of order 8, and p and p + 1, which
 * reduce to 0 and 1.
 */
const SMALL_ORDER_POINTS = [
  "0000000000000000000000000000000000000000000000000000000000000000",
  "0100000000000000000000000000000000000000000000000000000000000000",
  "ecffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f",
  "e0eb7a7c3b41b8ae1656e3faf19fc46ada098deb9c32b1fd866205165f49b800",
  "5f9c95bca3508c24b1d0b1559c83ef5b04445cc4581c8e86d8224eddd09f1157",
  "edffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f",
  "eeffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f",
];

/**
 * RecoveryKeyManager.IsCanonicalBase64Of and GivesUsableExchange: exactly 32
 * bytes, encoded back to the same text, and no point of small order.
 */
/** RecoveryKeyManager.TryDecodeCanonicalBase64: the bytes of a value that encodes back to itself, else null. */
const canonicalBytes = (value: unknown, min: number, max: number) => {
  if (typeof value !== "string" || value === "") return null;
  let bytes: string;
  try {
    bytes = atob(value);
  } catch {
    return null;
  }
  return bytes.length >= min && bytes.length <= max && btoa(bytes) === value
    ? bytes
    : null;
};

/** RecoveryKeyManager.PinMaxSize. */
const PIN_MAX_SIZE = 1024;

const isCanonicalPublicKey = (value: unknown) => {
  const bytes = canonicalBytes(value, 32, 32);
  if (bytes === null) return false;
  let hex = "";
  for (let i = 0; i < 32; i += 1) {
    const byte = bytes.charCodeAt(i) & (i === 31 ? 0x7f : 0xff);
    hex += (byte < 16 ? "0" : "") + byte.toString(16);
  }
  return SMALL_ORDER_POINTS.indexOf(hex) === -1;
};

/**
 * Mirrors PrivacyRoomControllerCommon.CreateRecoveryKey ->
 * RecoveryKeyManager.CreateAsync (HttpPost "recoveryKey", operationId
 * createRecoveryKey, ../server at bba0618c8a and 7c8d86f53c): in the server's
 * order, 403 "Access denied" on SaaS and for anybody but the portal owner and
 * an active administrator on the stored list (DemandManagerAsync, a
 * SecurityException), 400 for a public key that is not canonical base64 of 32
 * bytes or is a point of small order (ArgumentException), 400 for a missing or
 * empty `passwordHash`, 403 for blocked attempts and 403 "The password is
 * wrong" for another hash than the caller's own (`ownerPasswordHash`,
 * `passwordHashes`, `setPasswordBlocked`), 409 while the portal
 * has a key (CustomHttpException); otherwise 201 with RecoveryKeyDto { id, publicKey, state: "active" }
 * and an id the server issues.
 */
export const recoveryKeyHandlers = (
  port: string,
  opts: RecoveryKeyHandlersOptions = {},
) => {
  let key: TRecoveryKey | null = opts.existing ?? null;
  let keyHasWraps = false;
  // RecoveryKeySettings.FormerKeys, oldest first, the deleted keys included.
  const seededFormerKeys = () =>
    (opts.formerKeyIds ?? []).map((id) => ({
      id,
      publicKey: "",
      changedOn: new Date(0).toISOString(),
      phraseMayBeKnown: false,
    }));
  const formerKeys: Array<{ id: string; publicKey: string; changedOn: string; phraseMayBeKnown: boolean }> =
    seededFormerKeys();
  let formerHasWraps = false;
  let caller: string | null = opts.userId ?? "user";
  const pins = new Map<string, string>();
  const pinAnnouncements: string[] = [];
  const requests: RequestLog[] = [];
  const announcements: Array<{ id: string; state: string }> = [];
  const ownerId =
    opts.isOwner === false ? null : (opts.ownerId ?? opts.userId ?? "user");
  const docSpaceAdmins = new Set<string>();
  const recoveryAdmins: string[] = [];
  const resetAdmins = () => {
    docSpaceAdmins.clear();
    for (const id of opts.docSpaceAdmins ?? []) docSpaceAdmins.add(id.toLowerCase());
    recoveryAdmins.length = 0;
    for (const id of opts.recoveryAdmins ?? []) recoveryAdmins.push(id.toLowerCase());
  };
  resetAdmins();
  const userKeys = new Map<string, Array<{ id: string; publicKey: string; date?: string }>>();
  const inactiveUsers = new Set<string>();
  const unreadableKeySets = new Set<string>();
  const lostDuringWrite = new Set<string>();
  let privateRoomsApp = true;
  const audit: Array<{ action: string; userId: string; roomId: number; fileIds: number[] }> = [];
  const resetUsers = () => {
    userKeys.clear();
    inactiveUsers.clear();
    unreadableKeySets.clear();
    lostDuringWrite.clear();
    privateRoomsApp = true;
    audit.length = 0;
  };
  const isPortalOwner = () =>
    caller !== null && ownerId !== null && caller.toLowerCase() === ownerId.toLowerCase();
  const adminAnnouncements: string[][] = [];
  // RecoveryKeyManager.AnnounceAdminsAsync (../server at 644128ad00): the owner and the former list, each id once.
  const announceAdmins = (ids: string[]) => {
    const all = [(ownerId ?? EMPTY_GUID).toLowerCase(), ...ids];
    adminAnnouncements.push(all.filter((id, i) => all.indexOf(id) === i));
  };
  // RecoveryKeyManager.ActiveAdminsAsync and RecoveryAdmins.Current (../server at 7977c80764).
  const isActiveAdmin = (id: string) => docSpaceAdmins.has(id) && !inactiveUsers.has(id);
  const currentAdmins = () => recoveryAdmins.filter(isActiveAdmin);
  const isRecoveryAdmin = () =>
    isPortalOwner() ||
    (caller !== null && currentAdmins().indexOf(caller.toLowerCase()) !== -1);
  const blockedPasswords = new Set<string>();
  const removedUsers = new Set<string>();
  const guests = new Set<string>();
  const plainUsers = new Set<string>();
  const groups = new Set<string>();
  let verifiedOn: string | null = null;
  const roomHistory: Array<{ roomId: number; action: string; userId: string; by: string }> = [];
  const emails: Array<{ to: string; roomId: number; roomLink: string }> = [];
  const resetSuccession = () => {
    removedUsers.clear();
    guests.clear();
    plainUsers.clear();
    groups.clear();
    verifiedOn = null;
    roomHistory.length = 0;
    emails.length = 0;
  };
  const isActiveUser = (id: string) =>
    !inactiveUsers.has(id.toLowerCase()) && !removedUsers.has(id.toLowerCase());
  const passwordHashOf = (userId: string) => {
    const id = userId.toLowerCase();
    if (ownerId !== null && id === ownerId.toLowerCase()) {
      return opts.ownerPasswordHash ?? RECOVERY_KEY_OWNER_PASSWORD_HASH;
    }
    const named = Object.keys(opts.passwordHashes ?? {}).find((k) => k.toLowerCase() === id);
    return named ? opts.passwordHashes![named] : recoveryPasswordHashOf(id);
  };
  const adminsDto = () => ({
    ownerId: ownerId ?? EMPTY_GUID,
    userIds: currentAdmins(),
  });
  if (opts.handle) {
    opts.handle.current = {
      getRecoveryKey: () => key,
      getRequests: () => requests.slice(),
      getAnnouncements: () => announcements.slice(),
      setKeyHasWraps: (hasWraps) => {
        keyHasWraps = hasWraps;
      },
      setCaller: (userId) => {
        caller = userId;
      },
      getPinAnnouncements: () => pinAnnouncements.slice(),
      getSettingsRecoveryKey: () => key && (isRecoveryAdmin() ? adminsAnswer(key) : publicAnswer(key)),
      getRecoveryAdmins: () => recoveryAdmins.slice(),
      setDocSpaceAdmin: (userId, isAdmin) => {
        const id = userId.toLowerCase();
        if (isAdmin) {
          docSpaceAdmins.add(id);
          return;
        }
        docSpaceAdmins.delete(id);
      },
      getAdminAnnouncements: () => adminAnnouncements.map((ids) => ids.slice()),
      setUserKeys: (userId, keys) => {
        userKeys.set(userId.toLowerCase(), keys.slice());
      },
      setInactiveUsers: (userIds) => {
        inactiveUsers.clear();
        for (const id of userIds) inactiveUsers.add(id.toLowerCase());
        // PrivateRoomAccountHelper -> RecoveryKeyManager.DropAdminAsync (../server at 644128ad00).
        const former = recoveryAdmins.slice();
        const kept = former.filter((id) => !inactiveUsers.has(id));
        recoveryAdmins.length = 0;
        recoveryAdmins.push(...kept);
        if (kept.length !== former.length) announceAdmins(former);
      },
      setUnreadableKeySets: (userIds) => {
        unreadableKeySets.clear();
        for (const id of userIds) unreadableKeySets.add(id.toLowerCase());
      },
      setLostDuringWrite: (userIds) => {
        lostDuringWrite.clear();
        for (const id of userIds) lostDuringWrite.add(id.toLowerCase());
      },
      setPrivateRoomsApp: (on) => {
        privateRoomsApp = on;
      },
      getSettingsRecoveryAdmin: () =>
        !key && !isPortalOwner() && isRecoveryAdmin() ? true : undefined,
      setRemovedUsers: (userIds) => {
        removedUsers.clear();
        for (const id of userIds) removedUsers.add(id.toLowerCase());
      },
      setGuests: (userIds) => {
        guests.clear();
        for (const id of userIds) guests.add(id.toLowerCase());
      },
      setUsers: (userIds) => {
        plainUsers.clear();
        for (const id of userIds) plainUsers.add(id.toLowerCase());
      },
      setGroups: (ids) => {
        groups.clear();
        for (const id of ids) groups.add(id.toLowerCase());
      },
      setVerifiedOn: (at) => {
        verifiedOn = at;
      },
      getRoomHistory: () => roomHistory.map((entry) => ({ ...entry })),
      getEmails: () => emails.map((email) => ({ ...email })),
      setPasswordBlocked: (userId, blocked) => {
        if (blocked) blockedPasswords.add(userId.toLowerCase());
        else blockedPasswords.delete(userId.toLowerCase());
      },
      setDeletesOn: (at) => {
        if (key) key = { ...key, deletesOn: at };
      },
      getAudit: () => audit.map((event) => ({ ...event, fileIds: event.fileIds.slice() })),
      getPins: () => {
        const stored: Record<string, string> = {};
        pins.forEach((value, userId) => {
          stored[userId] = value;
        });
        return stored;
      },
      reset: () => {
        key = opts.existing ?? null;
        keyHasWraps = false;
        formerKeys.splice(0, formerKeys.length, ...seededFormerKeys());
        formerHasWraps = false;
        caller = opts.userId ?? "user";
        pins.clear();
        pinAnnouncements.length = 0;
        requests.length = 0;
        announcements.length = 0;
        resetAdmins();
        resetUsers();
        blockedPasswords.clear();
        resetSuccession();
        adminAnnouncements.length = 0;
      },
    };
  }
  const readBody = async (request: Request) => {
    const text = await request.text();
    return (text ? JSON.parse(text) : null) as {
      id?: unknown;
      publicKey?: unknown;
      passwordHash?: unknown;
      phraseMayBeKnown?: unknown;
    } | null;
  };
  // The caller's own password (RecoveryKeyManager.DemandPasswordAsync, ../server at 7c8d86f53c,
  // d7a0a5623f and 80684e659d): blocked attempts
  // first, then a wrong hash, each a 403 with its own error type; the messages are the server's.
  const passwordRefusal = (body: { passwordHash?: unknown } | null) => {
    if (typeof body?.passwordHash !== "string" || !body.passwordHash) {
      return errorResponse(
        400,
        "Value does not fall within the expected range. (Parameter 'passwordHash')",
      );
    }
    if (caller !== null && blockedPasswords.has(caller.toLowerCase())) {
      return errorResponse(403, "Too many attempts with a wrong password", PASSWORD_BLOCKED_TYPE);
    }
    if (caller === null || body.passwordHash !== passwordHashOf(caller)) {
      return errorResponse(403, "The password is wrong", PASSWORD_REFUSED_TYPE);
    }
    return null;
  };
  const issue = (publicKey: string) => {
    key = { id: crypto.randomUUID(), publicKey, state: "active", createdOn: new Date().toISOString() };
    // RecoveryKeyManager.SaveNewAsync (../server at 571a4e579c): a new key has no time of a check.
    verifiedOn = null;
    announcements.push({ id: key.id, state: key.state });
    return key;
  };
  /** RecoveryKeyDeletionDelay in seconds, the default of files:recoveryKey:deletionDelay (../server at b7228531ca). */
  const DELETION_DELAY = 7 * 24 * 60 * 60;
  /** RecoveryKeyManager.GetOpenChangeAsync (../server at 734a416413): the key replaced last while a file has a wrap for it. */
  const openChange = () => {
    const former = formerKeys[formerKeys.length - 1];
    if (!former) return null;
    const hasWraps =
      formerHasWraps || roomsOfPort(port).some((room) => room.recoveryEntries(former.id).length > 0);
    return hasWraps ? former : null;
  };
  /** RecoveryKeyManager.FormerIdOf (../server at 45b6664005): the key replaced last, with or without wraps. */
  const lastFormerId = () => formerKeys[formerKeys.length - 1]?.id;
  /** RecoveryKeyManager.FormerSendersOf and SenderTextOf (../server at ed58f1667d): bytes 1 to 15 of the id of every former key, in base64. */
  const formerSenders = () =>
    formerKeys.map(({ id }) =>
      btoa(
        id
          .replace(/-/g, "")
          .match(/../g)!
          .slice(1)
          .map((byte) => String.fromCharCode(Number.parseInt(byte, 16)))
          .join(""),
      ),
    );
  // RecoveryKeyMapper.MapKeyAsync (../server at 734a416413): the first for anybody, the second for a recovery administrator.
  const formerKeysOfAnswer = () =>
    formerKeys.length > 0
      ? { formerKeys: formerKeys.map(({ id, phraseMayBeKnown }) => ({ id, phraseMayBeKnown })) }
      : {};
  const publicAnswer = (k: TRecoveryKey): TRecoveryKey => ({
    id: k.id,
    publicKey: k.publicKey,
    state: k.state,
    ...(k.createdOn ? { createdOn: k.createdOn } : {}),
    ...formerKeysOfAnswer(),
  });
  /** RecoveryKeyMapper.MapKeyWithoutChange (../server at 4de99bbe6c): the answer of the creation, the disabling and the enabling. */
  const answerWithoutChange = (k: TRecoveryKey): TRecoveryKey => {
    const { formerKey: _change, ...rest } = adminsAnswer(k);
    return rest;
  };
  const adminsAnswer = (k: TRecoveryKey): TRecoveryKey => {
    const former = openChange();
    return {
      ...k,
      ...formerKeysOfAnswer(),
      ...(former
        ? { formerKey: { id: former.id, publicKey: former.publicKey, changedOn: former.changedOn } }
        : {}),
      isRecoveryAdmin: true,
      deletionDelay: DELETION_DELAY,
    };
  };

  const url = `${BASE_URL}:${port}/${API_PREFIX}/privacyroom/recoveryKey`;

  /**
   * RecoveryKeyManager.DemandRecoveryAsync (../server at 2117c805ce), the
   * checks the routes under `recoveryKey/users` share: 403 on SaaS and for a
   * caller who is no recovery administrator, then 404 with the private rooms
   * app off, without an active key and for a user who is not active. A user
   * the portal does not know is 404 on the server; the mock knows no such
   * user. Null when they pass.
   */
  const usersRefusal = (userId: string) => {
    if (opts.isSaas || !isRecoveryAdmin()) {
      return errorResponse(403, "Access denied");
    }
    if (!privateRoomsApp) return errorResponse(404, "The private rooms app is off");
    if (key?.state !== "active") {
      return errorResponse(404, "The portal has no recovery key");
    }
    if (inactiveUsers.has(userId.toLowerCase())) {
      return errorResponse(404, "The user is not found");
    }
    return null;
  };
  const keyIdsOf = (userId: string) =>
    (userKeys.get(userId.toLowerCase()) ?? []).map((pair) => pair.id);
  /**
   * RecoveryKeyManager.ReadKeySetAsync and HeldKeyIdsAsync (../server at
   * 4de99bbe6c), which the routes under `recoveryKey/users` ask after their
   * other refusals: 409 for a key set that cannot be read, and on the wraps
   * and the write (`mustHold`) also for a user who holds no key pair.
   */
  const keySetRefusal = (userId: string, mustHold = false) => {
    if (unreadableKeySets.has(userId.toLowerCase())) {
      return errorResponse(409, "The key set of the user cannot be read");
    }
    return mustHold && keyIdsOf(userId).length === 0
      ? errorResponse(409, "The user holds no readable key pair")
      : null;
  };
  /**
   * The room checks of DemandRecoveryAsync with a room, which the files, the
   * wraps and the write share:
   * 404 for a room the port does not serve, 400 for one that is not private,
   * 403 for one the user cannot read. An archived room is served like any
   * other (../server at b144fe88a8).
   */
  const roomOf = (userId: string, roomId: number) => {
    const room = roomsOfPort(port).find((r) => r.roomId === roomId);
    if (!room) return { refusal: errorResponse(404, "The room is not found") };
    const recovery = room.recovery(userId, keyIdsOf(userId), key!.id, formerSenders());
    if (!recovery.isPrivate) {
      return { refusal: errorResponse(400, "The room is not a private room") };
    }
    if (!recovery.readable) {
      return { refusal: errorResponse(403, "Access denied") };
    }
    return { room, recovery };
  };
  const usersUrl = `${url}/users/:userId`;

  /**
   * SessionOnlyAttribute (../server at 1f5a560598, an authorization filter on
   * every route under `recoveryKey` but `pin`): a request whose
   * `Authorization` is a `Bearer` value, which is how an API key or an OAuth
   * token comes (the client of an OAuth frame sends one, axiosClient), gets
   * 403 with an empty body before the model binding and every other check,
   * while a browser session sends its `asc_auth_key` cookie value there and
   * passes on. A request without a sign-in (401) is not modelled here.
   */
  const sessionOnly = ({ request }: { request: Request }) =>
    /^Bearer\s/i.test(request.headers.get("authorization") ?? "") &&
    !new URL(request.url).pathname.endsWith("/recoveryKey/pin")
      ? new Response(null, { status: 403 })
      : undefined;

  /**
   * RecoveryKeyManager.DemandRecoveryKeyAsync (../server at 571a4e579c), the
   * key checks of the routes of the rooms and of the check: 403 on SaaS, 403
   * for a caller who is neither the owner nor an active administrator on the
   * stored list, 404 with the app off, 404 without an active key. Null when
   * they pass.
   */
  const successionRefusal = () => {
    if (opts.isSaas) return errorResponse(403, "Access denied");
    if (!isRecoveryAdmin()) return errorResponse(403, "Access denied");
    if (!privateRoomsApp || opts.isAppOff) {
      return errorResponse(404, "The end-to-end encrypted rooms app is turned off");
    }
    if (key?.state !== "active") return errorResponse(404, "The portal has no active recovery key");
    return null;
  };
  /**
   * 404 for a room the port does not serve, 400 for one that is not private, 403 for an archived one unless
   * `allowArchived` (RecoveryKeyManager.DemandRecoveryRoomAsync, ../server at b144fe88a8): only the addition of a member
   * does not allow it.
   */
  const successionRoom = (roomId: number, allowArchived = false) => {
    const room = roomsOfPort(port).find((r) => r.roomId === roomId);
    const coverage = room?.coverage(key!.id);
    if (!room) return { refusal: errorResponse(404, "The room is not found") };
    if (!coverage) return { refusal: errorResponse(400, "The room is not a private room") };
    if (coverage.archived && !allowArchived) return { refusal: errorResponse(403, "The room is archived") };
    return { room, coverage };
  };
  const isCurrent = (keyId: string | null | undefined) =>
    !keyId || keyId.toLowerCase() === key!.id.toLowerCase();
  /**
   * RecoveryKeyManager.ServedKeyAsync (../server at 45b6664005): a read names the current key, or the former one while
   * the change is open; 404 for any other.
   */
  const servedRefusal = (keyId: string | null | undefined) =>
    isCurrent(keyId) || openChange()?.id.toLowerCase() === keyId!.toLowerCase()
      ? null
      : errorResponse(404, "The key has no wraps to read");
  /** The entries of the served key; those of the former one only of files without an entry for the current key. */
  const servedEntries = (room: ReturnType<typeof roomsOfPort>[number], keyId: string | null | undefined) => {
    const current = room.recoveryEntries(key!.id);
    if (isCurrent(keyId)) return current;
    const covered = new Set(current.map((entry) => entry.fileId));
    return room.recoveryEntries(keyId!).filter((entry) => !covered.has(entry.fileId));
  };
  const roomLinkOf = (roomId: number) => `${BASE_URL}:${port}/rooms/shared/filter?folder=${roomId}`;
  /**
   * The roles an editing room offers a user (FileSecurity.AvailableRoomAccesses: Read, RoomManager, Editing,
   * ContentCreator), less RoomManager for the user type (AvailableUserAccesses).
   * shortcut: every private room of the mock is an editing room; model the room type when a test needs another.
   */
  const offeredRoles = (userId: string) =>
    plainUsers.has(userId.toLowerCase()) ? [2, 10, 11] : [2, 9, 10, 11];
  const ROOM_MANAGER = 9;
  const CONTENT_CREATOR = 11;
  const NO_KEY_TYPE = "ASC.Web.Studio.Core.EncryptionKeyNotSetException";
  /** The different ids of a list of integers, first occurrence first; null for no list, a non-integer or more than `limit`. */
  const fileIdsOf = (value: unknown, limit: number) => {
    if (!Array.isArray(value) || value.some((id) => !Number.isInteger(id))) return null;
    const ids = Array.from(new Set(value as number[]));
    return ids.length > limit ? null : ids;
  };

  const successionRoomHandlers = () => [
    /**
     * Mirrors PrivacyRoomController.GetRecoveryKeyRooms (HttpGet
     * "recoveryKey/rooms", RecoveryKeyRoomsDto ->
     * RecoveryKeyManager.GetRecoveryKeyRoomsAsync, ../server at f94846cde3,
     * 571a4e579c, 5d96086d61 and 3406977ff9): `afterRoomId` from 0 and `count` from 1 to 100 (100
     * when left out), else 400 from the model validation; then the key
     * checks; otherwise the private rooms on the port after
     * `afterRoomId`, ascending by id, with `total` of every private room,
     * `hasMore`, `verifiedOn` and `readOn`, the server's time before the
     * page is read, once at the top. No member, file or entry.
     */
    http.get(`${url}/rooms`, ({ request }) => {
      const query = new URL(request.url).searchParams;
      requests.push({ method: "GET", url: `${url}/rooms?${query}` });
      const after = query.has("afterRoomId") ? Number(query.get("afterRoomId")) : 0;
      const count = query.has("count") ? Number(query.get("count")) : 100;
      if (!Number.isInteger(after) || after < 0 || !Number.isInteger(count) || count < 1 || count > 100) {
        return errorResponse(400, "The value is out of range");
      }
      const refused = successionRefusal();
      if (refused) return refused;
      const readOn = new Date().toISOString();
      const all = roomsOfPort(port)
        .map((room) => room.coverage(key!.id, verifiedOn, lastFormerId()))
        .filter((room): room is RoomCoverage => room !== null)
        .sort((a, b) => a.roomId - b.roomId);
      const next = all.filter((room) => room.roomId > after);
      return okResponse({
        total: all.length,
        hasMore: next.length > count,
        ...(verifiedOn ? { verifiedOn } : {}),
        readOn,
        rooms: next.slice(0, count).map((room) => ({
          roomId: room.roomId,
          title: room.title,
          ownerId: room.ownerId,
          ownerDisabled: inactiveUsers.has(room.ownerId.toLowerCase()),
          ownerRemoved: removedUsers.has(room.ownerId.toLowerCase()),
          archived: room.archived,
          totalFiles: room.totalFiles,
          uncoveredFiles: room.uncoveredFiles,
          uncheckedFiles: room.uncheckedFiles,
          formerKeyFiles: room.formerKeyFiles,
        })),
      });
    }),

    /**
     * Mirrors PrivacyRoomController.AddRecoveryRoomMember (HttpPut
     * "recoveryKey/rooms/{roomId}/members", RecoveryRoomMemberDto, shape at
     * FileStorageService.AddRecoveryRoomMemberAsync, ../server at 68a111ee83
     * and 7334b44752), in the server's order: the key checks; the room (404,
     * 400, 403 archived); 400 for an id that names no active user or names a
     * group; 422 for a guest; 400 for a role the room does not offer the
     * user's type, the owner's among them; 409 for the owner or a member;
     * 403 for a user without a personal key, with the type of a missing key
     * (refused by the write of the role). Otherwise the user is a
     * member with the role and the pairs they hold, the history of the room
     * gets an entry, the acting owner gets an email naming the room by its
     * link unless the caller is that owner, and the audit trail an event. No
     * file key is given.
     */
    http.put(`${url}/rooms/:roomId(\\d+)/members`, async ({ request, params }) => {
      const roomId = Number(params.roomId);
      const body = (await request.json().catch(() => null)) as
        | { userId?: unknown; access?: unknown }
        | null;
      requests.push({ method: "PUT", url: `${url}/rooms/${roomId}/members`, body });
      const refused = successionRefusal();
      if (refused) return refused;
      const found = successionRoom(roomId);
      if (found.refusal) return found.refusal;
      const { room, coverage } = found;
      const userId = typeof body?.userId === "string" ? body.userId : "";
      if (!GUID.test(userId) || groups.has(userId.toLowerCase()) || !isActiveUser(userId)) {
        return errorResponse(400, "The user is not an active user");
      }
      if (guests.has(userId.toLowerCase())) return errorResponse(422, "A guest cannot be added");
      const access = Number(body?.access);
      if (offeredRoles(userId).indexOf(access) === -1) {
        return errorResponse(400, "The room does not offer this role");
      }
      if (
        coverage.ownerId.toLowerCase() === userId.toLowerCase() ||
        room.members().some((m) => m.userId.toLowerCase() === userId.toLowerCase())
      ) {
        return errorResponse(409, "The user is the owner of the room or already has a role in it");
      }
      const pairs = userKeys.get(userId.toLowerCase()) ?? [];
      if (pairs.length === 0) {
        return errorResponse(403, "The user does not have an encryption key", NO_KEY_TYPE);
      }
      room.addMember(userId, access, pairs);
      roomHistory.push({ roomId, action: "RoomUserAddedByOrganization", userId, by: caller ?? "" });
      if (isActiveUser(coverage.ownerId) && coverage.ownerId.toLowerCase() !== (caller ?? "").toLowerCase()) {
        emails.push({ to: coverage.ownerId, roomId, roomLink: roomLinkOf(roomId) });
      }
      audit.push({ action: "RoomUserAddedByOrganization", userId, roomId, fileIds: [] });
      return okResponse({ roomId, userId, access });
    }),

    /**
     * Mirrors PrivacyRoomController.SetRecoveryRoomOwner (HttpPut
     * "recoveryKey/rooms/{roomId}/owner", RecoveryRoomOwnerDto, shape at
     * FileStorageService.AssignRecoveryRoomOwnerAsync, ../server at
     * a522610f57), in the server's order: the key checks; the room (404,
     * 400; an archived room is served); 400 for a user with no role in the room or no active account; 403 without an
     * error type for a guest or a user of the user type (`setGuests`,
     * `setUsers`), whatever their role in the room; 403 with the type of a
     * missing key for a member without a personal key; 409 when the member
     * lacks the entry, under a pair they hold now, of a file that has an
     * entry for the recovery key or for its former key (../server at
     * 5f0d70af0b). Otherwise the member owns the room, the
     * history gets RoomChangeOwner (ChangeOwnerAsync) and the audit trail
     * RecoveryKeyRoomOwnerAssigned.
     * The room may have an active owner, who stays in it as a room manager,
     * or as a content creator when they are of the user type (../server at
     * 4b1f1e1a55), and gets an email unless that is the caller; the present
     * owner named again is 200 and changes nothing (../server at 69b55f9ef7).
     */
    http.put(`${url}/rooms/:roomId(\\d+)/owner`, async ({ request, params }) => {
      const roomId = Number(params.roomId);
      const body = (await request.json().catch(() => null)) as { userId?: unknown } | null;
      requests.push({ method: "PUT", url: `${url}/rooms/${roomId}/owner`, body });
      const refused = successionRefusal();
      if (refused) return refused;
      const found = successionRoom(roomId, true);
      if (found.refusal) return found.refusal;
      const { room, coverage } = found;
      const userId = typeof body?.userId === "string" ? body.userId : "";
      const formerOwner = coverage.ownerId;
      if (isActiveUser(formerOwner) && formerOwner.toLowerCase() === userId.toLowerCase()) {
        return okResponse({ roomId, ownerId: formerOwner });
      }
      const member = room
        .members()
        .find((m) => m.userId.toLowerCase() === userId.toLowerCase());
      if (!member || !isActiveUser(userId)) {
        return errorResponse(400, "The user has no role in the room");
      }
      if (guests.has(userId.toLowerCase()) || plainUsers.has(userId.toLowerCase())) {
        return errorResponse(403, "The owner cannot be changed");
      }
      if (keyIdsOf(userId).length === 0) {
        return errorResponse(403, "The user does not have an encryption key", NO_KEY_TYPE);
      }
      // HasRecoverableFilesAsync (../server at 5f0d70af0b) counts an entry a former key issued as held, and asks for the
      // files with a wrap for the former key too.
      const lacks = (recoveryKeyId?: string) =>
        !!recoveryKeyId &&
        room
          .recovery(userId, keyIdsOf(userId), recoveryKeyId)
          .files.some((file) => file.wrap !== null);
      if (lacks(key!.id) || lacks(lastFormerId())) {
        return errorResponse(409, "The user lacks the keys of files of the room");
      }
      room.setOwner(userId);
      if (isActiveUser(formerOwner)) {
        const isListed = room.members().some((m) => m.userId.toLowerCase() === formerOwner.toLowerCase());
        const pairs = userKeys.get(formerOwner.toLowerCase()) ?? [];
        const role = plainUsers.has(formerOwner.toLowerCase()) ? CONTENT_CREATOR : ROOM_MANAGER;
        room.addMember(formerOwner, role, isListed ? [] : pairs);
        if (formerOwner.toLowerCase() !== (caller ?? "").toLowerCase()) {
          emails.push({ to: formerOwner, roomId, roomLink: roomLinkOf(roomId) });
        }
      }
      roomHistory.push({ roomId, action: "RoomChangeOwner", userId, by: caller ?? "" });
      audit.push({ action: "RecoveryKeyRoomOwnerAssigned", userId, roomId, fileIds: [] });
      return okResponse({ roomId, ownerId: userId });
    }),

    /**
     * Mirrors PrivacyRoomController.GetRecoveryKeyRoomWraps (HttpGet
     * "recoveryKey/rooms/{roomId}/wraps", RecoveryKeyRoomWrapsDto, shape at
     * RecoveryKeyManager.GetRoomWrapsAsync, ../server at 9671a42ea6 and
     * dc50717df0, the optional `keyId` at 45b6664005):
     * `afterFileId` from 0 and `count` from 1 to 200 (200 when left out,
     * GetRecoveryKeyRoomWrapsRequestDto.MaxCount), else 400 from the model
     * validation; the key checks and the room; then the entries stored for the served key only (servedEntries), ascending
     * by file id, after `afterFileId`, each with `makerId`, the user id at
     * bytes 38 to 53 of the wrap (EMPTY_GUID for a value that is no version
     * 3 wrap). A page that holds an entry is one audit event with the room
     * and its files, written before the answer.
     */
    http.get(`${url}/rooms/:roomId(\\d+)/wraps`, ({ request, params }) => {
      const roomId = Number(params.roomId);
      const query = new URL(request.url).searchParams;
      requests.push({ method: "GET", url: `${url}/rooms/${roomId}/wraps?${query}` });
      const after = query.has("afterFileId") ? Number(query.get("afterFileId")) : 0;
      const count = query.has("count") ? Number(query.get("count")) : 200;
      const keyId = query.get("keyId");
      if (
        !Number.isInteger(after) || after < 0 || !Number.isInteger(count) || count < 1 || count > 200 ||
        (keyId !== null && !GUID.test(keyId))
      ) {
        return errorResponse(400, "The value is out of range");
      }
      const refused = successionRefusal() ?? servedRefusal(keyId);
      if (refused) return refused;
      const found = successionRoom(roomId, true);
      if (found.refusal) return found.refusal;
      const next = servedEntries(found.room, keyId).filter((entry) => entry.fileId > after);
      const page = next.slice(0, count);
      if (page.length > 0) {
        const fileIds = page.map((entry) => entry.fileId);
        audit.push({ action: "RecoveryKeyRoomWrapsRead", userId: caller ?? "", roomId, fileIds });
      }
      return okResponse({
        wraps: page.map((entry) => ({
          ...entry,
          makerId: recoveryWrapMakerOf(entry.privateKeyEnc) ?? EMPTY_GUID,
        })),
        hasMore: next.length > count,
      });
    }),

    /**
     * Mirrors PrivacyRoomController.GetRecoveryKeyFileHeaders (HttpPost
     * "recoveryKey/rooms/{roomId}/headers" ->
     * RecoveryKeyManager.GetRoomHeadersAsync, ../server at 854ac14299): the
     * key checks and the room; 400 when `fileIds` is missing, holds an id
     * that is no integer or more than 50 different ids (MaxHeaders); then one
     * item per named file of the room that has an entry for the recovery key,
     * ascending by file id, with the first 4096 bytes (HeaderSize) of its
     * content as base64, a shorter file whole,
     * any other id left out, and one audit event with the room and those
     * files. A failure of the storage (500) is not modelled.
     */
    http.post(`${url}/rooms/:roomId(\\d+)/headers`, async ({ request, params }) => {
      const roomId = Number(params.roomId);
      const body = (await request.json().catch(() => null)) as { fileIds?: unknown; keyId?: string } | null;
      requests.push({ method: "POST", url: `${url}/rooms/${roomId}/headers`, body });
      const refused = successionRefusal() ?? servedRefusal(body?.keyId);
      if (refused) return refused;
      const found = successionRoom(roomId, true);
      if (found.refusal) return found.refusal;
      const ids = fileIdsOf(body?.fileIds, 50);
      if (!ids) return errorResponse(400, "Value does not fall within the expected range. (Parameter 'fileIds')");
      const withEntry = new Set(servedEntries(found.room, body?.keyId).map((entry) => entry.fileId));
      const given = ids.filter((id) => withEntry.has(id)).sort((a, b) => a - b);
      if (given.length > 0) {
        audit.push({ action: "RecoveryKeyHeadersRead", userId: caller ?? "", roomId, fileIds: given });
      }
      return okResponse(
        given.map((fileId) => ({
          fileId,
          header: btoa(String.fromCharCode(...Array.from(found.room.headerOf(fileId) ?? []))),
        })),
      );
    }),

    /**
     * Mirrors PrivacyRoomController.SetRecoveryKeyRoomWraps (HttpPut
     * "recoveryKey/rooms/{roomId}/wraps", RecoveryAccessWrittenDto per item ->
     * RecoveryKeyManager.SetRoomWrapsAsync, ../server at 45b6664005): the key
     * checks and the room; 400 for a missing id, then for no list, more than
     * RecoveryWriteRule.MaxItems (200) items, an empty item or a file named
     * twice; 409 for another id than that of the current key. An item is 404
     * for no encrypted file of the room or one without an entry for the key
     * replaced last, 409 for one with an entry for both keys, 400 for a value
     * that is no version 3 wrap made by the caller, 500 for a store that
     * failed. The entries of the former key stay, and a request that stores one
     * is one audit event. The socket events it sends are not modelled.
     */
    http.put(`${url}/rooms/:roomId(\\d+)/wraps`, async ({ request, params }) => {
      const roomId = Number(params.roomId);
      const body = (await request.json().catch(() => null)) as {
        id?: string;
        wraps?: Array<{ fileId: number; privateKeyEnc: string } | null>;
      } | null;
      requests.push({ method: "PUT", url: `${url}/rooms/${roomId}/wraps`, body });
      const refused = successionRefusal();
      if (refused) return refused;
      const found = successionRoom(roomId, true);
      if (found.refusal) return found.refusal;
      if (!body?.id) return errorResponse(400, "Value does not fall within the expected range. (Parameter 'keyId')");
      const wraps = body.wraps;
      const fileIds = fileIdsOf(wraps?.map((wrap) => wrap?.fileId), 200);
      if (!wraps || fileIds?.length !== wraps.length) {
        return errorResponse(400, "Value does not fall within the expected range. (Parameter 'wraps')");
      }
      if (!isCurrent(body.id)) {
        return errorResponse(409, "The id is not the id of the current recovery key");
      }
      const idsWith = (keyId: string | undefined) =>
        new Set((keyId ? found.room.recoveryEntries(keyId) : []).map((entry) => entry.fileId));
      const former = idsWith(lastFormerId());
      const covered = idsWith(key!.id);
      const answer = wraps.map((wrap) => {
        const { fileId, privateKeyEnc } = wrap!;
        const itemError = (statusCode: number, message: string) => ({ fileId, error: { statusCode, message } });
        if (!former.has(fileId)) return itemError(404, "The required file was not found");
        if (covered.has(fileId)) return itemError(409, "The file has a wrap for the current recovery key");
        if (recoveryWrapMakerOf(privateKeyEnc) !== caller?.toLowerCase()) {
          return itemError(400, "privateKeyEnc is no wrap for the recovery key made by the caller");
        }
        const outcome = found.room.storeForUser(fileId, { userId: key!.id, publicKeyId: key!.id, privateKeyEnc });
        return outcome === "stored" ? { fileId } : itemError(500, "The wrap could not be stored. Try again later.");
      });
      const stored = answer.filter((item) => !("error" in item)).map((item) => item.fileId);
      if (stored.length > 0) {
        audit.push({ action: "RecoveryKeyRoomWrapsStored", userId: caller ?? "", roomId, fileIds: stored });
      }
      return okResponse(answer);
    }),

    /**
     * Mirrors PrivacyRoomController.DeleteRecoveryKeyWraps (HttpDelete
     * "recoveryKey/rooms/{roomId}/wraps", RecoveryKeyWrapsDeletedDto, shape at
     * RecoveryKeyManager.DeleteRoomWrapsAsync, ../server at 190c03090d), in
     * the server's order: the key checks and the room, whose refusals carry
     * no error type; 400 without `id` or for the empty id, and when `fileIds`
     * is missing, holds an id that is no integer or more than 200 different ids (RecoveryKeyManager.MaxWraps),
     * and for a missing or empty `passwordHash`; 403 for blocked attempts and
     * for another hash than the caller's own, each with its own error type;
     * an empty list is answered whatever the `id`; 409 for an `id` that is not
     * the current key's; otherwise the entries of
     * the recovery key of the named files are deleted, nobody else's, the
     * files that lost one are answered ascending by id, and one audit event
     * is written when any did.
     */
    http.delete(`${url}/rooms/:roomId(\\d+)/wraps`, async ({ request, params }) => {
      const roomId = Number(params.roomId);
      const body = (await request.json().catch(() => null)) as
        | { id?: unknown; fileIds?: unknown; passwordHash?: unknown }
        | null;
      requests.push({ method: "DELETE", url: `${url}/rooms/${roomId}/wraps`, body });
      const refused = successionRefusal();
      if (refused) return refused;
      const found = successionRoom(roomId, true);
      if (found.refusal) return found.refusal;
      if (!isKeyId(body?.id)) return missingId();
      const ids = fileIdsOf(body.fileIds, 200);
      if (!ids) return errorResponse(400, "Value does not fall within the expected range. (Parameter 'fileIds')");
      const refusedPassword = passwordRefusal(body);
      if (refusedPassword) return refusedPassword;
      if (ids.length > 0 && body.id.toLowerCase() !== key!.id.toLowerCase()) {
        return errorResponse(409, "The id is not the id of the current recovery key");
      }
      const deleted = ids
        .filter((fileId) => found.room.deleteRecoveryEntry(fileId, key!.id))
        .sort((a, b) => a - b);
      if (deleted.length > 0) {
        audit.push({ action: "RecoveryKeyWrapsDeleted", userId: caller ?? "", roomId, fileIds: deleted });
      }
      return okResponse({ fileIds: deleted });
    }),

    /**
     * Mirrors PrivacyRoomController.SetRecoveryKeyVerified (HttpPut
     * "recoveryKey/verified", RecoveryKeyVerifiedDto ->
     * RecoveryKeyManager.SetVerifiedAsync, ../server at 4b1f1e1a55): the key
     * checks; 400 without `startedOn`, for one that is no date and for one
     * later than the server's time; 400 without `id` or for the empty id; 409
     * for an id that is not the current key's; otherwise `startedOn` is
     * stored with the key, with one audit event, unless the stored time is
     * the same or later, when nothing is stored or recorded; the answer, the
     * list of the rooms and the coverage summary carry the stored one until
     * the key is replaced.
     */
    http.put(`${url}/verified`, async ({ request }) => {
      const body = (await request.json().catch(() => null)) as { id?: unknown; startedOn?: unknown } | null;
      requests.push({ method: "PUT", url: `${url}/verified`, body });
      const refused = successionRefusal();
      if (refused) return refused;
      const startedOn = typeof body?.startedOn === "string" ? Date.parse(body.startedOn) : Number.NaN;
      if (!(startedOn <= Date.now())) {
        return errorResponse(400, "Value does not fall within the expected range. (Parameter 'startedOn')");
      }
      if (typeof body?.id !== "string" || !GUID.test(body.id) || body.id === EMPTY_GUID) {
        return errorResponse(400, "Value does not fall within the expected range. (Parameter 'id')");
      }
      if (body.id.toLowerCase() !== key!.id.toLowerCase()) {
        return errorResponse(409, "The key is not the current recovery key");
      }
      if (!verifiedOn || Date.parse(verifiedOn) < startedOn) {
        verifiedOn = body.startedOn as string;
        audit.push({ action: "RecoveryKeyVerified", userId: caller ?? "", roomId: 0, fileIds: [] });
      }
      return okResponse({ id: key!.id, verifiedOn });
    }),
  ];

  const missingId = () =>
    errorResponse(400, "Value does not fall within the expected range. (Parameter 'keyId')");
  const isKeyId = (id: unknown): id is string =>
    typeof id === "string" && GUID.test(id) && id !== EMPTY_GUID;
  /**
   * RecoveryKeyManager.ChangeKeyAsync (../server at dc50717df0) after the
   * check of the role: 400 without `id`, the password, 404 without a key, 409
   * for the id of another key. Null when they pass.
   */
  const stateRefusal = (body: { id?: unknown; passwordHash?: unknown } | null) => {
    if (!isKeyId(body?.id)) return missingId();
    const refusedPassword = passwordRefusal(body);
    if (refusedPassword) return refusedPassword;
    if (!key) return errorResponse(404, "The portal has no recovery key");
    if (key.id.toLowerCase() !== body!.id.toLowerCase()) {
      return errorResponse(409, "The id is not the id of the current recovery key");
    }
    return null;
  };
  const OPEN_CHANGE_MESSAGE = "A file has a wrap for the former recovery key";
  /** RecoveryKeySettings.FormerKeysWithThis: the current key joins the former ones. */
  const retire = (phraseMayBeKnown: boolean) =>
    formerKeys.push({
      id: key!.id,
      publicKey: key!.publicKey,
      changedOn: new Date().toISOString(),
      phraseMayBeKnown,
    });
  const announceKey = (action: string, state: string = key!.state) => {
    announcements.push({ id: key!.id, state });
    audit.push({ action, userId: caller ?? "", roomId: 0, fileIds: [] });
  };
  const stateHandlers = () => [
    /**
     * Mirrors PrivacyRoomController.DisableRecoveryKey (HttpPut
     * "recoveryKey/disable", ChangeRecoveryKeyStateRequestDto ->
     * RecoveryKeyManager.DisableAsync, ../server at 734a416413): 403 on SaaS
     * and for a caller who is no recovery administrator, the shared refusals
     * (`stateRefusal`), 409 for a key already disabled and while a wrap of
     * the former key is stored; otherwise the key as
     * the settings give it to the caller, deleted 7 days later. No entry is
     * removed; the files mock follows `setRecoveryKey`.
     */
    http.put(`${url}/disable`, async ({ request }) => {
      const body = await readBody(request);
      requests.push({ method: "PUT", url: `${url}/disable`, body });
      if (opts.isSaas || !isRecoveryAdmin()) return errorResponse(403, "Access denied");
      const refused = stateRefusal(body);
      if (refused) return refused;
      if (key!.state !== "active") return errorResponse(409, "The recovery key is already disabled");
      if (openChange()) return errorResponse(409, OPEN_CHANGE_MESSAGE);
      const now = Date.now();
      key = {
        ...key!,
        state: "disabled",
        disabledBy: caller ?? "",
        disabledOn: new Date(now).toISOString(),
        deletesOn: new Date(now + DELETION_DELAY * 1000).toISOString(),
      };
      announceKey("RecoveryKeyDisabled");
      return okResponse(answerWithoutChange(key));
    }),

    /**
     * Mirrors PrivacyRoomController.EnableRecoveryKey (HttpPut
     * "recoveryKey/enable" -> RecoveryKeyManager.EnableAsync, ../server at
     * dc50717df0): 403 on SaaS and for anybody but the portal owner, the
     * shared refusals, 409 for an active key and from the date of the
     * deletion on; otherwise the same key, active, with the entries it has.
     */
    http.put(`${url}/enable`, async ({ request }) => {
      const body = await readBody(request);
      requests.push({ method: "PUT", url: `${url}/enable`, body });
      if (opts.isSaas || !isPortalOwner()) return errorResponse(403, "Access denied");
      const refused = stateRefusal(body);
      if (refused) return refused;
      if (key!.state !== "disabled") return errorResponse(409, "The recovery key is active");
      if (Date.parse(key!.deletesOn ?? "") <= Date.now()) {
        return errorResponse(409, "The recovery key is being deleted");
      }
      const { disabledBy: _by, disabledOn: _on, deletesOn: _deletes, ...kept } = key!;
      key = { ...kept, state: "active" };
      announceKey("RecoveryKeyEnabled");
      return okResponse(answerWithoutChange(key));
    }),

    /**
     * Mirrors PrivacyRoomController.DeleteRecoveryKey (HttpDelete
     * "recoveryKey" -> RecoveryKeyManager.DeleteAsync, ../server at
     * 3c25dfce95): 403 on SaaS and for anybody but the portal owner, the
     * shared refusals, 409 for an active key; otherwise every entry of the
     * key on the port is deleted, the portal has no key, its id is announced
     * as "deleted" and the answer is 204. Not modelled: a deletion broken off (500), which leaves a disabled
     * key past its date, and the deletion on the date by the server itself.
     */
    http.delete(url, async ({ request }) => {
      const body = await readBody(request);
      requests.push({ method: "DELETE", url, body });
      if (opts.isSaas || !isPortalOwner()) return errorResponse(403, "Access denied");
      const refused = stateRefusal(body);
      if (refused) return refused;
      if (key!.state !== "disabled") return errorResponse(409, "The recovery key is active");
      const { id } = key!;
      for (const room of roomsOfPort(port)) {
        for (const entry of room.recoveryEntries(id)) room.deleteRecoveryEntry(entry.fileId, id);
      }
      announceKey("RecoveryKeyDeleted", "deleted");
      retire(false);
      key = null;
      keyHasWraps = false;
      verifiedOn = null;
      return new Response(null, { status: 204 });
    }),

    /**
     * Mirrors PrivacyRoomController.DeleteFormerRecoveryKeyWraps (HttpDelete
     * "recoveryKey/former" -> RecoveryKeyManager.DeleteFormerWrapsAsync,
     * ../server at 734a416413): 403 on SaaS and for anybody but the portal
     * owner, 400 without `id` or for the empty id, the password, 404 without
     * a key, 409 for an id that is not the one of the key replaced last;
     * otherwise every wrap of that key is deleted and the answer is 204. A
     * call that finds none is neither recorded nor announced.
     */
    http.delete(`${url}/former`, async ({ request }) => {
      const body = await readBody(request);
      requests.push({ method: "DELETE", url: `${url}/former`, body });
      if (opts.isSaas || !isPortalOwner()) return errorResponse(403, "Access denied");
      if (!isKeyId(body?.id)) return missingId();
      const refusedPassword = passwordRefusal(body);
      if (refusedPassword) return refusedPassword;
      if (!key) return errorResponse(404, "The portal has no recovery key");
      const former = formerKeys[formerKeys.length - 1];
      if (former?.id.toLowerCase() !== body!.id.toLowerCase()) {
        return errorResponse(409, "The id is not the id of the recovery key replaced last");
      }
      if (openChange()) {
        for (const room of roomsOfPort(port)) {
          for (const entry of room.recoveryEntries(former.id)) {
            room.deleteRecoveryEntry(entry.fileId, former.id);
          }
        }
        formerHasWraps = false;
        announceKey("RecoveryKeyFormerWrapsDeleted");
      }
      return new Response(null, { status: 204 });
    }),

    /**
     * Mirrors PrivacyRoomController.GetFormerRecoveryKeyUsers (HttpGet
     * "recoveryKey/former/users", GetFormerRecoveryKeyUsersRequestDto) ->
     * RecoveryKeyManager.GetFormerKeyUsersAsync (../server at ed58f1667d):
     * `count` from 1 to 100 and `afterUserId` an id, else 400 from the model
     * validation; then the checks of DemandRecoveryKeyAsync; otherwise the
     * active users who hold entries that any former key issued, ascending by
     * id, each with the number of the files.
     */
    http.get(`${url}/former/users`, ({ request }) => {
      const query = new URL(request.url).searchParams;
      requests.push({ method: "GET", url: `${url}/former/users?${query}` });
      const count = query.has("count") ? Number(query.get("count")) : 100;
      const after = query.get("afterUserId");
      if (!Number.isInteger(count) || count < 1 || count > 100 || (after !== null && !GUID.test(after))) {
        return errorResponse(400, "The value is out of range");
      }
      const refused = successionRefusal();
      if (refused) return refused;
      const held = new Map<string, number>();
      roomsOfPort(port)
        .flatMap((room) => room.issuedTo(formerSenders()))
        .forEach((userId) => held.set(userId, (held.get(userId) ?? 0) + 1));
      const users = Array.from(held.entries())
        .map(([userId, files]) => ({ userId, files }))
        .filter(({ userId }) => userId.toLowerCase() > (after ?? "").toLowerCase() && isActiveUser(userId))
        .sort((a, b) => (a.userId.toLowerCase() < b.userId.toLowerCase() ? -1 : 1));
      return okResponse({ users: users.slice(0, count), hasMore: users.length > count });
    }),

    /**
     * Mirrors PrivacyRoomController.SetRecoveryKeyPhraseConfirmed (HttpPut
     * "recoveryKey/phraseConfirmed", RecoveryKeyPhraseConfirmedDto ->
     * RecoveryKeyManager.SetPhraseConfirmedAsync, ../server at 08c65a2106): 403
     * on SaaS and for a caller who is no recovery administrator, 404 without
     * an active key, 400 without `id` or for the empty id, 409 for the id of
     * another key; otherwise the time in UTC is stored with the key, given to
     * recovery administrators in the settings and announced as a change of
     * the key. The state of the private rooms app is not asked.
     */
    http.put(`${url}/phraseConfirmed`, async ({ request }) => {
      const body = await readBody(request);
      requests.push({ method: "PUT", url: `${url}/phraseConfirmed`, body });
      if (opts.isSaas || !isRecoveryAdmin()) return errorResponse(403, "Access denied");
      if (key?.state !== "active") return errorResponse(404, "The portal has no active recovery key");
      if (!isKeyId(body?.id)) return missingId();
      if (body!.id.toLowerCase() !== key.id.toLowerCase()) {
        return errorResponse(409, "The id is not the id of the current recovery key");
      }
      const phraseConfirmedOn = new Date().toISOString();
      key = { ...key, phraseConfirmedOn };
      announceKey("RecoveryKeyPhraseConfirmed");
      return okResponse({ id: key.id, phraseConfirmedOn });
    }),
  ];

  return [
    http.all(url, sessionOnly),
    http.all(`${url}/*`, sessionOnly),
    ...successionRoomHandlers(),
    ...stateHandlers(),
    http.post(url, async ({ request }) => {
      const body = await readBody(request);
      requests.push({ method: "POST", url, body });
      if (opts.isSaas || !isRecoveryAdmin()) {
        return errorResponse(403, "Access denied");
      }
      if (!isCanonicalPublicKey(body?.publicKey)) {
        return errorResponse(
          400,
          "Value does not fall within the expected range. (Parameter 'publicKey')",
        );
      }
      const refusedPassword = passwordRefusal(body);
      if (refusedPassword) return refusedPassword;
      if (key) {
        return errorResponse(409, "The portal already has a recovery key");
      }
      return okResponse(answerWithoutChange(issue(body!.publicKey as string)), 201);
    }),

    /**
     * Mirrors PrivacyRoomControllerCommon.ReplaceRecoveryKey ->
     * RecoveryKeyManager.ReplaceAsync (HttpPut "recoveryKey", operationId
     * replaceRecoveryKey, ../server at 3c25dfce95): in the server's order,
     * 403 "Access denied" on SaaS and for anybody but the portal owner and a listed administrator, 400
     * without `id` or for the empty id, 400 and 403 for the key and the password as at creation, 404 without
     * a key, 409 for a disabled one, 200 with the current key and no
     * announcement for the public key the portal has, whatever the `id`, 409
     * for the id of another key and while a file holds
     * a wrap for the key replaced before; otherwise 200 answers a new id,
     * announced, the key before it joins the former ones with
     * `phraseMayBeKnown` and its wraps stay. The check and the save hold the
     * lock under which a wrap is stored, so none is stored under the former id
     * afterwards; the files mock keeps its own key (`setRecoveryKey`) and
     * skips a write under a former one.
     */
    /**
     * Mirrors PrivacyRoomControllerCommon.GetRecoveryKeyCoverage ->
     * RecoveryKeyManager.GetCoverageAsync (HttpGet "recoveryKey/coverage",
     * operationId getRecoveryKeyCoverage, ../server at 45b6664005):
     * `startIndex` from 0 and `count` from 1 to 100 (100 when left out), else
     * 400 from the model validation; then the key checks (`successionRefusal`,
     * so a listed administrator reads it too); otherwise the totals of
     * every private room served on the port (encryptedFilesHandlers), archived
     * ones included, and the page of rooms with uncovered files, ascending by id.
     */
    http.get(`${url}/coverage`, ({ request }) => {
      const query = new URL(request.url);
      requests.push({ method: "GET", url: query.pathname + query.search });
      const start = rangedQuery(query, "startIndex", "StartIndex", 0, 2147483647, 0);
      const count = rangedQuery(query, "count", "Count", 1, 100, 100);
      const invalid: Record<string, string[]> = {};
      if ("error" in start) invalid.startIndex = [start.error];
      if ("error" in count) invalid.count = [count.error];
      if (Object.keys(invalid).length > 0) return validationProblem(invalid);
      const refused = successionRefusal();
      if (refused) return refused;
      const { totalFiles, uncoveredFiles, uncheckedFiles, formerKeyFiles, rooms } = coverageOfPort(
        port,
        key!.id,
        verifiedOn,
        lastFormerId(),
      );
      const from = (start as { value: number }).value;
      return okResponse({
        totalFiles,
        uncoveredFiles,
        uncheckedFiles,
        formerKeyFiles,
        ...(verifiedOn ? { verifiedOn } : {}),
        rooms: rooms
          .filter((room) => room.uncoveredFiles > 0)
          .slice(from, from + (count as { value: number }).value),
      });
    }),

    /**
     * Mirrors PrivacyRoomControllerCommon.GetRecoveryKeyPin and
     * SetRecoveryKeyPin -> RecoveryKeyManager.GetPinAsync and SetPinAsync
     * (HttpGet and HttpPut "recoveryKey/pin", ../server at 095a38daae): 401
     * without a session, 403 "Access denied" on SaaS; the write takes `value`
     * as canonical base64 of 1 to 1024 bytes, else 400 and the stored one
     * stays; a stored value is announced to the caller's own connections
     * (`s:change-recovery-key-pin`, kept in `getPinAnnouncements`), a refused
     * one is not; the read answers the caller's own value, or an object
     * without it. No recovery key and no private rooms app are needed. One
     * value per signed-in user of the port. A store that fails to save
     * answers 500 on the server; the mock does not model it.
     */
    http.get(`${url}/pin`, () => {
      requests.push({ method: "GET", url: `${url}/pin` });
      if (caller === null) return errorResponse(401, "Unauthorized");
      if (opts.isSaas) return errorResponse(403, "Access denied");
      const value = pins.get(caller);
      return okResponse(value === undefined ? {} : { value });
    }),

    http.put(`${url}/pin`, async ({ request }) => {
      const body = (await readBody(request)) as { value?: unknown } | null;
      requests.push({ method: "PUT", url: `${url}/pin`, body });
      if (caller === null) return errorResponse(401, "Unauthorized");
      if (opts.isSaas) return errorResponse(403, "Access denied");
      if (canonicalBytes(body?.value, 1, PIN_MAX_SIZE) === null) {
        return errorResponse(
          400,
          "Value does not fall within the expected range. (Parameter 'value')",
        );
      }
      pins.set(caller, body!.value as string);
      pinAnnouncements.push(caller);
      return okResponse({ value: body!.value });
    }),

    /**
     * Mirrors PrivacyRoomControllerCommon.GetRecoveryKeyAdmins ->
     * RecoveryKeyManager.GetAdminsAsync (HttpGet "recoveryKey/admins",
     * ../server at 942309e0e2 and d7a0a5623f): 403 on SaaS and for anybody
     * but the portal owner and the listed; otherwise, with or without a key,
     * RecoveryKeyAdminsDto { ownerId, userIds } of the listed who are active
     * DocSpace admins, and since 7977c80764 the stored list is cut down to
     * them, so a demoted administrator promoted again is not listed; a
     * list cut down so announces `s:change-recovery-key-admins` to the owner
     * and the former list (PruneAdminsAsync, ../server at 644128ad00).
     */
    http.get(`${url}/admins`, () => {
      requests.push({ method: "GET", url: `${url}/admins` });
      if (opts.isSaas || !isRecoveryAdmin()) {
        return errorResponse(403, "Access denied");
      }
      const current = currentAdmins();
      if (current.length !== recoveryAdmins.length) {
        const former = recoveryAdmins.slice();
        recoveryAdmins.length = 0;
        recoveryAdmins.push(...current);
        announceAdmins(former);
      }
      return okResponse(adminsDto());
    }),

    /**
     * Mirrors PrivacyRoomControllerCommon.SetRecoveryKeyAdmins ->
     * RecoveryKeyManager.SetAdminsAsync (HttpPut "recoveryKey/admins",
     * ../server at 942309e0e2; `passwordHash` in the request since
     * 640ec3d804), in the server's order: 400 for an id that is
     * not a GUID (the model binding of [ApiController], before the action),
     * 403 on SaaS and for anybody but the portal owner and the listed
     * (DemandManagerAsync); 400 for a missing `userIds` or one that keeps
     * more than four ids once repeats and the owner are left out
     * (RecoveryAdmins.Normalize, ../server at 9c171683f4); the caller's own
     * password as at the creation (d7a0a5623f); then, under the lock, 400
     * for an id that is no active DocSpace admin. No key is needed.
     * Otherwise the list is replaced, a repeated id and the owner left out,
     * and answered as by the read. The list is kept on every refusal. A list
     * that differs from the stored one as a set announces
     * `s:change-recovery-key-admins` to the owner, the new and the former
     * list (../server at 644128ad00); the same list sends nothing. The
     * messages are the mock's.
     */
    http.put(`${url}/admins`, async ({ request }) => {
      const body = (await readBody(request)) as { userIds?: unknown; passwordHash?: unknown } | null;
      requests.push({ method: "PUT", url: `${url}/admins`, body });
      const ids = body?.userIds;
      const refusedIds = () =>
        errorResponse(400, "Value does not fall within the expected range. (Parameter 'userIds')");
      if (
        ids != null &&
        (!Array.isArray(ids) || ids.some((id) => typeof id !== "string" || !GUID.test(id)))
      ) {
        return refusedIds();
      }
      if (opts.isSaas || !isRecoveryAdmin()) {
        return errorResponse(403, "Access denied");
      }
      if (!Array.isArray(ids)) return refusedIds();
      const next: string[] = [];
      for (const raw of ids as string[]) {
        const id = raw.toLowerCase();
        if (ownerId !== null && id === ownerId.toLowerCase()) continue;
        if (next.indexOf(id) === -1) next.push(id);
      }
      if (next.length > RECOVERY_ADMINS_LIMIT) return refusedIds();
      const refusedPassword = passwordRefusal(body);
      if (refusedPassword) return refusedPassword;
      if (!next.every(isActiveAdmin)) return refusedIds();
      const former = recoveryAdmins.slice();
      const changed =
        next.some((id) => former.indexOf(id) === -1) || former.some((id) => next.indexOf(id) === -1);
      recoveryAdmins.length = 0;
      recoveryAdmins.push(...next);
      if (changed) announceAdmins([...next, ...former]);
      return okResponse(adminsDto());
    }),

    /**
     * Mirrors PrivacyRoomController.GetRecoveryRooms ->
     * RecoveryKeyManager.GetRecoveryRoomsAsync (HttpGet
     * "recoveryKey/users/{userId}/rooms", GetRecoveryRoomsRequestDto,
     * ../server at b68c4fda6b): `startIndex` from 0 and `count` from 1 to 100
     * (100 when left out), else 400 from the model validation; then the
     * shared checks; otherwise RecoveryRoomsDto { rooms } of the private
     * rooms on the port the user can read that have
     * files to recover, ascending by id, each with `filesToRecover`,
     * `recoverableFiles` (those with an entry of the recovery key) and
     * `archived`, always sent. Archived rooms are among them (../server at
     * b144fe88a8).
     */
    http.get(`${usersUrl}/rooms`, ({ request, params }) => {
      const query = new URL(request.url);
      requests.push({ method: "GET", url: query.pathname + query.search });
      const start = rangedQuery(query, "startIndex", "StartIndex", 0, 2147483647, 0);
      const count = rangedQuery(query, "count", "Count", 1, 100, 100);
      const invalid: Record<string, string[]> = {};
      if ("error" in start) invalid.startIndex = [start.error];
      if ("error" in count) invalid.count = [count.error];
      if (Object.keys(invalid).length > 0) return validationProblem(invalid);
      const userId = String(params.userId);
      const refused = usersRefusal(userId) ?? keySetRefusal(userId);
      if (refused) return refused;
      const from = (start as { value: number }).value;
      const rooms = roomsOfPort(port)
        .map((room) => room.recovery(userId, keyIdsOf(userId), key!.id, formerSenders()))
        .filter((r) => r.isPrivate && r.readable && r.files.length > 0)
        .slice(from, from + (count as { value: number }).value)
        .map((r) => ({
          roomId: r.roomId,
          title: r.title,
          filesToRecover: r.files.length,
          recoverableFiles: r.files.filter((f) => f.wrap !== null).length,
          archived: r.archived,
        }));
      return okResponse({ rooms });
    }),

    /**
     * Mirrors PrivacyRoomController.GetRecoveryFiles ->
     * RecoveryKeyManager.GetRecoveryFilesAsync (HttpGet
     * "recoveryKey/users/{userId}/rooms/{roomId}/files",
     * GetRecoveryFilesRequestDto, ../server at b68c4fda6b): `afterFileId`
     * from 0 and `count` from 1 to 1000 (1000 when left out), else 400 from
     * the model validation; then the shared checks and the room checks;
     * otherwise RecoveryFilesDto { fileIds, hasMore } of the files to recover
     * that have an entry of the recovery key, ascending, after `afterFileId`.
     */
    http.get(`${usersUrl}/rooms/:roomId/files`, ({ request, params }) => {
      const query = new URL(request.url);
      requests.push({ method: "GET", url: query.pathname + query.search });
      const after = rangedQuery(query, "afterFileId", "AfterFileId", 0, 2147483647, 0);
      const count = rangedQuery(query, "count", "Count", 1, 1000, 1000);
      const invalid: Record<string, string[]> = {};
      if ("error" in after) invalid.afterFileId = [after.error];
      if ("error" in count) invalid.count = [count.error];
      if (Object.keys(invalid).length > 0) return validationProblem(invalid);
      const userId = String(params.userId);
      const refused = usersRefusal(userId);
      if (refused) return refused;
      const found = roomOf(userId, Number(params.roomId));
      if (found.refusal) return found.refusal;
      const unreadable = keySetRefusal(userId);
      if (unreadable) return unreadable;
      const size = (count as { value: number }).value;
      const left = found.recovery.files
        .filter((f) => f.wrap !== null && f.fileId > (after as { value: number }).value)
        .map((f) => f.fileId);
      return okResponse({ fileIds: left.slice(0, size), hasMore: left.length > size });
    }),

    /**
     * Mirrors PrivacyRoomController.GetRecoveryWraps ->
     * RecoveryKeyManager.GetRecoveryWrapsAsync (HttpPost
     * "recoveryKey/users/{userId}/rooms/{roomId}/wraps", ../server at
     * 90c9163a0a): 400 from the model binding for an id that is not a number;
     * then the shared checks and the room checks; then 400 for a missing
     * `fileIds` or more than MaxWraps (200) different ids; otherwise
     * [RecoveryWrapDto { fileId, privateKeyEnc }] ascending by id, for the
     * named files that need recovery and have an entry of the recovery key,
     * any other id left out. A request that gives one is kept in `getAudit`
     * as RecoveryKeyWrapsIssued with the ids given (RecordRecovery, ../server
     * at ff460a46cc).
     */
    http.post(`${usersUrl}/rooms/:roomId/wraps`, async ({ request, params }) => {
      const body = (await readBody(request)) as { fileIds?: unknown } | null;
      requests.push({ method: "POST", url: new URL(request.url).pathname, body });
      const ids = body?.fileIds;
      if (
        Array.isArray(ids) &&
        ids.some((id) => typeof id !== "number" || !Number.isInteger(id))
      ) {
        return validationProblem({ fileIds: ["The value is not valid."] });
      }
      const userId = String(params.userId);
      const refused = usersRefusal(userId);
      if (refused) return refused;
      const roomId = Number(params.roomId);
      const found = roomOf(userId, roomId);
      if (found.refusal) return found.refusal;
      const named = Array.isArray(ids) ? Array.from(new Set(ids as number[])) : null;
      if (!named || named.length > 200) {
        return errorResponse(400, "At most 200 files are taken in one call");
      }
      const noKeys = keySetRefusal(userId, true);
      if (noKeys) return noKeys;
      const wraps = found.recovery.files
        .filter((f): f is { fileId: number; wrap: string } => f.wrap !== null && named.indexOf(f.fileId) !== -1)
        .map((f) => ({ fileId: f.fileId, privateKeyEnc: f.wrap }));
      if (wraps.length > 0) {
        audit.push({
          action: "RecoveryKeyWrapsIssued",
          userId,
          roomId,
          fileIds: wraps.map((w) => w.fileId),
        });
      }
      return okResponse(wraps);
    }),

    /**
     * Mirrors PrivacyRoomController.GetRecoveryUserKeys ->
     * RecoveryKeyManager.GetRecoveryUserKeysAsync (HttpGet
     * "recoveryKey/users/{userId}/keys", ../server at 44c9c3538e): the shared
     * checks; otherwise [RecoveryUserKeyDto { id, publicKey, date }] of the
     * pairs the user holds now, in the order they are stored, an empty list
     * for none; `date` is the one GetUserKeys reports for the pair, here the
     * date the pair was seeded with.
     */
    http.get(`${usersUrl}/keys`, ({ request, params }) => {
      requests.push({ method: "GET", url: new URL(request.url).pathname });
      const userId = String(params.userId);
      const refused = usersRefusal(userId) ?? keySetRefusal(userId);
      if (refused) return refused;
      return okResponse(
        (userKeys.get(userId.toLowerCase()) ?? []).map((pair) => ({
          id: pair.id,
          publicKey: pair.publicKey,
          date: pair.date,
        })),
      );
    }),

    /**
     * Mirrors PrivacyRoomController.SetRecoveryAccess ->
     * RecoveryKeyManager.SetRecoveryAccessAsync (HttpPut
     * "recoveryKey/users/{userId}/rooms/{roomId}/access", ../server at
     * ae9cd6ceab and e516f8400a): 400 from the model binding for a body that is no list, a
     * `fileId` that is not a number or a `publicKeyId` that is not a GUID;
     * then the shared checks and the room checks; then 400 and nothing stored
     * for no list, more than RecoveryWriteRule.MaxItems (200) items, an empty
     * item or a file named twice; otherwise [RecoveryAccessWrittenDto { fileId,
     * error? }] in the order sent, `error` { statusCode, message } being 404
     * for no encrypted file of the room or one without an entry of the
     * recovery key, 409 for a file that needs no
     * recovery, 400 for a `publicKeyId` the user does not hold now or an
     * empty or too long `privateKeyEnc`, 409 for a `privateKeyEnc` a former
     * recovery key issued (../server at 5f0d70af0b), 500 for a store that failed
     * (`setStoreFailure` of the files mock); the other items are stored as the
     * user's entries. A request that stores one is kept in `getAudit` as
     * RecoveryKeyAccessRestored with the ids stored (RecordRecovery, ../server
     * at ff460a46cc); no socket event is sent. The messages are
     * the mock's. For a user who was disabled or stopped reading the room
     * during the write (`setLostDuringWrite`) the keys the request stored are
     * deleted, their items are 403 and no audit event is kept
     * (DropUnlessReadAsync, ../server at 4de99bbe6c).
     */
    http.put(`${usersUrl}/rooms/:roomId/access`, async ({ request, params }) => {
      const body = (await readBody(request)) as unknown;
      requests.push({ method: "PUT", url: new URL(request.url).pathname, body });
      const items = body as Array<{
        fileId?: unknown;
        publicKeyId?: unknown;
        privateKeyEnc?: unknown;
      } | null> | null;
      if (
        (items !== null && !Array.isArray(items)) ||
        (Array.isArray(items) &&
          items.some(
            (item) =>
              item != null &&
              ((item.fileId !== undefined &&
                (typeof item.fileId !== "number" || !Number.isInteger(item.fileId))) ||
                (item.publicKeyId != null &&
                  (typeof item.publicKeyId !== "string" || !GUID.test(item.publicKeyId)))),
          ))
      ) {
        return validationProblem({ items: ["The value is not valid."] });
      }
      const userId = String(params.userId);
      const refused = usersRefusal(userId);
      if (refused) return refused;
      const roomId = Number(params.roomId);
      const found = roomOf(userId, roomId);
      if (found.refusal) return found.refusal;
      const fileIds = Array.isArray(items) ? items.map((item) => item?.fileId ?? (item ? 0 : null)) : [];
      if (
        !Array.isArray(items) ||
        items.length > 200 ||
        fileIds.some((id) => id === null) ||
        new Set(fileIds).size !== fileIds.length
      ) {
        return errorResponse(400, "Value does not fall within the expected range. (Parameter 'items')");
      }
      const noKeys = keySetRefusal(userId, true);
      if (noKeys) return noKeys;
      const current = keyIdsOf(userId).map((id) => id.toLowerCase());
      const itemError = (statusCode: number, message: string) => ({
        error: { statusCode, message },
      });
      // With no current key every encrypted file of the room is listed.
      const withEntry = found.room
        .recovery(userId, [], key!.id)
        .files.filter((f) => f.wrap !== null)
        .map((f) => f.fileId);
      const stored: number[] = [];
      const answer = items.map((raw) => {
        const item = raw!;
        const fileId = (item.fileId as number | undefined) ?? 0;
        const needs = found.recovery.files.some((f) => f.fileId === fileId);
        const publicKeyId = typeof item.publicKeyId === "string" ? item.publicKeyId : "";
        const privateKeyEnc = typeof item.privateKeyEnc === "string" ? item.privateKeyEnc : "";
        if (withEntry.indexOf(fileId) === -1) {
          return { fileId, ...itemError(404, "The required file was not found") };
        }
        if (!needs) {
          return { fileId, ...itemError(409, "The file needs no recovery") };
        }
        if (
          current.indexOf(publicKeyId.toLowerCase()) === -1 ||
          privateKeyEnc === "" ||
          privateKeyEnc.length > 4096
        ) {
          return {
            fileId,
            ...itemError(400, "Value does not fall within the expected range."),
          };
        }
        if (formerSenders().indexOf(privateKeyEnc.slice(52, 72)) !== -1) {
          return { fileId, ...itemError(409, "The file key was issued with a former recovery key") };
        }
        const result = found.room.storeForUser(fileId, {
          userId,
          publicKeyId,
          privateKeyEnc,
        });
        if (result === "failed") {
          return { fileId, ...itemError(500, "The file keys could not be stored. Try again later.") };
        }
        stored.push(fileId);
        return { fileId };
      });
      if (lostDuringWrite.has(userId.toLowerCase())) {
        for (const fileId of stored) found.room.deleteRecoveryEntry(fileId, userId);
        return okResponse(
          answer.map((item) =>
            "error" in item ? item : { fileId: item.fileId, ...itemError(403, "Access denied") },
          ),
        );
      }
      if (stored.length > 0) {
        audit.push({ action: "RecoveryKeyAccessRestored", userId, roomId, fileIds: stored });
      }
      return okResponse(answer);
    }),

    http.put(url, async ({ request }) => {
      const body = await readBody(request);
      requests.push({ method: "PUT", url, body });
      if (opts.isSaas || !isRecoveryAdmin()) {
        return errorResponse(403, "Access denied");
      }
      if (!isKeyId(body?.id)) return missingId();
      if (!isCanonicalPublicKey(body.publicKey)) {
        return errorResponse(
          400,
          "Value does not fall within the expected range. (Parameter 'publicKey')",
        );
      }
      const refusedPassword = passwordRefusal(body);
      if (refusedPassword) return refusedPassword;
      if (!key) return errorResponse(404, "The portal has no recovery key");
      // ReplaceAsync (../server at dc50717df0): even for the public key the portal has.
      if (key.state !== "active") return errorResponse(409, "The recovery key is disabled");
      if (key.publicKey === body!.publicKey) return okResponse(adminsAnswer(key));
      if (key.id.toLowerCase() !== (body!.id as string).toLowerCase()) {
        return errorResponse(409, "The id is not the id of the current recovery key");
      }
      if (openChange()) return errorResponse(409, OPEN_CHANGE_MESSAGE);
      retire(body!.phraseMayBeKnown === true);
      formerHasWraps = keyHasWraps;
      keyHasWraps = false;
      return okResponse(adminsAnswer(issue(body!.publicKey as string)));
    }),
  ];
};

export * from "./privateLinks";
export * from "./privateLinkVisitor";

/** Default handler set: empty state. Tests can override with a fresh factory call. */
export const privacyroomHandlers = (port: string) =>
  privacyroomKeysHandlers(port);
