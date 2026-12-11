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

import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { RecoveryPhraseDisplayModal } from "../RecoveryPhraseDisplayModal";

const WORDS = [
  "expose", "afford", "math", "truly", "render", "kid", "critic", "army",
  "attract", "dream", "peasant", "clerk", "vault", "combine", "carry",
  "pudding", "truly", "hazard", "loud", "lizard", "vessel", "finger",
  "creek", "cargo",
];
const MNEMONIC = WORDS.join(" ");

const getAcknowledge = () =>
  screen.getByRole("checkbox", { name: "Common:RecoveryPhraseAcknowledge" });

const getContinue = () =>
  screen.getByRole("button", { name: "Common:ContinueButton" });

const SAVE_ACTIONS = [
  "Common:RecoveryKitPrint",
  "Common:Download",
  "Common:CopyToClipboard",
];

const renderModal = () => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();

  render(
    <RecoveryPhraseDisplayModal
      visible
      mnemonic={MNEMONIC}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );

  return { onConfirm, onCancel };
};

// A closed ModalDialog stays mounted, hidden from assistive technology, so the
// confirmation is looked up among the dialogs that are actually open.
const queryConfirmation = () =>
  screen
    .queryAllByRole("dialog")
    .find((dialog) =>
      within(dialog).queryByText("Common:UnsavedChangesDescription"),
    ) ?? null;

describe("RecoveryPhraseDisplayModal", () => {
  it("Recovery phrase not yet acknowledged", async () => {
    const user = userEvent.setup();
    const { onConfirm, onCancel } = renderModal();
    const dialog = screen.getByRole("dialog", {
      name: "Common:RecoveryPhraseTitle",
    });

    await user.click(
      within(dialog).getByTestId("aside_header_close_icon_button"),
    );
    expect(onCancel).not.toHaveBeenCalled();
    expect(queryConfirmation()).not.toBeNull();

    await user.click(
      within(queryConfirmation()!).getByRole("button", {
        name: "Common:CloseButton",
      }),
    );

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("Acknowledge before close", () => {
    renderModal();
    expect(getAcknowledge()).not.toBeChecked();
    expect(getContinue()).toBeDisabled();
  });

  it("Words written down by hand", async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderModal();

    expect(getAcknowledge()).toBeEnabled();
    await user.click(getAcknowledge());
    expect(getContinue()).toBeEnabled();

    await user.click(getContinue());
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("Save action does not acknowledge", async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderModal();
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);

    await user.click(
      screen.getByRole("button", { name: "Common:CopyToClipboard" }),
    );

    expect(writeText).toHaveBeenCalledWith(MNEMONIC);
    expect(getAcknowledge()).not.toBeChecked();
    expect(getContinue()).toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("Icons shown: download is the button, print and copy are links", () => {
    renderModal();

    const download = screen.getByRole("button", { name: "Common:Download" });
    expect(download.tagName).toBe("BUTTON");
    expect(
      within(download).getByTestId("recovery_save_icon"),
    ).toBeInTheDocument();

    for (const name of ["Common:RecoveryKitPrint", "Common:CopyToClipboard"]) {
      const action = screen.getByRole("button", { name });
      expect(action.tagName).not.toBe("BUTTON");
      expect(within(action).queryByTestId("recovery_save_icon")).toBeNull();
    }
  });

  it("Name of an action", () => {
    renderModal();

    for (const name of SAVE_ACTIONS) {
      expect(screen.getByRole("button", { name })).toHaveAccessibleName(name);
    }
    expect(screen.getByTestId("recovery_save_icon")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("Recovery phrase step opened: warning block", () => {
    renderModal();
    const warning = screen.getByTestId("recovery_phrase_warning");

    expect(warning).toHaveTextContent("Common:RecoveryPhraseWarningTitle");
    expect(warning).toHaveTextContent("Common:RecoveryPhraseWarningText");
    expect(
      warning.compareDocumentPosition(
        screen.getByTestId("recovery_phrase_words"),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("Numbered words", () => {
    renderModal();
    const list = screen.getByTestId("recovery_phrase_words");

    expect(list.tagName).toBe("OL");
    expect(list).toHaveAttribute("dir", "ltr");
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(WORDS);
  });

  it("Copied by hand", () => {
    renderModal();
    const list = screen.getByTestId("recovery_phrase_words");

    expect(list.textContent).toBe(MNEMONIC);

    const setData = vi.fn();
    fireEvent.copy(list, { clipboardData: { setData } });
    expect(setData).toHaveBeenCalledWith("text/plain", MNEMONIC);
  });
});
