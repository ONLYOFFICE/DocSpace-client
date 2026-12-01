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
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import enCommon from "PUBLIC_DIR/locales/en/Common.json";

// The props the dialog hands to the kit's password input, which still renders.
const passwordInputProps: Array<Record<string, unknown>> = vi.hoisted(() => []);

vi.mock("@onlyoffice/apps-ui-kit/components/password-input", async (io) => {
  const actual = (await io()) as typeof import("@onlyoffice/apps-ui-kit/components/password-input");
  const { createElement } = await import("react");
  const Spy = (props: Record<string, unknown>) => {
    passwordInputProps.push(props);
    return createElement(
      actual.PasswordInput as unknown as React.ComponentType<Record<string, unknown>>,
      props,
    );
  };
  return { ...actual, PasswordInput: Spy };
});

import { PassphraseModal } from "../PassphraseModal";

beforeAll(() => {
  // The strength tooltip mounts floating-ui, which jsdom does not provide.
  globalThis.ResizeObserver = class {
    observe() {}

    unobserve() {}

    disconnect() {}
  };
});

type ModalProps = React.ComponentProps<typeof PassphraseModal>;

const renderModal = (props: Partial<ModalProps> = {}) => {
  const onSubmit = vi.fn();
  const onCancel = vi.fn();

  render(
    <PassphraseModal
      visible
      isNew={false}
      onSubmit={onSubmit}
      onCancel={onCancel}
      {...props}
    />,
  );

  return { onSubmit, onCancel };
};

const getPassphraseInput = () =>
  screen.getByPlaceholderText("Common:Passphrase") as HTMLInputElement;

const getConfirmInput = () =>
  screen.getByPlaceholderText("Common:ConfirmPassphrase") as HTMLInputElement;

const getAnnouncement = () => screen.getByTestId("key-dialog-announcement");

const CYRILLIC = "абвгдеёжзийклмнопрсту";
const CJK = "春眠不觉晓处处闻啼鸟夜来风雨声花落知多少";

const anotherScript = (lengths: number[]) =>
  lengths.flatMap((length) => [
    ["Cyrillic", length, CYRILLIC.slice(0, length)] as const,
    ["CJK", length, CJK.slice(0, length)] as const,
  ]);

// The text assistive technology reads together with the field.
const describedText = (field: HTMLElement) =>
  (field.getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");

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

describe("PassphraseModal", () => {
  it("submits the passphrase on Enter", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderModal();

    await user.type(getPassphraseInput(), "correct horse battery");
    await user.keyboard("{Enter}");

    expect(onSubmit).toHaveBeenCalledWith("correct horse battery", undefined);
  });

  it("passes the remember device flag on Enter", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderModal({ showRememberDevice: true });

    await user.type(getPassphraseInput(), "correct horse battery");
    await user.keyboard("{Enter}");

    expect(onSubmit).toHaveBeenCalledWith("correct horse battery", false);
  });

  it("Option explains the trade-off: the remember option carries its hint", () => {
    renderModal({ showRememberDevice: true });
    expect(screen.getByText("Common:RememberDeviceHint")).toBeInTheDocument();
  });

  it("Option placed with the passphrase field: reading order, unticked", () => {
    renderModal({
      showRememberDevice: true,
      externalError: "Common:InvalidPassphrase",
      onForgotPassphrase: vi.fn(),
      onPasskeyUnlock: vi.fn(),
    });

    const option = screen.getByRole("checkbox", {
      name: "Common:RememberDeviceLabel",
    });
    const forgot = screen.getByTestId("forgot_passphrase_link");
    const passkey = screen.getByTestId("passkey_unlock_link");
    const follows = (a: Element, b: Element) =>
      !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

    expect(option).not.toBeChecked();
    expect(follows(getPassphraseInput(), option)).toBe(true);
    expect(follows(option, forgot)).toBe(true);
    expect(follows(forgot, passkey)).toBe(true);
  });

  it("shows no remember hint when the option is not offered", () => {
    renderModal();
    expect(screen.queryByText("Common:RememberDeviceHint")).toBeNull();
  });

  it("ignores Enter while the passphrase is too short", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderModal();

    await user.type(getPassphraseInput(), "short");
    await user.keyboard("{Enter}");

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("Unlock in progress", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    // The prompt stays open with isLoading while the unlock runs, the way the
    // encryption context hosts it.
    const Host = () => {
      const [unlocking, setUnlocking] = useState(false);
      return (
        <PassphraseModal
          visible
          isNew={false}
          isLoading={unlocking}
          onSubmit={(...args) => {
            onSubmit(...args);
            setUnlocking(true);
          }}
          onCancel={() => {}}
        />
      );
    };
    render(<Host />);

    await user.type(getPassphraseInput(), "correct horse battery");
    await user.keyboard("{Enter}");
    await user.keyboard("{Enter}");
    // userEvent sends no keys to the now disabled field; a key that still
    // reaches it must not submit either.
    fireEvent.keyDown(getPassphraseInput(), { key: "Enter" });

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it.each([
    {
      flow: "unlock",
      isNew: false,
      action: "Common:UnlockKey",
      fields: ["Common:Passphrase"],
    },
    {
      flow: "key generation",
      isNew: true,
      action: "Common:ContinueButton",
      fields: ["Common:Passphrase", "Common:ConfirmPassphrase"],
    },
  ])("Busy reported to assistive technology: $flow", ({ isNew, action, fields }) => {
    renderModal({ isNew, isLoading: true });

    expect(screen.getByRole("button", { name: action })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    for (const name of fields) {
      expect(screen.getByLabelText(name)).toBeDisabled();
    }
  });

  it("submits both fields on Enter when creating a passphrase", async () => {
    const user = userEvent.setup();
    const { onSubmit } = renderModal({ isNew: true });

    await user.type(getPassphraseInput(), "Correct1horse!battery");
    await user.type(
      screen.getByPlaceholderText("Common:ConfirmPassphrase"),
      "Correct1horse!battery",
    );
    await user.keyboard("{Enter}");

    expect(onSubmit).toHaveBeenCalledWith("Correct1horse!battery", undefined);
  });

  describe("Forgot passphrase link", () => {
    it("Link before any attempt", async () => {
      const user = userEvent.setup();
      const onForgotPassphrase = vi.fn();
      renderModal({ onForgotPassphrase });

      const link = screen.getByTestId("forgot_passphrase_link");
      expect(link).toHaveTextContent("Common:ForgotPassphrase");

      await user.click(link);
      expect(onForgotPassphrase).toHaveBeenCalledTimes(1);
    });

    it("Link after failure", () => {
      renderModal({
        onForgotPassphrase: vi.fn(),
        externalError: "Common:InvalidPassphrase",
      });

      expect(screen.getByTestId("forgot_passphrase_link")).toBeInTheDocument();
    });

    it("Link under the remember option", () => {
      renderModal({ onForgotPassphrase: vi.fn(), showRememberDevice: true });

      const hint = screen.getByText("Common:RememberDeviceHint");
      const link = screen.getByTestId("forgot_passphrase_link");
      expect(
        hint.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).not.toBe(0);
    });

    it("Passphrase creation", () => {
      renderModal({ isNew: true, onForgotPassphrase: vi.fn() });

      expect(screen.queryByTestId("forgot_passphrase_link")).toBeNull();
    });

    it("shows no link where there is no recovery path", () => {
      renderModal();

      expect(screen.queryByTestId("forgot_passphrase_link")).toBeNull();
    });
  });

  describe("A generated passphrase fills both fields", () => {
    const generate = (user: ReturnType<typeof userEvent.setup>) =>
      user.click(screen.getByTestId("generate_passphrase_link"));

    const getSubmit = () =>
      screen.getByRole("button", { name: "Common:ContinueButton" });

    it("Generate", async () => {
      const user = userEvent.setup();
      const { onSubmit } = renderModal({ isNew: true });

      await generate(user);

      const generated = getPassphraseInput().value;
      expect(generated.length).toBeGreaterThanOrEqual(12);
      expect(getConfirmInput()).toHaveValue(generated);
      expect(getPassphraseInput()).toHaveAttribute("type", "text");
      await waitFor(() => expect(getSubmit()).toBeEnabled());

      await user.click(getSubmit());
      expect(onSubmit).toHaveBeenCalledWith(generated, undefined);
    });

    it("Generate over typed input", async () => {
      const user = userEvent.setup();
      renderModal({ isNew: true });

      await user.type(getPassphraseInput(), "Correct1horse!battery");
      await user.type(getConfirmInput(), "Different1horse!battery");
      expect(getConfirmInput()).toHaveAttribute("aria-invalid", "true");

      await generate(user);

      expect(getConfirmInput()).toHaveValue(getPassphraseInput().value);
      expect(getConfirmInput()).not.toHaveAttribute("aria-invalid", "true");
      expect(describedText(getConfirmInput())).not.toContain(
        "Common:PassphraseMismatch",
      );
    });

    it("Generated characters", async () => {
      const user = userEvent.setup();
      renderModal({ isNew: true });

      for (let round = 0; round < 30; round += 1) {
        await generate(user);
        const generated = getPassphraseInput().value;

        expect(generated).toHaveLength(12);
        expect(generated).toMatch(/[A-Z]/);
        expect(generated).toMatch(/\d/);
        expect(generated).toMatch(/[!@#$%^&*]/);
      }
    });

    it("Edit after generating", async () => {
      const user = userEvent.setup();
      renderModal({ isNew: true });

      await generate(user);
      const generated = getPassphraseInput().value;
      await user.type(getPassphraseInput(), "x");

      expect(getConfirmInput()).toHaveValue(generated);
      expect(getConfirmInput()).toHaveAttribute("aria-invalid", "true");
      expect(describedText(getConfirmInput())).toContain(
        "Common:PassphraseMismatch",
      );
      expect(getSubmit()).toBeDisabled();

      await user.type(getConfirmInput(), "x");
      await waitFor(() => expect(getSubmit()).toBeEnabled());
    });
  });

  describe("A new passphrase needs no particular characters", () => {
    const getSubmit = () =>
      screen.getByRole("button", { name: "Common:ContinueButton" });

    it("Lowercase words", async () => {
      const user = userEvent.setup();
      renderModal({ isNew: true });

      await user.type(getPassphraseInput(), "lorem ipsum dolor sitx");
      await user.type(getConfirmInput(), "lorem ipsum dolor sitx");

      await waitFor(() => expect(getSubmit()).toBeEnabled());
    });

    it("Common pattern still refused", async () => {
      const user = userEvent.setup();
      renderModal({ isNew: true });

      await user.type(getPassphraseInput(), "my password is long");
      await user.type(getConfirmInput(), "my password is long");

      expect(getSubmit()).toBeDisabled();
    });

    it.each(anotherScript([12, 16, 20]))(
      "New passphrase after a recovery in another script: %s, %i characters",
      async (_, length, passphrase) => {
        expect(passphrase).toHaveLength(length);
        const user = userEvent.setup();
        const { onSubmit } = renderModal({ isNew: true });

        await user.type(getPassphraseInput(), passphrase);
        await user.type(getConfirmInput(), passphrase);

        await waitFor(() => expect(getSubmit()).toBeEnabled());
        expect(getPassphraseInput()).not.toHaveAttribute("aria-invalid", "true");
        expect(screen.queryByText("Common:PassphraseCommonPattern")).toBeNull();
        expect(getAnnouncement().textContent).toBe("");

        await user.click(getSubmit());
        expect(onSubmit).toHaveBeenCalledWith(passphrase, undefined);
      },
    );

    it.each(anotherScript([11]))(
      "Too short in another script: %s, %i characters",
      async (_, length, passphrase) => {
        expect(passphrase).toHaveLength(length);
        const user = userEvent.setup();
        renderModal({ isNew: true });

        await user.type(getPassphraseInput(), passphrase);
        await user.type(getConfirmInput(), passphrase);

        expect(getSubmit()).toBeDisabled();
      },
    );

    it("Rules tooltip", () => {
      passwordInputProps.length = 0;
      renderModal({ isNew: true });

      const field = passwordInputProps.find((p) => p.inputName === "passphrase");
      expect(field?.tooltipPasswordLength).toBe(
        "Common:PasswordMinimumLength: 12",
      );
      expect(field?.passwordSettings).toMatchObject({
        minLength: 12,
        upperCase: false,
        digits: false,
        specSymbols: false,
      });
      expect(field?.tooltipPasswordDigits).toBeUndefined();
      expect(field?.tooltipPasswordCapital).toBeUndefined();
      expect(field?.tooltipPasswordSpecial).toBeUndefined();
    });
  });

  describe("The strength grade does not contradict the passphrase rules", () => {
    const strengthLine = () => screen.getByTestId("passphrase_strength");

    it("Long passphrase without a required character", async () => {
      const user = userEvent.setup();
      renderModal({ isNew: true });

      await user.type(getPassphraseInput(), "lorem ipsum dolor sitx");

      // The grade the meter gives it, no longer held at weak.
      expect(
        within(strengthLine()).getByText("Common:PassphraseStrengthGood"),
      ).toBeInTheDocument();
    });

    it("Passphrase too short", async () => {
      const user = userEvent.setup();
      renderModal({ isNew: true });

      await user.type(getPassphraseInput(), "Tx7$kp!aL2n");

      expect(
        within(strengthLine()).getByText("Common:PassphraseStrengthWeak"),
      ).toBeInTheDocument();
    });

    it("All rules met", async () => {
      const user = userEvent.setup();
      renderModal({ isNew: true });

      await user.type(getPassphraseInput(), "Tx7$kp!aL2nQz@vR");

      expect(
        within(strengthLine()).getByText("Common:PassphraseStrengthStrong"),
      ).toBeInTheDocument();
    });

    it("Accepted passphrase is not weak", async () => {
      const user = userEvent.setup();
      renderModal({ isNew: true });
      const passphrase = "!@#$%^&*()_+";
      expect(passphrase).toHaveLength(12);

      await user.type(getPassphraseInput(), passphrase);
      await user.type(getConfirmInput(), passphrase);

      expect(strengthLine()).toHaveTextContent(
        /Common:PassphraseStrength(Fair|Good|Strong)$/,
      );
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Common:ContinueButton" }),
        ).toBeEnabled(),
      );
    });
  });

  describe("Passphrase strength gate", () => {
    it("Strength line shows a grade only", async () => {
      const user = userEvent.setup();
      renderModal({ isNew: true });

      await user.type(getPassphraseInput(), "lorem ipsum dolor sitx");

      const strengthLine = screen.getByTestId("passphrase_strength");
      expect(strengthLine.children).toHaveLength(2);
      expect(strengthLine).toHaveTextContent(
        /^Common:PassphraseStrengthLabel: Common:PassphraseStrengthGood$/,
      );
    });
  });

  // Spec: private-rooms/key-management, "Key dialogs ignore a click beside them"
  it("Backdrop click on the unlock prompt", () => {
    const { onCancel } = renderModal();

    fireEvent.mouseDown(document.getElementById("modal-onMouseDown-close")!);

    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("Escape still cancels", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderModal();

    await user.keyboard("{Escape}");

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("Typed passphrase kept", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderModal({ isNew: true });

    await user.type(getPassphraseInput(), "Correct1horse!battery");
    await user.keyboard("{Escape}");
    expect(queryConfirmation()).not.toBeNull();

    await user.keyboard("{Escape}");

    expect(queryConfirmation()).toBeNull();
    expect(onCancel).not.toHaveBeenCalled();
    expect(getPassphraseInput()).toHaveValue("Correct1horse!battery");
  });

  it("Typed passphrase kept from the keyboard", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderModal({ isNew: true });

    await user.type(getPassphraseInput(), "Correct1horse!battery");
    await user.keyboard("{Escape}");
    const cancel = within(queryConfirmation()!).getByRole("button", {
      name: "Common:CancelButton",
    });
    cancel.focus();
    await user.keyboard("{Enter}");

    expect(queryConfirmation()).toBeNull();
    expect(onCancel).not.toHaveBeenCalled();
    expect(getPassphraseInput()).toHaveValue("Correct1horse!battery");
  });

  it("Typed passphrase discarded", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderModal({ isNew: true });

    await user.type(getPassphraseInput(), "Correct1horse!battery");
    await user.keyboard("{Escape}");
    await user.click(
      within(queryConfirmation()!).getByRole("button", {
        name: "Common:CloseButton",
      }),
    );

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(queryConfirmation()).toBeNull();
  });

  it("Nothing typed yet", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderModal({ isNew: true });

    await user.keyboard("{Escape}");

    expect(queryConfirmation()).toBeNull();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("Unlock prompt closes at once", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderModal();

    await user.type(getPassphraseInput(), "correct horse battery");
    await user.keyboard("{Escape}");

    expect(queryConfirmation()).toBeNull();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("Mismatched confirmation", async () => {
    const user = userEvent.setup();
    renderModal({ isNew: true });

    await user.type(getPassphraseInput(), "Correct1horse!battery");
    await user.type(getConfirmInput(), "Different1horse!battery");

    expect(getConfirmInput()).toHaveAttribute("aria-invalid", "true");
    expect(describedText(getConfirmInput())).toContain(
      "Common:PassphraseMismatch",
    );
    await waitFor(() =>
      expect(getAnnouncement()).toHaveTextContent("Common:PassphraseMismatch"),
    );
  });

  it("Wrong passphrase announced", async () => {
    const user = userEvent.setup();
    renderModal({ externalError: "Common:InvalidPassphrase" });

    expect(getPassphraseInput()).toHaveAttribute("aria-invalid", "true");
    expect(describedText(getPassphraseInput())).toContain(
      "Common:InvalidPassphrase",
    );
    await waitFor(() =>
      expect(getAnnouncement()).toHaveTextContent("Common:InvalidPassphrase"),
    );
    const announcement = getAnnouncement();

    await user.type(getPassphraseInput(), "again");

    expect(getAnnouncement()).toBe(announcement);
    expect(announcement).toHaveTextContent("Common:InvalidPassphrase");
  });

  it("Focus kept after a wrong passphrase", async () => {
    const user = userEvent.setup();
    let failUnlock = () => {};
    const Host = () => {
      const [unlocking, setUnlocking] = useState(false);
      const [error, setError] = useState<string | null>(null);
      failUnlock = () => {
        setUnlocking(false);
        setError("Common:InvalidPassphrase");
      };
      return (
        <PassphraseModal
          visible
          isNew={false}
          isLoading={unlocking}
          externalError={error}
          onSubmit={() => {
            setError(null);
            setUnlocking(true);
          }}
          onCancel={() => {}}
        />
      );
    };
    render(<Host />);

    await user.type(getPassphraseInput(), "wrong horse battery");
    await user.keyboard("{Enter}");
    dropFocusToBody();
    act(() => failUnlock());

    expect(getPassphraseInput()).toHaveFocus();
  });

  it("Error cleared", async () => {
    const user = userEvent.setup();
    renderModal({ isNew: true });

    await user.type(getPassphraseInput(), "Correct1horse!battery");
    await user.type(getConfirmInput(), "Different1horse!battery");
    await waitFor(() =>
      expect(getAnnouncement()).toHaveTextContent("Common:PassphraseMismatch"),
    );

    await user.clear(getConfirmInput());
    await user.type(getConfirmInput(), "Correct1horse!battery");

    expect(getConfirmInput()).not.toHaveAttribute("aria-invalid", "true");
    expect(describedText(getConfirmInput())).not.toContain(
      "Common:PassphraseMismatch",
    );
    expect(getAnnouncement()).toHaveTextContent("");
  });

  it("Prompt opened", () => {
    renderModal();

    expect(getPassphraseInput()).toHaveFocus();
  });

  it("Unlock completed", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    // The prompt is mounted only while an operation waits for the passphrase,
    // the way the encryption context hosts it.
    const Host = () => {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          {open ? (
            <PassphraseModal
              visible
              isNew={false}
              onSubmit={(...args) => {
                onSubmit(...args);
                setOpen(false);
              }}
              onCancel={() => setOpen(false)}
            />
          ) : null}
        </>
      );
    };
    render(<Host />);
    const trigger = screen.getByRole("button", { name: "Open" });

    await user.click(trigger);
    expect(getPassphraseInput()).toHaveFocus();
    await user.type(getPassphraseInput(), "correct horse battery");
    await user.keyboard("{Enter}");

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  // Spec: private-rooms/key-management, "Tab in key dialogs follows the visual order and stays inside the dialog"
  // jsdom lays nothing out, and the dialog's focus trap leaves out controls
  // without a box: every element gets one here, so the trap sees the dialog.
  describe("Tab order", () => {
    beforeEach(() => {
      vi.spyOn(Element.prototype, "getClientRects").mockImplementation(() => {
        const rects = [new DOMRect(0, 0, 10, 10)];
        return Object.assign(rects, { item: (i: number) => rects[i] ?? null });
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    const getToggles = () =>
      within(
        screen.getByRole("dialog", { name: "Common:CreatePassphrase" }),
      ).getAllByRole("button", { name: "Show" });

    it("Option placed with the passphrase field: Tab order", async () => {
      const user = userEvent.setup();
      renderModal({
        showRememberDevice: true,
        externalError: "Common:InvalidPassphrase",
        onForgotPassphrase: vi.fn(),
        onPasskeyUnlock: vi.fn(),
      });
      const dialog = screen.getByRole("dialog");

      getPassphraseInput().focus();
      await user.tab();
      expect(within(dialog).getByRole("button", { name: "Show" })).toHaveFocus();
      await user.tab();
      expect(
        screen.getByRole("checkbox", { name: "Common:RememberDeviceLabel" }),
      ).toHaveFocus();
      await user.tab();
      expect(screen.getByTestId("forgot_passphrase_link")).toHaveFocus();
      await user.tab();
      expect(screen.getByTestId("passkey_unlock_link")).toHaveFocus();
    });

    it("Forward through the creation dialog", async () => {
      const user = userEvent.setup();
      renderModal({ isNew: true });
      await user.type(getPassphraseInput(), "Correct1horse!battery");
      await user.type(getConfirmInput(), "Correct1horse!battery");
      const [passphraseToggle, confirmToggle] = getToggles();

      getPassphraseInput().focus();
      await user.tab();
      expect(passphraseToggle).toHaveFocus();
      await user.tab();
      expect(getConfirmInput()).toHaveFocus();
      await user.tab();
      expect(confirmToggle).toHaveFocus();
      await user.tab();
      expect(
        screen.getByRole("button", { name: "Common:ContinueButton" }),
      ).toHaveFocus();
      await user.tab();
      expect(
        screen.getByRole("button", { name: "Common:CancelButton" }),
      ).toHaveFocus();
    });

    it("Backwards from the primary action", async () => {
      const user = userEvent.setup();
      renderModal({ isNew: true });
      await user.type(getPassphraseInput(), "Correct1horse!battery");
      await user.type(getConfirmInput(), "Correct1horse!battery");
      const [, confirmToggle] = getToggles();

      screen.getByRole("button", { name: "Common:ContinueButton" }).focus();
      await user.tab({ shift: true });

      expect(confirmToggle).toHaveFocus();
    });

    const getClose = () =>
      within(
        screen.getByRole("dialog", { name: "Common:CreatePassphrase" }),
      ).getByRole("button", { name: "Close" });

    it("Tab wraps from the last control", async () => {
      const user = userEvent.setup();
      render(<button type="button">Page</button>);
      renderModal({ isNew: true });

      screen.getByRole("button", { name: "Common:CancelButton" }).focus();
      await user.tab();

      expect(getClose()).toHaveFocus();
    });

    it("Shift+Tab wraps from the first control", async () => {
      const user = userEvent.setup();
      render(<button type="button">Page</button>);
      renderModal({ isNew: true });

      getClose().focus();
      await user.tab({ shift: true });

      expect(
        screen.getByRole("button", { name: "Common:CancelButton" }),
      ).toHaveFocus();
    });

    it("A confirmation over a key dialog holds the focus", async () => {
      const user = userEvent.setup();
      render(<button type="button">Page</button>);
      renderModal({ isNew: true });
      await user.type(getPassphraseInput(), "Correct1horse!battery");
      await user.keyboard("{Escape}");
      const confirmation = queryConfirmation();
      if (!confirmation) throw new Error("The confirmation did not open");

      const presses = within(confirmation).getAllByRole("button").length * 2 + 1;
      for (let i = 0; i < presses; i += 1) {
        await user.tab();
        expect(confirmation.contains(document.activeElement)).toBe(true);
      }
    });
  });

  describe("Auto-try on unlock", () => {
    const props = { onSubmit: vi.fn(), onCancel: vi.fn() };

    it("tries the passkey once when the unlock dialog opens", () => {
      const onPasskeyUnlock = vi.fn();
      const { rerender } = render(
        <PassphraseModal visible isNew={false} {...props} onPasskeyUnlock={onPasskeyUnlock} />,
      );

      expect(onPasskeyUnlock).toHaveBeenCalledTimes(1);

      const nextCallback = vi.fn();
      rerender(
        <PassphraseModal visible isNew={false} {...props} onPasskeyUnlock={nextCallback} />,
      );

      expect(onPasskeyUnlock).toHaveBeenCalledTimes(1);
      expect(nextCallback).not.toHaveBeenCalled();
    });

    it("tries again after the dialog is closed and reopened", () => {
      const onPasskeyUnlock = vi.fn();
      const { rerender } = render(
        <PassphraseModal visible isNew={false} {...props} onPasskeyUnlock={onPasskeyUnlock} />,
      );
      rerender(
        <PassphraseModal visible={false} isNew={false} {...props} onPasskeyUnlock={onPasskeyUnlock} />,
      );
      rerender(
        <PassphraseModal visible isNew={false} {...props} onPasskeyUnlock={onPasskeyUnlock} />,
      );

      expect(onPasskeyUnlock).toHaveBeenCalledTimes(2);
    });

    it("never tries it in the creation dialog", () => {
      const onPasskeyUnlock = vi.fn();
      render(<PassphraseModal visible isNew {...props} onPasskeyUnlock={onPasskeyUnlock} />);

      expect(onPasskeyUnlock).not.toHaveBeenCalled();
    });
  });

  describe("Unlock with the passphrase", () => {
    it("Confirm action names the unlock", () => {
      renderModal();

      expect(
        screen.getByRole("button", { name: "Common:UnlockKey" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Common:ContinueButton" }),
      ).toBeNull();
    });

    it("keeps Continue for a new passphrase", () => {
      renderModal({ isNew: true });

      expect(
        screen.getByRole("button", { name: "Common:ContinueButton" }),
      ).toBeInTheDocument();
    });
  });

  describe("Unlock prompt speaks about files", () => {
    it("Hint of the unlock dialog", () => {
      renderModal();

      expect(screen.getByText("Common:PassphraseHint")).toBeInTheDocument();
      expect(enCommon.PassphraseHint).toMatch(/encrypted files/i);
      expect(enCommon.PassphraseHint).toMatch(/private rooms/i);
      expect(enCommon.PassphraseHint).not.toMatch(/private key|device/i);
    });
  });
});
