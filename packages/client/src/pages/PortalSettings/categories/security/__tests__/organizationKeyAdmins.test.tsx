import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@docspace/shared/api/privacy", () => ({
  getRecoveryKeyAdmins: vi.fn(),
  setRecoveryKeyAdmins: vi.fn(),
}));
vi.mock("@docspace/shared/api/people", () => ({
  getUserById: vi.fn(async (id: string) => ({ id, displayName: `Name of ${id}` })),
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
vi.mock("@onlyoffice/apps-ui-kit/selectors/People", () => ({
  default: ({ onSubmit }: { onSubmit: (items: { id: string }[]) => void }) => (
    <button type="button" onClick={() => onSubmit([{ id: "admin-2" }])}>
      pick admin-2
    </button>
  ),
}));

import {
  getRecoveryKeyAdmins,
  setRecoveryKeyAdmins,
} from "@docspace/shared/api/privacy";

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import OrganizationKey from "../organization-key";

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
      filesSettingsStore={{
        recoveryKey: recoveryKey ? { isRecoveryAdmin } : undefined,
        activeRecoveryKey: recoveryKey
          ? { id: "rk", publicKey: "pub", fingerprint: "a1b2c3d4" }
          : null,
      }}
    >
      <OrganizationKey />
    </Provider>,
  );

beforeEach(() => {
  vi.mocked(getRecoveryKeyAdmins).mockResolvedValue({
    ownerId: "owner",
    userIds: ["admin-1"],
  });
});

describe("The tab shows the fingerprint and the recovery administrators", () => {
  it("Owner adds an administrator", async () => {
    const user = userEvent.setup();
    vi.mocked(setRecoveryKeyAdmins).mockResolvedValue({
      ownerId: "owner",
      userIds: ["admin-1", "admin-2"],
    });
    renderTab({ isOwner: true });

    await user.click(await screen.findByRole("button", { name: "Common:AddButton" }));
    await user.click(screen.getByRole("button", { name: "pick admin-2" }));

    expect(setRecoveryKeyAdmins).toHaveBeenCalledWith(["admin-1", "admin-2"]);
    expect(await screen.findByText("Name of admin-2")).toBeInTheDocument();
  });

  it("Owner cannot be removed", async () => {
    renderTab({ isOwner: true });

    const owner = await screen.findByTestId("organization_key_admin_owner");
    await waitFor(() => expect(owner).toHaveTextContent("Name of owner"));
    expect(owner).toHaveTextContent("Common:OrganizationKeyAdminsOwner");
    expect(within(owner).queryByRole("button")).toBeNull();
    expect(
      within(screen.getByTestId("organization_key_admin")).getByRole("button", {
        name: "Common:Remove",
      }),
    ).toBeInTheDocument();
  });

  it("Recovery administrator", async () => {
    renderTab({ isOwner: false, isRecoveryAdmin: true });

    const list = await screen.findByTestId("organization_key_admins");
    expect(screen.getByTestId("organization_key_fingerprint")).toBeInTheDocument();
    expect(within(list).queryByRole("button")).toBeNull();
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Common:OrganizationKeyCheckSecret", "Common:OrganizationKeyReplace",
    ]);
  });

  it("Administrator outside the list", () => {
    renderTab({ isOwner: false });

    expect(screen.getByTestId("organization_key_fingerprint")).toBeInTheDocument();
    expect(screen.queryByTestId("organization_key_admins")).toBeNull();
    expect(getRecoveryKeyAdmins).not.toHaveBeenCalled();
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

  it("Before a key exists", () => {
    renderTab({ isOwner: true, recoveryKey: false });

    expect(screen.queryByTestId("organization_key_admins")).toBeNull();
    expect(getRecoveryKeyAdmins).not.toHaveBeenCalled();
  });
});

describe("The tab offers no way to switch the key off", () => {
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
      "Common:OrganizationKeyReplace",
      "Common:Remove",
    ]);
  });
});
