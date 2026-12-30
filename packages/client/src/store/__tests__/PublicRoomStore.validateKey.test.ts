/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

import { ValidationStatus } from "@docspace/shared/enums";

const validatePublicRoomKey = vi.hoisted(() => vi.fn());

vi.mock("@docspace/shared/api", () => ({
  default: { rooms: { validatePublicRoomKey } },
}));

const { default: PublicRoomStore } = await import("../PublicRoomStore");

const createStore = () =>
  new PublicRoomStore({
    setIsSectionFilterLoading: vi.fn(),
    setIsSectionBodyLoading: vi.fn(),
  } as never);

describe("PublicRoomStore.validatePublicRoomKey", () => {
  beforeEach(() => {
    validatePublicRoomKey.mockReset();
  });

  it.each([null, ""])(
    "treats a link with the key %j as invalid without asking the server",
    (key) => {
      const store = createStore();

      store.validatePublicRoomKey(key);

      expect(store.roomStatus).toBe(ValidationStatus.Invalid);
      expect(store.isLoading).toBe(false);
      expect(validatePublicRoomKey).not.toHaveBeenCalled();
    },
  );

  it("takes the status of a link with a key from the server", async () => {
    validatePublicRoomKey.mockResolvedValue({
      status: ValidationStatus.Expired,
    });
    const store = createStore();

    store.validatePublicRoomKey("key");

    await vi.waitFor(() =>
      expect(store.roomStatus).toBe(ValidationStatus.Expired),
    );
    expect(validatePublicRoomKey).toHaveBeenCalledWith(
      "key",
      expect.any(URLSearchParams),
    );
  });
});
