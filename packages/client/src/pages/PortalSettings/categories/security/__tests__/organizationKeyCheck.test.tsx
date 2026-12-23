import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@docspace/shared/services/encryption/recovery-key", () => ({
  checkRecoverySecret: vi.fn(),
}));
vi.mock("@docspace/shared/api/client", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  request: vi.fn(),
}));
const realModal = vi.hoisted(() => ({ on: false }));
vi.mock("@docspace/shared/dialogs/key-recovery", async (io) => {
  const actual = (await io()) as typeof import("@docspace/shared/dialogs/key-recovery");
  return {
    RecoveryPhraseInputModal: (
      props: ComponentProps<typeof actual.RecoveryPhraseInputModal>,
    ) =>
      realModal.on ? (
        <actual.RecoveryPhraseInputModal {...props} />
      ) : props.visible ? (
        <button type="button" onClick={() => props.onSubmit("typed words")}>
          submit words
        </button>
      ) : null,
  };
});

import { request } from "@docspace/shared/api/client";
import { checkRecoverySecret } from "@docspace/shared/services/encryption/recovery-key";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { OrganizationKeyCheck } from "../organization-key/OrganizationKeyCheck";

const published = { id: "rk", publicKey: "pub" };

const CHECKED_ON = "2026-12-22T10:00:00.0000000Z";
const onChecked = vi.fn();
const daysAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000 + 60_000).toISOString();
const renderCheck = (phraseConfirmedOn?: string) =>
  render(
    <OrganizationKeyCheck
      published={published}
      phraseConfirmedOn={phraseConfirmedOn}
      onChecked={onChecked}
    />,
  );
const reminder = () => screen.queryByText("Common:OrganizationKeyWordsReminder");

const checkWith = async (result: "match" | "otherKey" | "invalidWords") => {
  const user = userEvent.setup();
  vi.mocked(checkRecoverySecret).mockResolvedValue(
    result === "invalidWords" ? { result } : { result, keyId: "rk", fingerprint: "a1b2" },
  );
  renderCheck();
  await user.click(
    screen.getByRole("button", { name: "Common:OrganizationKeyCheckSecret" }),
  );
  await user.click(screen.getByRole("button", { name: "submit words" }));
  return screen.findByRole("status");
};

beforeEach(() => {
  vi.mocked(request).mockResolvedValue({ id: "rk", phraseConfirmedOn: CHECKED_ON });
});

afterEach(() => {
  realModal.on = false;
  vi.restoreAllMocks();
});

describe("The secret can be checked in the tab", () => {
  it("Words of the key", async () => {
    expect(await checkWith("match")).toHaveTextContent(
      "Common:OrganizationKeyCheckMatch",
    );
    expect(checkRecoverySecret).toHaveBeenCalledWith("typed words", published);
  });

  it("Words of another key", async () => {
    expect(await checkWith("otherKey")).toHaveTextContent(
      "Common:OrganizationKeyCheckOtherKey",
    );
  });

  it("Words not checked", async () => {
    const user = userEvent.setup();
    const failure = new Error("OperationError");
    const shown = vi.spyOn(toastr, "error").mockImplementation(() => undefined as never);
    vi.mocked(checkRecoverySecret).mockRejectedValue(failure);
    renderCheck();
    await user.click(screen.getByRole("button", { name: "Common:OrganizationKeyCheckSecret" }));
    await user.click(screen.getByRole("button", { name: "submit words" }));

    await waitFor(() => expect(shown).toHaveBeenCalledWith(failure));
    expect(screen.queryByRole("status")).toBeNull();
    expect(request).not.toHaveBeenCalled();
  });

  it("Request after a match", async () => {
    await checkWith("match");

    expect(vi.mocked(request).mock.calls).toEqual([
      [{ method: "put", url: "privacyroom/recoveryKey/phraseConfirmed", data: { id: "rk" } }],
    ]);
  });

  it.each(["otherKey", "invalidWords"] as const)("No request: %s", async (result) => {
    const open = vi.spyOn(XMLHttpRequest.prototype, "open");
    const fetch = vi.spyOn(globalThis, "fetch");

    await checkWith(result);

    expect(request).not.toHaveBeenCalled();
    expect(onChecked).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("Words after the check", async () => {
    realModal.on = true;
    const words = `${"abandon ".repeat(23)}art`;
    const user = userEvent.setup();
    vi.mocked(checkRecoverySecret).mockResolvedValue({
      result: "match",
      keyId: "rk",
      fingerprint: "a1b2",
    });
    const view = renderCheck();
    await user.click(
      screen.getByRole("button", { name: "Common:OrganizationKeyCheckSecret" }),
    );
    await user.click(screen.getByRole("textbox"));
    await user.paste(words);
    await user.keyboard("{Enter}");

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(
      "Common:OrganizationKeyCheckMatch",
    ), { timeout: 10000 });
    expect(checkRecoverySecret).toHaveBeenCalledWith(words, published);
    for (const field of Array.from(view.container.ownerDocument.querySelectorAll("textarea, input"))) {
      expect((field as HTMLInputElement).value).not.toContain("abandon");
    }
    expect(view.container.ownerDocument.body.innerHTML).not.toContain("abandon");
  });
});

describe("The tab reminds to check the words", () => {
  it("Never checked", () => {
    renderCheck();
    expect(reminder()).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Common:OrganizationKeyCheckSecret" }),
    ).toBeInTheDocument();
  });

  it("Half a year later", () => {
    const { unmount } = renderCheck(daysAgo(181));
    expect(reminder()).toBeInTheDocument();
    unmount();
    renderCheck(daysAgo(180));
    expect(reminder()).toBeNull();
  });

  it("Checked", async () => {
    await checkWith("match");
    await waitFor(() => expect(onChecked).toHaveBeenCalledWith(CHECKED_ON));
  });

  it("Time not stored", async () => {
    vi.mocked(request).mockRejectedValue(new Error("gone"));
    expect(await checkWith("match")).toHaveTextContent("Common:OrganizationKeyCheckMatch");
    expect(onChecked).not.toHaveBeenCalled();
    expect(reminder()).toBeInTheDocument();
  });
});
