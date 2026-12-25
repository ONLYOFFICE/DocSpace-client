import { render, screen } from "@testing-library/react";
import { Provider } from "mobx-react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({
  requests: [] as string[],
  userFails: false,
}));
vi.mock("react-i18next", () => {
  const t = (key: string, values?: object) =>
    values ? `${key} ${Object.values(values).join(" | ")}` : key;
  const i18n = { language: "en" };
  return { useTranslation: () => ({ t, i18n }) };
});
vi.mock("@onlyoffice/apps-ui-kit/utils/date/getCorrectDate", () => ({
  getCorrectDate: (_locale: string, date: string) => date.slice(0, 10),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/help-button", () => ({ HelpButton: () => null }));
vi.mock("@docspace/shared/api/client", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  request: vi.fn(async ({ url }: { url: string }) => {
    env.requests.push(url);
    if (url.includes("admins")) return { ownerId: "owner", userIds: ["admin"] };
    if (env.userFails) throw new Error("gone");
    return { id: "admin", displayName: "Ann &amp; Co" };
  }),
}));
vi.mock("../../../../View", () => ({
  ViewComponent: () => <div data-testid="settings_view" />,
}));

import OrganizationKey from "..";
import { OrganizationKeyRoute } from "../OrganizationKeyRoute";

const DAY = 24 * 60 * 60 * 1000;
const DISABLED_ON = "2026-12-20T10:00:00.0000000Z";
const inDays = (days: number) => new Date(Date.now() + days * DAY).toISOString();

const storesOf = (role: "owner" | "recovery" | "admin", deletesOn = inDays(5)) => ({
  settingsStore: { standalone: true },
  appsStore: {
    isLoaded: true,
    isLoadFailed: false,
    isPrivateRoomsSectionAvailable: true,
    ensureLoaded: vi.fn(),
  },
  userStore: { user: { id: role, isOwner: role === "owner", isAdmin: true } },
  filesSettingsStore: {
    settingsIsLoaded: true,
    isErrorSettings: false,
    isRecoveryKeyPending: false,
    activeRecoveryKey: null,
    disabledRecoveryKey: { id: "rk", publicKey: "pub", fingerprint: "a1b2c3d4" },
    recoveryKey: {
      id: "rk",
      publicKey: "pub",
      state: "disabled",
      ...(role === "admin"
        ? {}
        : { isRecoveryAdmin: true, disabledBy: "admin", disabledOn: DISABLED_ON, deletesOn }),
    },
  },
});

const renderTab = (stores: ReturnType<typeof storesOf>) =>
  render(
    <Provider {...stores}>
      <OrganizationKey />
    </Provider>,
  );

const openAddress = (role: "owner" | "recovery" | "admin") =>
  render(
    <Provider {...storesOf(role)}>
      <MemoryRouter initialEntries={["/portal-settings/security/organization-key"]}>
        <Routes>
          <Route
            path="/portal-settings/security/organization-key"
            element={<OrganizationKeyRoute />}
          />
          <Route
            path="/portal-settings/security/access-portal"
            element={<div data-testid="access_portal_tab" />}
          />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

beforeEach(() => {
  env.requests = [];
  env.userFails = false;
});

describe("The tab shows a disabled organization key and what can be done with it", () => {
  it("Portal owner", async () => {
    const stores = storesOf("owner");
    renderTab(stores);

    expect(screen.getByText("Common:OrganizationKeyDisabledTitle")).toBeInTheDocument();
    expect(screen.getByTestId("organization_key_state")).toHaveTextContent("Common:Disabled");
    expect(screen.queryByTestId("organization_key_danger")).toBeNull();
    expect(
      await screen.findByText(
        `Common:OrganizationKeyDisabledText Ann & Co | 2026-12-20 | ${stores.filesSettingsStore.recoveryKey.deletesOn!.slice(0, 10)}`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId("organization_key_fingerprint")).toBeInTheDocument();
    expect(screen.queryByText("Common:OrganizationKeyDisabledOwnerDecides")).toBeNull();
    expect(screen.queryByTestId("organization_key_create")).toBeNull();
    expect(screen.queryByTestId("organization_key_replace")).toBeNull();
  });

  it("Recovery administrator", async () => {
    renderTab(storesOf("recovery"));

    expect(await screen.findByText(/^Common:OrganizationKeyDisabledText Ann/)).toBeInTheDocument();
    expect(screen.getByText("Common:OrganizationKeyDisabledOwnerDecides")).toBeInTheDocument();
    expect(screen.queryByTestId("organization_key_create")).toBeNull();
    expect(screen.queryByTestId("organization_key_replace")).toBeNull();
  });

  it("Administrator outside the list", () => {
    openAddress("admin");
    expect(screen.getByTestId("access_portal_tab")).toBeInTheDocument();
    expect(screen.queryByTestId("settings_view")).toBeNull();
  });

  it("The tab of a disabled key is open to the owner and recovery administrators", () => {
    const { unmount } = openAddress("owner");
    expect(screen.getByTestId("settings_view")).toBeInTheDocument();
    unmount();
    openAddress("recovery");
    expect(screen.getByTestId("settings_view")).toBeInTheDocument();
  });

  it("The person who disabled the key cannot be read", async () => {
    env.userFails = true;
    renderTab(storesOf("owner"));
    expect(
      await screen.findByText(/^Common:OrganizationKeyDisabledText Common:Unknown \| 2026-12-20/),
    ).toBeInTheDocument();
  });

  it("Being deleted", async () => {
    renderTab(storesOf("owner", inDays(-1)));

    expect(screen.getByText("Common:OrganizationKeyBeingDeleted")).toBeInTheDocument();
    await screen.findByTestId("organization_key_admins");
    expect(screen.queryByText(/OrganizationKeyDisabledText/)).toBeNull();
    expect(screen.queryByTestId("organization_key_create")).toBeNull();
  });

  it("Rooms, coverage and check", async () => {
    renderTab(storesOf("owner"));
    await screen.findByTestId("organization_key_admins");

    expect(screen.queryByTestId("organization_key_check_secret")).toBeNull();
    expect(screen.queryByTestId("organization_key_rooms")).toBeNull();
    expect(
      env.requests.filter((url) => !/^\/?(people\/|privacyroom\/recoveryKey\/admins)/.test(url)),
    ).toEqual([]);
    expect(screen.queryByTestId("organization_key_admins_before_key")).toBeNull();
  });
});
