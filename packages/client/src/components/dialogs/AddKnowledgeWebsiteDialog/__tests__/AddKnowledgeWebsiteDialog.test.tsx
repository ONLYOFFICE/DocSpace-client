import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const api = vi.hoisted(() => ({ addKnowledgeWebsite: vi.fn() }));
const stores = vi.hoisted(() => ({
  dialogsStore: { setAddKnowledgeWebsiteDialogVisible: vi.fn() },
  filesStore: { isFiltered: false, addWebsite: vi.fn() },
  selectedFolderStore: { id: 13 },
}));

vi.mock("@docspace/shared/api/rooms", () => api);

vi.mock("SRC_DIR/store/useStore", () => ({
  useStore: (name: keyof typeof stores) => stores[name],
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, ready: true }),
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@onlyoffice/apps-ui-kit/components/modal-dialog", () => {
  const Part = ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  );
  const ModalDialog = Object.assign(Part, {
    Header: Part,
    Body: Part,
    Footer: Part,
  });
  return { ModalDialog, ModalDialogType: { modal: "modal" } };
});

vi.mock("@onlyoffice/apps-ui-kit/components/field-container", () => ({
  FieldContainer: ({
    children,
    hasError,
    errorMessage,
  }: {
    children: React.ReactNode;
    hasError?: boolean;
    errorMessage?: string;
  }) => (
    <div>
      {children}
      {hasError ? <span data-testid="error">{errorMessage}</span> : null}
    </div>
  ),
}));

import AddKnowledgeWebsiteDialog from "../index";

const submit = async (address: string) => {
  render(<AddKnowledgeWebsiteDialog />);

  fireEvent.change(screen.getByTestId("add_knowledge_website_input"), {
    target: { value: address },
  });
  fireEvent.click(screen.getByTestId("add_knowledge_website_add_button"));

  await waitFor(() => expect(screen.getByTestId("error")).toBeTruthy());

  return screen.getByTestId("error").textContent;
};

const refusal = (status: number, message?: string) => ({
  response: { status, data: message ? { error: { message } } : {} },
});

describe("AddKnowledgeWebsiteDialog: an address the server refuses", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows under the field what the server says about a host it refuses", async () => {
    const message =
      "Couldn't add the website. Check that the address is correct and the site is publicly accessible";
    api.addKnowledgeWebsite.mockRejectedValue(refusal(400, message));

    expect(await submit("http://localhost/")).toBe(message);
  });

  it("tells that the website is already added", async () => {
    api.addKnowledgeWebsite.mockRejectedValue(refusal(409, "exists"));

    expect(await submit("https://example.com/")).toBe(
      "Common:WebsiteAlreadyAdded",
    );
  });

  it("tells that an address is too long and does not cut it to add another one", async () => {
    const address = `https://example.com/${"a".repeat(2400)}`;

    expect(await submit(address)).toBe("Common:WebsiteUrlTooLong");
    expect(api.addKnowledgeWebsite).not.toHaveBeenCalled();

    const input = screen.getByTestId("add_knowledge_website_input");
    expect(Number(input.getAttribute("maxlength"))).toBeGreaterThan(1e9);
    expect((input as HTMLInputElement).value).toBe(address);
  });

  it("does not ask the server about an address that is no address", async () => {
    expect(await submit("ftp://example.com/")).toBe("Common:InvalidLink");
    expect(api.addKnowledgeWebsite).not.toHaveBeenCalled();
  });
});
