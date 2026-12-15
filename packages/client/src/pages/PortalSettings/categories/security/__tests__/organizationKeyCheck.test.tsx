import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@docspace/shared/services/encryption/recovery-key", () => ({
  checkRecoverySecret: vi.fn(),
}));
vi.mock("@docspace/shared/dialogs/key-recovery", () => ({
  RecoveryPhraseInputModal: ({
    visible,
    onSubmit,
  }: {
    visible: boolean;
    onSubmit: (words: string) => void;
  }) =>
    visible ? (
      <button type="button" onClick={() => onSubmit("typed words")}>
        submit words
      </button>
    ) : null,
}));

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

afterEach(() => vi.restoreAllMocks());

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
});
