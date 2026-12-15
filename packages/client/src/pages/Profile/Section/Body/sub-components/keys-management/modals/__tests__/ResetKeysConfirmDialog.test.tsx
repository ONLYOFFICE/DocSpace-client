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

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { HasRecoveryKeyContext } from "@docspace/shared/context/recovery-key";

import { ResetKeysConfirmDialog } from "../ResetKeysConfirmDialog";

type DialogProps = React.ComponentProps<typeof ResetKeysConfirmDialog>;

const renderDialog = (props: Partial<DialogProps> = {}) => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();

  render(
    <ResetKeysConfirmDialog
      visible
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...props}
    />,
  );

  return { onConfirm, onCancel };
};

describe("ResetKeysConfirmDialog", () => {
  // Spec: private-rooms/key-management, "Key dialogs ignore a click beside them"
  it("Backdrop click on the reset dialog", () => {
    const { onConfirm, onCancel } = renderDialog();

    fireEvent.mouseDown(document.getElementById("modal-onMouseDown-close")!);

    expect(onCancel).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("Reset token on Enter", async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderDialog();
    const field = screen.getByRole("textbox", {
      name: "Common:ResetEncryptionKeysConfirmation",
    });

    await user.type(field, "Common:ResetEncryptionKeysConfirmationToke");
    await user.keyboard("{Enter}");
    expect(onConfirm).not.toHaveBeenCalled();

    await user.type(field, "n");
    await user.keyboard("{Enter}");

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe("Texts that say access cannot be restored have a wording for a portal with a recovery key: Reset dialog", () => {
  const renderWith = (hasRecoveryKey: boolean) =>
    render(
      <HasRecoveryKeyContext.Provider value={hasRecoveryKey}>
        <ResetKeysConfirmDialog visible onConfirm={vi.fn()} onCancel={vi.fn()} />
      </HasRecoveryKeyContext.Provider>,
    );

  it("Without a recovery key the text is the former one", () => {
    renderWith(false);
    expect(screen.getByText("Common:ResetEncryptionKeysWarning")).toBeInTheDocument();
  });

  it("With a recovery key the text is the new one", () => {
    renderWith(true);
    expect(
      screen.getByText("Common:ResetEncryptionKeysWarningWithRecoveryKey"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Common:ResetEncryptionKeysWarning")).toBeNull();
  });
});
