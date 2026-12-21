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


import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@docspace/shared/services/encryption/recovery-key", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  registerRecoveryKey: vi.fn(),
  replaceRecoveryKey: vi.fn(),
}));
vi.mock("@docspace/shared/utils/common", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  createPasswordHash: vi.fn((password: string) => `hash-of-${password}`),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: vi.fn(), error: vi.fn() },
}));

import {
  registerRecoveryKey,
  replaceRecoveryKey,
} from "@docspace/shared/services/encryption/recovery-key";
import {
  RecoveryKeyPasswordBlockedError,
  RecoveryKeyPasswordRefusedError,
} from "@docspace/shared/services/encryption/recovery-key-errors";
import { createPasswordHash } from "@docspace/shared/utils/common";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { OrganizationKeyCreatePanel } from "../OrganizationKeyCreatePanel";

const hashSettings = { salt: "salt", size: 256, iterations: 1 };

const renderPanel = (mode: "create" | "replace" = "create") => {
  const onClose = vi.fn();
  const refreshRecoveryKey = vi.fn(async () => {});
  const view = render(
    <Provider
      settingsStore={{ hashSettings }}
      filesSettingsStore={{ refreshRecoveryKey }}
    >
      <OrganizationKeyCreatePanel mode={mode} onClose={onClose} />
    </Provider>,
  );
  return { ...view, onClose, refreshRecoveryKey };
};

const shownWords = async () => {
  const list = await screen.findByTestId("organization_key_words");
  await waitFor(() => expect(list.querySelectorAll("li")).toHaveLength(24));
  return Array.from(list.querySelectorAll("li")).map((li) => li.textContent ?? "");
};

const wordInputs = () =>
  screen
    .getAllByRole("textbox")
    .filter((input) =>
      input.getAttribute("data-testid")?.startsWith("organization_key_confirm_word_"),
    );

/** Passes the first two steps, typing the asked words right or wrong. */
const toPasswordStep = async (
  user: ReturnType<typeof userEvent.setup>,
  right = true,
) => {
  const words = await shownWords();
  await user.click(screen.getByRole("button", { name: "Common:Next" }));
  for (const input of wordInputs()) {
    const position = Number(input.getAttribute("data-testid")!.split("_").pop()) - 1;
    await user.type(input, right ? words[position] : "wrong");
  }
  await user.click(screen.getByRole("button", { name: "Common:Next" }));
  return words;
};

const typePassword = async (user: ReturnType<typeof userEvent.setup>, password: string) => {
  await user.type(screen.getByTestId("organization_key_password"), password);
  await user.click(screen.getByRole("button", { name: "Common:OrganizationKeyRegister" }));
};

afterEach(() => vi.clearAllMocks());

describe("The organization key is created in three steps with the owner's password", () => {
  it("Key created", async () => {
    const user = userEvent.setup();
    vi.mocked(registerRecoveryKey).mockResolvedValue({ id: "rk", fingerprint: "f" });
    const { onClose, refreshRecoveryKey } = renderPanel();

    await toPasswordStep(user);
    await typePassword(user, "secret");

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createPasswordHash).toHaveBeenCalledWith("secret", hashSettings);
    expect(vi.mocked(registerRecoveryKey).mock.calls[0][1]).toBe(
      vi.mocked(createPasswordHash).mock.results[0].value,
    );
    expect(refreshRecoveryKey).toHaveBeenCalled();
    expect(toastr.success).toHaveBeenCalledWith("Common:OrganizationKeyCreated");
  });

  it("Wrong word typed back", async () => {
    const user = userEvent.setup();
    renderPanel();

    await toPasswordStep(user, false);

    expect(screen.queryByTestId("organization_key_password")).toBeNull();
    expect(wordInputs()).toHaveLength(4);
  });

  it("Wrong password", async () => {
    const user = userEvent.setup();
    vi.mocked(registerRecoveryKey)
      .mockRejectedValueOnce(new RecoveryKeyPasswordRefusedError())
      .mockResolvedValueOnce({ id: "rk", fingerprint: "f" });
    const { onClose } = renderPanel();
    await toPasswordStep(user);

    await typePassword(user, "wrong");

    expect(
      await screen.findByText("Common:OrganizationKeyPasswordWrong"),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    await typePassword(user, "right");

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const [first, second] = vi.mocked(registerRecoveryKey).mock.calls;
    // The same draft, and so the same words, with another password.
    expect(second[0]).toBe(first[0]);
    expect(second[1]).toBe("hash-of-right");
  });

  it("Attempts blocked at the creation or the replacement", async () => {
    const user = userEvent.setup();
    vi.mocked(registerRecoveryKey).mockRejectedValueOnce(
      new RecoveryKeyPasswordBlockedError(),
    );
    const { onClose } = renderPanel();
    await toPasswordStep(user);

    await typePassword(user, "pw");

    expect(
      await screen.findByText("Common:OrganizationKeyPasswordBlocked"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Common:OrganizationKeyPasswordWrong")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Page reloaded before the last step", async () => {
    const user = userEvent.setup();
    const first = renderPanel();
    const before = await shownWords();
    await user.click(screen.getByRole("button", { name: "Common:Next" }));
    first.unmount();

    renderPanel();

    expect(await shownWords()).not.toEqual(before);
    expect(registerRecoveryKey).not.toHaveBeenCalled();
  });

  it("Step back", async () => {
    const user = userEvent.setup();
    renderPanel();
    const before = await shownWords();

    await user.click(screen.getByRole("button", { name: "Common:Next" }));
    await user.click(screen.getByRole("button", { name: "Common:Back" }));

    expect(await shownWords()).toEqual(before);
  });

  it("Password not kept", async () => {
    const user = userEvent.setup();
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    vi.mocked(registerRecoveryKey).mockRejectedValueOnce(
      new RecoveryKeyPasswordRefusedError(),
    );
    renderPanel();
    await toPasswordStep(user);

    await typePassword(user, "secret");

    await screen.findByText("Common:OrganizationKeyPasswordWrong");
    expect(screen.getByTestId("organization_key_password")).toHaveValue("");
    for (const [, value] of setItem.mock.calls) {
      expect(value).not.toContain("secret");
    }
  });
});

describe("A key without wraps is replaced from the tab", () => {
  it("Replaced", async () => {
    const user = userEvent.setup();
    vi.mocked(replaceRecoveryKey).mockResolvedValue({ id: "rk2", fingerprint: "f" });
    const { onClose, refreshRecoveryKey } = renderPanel("replace");

    await toPasswordStep(user);
    await typePassword(user, "secret");

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(replaceRecoveryKey).toHaveBeenCalledWith(expect.anything(), "hash-of-secret");
    expect(registerRecoveryKey).not.toHaveBeenCalled();
    expect(refreshRecoveryKey).toHaveBeenCalled();
  });

  it("Key with wraps", async () => {
    const user = userEvent.setup();
    vi.mocked(replaceRecoveryKey).mockRejectedValue(
      Object.assign(new Error("Conflict"), { response: { status: 409 } }),
    );
    const { onClose, refreshRecoveryKey } = renderPanel("replace");

    await toPasswordStep(user);
    await typePassword(user, "secret");

    await waitFor(() =>
      expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyReplaceRefused"),
    );
    expect(onClose).toHaveBeenCalled();
    expect(refreshRecoveryKey).not.toHaveBeenCalled();
  });

  it("Wrong password at the replacement", async () => {
    const user = userEvent.setup();
    vi.mocked(replaceRecoveryKey).mockRejectedValue(
      new RecoveryKeyPasswordRefusedError(),
    );
    const { onClose } = renderPanel("replace");

    await toPasswordStep(user);
    await typePassword(user, "wrong");

    expect(
      await screen.findByText("Common:OrganizationKeyPasswordWrong"),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("The organization key is created in three steps with the caller's password", () => {
  it("Key created by a recovery administrator", async () => {
    const user = userEvent.setup();
    vi.mocked(registerRecoveryKey).mockResolvedValue({ id: "rk", fingerprint: "f" });
    const { onClose } = renderPanel();

    await toPasswordStep(user);
    await typePassword(user, "password-of-the-administrator");

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createPasswordHash).toHaveBeenCalledWith(
      "password-of-the-administrator",
      hashSettings,
    );
    expect(vi.mocked(registerRecoveryKey).mock.calls[0][1]).toBe(
      "hash-of-password-of-the-administrator",
    );
    expect(toastr.success).toHaveBeenCalledWith("Common:OrganizationKeyCreated");
  });
});
