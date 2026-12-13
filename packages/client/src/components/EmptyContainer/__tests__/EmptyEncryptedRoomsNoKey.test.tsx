import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { HasRecoveryKeyContext } from "@docspace/shared/context/recovery-key";

const mocks = vi.hoisted(() => ({
  generate: { request: vi.fn(), isPending: false, modals: null },
}));

vi.mock("@docspace/shared/dialogs/key-generation", () => ({
  useGenerateKeyFlow: () => mocks.generate,
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  getEncryptionKeys: vi.fn(async () => []),
}));

import EmptyEncryptedRoomsNoKey, {
  showsNoKeyEmptyState,
} from "../EmptyEncryptedRoomsNoKey";

const KEY = { id: "k", publicKey: "pub", privateKeyEnc: "enc" } as never;
const shown = (over: Partial<Parameters<typeof showsNoKeyEmptyState>[0]>) =>
  showsNoKeyEmptyState({
    isPrivateRoomsRoot: true,
    isRootEmptyPage: true,
    encryptionKeys: [],
    isGuest: false,
    ...over,
  });

describe("An empty section invites a user without a key to create one", () => {
  it("User without a key and without rooms", async () => {
    render(<EmptyEncryptedRoomsNoKey userId="user-1" />);

    expect(
      screen.getByText("Common:EncryptedRoomsNoKeyTitle"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Common:EncryptedRoomsNoKeyDescription/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Common:EncryptedRoomsNoKeyStart/),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("link")).toBeNull();

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Common:KeySetupTitle" }));
    expect(mocks.generate.request).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["User without a key", {}, true],
    ["User with a key", { encryptionKeys: [KEY] }, false],
    ["Guest", { isGuest: true }, false],
    ["Key list not known", { encryptionKeys: null }, false],
    ["Key list not loaded", { encryptionKeys: undefined }, false],
    ["Folder of a room", { isRootEmptyPage: false }, false],
    ["Rooms section", { isPrivateRoomsRoot: false }, false],
  ])("%s", (_name, over, expected) => {
    expect(shown(over)).toBe(expected);
  });
});

describe("Texts about who can open the files have a wording for a portal with a recovery key: the section for a user without a key", () => {
  const renderView = (hasRecoveryKey: boolean) =>
    render(
      <HasRecoveryKeyContext.Provider value={hasRecoveryKey}>
        <EmptyEncryptedRoomsNoKey userId="user-1" />
      </HasRecoveryKeyContext.Provider>,
    );

  it("Without a recovery key the text is the former one", () => {
    renderView(false);

    expect(
      screen.getByText(/Common:EncryptedRoomsNoKeyDescription$/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/WithRecoveryKey/)).toBeNull();
  });

  it("With a recovery key the text is the new one", () => {
    renderView(true);

    expect(
      screen.getByText(/Common:EncryptedRoomsNoKeyDescriptionWithRecoveryKey/),
    ).toBeInTheDocument();
  });
});
