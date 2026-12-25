import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { observable, runInAction } from "mobx";
import { Provider } from "mobx-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Sent = { method: string; url: string; data?: unknown };
const env = vi.hoisted(() => ({
  sent: [] as { method: string; url: string; data?: unknown }[],
  answer: (async () => ({})) as () => Promise<unknown>,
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
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));
vi.mock("@docspace/shared/utils/common", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  createPasswordHash: (password: string) => `hash of ${password}`,
}));
vi.mock("../OrganizationKeyRooms", () => ({ OrganizationKeyRooms: () => null }));
vi.mock("../OrganizationKeyAdmins", () => ({ OrganizationKeyAdmins: () => null }));
vi.mock("@docspace/shared/api/client", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  request: vi.fn(async (options: Sent) => {
    if (!options.url.includes("recoveryKey")) return { displayName: "Ann" };
    env.sent.push({ method: options.method, url: options.url, data: options.data });
    return env.answer();
  }),
}));

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import OrganizationKey from "..";

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(Date.now() + days * DAY).toISOString();
const HELD = { id: "rk", publicKey: "pub", fingerprint: "a1b2c3d4" };
const ACTIVE = {
  activeRecoveryKey: HELD as typeof HELD | null,
  disabledRecoveryKey: null as typeof HELD | null,
  recoveryKey: { id: "rk", publicKey: "pub", state: "active", isRecoveryAdmin: true } as
    | Record<string, unknown>
    | undefined,
};
const DISABLED: typeof ACTIVE = {
  activeRecoveryKey: null,
  disabledRecoveryKey: HELD,
  recoveryKey: {
    id: "rk",
    publicKey: "pub",
    state: "disabled",
    isRecoveryAdmin: true,
    disabledBy: "admin",
    disabledOn: inDays(-1),
    deletesOn: inDays(6),
  },
};
const NO_KEY: typeof ACTIVE = {
  activeRecoveryKey: null,
  disabledRecoveryKey: null,
  recoveryKey: undefined,
};

/** The tab over settings that hold `now`; reading them again gives `next`. */
const renderTab = (now: typeof ACTIVE, next = now, isOwner = true) => {
  const filesSettingsStore = observable(
    { ...now, isRecoveryAdmin: true, refreshRecoveryKey: vi.fn(async () => {}) },
    { refreshRecoveryKey: false },
    { deep: false },
  );
  filesSettingsStore.refreshRecoveryKey.mockImplementation(async () => {
    runInAction(() => Object.assign(filesSettingsStore, next));
  });
  render(
    <Provider
      settingsStore={{ hashSettings: {} }}
      userStore={{ user: { id: "me", isOwner, isAdmin: true } }}
      filesSettingsStore={filesSettingsStore}
    >
      <OrganizationKey />
    </Provider>,
  );
  return filesSettingsStore.refreshRecoveryKey;
};

const refusal = (status: number, type?: string) => async () => {
  throw Object.assign(new Error(`answer ${status}`), {
    response: { status, data: { error: { type } } },
  });
};
const button = (name: string) => screen.queryByRole("button", { name: `Common:${name}` });

const ACTIONS = {
  disable: { open: "organization_key_disable", now: ACTIVE, method: "put", url: "privacyroom/recoveryKey/disable" },
  enable: { open: "organization_key_enable", now: DISABLED, method: "put", url: "privacyroom/recoveryKey/enable" },
  delete: { open: "organization_key_delete", now: DISABLED, method: "delete", url: "privacyroom/recoveryKey" },
};
type Action = keyof typeof ACTIONS;
const dialog = () => screen.queryByTestId("organization_key_state_dialog");

const confirm = async (action: Action) => {
  const user = userEvent.setup();
  await user.click(screen.getByTestId(ACTIONS[action].open));
  await user.type(screen.getByLabelText("Common:Password"), "secret");
  await user.click(screen.getByTestId("organization_key_state_confirm"));
  return user;
};

beforeEach(() => {
  env.sent = [];
  env.answer = async () => ({});
});

describe("A recovery administrator disables the organization key", () => {
  it.each([true, false])("Disabled (owner: %s)", async (isOwner) => {
    renderTab(ACTIVE, DISABLED, isOwner);
    await confirm("disable");

    await waitFor(() => expect(dialog()).toBeNull());
    expect(env.sent).toEqual([
      {
        method: "put",
        url: "privacyroom/recoveryKey/disable",
        data: { id: "rk", passwordHash: "hash of secret" },
      },
    ]);
    expect(screen.getByTestId("organization_key_disabled")).toBeInTheDocument();
    expect(button("OrganizationKeyDisable")).toBeNull();
  });

  it.each([
    ["not named", undefined, 7],
    ["7 days", 7 * 24 * 60 * 60, 7],
    ["30 days", 30 * 24 * 60 * 60, 30],
  ])("Delay of the server: %s", async (_name, deletionDelay, days) => {
    renderTab({ ...ACTIVE, recoveryKey: { ...ACTIVE.recoveryKey, deletionDelay } });
    await userEvent.click(screen.getByTestId("organization_key_disable"));
    expect(
      screen.getByText(`Common:OrganizationKeyDisableText ${inDays(days).slice(0, 10)}`),
    ).toBeInTheDocument();
  });

  it("Dialog opened", async () => {
    renderTab(ACTIVE);
    await userEvent.click(screen.getByTestId("organization_key_disable"));

    const limits = within(dialog()!).getByText("Common:OrganizationKeyDisableLimits");
    const password = screen.getByLabelText("Common:Password");
    expect(limits.compareDocumentPosition(password)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("Other dialogs of the key", async () => {
    renderTab(DISABLED);
    await userEvent.click(screen.getByTestId("organization_key_enable"));

    expect(dialog()).toBeInTheDocument();
    expect(screen.queryByText("Common:OrganizationKeyDisableLimits")).toBeNull();
  });

  it("Not offered while the key is disabled", () => {
    renderTab(DISABLED);
    expect(button("OrganizationKeyDisable")).toBeNull();
  });
});

describe("The portal owner enables or deletes a disabled key", () => {
  it("Enabled", async () => {
    renderTab(DISABLED, ACTIVE);
    await confirm("enable");

    await waitFor(() => expect(dialog()).toBeNull());
    expect(env.sent).toEqual([
      {
        method: "put",
        url: "privacyroom/recoveryKey/enable",
        data: { id: "rk", passwordHash: "hash of secret" },
      },
    ]);
    expect(screen.queryByTestId("organization_key_disabled")).toBeNull();
    expect(screen.getByTestId("organization_key_fingerprint")).toBeInTheDocument();
  });

  it("Deleted at once", async () => {
    let finish = () => {};
    env.answer = () => new Promise<void>((resolve) => (finish = resolve));
    const refresh = renderTab(DISABLED, NO_KEY);
    await confirm("delete");

    expect(env.sent).toEqual([
      {
        method: "delete",
        url: "privacyroom/recoveryKey",
        data: { id: "rk", passwordHash: "hash of secret" },
      },
    ]);
    expect(dialog()).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
    await act(async () => finish());

    await waitFor(() => expect(dialog()).toBeNull());
    expect(button("OrganizationKeyCreate")).toBeInTheDocument();
  });

  it("Deletion broken off", async () => {
    env.answer = async () => {
      throw new Error("Network Error");
    };
    const late = {
      ...DISABLED,
      recoveryKey: { ...DISABLED.recoveryKey, deletesOn: inDays(-1) },
    };
    const refresh = renderTab(DISABLED, late);
    await confirm("delete");

    await waitFor(() => expect(dialog()).toBeNull());
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Common:OrganizationKeyBeingDeleted")).toBeInTheDocument();
  });

  it("Too late to enable", async () => {
    env.answer = refusal(409);
    renderTab(DISABLED);
    await confirm("enable");

    await waitFor(() => expect(dialog()).toBeNull());
    expect(screen.getByText("Common:OrganizationKeyBeingDeleted")).toBeInTheDocument();
    expect(button("OrganizationKeyEnable")).toBeNull();
    expect(button("OrganizationKeyDeleteNow")).toBeNull();
    expect(toastr.error).not.toHaveBeenCalled();
  });

  it("Recovery administrator", () => {
    renderTab(DISABLED, DISABLED, false);
    expect(button("OrganizationKeyEnable")).toBeNull();
    expect(button("OrganizationKeyDeleteNow")).toBeNull();
  });

  it("Being deleted", () => {
    renderTab({ ...DISABLED, recoveryKey: { ...DISABLED.recoveryKey, deletesOn: inDays(-1) } });
    expect(button("OrganizationKeyEnable")).toBeNull();
    expect(button("OrganizationKeyDeleteNow")).toBeNull();
  });
});

describe.each(["disable", "enable", "delete"] as Action[])("Refusals of the dialog: %s", (action) => {
  const { now, open } = ACTIONS[action];

  it.each([
    ["RecoveryKeyPasswordRefusedException", "Common:OrganizationKeyPasswordRefused"],
    ["RecoveryKeyPasswordBlockedException", "Common:OrganizationKeyPasswordBlocked"],
  ])("Wrong password, and blocked attempts: %s", async (type, text) => {
    env.answer = refusal(403, `ASC.Files.Core.Helpers.${type}`);
    const refresh = renderTab(now);
    await confirm(action);

    expect(await screen.findByText(text, { ignore: "[role=status]" })).toBeInTheDocument();
    expect(dialog()).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("Key changed meanwhile", async () => {
    env.answer = refusal(409);
    const other = { ...HELD, id: "other" };
    const refresh = renderTab(now, {
      activeRecoveryKey: other,
      disabledRecoveryKey: null,
      recoveryKey: { ...ACTIVE.recoveryKey, id: "other" },
    });
    await confirm(action);

    await waitFor(() => expect(dialog()).toBeNull());
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(toastr.error).toHaveBeenCalledWith("Common:OrganizationKeyStateChanged");
  });

  it("Not confirmed", async () => {
    renderTab(now);
    const user = userEvent.setup();
    await user.click(screen.getByTestId(open));
    await user.click(screen.getByTestId("organization_key_state_cancel"));

    expect(dialog()).toBeNull();
    expect(env.sent).toEqual([]);
  });
});
