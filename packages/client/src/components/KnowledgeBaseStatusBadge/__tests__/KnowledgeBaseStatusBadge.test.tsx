import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { VectorizationStatus } from "@docspace/shared/enums";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import KnowledgeBaseStatusBadge from "..";

describe("KnowledgeBaseStatusBadge", () => {
  it("reads \"Indexing\" while the base's files are being indexed", () => {
    render(<KnowledgeBaseStatusBadge status={VectorizationStatus.InProgress} />);
    expect(screen.getByTestId("knowledge-base-indexing-badge")).toHaveTextContent(
      "Common:Indexing",
    );
    expect(screen.queryByTestId("knowledge-base-error-badge")).toBeNull();
  });

  it("draws an \"Error\" pill when some files could not be indexed", () => {
    render(<KnowledgeBaseStatusBadge status={VectorizationStatus.Failed} />);
    const pill = screen.getByTestId("knowledge-base-error-badge");
    expect(pill).toHaveTextContent("Common:Error");
    expect(screen.queryByTestId("knowledge-base-indexing-badge")).toBeNull();
  });

  it("draws nothing for an indexed base, or one with no file queued", () => {
    const { container, rerender } = render(
      <KnowledgeBaseStatusBadge status={VectorizationStatus.Completed} />,
    );
    expect(container).toBeEmptyDOMElement();
    rerender(<KnowledgeBaseStatusBadge status={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
