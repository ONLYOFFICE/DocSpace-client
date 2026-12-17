import { render, screen } from "@testing-library/react";
import { Provider } from "mobx-react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  withTranslation: () => (Component: React.ComponentType<Record<string, unknown>>) => (props: object) => (
    <Component t={(key: string) => key} tReady {...props} />
  ),
}));
vi.mock("../access-portal", () => ({ default: () => <div>access portal</div> }));
vi.mock("../login-history", () => ({ default: () => null }));
vi.mock("../audit-trail", () => ({ default: () => null }));
vi.mock("../../../utils/usePluginSettingsTabs", () => ({
  usePluginSettingsTabs: () => ({ tabs: [], tabId: undefined, fallback: null }),
}));
vi.mock("../useSecurity", () => ({
  default: () => ({
    getAccessPortalData: vi.fn(),
    getLoginHistoryData: vi.fn(),
    getAuditTrailData: vi.fn(),
  }),
}));
vi.mock("../../../View", () => ({
  ViewComponent: () => <div data-testid="settings_view" />,
}));

import { Component as SecurityWrapper } from "../index";
import OrganizationKey from "../organization-key";
import { OrganizationKeyRoute } from "../organization-key/OrganizationKeyRoute";

type Portal = {
  standalone?: boolean;
  appOn?: boolean;
  isOwner?: boolean;
  recoveryKey?: boolean;
  settingsIsLoaded?: boolean;
  keyPending?: boolean;
  settingsError?: boolean;
};

const ensureLoaded = vi.fn();
const getFilesSettings = vi.fn();

const storesOf = ({
  standalone = true,
  appOn = true,
  isOwner = false,
  recoveryKey = false,
  settingsIsLoaded = true,
  keyPending = false,
  settingsError = false,
}: Portal) => ({
  settingsStore: {
    standalone,
    clearAbortControllerArr: vi.fn(),
    currentDeviceType: "desktop",
  },
  appsStore: {
    isLoaded: true,
    isLoadFailed: false,
    isPrivateRoomsSectionAvailable: appOn,
    ensureLoaded,
  },
  userStore: { user: { isOwner, isAdmin: true } },
  filesSettingsStore: {
    settingsIsLoaded,
    isErrorSettings: settingsError,
    isRecoveryKeyPending: keyPending,
    getFilesSettings,
    activeRecoveryKey: recoveryKey
      ? { id: "rk", publicKey: "pub", fingerprint: "a1b2c3d4" }
      : null,
  },
  tfaStore: {},
  setup: { resetIsInit: vi.fn() },
  clientLoadingStore: { showPortalSettingsLoader: false },
});

const renderSecurity = (portal: Portal) =>
  render(
    <Provider {...storesOf(portal)}>
      <MemoryRouter initialEntries={["/portal-settings/security/access-portal"]}>
        <SecurityWrapper />
      </MemoryRouter>
    </Provider>,
  );

const openTabAddress = (portal: Portal) =>
  render(
    <Provider {...storesOf(portal)}>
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

const tab = () => screen.queryByText("Common:OrganizationKeyTab");

beforeEach(() => {
  ensureLoaded.mockClear();
  getFilesSettings.mockClear();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

describe("Portal settings hold a tab for the organization key on a self-hosted portal", () => {
  it("Owner without a key", () => {
    renderSecurity({ isOwner: true });
    expect(tab()).toBeInTheDocument();

    render(
      <Provider {...storesOf({ isOwner: true })}>
        <OrganizationKey />
      </Provider>,
    );
    expect(
      screen.getByText("Common:OrganizationKeyDescription"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Common:OrganizationKeyCreate" }),
    ).toBeInTheDocument();
  });

  it("Owner with a key sees the fingerprint", () => {
    render(
      <Provider {...storesOf({ isOwner: true, recoveryKey: true })}>
        <OrganizationKey />
      </Provider>,
    );
    expect(screen.getByTestId("organization_key_fingerprint")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Common:OrganizationKeyCreate" }),
    ).toBeNull();
  });

  it("SaaS portal", () => {
    renderSecurity({ standalone: false, isOwner: true, recoveryKey: true });
    expect(tab()).toBeNull();

    openTabAddress({ standalone: false, isOwner: true, recoveryKey: true });
    expect(screen.getByTestId("access_portal_tab")).toBeInTheDocument();
    expect(screen.queryByTestId("settings_view")).toBeNull();
  });

  it("Private rooms application off", () => {
    renderSecurity({ appOn: false, isOwner: true });
    expect(tab()).toBeNull();
    renderSecurity({ appOn: false, recoveryKey: true });
    expect(tab()).toBeNull();
  });

  it("Administrator without a key", () => {
    openTabAddress({});
    expect(screen.getByTestId("access_portal_tab")).toBeInTheDocument();
    expect(ensureLoaded).not.toHaveBeenCalled();
  });

  it("Administrator with a key", () => {
    openTabAddress({ recoveryKey: true });
    expect(screen.getByTestId("settings_view")).toBeInTheDocument();
    expect(getFilesSettings).not.toHaveBeenCalled();
  });

  it("The tab address opened first loads the files settings before it decides", () => {
    openTabAddress({ recoveryKey: false, settingsIsLoaded: false });
    expect(getFilesSettings).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("access_portal_tab")).toBeNull();
    expect(screen.queryByTestId("settings_view")).toBeNull();

    openTabAddress({ keyPending: true });
    expect(screen.queryByTestId("access_portal_tab")).toBeNull();
    expect(screen.queryByTestId("settings_view")).toBeNull();
  });

  it("The files settings failed to load", () => {
    openTabAddress({ settingsIsLoaded: false, settingsError: true });
    expect(screen.getByTestId("access_portal_tab")).toBeInTheDocument();
  });
});

describe("Nothing changes on a portal without a recovery key", () => {
  it("Portal settings without a recovery key", () => {
    renderSecurity({});
    expect(screen.getAllByRole("tab").map((item) => item.textContent)).toEqual([
      "PortalAccess",
      "LoginHistoryTitle",
      "AuditTrailNav",
    ]);
    expect(ensureLoaded).not.toHaveBeenCalled();
  });
});
