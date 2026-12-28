// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const server = vi.hoisted(() => ({ value: undefined as string | undefined, fails: false }));
const getRecoveryKeyPin = vi.hoisted(() =>
  vi.fn(async () => {
    if (server.fails) throw new Error("Network Error");
    return server.value === undefined ? {} : { value: server.value };
  }),
);
const setRecoveryKeyPin = vi.hoisted(() =>
  vi.fn(async (value: string) => {
    server.value = value;
    return { value };
  }),
);
vi.mock("../../../api/privacy", () => ({ getRecoveryKeyPin, setRecoveryKeyPin }));

import { generateIdentityKeyPair } from "../identity";
import {
  openRecoveryKeyPin,
  type PinOwner,
  type RecoveryKeyPin,
  sealRecoveryKeyPin,
} from "../recovery-key-pin";
import {
  askIssuedKeyAgain,
  acceptChangedRecoveryKey,
  decideRecoveryKeyTrust,
  endRecoveryKeyTrust,
  getRecoveryKeyTrustState,
  getTrustedRecoveryKey,
  markRecoveryKeyNoticeShown,
  onRecoveryKeySettingsStale,
  RECOVERY_KEY_PIN_NAME,
  refuseChangedRecoveryKey,
  resetRecoveryKeyTrust,
  resolveRecoveryKeyTrust,
  type SeenRecoveryKey,
  setRecoveryKeyDecision,
  trustIssuedRecoveryKey,
  waitForRecoveryKeyTrust,
} from "../recovery-key-trust";
import {
  getTofuStore,
  resetTofuStores,
  type TofuRecordExtras,
  TofuStore,
} from "../tofu-store";
import { arrayBufferToBase64 } from "../utils";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const keyOf = (id: string, byte: number): SeenRecoveryKey => ({
  id,
  publicKey: arrayBufferToBase64(new Uint8Array(32).fill(byte)),
});
const KEY_A = keyOf("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", 1);
const KEY_B = keyOf("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", 2);

let owner: PinOwner;
const store = () => getTofuStore(USER_ID);

/** The record as the server holds it, opened. */
const recordOnServer = async () =>
  server.value === undefined ? null : openRecoveryKeyPin(server.value, owner);

/** A record sealed by the user, as another device of theirs wrote it. */
const writeRecord = async (key: SeenRecoveryKey, over: Partial<RecoveryKeyPin> = {}) => {
  server.value = await sealRecoveryKeyPin(
    {
      decision: "none",
      noticeShown: true,
      writtenAt: Date.now(),
      keyId: key.id,
      publicKey: key.publicKey,
      ...over,
    },
    owner,
  );
};

/** A pin this device made earlier, with what it remembers next to it. */
const pinOnDevice = async (
  key: SeenRecoveryKey,
  extras: Omit<TofuRecordExtras, "keyId"> = {},
) => {
  await store().checkKey(RECOVERY_KEY_PIN_NAME, key.publicKey);
  await store().setExtras(RECOVERY_KEY_PIN_NAME, { keyId: key.id, ...extras });
};

/** The key this device pinned last. */
const lastPin = async () => (await store().readKeys(RECOVERY_KEY_PIN_NAME))?.at(-1);

const resolveFor = (key: SeenRecoveryKey | null, silent = false) =>
  resolveRecoveryKeyTrust(key, owner, silent);

beforeAll(async () => {
  owner = { userId: USER_ID, keyPair: await generateIdentityKeyPair() };
});

afterEach(() => {
  resetRecoveryKeyTrust();
  resetTofuStores();
  server.value = undefined;
  server.fails = false;
  vi.restoreAllMocks();
});

describe("The table of the trust decision", () => {
  const pinA = { publicKey: KEY_A.publicKey, keyId: KEY_A.id, lastSeenAt: 1000 };
  const recordOf = (
    key: SeenRecoveryKey,
    writtenAt = 2000,
    origin: "first-seen" | "confirmed" = "first-seen",
  ): RecoveryKeyPin => ({
    decision: "allowed",
    noticeShown: true,
    origin,
    writtenAt,
    keyId: key.id,
    publicKey: key.publicKey,
  });

  it.each([
    ["pin unreadable: unavailable", "unreadable", recordOf(KEY_A), KEY_A, "unavailable", null, "none"],
    ["no pin, no record: first sight", null, null, KEY_A, "first-sight", "first-seen", "none"],
    ["no pin, record of the settings key seen for the first time: trusted", null, recordOf(KEY_A), KEY_A, "trusted", "accept", "record"],
    ["no pin, record of the settings key confirmed: trusted", null, recordOf(KEY_A, 2000, "confirmed"), KEY_A, "trusted", "accept", "record"],
    ["no pin, record of another key: changed", null, recordOf(KEY_B), KEY_A, "changed", null, "none"],
    ["pin equals, record of the settings key: trusted by the record", pinA, recordOf(KEY_A), KEY_A, "trusted", "seen", "record"],
    ["pin equals, no record: trusted by the device", pinA, null, KEY_A, "trusted", "seen", "device"],
    ["pin equals, stale record of the settings key: trusted by the device", pinA, recordOf(KEY_A, 500), KEY_A, "trusted", "seen", "device"],
    ["pin equals, stale record of another key: trusted by the device", pinA, recordOf(KEY_B, 500), KEY_A, "trusted", "seen", "device"],
    ["pin differs, fresh confirmed record of the settings key: trusted", pinA, recordOf(KEY_B, 2000, "confirmed"), KEY_B, "trusted", "accept", "record"],
    ["pin differs, fresh record of the settings key seen for the first time: changed", pinA, recordOf(KEY_B), KEY_B, "changed", null, "none"],
    ["pin differs, stale confirmed record: changed", pinA, recordOf(KEY_B, 500, "confirmed"), KEY_B, "changed", null, "none"],
    ["pin differs, no record: changed", pinA, null, KEY_B, "changed", null, "none"],
    ["record read failed, pin equals: trusted for new files", pinA, "unreadable", KEY_A, "trusted", "seen", "device"],
    ["record read failed, no pin: unavailable", null, "unreadable", KEY_A, "unavailable", null, "none"],
  ] as const)("%s", (_name, pin, record, key, outcome, pinAction, from) => {
    const decided = decideRecoveryKeyTrust(key, pin as never, record as never);
    expect(decided).toMatchObject({ outcome, pinAction, from });
    expect(decided.rereadSettings).toBeUndefined();
  });

  it("pin equals, fresh record of another key: trusted by the device, settings read again", () => {
    expect(decideRecoveryKeyTrust(KEY_A, pinA, recordOf(KEY_B))).toEqual({
      outcome: "trusted",
      pinAction: "seen",
      from: "device",
      rereadSettings: true,
    });
  });

  it("compares key ids without regard to case", () => {
    const upper = { ...KEY_A, id: KEY_A.id.toUpperCase() };
    expect(decideRecoveryKeyTrust(upper, pinA, recordOf(KEY_A)).from).toBe("record");
  });

  it("uses the remembered time of the last record before the last sight of the pin", () => {
    const remembered = { ...pinA, lastSeenAt: 500, recordWrittenAt: 3000 };
    expect(decideRecoveryKeyTrust(KEY_A, remembered, recordOf(KEY_A, 2000)).from).toBe(
      "device",
    );
  });

  it("no key in the settings: none", () => {
    expect(decideRecoveryKeyTrust(null, null, null).outcome).toBe("none");
  });
});

describe("The recovery key is pinned per user under a constant name", () => {
  it("First sight", async () => {
    const state = await resolveFor(KEY_A);

    expect(state.outcome).toBe("trusted");
    expect(getTrustedRecoveryKey()).toEqual(KEY_A);
    const pinned = await store().readRecordOf(RECOVERY_KEY_PIN_NAME);
    expect(pinned?.keys.map((k) => k.publicKey)).toEqual([KEY_A.publicKey]);
    expect(pinned?.keys[0].keyId).toBe(KEY_A.id);
    // Never under the id of the key.
    expect(await store().readRecordOf(KEY_A.id)).toBeNull();
  });

  it("Same key seen again", async () => {
    await pinOnDevice(KEY_A, { decision: "none", noticeShown: true });
    await writeRecord(KEY_A);

    const state = await resolveFor(KEY_A);

    expect(state).toMatchObject({
      outcome: "trusted",
      showNotice: false,
      raiseChangeDialog: false,
    });
  });

  it("New id on the same portal", async () => {
    await pinOnDevice(KEY_A, { noticeShown: true });
    await writeRecord(KEY_A);
    const sameKeyNewId = { ...KEY_A, id: KEY_B.id };

    const state = await resolveFor(sameKeyNewId);

    expect(state.outcome).toBe("changed");
    expect(getTrustedRecoveryKey()).toBeNull();
    expect((await lastPin())?.keyId).toBe(KEY_A.id);
  });

  it("Pin store cannot be read", async () => {
    vi.spyOn(TofuStore.prototype, "readRecordOf").mockResolvedValue(undefined);

    const state = await resolveFor(KEY_A);

    expect(state.outcome).toBe("unavailable");
    expect(getTrustedRecoveryKey()).toBeNull();
    expect(setRecoveryKeyPin).not.toHaveBeenCalled();
  });

  it("Pin cannot be stored at first sight", async () => {
    vi.spyOn(TofuStore.prototype, "checkKey").mockResolvedValue({ kind: "unavailable" });

    expect((await resolveFor(KEY_A)).outcome).toBe("unavailable");
    expect(getTrustedRecoveryKey()).toBeNull();
    expect(setRecoveryKeyPin).not.toHaveBeenCalled();
  });

  it("Pin of the user's record cannot be stored", async () => {
    await writeRecord(KEY_A);
    vi.spyOn(TofuStore.prototype, "acceptKey").mockResolvedValue(false);

    expect((await resolveFor(KEY_A)).outcome).toBe("unavailable");
    expect(getTrustedRecoveryKey()).toBeNull();
  });

  it("Personal key locked", async () => {
    const state = await resolveRecoveryKeyTrust(KEY_A, null);

    expect(state.outcome).toBe("none");
    expect(getRecoveryKeyPin).not.toHaveBeenCalled();
    expect(await store().readRecordOf(RECOVERY_KEY_PIN_NAME)).toBeNull();
  });
});

describe("The pin of the recovery key is recorded for the user's other devices", () => {
  it("Record written at first sight", async () => {
    await resolveFor(KEY_A);

    expect(await recordOnServer()).toMatchObject({
      keyId: KEY_A.id,
      publicKey: KEY_A.publicKey,
      decision: "none",
      noticeShown: false,
    });
    expect(getRecoveryKeyTrustState().showNotice).toBe(true);

    await markRecoveryKeyNoticeShown(owner);
    expect((await recordOnServer())?.noticeShown).toBe(true);
  });

  it("Second device", async () => {
    await writeRecord(KEY_A, { decision: "allowed", noticeShown: true });

    const state = await resolveFor(KEY_A);

    expect(state).toMatchObject({
      outcome: "trusted",
      decision: "allowed",
      showNotice: false,
      raiseChangeDialog: false,
    });
    expect(
      (await store().readRecordOf(RECOVERY_KEY_PIN_NAME))?.keys[0].source,
    ).toBe("accepted");
  });

  it("Record names another key", async () => {
    await writeRecord(KEY_B);

    const state = await resolveFor(KEY_A);

    expect(state.outcome).toBe("changed");
    expect(state.raiseChangeDialog).toBe(true);
    expect(await store().readRecordOf(RECOVERY_KEY_PIN_NAME)).toBeNull();
  });

  it("Record that does not open", async () => {
    server.value = "not a sealed record";
    const firstSight = await resolveFor(KEY_A);
    expect(firstSight.outcome).toBe("trusted");
    expect(firstSight.showNotice).toBe(true);

    resetRecoveryKeyTrust();
    server.value = "not a sealed record";
    await store().setExtras(RECOVERY_KEY_PIN_NAME, {
      keyId: KEY_A.id,
      decision: "declined",
      noticeShown: true,
    });
    const pinned = await resolveFor(KEY_A);
    expect(pinned).toMatchObject({ outcome: "trusted", decision: "declined" });
  });

  it("Record that does not open is kept", async () => {
    server.value = "not a sealed record";

    // The page starts, pins the key at first sight and shows the notice.
    expect((await resolveFor(KEY_A)).showNotice).toBe(true);
    await markRecoveryKeyNoticeShown(owner);
    // The page opens again on the pinned device.
    endRecoveryKeyTrust();
    const again = await resolveFor(KEY_A);

    expect(setRecoveryKeyPin).not.toHaveBeenCalled();
    expect(await lastPin()).toMatchObject({ keyId: KEY_A.id, origin: "first-seen" });
    expect(again).toMatchObject({ outcome: "trusted", noticeShown: true });
  });

  it("User answers while the record does not open: existing files", async () => {
    server.value = "not a sealed record";
    await resolveFor(KEY_A);

    await setRecoveryKeyDecision(owner, KEY_A, "allowed");
    expect(await recordOnServer()).toMatchObject({ keyId: KEY_A.id, decision: "allowed" });

    // The record is the user's own again, so the notice is written into it.
    await markRecoveryKeyNoticeShown(owner);
    expect((await recordOnServer())?.noticeShown).toBe(true);
  });

  it("User answers while the record does not open: the key confirmed", async () => {
    server.value = "not a sealed record";
    await resolveFor(KEY_A);

    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, async () => true)).toBe(true);

    expect(await recordOnServer()).toMatchObject({ keyId: KEY_A.id, origin: "confirmed" });
  });

  it("User answers while the record does not open: a changed key", async () => {
    await pinOnDevice(KEY_A, { noticeShown: true });
    server.value = "not a sealed record";
    await resolveFor(KEY_B);
    expect(setRecoveryKeyPin).not.toHaveBeenCalled();

    await acceptChangedRecoveryKey(owner, KEY_B);

    expect(await recordOnServer()).toMatchObject({ keyId: KEY_B.id, origin: "confirmed" });
  });

  it("Record older than the device's pin", async () => {
    await writeRecord(KEY_B, { writtenAt: Date.now() - 60_000, origin: "confirmed" });
    await pinOnDevice(KEY_A, { noticeShown: true, recordWrittenAt: Date.now() });

    const state = await resolveFor(KEY_B);

    expect(state.outcome).toBe("changed");
    expect(
      (await store().readRecordOf(RECOVERY_KEY_PIN_NAME))?.keys.map((k) => k.publicKey),
    ).toEqual([KEY_A.publicKey]);
  });

  it("Record cannot be read", async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });
    server.fails = true;

    const state = await resolveFor(KEY_A);

    expect(state).toMatchObject({
      outcome: "trusted",
      recordRead: false,
      askDecision: false,
      showNotice: false,
    });
    expect(setRecoveryKeyPin).not.toHaveBeenCalled();

    // Without a pin, no first sight is declared.
    resetRecoveryKeyTrust();
    resetTofuStores();
    expect((await resolveFor(KEY_A)).outcome).toBe("unavailable");
  });
});

describe("A changed recovery key is used only after the user confirms it", () => {
  const changed = async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });
    await writeRecord(KEY_A, { decision: "allowed" });
    return resolveFor(KEY_B);
  };

  it("Upload while a change waits", async () => {
    await changed();

    expect(getTrustedRecoveryKey()).toBeNull();
  });

  it("Change accepted", async () => {
    await changed();

    await acceptChangedRecoveryKey(owner, KEY_B);

    expect(getTrustedRecoveryKey()).toEqual(KEY_B);
    expect(await recordOnServer()).toMatchObject({ keyId: KEY_B.id });
    expect((await lastPin())?.keyId).toBe(KEY_B.id);
  });

  it("Change accepted and its pin cannot be stored", async () => {
    await changed();
    const before = server.value;
    vi.spyOn(TofuStore.prototype, "acceptKey").mockResolvedValue(false);

    expect((await acceptChangedRecoveryKey(owner, KEY_B)).outcome).toBe("unavailable");
    expect(getTrustedRecoveryKey()).toBeNull();
    expect(server.value).toBe(before);
  });

  it("Change refused", async () => {
    await changed();
    const before = server.value;

    const state = refuseChangedRecoveryKey(KEY_B);

    expect(state.raiseChangeDialog).toBe(false);
    expect(getTrustedRecoveryKey()).toBeNull();
    expect(server.value).toBe(before);
    // The page does not ask again.
    expect((await resolveFor(KEY_B)).raiseChangeDialog).toBe(false);
  });

  it("Accepted on another device", async () => {
    await pinOnDevice(KEY_A, { noticeShown: true });
    await writeRecord(KEY_B, { writtenAt: Date.now() + 1000, origin: "confirmed" });

    const state = await resolveFor(KEY_B);

    expect(state.outcome).toBe("trusted");
    expect(state.raiseChangeDialog).toBe(false);
    expect(getTrustedRecoveryKey()).toEqual(KEY_B);
  });

  it("Seen for the first time on another device", async () => {
    await pinOnDevice(KEY_A, { noticeShown: true });
    await writeRecord(KEY_B, { writtenAt: Date.now() + 1000, origin: "first-seen" });

    const state = await resolveFor(KEY_B);

    expect(state).toMatchObject({ outcome: "changed", raiseChangeDialog: true });
    expect(getTrustedRecoveryKey()).toBeNull();

    await acceptChangedRecoveryKey(owner, KEY_B);
    expect(getTrustedRecoveryKey()).toEqual(KEY_B);
  });

  it("writes the origin confirmed when the change is accepted", async () => {
    await changed();

    await acceptChangedRecoveryKey(owner, KEY_B);

    expect((await recordOnServer())?.origin).toBe("confirmed");
    expect((await lastPin())?.origin).toBe("confirmed");
  });
});

describe("A former key whose words may be known is not accepted again", () => {
  const markedOnDevice = async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });
    await store().markPhraseMayBeKnown(RECOVERY_KEY_PIN_NAME, [KEY_A.id]);
  };
  const expectRefused = (key: SeenRecoveryKey) => {
    expect(getRecoveryKeyTrustState()).toMatchObject({
      outcome: "withdrawn",
      key,
      decision: "none",
      showNotice: false,
      askDecision: false,
      raiseChangeDialog: false,
    });
    expect(getTrustedRecoveryKey()).toBeNull();
    expect(setRecoveryKeyPin).not.toHaveBeenCalled();
  };

  it("Marked key in the settings", async () => {
    await markedOnDevice();
    await resolveFor(KEY_A);
    expectRefused(KEY_A);

    await acceptChangedRecoveryKey(owner, KEY_A);
    await setRecoveryKeyDecision(owner, KEY_A, "allowed");
    expectRefused(KEY_A);
  });

  it("Record that confirms the marked key", async () => {
    await markedOnDevice();
    await store().acceptKey(RECOVERY_KEY_PIN_NAME, KEY_B.publicKey, {
      keyId: KEY_B.id,
      origin: "confirmed",
    });
    await writeRecord(KEY_A, { origin: "confirmed", writtenAt: Date.now() + 60_000 });
    await resolveFor(KEY_A);

    expectRefused(KEY_A);
    expect(await lastPin()).toMatchObject({ keyId: KEY_B.id });
  });

  it("Marked key under another id", async () => {
    await markedOnDevice();
    const again = { ...KEY_A, id: KEY_B.id };
    await resolveFor(again);

    expectRefused(again);
  });

  it("Another key after it", async () => {
    await markedOnDevice();
    await resolveFor(KEY_A);
    await resolveFor(KEY_B);

    expect(getRecoveryKeyTrustState()).toMatchObject({
      outcome: "changed",
      raiseChangeDialog: true,
    });
  });
});

describe("Recovery-key change dialog", () => {
  it("Key replaced before", async () => {
    await pinOnDevice(KEY_A);
    const seen = (await lastPin())?.lastSeenAt;
    await store().acceptKey(RECOVERY_KEY_PIN_NAME, KEY_B.publicKey, {
      keyId: KEY_B.id,
      origin: "confirmed",
    });
    await resolveFor(KEY_A);
    expect(getRecoveryKeyTrustState()).toMatchObject({
      outcome: "changed",
      returnedLastSeenAt: seen,
      formerKey: { publicKey: KEY_B.publicKey },
    });

    refuseChangedRecoveryKey(KEY_A);
    expect(getRecoveryKeyTrustState().returnedLastSeenAt).toBe(seen);
  });

  it("New key", async () => {
    await pinOnDevice(KEY_A);
    await resolveFor(KEY_B);

    expect(getRecoveryKeyTrustState().outcome).toBe("changed");
    expect(getRecoveryKeyTrustState().returnedLastSeenAt).toBeUndefined();
  });
});

describe("Existing files are covered only after one confirmation", () => {
  it("Not asked yet", async () => {
    const state = await resolveFor(KEY_A);

    expect(state.decision).toBe("none");
    expect(state.askDecision).toBe(true);
    expect(getTrustedRecoveryKey()).toEqual(KEY_A);
  });

  it("Allowed", async () => {
    await resolveFor(KEY_A);

    await setRecoveryKeyDecision(owner, KEY_A, "allowed");

    expect((await recordOnServer())?.decision).toBe("allowed");
    expect(getRecoveryKeyTrustState().decision).toBe("allowed");
  });

  it("Declined", async () => {
    await resolveFor(KEY_A);

    await setRecoveryKeyDecision(owner, KEY_A, "declined");

    expect((await recordOnServer())?.decision).toBe("declined");
    resetRecoveryKeyTrust();
    expect((await resolveFor(KEY_A)).askDecision).toBe(false);
  });

  it("Changed key accepted after allowing", async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });
    await writeRecord(KEY_A, { decision: "allowed" });
    await resolveFor(KEY_B);

    const state = await acceptChangedRecoveryKey(owner, KEY_B);

    expect(state).toMatchObject({ decision: "allowed", askDecision: false });
    expect(await recordOnServer()).toMatchObject({ keyId: KEY_B.id, decision: "allowed" });
  });

  it("Changed key accepted after declining", async () => {
    await pinOnDevice(KEY_A, { decision: "declined", noticeShown: true });
    await writeRecord(KEY_A, { decision: "declined" });
    await resolveFor(KEY_B);

    const state = await acceptChangedRecoveryKey(owner, KEY_B);

    expect(state.decision).toBe("declined");
    expect((await recordOnServer())?.decision).toBe("declined");
  });

  it("Changed key accepted with the question not answered", async () => {
    await pinOnDevice(KEY_A, { noticeShown: true });
    await writeRecord(KEY_A);
    await resolveFor(KEY_B);

    const state = await acceptChangedRecoveryKey(owner, KEY_B);

    expect(state).toMatchObject({ decision: "none", askDecision: true });
    expect(getTrustedRecoveryKey()).toEqual(KEY_B);
  });

  it("Changed key accepted with no record", async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });
    await resolveFor(KEY_B);

    const state = await acceptChangedRecoveryKey(owner, KEY_B);

    expect(state).toMatchObject({ decision: "allowed", askDecision: false });
    expect(await recordOnServer()).toMatchObject({ keyId: KEY_B.id, decision: "allowed" });
  });

  it("Device that remembers no decision", async () => {
    await pinOnDevice(KEY_A, { noticeShown: true });
    server.value = "not a sealed record";

    const state = await resolveFor(KEY_A);

    expect(state).toMatchObject({ decision: "none", askDecision: true });
    expect(getTrustedRecoveryKey()).toEqual(KEY_A);
  });

  it("Decision changed on another device while no record opens", async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });
    // Another device declined, but its record does not open here.
    server.value = "not a sealed record";

    expect((await resolveFor(KEY_A)).decision).toBe("allowed");
  });

  it("Changed key not accepted yet", async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });
    await writeRecord(KEY_A, { decision: "allowed" });

    await resolveFor(KEY_B);

    expect(getTrustedRecoveryKey()).toBeNull();
  });
});

describe("SDK shows nothing about the recovery key", () => {
  it("First sight in the SDK", async () => {
    const state = await resolveFor(KEY_A, true);

    expect(state).toMatchObject({
      outcome: "trusted",
      showNotice: false,
      askDecision: false,
      raiseChangeDialog: false,
    });
    expect((await recordOnServer())?.noticeShown).toBe(false);
  });

  it("Changed key met in the SDK", async () => {
    await pinOnDevice(KEY_A, { noticeShown: true });
    await writeRecord(KEY_A);

    const state = await resolveFor(KEY_B, true);

    expect(state.outcome).toBe("changed");
    expect(state.raiseChangeDialog).toBe(false);
    expect(getTrustedRecoveryKey()).toBeNull();
  });
});

describe("Nothing changes on a portal without a recovery key", () => {
  it("makes no request without a key in the settings or with a locked personal key", async () => {
    await resolveFor(null);
    await resolveRecoveryKeyTrust(KEY_A, null);

    expect(getRecoveryKeyPin).not.toHaveBeenCalled();
    expect(setRecoveryKeyPin).not.toHaveBeenCalled();
    expect(getTrustedRecoveryKey()).toBeNull();
  });
});

describe("The pin store keeps what the device remembers", () => {
  it("keeps the decision and the notice mark through a reading and a writing of the pin", async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });

    await store().checkKey(RECOVERY_KEY_PIN_NAME, KEY_A.publicKey);
    await store().acceptKey(RECOVERY_KEY_PIN_NAME, KEY_B.publicKey);
    await store().getKeys(RECOVERY_KEY_PIN_NAME);

    expect((await store().readRecordOf(RECOVERY_KEY_PIN_NAME))?.extras).toEqual({
      keyId: KEY_A.id,
      decision: "allowed",
      noticeShown: true,
    });
  });
});


describe("An announced recovery key the settings do not show yet is read again", () => {
  it("keeps the decision on the latest key when an earlier one finishes later", async () => {
    let release: () => void = () => {};
    getRecoveryKeyPin.mockImplementationOnce(
      () =>
        new Promise((done) => {
          release = () => done({});
        }),
    );

    const earlier = resolveFor(KEY_A);
    await new Promise((done) => setTimeout(done, 0));
    await resolveFor(KEY_B);
    release();
    await earlier;

    expect(getRecoveryKeyTrustState().key).toEqual(KEY_B);
    expect(getTrustedRecoveryKey()).toEqual(KEY_B);
  });
});

describe("A record stored elsewhere is read again", () => {
  it("Own write announced back", async () => {
    await resolveFor(KEY_A);
    const writes = setRecoveryKeyPin.mock.calls.length;
    expect(writes).toBeGreaterThan(0);

    // The announcement of that write: the record says the same, nothing is written.
    await resolveFor(KEY_A);

    expect(setRecoveryKeyPin).toHaveBeenCalledTimes(writes);
    expect(getTrustedRecoveryKey()).toEqual(KEY_A);
  });

  it("Own write announced back while a later one is stored", async () => {
    await resolveFor(KEY_A);
    const first = server.value;
    await markRecoveryKeyNoticeShown(owner);
    const written = setRecoveryKeyPin.mock.calls.length;
    // The device knows its last write; each reading still gives the record before it.
    await resolveFor(KEY_A);
    const again = await recordOnServer();
    await store().setExtras(RECOVERY_KEY_PIN_NAME, {
      decision: "none",
      noticeShown: true,
      recordWrittenAt: again!.writtenAt + 1,
    });
    await resolveFor(KEY_A);
    expect(setRecoveryKeyPin).toHaveBeenCalledTimes(written);
    expect(getRecoveryKeyTrustState()).toMatchObject({ outcome: "trusted", noticeShown: true });
    // A record that says something else is still written over.
    server.value = first;
    await resolveFor(KEY_A);
    expect(setRecoveryKeyPin).toHaveBeenCalledTimes(written + 1);
    expect((await recordOnServer())?.noticeShown).toBe(true);
  });

  it("Decision made in another tab or on another device", async () => {
    await resolveFor(KEY_A);
    expect(getRecoveryKeyTrustState().decision).toBe("none");
    await writeRecord(KEY_A, { decision: "allowed", writtenAt: Date.now() + 1000 });
    const writes = setRecoveryKeyPin.mock.calls.length;

    await resolveFor(KEY_A);

    expect(getRecoveryKeyTrustState().decision).toBe("allowed");
    expect(setRecoveryKeyPin).toHaveBeenCalledTimes(writes);
  });

  it("Change trusted elsewhere", async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });
    await writeRecord(KEY_A, { decision: "allowed", writtenAt: Date.now() - 60_000 });
    await resolveFor(KEY_B);
    expect(getRecoveryKeyTrustState().outcome).toBe("changed");

    // The user trusted KEY_B on another device.
    await writeRecord(KEY_B, {
      decision: "allowed",
      origin: "confirmed",
      writtenAt: Date.now() + 60_000,
    });
    await resolveFor(KEY_B);

    expect(getRecoveryKeyTrustState().outcome).toBe("trusted");
    expect(getTrustedRecoveryKey()).toEqual(KEY_B);
  });
});

describe("A pin record says how the recovery key came to be trusted", () => {
  it("Record written at first sight", async () => {
    await resolveFor(KEY_A);

    expect((await recordOnServer())?.origin).toBe("first-seen");

    // A later change of the decision keeps the origin.
    await setRecoveryKeyDecision(owner, KEY_A, "allowed");
    expect(await recordOnServer()).toMatchObject({ decision: "allowed", origin: "first-seen" });
  });

  it("Record written after the user's confirmation", async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });
    await resolveFor(KEY_B);

    await acceptChangedRecoveryKey(owner, KEY_B);
    await markRecoveryKeyNoticeShown(owner);

    expect(await recordOnServer()).toMatchObject({ keyId: KEY_B.id, origin: "confirmed" });
  });

  it("Pinned device and a record seen for the first time elsewhere", async () => {
    await pinOnDevice(KEY_A, { noticeShown: true });
    await writeRecord(KEY_B, { writtenAt: Date.now() + 1000, origin: "first-seen" });
    const before = server.value;

    const state = await resolveFor(KEY_B);

    expect(state).toMatchObject({ outcome: "changed", raiseChangeDialog: true });
    expect(
      (await store().readRecordOf(RECOVERY_KEY_PIN_NAME))?.keys.map((k) => k.publicKey),
    ).toEqual([KEY_A.publicKey]);
    expect(server.value).toBe(before);
  });
});

describe("A pin record older than the last one the device knows is ignored", () => {
  it("Earlier record returned", async () => {
    const now = Date.now();
    await pinOnDevice(KEY_A, { decision: "none", noticeShown: false, recordWrittenAt: now });
    await writeRecord(KEY_A, { decision: "allowed", noticeShown: true, writtenAt: now - 1 });

    const state = await resolveFor(KEY_A);

    expect(state).toMatchObject({ outcome: "trusted", decision: "none", showNotice: true });
    // The device's state is written anew, later than the one it knew.
    const record = await recordOnServer();
    expect(record).toMatchObject({ decision: "none", noticeShown: false });
    expect(record!.writtenAt).toBeGreaterThan(now);
  });

  it("Earlier record that allowed existing files", async () => {
    await resolveFor(KEY_A);
    await setRecoveryKeyDecision(owner, KEY_A, "declined");
    const declinedAt = (await recordOnServer())!.writtenAt;
    await writeRecord(KEY_A, { decision: "allowed", writtenAt: declinedAt - 1 });
    resetRecoveryKeyTrust();

    const state = await resolveFor(KEY_A);

    expect(state.decision).toBe("declined");
  });

  it("Device pinned before this change", async () => {
    await pinOnDevice(KEY_A, { decision: "declined", noticeShown: true });
    const pinned = await store().readRecordOf(RECOVERY_KEY_PIN_NAME);
    const lastSeenAt = pinned!.keys[0].lastSeenAt;

    await writeRecord(KEY_A, { decision: "allowed", writtenAt: lastSeenAt - 1 });
    expect((await resolveFor(KEY_A)).decision).toBe("declined");

    resetRecoveryKeyTrust();
    await pinOnDevice(KEY_A, { decision: "declined", noticeShown: true });
    const seenAgain = (await store().readRecordOf(RECOVERY_KEY_PIN_NAME))!.keys[0].lastSeenAt;
    await writeRecord(KEY_A, { decision: "allowed", writtenAt: seenAgain + 60_000 });
    expect((await resolveFor(KEY_A)).decision).toBe("allowed");
  });

  it("Clock behind", async () => {
    const ahead = Date.now() + 3_600_000;
    await pinOnDevice(KEY_A, { decision: "none", noticeShown: true, recordWrittenAt: ahead });

    await resolveFor(KEY_A);

    const record = await recordOnServer();
    expect(record!.writtenAt).toBeGreaterThan(ahead);
    expect(
      (await store().readRecordOf(RECOVERY_KEY_PIN_NAME))?.extras?.recordWrittenAt,
    ).toBe(record!.writtenAt);
  });
});

describe("A newer record that names another key is answered by reading the settings again", () => {
  const reads = vi.fn();
  let stop: () => void = () => {};
  beforeEach(() => {
    stop = onRecoveryKeySettingsStale(reads);
  });
  afterEach(() => stop());

  it("Settings moved on", async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });
    await writeRecord(KEY_B, { decision: "declined", writtenAt: Date.now() + 1000, origin: "confirmed" });
    await resolveFor(KEY_A);
    expect(reads).toHaveBeenCalledTimes(1);

    // The settings read again carry the key the record names.
    const state = await resolveFor(KEY_B);

    expect(state).toMatchObject({ outcome: "trusted", decision: "declined" });
    expect(getTrustedRecoveryKey()).toEqual(KEY_B);
  });

  it("Settings unchanged", async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });
    await writeRecord(KEY_B, { writtenAt: Date.now() + 1000 });
    const before = server.value;
    const writes = setRecoveryKeyPin.mock.calls.length;

    const state = await resolveFor(KEY_A);

    expect(reads).toHaveBeenCalledTimes(1);
    expect(state).toMatchObject({ outcome: "trusted", decision: "allowed" });
    expect(getTrustedRecoveryKey()).toEqual(KEY_A);
    expect(setRecoveryKeyPin).toHaveBeenCalledTimes(writes);
    expect(server.value).toBe(before);
  });

  it("Two devices with different keys", async () => {
    // This device holds the pin of A; the other wrote a record of B, and each page answers the other's.
    await pinOnDevice(KEY_A, { noticeShown: true });
    await writeRecord(KEY_B, { writtenAt: Date.now() + 1000 });
    const before = server.value;

    for (let i = 0; i < 3; i += 1) await resolveFor(KEY_A);

    expect(setRecoveryKeyPin).not.toHaveBeenCalled();
    expect(server.value).toBe(before);
  });
});

describe("An earlier trust decision does not replace a later state", () => {
  /** Holds the next read of the record, with the value it had when it started, until `release` is called. */
  const holdNextRead = () => {
    let release: () => void = () => {};
    getRecoveryKeyPin.mockImplementationOnce(() => {
      const value = server.value;
      return new Promise((done) => {
        release = () => done(value === undefined ? {} : { value });
      });
    });
    return () => release();
  };
  const tick = () => new Promise((done) => setTimeout(done, 0));

  it("Change refused while a read is running", async () => {
    await pinOnDevice(KEY_A, { decision: "allowed", noticeShown: true });
    await resolveFor(KEY_B);
    expect(getRecoveryKeyTrustState().raiseChangeDialog).toBe(true);

    const release = holdNextRead();
    const earlier = resolveFor(KEY_B);
    await tick();
    refuseChangedRecoveryKey(KEY_B);
    release();
    await earlier;

    expect(getRecoveryKeyTrustState().raiseChangeDialog).toBe(false);
    expect(getTrustedRecoveryKey()).toBeNull();
  });

  it("Decision given while a read is running", async () => {
    await resolveFor(KEY_A);
    await writeRecord(KEY_A, { decision: "allowed", writtenAt: Date.now() + 60_000 });

    const release = holdNextRead();
    const earlier = resolveFor(KEY_A);
    await tick();
    await setRecoveryKeyDecision(owner, KEY_A, "declined");
    const writes = setRecoveryKeyPin.mock.calls.length;
    release();
    await earlier;

    expect(getRecoveryKeyTrustState()).toMatchObject({
      decision: "declined",
      askDecision: false,
    });
    expect(setRecoveryKeyPin).toHaveBeenCalledTimes(writes);
    expect((await recordOnServer())?.decision).toBe("declined");
  });

  it.each([
    ["the notice shown", () => markRecoveryKeyNoticeShown(owner)],
    ["a decision", () => setRecoveryKeyDecision(owner, KEY_A, "allowed")],
  ])("Another key in the settings while the page answers for the one before it: %s", async (_name, act) => {
    await resolveFor(KEY_A);

    const release = holdNextRead();
    const later = resolveFor(KEY_B);
    await tick();
    await act();
    release();
    await later;

    expect(getRecoveryKeyTrustState()).toMatchObject({ outcome: "changed", key: KEY_B });
    expect(getTrustedRecoveryKey()).toBeNull();
  });

  // Spec: encryption-core, "Trust in the recovery key ends with its conditions"
  it("Another key in the settings", async () => {
    await resolveFor(KEY_A);
    expect(getTrustedRecoveryKey()).toEqual(KEY_A);

    const release = holdNextRead();
    const later = resolveFor(KEY_B);
    await tick();

    expect(getTrustedRecoveryKey()).toBeNull();
    release();
    await later;
  });

  // Spec: encryption-core, "Upload, creation and copy write an entry for the trusted recovery key"
  it("Upload while the trust is being decided", async () => {
    const release = holdNextRead();
    const deciding = resolveFor(KEY_A);
    await tick();
    const trusted = waitForRecoveryKeyTrust().then(getTrustedRecoveryKey);
    release();

    expect(await trusted).toEqual(KEY_A);
    await deciding;
  });

  it("Upload while the trust is being decided: five seconds at most", async () => {
    const release = holdNextRead();
    const deciding = resolveFor(KEY_A);
    await tick();
    vi.useFakeTimers();
    const waited = waitForRecoveryKeyTrust();
    await vi.advanceTimersByTimeAsync(5000);
    await waited;
    vi.useRealTimers();

    expect(getTrustedRecoveryKey()).toBeNull();
    release();
    await deciding;
  });

  it("Another key in the settings while the page answers for the one before it: a changed key", async () => {
    const KEY_C = keyOf("cccccccc-cccc-4ccc-8ccc-cccccccccccc", 3);
    for (const answer of [
      () => acceptChangedRecoveryKey(owner, KEY_B),
      async () => refuseChangedRecoveryKey(KEY_B),
    ]) {
      await pinOnDevice(KEY_A, { noticeShown: true });
      await resolveFor(KEY_B);
      const release = holdNextRead();
      const later = resolveFor(KEY_C);
      await tick();
      await answer();
      release();
      await later;

      expect(getRecoveryKeyTrustState()).toMatchObject({
        outcome: "changed",
        key: KEY_C,
        raiseChangeDialog: true,
      });
      expect((await lastPin())?.publicKey).toBe(KEY_A.publicKey);
    }
  });
});

describe("An issued file key waits for a confirmed pin of the recovery key", () => {
  const deferred = () => {
    let release!: (trusted: boolean) => void;
    const promise = new Promise<boolean>((resolve) => {
      release = resolve;
    });
    return { promise, release };
  };
  const pinned = async () =>
    ((await store().readKeys(RECOVERY_KEY_PIN_NAME)) ?? []).map((k) => k.publicKey);

  it("Own record names the key", async () => {
    await writeRecord(KEY_A, { origin: "confirmed" });
    const confirm = vi.fn(async () => true);

    const deciding = resolveFor(KEY_A);
    const trusted = await trustIssuedRecoveryKey(owner, KEY_A.id, confirm);
    await deciding;

    expect(trusted).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    expect(await pinned()).toEqual([KEY_A.publicKey]);
    expect((await lastPin())?.origin).toBe("confirmed");
  });

  it("Own record of a key seen for the first time", async () => {
    await writeRecord(KEY_A, { origin: "first-seen" });
    await resolveFor(KEY_A);
    const asked = deferred();
    const confirm = vi.fn(() => asked.promise);
    let settled = false;

    const answer = trustIssuedRecoveryKey(owner, KEY_A.id, confirm).then((trusted) => {
      settled = true;
      return trusted;
    });
    await vi.waitFor(() => expect(confirm).toHaveBeenCalledWith(KEY_A));

    expect(settled).toBe(false);
    asked.release(false);
    expect(await answer).toBe(false);
  });

  it("No record", async () => {
    await resolveFor(KEY_A);
    const asked = deferred();
    const confirm = vi.fn(() => asked.promise);
    let settled = false;

    const answer = trustIssuedRecoveryKey(owner, KEY_A.id, confirm).then((trusted) => {
      settled = true;
      return trusted;
    });
    await vi.waitFor(() => expect(confirm).toHaveBeenCalledWith(KEY_A));

    expect(settled).toBe(false);
    asked.release(false);
    expect(await answer).toBe(false);
  });

  it("Pinned at first sight on this device", async () => {
    await pinOnDevice(KEY_A, { origin: "first-seen", decision: "allowed", noticeShown: true });
    await resolveFor(KEY_A);
    const confirm = vi.fn(async () => false);

    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, confirm)).toBe(false);

    expect(confirm).toHaveBeenCalledWith(KEY_A);
    expect(getTrustedRecoveryKey()).toEqual(KEY_A);
    expect((await lastPin())?.origin).toBe("first-seen");
  });

  it("Confirmed", async () => {
    await resolveFor(KEY_A);

    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, async () => true)).toBe(true);

    expect(await pinned()).toEqual([KEY_A.publicKey]);
    expect((await lastPin())?.origin).toBe("confirmed");
    expect(await recordOnServer()).toMatchObject({ keyId: KEY_A.id, origin: "confirmed" });
    expect(getRecoveryKeyTrustState().outcome).toBe("trusted");
  });

  it("Disabled key", async () => {
    await resolveFor({ ...KEY_A, disabled: true });
    expect(getTrustedRecoveryKey()).toBeNull();
    expect(getRecoveryKeyTrustState()).toMatchObject({ showNotice: false, askDecision: false });
    const confirm = vi.fn(async () => true);

    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, confirm)).toBe(true);

    expect(confirm).toHaveBeenCalledTimes(1);
    expect((await lastPin())?.origin).toBe("confirmed");
    expect(getTrustedRecoveryKey()).toBeNull();
  });

  it("Not confirmed", async () => {
    await resolveFor(KEY_A);
    const writes = vi.mocked(setRecoveryKeyPin).mock.calls.length;
    const confirm = vi.fn(async () => false);

    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, confirm)).toBe(false);
    expect(await trustIssuedRecoveryKey(owner, KEY_A.id.toUpperCase(), confirm)).toBe(false);

    expect(confirm).toHaveBeenCalledTimes(1);
    expect((await lastPin())?.origin).toBe("first-seen");
    expect(vi.mocked(setRecoveryKeyPin).mock.calls.length).toBe(writes);
  });

  it("Asked again after the user's own action", async () => {
    await resolveFor(KEY_A);
    const confirm = vi.fn(async () => false);
    await trustIssuedRecoveryKey(owner, KEY_A.id, confirm);

    askIssuedKeyAgain();
    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, confirm)).toBe(false);
    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, confirm)).toBe(false);
    expect(confirm).toHaveBeenCalledTimes(2);

    askIssuedKeyAgain();
    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, async () => true)).toBe(true);
    expect((await lastPin())?.origin).toBe("confirmed");
  });

  it("Asked again: a question still open stays the only one", async () => {
    await resolveFor(KEY_A);
    const asked = deferred();
    const confirm = vi.fn(() => asked.promise);
    const first = trustIssuedRecoveryKey(owner, KEY_A.id, confirm);
    await vi.waitFor(() => expect(confirm).toHaveBeenCalled());

    askIssuedKeyAgain();
    const second = trustIssuedRecoveryKey(owner, KEY_A.id, confirm);
    asked.release(true);

    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("Asked again: a refused change of the key stays refused", async () => {
    await pinOnDevice(KEY_A, { origin: "confirmed", decision: "allowed", noticeShown: true });
    await resolveFor(KEY_B);
    refuseChangedRecoveryKey(KEY_B);
    const confirm = vi.fn(async () => true);

    askIssuedKeyAgain();

    expect(await trustIssuedRecoveryKey(owner, KEY_B.id, confirm)).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
  });

  it("Confirmed in another tab: the answer given here changes nothing", async () => {
    await resolveFor(KEY_A);
    const writes = setRecoveryKeyPin.mock.calls.length;

    const trusted = await trustIssuedRecoveryKey(owner, KEY_A.id, async () => {
      // The tabs of a browser share the store of the pins.
      await store().acceptKey(RECOVERY_KEY_PIN_NAME, KEY_A.publicKey, {
        keyId: KEY_A.id,
        origin: "confirmed",
      });
      return false;
    });

    expect(trusted).toBe(true);
    expect(setRecoveryKeyPin).toHaveBeenCalledTimes(writes);
    expect((await lastPin())?.origin).toBe("confirmed");
  });

  it("Several files at once", async () => {
    await resolveFor(KEY_A);
    const asked = deferred();
    const confirm = vi.fn(() => asked.promise);

    const answers = [1, 2, 3].map(() => trustIssuedRecoveryKey(owner, KEY_A.id, confirm));
    asked.release(true);

    expect(await Promise.all(answers)).toEqual([true, true, true]);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(await pinned()).toEqual([KEY_A.publicKey]);
  });
});

describe("The dialog for an issued file accepts no changed recovery key", () => {
  it("Changed key and an issued file", async () => {
    await pinOnDevice(KEY_A, { origin: "confirmed", noticeShown: true });
    expect((await resolveFor(KEY_B)).outcome).toBe("changed");
    const confirm = vi.fn(async () => true);

    expect(await trustIssuedRecoveryKey(owner, KEY_B.id, confirm)).toBe(false);

    expect(confirm).not.toHaveBeenCalled();
    expect(
      (await store().readRecordOf(RECOVERY_KEY_PIN_NAME))?.keys.map((k) => k.publicKey),
    ).toEqual([KEY_A.publicKey]);
    expect(getRecoveryKeyTrustState().raiseChangeDialog).toBe(true);
  });

  it("Changed key of the user's record and an issued file", async () => {
    await writeRecord(KEY_B);
    expect((await resolveFor(KEY_A)).outcome).toBe("changed");
    const confirm = vi.fn(async () => true);

    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, confirm)).toBe(false);

    expect(confirm).not.toHaveBeenCalled();
    expect(await store().readKeys(RECOVERY_KEY_PIN_NAME)).toEqual([]);
  });

  it("Change refused", async () => {
    await pinOnDevice(KEY_A, { origin: "confirmed", noticeShown: true });
    await resolveFor(KEY_B);
    refuseChangedRecoveryKey(KEY_B);
    const confirm = vi.fn(async () => true);

    expect(await trustIssuedRecoveryKey(owner, KEY_B.id, confirm)).toBe(false);

    expect(confirm).not.toHaveBeenCalled();
  });

  it("Key pinned by the dialog", async () => {
    await resolveFor(KEY_A);

    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, async () => true)).toBe(true);

    expect(await recordOnServer()).toMatchObject({ decision: "none", origin: "confirmed" });
    expect(getRecoveryKeyTrustState()).toMatchObject({ decision: "none", askDecision: true });
  });

  it("Pinned key confirmed by the dialog", async () => {
    await pinOnDevice(KEY_A, { origin: "first-seen", decision: "allowed", noticeShown: true });
    await resolveFor(KEY_A);

    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, async () => true)).toBe(true);

    expect(await store().readRecordOf(RECOVERY_KEY_PIN_NAME)).toMatchObject({
      keys: [{ keyId: KEY_A.id, origin: "confirmed" }],
      extras: { decision: "allowed", noticeShown: true },
    });
    expect(await recordOnServer()).toMatchObject({
      decision: "allowed",
      noticeShown: true,
      origin: "confirmed",
    });
  });

  /** Asks about KEY_A and lets `meanwhile` happen before the user trusts it. */
  const trustAfter = async (meanwhile: () => Promise<unknown>) => {
    await resolveFor(KEY_A);
    vi.mocked(setRecoveryKeyPin).mockClear();
    let release!: (trusted: boolean) => void;
    const confirm = vi.fn(() => new Promise<boolean>((resolve) => (release = resolve)));
    const answer = trustIssuedRecoveryKey(owner, KEY_A.id, confirm);
    await vi.waitFor(() => expect(confirm).toHaveBeenCalled());
    await meanwhile();
    release(true);
    return answer;
  };

  it("Key changed while a dialog is open", async () => {
    expect(await trustAfter(() => resolveFor(KEY_B))).toBe(false);

    expect(setRecoveryKeyPin).not.toHaveBeenCalled();
    expect(await store().readKeys(RECOVERY_KEY_PIN_NAME)).toMatchObject([
      { keyId: KEY_A.id, origin: "first-seen" },
    ]);
  });

  it("Key changed while a dialog is open: the personal key locked", async () => {
    expect(
      await trustAfter(async () => {
        endRecoveryKeyTrust();
      }),
    ).toBe(false);

    expect(setRecoveryKeyPin).not.toHaveBeenCalled();
    expect((await lastPin())?.origin).toBe("first-seen");
  });

  it("Key changed while a dialog is open: locked and unlocked again", async () => {
    expect(
      await trustAfter(async () => {
        endRecoveryKeyTrust();
        await resolveFor(KEY_A);
        vi.mocked(setRecoveryKeyPin).mockClear();
      }),
    ).toBe(false);

    expect(setRecoveryKeyPin).not.toHaveBeenCalled();
    expect((await lastPin())?.origin).toBe("first-seen");
  });

  it("The settings read again with the same key while a dialog is open", async () => {
    expect(await trustAfter(() => resolveFor(KEY_A))).toBe(true);

    expect((await lastPin())?.origin).toBe("confirmed");
  });

  it("Key changed while a dialog is open: the change and the coverage dialog", async () => {
    await pinOnDevice(KEY_A, { origin: "confirmed", noticeShown: true });
    await resolveFor(KEY_B);
    const shown = keyOf("cccccccc-cccc-4ccc-8ccc-cccccccccccc", 3);

    await acceptChangedRecoveryKey(owner, shown);
    expect(refuseChangedRecoveryKey(shown).raiseChangeDialog).toBe(true);
    expect(getTrustedRecoveryKey()).toBeNull();

    await resolveFor(KEY_A);
    vi.mocked(setRecoveryKeyPin).mockClear();
    await setRecoveryKeyDecision(owner, shown, "allowed");
    expect(getRecoveryKeyTrustState().decision).toBe("none");
    expect(setRecoveryKeyPin).not.toHaveBeenCalled();
  });

  it("Request failed", async () => {
    await resolveFor(KEY_A);
    const confirm = vi
      .fn<() => Promise<boolean | null>>()
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce(null)
      .mockResolvedValue(true);
    const ask = () => trustIssuedRecoveryKey(owner, KEY_A.id, confirm).catch(() => false);

    expect(await ask()).toBe(false);
    expect(await ask()).toBe(false);
    vi.spyOn(TofuStore.prototype, "acceptKey").mockResolvedValueOnce(false);
    expect(await ask()).toBe(false);
    expect(await ask()).toBe(true);

    expect(confirm).toHaveBeenCalledTimes(4);
  });
});

describe("The device remembers how its pin of the recovery key came to be trusted", () => {
  const origin = async () => (await lastPin())?.origin;

  it("Confirmed on another device", async () => {
    await pinOnDevice(KEY_A, { origin: "first-seen", noticeShown: true });
    await writeRecord(KEY_A, { origin: "confirmed", writtenAt: Date.now() + 1000 });
    await resolveFor(KEY_A);
    const confirm = vi.fn(async () => true);

    expect(await origin()).toBe("confirmed");
    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, confirm)).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it("Record seen for the first time read by a confirmed device", async () => {
    await pinOnDevice(KEY_A, { origin: "confirmed", noticeShown: true });
    await writeRecord(KEY_A, { origin: "first-seen", writtenAt: Date.now() + 1000 });

    await resolveFor(KEY_A);

    expect(await origin()).toBe("confirmed");
  });

  it("Key confirmed after another", async () => {
    await pinOnDevice(KEY_A, { origin: "confirmed", noticeShown: true });
    await writeRecord(KEY_B, { origin: "confirmed", writtenAt: Date.now() + 1000 });

    await resolveFor(KEY_B);

    expect((await store().readKeys(RECOVERY_KEY_PIN_NAME))?.map(({ keyId, origin }) => [keyId, origin])).toEqual([
      [KEY_A.id, "confirmed"],
      [KEY_B.id, "confirmed"],
    ]);
  });

  it("Pin made before this change", async () => {
    await pinOnDevice(KEY_A, { noticeShown: true });
    const confirm = vi.fn(async () => false);

    await resolveFor(KEY_A);

    expect(await origin()).toBe("first-seen");
    expect(await trustIssuedRecoveryKey(owner, KEY_A.id, confirm)).toBe(false);
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("Pins of several keys made before this change", async () => {
    await store().checkKey(RECOVERY_KEY_PIN_NAME, KEY_A.publicKey);
    await store().acceptKey(RECOVERY_KEY_PIN_NAME, KEY_B.publicKey);
    await store().setExtras(RECOVERY_KEY_PIN_NAME, { keyId: KEY_B.id, origin: "confirmed" });

    const [former, last] = (await store().readKeys(RECOVERY_KEY_PIN_NAME)) ?? [];

    expect(former).not.toHaveProperty("origin");
    expect(last).toMatchObject({ keyId: KEY_B.id, origin: "confirmed" });
  });
});
