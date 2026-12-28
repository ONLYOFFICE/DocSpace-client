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

import type { TFunction } from "i18next";
import type { TTranslation } from "../../types";
import chunk from "lodash/chunk";

import {
  CANDIDATE_KEYS_BATCH_SIZE,
  getRoomCandidateKeys,
  getRoomMissingFileKeys,
} from "../../api/privacy";
import { getRoomMembers, setRoomSecurity } from "../../api/rooms";
import { hasActiveRecoveryKey } from "../../context/recovery-key";
import { MembersSubjectType } from "../../enums";
import { readAllPages } from "../../utils/readAllPages";
import type { IdentityKeyPair } from "../encryption/types";
import {
  addMembersToEncryptedRoom,
  backfillEncryptedFilesForRoomMembers,
  rewrapMissingFilesForMember,
  validateMembersForEncryption,
  type FileEncryptionOpResult,
  type NewRoomMember,
  type RoomEncryptionOptions,
  type SkippedRoomMember,
  waitsForAccess,
} from "./room-encryption";
import { selectMemberKeys } from "./room-member-keys";
import { pendingAccessStore } from "./pending-access";
import SocketHelper, { SocketEvents } from "@onlyoffice/apps-ui-kit/utils/socket";

/**
 * Reads the room's missing file keys from the server and marks the listed
 * members as pending access. A caller the server refuses, or a failed
 * request, leaves the marks as they are.
 * Spec: private-rooms/room-membership, "Partial re-encryption failure is reported"
 */
export async function loadPendingAccess(roomId: number): Promise<void> {
  const sinceLocalWrites = pendingAccessStore.localWrites;
  let listed: Awaited<ReturnType<typeof getRoomMissingFileKeys>>;
  try {
    listed = await getRoomMissingFileKeys(roomId);
  } catch {
    return;
  }
  pendingAccessStore.applyServerList(
    roomId,
    listed
      .filter((entry) => !entry.isLink)
      .map((entry) => ({
        userId: String(entry.userId),
        fileIds: entry.fileIds ?? [],
      })),
    sinceLocalWrites,
  );
}

const FILE_KEYS_REREAD_MS = 1000;

/**
 * Reads the pending access of `roomId` again when the server announces that
 * the file keys of that room changed: once for a series of announcements, one
 * request at a time. Returns the unsubscribe.
 * Spec: private-rooms/room-membership, "Partial re-encryption failure is reported"
 */
export function watchRoomFileKeys(roomId: number): () => void {
  // Not in ui-kit's SocketEvents; carries the id of the room.
  const event = "s:change-room-file-keys" as unknown as SocketEvents;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isReading = false;
  let isChangedMeanwhile = false;
  const read = async () => {
    timer = undefined;
    isReading = true;
    await loadPendingAccess(roomId);
    isReading = false;
    if (isChangedMeanwhile) schedule();
  };
  const schedule = () => {
    isChangedMeanwhile = isReading;
    if (!isReading) timer ??= setTimeout(read, FILE_KEYS_REREAD_MS);
  };
  const onChanged = ((data?: { id?: number | string }) => {
    if (!hasActiveRecoveryKey() || Number(data?.id) !== roomId) return;
    schedule();
  }) as () => void;
  SocketHelper?.on(event, onChanged);
  return () => {
    clearTimeout(timer);
    isChangedMeanwhile = false;
    SocketHelper?.off(event, onChanged);
  };
}

/** A message a membership flow asks its caller to show. */
export type TMemberFlowNotice = {
  level: "success" | "warning" | "error";
  text: string;
  /** Names the invitees left out, which an open invite panel shows itself. */
  namesLeftOut?: true;
};

/** An item of the invite list: a user, or a group when `isGroup` is set. */
export type TInviteItem = {
  id?: string;
  isGroup?: boolean;
  /** An address typed in the invite field: its id is local, not a user's. */
  isEmailInvite?: boolean;
  displayName?: string;
  email?: string;
};

/**
 * The invited people whose file keys are re-wrapped: portal users, not
 * groups or typed addresses.
 */
export const getMembersToRewrap = (
  inviteItems: TInviteItem[],
): NewRoomMember[] =>
  inviteItems
    .filter((item) => item.id && !item.isGroup && !item.isEmailInvite)
    .map((item) => ({
      id: item.id as string,
      displayName: (item.displayName || item.email) as string,
    }));

/** The invitees whose key passed verification, and those left out before the grant. */
export type TInviteeVerification = {
  verified: NewRoomMember[];
  skipped: SkippedRoomMember[];
};

/**
 * Verifies the invitees' keys before the room security update, through the
 * public keys of prospective members: the room access keys cover members
 * only. An invitee without a stored key, or whose changed key is refused, is
 * left out of the grant.
 * Spec: private-rooms/room-membership, "Invitees without usable keys are skipped with a warning"
 */
export async function verifyInvitees({
  roomId,
  invitees,
  currentUserId,
  onKeyChange,
}: {
  roomId: number | string;
  invitees: NewRoomMember[];
  currentUserId: string;
  onKeyChange?: RoomEncryptionOptions["onKeyChange"];
}): Promise<TInviteeVerification> {
  if (invitees.length === 0) return { verified: [], skipped: [] };

  const memberIds = invitees.map((member) => member.id);
  // Spec: private-rooms/room-membership, "The key check of invitees is sent in batches"
  const candidateKeys = [];
  for (const batch of chunk(memberIds, CANDIDATE_KEYS_BATCH_SIZE)) {
    candidateKeys.push(...(await getRoomCandidateKeys(roomId, batch)));
  }
  const displayNames: Record<string, string | undefined> = {};
  for (const member of invitees) displayNames[member.id] = member.displayName;

  const { valid, skipped } = await validateMembersForEncryption(
    Number(roomId),
    memberIds,
    currentUserId,
    onKeyChange,
    displayNames,
    selectMemberKeys(candidateKeys),
  );
  const verified = valid.map((member) => ({
    ...member,
    displayName: displayNames[member.id],
  }));
  return {
    verified,
    skipped: skipped.map((member) => ({ ...member, notInvited: true })),
  };
}

/** How the per-invitee requests of a private-room invitation ended. */
export type TPrivateRoomInvitations<TInvitation> = {
  accepted: TInvitation[];
  /** `noKey`: refused with 403, which the server answers for a key-less user. */
  refused: { invitation: TInvitation; noKey: boolean; error: unknown }[];
  /** The responses of the accepted requests, for their warnings. */
  responses: unknown[];
};

/**
 * Sends the invitations of a private room one invitee per request, in order.
 * The server saves the invitees of a request one by one and stops at the
 * first without an encryption key, so a shared request would add the ones
 * before it without telling which.
 * Spec: private-rooms/room-membership, "Private-room invitations are sent one invitee per request"
 */
export async function sendPrivateRoomInvitations<TInvitation>(
  roomId: number | string,
  invitations: TInvitation[],
  request: Record<string, unknown>,
): Promise<TPrivateRoomInvitations<TInvitation>> {
  const result: TPrivateRoomInvitations<TInvitation> = {
    accepted: [],
    refused: [],
    responses: [],
  };

  for (const invitation of invitations) {
    try {
      const response = await setRoomSecurity(roomId, {
        ...request,
        invitations: [invitation],
      });
      result.accepted.push(invitation);
      result.responses.push(response);
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response
        ?.status;
      result.refused.push({ invitation, noKey: status === 403, error });
    }
  }

  return result;
}

/** The re-encryption progress of an invite, for the caller's progress bar. */
export type TInviteRewrapProgress = {
  percent: number;
  completed?: boolean;
  alert?: boolean;
};

/** An invitee the server refused; `noKey` when it answered 403. */
export type TRefusedInvitee = { member: NewRoomMember; noKey: boolean };

/** How an invitation ended for each invitee the re-wrap covered. */
export type TInviteOutcome = {
  granted: NewRoomMember[];
  pending: { member: NewRoomMember; missingFileIds: number[] }[];
  skipped: SkippedRoomMember[];
  /** The re-wrap failed as a whole, so every invitee it covered is pending. */
  failed?: true;
  /** Invitees the server refused, who never became members. */
  refused?: TRefusedInvitee[];
  /** The messages of the re-wrap, for a caller that can no longer show the result. */
  notices?: TMemberFlowNotice[];
  /** The files that are wrapped for a key the inviter no longer holds. */
  keyReplacedFileIds?: number[];
};

const keyReplacedIdsOf = (fileResults: FileEncryptionOpResult[]) =>
  fileResults.filter((r) => r.keyReplaced).map((r) => r.fileId);

/**
 * The message for files that could not be re-wrapped: the cause when every
 * one of them is wrapped for a key the inviter no longer holds.
 */
// Spec: private-rooms/room-membership, "A re-wrap names a key the inviter no longer holds"
export const reencryptFailureText = (
  t: TTranslation,
  fileIds: readonly number[],
  keyReplacedFileIds: readonly number[] = [],
): string => {
  const failed = Array.from(new Set(fileIds));
  const count = failed.length;
  const replaced = new Set(keyReplacedFileIds);
  if (count > 0 && failed.every((id) => replaced.has(id))) {
    if (hasActiveRecoveryKey()) {
      return t("Common:PrivateRoomReplacedKeyBarTextWithRecoveryKey", { count });
    }
    return count === 1
      ? t("Common:PrivateRoomReplacedKeyBarText_one", { count })
      : t("Common:PrivateRoomReplacedKeyBarText_other", { count });
  }
  return t("Common:EncryptedReencryptPartialFailure", { count });
};

const getInviteOutcome = (
  newMembers: NewRoomMember[],
  skippedMembers: SkippedRoomMember[],
  missingFileIdsByMember: Record<string, number[]>,
): TInviteOutcome => {
  const memberOf = (id: string): NewRoomMember =>
    newMembers.find((m) => m.id === id) ?? { id };
  const skippedIds = new Set(skippedMembers.map((m) => m.id));
  return {
    granted: newMembers.filter(
      (m) => !skippedIds.has(m.id) && !missingFileIdsByMember[m.id],
    ),
    pending: Object.entries(missingFileIdsByMember).map(
      ([id, missingFileIds]) => ({ member: memberOf(id), missingFileIds }),
    ),
    skipped: skippedMembers.map((m) => ({
      ...m,
      displayName: m.displayName || memberOf(m.id).displayName,
    })),
  };
};

/** The warnings that name the invitees left out, by reason. */
export function skippedMemberNotices(
  t: TFunction,
  skippedMembers: SkippedRoomMember[],
  members: NewRoomMember[] = [],
): TMemberFlowNotice[] {
  const notices: TMemberFlowNotice[] = [];
  if (skippedMembers.length === 0) return notices;
  const formatName = (m: { id: string; displayName?: string }) =>
    m.displayName || members.find((n) => n.id === m.id)?.displayName || m.id;
  // Spec: private-rooms/room-membership, "Invitees without usable keys are skipped with a warning"
  const notInvitedNames = skippedMembers
    .filter((m) => m.reason === "no-key" && m.notInvited)
    .map(formatName);
  const noKeyNames = skippedMembers
    .filter((m) => m.reason === "no-key" && !m.notInvited)
    .map(formatName);
  const mismatchNames = skippedMembers
    .filter((m) => m.reason === "key-mismatch-refused")
    .map(formatName);
  const uncheckedNames = skippedMembers
    .filter((m) => waitsForAccess(m.reason))
    .map(formatName);
  if (notInvitedNames.length > 0) {
    notices.push({
      level: "warning",
      text: t("Common:EncryptedInviteNoKey", {
        users: notInvitedNames.join(", "),
      }),
      namesLeftOut: true,
    });
  }
  if (noKeyNames.length > 0) {
    notices.push({
      level: "warning",
      text: t("Common:EncryptedSkippedNoKeys", {
        users: noKeyNames.join(", "),
      }),
      namesLeftOut: true,
    });
  }
  if (mismatchNames.length > 0) {
    notices.push({
      level: "warning",
      text: t("Common:EncryptedSkippedKeyMismatch", {
        users: mismatchNames.join(", "),
      }),
      namesLeftOut: true,
    });
  }
  if (uncheckedNames.length > 0) {
    notices.push({
      level: "warning",
      text: t("Common:EncryptedInviteFailed", {
        users: uncheckedNames.join(", "),
      }),
      namesLeftOut: true,
    });
  }
  return notices;
}

/**
 * The sentences that name everyone an invitation left out when it invited
 * nobody: the invitees the key check skipped and the ones the server refused.
 */
// Spec: private-rooms/room-membership, "An invitation that invited nobody keeps the invite form"
export function notInvitedReasons(
  t: TFunction,
  skipped: SkippedRoomMember[],
  refused: TRefusedInvitee[] = [],
): string[] {
  const nameOf = (m: { id: string; displayName?: string }) =>
    m.displayName || m.id;
  const namesOf = (members: { id: string; displayName?: string }[]) =>
    members.map(nameOf).join(", ");

  const withoutKey = [
    ...skipped.filter((m) => m.reason === "no-key"),
    ...refused.filter((entry) => entry.noKey).map((entry) => entry.member),
  ];
  const withRefusedKey = skipped.filter(
    (m) => m.reason === "key-mismatch-refused",
  );
  const refusedOtherwise = [
    ...skipped.filter((m) => waitsForAccess(m.reason)),
    ...refused.filter((entry) => !entry.noKey).map((entry) => entry.member),
  ];

  const reasons: string[] = [];
  if (withoutKey.length > 0) {
    reasons.push(
      t("Common:EncryptedInviteNoKey", { users: namesOf(withoutKey) }),
    );
  }
  if (withRefusedKey.length > 0) {
    reasons.push(
      t("Common:EncryptedSkippedKeyMismatch", {
        users: namesOf(withRefusedKey),
      }),
    );
  }
  if (refusedOtherwise.length > 0) {
    reasons.push(
      t("Common:EncryptedInviteFailed", { users: namesOf(refusedOtherwise) }),
    );
  }
  return reasons;
}

// Spec: private-rooms/room-membership, "Invited members receive re-wrapped file keys"
export async function rewrapForInvitedMembers({
  t,
  roomId,
  newMembers,
  skippedBeforeGrant = [],
  currentUserId,
  identity,
  onProgress,
  onOutcome,
}: {
  t: TFunction;
  roomId: number;
  newMembers: NewRoomMember[];
  /** The invitees the verification before the grant left out. */
  skippedBeforeGrant?: SkippedRoomMember[];
  currentUserId: string;
  identity: IdentityKeyPair;
  onProgress: (progress: TInviteRewrapProgress) => void;
  onOutcome?: (outcome: TInviteOutcome) => void;
}): Promise<TMemberFlowNotice[]> {
  return addMembersToEncryptedRoom(roomId, newMembers, {
    currentUserId,
    identity,
    onProgress: (processed, total) => {
      const percent = Math.floor((processed / total) * 100);
      onProgress({ percent });
    },
  })
    .then(({ fileResults, skippedMembers, missingFileIdsByMember = {} }) => {
      const allSkipped = [...skippedBeforeGrant, ...skippedMembers];
      const failures = fileResults.filter((r) => !r.success);
      const hasAlert = failures.length > 0 || allSkipped.length > 0;
      onProgress({ percent: 100, completed: true, alert: hasAlert });
      const keyReplacedFileIds = keyReplacedIdsOf(fileResults);
      const outcome: TInviteOutcome = {
        ...getInviteOutcome(newMembers, allSkipped, missingFileIdsByMember),
        ...(keyReplacedFileIds.length > 0 && { keyReplacedFileIds }),
      };
      for (const member of outcome.granted) {
        pendingAccessStore.clear(roomId, member.id);
      }
      for (const { member, missingFileIds } of outcome.pending) {
        pendingAccessStore.record({ roomId, userId: member.id, missingFileIds });
      }
      onOutcome?.(outcome);

      const notices = skippedMemberNotices(t, allSkipped, newMembers);

      if (failures.length > 0) {
        notices.push({
          level: "warning",
          text: reencryptFailureText(
            t,
            failures.map((r) => r.fileId),
            keyReplacedFileIds,
          ),
        });
      } else if (allSkipped.length === 0) {
        notices.push({ level: "success", text: t("Common:UsersInvited") });
      }

      void backfillEncryptedFilesForRoomMembers(roomId, {
        currentUserId,
        identity,
        onKeyChange: async () => "refuse",
      }).catch((error) => {
        // biome-ignore lint/suspicious/noConsole: the backfill is a silent follow-up; the failure is logged for triage.
        console.error("[ENCRYPTION] Post-invite backfill failed:", error);
      });

      return notices;
    })
    .catch((error) => {
      // biome-ignore lint/suspicious/noConsole: the invite stands; the failed re-wrap is logged for triage.
      console.error("Failed to re-encrypt file keys for new members:", error);
      onProgress({ percent: 100, completed: true, alert: true });
      for (const member of newMembers) {
        pendingAccessStore.record({
          roomId,
          userId: member.id,
          missingFileIds: "all",
        });
      }
      onOutcome?.({
        granted: [],
        pending: newMembers.map((member) => ({ member, missingFileIds: [] })),
        skipped: skippedBeforeGrant,
        failed: true,
      });
      return [
        { level: "error", text: t("Common:EncryptedReencryptFailed") },
      ];
    });
}

/** Retries in progress, by `roomId:userId`; a second one for the same pair does nothing. */
const retriesInFlight = new Set<string>();

/**
 * Wraps again the files an invitation left the member without, as recorded
 * for them on this device, and keeps the record of whatever still failed.
 * Resolves with the notice to show, or null when nothing is recorded or a
 * retry for the member is already running.
 */
// Spec: private-rooms/room-membership, "Partial re-encryption failure is reported"
export async function retryPendingAccess({
  t,
  roomId,
  member,
  currentUserId,
  identity,
  onProgress,
}: {
  t: TFunction;
  roomId: number;
  member: NewRoomMember;
  currentUserId: string;
  identity: IdentityKeyPair;
  onProgress: (progress: TInviteRewrapProgress) => void;
}): Promise<TMemberFlowNotice | null> {
  const pending = pendingAccessStore.get(roomId, member.id);
  const retryKey = `${roomId}:${member.id}`;
  if (!pending || retriesInFlight.has(retryKey)) return null;
  retriesInFlight.add(retryKey);

  const options = {
    currentUserId,
    identity,
    onProgress: (processed: number, total: number) => {
      const percent = Math.floor((processed / total) * 100);
      onProgress({ percent });
    },
  };

  try {
    const { fileResults, skippedMembers, missingFileIdsByMember } =
      pending.missingFileIds === "all"
        ? await addMembersToEncryptedRoom(roomId, [member], options)
        : await rewrapMissingFilesForMember(
            roomId,
            member.id,
            pending.missingFileIds,
            options,
          );
    const skipped = skippedMembers.find((m) => m.id === member.id);
    const missingFileIds = missingFileIdsByMember[member.id] ?? [];
    onProgress({
      percent: 100,
      completed: true,
      alert: !!skipped || missingFileIds.length > 0,
    });

    const users = member.displayName || member.id;
    if (skipped?.reason === "no-key") {
      return {
        level: "warning",
        text: t("Common:EncryptedSkippedNoKeys", { users }),
      };
    }
    if (skipped) {
      return {
        level: "warning",
        text: t("Common:EncryptedSkippedKeyMismatch", { users }),
      };
    }
    if (missingFileIds.length > 0) {
      pendingAccessStore.record({ roomId, userId: member.id, missingFileIds });
      return {
        level: "warning",
        text: reencryptFailureText(
          t,
          missingFileIds,
          keyReplacedIdsOf(fileResults),
        ),
      };
    }

    pendingAccessStore.clear(roomId, member.id);
    return {
      level: "success",
      text: t("Common:EncryptedAccessRestored", { user: users }),
    };
  } catch (error) {
    // biome-ignore lint/suspicious/noConsole: the member stays pending; the failed retry is logged for triage.
    console.error("Failed to restore access to encrypted files:", error);
    onProgress({ percent: 100, completed: true, alert: true });
    return { level: "error", text: t("Common:EncryptedReencryptFailed") };
  } finally {
    retriesInFlight.delete(retryKey);
  }
}

/**
 * Retries the pending access of a member in every room it is recorded for,
 * once the user trusted the member's changed key. Resolves with the notices
 * to show, one per room.
 */
// Spec: private-rooms/room-membership, "Trusting a changed key wraps what the member missed"
export async function rewrapPendingAccessOfMember({
  t,
  member,
  currentUserId,
  identity,
}: {
  t: TFunction;
  member: NewRoomMember;
  currentUserId: string;
  identity: IdentityKeyPair;
}): Promise<TMemberFlowNotice[]> {
  const notices: TMemberFlowNotice[] = [];
  for (const { roomId } of pendingAccessStore.listForUser(member.id)) {
    const notice = await retryPendingAccess({
      t,
      roomId,
      member,
      currentUserId,
      identity,
      onProgress: () => {},
    });
    if (notice) notices.push(notice);
  }
  return notices;
}

/**
 * Checks that a new owner of the room is one of its members and holds a
 * verified key. Resolves with the refusal to show, or null when the
 * candidate can own the room.
 */
export async function getNewOwnerKeyRefusal(
  t: TFunction,
  roomId: number | string,
  candidate: { id: string; label?: string; displayName?: string },
  currentUserId: string,
): Promise<string | null> {
  // Spec: private-rooms/room-membership, "Owner candidates are current members"
  let members: Awaited<ReturnType<typeof getRoomMembers>>["items"];
  try {
    members = await readAllPages((startIndex) =>
      getRoomMembers(roomId, { count: 100, startIndex }),
    );
  } catch {
    return t("Common:OwnerCandidatesLoadFailed");
  }
  const isMember = members.some(
    (member) =>
      member?.subjectType === MembersSubjectType.User &&
      String(member.sharedTo?.id) === String(candidate.id),
  );
  if (!isMember) {
    return t("Common:EncryptedChangeOwnerNotMember", {
      user: candidate.label || candidate.displayName || candidate.id,
    });
  }

  const { skipped } = await validateMembersForEncryption(
    Number(roomId),
    [candidate.id],
    String(currentUserId),
    undefined,
    { [candidate.id]: candidate.label || candidate.displayName },
  );
  if (skipped.length === 0) return null;

  const reason = skipped[0].reason;
  const name =
    skipped[0].displayName ||
    candidate.label ||
    candidate.displayName ||
    candidate.id;
  return reason === "no-key"
    ? t("Common:EncryptedChangeOwnerNoKeys", { user: name })
    : t("Common:EncryptedChangeOwnerKeyMismatch", { user: name });
}

/**
 * Wraps for the candidate owner of a private room the encrypted files the
 * server lists them as lacking an entry on, which the server refuses to
 * hand the room over with. Resolves with the ids of the files the candidate
 * still lacks: every listed file when their key was refused, otherwise the
 * files whose write failed or whose entry the server did not store.
 */
// Spec: private-rooms/room-membership, "Ownership transfer wraps the candidate's missing files"
export async function prepareNewOwner({
  roomId,
  candidateId,
  currentUserId,
  identity,
}: {
  roomId: number | string;
  candidateId: string;
  currentUserId: string;
  identity: IdentityKeyPair;
}): Promise<{ missingFileIds: number[] }> {
  const candidate = candidateId.toLowerCase();
  const listed = await getRoomMissingFileKeys(roomId, [candidateId]);
  const fileIds =
    listed.find((entry) => entry.userId.toLowerCase() === candidate)
      ?.fileIds ?? [];
  if (fileIds.length === 0) return { missingFileIds: [] };

  const { skippedMembers, missingFileIdsByMember } =
    await rewrapMissingFilesForMember(Number(roomId), candidateId, fileIds, {
      currentUserId,
      identity,
      onKeyChange: async () => "refuse",
    });
  if (skippedMembers.some((member) => member.id === candidateId)) {
    return { missingFileIds: fileIds };
  }
  const stillMissing = new Set(missingFileIdsByMember[candidateId] ?? []);
  return { missingFileIds: fileIds.filter((id) => stillMissing.has(id)) };
}

/**
 * The number of files the server names as lacking the candidate's entry
 * when it refused an owner change with 409, for example a file uploaded
 * after `prepareNewOwner`; 0 for any other refusal or when none is listed.
 */
// Spec: private-rooms/room-membership, "Ownership transfer wraps the candidate's missing files"
export async function countMissingFilesOfRefusedOwnerChange(
  error: unknown,
  roomId: number | string,
  candidateId: string,
): Promise<number> {
  const status = (error as { response?: { status?: number } })?.response
    ?.status;
  if (status !== 409) return 0;
  const listed = await getRoomMissingFileKeys(roomId, [candidateId]).catch(
    () => [],
  );
  const candidate = candidateId.toLowerCase();
  return (
    listed.find((entry) => entry.userId.toLowerCase() === candidate)?.fileIds
      .length ?? 0
  );
}
