import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  deps: null as null | Record<string, unknown>,
  request: vi.fn(),
  refreshKeysFromServer: vi.fn(async () => undefined),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, ready: true }),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/modal-dialog", () => {
  const Part = ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  );
  const ModalDialog = ({
    visible,
    children,
  }: {
    visible: boolean;
    children?: React.ReactNode;
  }) => (visible ? <div role="dialog">{children}</div> : null);
  ModalDialog.Header = Part;
  ModalDialog.Body = Part;
  ModalDialog.Footer = Part;
  return { ModalDialog, ModalDialogType: { modal: "modal" } };
});
vi.mock(
  "PUBLIC_DIR/images/icons/16/catalog.devtools-api-keys.react.svg",
  () => ({ default: () => <svg /> }),
);
vi.mock("@onlyoffice/apps-ui-kit/components/button", () => ({
  ButtonSize: { normal: "normal" },
  Button: ({
    label,
    onClick,
    testId,
  }: {
    label: string;
    onClick: () => void;
    testId: string;
  }) => (
    <button type="button" data-testid={testId} onClick={onClick}>
      {label}
    </button>
  ),
}));
vi.mock("@docspace/shared/dialogs/key-generation", () => ({
  useGenerateKeyFlow: (deps: Record<string, unknown>) => {
    mocks.deps = deps;
    return { request: mocks.request, isPending: false, modals: null };
  },
}));
vi.mock("../EncryptionProviderWrapper", () => ({
  useEncryptionKeysData: () => ({
    userId: "user-1",
    encryptionKeys: [],
    refreshKeysFromServer: mocks.refreshKeysFromServer,
  }),
}));

import NoKeyDialog from "../NoKeyDialog";

describe("Key setup from the editor leads back to the key flow", () => {
  let root: Root;
  let container: HTMLElement;

  const button = (testId: string) =>
    container.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  const dialog = () => container.querySelector('[role="dialog"]');

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    mocks.request.mockClear();
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<NoKeyDialog accountLabel="user@example.com" />);
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it("User without a key", () => {
    expect(dialog()?.textContent).toContain("Common:EncryptedFileNoKeyTitle");
    expect(dialog()?.textContent).toContain("Common:EncryptedFileNoKeyText");
    expect(button("no_key_dialog_create")?.textContent).toBe(
      "Common:GenerateNewKey",
    );
    expect(button("no_key_dialog_close")?.textContent).toBe(
      "Common:CloseButton",
    );
  });

  it("Key created: key setup starts and reads the key list of the page again", async () => {
    await act(async () => button("no_key_dialog_create")?.click());

    expect(mocks.request).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
    expect(mocks.deps).toMatchObject({
      userId: "user-1",
      accountLabel: "user@example.com",
      hasExistingKeys: false,
      refreshKeysFromServer: mocks.refreshKeysFromServer,
    });
  });

  it("Dialog closed", async () => {
    await act(async () => button("no_key_dialog_close")?.click());

    expect(mocks.request).not.toHaveBeenCalled();
    expect(dialog()).toBeNull();
  });
});
