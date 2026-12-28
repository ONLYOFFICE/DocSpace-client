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


import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { observable, runInAction } from "mobx";
import { Provider } from "mobx-react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@docspace/shared/services/encryption/recovery-key", async (io) => {
  const actual = (await io()) as typeof import("@docspace/shared/services/encryption/recovery-key");
  return {
    ...actual,
    generateRecoveryKey: vi.fn(actual.generateRecoveryKey),
    registerRecoveryKey: vi.fn(),
    replaceRecoveryKey: vi.fn(),
  };
});
vi.mock("@docspace/shared/utils/common", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  createPasswordHash: vi.fn((password: string) => `hash-of-${password}`),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: vi.fn(), error: vi.fn() },
}));

import {
  generateRecoveryKey,
  registerRecoveryKey,
  replaceRecoveryKey,
} from "@docspace/shared/services/encryption/recovery-key";
import {
  PortalHasAnotherRecoveryKeyError,
  RecoveryKeyPasswordBlockedError,
  RecoveryKeyPasswordRefusedError,
} from "@docspace/shared/services/encryption/recovery-key-errors";
import { createPasswordHash } from "@docspace/shared/utils/common";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { OrganizationKeyCreatePanel } from "../OrganizationKeyCreatePanel";

const hashSettings = { salt: "salt", size: 256, iterations: 1 };

const PRESENT = { fingerprint: "present" };
type ReadKey = { id?: string; state?: string; formerKey?: { id: string } };
const PRESENT_KEY: ReadKey = { id: "rk", state: "active" };
const OPEN_CHANGE: ReadKey = { id: "rk2", state: "active", formerKey: { id: "former" } };

/** The panel over settings without an unfinished change; `readAgain` is what reading them again brings. */
const renderPanel = (mode: "create" | "replace" = "create", readAgain?: ReadKey) => {
  const onClose = vi.fn();
  const refreshRecoveryKey = vi.fn(async () => {});
  const filesSettingsStore = observable(
    {
      activeRecoveryKey: (mode === "replace" ? PRESENT : null) as { fingerprint: string } | null,
      recoveryKey: (mode === "replace" ? PRESENT_KEY : undefined) as ReadKey | undefined,
      refreshRecoveryKey,
    },
    { refreshRecoveryKey: false },
  );
  if (readAgain) {
    refreshRecoveryKey.mockImplementation(async () => {
      runInAction(() => {
        filesSettingsStore.recoveryKey = readAgain;
      });
    });
  }
  const view = render(
    <Provider
      settingsStore={{ hashSettings }}
      filesSettingsStore={filesSettingsStore}
    >
      <OrganizationKeyCreatePanel mode={mode} onClose={onClose} />
    </Provider>,
  );
  return { ...view, onClose, refreshRecoveryKey, filesSettingsStore };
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

const chooseReason = async (
  user: ReturnType<typeof userEvent.setup>,
  reason: "ordinary" | "exposed" = "ordinary",
) => {
  await user.click(screen.getByTestId(`organization_key_reason_${reason}`));
  await user.click(screen.getByTestId("organization_key_reason_next"));
};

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
  await user.type(screen.getByLabelText("Common:Password"), password);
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

  it.each(["create", "replace"] as const)("Words not made: %s", async (mode) => {
    const user = userEvent.setup();
    const failure = new Error("OperationError");
    vi.mocked(generateRecoveryKey).mockRejectedValueOnce(failure);
    const { onClose } = renderPanel(mode);
    if (mode === "replace") await chooseReason(user);

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toastr.error).toHaveBeenCalledWith(failure);
  });

  it("Cancel button while the words are shown", async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();
    await shownWords();
    expect(
      screen.getByRole("dialog", { name: "Common:OrganizationKeyWordsTitle" }),
    ).toBeInTheDocument();

    await user.click(screen.getByTestId("organization_key_cancel"));

    expect(await screen.findByText("Common:UnsavedChangesDescription")).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Enter key", async () => {
    const user = userEvent.setup();
    vi.mocked(registerRecoveryKey).mockResolvedValue({ id: "rk", fingerprint: "f" });
    const { onClose } = renderPanel();
    const words = await shownWords();
    await user.click(screen.getByRole("button", { name: "Common:Next" }));
    for (const input of wordInputs()) {
      const position = Number(input.getAttribute("data-testid")!.split("_").pop()) - 1;
      await user.type(input, words[position]);
    }
    await user.keyboard("{Enter}");

    await user.type(screen.getByLabelText("Common:Password"), "{Enter}");
    expect(registerRecoveryKey).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("Common:Password"), "secret{Enter}");

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(registerRecoveryKey).toHaveBeenCalledTimes(1);
  });

  it("Wrong word typed back", async () => {
    const user = userEvent.setup();
    renderPanel();

    await toPasswordStep(user, false);

    expect(screen.queryByTestId("organization_key_password")).toBeNull();
    expect(wordInputs()).toHaveLength(4);
    expect(screen.getAllByText("Common:OrganizationKeyConfirmWrong").length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(screen.getByTestId("key-dialog-announcement")).toHaveTextContent(
        "Common:OrganizationKeyConfirmWrong",
      ),
    );
    expect(wordInputs()[0]).toHaveFocus();

    await user.type(wordInputs()[0], "x");
    expect(screen.queryByText("Common:OrganizationKeyConfirmWrong")).toBeNull();
  });

  it("Another key found after a lost answer", async () => {
    const user = userEvent.setup();
    vi.mocked(registerRecoveryKey).mockRejectedValue(new PortalHasAnotherRecoveryKeyError());
    const { onClose } = renderPanel();
    await toPasswordStep(user);

    await typePassword(user, "secret");

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toastr.error).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyCreatedByOther");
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
      await screen.findByText("Common:OrganizationKeyPasswordWrong", { ignore: "[role=status]" }),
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
      await screen.findByText("Common:OrganizationKeyPasswordBlocked", { ignore: "[role=status]" }),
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

    await screen.findByText("Common:OrganizationKeyPasswordWrong", { ignore: "[role=status]" });
    expect(screen.getByLabelText("Common:Password")).toHaveValue("");
    for (const [, value] of setItem.mock.calls) {
      expect(value).not.toContain("secret");
    }
  });
});

describe("The change asks whether the words may be known to others", () => {
  it("Nothing chosen", async () => {
    renderPanel("replace");
    await waitFor(() => expect(screen.getAllByRole("radio")).toHaveLength(2));

    for (const radio of screen.getAllByRole("radio")) expect(radio).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Common:Next" })).toBeDisabled();
    expect(screen.getByText("Common:OrganizationKeyReplaceText")).toBeInTheDocument();
    expect(screen.getByText("Common:OrganizationKeyReplaceExposedText")).toBeInTheDocument();
    expect(generateRecoveryKey).not.toHaveBeenCalled();
  });

  it.each([
    ["Ordinary change", "ordinary", false],
    ["Words may be known", "exposed", true],
  ] as const)("%s", async (_name, reason, phraseMayBeKnown) => {
    const user = userEvent.setup();
    vi.mocked(replaceRecoveryKey).mockResolvedValue({ id: "rk2", fingerprint: "f" });
    const { onClose } = renderPanel("replace");

    await chooseReason(user, reason);
    await toPasswordStep(user);
    await typePassword(user, "secret");

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(vi.mocked(replaceRecoveryKey).mock.calls).toEqual([
      ["rk", expect.anything(), "hash-of-secret", phraseMayBeKnown],
    ]);
  });

  it("The answer can be changed before the last step, with the same words", async () => {
    const user = userEvent.setup();
    vi.mocked(replaceRecoveryKey).mockResolvedValue({ id: "rk2", fingerprint: "f" });
    renderPanel("replace");
    await chooseReason(user, "ordinary");
    const before = await shownWords();

    await user.click(screen.getByRole("button", { name: "Common:Back" }));
    expect(screen.getAllByRole("radio")[0]).toBeChecked();
    await chooseReason(user, "exposed");

    expect(await shownWords()).toEqual(before);
    await toPasswordStep(user);
    await typePassword(user, "secret");
    await waitFor(() => expect(replaceRecoveryKey).toHaveBeenCalledTimes(1));
    expect(vi.mocked(replaceRecoveryKey).mock.calls[0][3]).toBe(true);
  });

  it("Panel closed", async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel("replace");
    await user.click(screen.getByTestId("organization_key_reason_exposed"));

    await user.click(screen.getByRole("button", { name: "Common:CancelButton" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(generateRecoveryKey).not.toHaveBeenCalled();
    expect(replaceRecoveryKey).not.toHaveBeenCalled();
  });
});

describe("The organization key is changed from the tab", () => {
  it("Replaced", async () => {
    const user = userEvent.setup();
    vi.mocked(replaceRecoveryKey).mockResolvedValue({ id: "rk2", fingerprint: "f" });
    const { onClose, refreshRecoveryKey } = renderPanel("replace");
    expect(refreshRecoveryKey).toHaveBeenCalledTimes(1);

    await chooseReason(user);
    await toPasswordStep(user);
    await typePassword(user, "secret");

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(registerRecoveryKey).not.toHaveBeenCalled();
    expect(refreshRecoveryKey).toHaveBeenCalledTimes(2);
  });

  it("Changed by somebody else meanwhile", async () => {
    const user = userEvent.setup();
    vi.mocked(replaceRecoveryKey).mockRejectedValue(
      Object.assign(new Error("Conflict"), { response: { status: 409 } }),
    );
    const { onClose, refreshRecoveryKey } = renderPanel("replace");

    await chooseReason(user);
    await toPasswordStep(user);
    await typePassword(user, "secret");

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyStateChanged");
    expect(refreshRecoveryKey).toHaveBeenCalledTimes(2);
  });

  it("A change announced while the words are shown closes the panel", async () => {
    const user = userEvent.setup();
    const { onClose, filesSettingsStore } = renderPanel("replace");
    await chooseReason(user);
    await shownWords();

    runInAction(() => {
      filesSettingsStore.recoveryKey = OPEN_CHANGE;
      filesSettingsStore.activeRecoveryKey = { fingerprint: "another" };
    });

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyStateChanged");
  });

  it.each([
    ["Key disabled or deleted, panel of the change open: disabled", { ...PRESENT_KEY, state: "disabled" }],
    ["Key disabled or deleted, panel of the change open: deleted", undefined],
    ["Changed key whose fingerprint is not ready", { id: "rk2", state: "active" }],
  ] as [string, ReadKey | undefined][])("%s", async (_name, next) => {
    const user = userEvent.setup();
    const { onClose, filesSettingsStore } = renderPanel("replace");
    await chooseReason(user);
    await shownWords();

    runInAction(() => {
      filesSettingsStore.recoveryKey = next;
      filesSettingsStore.activeRecoveryKey = null;
    });

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(vi.mocked(toastr.error).mock.calls).toEqual([["Common:OrganizationKeyStateChanged"]]);
  });

  it("Key deleted before the last step", async () => {
    const user = userEvent.setup();
    vi.mocked(replaceRecoveryKey).mockRejectedValue(
      Object.assign(new Error("Not found"), { response: { status: 404 } }),
    );
    const { onClose } = renderPanel("replace");
    await chooseReason(user);
    await toPasswordStep(user);
    await typePassword(user, "secret");

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyStateChanged");
  });

  it("The own change announced before the answer is not somebody else's", async () => {
    const user = userEvent.setup();
    const { onClose, filesSettingsStore } = renderPanel("replace");
    vi.mocked(replaceRecoveryKey).mockImplementation(async (_replaced, draft) => {
      runInAction(() => {
        filesSettingsStore.recoveryKey = OPEN_CHANGE;
        filesSettingsStore.activeRecoveryKey = { fingerprint: draft.fingerprint };
      });
      return { id: "rk2", fingerprint: draft.fingerprint };
    });

    await chooseReason(user);
    await toPasswordStep(user);
    await typePassword(user, "secret");

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toastr.success).toHaveBeenCalledWith("Common:OrganizationKeyCreated");
    expect(toastr.error).not.toHaveBeenCalled();
  });

  it("Wrong password at the replacement", async () => {
    const user = userEvent.setup();
    vi.mocked(replaceRecoveryKey).mockRejectedValue(
      new RecoveryKeyPasswordRefusedError(),
    );
    const { onClose } = renderPanel("replace");

    await chooseReason(user);
    await toPasswordStep(user);
    await typePassword(user, "wrong");

    expect(
      await screen.findByText("Common:OrganizationKeyPasswordWrong", { ignore: "[role=status]" }),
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

  it("Replacement impossible", async () => {
    const { onClose, refreshRecoveryKey } = renderPanel("replace", OPEN_CHANGE);

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(refreshRecoveryKey).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyStateChanged");
    expect(screen.getByTestId("organization_key_reason_next")).toBeDisabled();
    expect(generateRecoveryKey).not.toHaveBeenCalled();
  });

  it("Key created before the panel opened", async () => {
    const { onClose, refreshRecoveryKey } = renderPanel("create", { id: "another" });

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(refreshRecoveryKey).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyCreatedByOther");
    expect(generateRecoveryKey).not.toHaveBeenCalled();
  });

  it("Key created by somebody else while the panel is open", async () => {
    const { onClose, filesSettingsStore } = renderPanel();
    await shownWords();

    runInAction(() => {
      filesSettingsStore.activeRecoveryKey = { fingerprint: "another" };
    });

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyCreatedByOther");
  });

  it("Key created by somebody else before the last step", async () => {
    const user = userEvent.setup();
    vi.mocked(registerRecoveryKey).mockRejectedValue(
      Object.assign(new Error("Conflict"), { response: { status: 409 } }),
    );
    const { onClose, refreshRecoveryKey } = renderPanel();

    await toPasswordStep(user);
    await typePassword(user, "secret");

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyCreatedByOther");
    expect(refreshRecoveryKey).toHaveBeenCalled();
  });

  it("The own key announced before the answer is not somebody else's", async () => {
    const user = userEvent.setup();
    const { onClose, filesSettingsStore } = renderPanel();
    vi.mocked(registerRecoveryKey).mockImplementation(async (draft) => {
      runInAction(() => {
        filesSettingsStore.activeRecoveryKey = { fingerprint: draft.fingerprint };
      });
      return { id: "rk", fingerprint: draft.fingerprint };
    });

    await toPasswordStep(user);
    await typePassword(user, "secret");

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toastr.success).toHaveBeenCalledWith("Common:OrganizationKeyCreated");
    expect(toastr.error).not.toHaveBeenCalled();
  });
});

describe("A dialog of the organization key with something to lose asks before it closes", () => {
  const confirmation = () =>
    screen.queryAllByRole("dialog").find((dialog) =>
      dialog.textContent?.includes("Common:UnsavedChangesDescription"),
    );

  it("Words shown", async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();
    const before = await shownWords();

    await user.keyboard("{Escape}");
    expect(confirmation()).toBeDefined();
    expect(onClose).not.toHaveBeenCalled();

    await user.click(within(confirmation()!).getByRole("button", { name: "Common:CancelButton" }));
    expect(confirmation()).toBeUndefined();
    expect(await shownWords()).toEqual(before);

    await user.click(
      within(screen.getByTestId("organization_key_create_panel")).getByTestId("aside_header_close_icon_button"),
    );
    await user.click(within(confirmation()!).getByRole("button", { name: "Common:CloseButton" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not close while the key is being registered", async () => {
    const user = userEvent.setup();
    vi.mocked(registerRecoveryKey).mockImplementation(() => new Promise(() => {}));
    const { onClose } = renderPanel();
    await toPasswordStep(user);
    await typePassword(user, "secret");

    await user.keyboard("{Escape}");

    expect(confirmation()).toBeUndefined();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Nothing to lose", async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel("replace");

    await user.keyboard("{Escape}");

    expect(confirmation()).toBeUndefined();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
