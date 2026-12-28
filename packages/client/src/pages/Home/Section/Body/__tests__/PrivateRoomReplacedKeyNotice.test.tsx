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

import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HasRecoveryKeyContext } from "@docspace/shared/context/recovery-key";
import {
  clearEncryptedFilenameCache,
  forgetClosedEntryFile,
  markClosedEntryFile,
} from "@docspace/shared/services/encryption/filename-cache";

const encryption = vi.hoisted(() => ({ isUnlocked: true }));

vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => encryption,
}));

const api = vi.hoisted(() => ({ remove: vi.fn(), error: vi.fn() }));
vi.mock("@docspace/shared/api/files", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  deleteOwnFileEncryptionKey: api.remove,
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: api.error },
}));

const { default: PrivateRoomReplacedKeyNotice } = (await import(
  "../PrivateRoomReplacedKeyNotice"
)) as unknown as { default: React.ComponentType };

const NOTICE = "private_room_replaced_key_notice";

const renderNotice = (count: number, isPrivacyFolder = true) =>
  render(
    <Provider
      filesStore={{ replacedKeyFilesCount: count }}
      treeFoldersStore={{ isPrivacyFolder }}
    >
      <PrivateRoomReplacedKeyNotice />
    </Provider>,
  );

describe("A private room names the files wrapped for a key the user no longer holds", () => {
  beforeEach(() => {
    encryption.isUnlocked = true;
  });

  it("Room of a user who replaced the key", () => {
    renderNotice(6);

    const notice = screen.getByRole("region", {
      name: "Common:PrivateRoomReplacedKeyBarTitle",
    });
    expect(notice).toHaveAttribute("data-testid", NOTICE);
    expect(notice).toHaveTextContent("Common:PrivateRoomReplacedKeyBarText_other");
    expect(notice.querySelector("button, a")).toBeNull();
  });

  it("one file takes the singular text", () => {
    renderNotice(1);

    expect(screen.getByTestId(NOTICE)).toHaveTextContent(
      "Common:PrivateRoomReplacedKeyBarText_one",
    );
  });

  it("No such files", () => {
    renderNotice(0);

    expect(screen.queryByTestId(NOTICE)).toBeNull();
  });

  it("Key locked", () => {
    encryption.isUnlocked = false;
    renderNotice(6);

    expect(screen.queryByTestId(NOTICE)).toBeNull();
  });

  it("Leaving the room", () => {
    renderNotice(6, false);

    expect(screen.queryByTestId(NOTICE)).toBeNull();
  });
});

describe("Texts that say access cannot be restored have a wording for a portal with a recovery key: Replaced key notice", () => {
  const renderWith = (hasRecoveryKey: boolean) =>
    render(
      <HasRecoveryKeyContext.Provider value={hasRecoveryKey}>
        <Provider
          filesStore={{ replacedKeyFilesCount: 6 }}
          treeFoldersStore={{ isPrivacyFolder: true }}
        >
          <PrivateRoomReplacedKeyNotice />
        </Provider>
      </HasRecoveryKeyContext.Provider>,
    );

  it("Without a recovery key the text is the former one", () => {
    renderWith(false);
    const notice = screen.getByRole("region", {
      name: "Common:PrivateRoomReplacedKeyBarTitle",
    });
    expect(notice).toHaveTextContent("Common:PrivateRoomReplacedKeyBarText_other");
  });

  it("With a recovery key the text is the new one", () => {
    renderWith(true);
    const notice = screen.getByRole("region", {
      name: "Common:PrivateRoomReplacedKeyBarTitleWithRecoveryKey",
    });
    expect(notice).toHaveTextContent(
      "Common:PrivateRoomReplacedKeyBarTextWithRecoveryKey",
    );
  });
});

describe("A user asks for access to a file again", () => {
  const ACTION = { name: "Common:RequestAccessAgain" };
  const files = [
    { id: 1, title: "one.docx", encrypted: true },
    { id: 2, title: "two.docx", encrypted: true },
  ];

  const renderFiles = ({ archived = false, hasRecoveryKey = true, items = files } = {}) =>
    render(
      <HasRecoveryKeyContext.Provider value={hasRecoveryKey}>
        <Provider
          filesStore={{ replacedKeyFilesCount: 0, files: items }}
          treeFoldersStore={{ isPrivacyFolder: true, isArchiveFolderRoot: archived }}
        >
          <PrivateRoomReplacedKeyNotice />
        </Provider>
      </HasRecoveryKeyContext.Provider>,
    );

  const openDialog = async () => {
    await userEvent.click(screen.getByRole("button", ACTION));
    return screen.getByRole("dialog", ACTION);
  };

  const confirm = (dialog: HTMLElement) =>
    userEvent.click(within(dialog).getByRole("button", ACTION));

  beforeEach(() => {
    encryption.isUnlocked = true;
    clearEncryptedFilenameCache();
    markClosedEntryFile(1);
    api.remove.mockResolvedValue(undefined);
  });

  it("Confirmed", async () => {
    renderFiles();
    const dialog = await openDialog();
    expect(dialog).toHaveTextContent("one.docx");
    expect(dialog).toHaveTextContent("Common:RequestAccessAgainText");
    expect(api.remove).not.toHaveBeenCalled();

    await confirm(dialog);

    await waitFor(() => expect(screen.queryByText("one.docx")).toBeNull());
    expect(api.remove.mock.calls).toEqual([[1]]);
    expect(api.error).not.toHaveBeenCalled();
  });

  it("Many such files", async () => {
    const items = Array.from({ length: 7 }, (_, i) => ({
      id: i + 1,
      title: `file-${i + 1}.docx`,
      encrypted: true,
    }));
    items.forEach((item) => markClosedEntryFile(item.id));
    renderFiles({ items });

    const list = screen.getByRole("region", { name: "Common:PrivateRoomReplacedKeyBarTitle" });
    expect(within(list).getAllByRole("button", ACTION)).toHaveLength(5);
    await userEvent.click(within(list).getByRole("button", { name: "Common:ShowMore" }));
    expect(within(list).getAllByRole("button", ACTION)).toHaveLength(7);
    expect(within(list).queryByRole("button", { name: "Common:ShowMore" })).toBeNull();
  });

  it("Not confirmed", async () => {
    renderFiles();
    const dialog = await openDialog();
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Common:CancelButton" }),
    );

    expect(api.remove).not.toHaveBeenCalled();
    expect(screen.getByRole("button", ACTION)).toBeInTheDocument();
  });

  it("Personal key locked", () => {
    encryption.isUnlocked = false;
    renderFiles();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("Archived room", () => {
    renderFiles({ archived: true });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("Portal without an active recovery key", () => {
    renderFiles({ hasRecoveryKey: false });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("Nobody could give the key again", async () => {
    api.remove.mockRejectedValue(Object.assign(new Error("409"), { response: { status: 409 } }));
    renderFiles();
    const dialog = await openDialog();
    await confirm(dialog);

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Common:RequestAccessAgainRefused",
    );
    expect(within(dialog).queryByRole("button", ACTION)).toBeNull();
    expect(api.error).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Common:CloseButton" }));

    expect(screen.getByText("one.docx")).toBeInTheDocument();
    expect(await openDialog()).toHaveTextContent("Common:RequestAccessAgainText");
    expect(api.remove).toHaveBeenCalledTimes(1);
  });

  it("Another file after a refusal", async () => {
    api.remove.mockRejectedValue(Object.assign(new Error("409"), { response: { status: 409 } }));
    markClosedEntryFile(2);
    renderFiles();
    await userEvent.click(screen.getAllByRole("button", ACTION)[0]);
    const dialog = screen.getByRole("dialog", ACTION);
    await confirm(dialog);
    await within(dialog).findByRole("alert");
    // The access came back while the refusal was shown.
    act(() => forgetClosedEntryFile(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    expect(await openDialog()).toHaveTextContent("Common:RequestAccessAgainText");
  });

  it("Refused", async () => {
    const refusal = new Error("Access denied");
    api.remove.mockRejectedValue(refusal);
    renderFiles();
    await confirm(await openDialog());

    await waitFor(() => expect(api.error).toHaveBeenCalledWith(refusal));
    expect(screen.getByText("one.docx")).toBeInTheDocument();
    expect(api.remove).toHaveBeenCalledTimes(1);
  });
});
