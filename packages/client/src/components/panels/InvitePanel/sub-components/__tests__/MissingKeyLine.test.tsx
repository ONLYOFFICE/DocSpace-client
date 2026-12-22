import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import MissingKeyLine from "../MissingKeyLine";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe("MissingKeyLine", () => {
  it("Line of a person without a key", () => {
    render(<MissingKeyLine email="dan@example.com" />);

    const line = screen.getByTestId("invite_item_no_key");
    expect(line).toHaveTextContent("Common:NoKey | dan@example.com");
    expect(line).toHaveAttribute("title", "Common:NoEncryptionKeyMarkHint");
    expect(screen.getByRole("img", { name: "Common:Warning" })).toBeInTheDocument();
  });
});
