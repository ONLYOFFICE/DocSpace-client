import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "mobx-react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const socket = vi.hoisted(() => ({
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  socketSubscribers: new Set<string>(),
}));
vi.mock("@onlyoffice/apps-ui-kit/utils/socket", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  default: socket,
}));
vi.mock("SRC_DIR/i18n", () => ({ default: { t: (key: string) => key } }));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock("@onlyoffice/apps-ui-kit/components/portal", () => ({
  Portal: ({ element }: { element: React.ReactNode }) => element,
}));
vi.mock("@onlyoffice/apps-ui-kit/components/help-button", () => ({ HelpButton: () => null }));
const portal = vi.hoisted(() => ({ settings: {} as object }));
vi.mock("@docspace/shared/api", () => ({
  default: { files: { getSettingsFiles: vi.fn(async () => portal.settings) } },
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  getRecoveryKeyCoverage: vi.fn(async () => ({
    totalFiles: 0,
    uncoveredFiles: 0,
    uncheckedFiles: 0,
    rooms: [],
  })),
  getRecoveryKeyAdmins: vi.fn(async () => ({ ownerId: "owner", userIds: [] })),
  getRecoveryKeyRooms: vi.fn(async () => ({ total: 0, hasMore: false, rooms: [] })),
  getFormerRecoveryKeyUsers: vi.fn(async () => ({ users: [], hasMore: false })),
}));
vi.mock("@docspace/shared/api/people", () => ({
  getUserById: vi.fn(async (id: string) => ({ id, displayName: `Name of ${id}` })),
}));
// The page of the section around the tab.
vi.mock("../../../../View", async () => {
  const { default: OrganizationKey } = await import("../index");
  return { ViewComponent: OrganizationKey };
});

import type { TFilesSettings, TRecoveryKey } from "@docspace/shared/api/files/types";
import { getPublicKeyFingerprint } from "@docspace/shared/services/encryption/identity";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import FilesSettingsStore from "SRC_DIR/store/FilesSettingsStore";

import { OrganizationKeyRoute } from "../OrganizationKeyRoute";

const KEY: TRecoveryKey = {
  id: "3f6e2b1a-8c4d-4e5f-9a7b-1c2d3e4f5a6b",
  publicKey: "q83vEjRWeJCrze8SNFZ4kKvN7xI0VniQq83vEjRWeJA=",
  state: "active",
};
const OTHER_KEY: TRecoveryKey = {
  id: "5b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e",
  publicKey: "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=",
  state: "active",
};
const settingsWith = (recoveryKey?: TRecoveryKey) => ({ recoveryKey }) as TFilesSettings;

const openTab = async (recoveryKey?: TRecoveryKey, isOwner = true) => {
  const none = {} as never;
  const store = new FilesSettingsStore(none, none, none, none, none, none);
  store.setFilesSettings(settingsWith(recoveryKey));
  store.setIsLoaded(true);
  render(
    <Provider
      settingsStore={{ standalone: true, hashSettings: { salt: "s", size: 256, iterations: 1 } }}
      appsStore={{
        isLoaded: true,
        isLoadFailed: false,
        isPrivateRoomsSectionAvailable: true,
        ensureLoaded: vi.fn(),
      }}
      userStore={{ user: { id: isOwner ? "owner" : "admin", isOwner, isAdmin: true } }}
      filesSettingsStore={store}
    >
      <MemoryRouter initialEntries={["/tab"]}>
        <Routes>
          <Route path="/tab" element={<OrganizationKeyRoute />} />
          <Route path="*" element={<div data-testid="first_tab" />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return screen.findByTestId("organization_key_tab");
};

/** Another administrator changed the key: the portal announces it. */
const announce = (key: TRecoveryKey) =>
  act(async () => {
    portal.settings = settingsWith(key);
    const listener = socket.on.mock.calls.find(([name]) => name === "s:change-recovery-key")?.[1];
    listener({ id: key.id, state: key.state });
  });
const expectFingerprint = async (key: TRecoveryKey) => {
  const fingerprint = await getPublicKeyFingerprint(key.publicKey);
  await waitFor(() =>
    expect(
      screen.getByTestId("organization_key_fingerprint").textContent?.replace(/[^0-9a-f]/gi, ""),
    ).toBe(fingerprint.replace(/[^0-9a-f]/gi, "")),
  );
};

beforeEach(() => vi.clearAllMocks());

describe("The tab of the organization key stays open while the key changes elsewhere", () => {
  it("Panel of the creation open", async () => {
    const tab = await openTab();
    await userEvent.click(await screen.findByTestId("organization_key_create"));
    const words = await screen.findByTestId("organization_key_words");
    await waitFor(() => expect(within(words).getAllByRole("listitem")).toHaveLength(24));

    await announce(OTHER_KEY);

    await waitFor(() =>
      expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyCreatedByOther"),
    );
    expect(toastr.error).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("organization_key_words")).toBeNull();
    await expectFingerprint(OTHER_KEY);
    expect(tab).toBeInTheDocument();
  });

  it("Panel of the change open", async () => {
    const tab = await openTab(KEY);
    portal.settings = settingsWith(KEY);
    await userEvent.click(await screen.findByTestId("organization_key_replace"));
    await screen.findByTestId("organization_key_reason");

    await announce({
      ...OTHER_KEY,
      formerKey: { id: KEY.id, publicKey: KEY.publicKey },
      formerKeys: [{ id: KEY.id, phraseMayBeKnown: false }],
    } as TRecoveryKey);

    await waitFor(() =>
      expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyStateChanged"),
    );
    expect(toastr.error).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("organization_key_reason")).toBeNull();
    await expectFingerprint(OTHER_KEY);
    expect(tab).toBeInTheDocument();
  });

  it("Administrator outside the list with the tab open", async () => {
    const tab = await openTab(KEY, false);

    await announce(OTHER_KEY);

    await expectFingerprint(OTHER_KEY);
    expect(tab).toBeInTheDocument();
    expect(screen.queryByTestId("first_tab")).toBeNull();
  });

  it("Administrator outside the list, no active key left", async () => {
    await openTab(KEY, false);
    await announce({ ...KEY, state: "disabled" });

    expect(await screen.findByTestId("first_tab")).toBeInTheDocument();
    expect(screen.queryByTestId("organization_key_tab")).toBeNull();
  });
});
