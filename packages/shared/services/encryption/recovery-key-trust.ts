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

// Spec: encryption-core, "The recovery key is pinned per user under a constant name".

import { getRecoveryKeyPin, setRecoveryKeyPin } from "../../api/privacy";
import {
  openRecoveryKeyPin,
  type PinOwner,
  type RecoveryKeyDecision,
  type RecoveryKeyPin,
  sealRecoveryKeyPin,
} from "./recovery-key-pin";
import { getTofuStore, keysEqual, type TofuRecord } from "./tofu-store";

/** The name of the pin in the peer-pin store: no UUID, so never a user's id. */
export const RECOVERY_KEY_PIN_NAME = "portal-recovery-key";

export type RecoveryKeyTrustOutcome =
  | "none"
  | "first-sight"
  | "trusted"
  | "changed"
  | "unavailable";

/** The active recovery key of the files settings. */
export type SeenRecoveryKey = { id: string; publicKey: string };

/** The device's pin: null without one, "unreadable" when the store fails. */
export type DevicePin =
  | { publicKey: string; keyId?: string; lastSeenAt: number }
  | null
  | "unreadable";

/** The opened record: null when there is none or it does not open, "unreadable" when the read failed. */
export type OpenedRecord = RecoveryKeyPin | null | "unreadable";

export type TrustDecision = {
  outcome: RecoveryKeyTrustOutcome;
  /** What to do with the pin: make it, accept the key, or mark it seen. */
  pinAction: "first-seen" | "accept" | "seen" | null;
  /** Where the decision about existing files and the notice mark come from. */
  from: "record" | "device" | "none";
};

const pinMatches = (pin: DevicePin, key: SeenRecoveryKey) =>
  pin !== null &&
  pin !== "unreadable" &&
  keysEqual(pin.publicKey, key.publicKey) &&
  (pin.keyId === undefined || pin.keyId === key.id);

const recordNames = (record: OpenedRecord, key: SeenRecoveryKey) =>
  record !== null &&
  record !== "unreadable" &&
  record.keyId === key.id &&
  keysEqual(record.publicKey, key.publicKey);

/** The table of design decision 4: the published key, the device's pin and the opened record. */
export function decideRecoveryKeyTrust(
  key: SeenRecoveryKey | null,
  pin: DevicePin,
  record: OpenedRecord,
): TrustDecision {
  const none = (outcome: RecoveryKeyTrustOutcome): TrustDecision => ({
    outcome,
    pinAction: null,
    from: "none",
  });
  if (!key) return none("none");
  if (pin === "unreadable") return none("unavailable");
  if (record === "unreadable") {
    return pinMatches(pin, key)
      ? { outcome: "trusted", pinAction: "seen", from: "device" }
      : none("unavailable");
  }
  if (pin === null) {
    if (record === null) {
      return { outcome: "first-sight", pinAction: "first-seen", from: "none" };
    }
    return recordNames(record, key)
      ? { outcome: "trusted", pinAction: "accept", from: "record" }
      : none("changed");
  }
  if (pinMatches(pin, key)) {
    return {
      outcome: "trusted",
      pinAction: "seen",
      from: recordNames(record, key) ? "record" : "device",
    };
  }
  return recordNames(record, key) &&
    (record as RecoveryKeyPin).writtenAt > pin.lastSeenAt
    ? { outcome: "trusted", pinAction: "accept", from: "record" }
    : none("changed");
}

export type RecoveryKeyTrustState = {
  outcome: RecoveryKeyTrustOutcome;
  key: SeenRecoveryKey | null;
  decision: RecoveryKeyDecision;
  noticeShown: boolean;
  /** The record could be read: without it no pass starts. */
  recordRead: boolean;
  /** What the interface should do; all false in the silent mode of the SDK. */
  showNotice: boolean;
  askDecision: boolean;
  raiseChangeDialog: boolean;
  /** For a changed key: the key known before, with its dates when the device pinned it. */
  formerKey: { publicKey: string; firstSeenAt?: number; lastSeenAt?: number } | null;
};

const EMPTY: RecoveryKeyTrustState = {
  outcome: "none",
  key: null,
  decision: "none",
  noticeShown: false,
  recordRead: false,
  showNotice: false,
  askDecision: false,
  raiseChangeDialog: false,
  formerKey: null,
};

let state: RecoveryKeyTrustState = EMPTY;
const listeners = new Set<(next: RecoveryKeyTrustState) => void>();
const reviewListeners = new Set<() => void>();

/** Sets the state of the page and tells every subscriber. */
function publish(next: RecoveryKeyTrustState) {
  state = next;
  Array.from(listeners).forEach((listener) => listener(next));
}

/** Calls `listener` with every new state; returns the unsubscribe. */
export function subscribeRecoveryKeyTrust(
  listener: (next: RecoveryKeyTrustState) => void,
) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A block of the page asks for the dialog that matches the state again. */
export function requestRecoveryKeyReview() {
  Array.from(reviewListeners).forEach((listener) => listener());
}

export function onRecoveryKeyReview(listener: () => void) {
  reviewListeners.add(listener);
  return () => {
    reviewListeners.delete(listener);
  };
}
// The record opened for a changed key, kept for its acceptance.
let openedForChange: RecoveryKeyPin | null = null;
// A change refused stays refused for the page.
let refusedKeyId: string | null = null;
// Only the latest decision sets the state: an earlier one still running is dropped.
let latest = 0;

/** The key upload and the pass may wrap for: only a trusted one. */
export function getTrustedRecoveryKey(): SeenRecoveryKey | null {
  return state.outcome === "trusted" ? state.key : null;
}

export function getRecoveryKeyTrustState(): RecoveryKeyTrustState {
  return state;
}

/** Forgets the state of the page, as a reload does. */
export function resetRecoveryKeyTrust(): void {
  latest += 1;
  publish(EMPTY);
  openedForChange = null;
  refusedKeyId = null;
}

const pinStore = (owner: PinOwner) => getTofuStore(owner.userId);

const devicePinOf = (record: TofuRecord | null | undefined): DevicePin => {
  if (record === undefined) return "unreadable";
  if (record === null) return null;
  let latest = record.keys[0];
  for (const entry of record.keys) {
    if (entry.lastSeenAt >= latest.lastSeenAt) latest = entry;
  }
  return {
    publicKey: latest.publicKey,
    keyId: record.extras?.keyId,
    lastSeenAt: latest.lastSeenAt,
  };
};

async function readRecord(owner: PinOwner): Promise<OpenedRecord> {
  try {
    const { value } = await getRecoveryKeyPin();
    return value ? await openRecoveryKeyPin(value, owner) : null;
  } catch {
    return "unreadable";
  }
}

/** Seals and stores the record and what the device remembers; false when either fails. */
async function remember(
  owner: PinOwner,
  key: SeenRecoveryKey,
  decision: RecoveryKeyDecision,
  noticeShown: boolean,
  /** The record already says all this: only the device is told. */
  recordAgrees = false,
): Promise<boolean> {
  const stored = await pinStore(owner).setExtras(RECOVERY_KEY_PIN_NAME, {
    keyId: key.id,
    decision,
    noticeShown,
  });
  // A stored record is announced to every page of the user, this one too:
  // writing an unchanged one would have them answer each other.
  // Spec: private-rooms/encryption-core, "A record stored elsewhere is read again"
  if (recordAgrees) return stored;
  try {
    await setRecoveryKeyPin(
      await sealRecoveryKeyPin(
        { decision, noticeShown, writtenAt: Date.now(), keyId: key.id, publicKey: key.publicKey },
        owner,
      ),
    );
  } catch {
    // The record is written again the next time the key is seen.
  }
  return stored;
}

function settle(
  outcome: RecoveryKeyTrustOutcome,
  key: SeenRecoveryKey | null,
  decision: RecoveryKeyDecision,
  noticeShown: boolean,
  recordRead: boolean,
  silent: boolean,
  formerKey: RecoveryKeyTrustState["formerKey"] = null,
): RecoveryKeyTrustState {
  const trusted = outcome === "trusted";
  return {
    outcome,
    key,
    decision,
    noticeShown,
    recordRead,
    showNotice: !silent && trusted && !noticeShown,
    askDecision: !silent && trusted && recordRead && decision === "none",
    raiseChangeDialog:
      !silent && outcome === "changed" && key !== null && key.id !== refusedKeyId,
    formerKey,
  };
}

/**
 * Decides the trust of the recovery key of the settings and makes the pin
 * and the record agree with it. Nothing is requested without a key or
 * without the unlocked personal key (`owner` null). The SDK passes `silent`.
 */
export async function resolveRecoveryKeyTrust(
  key: SeenRecoveryKey | null,
  owner: PinOwner | null,
  silent = false,
): Promise<RecoveryKeyTrustState> {
  latest += 1;
  const run = latest;
  const [result, opened] = await decide(key, owner, silent);
  if (run === latest) {
    publish(result);
    openedForChange = result.outcome === "changed" ? opened : null;
  }
  return state;
}

/** The state the key of the settings comes to, with the record opened for a changed key. */
async function decide(
  key: SeenRecoveryKey | null,
  owner: PinOwner | null,
  silent: boolean,
): Promise<[RecoveryKeyTrustState, RecoveryKeyPin | null]> {
  const only = (s: RecoveryKeyTrustState): [RecoveryKeyTrustState, null] => [s, null];
  if (!key || !owner) return only(settle("none", null, "none", false, false, silent));

  const stored = await pinStore(owner).readRecordOf(RECOVERY_KEY_PIN_NAME);
  const pin = devicePinOf(stored);
  if (pin === "unreadable") {
    return only(settle("unavailable", key, "none", false, false, silent));
  }
  const record = await readRecord(owner);
  const decided = decideRecoveryKeyTrust(key, pin, record);
  const device = stored?.extras;
  const opened = record === "unreadable" ? null : record;

  if (decided.outcome === "changed") {
    const pinned = pin === null ? null : stored?.keys.find((k) => k.publicKey === pin.publicKey);
    const formerKey = pinned
      ? { publicKey: pinned.publicKey, firstSeenAt: pinned.firstSeenAt, lastSeenAt: pinned.lastSeenAt }
      : opened
        ? { publicKey: opened.publicKey }
        : null;
    return [
      settle(
        "changed",
        key,
        opened?.decision ?? device?.decision ?? "none",
        true,
        record !== "unreadable",
        silent,
        formerKey,
      ),
      opened,
    ];
  }
  if (decided.outcome !== "trusted" && decided.outcome !== "first-sight") {
    return only(settle(decided.outcome, key, "none", false, false, silent));
  }

  const tofu = pinStore(owner);
  if (decided.pinAction === "first-seen") {
    const result = await tofu.checkKey(RECOVERY_KEY_PIN_NAME, key.publicKey);
    if (result.kind !== "first-seen" && result.kind !== "match") {
      return only(settle("unavailable", key, "none", false, false, silent));
    }
  } else if (decided.pinAction === "accept") {
    if (!(await tofu.acceptKey(RECOVERY_KEY_PIN_NAME, key.publicKey))) {
      return only(settle("unavailable", key, "none", false, false, silent));
    }
  } else {
    await tofu.checkKey(RECOVERY_KEY_PIN_NAME, key.publicKey);
  }

  const decision =
    decided.from === "record"
      ? opened!.decision
      : decided.from === "device"
        ? (device?.decision ?? "none")
        : "none";
  const noticeShown =
    decided.from === "record"
      ? opened!.noticeShown
      : decided.from === "device"
        ? !!device?.noticeShown
        : false;
  const recordRead = record !== "unreadable";
  const recordAgrees =
    !!opened &&
    opened.keyId.toLowerCase() === key.id.toLowerCase() &&
    opened.publicKey === key.publicKey &&
    opened.decision === decision &&
    opened.noticeShown === noticeShown;
  // A record that could not be read is not overwritten: a newer one may stand.
  if (
    recordRead &&
    !(await remember(owner, key, decision, noticeShown, recordAgrees))
  ) {
    return only(settle("unavailable", key, "none", false, false, silent));
  }
  // A key pinned at first sight is trusted from then on.
  return only(settle("trusted", key, decision, noticeShown, recordRead, silent));
}

/** The client showed the first-sight notice. */
export async function markRecoveryKeyNoticeShown(owner: PinOwner) {
  if (state.outcome !== "trusted" || !state.key) return;
  await remember(owner, state.key, state.decision, true);
  publish(settle("trusted", state.key, state.decision, true, state.recordRead, false));
}

/** The user's decision about the files made before. */
export async function setRecoveryKeyDecision(
  owner: PinOwner,
  decision: Exclude<RecoveryKeyDecision, "none">,
) {
  if (state.outcome !== "trusted" || !state.key) return;
  await remember(owner, state.key, decision, state.noticeShown);
  publish(settle("trusted", state.key, decision, state.noticeShown, state.recordRead, false));
}

/** The user trusts the changed key: it is pinned, and the decision carries over. */
export async function acceptChangedRecoveryKey(owner: PinOwner) {
  if (state.outcome !== "changed" || !state.key) return state;
  const key = state.key;
  if (!(await pinStore(owner).acceptKey(RECOVERY_KEY_PIN_NAME, key.publicKey))) {
    publish(settle("unavailable", key, "none", false, false, false));
    return state;
  }
  const decision = openedForChange?.decision ?? state.decision;
  openedForChange = null;
  await remember(owner, key, decision, true);
  publish(settle("trusted", key, decision, true, true, false));
  return state;
}

/** The user refuses the changed key: nothing is written, and the page does not ask again. */
export function refuseChangedRecoveryKey() {
  if (state.outcome !== "changed" || !state.key) return state;
  refusedKeyId = state.key.id;
  publish(
    settle("changed", state.key, state.decision, true, state.recordRead, false, state.formerKey),
  );
  return state;
}
