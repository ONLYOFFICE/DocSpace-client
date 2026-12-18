// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { OrganizationFileTrustDialog } from "..";

const renderDialog = () => {
  const onAccept = vi.fn();
  const onRefuse = vi.fn();
  render(
    <OrganizationFileTrustDialog
      visible
      fingerprint="0123456789abcdef0123456789abcdef"
      onAccept={onAccept}
      onRefuse={onRefuse}
    />,
  );
  return { onAccept, onRefuse };
};

describe("An issued file on a device without a confirmed pin is settled in one dialog", () => {
  it("Shown once", () => {
    renderDialog();

    expect(
      screen.getByRole("dialog", { name: "Common:RecoveryKeyIssuedFileTitle" }),
    ).toHaveTextContent("Common:RecoveryKeyIssuedFileConfirmText");
    expect(screen.getByTestId("recovery_key_fingerprint")).toHaveTextContent(
      "01234567 89abcdef 01234567 89abcdef",
    );
  });

  it("Trusted", async () => {
    const { onAccept, onRefuse } = renderDialog();

    await userEvent.click(screen.getByRole("button", { name: "Common:RecoveryKeyIssuedFileAccept" }));

    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onRefuse).not.toHaveBeenCalled();
  });

  it("Not trusted", async () => {
    const { onAccept, onRefuse } = renderDialog();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Common:KeyChangedRefuse" }));
    await user.keyboard("{Escape}");

    expect(onRefuse).toHaveBeenCalledTimes(2);
    expect(onAccept).not.toHaveBeenCalled();
  });
});
