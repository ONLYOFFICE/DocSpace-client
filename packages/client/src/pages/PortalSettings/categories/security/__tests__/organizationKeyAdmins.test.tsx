import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The menu's items as plain buttons, built as the menu opens; the help tooltips draw nothing.
vi.mock("@onlyoffice/apps-ui-kit/components/context-menu-button", () => ({
  ContextMenuButton: ({
    getData,
    testId,
    title,
    isDisabled,
  }: {
    getData: () => { key: string; label: string; dataTestId?: string; onClick?: () => void }[];
    testId?: string;
    title?: string;
    isDisabled?: boolean;
  }) =>
    isDisabled ? null : (
      <div role="group" aria-label={title} data-testid={testId}>
        {getData().map((item) => (
          <button
            key={item.key}
            type="button"
            data-testid={item.dataTestId}
            onClick={item.onClick}
          >
            {item.label}
          </button>
        ))}
      </div>
    ),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/help-button", () => ({
  HelpButton: () => null,
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  getRecoveryKeyCoverage: vi.fn(async () => ({
    totalFiles: 0,
    uncoveredFiles: 0,
    uncheckedFiles: 0,
    rooms: [],
  })),
  getRecoveryKeyAdmins: vi.fn(),
  setRecoveryKeyAdmins: vi.fn(),
  getRecoveryKeyRooms: vi.fn(async () => ({ total: 0, hasMore: false, rooms: [] })),
}));
vi.mock("@docspace/shared/api/people", () => ({
  getUserById: vi.fn(async (id: string) => ({ id, displayName: `Name of ${id}` })),
}));
vi.mock("@docspace/shared/utils/common", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  createPasswordHash: vi.fn((password: string) => `hash-of-${password}`),
}));
const socket = vi.hoisted(() => ({
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  socketSubscribers: new Set(),
}));
vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  default: socket,
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("@onlyoffice/apps-ui-kit/components/portal", () => ({
  Portal: ({ element }: { element: React.ReactNode }) => element,
}));
const selector = vi.hoisted(() => ({ picked: ["admin-2"] }));
vi.mock("@onlyoffice/apps-ui-kit/selectors/People", () => ({
  default: ({ onSubmit }: { onSubmit: (items: { id: string }[]) => void }) => (
    <button
      type="button"
      onClick={() => onSubmit(selector.picked.map((id) => ({ id })))}
    >
      pick people
    </button>
  ),
}));

import {
  getRecoveryKeyAdmins,
  setRecoveryKeyAdmins,
} from "@docspace/shared/api/privacy";
import { getUserById } from "@docspace/shared/api/people";
import type { TUser } from "@docspace/shared/api/people/types";
import { createPasswordHash } from "@docspace/shared/utils/common";

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import OrganizationKey from "../organization-key";

const hashSettings = { salt: "salt", size: 256, iterations: 1 };

const announce = () =>
  socket.on.mock.calls
    .filter(([name]) => String(name) === "s:change-recovery-key-admins")
    .forEach(([, listener]) => (listener as () => void)());

const renderTab = ({
  isOwner,
  recoveryKey = true,
  isRecoveryAdmin = false,
}: {
  isOwner: boolean;
  recoveryKey?: boolean;
  isRecoveryAdmin?: boolean;
}) =>
  render(
    <Provider
      userStore={{ user: { id: isOwner ? "owner" : "admin-1", isOwner, isAdmin: true } }}
      settingsStore={{ hashSettings }}
      filesSettingsStore={{
        // The mark sits in the key with one, at the top of the settings without.
        isRecoveryAdmin: recoveryKey ? undefined : isRecoveryAdmin || undefined,
        recoveryKey: recoveryKey ? { isRecoveryAdmin } : undefined,
        activeRecoveryKey: recoveryKey
          ? { id: "rk", publicKey: "pub", fingerprint: "a1b2c3d4" }
          : null,
      }}
    >
      <OrganizationKey />
    </Provider>,
  );

const stored = (userIds: string[]) =>
  vi.mocked(getRecoveryKeyAdmins).mockResolvedValue({ ownerId: "owner", userIds });
const passwordAnswer = (type: string) =>
  Object.assign(new Error("403"), { response: { status: 403, data: { error: { type } } } });
const refused = () => passwordAnswer("ASC.Files.Core.Helpers.RecoveryKeyPasswordRefusedException");
const blocked = () => passwordAnswer("ASC.Files.Core.Helpers.RecoveryKeyPasswordBlockedException");

const passwordDialog = () =>
  screen.findByRole("dialog", { name: "Common:OrganizationKeyAdminsPasswordTitle" });
const confirmWith = async (user: ReturnType<typeof userEvent.setup>, password: string) => {
  const dialog = await passwordDialog();
  await user.type(within(dialog).getByLabelText("Common:Password"), password);
  await user.click(within(dialog).getByRole("button", { name: "Common:SaveButton" }));
};
const addPeople = async (user: ReturnType<typeof userEvent.setup>, ids: string[]) => {
  selector.picked = ids;
  await user.click(await screen.findByRole("button", { name: "Common:AddButton" }));
  await user.click(screen.getByRole("button", { name: "pick people" }));
};
const removeOf = (name: string) =>
  within(
    screen
      .getAllByTestId("organization_key_admin")
      .find((row) => row.textContent?.includes(name))!,
  ).getByRole("button", { name: "Common:Remove" });

beforeEach(() => {
  vi.clearAllMocks();
  stored(["admin-1"]);
});

describe("The tab shows the fingerprint and the recovery administrators", () => {
  it("Owner adds an administrator", async () => {
    const user = userEvent.setup();
    vi.mocked(setRecoveryKeyAdmins).mockResolvedValue({
      ownerId: "owner",
      userIds: ["admin-1", "admin-2"],
    });
    renderTab({ isOwner: true });

    await addPeople(user, ["admin-2"]);
    await confirmWith(user, "secret");

    expect(setRecoveryKeyAdmins).toHaveBeenCalledWith(["admin-1", "admin-2"], "hash-of-secret");
    expect(createPasswordHash).toHaveBeenCalledWith("secret", hashSettings);
    expect(await screen.findByText("Name of admin-2")).toBeInTheDocument();
  });

  it("Profile that cannot be read", async () => {
    stored(["gone", "admin-1"]);
    vi.mocked(getUserById).mockImplementation(async (id) => {
      if (id === "gone") throw new Error("404");
      return { id, displayName: `Name of ${id}` } as TUser;
    });
    renderTab({ isOwner: true });

    expect(await screen.findByText("Name of owner")).toBeInTheDocument();
    expect(await screen.findByText("Name of admin-1")).toBeInTheDocument();
    expect(await screen.findByText("Common:Unknown")).toBeInTheDocument();
    expect(screen.getAllByTestId("organization_key_admin")).toHaveLength(2);
    // Scenario "Menus of two rows" of private-rooms/key-management
    expect(screen.getByRole("group", { name: "Common:Actions: Name of admin-1" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Common:Actions" })).toBeInTheDocument();
  });

  it("Owner cannot be removed", async () => {
    for (const viewer of [{ isOwner: true }, { isOwner: false, isRecoveryAdmin: true }]) {
      const view = renderTab(viewer);

      const owner = await screen.findByTestId("organization_key_admin_owner");
      await waitFor(() => expect(owner).toHaveTextContent("Name of owner"));
      expect(owner).toHaveTextContent("Common:OrganizationKeyAdminsOwnerFixed");
      expect(within(owner).queryByRole("button")).toBeNull();
      expect(removeOf("Name of admin-1")).toBeInTheDocument();
      view.unmount();
    }
  });

  it("Recovery administrator", async () => {
    renderTab({ isOwner: false, isRecoveryAdmin: true });

    await screen.findByText("Name of admin-1");
    expect(screen.getByTestId("organization_key_fingerprint")).toBeInTheDocument();
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Common:OrganizationKeyCheckSecret",
      "Common:OrganizationKeyReplace",
      "Common:OrganizationKeyDisable",
      "Common:Remove",
      "Common:AddButton",
    ]);
  });

  it("Administrator outside the list", () => {
    renderTab({ isOwner: false });

    expect(screen.getByTestId("organization_key_fingerprint")).toBeInTheDocument();
    expect(screen.queryByTestId("organization_key_admins")).toBeNull();
    expect(getRecoveryKeyAdmins).not.toHaveBeenCalled();
  });

  it("Before a key exists", async () => {
    for (const viewer of [{ isOwner: true }, { isOwner: false, isRecoveryAdmin: true }]) {
      const view = renderTab({ ...viewer, recoveryKey: false });

      await screen.findByText("Name of admin-1");
      expect(screen.getByText("Common:OrganizationKeyAdminsBeforeKey")).toBeInTheDocument();
      expect(screen.queryByTestId("organization_key_fingerprint")).toBeNull();
      expect(screen.getByRole("button", { name: "Common:AddButton" })).toBeEnabled();
      view.unmount();
    }
  });

  it("A change of the list is announced", async () => {
    renderTab({ isOwner: false, isRecoveryAdmin: true });
    await screen.findByText("Name of admin-1");
    vi.mocked(getRecoveryKeyAdmins).mockResolvedValueOnce({
      ownerId: "owner",
      userIds: ["admin-1", "admin-2"],
    });

    announce();

    expect(await screen.findByText("Name of admin-2")).toBeInTheDocument();
    expect(getRecoveryKeyAdmins).toHaveBeenCalledTimes(2);
  });

  it("Removed while the tab is open", async () => {
    renderTab({ isOwner: false, isRecoveryAdmin: true });
    await screen.findByText("Name of admin-1");
    vi.mocked(getRecoveryKeyAdmins).mockRejectedValueOnce(new Error("403"));

    announce();

    await waitFor(() => expect(getRecoveryKeyAdmins).toHaveBeenCalledTimes(2));
    expect(toastr.error).not.toHaveBeenCalled();
  });
});

describe("The list of recovery administrators is changed with the caller's password", () => {
  it("Recovery administrator adds a colleague", async () => {
    const user = userEvent.setup();
    vi.mocked(setRecoveryKeyAdmins).mockResolvedValue({
      ownerId: "owner",
      userIds: ["admin-1", "admin-2"],
    });
    renderTab({ isOwner: false, isRecoveryAdmin: true });

    await addPeople(user, ["admin-2"]);
    await confirmWith(user, "own-password");

    expect(setRecoveryKeyAdmins).toHaveBeenCalledWith(
      ["admin-1", "admin-2"],
      "hash-of-own-password",
    );
    expect(await screen.findByText("Name of admin-2")).toBeInTheDocument();
  });

  it("Recovery administrator removes a colleague", async () => {
    const user = userEvent.setup();
    stored(["admin-1", "admin-3"]);
    vi.mocked(setRecoveryKeyAdmins).mockResolvedValue({
      ownerId: "owner",
      userIds: ["admin-1"],
    });
    renderTab({ isOwner: false, isRecoveryAdmin: true });
    await screen.findByText("Name of admin-3");

    await user.click(removeOf("Name of admin-3"));
    await confirmWith(user, "own-password");

    expect(setRecoveryKeyAdmins).toHaveBeenCalledWith(["admin-1"], "hash-of-own-password");
    await waitFor(() => expect(screen.queryByText("Name of admin-3")).toBeNull());
  });

  it("Wrong password (RecoveryKeyManager.DemandPasswordAsync, RecoveryKeyPasswordRefusedException)", async () => {
    const user = userEvent.setup();
    vi.mocked(setRecoveryKeyAdmins).mockRejectedValue(refused());
    renderTab({ isOwner: true });

    await addPeople(user, ["admin-2"]);
    await confirmWith(user, "wrong");

    const field = screen.getByLabelText("Common:Password");
    await waitFor(() => expect(field).toHaveAttribute("aria-invalid", "true"));
    expect(
      within(await passwordDialog()).getByText("Common:OrganizationKeyPasswordRefused", { ignore: "[role=status]" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Name of admin-2")).toBeNull();
    expect(screen.getAllByTestId("organization_key_admin")).toHaveLength(1);
  });

  it("Attempts blocked (RecoveryKeyManager.DemandPasswordAsync, RecoveryKeyPasswordBlockedException)", async () => {
    const user = userEvent.setup();
    vi.mocked(setRecoveryKeyAdmins).mockRejectedValue(blocked());
    renderTab({ isOwner: true });

    await addPeople(user, ["admin-2"]);
    await confirmWith(user, "right");

    const field = screen.getByLabelText("Common:Password");
    await waitFor(() => expect(field).toHaveAttribute("aria-invalid", "true"));
    const dialog = await passwordDialog();
    expect(within(dialog).getByText("Common:OrganizationKeyPasswordBlocked", { ignore: "[role=status]" })).toBeInTheDocument();
    expect(within(dialog).queryByText("Common:OrganizationKeyPasswordRefused")).toBeNull();
    expect(screen.queryByText("Name of admin-2")).toBeNull();
  });

  it("Dialog closed", async () => {
    const user = userEvent.setup();
    renderTab({ isOwner: true });
    await screen.findByText("Name of admin-1");

    await user.click(removeOf("Name of admin-1"));
    const dialog = await passwordDialog();
    await user.type(within(dialog).getByLabelText("Common:Password"), "secret");
    await user.click(within(dialog).getByRole("button", { name: "Common:CancelButton" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(setRecoveryKeyAdmins).not.toHaveBeenCalled();
    expect(screen.getByText("Name of admin-1")).toBeInTheDocument();
  });

  it("Password not kept", async () => {
    const user = userEvent.setup();
    vi.mocked(setRecoveryKeyAdmins)
      .mockRejectedValueOnce(refused())
      .mockResolvedValueOnce({ ownerId: "owner", userIds: ["admin-1", "admin-2"] });
    const view = renderTab({ isOwner: true });

    await addPeople(user, ["admin-2"]);
    await confirmWith(user, "wrong");
    await waitFor(() =>
      expect(screen.getByLabelText("Common:Password")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(screen.getByLabelText("Common:Password")).toHaveValue("");

    await confirmWith(user, "zq-typed-pw");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(view.container.ownerDocument.body.innerHTML).not.toContain("zq-typed-pw");
    expect(view.container.ownerDocument.body.innerHTML).not.toContain("hash-of");
  });

  it("The password dialog is reached and answered by keyboard", async () => {
    const user = userEvent.setup();
    vi.mocked(setRecoveryKeyAdmins).mockResolvedValue({
      ownerId: "owner",
      userIds: ["admin-1", "admin-2"],
    });
    renderTab({ isOwner: true });

    await addPeople(user, ["admin-2"]);

    expect(await passwordDialog()).toBeInTheDocument();
    const field = screen.getByLabelText("Common:Password");
    await waitFor(() => expect(field).toHaveFocus());
    await user.keyboard("secret{Enter}");

    expect(setRecoveryKeyAdmins).toHaveBeenCalledWith(["admin-1", "admin-2"], "hash-of-secret");
  });
});

describe("The list of recovery administrators is changed as it is when it is saved", () => {
  /** Somebody else saves the list while the password is asked. */
  const savedElsewhere = async (userIds: string[], shown: string) => {
    await passwordDialog();
    stored(userIds);
    announce();
    await screen.findByText(shown);
  };
  beforeEach(() => {
    vi.mocked(setRecoveryKeyAdmins).mockImplementation(async (userIds) => ({
      ownerId: "owner",
      userIds,
    }));
  });

  it("Colleague added while somebody else changes the list", async () => {
    const user = userEvent.setup();
    renderTab({ isOwner: true });

    await addPeople(user, ["admin-2"]);
    await savedElsewhere(["admin-3"], "Name of admin-3");
    await confirmWith(user, "secret");

    expect(setRecoveryKeyAdmins).toHaveBeenCalledWith(["admin-3", "admin-2"], "hash-of-secret");
  });

  it("Colleague removed while somebody else changes the list", async () => {
    const user = userEvent.setup();
    renderTab({ isOwner: true });
    await screen.findByText("Name of admin-1");

    await user.click(removeOf("Name of admin-1"));
    await savedElsewhere(["admin-1", "admin-3"], "Name of admin-3");
    await confirmWith(user, "secret");

    expect(setRecoveryKeyAdmins).toHaveBeenCalledWith(["admin-3"], "hash-of-secret");
  });

  it("No room left meanwhile", async () => {
    const user = userEvent.setup();
    renderTab({ isOwner: true });

    await addPeople(user, ["admin-2"]);
    await savedElsewhere(["admin-1", "admin-3", "admin-4", "admin-5"], "Name of admin-5");
    await confirmWith(user, "secret");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(setRecoveryKeyAdmins).not.toHaveBeenCalled();
    expect(screen.getByTestId("organization_key_admins_limit")).toBeInTheDocument();
  });
});

describe("The list of recovery administrators holds four people besides the owner", () => {
  it("Fourth person added", async () => {
    const user = userEvent.setup();
    stored(["admin-1", "admin-2", "admin-3"]);
    vi.mocked(setRecoveryKeyAdmins).mockResolvedValue({
      ownerId: "owner",
      userIds: ["admin-1", "admin-2", "admin-3", "admin-4"],
    });
    renderTab({ isOwner: true });

    await addPeople(user, ["admin-4"]);
    await confirmWith(user, "secret");

    expect(await screen.findByText("Name of admin-4")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Common:AddButton" })).toBeDisabled();
    expect(screen.getByTestId("organization_key_admins_limit")).toHaveTextContent(
      "Common:OrganizationKeyAdminsLimitReached",
    );
  });

  it("Several people chosen at once", async () => {
    const user = userEvent.setup();
    stored(["admin-1", "admin-2", "admin-3"]);
    renderTab({ isOwner: true });

    await addPeople(user, ["admin-4", "admin-5"]);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(setRecoveryKeyAdmins).not.toHaveBeenCalled();
    expect(screen.getByTestId("organization_key_admins_limit")).toBeInTheDocument();
  });

  it("Longer stored list", async () => {
    const ids = ["admin-1", "admin-2", "admin-3", "admin-4", "admin-5", "admin-6"];
    stored(ids);
    renderTab({ isOwner: true });

    await screen.findByText("Name of admin-6");
    expect(screen.getAllByTestId("organization_key_admin")).toHaveLength(6);
    expect(screen.getByRole("button", { name: "Common:AddButton" })).toBeDisabled();
    expect(screen.getAllByRole("button", { name: "Common:Remove" })).toHaveLength(6);
  });
});

describe("A recovery administrator disables the organization key: the actions of the tab", () => {
  it("Tab with an active key", async () => {
    renderTab({ isOwner: true });

    await screen.findByTestId("organization_key_admin");
    expect(
      Array.from(
        new Set(screen.getAllByRole("button").map((button) => button.textContent)),
      ).sort(),
    ).toEqual([
      "Common:AddButton",
      "Common:OrganizationKeyCheckSecret",
      "Common:OrganizationKeyDisable",
      "Common:OrganizationKeyReplace",
      "Common:Remove",
    ]);
  });
});
