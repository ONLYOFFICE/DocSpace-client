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

  it("tells the reason the server gives for a host it does not allow", async () => {
    api.addKnowledgeWebsite.mockRejectedValue(
      refusal(400, "The host of the website does not exist or is not allowed"),
    );

    expect(await submit("http://localhost/")).toBe(
      "The host of the website does not exist or is not allowed",
    );
  });

  it("falls back to Invalid link when the server gives no reason", async () => {
    api.addKnowledgeWebsite.mockRejectedValue(refusal(400));

    expect(await submit("https://example.com/")).toBe("Common:InvalidLink");
  });

  it("tells that the website is already added", async () => {
    api.addKnowledgeWebsite.mockRejectedValue(refusal(409, "exists"));

    expect(await submit("https://example.com/")).toBe(
      "Common:WebsiteAlreadyAdded",
    );
  });

  it("does not ask the server about an address that is no address", async () => {
    expect(await submit("ftp://example.com/")).toBe("Common:InvalidLink");
    expect(api.addKnowledgeWebsite).not.toHaveBeenCalled();
  });
});
