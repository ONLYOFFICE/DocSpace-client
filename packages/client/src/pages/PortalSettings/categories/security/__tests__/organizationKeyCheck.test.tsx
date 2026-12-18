import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@docspace/shared/services/encryption/recovery-key", () => ({
  checkRecoverySecret: vi.fn(),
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

import { checkRecoverySecret } from "@docspace/shared/services/encryption/recovery-key";

import { OrganizationKeyCheck } from "../organization-key/OrganizationKeyCheck";

const published = { id: "rk", publicKey: "pub" };

const checkWith = async (result: "match" | "otherKey") => {
  const user = userEvent.setup();
  vi.mocked(checkRecoverySecret).mockResolvedValue({
    result,
    keyId: "rk",
    fingerprint: "a1b2",
  });
  render(<OrganizationKeyCheck published={published} />);
  await user.click(
    screen.getByRole("button", { name: "Common:OrganizationKeyCheckSecret" }),
  );
  await user.click(screen.getByRole("button", { name: "submit words" }));
  return screen.findByRole("status");
};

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

  it("No request", async () => {
    const open = vi.spyOn(XMLHttpRequest.prototype, "open");
    const fetch = vi.spyOn(globalThis, "fetch");

    await checkWith("match");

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
    const view = render(<OrganizationKeyCheck published={published} />);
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
