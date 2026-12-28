// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const KEY = { id: "55555555-5555-4555-8555-555555555555", publicKey: "pub" };
const env = vi.hoisted(() => ({
  isUnlocked: true,
  files: null as null | {
    roomId: number | null;
    canCreateInRoom: boolean;
    isArchive: boolean;
  },
  state: {
    outcome: "trusted",
    recordRead: true,
    decision: "allowed",
    key: null as null | { id: string; publicKey: string; disabled?: boolean },
  },
  report: vi.fn(async (_roomId: number, _afterFileId: number, _count: number) => ({
    fileIds: [] as number[],
    hasMore: false,
  })),
  rooms: vi.fn(),
}));

vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => ({ isUnlocked: env.isUnlocked }),
}));
vi.mock("../../_store/PrivateRoomFilesStore", () => ({
  usePrivateRoomFilesStoreOptional: () => env.files,
}));
vi.mock("../../_store/EncryptionIdentityStore", () => ({
  useEncryptionIdentityStore: () => ({
    ownerId: "11111111-1111-4111-8111-111111111111",
  }),
}));
// The state the SDK's silent trust decision leaves, read by the pass too.
vi.mock("@docspace/shared/hooks/useRecoveryKeyTrust", () => ({
  useRecoveryKeyTrustState: () => env.state,
}));
vi.mock("@docspace/shared/services/encryption/recovery-key-trust", () => ({
  getTrustedRecoveryKey: () =>
    env.state.outcome === "trusted" ? env.state.key : null,
  getRecoveryKeyTrustState: () => env.state,
}));
vi.mock("@docspace/shared/services/encryption/secret-storage", () => ({
  SecretStorage: { getCached: () => ({}) },
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  getRoomRecoveryKeyMissingFiles: env.report,
  getRoomEncryptionKeys: vi.fn(async () => []),
  getFilePublicKeys: vi.fn(async () => []),
}));
vi.mock("@docspace/shared/api/rooms", () => ({ getRooms: env.rooms }));

import { COVERAGE_LOCK_PREFIX } from "@docspace/shared/services/private-room/recovery-key-coverage";

import RecoveryKeyCoverageEffect from "./RecoveryKeyCoverageEffect";

/** A lock shared by the tabs of the origin; `held` names one another tab holds. */
const fakeLocks = (held: string[] = []) => ({
  request: async (
    name: string,
    _options: unknown,
    callback: (lock: object | null) => Promise<unknown>,
  ) => (held.indexOf(name) !== -1 ? callback(null) : callback({ name })),
});
const setLocks = (locks: unknown) =>
  Object.defineProperty(navigator, "locks", { value: locks, configurable: true });

describe("SDK covers existing files of the open room only", () => {
  let root: Root | null = null;
  let renders = 0;
  const render = async () => {
    // A prop of its own: an observer renders again only for changed props.
    const changed = { "data-render": ++renders } as object;
    await act(async () => {
      root?.render(<RecoveryKeyCoverageEffect {...changed} />);
    });
    await act(async () => {
      await new Promise((done) => setTimeout(done, 10));
    });
  };

  beforeEach(() => {
    env.isUnlocked = true;
    env.files = { roomId: 7, canCreateInRoom: true, isArchive: false };
    env.state = { outcome: "trusted", recordRead: true, decision: "allowed", key: KEY };
    env.report.mockClear();
    env.rooms.mockClear();
    setLocks(fakeLocks());
    root = createRoot(document.createElement("div"));
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    setLocks(undefined);
  });

  it("Room opened in the SDK", async () => {
    await render();

    expect(env.report.mock.calls.map(([room]) => room)).toEqual([7]);
    // The user's other rooms are neither listed nor covered.
    expect(env.rooms).not.toHaveBeenCalled();
  });

  it.each([["none"], ["declined"]])("No decision or declined: %s", async (decision) => {
    env.state = Object.assign({}, env.state, { decision });

    await render();

    expect(env.report).not.toHaveBeenCalled();
  });

  it("Archived room in the SDK", async () => {
    env.files = { roomId: 7, canCreateInRoom: true, isArchive: true };

    await render();

    expect(env.report).not.toHaveBeenCalled();
  });

  it("Room list of the SDK", async () => {
    env.files = { roomId: null, canCreateInRoom: false, isArchive: false };

    await render();

    expect(env.report).not.toHaveBeenCalled();
    expect(env.rooms).not.toHaveBeenCalled();
  });

  // Spec: private-rooms/sdk-surface, "Key disabled and enabled again"
  it("Key disabled and enabled again", async () => {
    await render();
    await render();
    expect(env.report).toHaveBeenCalledTimes(1);

    const enabled = env.state;
    env.state = { ...enabled, key: { ...KEY, disabled: true } };
    await render();
    expect(env.report).toHaveBeenCalledTimes(1);

    env.state = enabled;
    await render();
    expect(env.report).toHaveBeenCalledTimes(2);
  });

  // Spec: private-rooms/encryption-core, "Existing files are covered by a pass in the background"
  it("Decision taken back and given again", async () => {
    await render();
    const allowed = env.state;

    env.state = { ...allowed, decision: "declined" };
    await render();
    expect(env.report).toHaveBeenCalledTimes(1);

    env.state = allowed;
    await render();
    expect(env.report).toHaveBeenCalledTimes(2);
  });

  it("Client tab runs the pass", async () => {
    setLocks(fakeLocks([`${COVERAGE_LOCK_PREFIX}11111111-1111-4111-8111-111111111111`]));

    await render();

    expect(env.report).not.toHaveBeenCalled();
  });
});
