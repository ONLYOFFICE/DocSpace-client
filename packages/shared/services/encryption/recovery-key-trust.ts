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
  type RecoveryKeyOrigin,
  type RecoveryKeyPin,
  sealRecoveryKeyPin,
} from "./recovery-key-pin";
import { bindTrustStateKeyId, RECOVERY_KEY_PIN_NAME } from "./recovery-key-sender";
import { getTofuStore, keysEqual, sameKeyId, type TofuRecord } from "./tofu-store";

export { sameKeyId } from "./tofu-store";

/** The name of the pin in the peer-pin store: no UUID, so never a user's id. */
export {
  type OrganizationKeyResolver,
  RECOVERY_KEY_PIN_NAME,
  registerOrganizationKeyResolver,
  resolveOrganizationKey,
} from "./recovery-key-sender";

export type RecoveryKeyTrustOutcome =
  | "none"
  | "first-sight"
  | "trusted"
  | "changed"
  /** A former key whose words may be known to others is back: nobody is asked about it. */
  | "withdrawn"
  | "unavailable";

/** The recovery key of the files settings; a disabled one is written for nowhere. */
export type SeenRecoveryKey = { id: string; publicKey: string; disabled?: boolean };

/** The device's pin: null without one, "unreadable" when the store fails. */
export type DevicePin =
  | {
      publicKey: string;
      keyId?: string;
      lastSeenAt: number;
      /** The time of the last record the device opened and took or wrote. */
      recordWrittenAt?: number;
    }
  | null
  | "unreadable";

/** The opened record: null when there is none, "unreadable" when the read failed. */
export type OpenedRecord = RecoveryKeyPin | null | "unreadable";

/** What the server holds: "unopenable" gives no trust, as no record does, but stays until the user answers. */
type StoredRecord = OpenedRecord | "unopenable";

export type TrustDecision = {
  outcome: RecoveryKeyTrustOutcome;
  /** What to do with the pin: make it, accept the key, or mark it seen. */
  pinAction: "first-seen" | "accept" | "seen" | null;
  /** Where the decision about existing files and the notice mark come from. */
  from: "record" | "device" | "none";
  /** A fresh record names another key than the pinned one of the settings: read the settings again, write nothing. */
  rereadSettings?: boolean;
};

export const sameKey = (a: SeenRecoveryKey | null, b: SeenRecoveryKey) =>
  !!a && sameKeyId(a.id, b.id) && keysEqual(a.publicKey, b.publicKey);

const pinMatches = (pin: DevicePin, key: SeenRecoveryKey) =>
  pin !== null &&
  pin !== "unreadable" &&
  keysEqual(pin.publicKey, key.publicKey) &&
  (pin.keyId === undefined || sameKeyId(pin.keyId, key.id));

const recordNames = (record: OpenedRecord, key: SeenRecoveryKey) =>
  record !== null &&
  record !== "unreadable" &&
  sameKey({ id: record.keyId, publicKey: record.publicKey }, key);

/**
 * The record, or null when it was written before the last record the device
 * knows; a pin that remembers no such time uses the last sight of its key.
 */
// Spec: encryption-core, "A pin record older than the last one the device knows is ignored"
export function freshRecord(pin: DevicePin, record: OpenedRecord): OpenedRecord {
  if (record === null || record === "unreadable") return record;
  if (pin === null || pin === "unreadable") return record;
  return record.writtenAt < (pin.recordWrittenAt ?? pin.lastSeenAt) ? null : record;
}

/** The table of design decision 2: the published key, the device's pin and the opened record. */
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
  const fresh = freshRecord(pin, record);
  if (pinMatches(pin, key)) {
    if (recordNames(fresh, key)) {
      return { outcome: "trusted", pinAction: "seen", from: "record" };
    }
    return fresh === null
      ? { outcome: "trusted", pinAction: "seen", from: "device" }
      : { outcome: "trusted", pinAction: "seen", from: "device", rereadSettings: true };
  }
  // A device pinned to another key follows only a change the user confirmed.
  return recordNames(fresh, key) && (fresh as RecoveryKeyPin).origin === "confirmed"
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
  /** For a changed key the device knew before the present one: when it was last seen. */
  returnedLastSeenAt?: number;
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
bindTrustStateKeyId(() => state.key?.id);
const listeners = new Set<(next: RecoveryKeyTrustState) => void>();
const reviewListeners = new Set<() => void>();
const settingsStaleListeners = new Set<() => void>();

/** Sets the state of the page and tells every subscriber. */
function publish(next: RecoveryKeyTrustState) {
  state = next;
  Array.from(listeners).forEach((listener) => listener(next));
}

/** The state an action leads to, unless trust ended or another key came while it was written. */
// Spec: encryption-core, "Trust in the recovery key ends with its conditions"
function publishFor(startedAt: number, key: SeenRecoveryKey, next: RecoveryKeyTrustState) {
  if (endings === startedAt && sameKey(state.key, key)) publish(next);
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

/** The files settings may carry another recovery key than the page holds: the page reads them again. */
export function onRecoveryKeySettingsStale(listener: () => void) {
  settingsStaleListeners.add(listener);
  return () => {
    settingsStaleListeners.delete(listener);
  };
}

export function announceSettingsStale() {
  Array.from(settingsStaleListeners).forEach((listener) => listener());
}

/**
 * A file-key write named the recovery key among the recipients it skipped:
 * the settings may carry another key, so the page reads them again.
 */
// Spec: encryption-core, "A replaced recovery key stops being active at once"
export function noteRecoveryKeySkipped(
  skippedUserIds: ReadonlyArray<string | number> | undefined,
  keyId: string,
): boolean {
  const skipped = (skippedUserIds ?? []).some((id) => sameKeyId(String(id), keyId));
  if (skipped) announceSettingsStale();
  return skipped;
}
// The record opened for a changed key, kept for its acceptance.
let openedForChange: RecoveryKeyPin | null = null;
// A change refused stays refused for the page.
let refusedKeyId: string | null = null;
// Only the latest decision sets the state: an earlier one still running is dropped.
let latest = 0;
// The key of the latest decision: until it settles, the state may still hold the key before it.
let deciding: SeenRecoveryKey | null = null;
/** The key of the state, or null when a decision about another one is running: no action may drop that one. */
// Spec: encryption-core, "An earlier trust decision does not replace a later state"
const settledKey = () => (state.key && sameKey(deciding, state.key) ? state.key : null);
let running: Promise<unknown> = Promise.resolve();
const DECISION_WAIT_MS = 5000;

/** Waits for the decision about the key that is running, if any, for five seconds at most. */
// Spec: encryption-core, "Upload, creation and copy write an entry for the trusted recovery key"
export async function waitForRecoveryKeyTrust(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, DECISION_WAIT_MS);
  });
  const decided = async () => {
    let seen: Promise<unknown>;
    do {
      seen = running;
      await seen;
    } while (seen !== running);
  };
  await Promise.race([decided(), limit]);
  clearTimeout(timer);
}
// Counts the ends of trust, so that a question asked before one is not answered after it.
let endings = 0;
// Whether the page may write the record unasked: only over none or one that opened.
let writesUnasked = false;
// The question that waits and, once a person answered, the answer for the page.
const issuedAnswers = new Map<string, Promise<boolean>>();
const refusedIssuedKeys = new Set<string>();

/** Whether this device holds a pin of the key that the user confirmed, in this tab or elsewhere. */
export async function isRecoveryKeyConfirmed(userId: string, keyId: string): Promise<boolean> {
  const stored = await getTofuStore(userId).readRecordOf(RECOVERY_KEY_PIN_NAME);
  return !!stored?.keys.some((k) => k.origin === "confirmed" && sameKeyId(k.keyId, keyId));
}

// Spec: encryption-core, "An issued file key waits for a confirmed pin of the recovery key"
export function trustIssuedRecoveryKey(
  owner: PinOwner,
  keyId: string,
  /** The person's answer about this key; null when the question went away without one. */
  confirm: (key: SeenRecoveryKey) => Promise<boolean | null>,
): Promise<boolean> {
  const id = keyId.toLowerCase();
  const asked = issuedAnswers.get(id);
  if (asked) return asked;
  let answered = false;
  const answer = (async () => {
    await running;
    const stored = await pinStore(owner).readRecordOf(RECOVERY_KEY_PIN_NAME);
    if (stored === undefined) return false;
    const pinned = (stored?.keys.length ?? 0) > 0;
    if (stored?.keys.some((k) => k.origin === "confirmed" && sameKeyId(k.keyId, keyId))) {
      return true;
    }
    // Spec: encryption-core, "The dialog for an issued file accepts no changed recovery key"
    const key = state.key;
    if (state.outcome !== "trusted" || !key || !sameKeyId(key.id, keyId)) return false;
    if (sameKeyId(refusedKeyId, keyId)) return false;
    const askedAt = endings;
    const trusted = await confirm(key);
    if (trusted === null || endings !== askedAt) return false;
    // Confirmed elsewhere while the question was open: nothing is left to write or to refuse.
    if (await isRecoveryKeyConfirmed(owner.userId, keyId)) return endings === askedAt;
    if (state.outcome !== "trusted" || !sameKey(settledKey(), key)) return false;
    answered = !trusted;
    if (!trusted) {
      refusedIssuedKeys.add(id);
      return false;
    }
    latest += 1;
    if (!(await pinKey(owner, key, "confirmed"))) return false;
    answered = true;
    openedForChange = null;
    const decision = pinned ? state.decision : "none";
    const noticeShown = pinned ? state.noticeShown : true;
    await remember(owner, key, decision, noticeShown, { origin: "confirmed", asked: true });
    publishFor(
      askedAt,
      key,
      settle("trusted", key, decision, noticeShown, state.recordRead, false),
    );
    return true;
  })();
  issuedAnswers.set(id, answer);
  const forgetUnanswered = () => {
    if (!answered && issuedAnswers.get(id) === answer) issuedAnswers.delete(id);
  };
  answer.then(forgetUnanswered, forgetUnanswered);
  return answer;
}

/** The user acts on an encrypted file: a refused key of an issued file may be asked about again. */
// Spec: encryption-core, "An issued file key waits for a confirmed pin of the recovery key"
export function askIssuedKeyAgain(): void {
  refusedIssuedKeys.forEach((id) => issuedAnswers.delete(id));
  refusedIssuedKeys.clear();
}

/** The key upload and the pass may wrap for: only a trusted one that is active. */
export function getTrustedRecoveryKey(): SeenRecoveryKey | null {
  return state.outcome === "trusted" && !state.key?.disabled ? state.key : null;
}

export function getRecoveryKeyTrustState(): RecoveryKeyTrustState {
  return state;
}

/** Forgets the state of the page, as a reload does. */
export function resetRecoveryKeyTrust(): void {
  endRecoveryKeyTrust();
  refusedKeyId = null;
  issuedAnswers.clear();
  refusedIssuedKeys.clear();
}

/**
 * Ends trust on the page: the key left the settings, stopped being active or
 * the personal key locked. A decision still running is dropped; a refused
 * change stays refused for the page.
 */
// Spec: encryption-core, "Trust in the recovery key ends with its conditions"
export function endRecoveryKeyTrust(): void {
  latest += 1;
  endings += 1;
  if (state !== EMPTY) publish(EMPTY);
  openedForChange = null;
}

const pinStore = (owner: PinOwner) => getTofuStore(owner.userId);

const pinKey = (owner: PinOwner, key: SeenRecoveryKey, origin: RecoveryKeyOrigin) =>
  pinStore(owner).acceptKey(RECOVERY_KEY_PIN_NAME, key.publicKey, { keyId: key.id, origin });

const devicePinOf = (record: TofuRecord | null | undefined): DevicePin => {
  if (record === undefined) return "unreadable";
  if (record === null) return null;
  let latest = record.keys[0];
  for (const entry of record.keys) {
    if (entry.lastSeenAt >= latest.lastSeenAt) latest = entry;
  }
  return {
    publicKey: latest.publicKey,
    keyId: latest.keyId,
    lastSeenAt: latest.lastSeenAt,
    recordWrittenAt: record.extras?.recordWrittenAt,
  };
};

async function readRecord(owner: PinOwner): Promise<StoredRecord> {
  try {
    const { value } = await getRecoveryKeyPin();
    return value ? ((await openRecoveryKeyPin(value, owner)) ?? "unopenable") : null;
  } catch {
    return "unreadable";
  }
}

/** Seals and stores the record and what the device remembers; false when the device's write fails. */
// Spec: encryption-core, "The pin of the recovery key is recorded for the user's other devices"
async function remember(
  owner: PinOwner,
  key: SeenRecoveryKey,
  decision: RecoveryKeyDecision,
  noticeShown: boolean,
  options: {
    /** Without it, the origin the device remembers for this key. */
    origin?: RecoveryKeyOrigin;
    /** The record already says all this: only the device is told. */
    taken?: RecoveryKeyPin;
    /** The user answered: the record is written whatever stands on the server. */
    asked?: boolean;
  } = {},
): Promise<boolean> {
  const tofu = pinStore(owner);
  const known = await tofu.readRecordOf(RECOVERY_KEY_PIN_NAME);
  const pin = known?.keys.find(
    (k) => keysEqual(k.publicKey, key.publicKey) && sameKeyId(k.keyId, key.id),
  );
  // A record seen for the first time never lowers a confirmed pin of the same key.
  const origin =
    pin?.origin === "confirmed"
      ? "confirmed"
      : (options.taken?.origin ?? options.origin ?? pin?.origin ?? "first-seen");
  const marked = { publicKey: key.publicKey, keyId: key.id, origin };
  const lastWrittenAt = known?.extras?.recordWrittenAt ?? 0;
  // A stored record is announced to every page of the user, this one too:
  // writing an unchanged one would have them answer each other.
  // Spec: private-rooms/encryption-core, "A record stored elsewhere is read again"
  if (options.taken) {
    return tofu.setExtras(
      RECOVERY_KEY_PIN_NAME,
      {
        decision,
        noticeShown,
        recordWrittenAt: Math.max(options.taken.writtenAt, lastWrittenAt),
      },
      marked,
    );
  }
  if (!options.asked && !writesUnasked) {
    return tofu.setExtras(
      RECOVERY_KEY_PIN_NAME,
      { decision, noticeShown, recordWrittenAt: known?.extras?.recordWrittenAt },
      marked,
    );
  }
  // The device's own writes never go back in time, whatever its clock says.
  const writtenAt = Math.max(Date.now(), lastWrittenAt + 1);
  const stored = await tofu.setExtras(
    RECOVERY_KEY_PIN_NAME,
    { decision, noticeShown, recordWrittenAt: writtenAt },
    marked,
  );
  try {
    await setRecoveryKeyPin(
      await sealRecoveryKeyPin(
        { decision, noticeShown, origin, writtenAt, keyId: key.id, publicKey: key.publicKey },
        owner,
      ),
    );
    writesUnasked = true;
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
  returnedLastSeenAt?: number,
): RecoveryKeyTrustState {
  const asks = !silent && outcome === "trusted" && !key?.disabled;
  return {
    outcome,
    key,
    decision,
    noticeShown,
    recordRead,
    showNotice: asks && !noticeShown,
    askDecision: asks && recordRead && decision === "none",
    raiseChangeDialog:
      !silent && outcome === "changed" && key !== null && !sameKeyId(key.id, refusedKeyId),
    formerKey,
    returnedLastSeenAt,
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
  // Spec: encryption-core, "Trust in the recovery key ends with its conditions"
  if (
    !!state.key?.disabled !== !!key?.disabled ||
    (state.key && key && !sameKey(state.key, key))
  ) {
    endRecoveryKeyTrust();
  }
  latest += 1;
  deciding = key;
  const run = latest;
  const pending = decide(key, owner, silent, () => run !== latest);
  running = pending.catch(() => undefined);
  const [result, opened, rereadSettings] = await pending;
  if (run === latest) {
    publish(result);
    openedForChange = result.outcome === "changed" ? opened : null;
    // Spec: encryption-core, "A newer record that names another key is answered by reading the settings again"
    if (rereadSettings) announceSettingsStale();
  }
  return state;
}

/** The state the key of the settings comes to, with the record opened for a changed key. */
async function decide(
  key: SeenRecoveryKey | null,
  owner: PinOwner | null,
  silent: boolean,
  /** A later decision or an action of the user came after this one: it writes nothing. */
  // Spec: encryption-core, "An earlier trust decision does not replace a later state"
  superseded: () => boolean,
): Promise<[RecoveryKeyTrustState, RecoveryKeyPin | null, boolean]> {
  const only = (s: RecoveryKeyTrustState): [RecoveryKeyTrustState, null, false] => [
    s,
    null,
    false,
  ];
  if (!key || !owner) return only(settle("none", null, "none", false, false, silent));

  const stored = await pinStore(owner).readRecordOf(RECOVERY_KEY_PIN_NAME);
  const pin = devicePinOf(stored);
  if (pin === "unreadable") {
    return only(settle("unavailable", key, "none", false, false, silent));
  }
  const read = await readRecord(owner);
  if (superseded()) return only(EMPTY);
  // Spec: encryption-core, "A former key whose words may be known is not accepted again"
  if (
    stored?.keys.some(
      (k) =>
        k.phraseMayBeKnown &&
        (sameKeyId(k.keyId, key.id) || keysEqual(k.publicKey, key.publicKey)),
    )
  ) {
    return only(settle("withdrawn", key, "none", true, false, silent));
  }
  writesUnasked = read !== "unreadable" && read !== "unopenable";
  const record = read === "unopenable" ? null : read;
  const decided = decideRecoveryKeyTrust(key, pin, record);
  const device = stored?.extras;
  const fresh = freshRecord(pin, record);
  const opened = fresh === "unreadable" ? null : fresh;

  if (decided.outcome === "changed") {
    const pinned = pin === null ? null : stored?.keys.find((k) => k.publicKey === pin.publicKey);
    const formerKey = pinned
      ? { publicKey: pinned.publicKey, firstSeenAt: pinned.firstSeenAt, lastSeenAt: pinned.lastSeenAt }
      : opened
        ? { publicKey: opened.publicKey }
        : null;
    // Spec: private-rooms/key-management, "Recovery-key change dialog"
    const returned = stored?.keys.find(
      (k) => keysEqual(k.publicKey, key.publicKey) && k.publicKey !== pinned?.publicKey,
    );
    return [
      settle(
        "changed",
        key,
        opened?.decision ?? device?.decision ?? "none",
        true,
        record !== "unreadable",
        silent,
        formerKey,
        returned?.lastSeenAt,
      ),
      opened,
      false,
    ];
  }
  if (decided.outcome !== "trusted" && decided.outcome !== "first-sight") {
    return only(settle(decided.outcome, key, "none", false, false, silent));
  }

  const tofu = pinStore(owner);
  if (decided.pinAction === "first-seen") {
    const result = await tofu.checkKey(RECOVERY_KEY_PIN_NAME, key.publicKey, {
      keyId: key.id,
      origin: "first-seen",
    });
    if (result.kind !== "first-seen" && result.kind !== "match") {
      return only(settle("unavailable", key, "none", false, false, silent));
    }
  } else if (decided.pinAction === "accept") {
    if (!(await pinKey(owner, key, opened!.origin))) {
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
  const trusted = settle("trusted", key, decision, noticeShown, recordRead, silent);
  // The record names another key: the settings are read again and nothing is written.
  if (decided.rereadSettings) return [trusted, null, true];
  // An earlier record that says the same is not written over: this page's own later write may be on its way.
  // Spec: private-rooms/encryption-core, "A record stored elsewhere is read again"
  const origin = stored?.keys.find(
    (k) => keysEqual(k.publicKey, key.publicKey) && sameKeyId(k.keyId, key.id),
  )?.origin;
  const saysTheSame =
    recordNames(record, key) &&
    (record as RecoveryKeyPin).decision === decision &&
    (record as RecoveryKeyPin).noticeShown === noticeShown &&
    (record as RecoveryKeyPin).origin === (origin ?? "first-seen");
  const taken =
    decided.from === "record" ? opened! : saysTheSame ? (record as RecoveryKeyPin) : undefined;
  if (superseded()) return only(EMPTY);
  // A record that could not be read is not overwritten: a newer one may stand.
  if (
    recordRead &&
    !(await remember(owner, key, decision, noticeShown, {
      taken,
      origin: decided.from === "none" ? "first-seen" : undefined,
    }))
  ) {
    return only(settle("unavailable", key, "none", false, false, silent));
  }
  // A key pinned at first sight is trusted from then on.
  return only(trusted);
}

/** The client showed the first-sight notice. */
export async function markRecoveryKeyNoticeShown(owner: PinOwner) {
  const key = settledKey();
  if (state.outcome !== "trusted" || !key) return;
  latest += 1;
  const startedAt = endings;
  const { decision, recordRead } = state;
  await remember(owner, key, decision, true);
  publishFor(startedAt, key, settle("trusted", key, decision, true, recordRead, false));
}

/** The user's decision about the files made before, given for the key `shown`. */
// Spec: encryption-core, "The dialog for an issued file accepts no changed recovery key"
export async function setRecoveryKeyDecision(
  owner: PinOwner,
  shown: SeenRecoveryKey,
  decision: Exclude<RecoveryKeyDecision, "none">,
) {
  const key = settledKey();
  if (state.outcome !== "trusted" || !key || !sameKey(key, shown)) return;
  latest += 1;
  const startedAt = endings;
  const { noticeShown, recordRead } = state;
  await remember(owner, key, decision, noticeShown, { asked: true });
  publishFor(startedAt, key, settle("trusted", key, decision, noticeShown, recordRead, false));
}

/** The user trusts the changed key `shown`: it is pinned, and the decision carries over. */
export async function acceptChangedRecoveryKey(owner: PinOwner, shown: SeenRecoveryKey) {
  const key = settledKey();
  if (state.outcome !== "changed" || !key || !sameKey(key, shown)) return state;
  latest += 1;
  const startedAt = endings;
  const decision = openedForChange?.decision ?? state.decision;
  if (!(await pinKey(owner, key, "confirmed"))) {
    publishFor(startedAt, key, settle("unavailable", key, "none", false, false, false));
    return state;
  }
  openedForChange = null;
  await remember(owner, key, decision, true, { origin: "confirmed", asked: true });
  publishFor(startedAt, key, settle("trusted", key, decision, true, true, false));
  return state;
}

/** The user refuses the changed key `shown`: nothing is written, and the page does not ask again. */
export function refuseChangedRecoveryKey(shown: SeenRecoveryKey) {
  const key = settledKey();
  if (state.outcome !== "changed" || !key || !sameKey(key, shown)) return state;
  latest += 1;
  refusedKeyId = key.id;
  publish(
    settle(
      "changed",
      key,
      state.decision,
      true,
      state.recordRead,
      false,
      state.formerKey,
      state.returnedLastSeenAt,
    ),
  );
  return state;
}
