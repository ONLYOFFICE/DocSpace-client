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

// The passphrase-change dialog rendered with the real ui-kit, for the
// behaviour that lives in the dialog chrome; KeyRotationDialog.test.tsx
// stubs the kit and covers the validation rules.

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { KeyRotationDialog } from "../KeyRotationDialog";

beforeAll(() => {
  // The strength tooltip mounts floating-ui, which jsdom does not provide.
  globalThis.ResizeObserver = class {
    observe() {}

    unobserve() {}

    disconnect() {}
  };
});

type DialogProps = React.ComponentProps<typeof KeyRotationDialog>;

const renderDialog = (props: Partial<DialogProps> = {}) => {
  const onSubmit = vi.fn();
  const onCancel = vi.fn();

  render(
    <KeyRotationDialog
      visible
      onSubmit={onSubmit}
      onCancel={onCancel}
      {...props}
    />,
  );

  return { onSubmit, onCancel };
};

// Chrome moves the focus of a field that becomes disabled to the page body;
// jsdom leaves it on the field, and blur() does nothing on a disabled field.
const dropFocusToBody = () => {
  document.body.tabIndex = -1;
  document.body.focus();
  document.body.removeAttribute("tabindex");
  expect(document.body).toHaveFocus();
};

// A closed ModalDialog stays mounted, hidden from assistive technology, so the
// confirmation is looked up among the dialogs that are actually open.
const queryConfirmation = () =>
  screen
    .queryAllByRole("dialog")
    .find((dialog) =>
      within(dialog).queryByText("Common:UnsavedChangesDescription"),
    ) ?? null;

describe("KeyRotationDialog", () => {
  // Spec: private-rooms/key-management, "Key dialogs ignore a click beside them"
  it("Backdrop click on the passphrase-change dialog", () => {
    const { onCancel } = renderDialog();

    fireEvent.mouseDown(document.getElementById("modal-onMouseDown-close")!);

    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("Typed passphrase-change kept", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderDialog();
    const current = screen.getByPlaceholderText(
      "Common:EnterCurrentPassphrase",
    );

    await user.type(current, "old horse battery");
    await user.keyboard("{Escape}");
    expect(queryConfirmation()).not.toBeNull();

    await user.keyboard("{Escape}");

    expect(queryConfirmation()).toBeNull();
    expect(onCancel).not.toHaveBeenCalled();
    expect(current).toHaveValue("old horse battery");
  });

  it("Passphrase change dialog", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.type(
      screen.getByPlaceholderText("Common:EnterCurrentPassphrase"),
      "old horse battery",
    );
    await user.keyboard("{Escape}");

    const confirmation = queryConfirmation();
    expect(confirmation).toHaveTextContent("Common:UnsavedChanges");
    expect(
      within(confirmation as HTMLElement).getByRole("button", {
        name: "Common:CloseButton",
      }),
    ).toBeInTheDocument();
  });

  it("Passphrase change on Enter", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderDialog();

    await user.type(
      screen.getByLabelText("Common:CurrentPassphrase"),
      "old horse battery",
    );
    await user.type(
      screen.getByLabelText("Common:NewPassphrase"),
      "Correct1horse!battery",
    );
    await user.type(
      screen.getByLabelText("Common:ConfirmNewPassphrase"),
      "Correct1horse!battery",
    );
    await user.keyboard("{Enter}");

    expect(onSubmit).toHaveBeenCalledWith(
      "old horse battery",
      "Correct1horse!battery",
    );
  });

  // Spec: private-rooms/key-management, "A new passphrase equal to the current one is named"
  it("Enter with the same passphrase", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderDialog();
    const same = "Correct1horse!battery";
    const newField = screen.getByLabelText("Common:NewPassphrase");

    await user.type(screen.getByLabelText("Common:CurrentPassphrase"), same);
    await user.type(newField, same);
    await user.type(screen.getByLabelText("Common:ConfirmNewPassphrase"), same);

    expect(newField).toHaveAttribute("aria-invalid", "true");
    await waitFor(() =>
      expect(screen.getByTestId("key-dialog-announcement")).toHaveTextContent(
        "Common:PassphraseMustBeDifferent",
      ),
    );

    fireEvent.keyDown(newField, { key: "Enter" });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("Divider between the current and the new passphrase", () => {
    renderDialog();
    const divider = screen.getByTestId("passphrase_change_divider");
    const follows = (node: Element) =>
      divider.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING;

    expect(follows(screen.getByLabelText("Common:CurrentPassphrase"))).toBe(0);
    expect(follows(screen.getByLabelText("Common:NewPassphrase"))).not.toBe(0);
  });

  it("Enter while the action is disabled", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderDialog();

    await user.type(
      screen.getByLabelText("Common:CurrentPassphrase"),
      "old horse battery",
    );
    await user.type(screen.getByLabelText("Common:NewPassphrase"), "short");
    await user.type(
      screen.getByLabelText("Common:ConfirmNewPassphrase"),
      "short",
    );
    await user.keyboard("{Enter}");

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("Focus kept after a wrong current passphrase", async () => {
    const user = userEvent.setup();
    let failChange = () => {};
    const Host = () => {
      const [changing, setChanging] = useState(false);
      const [error, setError] = useState<string | null>(null);
      failChange = () => {
        setChanging(false);
        setError("Common:InvalidPassphrase");
      };
      return (
        <KeyRotationDialog
          visible
          isLoading={changing}
          error={error}
          onSubmit={async () => {
            setError(null);
            setChanging(true);
          }}
          onCancel={() => {}}
        />
      );
    };
    render(<Host />);
    const current = screen.getByLabelText("Common:CurrentPassphrase");
    const confirm = screen.getByLabelText("Common:ConfirmNewPassphrase");

    await user.type(current, "wrong horse battery");
    await user.type(
      screen.getByLabelText("Common:NewPassphrase"),
      "Correct1horse!battery",
    );
    await user.type(confirm, "Correct1horse!battery");
    await user.keyboard("{Enter}");
    expect(confirm).toBeDisabled();
    dropFocusToBody();
    act(() => failChange());

    expect(current).toHaveAttribute("aria-invalid", "true");
    expect(current).toHaveFocus();
  });

  it("Enter on the cancel action", async () => {
    const user = userEvent.setup();
    const { onSubmit, onCancel } = renderDialog();

    screen.getByRole("button", { name: "Common:CancelButton" }).focus();
    await user.keyboard("{Enter}");

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
