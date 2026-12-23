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

import type { ReactNode } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => {
  const t = (key: string, values?: object) =>
    values ? `${key} ${Object.values(values).join(" | ")}` : key;
  return { useTranslation: () => ({ t, i18n: { language: "en" } }) };
});
vi.mock("@docspace/shared/dialogs/key-recovery", () => ({
  RecoveryPhraseInputModal: (props: {
    hint: string;
    error?: string | null;
    asksBeforeCancel?: boolean;
    children?: ReactNode;
    onSubmit: (words: string) => void;
    onCancel: () => void;
  }) => (
    <div data-testid="words_step" data-asks={props.asksBeforeCancel}>
      <p>{props.hint}</p>
      {props.children}
      <button type="button" onClick={() => props.onSubmit("words")}>
        submit words
      </button>
      <button type="button" onClick={props.onCancel}>
        cancel words
      </button>
      {props.error ? <p>{props.error}</p> : null}
    </div>
  ),
}));
const fake = vi.hoisted(() => ({ sessions: [] as { isOpen: boolean; close: () => void }[] }));
vi.mock("@docspace/shared/services/encryption/recovery-session", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  openRecoverySession: vi.fn(async () => {
    const listeners: (() => void)[] = [];
    const session = {
      isOpen: true,
      close: () => {
        if (!session.isOpen) return;
        session.isOpen = false;
        listeners.forEach((listener) => listener());
      },
      onClose: (listener: () => void) => listeners.push(listener),
    };
    fake.sessions.push(session);
    return session;
  }),
}));
vi.mock("@docspace/shared/services/private-room/recovery-key-carry", () => ({
  carryOverFiles: vi.fn(),
}));
vi.mock("@docspace/shared/api/people", () => ({
  getUserById: vi.fn(async (id: string) => ({ id, displayName: `Name of ${id}`.replace("bob", "bob &amp; co") })),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), success: vi.fn() },
}));

import {
  openRecoverySession,
  RecoverySessionKeyMismatchError,
} from "@docspace/shared/services/encryption/recovery-session";
import {
  carryOverFiles,
  type CarryResult,
} from "@docspace/shared/services/private-room/recovery-key-carry";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { OrganizationKeyCarryOver } from "../OrganizationKeyCarryOver";

const FORMER = { id: "former", publicKey: "pub-former", changedOn: "2026-12-20T10:00:00Z" };
const CURRENT = { id: "rk", publicKey: "pub-rk", fingerprint: "a1b2c3d4" };
const onClose = vi.fn();

type Params = Parameters<typeof carryOverFiles>[0];
const outcome = (extra: Partial<CarryResult> = {}): CarryResult => ({
  carried: 7,
  unchecked: 1,
  bad: [],
  unfinished: [],
  stopped: false,
  keyChanged: false,
  ...extra,
});
/** A run that waits for its end, or for the session to close. */
const pendingRun = () => {
  let finish: (result: CarryResult) => void = () => {};
  vi.mocked(carryOverFiles).mockImplementation(({ session, onStart, onProgress }: Params) => {
    onStart?.();
    onProgress?.({ roomsDone: 1, roomsTotal: 3 });
    return new Promise((resolve) => {
      finish = (result) => {
        session.close();
        resolve(result);
      };
      session.onClose(() => resolve(outcome({ stopped: true })));
    });
  });
  return (result: CarryResult) => act(async () => finish(result));
};

const renderDialog = () =>
  render(
    <OrganizationKeyCarryOver
      formerKey={FORMER}
      formerFingerprint="f0f1f2f3"
      currentKey={CURRENT}
      userId="me"
      onClose={onClose}
    />,
  );
const submitWords = () => fireEvent.click(screen.getByText("submit words"));
const toCurrentWords = async () => {
  submitWords();
  await screen.findByText("Common:OrganizationKeyCarryOverNewWords");
};
const inMemory = () => screen.queryByTestId("organization_key_carry_key_in_memory");

beforeEach(() => {
  fake.sessions.length = 0;
});

describe("Files are carried over from the tab", () => {
  it("Both phrases entered", async () => {
    const finish = pendingRun();
    renderDialog();
    expect(screen.getByText("Common:OrganizationKeyCarryOverFormerWords")).toBeInTheDocument();
    expect(screen.getByTestId("organization_key_carry_fingerprint")).toHaveTextContent("f0f1f2f3");
    expect(screen.getByTestId("words_step")).toHaveAttribute("data-asks", "false");

    await toCurrentWords();
    expect(screen.getByTestId("words_step")).toHaveAttribute("data-asks", "true");
    expect(openRecoverySession).toHaveBeenCalledWith("words", FORMER);
    expect(carryOverFiles).not.toHaveBeenCalled();
    expect(screen.getByTestId("organization_key_carry_fingerprint")).toHaveTextContent("a1b2c3d4");
    expect(screen.queryByTestId("organization_key_carry_lost")).toBeNull();

    submitWords();
    expect(await screen.findByText("Common:OrganizationKeyCarryOverProgress 1 | 3")).toBeInTheDocument();
    expect(vi.mocked(carryOverFiles).mock.calls[0][0]).toMatchObject({
      session: fake.sessions[0],
      currentWords: "words",
      currentKey: CURRENT,
      userId: "me",
    });
    expect(inMemory()).toBeInTheDocument();
    expect(screen.queryByTestId("words_step")).toBeNull();

    await finish(outcome());
    expect(inMemory()).toBeNull();
    expect(screen.getByTestId("organization_key_carry_close")).toBeInTheDocument();
  });

  it("Words of another key", async () => {
    vi.mocked(openRecoverySession).mockRejectedValueOnce(new RecoverySessionKeyMismatchError());
    renderDialog();
    submitWords();
    expect(await screen.findByText("Common:OrganizationKeyCarryOverWrongFormerWords")).toBeInTheDocument();
    expect(screen.getByText("Common:OrganizationKeyCarryOverFormerWords")).toBeInTheDocument();
    expect(carryOverFiles).not.toHaveBeenCalled();

    await toCurrentWords();
    expect(screen.queryByText("Common:OrganizationKeyCarryOverWrongFormerWords")).toBeNull();
    vi.mocked(carryOverFiles).mockRejectedValueOnce(new RecoverySessionKeyMismatchError());
    submitWords();
    expect(await screen.findByText("Common:RestoreAccessWrongWords")).toBeInTheDocument();
    expect(screen.getByText("Common:OrganizationKeyCarryOverNewWords")).toBeInTheDocument();
    expect(fake.sessions[0].isOpen).toBe(true);
  });

  it("Stopped", async () => {
    pendingRun();
    renderDialog();
    await toCurrentWords();
    submitWords();

    fireEvent.click(await screen.findByTestId("organization_key_carry_stop"));

    expect(fake.sessions[0].isOpen).toBe(false);
    expect(await screen.findByTestId("organization_key_carry_result")).toBeInTheDocument();
    expect(screen.getByTestId("organization_key_carry_stopped")).toBeVisible();
    expect(inMemory()).toBeNull();
    fireEvent.click(screen.getByTestId("organization_key_carry_close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("The dialog closed while the former words are read closes the session", async () => {
    const { unmount } = renderDialog();
    submitWords();
    unmount();

    await waitFor(() => expect(fake.sessions).toHaveLength(1));
    await waitFor(() => expect(fake.sessions[0].isOpen).toBe(false));
  });

  it.each(["second step", "run"])("The dialog closed at the %s closes the session", async (at) => {
    pendingRun();
    const { unmount } = renderDialog();
    await toCurrentWords();
    if (at === "run") {
      submitWords();
      await screen.findByTestId("organization_key_carry_stop");
    }
    unmount();
    expect(fake.sessions[0].isOpen).toBe(false);
  });

  it("Result", async () => {
    vi.mocked(carryOverFiles).mockResolvedValue(
      outcome({
        bad: [
          { roomId: 1, fileId: 11, makerId: "alice" },
          { roomId: 1, fileId: 12, makerId: "alice" },
          { roomId: 2, fileId: 21, makerId: "bob" },
        ],
        unfinished: [
          { roomId: 3, title: "Contracts" },
          { roomId: 4, title: "Plans" },
        ],
      }),
    );
    renderDialog();
    await toCurrentWords();
    submitWords();

    const result = await screen.findByTestId("organization_key_carry_result");
    expect(result).toHaveTextContent("Common:OrganizationKeyCarryOverDone 7");
    expect(result).toHaveTextContent("Common:OrganizationKeyCheckWrapsBad 3");
    expect(result).toHaveTextContent("Common:OrganizationKeyCheckWrapsUnchecked 1");
    expect(result).toHaveTextContent("Common:RestoreAccessRoomsLeft Contracts, Plans");
    expect(result).not.toHaveTextContent("Common:OrganizationKeyStateChanged");
    await waitFor(() =>
      expect(
        screen.getAllByTestId("organization_key_carry_author").map((line) => line.textContent),
      ).toEqual([
        "Common:OrganizationKeyCheckWrapsAuthor Name of alice | 2",
        "Common:OrganizationKeyCheckWrapsAuthor Name of bob & co | 1",
      ]),
    );
  });

  it("Another key during the run", async () => {
    vi.mocked(carryOverFiles).mockResolvedValue(outcome({ keyChanged: true }));
    renderDialog();
    await toCurrentWords();
    submitWords();
    expect(await screen.findByText("Common:OrganizationKeyStateChanged")).toBeInTheDocument();
  });

  it("A run that fails is reported and the dialog closes", async () => {
    const error = new Error("500");
    vi.mocked(carryOverFiles).mockRejectedValue(error);
    renderDialog();
    await toCurrentWords();
    submitWords();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toastr.error).toHaveBeenCalledWith(error);
  });

  it("Former words lost", () => {
    renderDialog();
    expect(screen.getByTestId("organization_key_carry_lost")).toHaveTextContent(
      "Common:OrganizationKeyCarryOverLost",
    );
  });
});
