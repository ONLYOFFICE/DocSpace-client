import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { VectorizationStatus } from "@docspace/shared/enums";

vi.mock("SRC_DIR/store/useStore", () => ({
  useStore: () => ({ culture: "en", openUser: vi.fn() }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("SRC_DIR/components/SkillIcon", () => ({ default: () => null }));

vi.mock("../../../sub-components/ItemTitle/ContextButton", () => ({
  default: () => null,
}));

import Website from "../index";

const renderWebsite = (vectorizationStatus?: VectorizationStatus) =>
  render(
    <Website
      selection={{
        id: "website-5",
        isWebsite: true,
        title: "Example Domain",
        url: "https://example.com/",
        created: "2026-12-22T10:00:00.0000000+00:00",
        createdBy: { id: "u1", displayName: "Alexey Bannov" } as never,
        vectorizationStatus,
      }}
    />,
  );

describe("Website info panel", () => {
  it("names the date as the list's column does: Added", () => {
    renderWebsite(VectorizationStatus.Completed);

    expect(
      screen.getByTestId("info_panel_website_property_created").textContent,
    ).toContain("Common:Added");
  });

  it("tells that the website is being indexed", () => {
    renderWebsite(VectorizationStatus.InProgress);

    expect(screen.getByTestId("info_panel_website_indexing").textContent).toBe(
      "Common:WebsitePreparingForAIInfo",
    );
    expect(screen.queryByTestId("info_panel_website_indexing_error")).toBeNull();
  });

  it("tells that the indexing failed", () => {
    renderWebsite(VectorizationStatus.Failed);

    expect(
      screen.getByTestId("info_panel_website_indexing_error"),
    ).toBeTruthy();
    expect(screen.queryByTestId("info_panel_website_indexing")).toBeNull();
  });

  it("shows no indexing note for an indexed website", () => {
    renderWebsite(VectorizationStatus.Completed);

    expect(screen.queryByTestId("info_panel_website_indexing")).toBeNull();
    expect(screen.queryByTestId("info_panel_website_indexing_error")).toBeNull();
  });
});
