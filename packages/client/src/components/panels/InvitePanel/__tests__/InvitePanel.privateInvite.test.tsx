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

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "mobx-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ShareAccessRights } from "@docspace/shared/enums";
import type { TRoom } from "@docspace/shared/api/rooms/types";

import {
  privateRoomDto,
  roomDto,
} from "SRC_DIR/store/filesStore/__tests__/listItem.fixture";

const mocks = vi.hoisted(() => ({
  requireUnlock: vi.fn(),
  getRoomCandidateKeys: vi.fn(),
  validateMembersForEncryption: vi.fn(),
  addMembersToEncryptedRoom: vi.fn(),
  backfillEncryptedFilesForRoomMembers: vi.fn(),
  setRoomSecurity: vi.fn(),
  getRoomSecurityInfo: vi.fn(),
  toastr: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
  inviteInput: null as null | {
    setAddUsersPanelVisible: (v: boolean) => void;
    setUsersList: (users: { id: string }[]) => void;
    missingKeyIds: Set<string>;
  },
  peopleSelector: null as null | {
    onSubmit: (users: object[], access: { access: number }) => void;
    getItemMarks?: (
      people: { id: string }[],
    ) => Promise<Record<string, { label: string; description: string }>>;
  },
}));

vi.mock("react-i18next", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  // The key, then the values it is given, so that a test can find a name.
  withTranslation:
    () =>
    (Component: React.ComponentType<{ t: (key: string) => string }>) =>
    (props: object) => (
      <Component
        t={(key: string, values?: object) =>
          values ? `${key} ${JSON.stringify(values)}` : key
        }
        {...props}
      />
    ),
}));

vi.mock("react-router", () => ({ useNavigate: () => vi.fn() }));

vi.mock("@docspace/shared/services/encryption/secret-storage", () => ({
  requireUnlock: mocks.requireUnlock,
}));

vi.mock("@docspace/shared/services/private-room/room-encryption", async (io) => ({
  waitsForAccess: (
    (await io()) as typeof import("@docspace/shared/services/private-room/room-encryption")
  ).waitsForAccess,
  addMembersToEncryptedRoom: mocks.addMembersToEncryptedRoom,
  backfillEncryptedFilesForRoomMembers:
    mocks.backfillEncryptedFilesForRoomMembers,
  validateMembersForEncryption: mocks.validateMembersForEncryption,
}));

vi.mock("@docspace/shared/api/privacy", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getRoomCandidateKeys: mocks.getRoomCandidateKeys,
}));

vi.mock("@docspace/shared/api", () => ({
  default: {
    rooms: {
      setRoomSecurity: mocks.setRoomSecurity,
      getRoomSecurityInfo: mocks.getRoomSecurityInfo,
    },
    people: { inviteUsers: vi.fn() },
  },
}));

vi.mock("@docspace/shared/api/rooms", () => ({
  setRoomSecurity: mocks.setRoomSecurity,
}));

vi.mock("@docspace/shared/api/portal", () => ({
  getInviteLink: vi.fn(),
  createInviteLink: vi.fn(),
  updateInviteLink: vi.fn(),
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: mocks.toastr,
}));

vi.mock("@onlyoffice/apps-ui-kit/components/modal-dialog", () => {
  const Part = ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  );

  return {
    ModalDialog: Object.assign(Part, {
      Container: Part,
      Header: Part,
      Body: Part,
      Footer: Part,
    }),
    ModalDialogType: { aside: "aside", modal: "modal" },
  };
});

vi.mock("@onlyoffice/apps-ui-kit/components/button", () => ({
  Button: ({
    testId,
    label,
    onClick,
    isDisabled,
  }: {
    testId?: string;
    label?: string;
    onClick?: () => void;
    isDisabled?: boolean;
  }) => (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      disabled={isDisabled}
    >
      {label}
    </button>
  ),
}));

vi.mock("@onlyoffice/apps-ui-kit/context/InterfaceDirectionContext", () => ({
  useInterfaceDirection: () => ({ isRTL: false }),
}));

vi.mock("@onlyoffice/apps-ui-kit/selectors/People", () => ({
  default: (props: NonNullable<typeof mocks.peopleSelector>) => {
    mocks.peopleSelector = props;
    return null;
  },
}));
vi.mock("SRC_DIR/components/PaidQuotaLimitError", () => ({
  default: () => null,
}));
vi.mock("../../LinkSettingsPanel", () => ({ default: () => null }));
// The link block stays out unless a case asks for the real one.
const links = vi.hoisted(() => ({ real: false }));
vi.mock("../sub-components/ExternalLinks", async (io) => {
  const { default: ExternalLinks } = (await io()) as {
    default: React.ComponentType<object>;
  };
  return {
    default: (props: object) =>
      links.real ? <ExternalLinks {...props} /> : null,
  };
});
vi.mock("../sub-components/InviteInput", () => ({
  default: (props: NonNullable<typeof mocks.inviteInput>) => {
    mocks.inviteInput = props;
    return null;
  },
}));
vi.mock("../sub-components/ItemsList", async () => {
  const { useContext } = await import("react");
  const { MissingKeyContext } = await import("../useMissingKeyMarks");
  return {
    default: () => (
      <span data-testid="missing_key_ids">
        {Array.from(useContext(MissingKeyContext)).join(",")}
      </span>
    ),
  };
});

// Every prop comes from the stores below; the inferred inject typing of the
// .js panel still lists them as required.
const InvitePanel = (await import("../index"))
  .default as unknown as React.ComponentType;

const ROOM_ID = 10;

const BOB_ITEM = {
  id: "bob",
  avatar: "/avatar.png",
  displayName: "bob tester",
  email: "bob@example.com",
  access: ShareAccessRights.Editing,
};

const ANN_ITEM = {
  id: "ann",
  avatar: "/avatar.png",
  displayName: "ann keeper",
  email: "ann@example.com",
  access: ShareAccessRights.Editing,
};

const renderInviteFromList = (
  room: TRoom | null,
  inviteItems = [BOB_ITEM],
  getFolderInfo = vi.fn(),
) => {
  const setInviteItems = vi.fn();
  const setInvitePanelOptions = vi.fn();

  render(
    <Provider
      settingsStore={{
        theme: {},
        standalone: false,
        allowInvitingGuests: true,
        checkGuests: vi.fn(),
        hasGuests: false,
        culture: "en",
      }}
      filesStore={{ folders: room ? [room] : [], getFolderInfo }}
      dialogsStore={{
        inviteItems,
        invitePanelOptions: {
          visible: true,
          roomId: ROOM_ID,
          hideSelector: false,
          defaultAccess: ShareAccessRights.ReadOnly,
        },
        setInviteItems,
        setInvitePanelOptions,
        setInviteLanguage: vi.fn(),
        setIsNewUserByCurrentUser: vi.fn(),
      }}
      infoPanelStore={{
        setIsMobileHidden: vi.fn(),
        updateInfoPanelMembers: vi.fn(),
      }}
      authStore={{ isRoomAdmin: false }}
      currentQuotaStore={{ isUserTariffLimit: false }}
      currentTariffStatusStore={{ isCommunity: false }}
      userStore={{ user: { id: "admin", isOwner: true, isAdmin: true } }}
      peopleStore={{}}
      aiProjectsStore={{ activeProject: null }}
      uploadDataStore={{
        secondaryProgressDataStore: { setSecondaryProgressBarData: vi.fn() },
      }}
    >
      <InvitePanel />
    </Provider>,
  );

  return { getFolderInfo, setInviteItems, setInvitePanelOptions };
};

const closedPanel = expect.objectContaining({ visible: false });
// The warnings toasted with a text, as the t mock renders it: the key, then the values.
const warningsWith = (text: string) =>
  mocks.toastr.warning.mock.calls.filter(([message]) =>
    String(message).includes(text),
  );

describe("The invite panel waits for the room it invites to", () => {
  beforeEach(() => {
    mocks.getRoomSecurityInfo.mockImplementation(async () => ({ items: [] }));
    mocks.setRoomSecurity.mockImplementation(async () => ({}));
    mocks.requireUnlock.mockImplementation(async () => null);
  });

  it("Room read fails", async () => {
    renderInviteFromList(
      null,
      [BOB_ITEM],
      vi.fn(async () => {
        throw new Error("403");
      }),
    );

    expect(
      await screen.findByTestId("invite_panel_room_load_failed"),
    ).toHaveTextContent("Common:InviteRoomLoadFailed");
    expect(screen.queryByTestId("invite_panel_send_button")).toBeNull();
    expect(screen.getByTestId("invite_panel_close_button")).toBeInTheDocument();
    expect(mocks.getRoomSecurityInfo).not.toHaveBeenCalled();
    expect(mocks.setRoomSecurity).not.toHaveBeenCalled();
  });

  it("Room read still on its way", async () => {
    const getFolderInfo = vi.fn(() => new Promise(() => {}));
    renderInviteFromList(null, [BOB_ITEM], getFolderInfo);

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));
    await Promise.resolve();

    expect(getFolderInfo).toHaveBeenCalledWith(ROOM_ID);
    expect(mocks.requireUnlock).not.toHaveBeenCalled();
    expect(mocks.setRoomSecurity).not.toHaveBeenCalled();
    expect(mocks.getRoomSecurityInfo).not.toHaveBeenCalled();
  });

  it("Room read succeeds", async () => {
    const room = privateRoomDto({ id: ROOM_ID, title: "Pirate room" });
    const getFolderInfo = vi.fn(async () => room);
    renderInviteFromList(null, [BOB_ITEM], getFolderInfo);

    await act(async () => {});
    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    await waitFor(() => expect(mocks.requireUnlock).toHaveBeenCalled());
    expect(getFolderInfo).toHaveBeenCalledWith(ROOM_ID);
    expect(mocks.getRoomSecurityInfo).not.toHaveBeenCalled();
  });

  it("Room already in hand", () => {
    const getFolderInfo = vi.fn();
    renderInviteFromList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
      [BOB_ITEM],
      getFolderInfo,
    );

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    expect(mocks.requireUnlock).toHaveBeenCalled();
    expect(getFolderInfo).not.toHaveBeenCalled();
  });
});

describe("Invite opened from the list", () => {
  const identity = { userId: "admin" };

  beforeEach(() => {
    mocks.getRoomSecurityInfo.mockImplementation(async () => ({ items: [] }));
    mocks.setRoomSecurity.mockImplementation(async () => ({}));
    mocks.getRoomCandidateKeys.mockImplementation(async () => []);
    mocks.validateMembersForEncryption.mockImplementation(
      async (_roomId: number, memberIds: string[]) => ({
        valid: memberIds.map((id) => ({ id, publicKey: `pk-${id}` })),
        skipped: [],
      }),
    );
    mocks.addMembersToEncryptedRoom.mockImplementation(async () => ({
      fileResults: [],
      skippedMembers: [],
    }));
    mocks.backfillEncryptedFilesForRoomMembers.mockImplementation(
      async () => {},
    );
  });

  it("raises the passphrase prompt and sends nothing when it is dismissed", async () => {
    mocks.requireUnlock.mockImplementation(async () => null);
    const { getFolderInfo } = renderInviteFromList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
    );

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    await waitFor(() =>
      expect(mocks.toastr.error).toHaveBeenCalledWith(
        "Common:EncryptionLockedAddMembers",
      ),
    );
    expect(mocks.requireUnlock).toHaveBeenCalledWith("admin");
    expect(mocks.setRoomSecurity).not.toHaveBeenCalled();
    expect(getFolderInfo).not.toHaveBeenCalled();
  });

  it("re-wraps the file keys for the new member once unlocked", async () => {
    mocks.requireUnlock.mockImplementation(async () => identity);
    renderInviteFromList(privateRoomDto({ id: ROOM_ID, title: "Pirate room" }));

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    await waitFor(() =>
      expect(mocks.addMembersToEncryptedRoom).toHaveBeenCalledWith(
        ROOM_ID,
        [{ id: "bob", displayName: "bob tester" }],
        expect.objectContaining({ currentUserId: "admin", identity }),
      ),
    );
    expect(mocks.setRoomSecurity).toHaveBeenCalledWith(
      ROOM_ID,
      expect.objectContaining({
        invitations: [{ id: "bob", access: ShareAccessRights.Editing }],
      }),
    );
    expect(mocks.setRoomSecurity.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.addMembersToEncryptedRoom.mock.invocationCallOrder[0],
    );
  });

  it("Order of operations: the invitees are verified before the security update, which precedes the wraps", async () => {
    mocks.requireUnlock.mockImplementation(async () => identity);
    renderInviteFromList(privateRoomDto({ id: ROOM_ID, title: "Pirate room" }), [
      ANN_ITEM,
      BOB_ITEM,
    ]);

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    await waitFor(() =>
      expect(mocks.addMembersToEncryptedRoom).toHaveBeenCalled(),
    );
    expect(mocks.getRoomCandidateKeys).toHaveBeenCalledWith(ROOM_ID, [
      "ann",
      "bob",
    ]);
    const order = [
      mocks.getRoomCandidateKeys,
      mocks.validateMembersForEncryption,
      mocks.setRoomSecurity,
      mocks.addMembersToEncryptedRoom,
    ].map((fn) => fn.mock.invocationCallOrder[0]);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(mocks.setRoomSecurity).toHaveBeenCalledTimes(2);
  });

  it("Invitee has no key: the security update leaves them out and no wrap runs for them", async () => {
    mocks.requireUnlock.mockImplementation(async () => identity);
    mocks.validateMembersForEncryption.mockImplementation(async () => ({
      valid: [{ id: "ann", publicKey: "pk-ann" }],
      skipped: [{ id: "bob", displayName: "bob tester", reason: "no-key" }],
    }));
    renderInviteFromList(privateRoomDto({ id: ROOM_ID, title: "Pirate room" }), [
      ANN_ITEM,
      BOB_ITEM,
    ]);

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    // Reason shown once
    await waitFor(() =>
      expect(warningsWith("Common:EncryptedInviteNoKey")).toHaveLength(1),
    );
    expect(warningsWith("Common:EncryptedInviteNoKey")[0][0]).toContain(
      "bob tester",
    );
    expect(mocks.setRoomSecurity).toHaveBeenCalledTimes(1);
    expect(mocks.setRoomSecurity.mock.calls[0][1].invitations).toEqual([
      { id: "ann", access: ShareAccessRights.Editing },
    ]);
    expect(mocks.addMembersToEncryptedRoom).toHaveBeenCalledWith(
      ROOM_ID,
      [{ id: "ann", displayName: "ann keeper" }],
      expect.anything(),
    );
  });

  it("Every invitee skipped: nothing is sent and the panel lists them", async () => {
    mocks.requireUnlock.mockImplementation(async () => identity);
    mocks.validateMembersForEncryption.mockImplementation(async () => ({
      valid: [],
      skipped: [{ id: "bob", displayName: "bob tester", reason: "no-key" }],
    }));
    const { setInviteItems } = renderInviteFromList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
    );

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    // Only invitee has no key
    await waitFor(() =>
      expect(screen.getByTestId("invite_panel_not_invited")).toHaveTextContent(
        "Common:EncryptedInviteNoKey",
      ),
    );
    expect(screen.getByTestId("invite_panel_not_invited")).toHaveAttribute(
      "role",
      "status",
    );
    expect(mocks.setRoomSecurity).not.toHaveBeenCalled();
    expect(mocks.addMembersToEncryptedRoom).not.toHaveBeenCalled();

    expect(
      screen.getByTestId("invite_panel_not_invited").nextElementSibling,
    ).toContainElement(screen.getByTestId("invite_panel_send_button"));
    expect(setInviteItems).not.toHaveBeenCalled();
    // Reason shown once
    expect(mocks.toastr.warning).not.toHaveBeenCalled();
  });

  it("List corrected and sent again: the earlier reason is gone once the list is sent again", async () => {
    mocks.requireUnlock.mockImplementation(async () => identity);
    mocks.validateMembersForEncryption.mockImplementationOnce(async () => ({
      valid: [],
      skipped: [{ id: "bob", displayName: "bob tester", reason: "no-key" }],
    }));
    const { setInvitePanelOptions } = renderInviteFromList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
    );

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));
    await waitFor(() =>
      expect(screen.getByTestId("invite_panel_not_invited")).toHaveTextContent(
        "Common:EncryptedInviteNoKey",
      ),
    );

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    await waitFor(() =>
      expect(setInvitePanelOptions).toHaveBeenCalledWith(closedPanel),
    );
    expect(screen.queryByText("Common:EncryptedInviteNoKey")).toBeNull();
  });

  it("Somebody was invited: the panel closes and a toast names the invitee left out", async () => {
    mocks.requireUnlock.mockImplementation(async () => identity);
    mocks.validateMembersForEncryption.mockImplementation(async () => ({
      valid: [{ id: "ann", publicKey: "pk-ann" }],
      skipped: [{ id: "bob", displayName: "bob tester", reason: "no-key" }],
    }));
    const { setInvitePanelOptions } = renderInviteFromList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
      [ANN_ITEM, BOB_ITEM],
    );

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    await waitFor(() =>
      expect(warningsWith("Common:EncryptedInviteNoKey")).toHaveLength(1),
    );
    expect(setInvitePanelOptions).toHaveBeenCalledWith(closedPanel);
    expect(mocks.toastr.success).not.toHaveBeenCalled();
  });

  it("No result screen: the panel closes and the end of the re-wrap says the users were invited", async () => {
    mocks.requireUnlock.mockImplementation(async () => identity);
    mocks.addMembersToEncryptedRoom.mockImplementation(async () => ({
      fileResults: [{ fileId: 1, success: true }],
      skippedMembers: [],
      missingFileIdsByMember: {},
    }));
    const { setInvitePanelOptions } = renderInviteFromList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
    );

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    await waitFor(() =>
      expect(mocks.toastr.success).toHaveBeenCalledWith("Common:UsersInvited"),
    );
    expect(setInvitePanelOptions).toHaveBeenCalledWith(closedPanel);
    expect(screen.queryByTestId("invite_panel_result")).toBeNull();
    expect(mocks.toastr.warning).not.toHaveBeenCalled();
  });

  it("Mixed invitation: the panel closes and a toast names the skipped invitee with the reason", async () => {
    mocks.requireUnlock.mockImplementation(async () => identity);
    mocks.addMembersToEncryptedRoom.mockImplementation(async () => ({
      fileResults: [],
      skippedMembers: [{ id: "bob", reason: "no-key" }],
      missingFileIdsByMember: {},
    }));
    const { setInvitePanelOptions } = renderInviteFromList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
    );

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    await waitFor(() =>
      expect(warningsWith("Common:EncryptedSkippedNoKeys")).toHaveLength(1),
    );
    expect(warningsWith("Common:EncryptedSkippedNoKeys")[0][0]).toContain(
      "bob tester",
    );
    expect(setInvitePanelOptions).toHaveBeenCalledWith(closedPanel);
  });

  it("Some files fail: the panel closes and the number of files not shared is announced", async () => {
    mocks.requireUnlock.mockImplementation(async () => identity);
    mocks.addMembersToEncryptedRoom.mockImplementation(async () => ({
      fileResults: [
        { fileId: 1, success: true },
        { fileId: 2, success: false },
      ],
      skippedMembers: [],
      missingFileIdsByMember: { bob: [2] },
    }));
    const { setInvitePanelOptions } = renderInviteFromList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
    );

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    await waitFor(() =>
      expect(
        warningsWith("Common:EncryptedReencryptPartialFailure"),
      ).toHaveLength(1),
    );
    expect(setInvitePanelOptions).toHaveBeenCalledWith(closedPanel);
  });

  describe("Refused invitees are named after the invitation", () => {
    const refusal = (status: number) =>
      Object.assign(new Error(String(status)), { response: { status } });
    const refuseBob = (status: number) =>
      mocks.setRoomSecurity.mockImplementation(
        async (_id: number, data: { invitations: { id: string }[] }) => {
          if (data.invitations[0].id === "bob") throw refusal(status);
          return {};
        },
      );

    beforeEach(() => {
      mocks.requireUnlock.mockImplementation(async () => identity);
    });

    it("Invitee without a key named", async () => {
      refuseBob(403);
      renderInviteFromList(
        privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
        [ANN_ITEM, BOB_ITEM],
      );

      fireEvent.click(screen.getByTestId("invite_panel_send_button"));

      await waitFor(() =>
        expect(warningsWith("Common:EncryptedInviteNoKey")).toHaveLength(1),
      );
      expect(warningsWith("Common:EncryptedInviteNoKey")[0][0]).toContain(
        "bob tester",
      );
      expect(mocks.setRoomSecurity).toHaveBeenCalledTimes(2);
      expect(mocks.setRoomSecurity.mock.calls[0][1].invitations).toEqual([
        { id: "ann", access: ShareAccessRights.Editing },
      ]);
      expect(mocks.setRoomSecurity.mock.calls[1][1].invitations).toEqual([
        { id: "bob", access: ShareAccessRights.Editing },
      ]);
      expect(mocks.addMembersToEncryptedRoom).toHaveBeenCalledWith(
        ROOM_ID,
        [{ id: "ann", displayName: "ann keeper" }],
        expect.anything(),
      );
      expect(mocks.toastr.error).not.toHaveBeenCalled();
    });

    it("Other refusal named", async () => {
      refuseBob(500);
      renderInviteFromList(
        privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
        [ANN_ITEM, BOB_ITEM],
      );

      fireEvent.click(screen.getByTestId("invite_panel_send_button"));

      await waitFor(() =>
        expect(warningsWith("Common:EncryptedInviteFailed")).toHaveLength(1),
      );
    });

    it("Group in the list", async () => {
      mocks.setRoomSecurity.mockImplementation(async () => ({}));
      const group = {
        id: "group-1",
        isGroup: true,
        groupName: "Designers",
        access: ShareAccessRights.Editing,
      };
      renderInviteFromList(
        privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
        [BOB_ITEM, group] as never,
      );

      fireEvent.click(screen.getByTestId("invite_panel_send_button"));

      await waitFor(() =>
        expect(warningsWith("Common:EncryptedInviteFailed")).toHaveLength(1),
      );
      expect(warningsWith("Common:EncryptedInviteFailed")[0][0]).toContain(
        "Designers",
      );
      expect(
        mocks.setRoomSecurity.mock.calls.map(([, data]) => data.invitations),
      ).toEqual([[{ id: "bob", access: ShareAccessRights.Editing }]]);
    });

    it("Only an e-mail address in the list", async () => {
      const typed = {
        id: "local-1",
        email: "guest@example.com",
        isEmailInvite: true,
        access: ShareAccessRights.Editing,
      };
      const { setInvitePanelOptions } = renderInviteFromList(
        privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
        [typed] as never,
      );

      fireEvent.click(screen.getByTestId("invite_panel_send_button"));

      await waitFor(() =>
        expect(
          screen.getByTestId("invite_panel_not_invited"),
        ).toHaveTextContent(/Common:EncryptedInviteFailed.*guest@example\.com/),
      );
      expect(mocks.requireUnlock).not.toHaveBeenCalled();
      expect(mocks.setRoomSecurity).not.toHaveBeenCalled();
      expect(setInvitePanelOptions).not.toHaveBeenCalledWith(closedPanel);
      expect(mocks.toastr.success).not.toHaveBeenCalledWith(
        "Common:UsersInvited",
      );
    });

    it("Every invitee refused", async () => {
      refuseBob(403);
      renderInviteFromList(
        privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
      );

      fireEvent.click(screen.getByTestId("invite_panel_send_button"));

      await waitFor(() =>
        expect(
          screen.getByTestId("invite_panel_not_invited"),
        ).toHaveTextContent("Common:EncryptedInviteNoKey"),
      );
      expect(mocks.addMembersToEncryptedRoom).not.toHaveBeenCalled();
      expect(
        screen.getByTestId("invite_panel_send_button"),
      ).toBeInTheDocument();
    });
  });

  it("sends an ordinary room's invitations without unlocking", async () => {
    const { setInvitePanelOptions } = renderInviteFromList(
      roomDto({ id: ROOM_ID }),
    );

    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    await waitFor(() =>
      expect(mocks.toastr.success).toHaveBeenCalledWith("Common:UsersInvited"),
    );
    expect(mocks.setRoomSecurity).toHaveBeenCalled();
    expect(mocks.requireUnlock).not.toHaveBeenCalled();
    expect(mocks.addMembersToEncryptedRoom).not.toHaveBeenCalled();
    expect(setInvitePanelOptions).toHaveBeenCalledWith(closedPanel);
  });
});

describe("People without a key are marked before the invitation is sent", () => {
  const people = [{ id: "ann" }, { id: "bob" }];
  const NO_KEY_MARK = {
    label: "Common:NoKey",
    description: "Common:NoEncryptionKeyMarkHint",
  };

  const openPeopleList = (room: TRoom): typeof mocks.peopleSelector => {
    mocks.peopleSelector = null;
    renderInviteFromList(room);
    act(() => mocks.inviteInput?.setAddUsersPanelVisible(true));
    return mocks.peopleSelector;
  };

  beforeEach(() => {
    mocks.getRoomCandidateKeys.mockReset();
    mocks.getRoomCandidateKeys.mockImplementation(async () => [
      { id: "k-ann", userId: "ann", publicKey: "pk-ann" },
    ]);
    mocks.getRoomSecurityInfo.mockImplementation(async () => ({ items: [] }));
  });

  it("Person without a key", async () => {
    const selector = openPeopleList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
    );

    const marks = await selector?.getItemMarks?.(people);

    expect(mocks.getRoomCandidateKeys).toHaveBeenCalledWith(ROOM_ID, [
      "ann",
      "bob",
    ]);
    expect(marks?.bob).toEqual(NO_KEY_MARK);
  });

  // Spec: private-rooms/room-membership, "The search list of the invite panel marks a person without a key"
  it("Person without a key found", async () => {
    renderInviteFromList(privateRoomDto({ id: ROOM_ID, title: "Pirate room" }));

    act(() => mocks.inviteInput?.setUsersList(people));

    await waitFor(() =>
      expect(Array.from(mocks.inviteInput!.missingKeyIds)).toEqual(["bob"]),
    );
  });

  it("Request fails: the search list marks nobody", async () => {
    mocks.getRoomCandidateKeys.mockImplementation(async () => {
      throw new Error("500");
    });
    renderInviteFromList(privateRoomDto({ id: ROOM_ID, title: "Pirate room" }));

    act(() => mocks.inviteInput?.setUsersList(people));

    await waitFor(() => expect(mocks.getRoomCandidateKeys).toHaveBeenCalled());
    expect(Array.from(mocks.inviteInput!.missingKeyIds)).toEqual([]);
  });

  it("Room that is not private: the search list reads no key", async () => {
    renderInviteFromList(roomDto({ id: ROOM_ID }));

    act(() => mocks.inviteInput?.setUsersList(people));

    expect(mocks.getRoomCandidateKeys).not.toHaveBeenCalled();
    expect(Array.from(mocks.inviteInput!.missingKeyIds)).toEqual([]);
  });

  it("Person with a key", async () => {
    const selector = openPeopleList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
    );

    const marks = await selector?.getItemMarks?.(people);

    expect(marks).not.toHaveProperty("ann");
  });

  it("Explanation", async () => {
    const selector = openPeopleList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
    );

    const marks = await selector?.getItemMarks?.(people);

    expect(marks?.bob?.description).toBe("Common:NoEncryptionKeyMarkHint");
  });

  it("Marked person selected and sent", async () => {
    mocks.requireUnlock.mockImplementation(async () => ({ userId: "admin" }));
    mocks.validateMembersForEncryption.mockImplementation(async () => ({
      valid: [],
      skipped: [{ id: "bob", displayName: "bob tester", reason: "no-key" }],
    }));
    const selector = openPeopleList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
    );
    const marks = await selector?.getItemMarks?.(people);
    expect(marks?.bob).toEqual(NO_KEY_MARK);

    // The marked row is picked like any other.
    act(() =>
      selector?.onSubmit([{ ...BOB_ITEM, mark: marks?.bob }], {
        access: ShareAccessRights.Editing,
      }),
    );
    fireEvent.click(screen.getByTestId("invite_panel_send_button"));

    await waitFor(() =>
      expect(screen.getByTestId("invite_panel_not_invited")).toHaveTextContent(
        "Common:EncryptedInviteNoKey",
      ),
    );
    expect(mocks.validateMembersForEncryption.mock.calls[0][1]).toEqual([
      "bob",
    ]);
  });

  it("Room that is not private", () => {
    const selector = openPeopleList(roomDto({ id: ROOM_ID }));

    expect(selector).not.toBeNull();
    expect(selector?.getItemMarks).toBeUndefined();
    expect(mocks.getRoomCandidateKeys).not.toHaveBeenCalled();
  });
});

describe("A selected invitee without a key carries the reason under the name", () => {
  beforeEach(() => {
    mocks.getRoomCandidateKeys.mockReset();
    mocks.getRoomCandidateKeys.mockImplementation(async () => [
      { id: "k-ann", userId: "ann", publicKey: "pk-ann" },
    ]);
    mocks.getRoomSecurityInfo.mockImplementation(async () => ({ items: [] }));
  });

  it("Person without a key selected", async () => {
    renderInviteFromList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
      [ANN_ITEM, BOB_ITEM],
    );

    await waitFor(() =>
      expect(screen.getByTestId("missing_key_ids")).toHaveTextContent(/^bob$/),
    );
  });

  it("Person with a key selected", async () => {
    renderInviteFromList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
      [ANN_ITEM],
    );

    await waitFor(() => expect(mocks.getRoomCandidateKeys).toHaveBeenCalled());
    expect(screen.getByTestId("missing_key_ids")).toHaveTextContent(/^$/);
  });

  it("Group in the list is not asked about", async () => {
    renderInviteFromList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
      [BOB_ITEM, { ...BOB_ITEM, id: "team", isGroup: true } as typeof BOB_ITEM],
    );

    await waitFor(() =>
      expect(mocks.getRoomCandidateKeys).toHaveBeenCalledWith(ROOM_ID, ["bob"]),
    );
  });

  it("Room that is not private", async () => {
    renderInviteFromList(roomDto({ id: ROOM_ID, title: "Plain room" }), [
      BOB_ITEM,
    ]);

    expect(screen.getByTestId("missing_key_ids")).toHaveTextContent(/^$/);
    expect(mocks.getRoomCandidateKeys).not.toHaveBeenCalled();
  });
});

describe("The mark of a missing key follows the server's answer", () => {
  const openPeopleList = (): typeof mocks.peopleSelector => {
    mocks.peopleSelector = null;
    // Nobody is selected yet, so only the people list asks about keys.
    renderInviteFromList(
      privateRoomDto({ id: ROOM_ID, title: "Pirate room" }),
      [],
    );
    act(() => mocks.inviteInput?.setAddUsersPanelVisible(true));
    return mocks.peopleSelector;
  };

  beforeEach(() => {
    mocks.getRoomCandidateKeys.mockReset();
    mocks.getRoomSecurityInfo.mockImplementation(async () => ({ items: [] }));
  });

  it("Answer not yet arrived", async () => {
    let answer: (keys: unknown[]) => void = () => {};
    mocks.getRoomCandidateKeys.mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const selector = openPeopleList();

    let marks: Record<string, unknown> | undefined;
    const pending = selector?.getItemMarks?.([{ id: "bob" }]).then((m) => {
      marks = m;
    });
    await act(async () => {});

    expect(marks).toBeUndefined();
    answer([]);
    await pending;
    expect(marks).toHaveProperty("bob");
  });

  it("Next page", async () => {
    mocks.getRoomCandidateKeys.mockImplementation(async () => []);
    const selector = openPeopleList();

    await selector?.getItemMarks?.([{ id: "ann" }]);
    const marks = await selector?.getItemMarks?.([{ id: "bob" }]);

    expect(mocks.getRoomCandidateKeys).toHaveBeenLastCalledWith(ROOM_ID, [
      "bob",
    ]);
    expect(marks).toHaveProperty("bob");
  });

  it("Search", async () => {
    mocks.getRoomCandidateKeys.mockImplementation(async () => [
      { id: "k-ann", userId: "ann", publicKey: "pk-ann" },
    ]);
    const selector = openPeopleList();
    await selector?.getItemMarks?.([{ id: "ann" }, { id: "bob" }]);

    // The search list holds a person asked about already and a new one.
    const marks = await selector?.getItemMarks?.([
      { id: "bob" },
      { id: "carol" },
    ]);

    expect(mocks.getRoomCandidateKeys).toHaveBeenLastCalledWith(ROOM_ID, [
      "carol",
    ]);
    expect(Object.keys(marks ?? {}).sort()).toEqual(["bob", "carol"]);
  });

  it("Request fails", async () => {
    mocks.getRoomCandidateKeys.mockImplementation(async () => {
      throw new Error("offline");
    });
    const selector = openPeopleList();

    const marks = await selector?.getItemMarks?.([{ id: "bob" }]);

    expect(marks).toEqual({});
    expect(mocks.toastr.error).not.toHaveBeenCalled();
  });

  it("asks in batches of a fixed size", async () => {
    mocks.getRoomCandidateKeys.mockImplementation(async () => []);
    const selector = openPeopleList();
    const many = Array.from({ length: 45 }, (_, i) => ({ id: `u${i}` }));

    const marks = await selector?.getItemMarks?.(many);

    expect(mocks.getRoomCandidateKeys).toHaveBeenCalledTimes(2);
    expect(mocks.getRoomCandidateKeys.mock.calls[0][1]).toHaveLength(40);
    expect(mocks.getRoomCandidateKeys.mock.calls[1][1]).toHaveLength(5);
    expect(Object.keys(marks ?? {})).toHaveLength(45);
  });
});

describe("Invite panel opened", () => {
  const LINK_CONTROLS = [
    "invite_panel_external_links_toggle",
    "link-settings_icon",
    "invite_panel_external_link_input",
    "invite_panel_external_link_access",
  ];

  beforeEach(() => {
    links.real = true;
    mocks.getRoomSecurityInfo.mockResolvedValue({
      items: [
        {
          access: ShareAccessRights.ReadOnly,
          sharedTo: {
            id: "link-1",
            title: "Invite link",
            shareLink: "https://example.com/invite",
            expirationDate: null,
            currentUseCount: 0,
            maxUseCount: null,
          },
        },
      ],
    });
  });

  afterEach(() => {
    links.real = false;
  });

  it("renders no link controls for a private room", async () => {
    renderInviteFromList(privateRoomDto({ id: ROOM_ID, title: "Pirate room" }), []);

    await screen.findByTestId("invite_panel_send_button");

    for (const testId of LINK_CONTROLS) {
      expect(screen.queryByTestId(testId)).not.toBeInTheDocument();
    }
    expect(mocks.getRoomSecurityInfo).not.toHaveBeenCalled();
  });

  it("renders the link controls for an ordinary room with its links on", async () => {
    renderInviteFromList(roomDto({ id: ROOM_ID, title: "Public room" }), []);

    expect(
      await screen.findByTestId("invite_panel_external_link_input"),
    ).toBeInTheDocument();
    for (const testId of LINK_CONTROLS) {
      expect(screen.getByTestId(testId)).toBeInTheDocument();
    }
  });
});
