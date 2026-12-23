// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const socket = vi.hoisted(() => {
  const listeners = new Map<string, Set<() => void>>();
  return {
    listeners,
    emit: (event: string) => {
      Array.from(listeners.get(event) ?? []).forEach((listener) => listener());
    },
  };
});
vi.mock("@onlyoffice/apps-ui-kit/utils/socket", () => ({
  default: {
    on: (event: string, listener: () => void) => {
      if (!socket.listeners.has(event)) socket.listeners.set(event, new Set());
      socket.listeners.get(event)!.add(listener);
    },
    off: (event: string, listener: () => void) => {
      socket.listeners.get(event)?.delete(listener);
    },
  },
  SocketEvents: {},
}));

const env = vi.hoisted(() => ({ isUnlocked: true, keyPair: null as unknown }));
vi.mock("../../context/encryption", () => ({
  useEncryption: () => ({
    isUnlocked: env.isUnlocked,
    getIdentity: () => (env.isUnlocked ? env.keyPair : null),
  }),
}));

const server = vi.hoisted(() => ({ value: undefined as string | undefined }));
const api = vi.hoisted(() => ({
  getRecoveryKeyPin: vi.fn(async () =>
    server.value === undefined ? {} : { value: server.value },
  ),
  setRecoveryKeyPin: vi.fn(async (value: string) => {
    server.value = value;
    return { value };
  }),
}));
vi.mock("../../api/privacy", () => api);

import { generateIdentityKeyPair } from "../../services/encryption/identity";
import { sealRecoveryKeyPin } from "../../services/encryption/recovery-key-pin";
import {
  getTrustedRecoveryKey,
  RECOVERY_KEY_PIN_NAME,
  resetRecoveryKeyTrust,
} from "../../services/encryption/recovery-key-trust";
import {
  getTofuStore,
  resetTofuStores,
} from "../../services/encryption/tofu-store";
import type { IdentityKeyPair } from "../../services/encryption/types";
import { noteRecoveryKeyOfSettings } from "../../services/encryption/recovery-key-sender";
import { arrayBufferToBase64 } from "../../services/encryption/utils";
import { useRecoveryKeyOfSettings, useRecoveryKeyTrust } from "../useRecoveryKeyTrust";

const PIN_STORED = "s:change-recovery-key-pin";
const USER_ID = "11111111-1111-4111-8111-111111111111";
const keyOf = (id: string, byte: number) => ({
  id,
  publicKey: arrayBufferToBase64(new Uint8Array(32).fill(byte)),
});
const KEY_A = keyOf("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", 1);
const KEY_B = keyOf("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", 2);

/** Another tab or device stores the user's record. */
const storedElsewhere = async (
  key: typeof KEY_A,
  decision: "none" | "allowed" | "declined",
  writtenAt = Date.now() + 60_000,
  origin: "first-seen" | "confirmed" = "first-seen",
) => {
  server.value = await sealRecoveryKeyPin(
    { decision, noticeShown: true, origin, writtenAt, keyId: key.id, publicKey: key.publicKey },
    { userId: USER_ID, keyPair: env.keyPair as IdentityKeyPair },
  );
};

const renderTrust = (key: typeof KEY_A | null = KEY_A) =>
  renderHook(() => useRecoveryKeyTrust(key?.id, key?.publicKey, USER_ID));

const announce = () =>
  act(async () => {
    socket.emit(PIN_STORED);
  });

beforeAll(async () => {
  env.keyPair = await generateIdentityKeyPair();
});

afterEach(() => {
  resetRecoveryKeyTrust();
  resetTofuStores();
  server.value = undefined;
  env.isUnlocked = true;
  api.getRecoveryKeyPin.mockClear();
  api.setRecoveryKeyPin.mockClear();
});

describe("A former key whose words may be known opens no issued file", () => {
  it("Marked key: the device keeps the mark once the settings are read, with the personal key locked", async () => {
    env.isUnlocked = false;
    await getTofuStore(USER_ID).acceptKey(RECOVERY_KEY_PIN_NAME, KEY_A.publicKey, {
      keyId: KEY_A.id,
      origin: "confirmed",
    });
    const settingsKey = {
      ...KEY_B,
      state: "active",
      formerKeys: [{ id: KEY_A.id, phraseMayBeKnown: true }],
    };

    const view = renderHook(() => useRecoveryKeyOfSettings(settingsKey, USER_ID, true));

    await waitFor(async () =>
      expect((await getTofuStore(USER_ID).readKeys(RECOVERY_KEY_PIN_NAME))?.[0]).toMatchObject({
        phraseMayBeKnown: true,
      }),
    );
    view.unmount();
    noteRecoveryKeyOfSettings(null);
  });
});

describe("A record stored elsewhere is read again", () => {
  it("Decision made in another tab or on another device", async () => {
    await storedElsewhere(KEY_A, "none", Date.now() - 60_000);
    const view = renderTrust();
    await waitFor(() => expect(view.result.current.state.outcome).toBe("trusted"));
    expect(view.result.current.state.decision).toBe("none");

    await storedElsewhere(KEY_A, "allowed");
    await announce();

    await waitFor(() =>
      expect(view.result.current.state.decision).toBe("allowed"),
    );
  });

  it("Change trusted elsewhere", async () => {
    await getTofuStore(USER_ID).checkKey(RECOVERY_KEY_PIN_NAME, KEY_A.publicKey);
    await getTofuStore(USER_ID).setExtras(RECOVERY_KEY_PIN_NAME, {
      keyId: KEY_A.id,
      decision: "allowed",
      noticeShown: true,
    });
    await storedElsewhere(KEY_A, "allowed", Date.now() - 60_000);
    const view = renderTrust(KEY_B);
    await waitFor(() => expect(view.result.current.state.outcome).toBe("changed"));

    await storedElsewhere(KEY_B, "allowed", Date.now() + 60_000, "confirmed");
    await announce();

    await waitFor(() => expect(view.result.current.state.outcome).toBe("trusted"));
    expect(view.result.current.state.key?.id).toBe(KEY_B.id);
  });

  it("Announcement while locked or without a key", async () => {
    env.isUnlocked = false;
    renderTrust();
    renderTrust(null);

    await announce();

    expect(api.getRecoveryKeyPin).not.toHaveBeenCalled();
    expect(api.setRecoveryKeyPin).not.toHaveBeenCalled();
  });

  it("Own write announced back", async () => {
    const view = renderTrust();
    await waitFor(() => expect(view.result.current.state.outcome).toBe("trusted"));
    await act(async () => {
      await view.result.current.setDecision(KEY_A, "allowed");
    });
    const reads = api.getRecoveryKeyPin.mock.calls.length;
    const writes = api.setRecoveryKeyPin.mock.calls.length;

    await announce();

    await waitFor(() =>
      expect(api.getRecoveryKeyPin.mock.calls.length).toBe(reads + 1),
    );
    expect(api.setRecoveryKeyPin).toHaveBeenCalledTimes(writes);
    expect(view.result.current.state.decision).toBe("allowed");
  });
});

describe("Trust in the recovery key ends with its conditions", () => {
  type Props = { keyId?: string; publicKey?: string; disabled?: boolean };
  const renderWith = (key: Props) =>
    renderHook(
      ({ keyId, publicKey, disabled }: Props) =>
        useRecoveryKeyTrust(keyId, publicKey, USER_ID, false, disabled),
      { initialProps: key },
    );
  const trustedA = async () => {
    const view = renderWith({ keyId: KEY_A.id, publicKey: KEY_A.publicKey });
    await waitFor(() => expect(getTrustedRecoveryKey()).toEqual(KEY_A));
    return view;
  };

  it("Key removed from the settings", async () => {
    const view = await trustedA();

    view.rerender({});

    await waitFor(() => expect(view.result.current.state.outcome).toBe("none"));
    expect(getTrustedRecoveryKey()).toBeNull();
  });

  it("Key no longer active", async () => {
    const view = await trustedA();
    const reads = api.getRecoveryKeyPin.mock.calls.length;

    // The settings carry the id of a key that is not active: no public key reaches the page.
    view.rerender({ keyId: KEY_A.id });

    await waitFor(() => expect(view.result.current.state.outcome).toBe("none"));
    expect(getTrustedRecoveryKey()).toBeNull();
    expect(api.getRecoveryKeyPin).toHaveBeenCalledTimes(reads);
  });

  it("Key disabled during the pass", async () => {
    const view = await trustedA();
    const seen: unknown[] = [];

    view.rerender({ keyId: KEY_A.id, publicKey: KEY_A.publicKey, disabled: true });
    // At once: the record is still being read.
    seen.push(getTrustedRecoveryKey());
    await waitFor(() => expect(view.result.current.state.key?.disabled).toBe(true));
    seen.push(getTrustedRecoveryKey());

    expect(seen).toEqual([null, null]);
  });

  it("Key enabled again", async () => {
    const view = renderWith({ keyId: KEY_A.id, publicKey: KEY_A.publicKey, disabled: true });
    await waitFor(() => expect(view.result.current.state.outcome).toBe("trusted"));
    expect(getTrustedRecoveryKey()).toBeNull();

    view.rerender({ keyId: KEY_A.id, publicKey: KEY_A.publicKey, disabled: false });

    await waitFor(() => expect(getTrustedRecoveryKey()).toEqual(KEY_A));
  });

  it("Personal key locked during the pass", async () => {
    const view = await trustedA();
    const reads = api.getRecoveryKeyPin.mock.calls.length;
    const writes = api.setRecoveryKeyPin.mock.calls.length;

    env.isUnlocked = false;
    view.rerender({ keyId: KEY_A.id, publicKey: KEY_A.publicKey });

    await waitFor(() => expect(view.result.current.state.outcome).toBe("none"));
    expect(getTrustedRecoveryKey()).toBeNull();
    expect(api.getRecoveryKeyPin).toHaveBeenCalledTimes(reads);
    expect(api.setRecoveryKeyPin).toHaveBeenCalledTimes(writes);
  });

  it("Personal key unlocked again", async () => {
    const view = await trustedA();
    env.isUnlocked = false;
    view.rerender({ keyId: KEY_A.id, publicKey: KEY_A.publicKey });
    await waitFor(() => expect(getTrustedRecoveryKey()).toBeNull());
    const reads = api.getRecoveryKeyPin.mock.calls.length;

    env.isUnlocked = true;
    view.rerender({ keyId: KEY_A.id, publicKey: KEY_A.publicKey });

    await waitFor(() => expect(getTrustedRecoveryKey()).toEqual(KEY_A));
    expect(api.getRecoveryKeyPin.mock.calls.length).toBeGreaterThan(reads);
  });
});
