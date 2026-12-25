import { act, render, screen } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { Provider } from "mobx-react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const frame = vi.hoisted(() => ({ oauth: false }));
// The menu's items as plain buttons, built as the menu opens; the help tooltips draw nothing.
vi.mock("@onlyoffice/apps-ui-kit/components/context-menu-button", () => ({
  ContextMenuButton: ({
    getData,
    testId,
    isDisabled,
  }: {
    getData: () => { key: string; label: string; dataTestId?: string; onClick?: () => void }[];
    testId?: string;
    isDisabled?: boolean;
  }) =>
    isDisabled ? null : (
      <div data-testid={testId}>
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
vi.mock("@docspace/shared/utils/oauthToken", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  isOAuthFrame: () => frame.oauth,
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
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
  isRecoveryAdmin?: boolean;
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
  isRecoveryAdmin,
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
    isRecoveryAdmin,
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
  frame.oauth = false;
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

  describe("The tab of the organization key leads to the administrator guide", () => {
    const GUIDE = "https://help.example.com/organization-key";
    const renderTab = (portal: Portal, organizationKeyHelpUrl?: string) => {
      const stores = storesOf(portal);
      render(
        <Provider {...stores} settingsStore={{ ...stores.settingsStore, organizationKeyHelpUrl }}>
          <OrganizationKey />
        </Provider>,
      );
    };
    const link = () => screen.queryByRole("link", { name: "Common:LearnMore" });

    it.each([
      ["Address configured", { recoveryKey: true }],
      ["Before the key is created", { isOwner: true }],
    ])("%s", (_name, portal) => {
      renderTab(portal, GUIDE);
      expect(link()).toHaveAttribute("href", GUIDE);
      expect(link()).toHaveAttribute("target", "_blank");
    });

    it("Address not configured", () => {
      renderTab({ isOwner: true, recoveryKey: true });
      expect(link()).toBeNull();
    });
  });

  describe("The tab says whose password confirms a change of the key", () => {
    it.each([
      ["Owner who signs in through SSO", { isOwner: true }, { isSSO: true }, true],
      ["Recovery administrator from LDAP", { recoveryKey: true, isRecoveryAdmin: true }, { isLDAP: true }, true],
      ["Account with a password", { isOwner: true, recoveryKey: true }, {}, false],
      ["Administrator who changes nothing", { recoveryKey: true }, { isSSO: true }, false],
    ])("%s", (_name, portal, account, told) => {
      const stores = storesOf(portal);
      render(
        <Provider {...stores} userStore={{ user: { ...stores.userStore.user, ...account } }}>
          <OrganizationKey />
        </Provider>,
      );

      expect(screen.queryAllByTestId("organization_key_no_password")).toHaveLength(told ? 1 : 0);
    });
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

  it("The date of the recovery key is shown with its fingerprint", () => {
    const stores = storesOf({ recoveryKey: true });
    const createdOn = "2026-12-01T10:00:00.0000000Z";
    const view = render(
      <Provider
        {...stores}
        filesSettingsStore={{ ...stores.filesSettingsStore, recoveryKey: { id: "rk", createdOn } }}
      >
        <OrganizationKey />
      </Provider>,
    );
    expect(screen.getByText("Common:KeyCreatedOn")).toBeInTheDocument();
    expect(screen.getByTestId("recovery_key_created_on")).toHaveTextContent("2026");
    view.unmount();

    // Server that names no date.
    render(
      <Provider {...stores}>
        <OrganizationKey />
      </Provider>,
    );
    expect(screen.getByTestId("organization_key_fingerprint")).toBeInTheDocument();
    expect(screen.queryByText("Common:KeyCreatedOn")).toBeNull();
    expect(screen.queryByTestId("recovery_key_created_on")).toBeNull();
  });

  describe("The tab of the organization key follows the look of the key screens", () => {
    it.each([
      ["Enabled key", { recoveryKey: true, isRecoveryAdmin: true }, true],
      ["Administrator outside the list", { recoveryKey: true }, false],
    ])("%s", (_name, portal, manages) => {
      render(
        <Provider {...storesOf(portal)}>
          <OrganizationKey />
        </Provider>,
      );

      expect(screen.getByTestId("organization_key_state")).toHaveTextContent("Common:Enabled");
      expect(screen.getByTestId("organization_key_card")).toContainElement(
        screen.getByTestId("organization_key_fingerprint"),
      );
      expect(screen.queryAllByTestId("organization_key_words_reminder")).toHaveLength(manages ? 1 : 0);
      expect(screen.queryAllByTestId("organization_key_danger")).toHaveLength(manages ? 1 : 0);
      if (manages) {
        expect(screen.getByTestId("organization_key_danger")).toContainElement(
          screen.getByTestId("organization_key_disable"),
        );
      }
    });

    it("Portal without a key", () => {
      render(
        <Provider {...storesOf({ isOwner: true })}>
          <OrganizationKey />
        </Provider>,
      );

      expect(screen.getByTestId("organization_key_create")).toBeInTheDocument();
      expect(screen.queryByTestId("organization_key_state")).toBeNull();
      expect(screen.queryByTestId("organization_key_card")).toBeNull();
      expect(screen.queryByTestId("organization_key_danger")).toBeNull();
    });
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

const recordRequests = () => {
  const open = vi.spyOn(XMLHttpRequest.prototype, "open");
  const fetch = vi.spyOn(globalThis, "fetch");
  return () => {
    const sent = open.mock.calls.length + fetch.mock.calls.length;
    open.mockRestore();
    fetch.mockRestore();
    return sent;
  };
};

describe("Portal settings hold a tab for the organization key on a self-hosted portal: recovery administrators", () => {
  it("Appointed administrator without a key", () => {
    renderSecurity({ isRecoveryAdmin: true });
    expect(tab()).toBeInTheDocument();

    openTabAddress({ isRecoveryAdmin: true });
    expect(screen.getByTestId("settings_view")).toBeInTheDocument();
  });

  it("The mark at the top of the settings shows the tab, and the admins event removes it", () => {
    const stores = storesOf({ isRecoveryAdmin: true });
    stores.filesSettingsStore = observable(stores.filesSettingsStore);
    render(
      <Provider {...stores}>
        <MemoryRouter initialEntries={["/portal-settings/security/access-portal"]}>
          <SecurityWrapper />
        </MemoryRouter>
      </Provider>,
    );
    expect(tab()).toBeInTheDocument();

    // The handler of s:change-recovery-key-admins reads the settings again.
    act(() => {
      runInAction(() => {
        stores.filesSettingsStore.isRecoveryAdmin = undefined;
      });
    });

    expect(tab()).toBeNull();
  });
});

describe("Nothing of the organization key is offered in an OAuth frame", () => {
  it("Tab in an OAuth frame", () => {
    frame.oauth = true;
    const sent = recordRequests();

    renderSecurity({ isOwner: true, recoveryKey: true, isRecoveryAdmin: true });
    expect(tab()).toBeNull();
    openTabAddress({ isOwner: true, recoveryKey: true });
    expect(screen.getByTestId("access_portal_tab")).toBeInTheDocument();

    expect(ensureLoaded).not.toHaveBeenCalled();
    expect(sent()).toBe(0);
  });

  it("Outside a frame", () => {
    renderSecurity({ isOwner: true });
    expect(tab()).toBeInTheDocument();
    openTabAddress({ isRecoveryAdmin: true });
    expect(screen.getByTestId("settings_view")).toBeInTheDocument();
  });
});

describe("Nothing changes on a portal without a recovery key: the list", () => {
  it("Nobody appointed", () => {
    const sent = recordRequests();

    renderSecurity({});
    openTabAddress({});

    expect(screen.getAllByRole("tab").map((item) => item.textContent)).toEqual([
      "PortalAccess",
      "LoginHistoryTitle",
      "AuditTrailNav",
    ]);
    expect(screen.getByTestId("access_portal_tab")).toBeInTheDocument();
    expect(ensureLoaded).not.toHaveBeenCalled();
    expect(getFilesSettings).not.toHaveBeenCalled();
    expect(sent()).toBe(0);
  });
});

const renderTab = (portal: Portal) =>
  render(
    <Provider {...storesOf(portal)}>
      <OrganizationKey />
    </Provider>,
  );
const buttonNames = () =>
  screen.queryAllByRole("button").map((button) => button.textContent);

describe("The organization key is created in three steps with the caller's password: who may", () => {
  it("Key created by a recovery administrator", () => {
    renderTab({ isRecoveryAdmin: true });

    expect(
      screen.getByRole("button", { name: "Common:OrganizationKeyCreate" }),
    ).toBeInTheDocument();
  });

  it("Administrator outside the list", () => {
    renderTab({});
    expect(
      screen.queryByRole("button", { name: "Common:OrganizationKeyCreate" }),
    ).toBeNull();
    expect(screen.getByText("Common:OrganizationKeyDescription")).toBeInTheDocument();
  });

  it("Administrator outside the list with a key", () => {
    renderTab({ recoveryKey: true });

    expect(screen.getByTestId("organization_key_fingerprint")).toBeInTheDocument();
    expect(buttonNames()).toEqual([]);
  });
});

describe("A key without wraps is replaced from the tab: who may", () => {
  it("Replaced", () => {
    const stores = storesOf({ recoveryKey: true });
    stores.filesSettingsStore = {
      ...stores.filesSettingsStore,
      recoveryKey: { id: "rk", state: "active", publicKey: "pub", isRecoveryAdmin: true },
    } as typeof stores.filesSettingsStore;
    render(
      <Provider {...stores}>
        <OrganizationKey />
      </Provider>,
    );

    expect(
      screen.getByRole("button", { name: "Common:OrganizationKeyReplace" }),
    ).toBeInTheDocument();
  });
});

describe("A recovery administrator disables the organization key: the actions of the tab", () => {
  it("Tab with an active key", () => {
    renderTab({ isOwner: true, recoveryKey: true });

    expect(buttonNames()).not.toContain("Common:OrganizationKeyCreate");
    for (const name of buttonNames()) {
      expect(name).toMatch(/OrganizationKey(CheckSecret|Replace|Disable|Admins)/);
    }
    expect(buttonNames()).toEqual(
      expect.arrayContaining([
        "Common:OrganizationKeyCheckSecret",
        "Common:OrganizationKeyReplace",
        "Common:OrganizationKeyDisable",
      ]),
    );
  });
});

describe("The tab says what a restored backup keeps", () => {
  const renderTab = (portal: Portal) =>
    render(
      <Provider {...storesOf(portal)}>
        <OrganizationKey />
      </Provider>,
    );

  it("Active key", () => {
    renderTab({ isRecoveryAdmin: true, recoveryKey: true });
    expect(screen.getByText("Common:OrganizationKeyBackupText")).toBeInTheDocument();
  });

  it("No key", () => {
    renderTab({ isRecoveryAdmin: true });
    expect(screen.queryByText("Common:OrganizationKeyBackupText")).not.toBeInTheDocument();
  });
});

describe("The tab reminds to check the words", () => {
  const storesWith = (recoveryKey: object) => {
    const stores = storesOf({ isOwner: true, recoveryKey: true });
    stores.filesSettingsStore = observable(
      { ...stores.filesSettingsStore, recoveryKey },
      {},
      { deep: false },
    ) as typeof stores.filesSettingsStore;
    return stores;
  };

  it("Checked elsewhere: the reminder is gone without a reload", () => {
    const key = { id: "rk", publicKey: "pub", state: "active", isRecoveryAdmin: true };
    const stores = storesWith(key);
    render(
      <Provider {...stores}>
        <OrganizationKey />
      </Provider>,
    );
    expect(screen.getByText("Common:OrganizationKeyWordsReminder")).toBeInTheDocument();

    act(() =>
      runInAction(() =>
        Object.assign(stores.filesSettingsStore, {
          recoveryKey: { ...key, phraseConfirmedOn: new Date().toISOString() },
        }),
      ),
    );
    expect(screen.queryByText("Common:OrganizationKeyWordsReminder")).toBeNull();
  });

  it("No key, and an administrator outside the list", () => {
    renderTab({ isOwner: true });
    renderTab({ recoveryKey: true });
    expect(screen.queryByText("Common:OrganizationKeyWordsReminder")).toBeNull();
  });
});
