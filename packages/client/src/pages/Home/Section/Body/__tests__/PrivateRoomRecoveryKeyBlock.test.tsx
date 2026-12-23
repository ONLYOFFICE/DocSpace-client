// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const encryption = vi.hoisted(() => ({ isUnlocked: true }));
const trust = vi.hoisted(() => ({ outcome: "changed" as string, key: null as object | null }));
const review = vi.hoisted(() => vi.fn());

vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => encryption,
}));
vi.mock("@docspace/shared/hooks/useRecoveryKeyTrust", () => ({
  useRecoveryKeyTrustState: () => trust,
}));
vi.mock("@docspace/shared/services/encryption/recovery-key-trust", () => ({
  requestRecoveryKeyReview: review,
}));

import { PrivateRoomRecoveryKeyBlock } from "../PrivateRoomRecoveryKeyBlock";

const block = () => screen.queryByTestId("private_room_recovery_key_block");

afterEach(() => {
  encryption.isUnlocked = true;
  trust.outcome = "changed";
  trust.key = null;
});

describe("A recovery-key change that waits is reported by a block in a private room", () => {
  it("Change waits", () => {
    render(<PrivateRoomRecoveryKeyBlock isPrivate />);

    expect(block()).toHaveTextContent("Common:RecoveryKeyChangedTitle");
    expect(block()).toHaveTextContent("Common:RecoveryKeyChangedBarText");
  });

  it("Review from the block", async () => {
    render(<PrivateRoomRecoveryKeyBlock isPrivate />);

    await userEvent.click(
      screen.getByRole("button", { name: "Common:RecoveryKeyReview" }),
    );

    expect(review).toHaveBeenCalledTimes(1);
  });

  it("Key locked", () => {
    encryption.isUnlocked = false;

    render(<PrivateRoomRecoveryKeyBlock isPrivate />);

    expect(block()).toBeNull();
  });

  it("shows nothing outside a private room, for a trusted key or without a key", () => {
    const { rerender } = render(<PrivateRoomRecoveryKeyBlock isPrivate={false} />);
    expect(block()).toBeNull();

    for (const outcome of ["trusted", "none"]) {
      trust.outcome = outcome;
      rerender(<PrivateRoomRecoveryKeyBlock isPrivate />);
      expect(block()).toBeNull();
    }
  });
});

describe("A recovery key that is not accepted is reported with what to do", () => {
  it("Private room opened", () => {
    trust.outcome = "withdrawn";
    render(<PrivateRoomRecoveryKeyBlock isPrivate />);

    expect(block()).toHaveTextContent("Common:RecoveryKeyWithdrawnTitle");
    expect(block()).toHaveTextContent("Common:RecoveryKeyWithdrawnText");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("Disabled key", () => {
    trust.outcome = "withdrawn";
    trust.key = { disabled: true };
    render(<PrivateRoomRecoveryKeyBlock isPrivate />);

    expect(block()).toBeNull();
  });
});
