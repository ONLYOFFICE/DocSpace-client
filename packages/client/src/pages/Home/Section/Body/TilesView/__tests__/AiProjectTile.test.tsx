import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import type { TAiSummary } from "@docspace/shared/api/rooms/types";

const store = vi.hoisted(() => ({
  defaultModelName: null as string | null,
  agentsListRead: 0,
  fetchDefaultModel: vi.fn(async () => {}),
}));

vi.mock("SRC_DIR/store/useStore", () => ({ useStore: () => store }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { name?: string }) => (options?.name ? `${key}|${options.name}` : key),
  }),
}));

// The tile's frame: the two halves it is handed, and the click on the tile.
vi.mock("@onlyoffice/apps-ui-kit/components/tiles/base-tile", () => ({
  BaseTile: ({
    topContent,
    bottomContent,
    onRoomClick,
  }: {
    topContent: React.ReactNode;
    bottomContent: React.ReactNode;
    onRoomClick: (e: React.MouseEvent) => void;
  }) => (
    <div data-testid="tile" onClick={onRoomClick}>
      <div data-testid="top">{topContent}</div>
      {bottomContent}
    </div>
  ),
}));

import AiProjectTile from "../AiProjectTile";

const openUser = vi.fn();
const renderTile = (thumbnailClick = vi.fn(), item: Record<string, unknown> = {}) => {
  render(
    <AiProjectTile
      item={{ id: 7, title: "Legal Reviewer", createdBy: { displayName: "Alexey Bannov" }, ...item } as never}
      openUser={openUser}
      contextOptions={[]}
      thumbnailClick={thumbnailClick}
      badges={<div className="badges" data-testid="badges" />}
    >
      <span>Legal Reviewer</span>
    </AiProjectTile>,
  );
  return thumbnailClick;
};

const rooms = (...titles: string[]) => titles.map((title, index) => ({ id: index + 1, title }));
const summary = (overrides: Partial<TAiSummary> = {}): { aiSummary: TAiSummary } => ({
  aiSummary: { model: null, skillSets: [], knowledgeBases: [], ...overrides },
});

const value = (key: string) => screen.getByTestId(`ai-project-tile-${key}`).textContent;
const items = (key: string) =>
  screen.queryAllByTestId(`ai-project-tile-${key}-item`).map((item) => item.textContent);

describe("AiProjectTile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.defaultModelName = null;
  });

  it("shows dashes for a room that comes without its summary, and reads nothing", () => {
    renderTile();
    expect(store.fetchDefaultModel).not.toHaveBeenCalled();
    expect(value("model")).toBe("—");
    expect(value("skills")).toBe("—");
    expect(value("knowledge")).toBe("—");
  });

  it("names the model, the skill sets and the knowledge bases from the room's summary", () => {
    renderTile(
      vi.fn(),
      summary({
        model: { profileId: "p1", name: "GLM 5.3 Flash" },
        skillSets: rooms("Legal", "Sales"),
        knowledgeBases: rooms("Wiki"),
      }),
    );
    expect(store.fetchDefaultModel).not.toHaveBeenCalled();
    expect(screen.getByText("Common:AIAgentModel")).toBeInTheDocument();
    expect(screen.getByText("Common:SkillSets")).toBeInTheDocument();
    expect(screen.getByText("Common:AIProjectKnowledgeRooms")).toBeInTheDocument();
    expect(value("model")).toBe("GLM 5.3 Flash");
    expect(items("skills")).toEqual(["Legal", "Sales"]);
    expect(items("knowledge")).toEqual(["Wiki"]);
    expect(screen.queryByTestId("ai-project-tile-skills-more")).not.toBeInTheDocument();
  });

  it("names the first two skill sets on one line, then counts the rest", () => {
    renderTile(vi.fn(), summary({ skillSets: rooms("Legal", "Sales", "HR", "Finance") }));
    expect(items("skills")).toEqual(["Legal", "Sales"]);
    expect(screen.getByTestId("ai-project-tile-skills-more")).toHaveTextContent("+2");
    // No knowledge base: a dash.
    expect(items("knowledge")).toEqual([]);
    expect(value("knowledge")).toBe("—");
  });

  it("names the portal's chat model for a project without a model of its own, and a dash for no rooms", () => {
    store.defaultModelName = "GLM 5.3 Flash";
    renderTile(vi.fn(), summary());
    expect(store.fetchDefaultModel).toHaveBeenCalledTimes(1);
    expect(value("model")).toBe("GLM 5.3 Flash");
    expect(value("skills")).toBe("—");
  });

  it("shows a dash while the portal's chat model is unknown, never Default", () => {
    renderTile(vi.fn(), summary());
    expect(value("model")).toBe("—");
  });

  it("shows a dash for a model of its own whose name the server could not read", () => {
    store.defaultModelName = "GLM 5.3 Flash";
    renderTile(vi.fn(), summary({ model: { profileId: "p1", name: null } }));
    expect(store.fetchDefaultModel).not.toHaveBeenCalled();
    expect(value("model")).toBe("—");
  });

  it("names the agent's first tag as its category", () => {
    renderTile(vi.fn(), { tags: ["Legal", "Reports"] });
    expect(screen.getByText("Common:Category")).toBeInTheDocument();
    expect(value("category")).toBe("Legal");
  });

  it("has no Category row for an agent without tags", () => {
    renderTile(vi.fn(), { tags: [] });
    expect(screen.queryByText("Common:Category")).not.toBeInTheDocument();
    expect(screen.queryByTestId("ai-project-tile-category")).not.toBeInTheDocument();
  });

  it("names the owner, whose name opens their profile and not the project", () => {
    const thumbnailClick = renderTile();
    expect(screen.getByText("Common:Owner")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Alexey Bannov"));
    expect(openUser).toHaveBeenCalledTimes(1);
    expect(thumbnailClick).not.toHaveBeenCalled();
  });

  it("offers a member to open the agent's chat, once per click", () => {
    const thumbnailClick = renderTile(vi.fn(), { inRoom: true });
    const button = screen.getByTestId("ai-project-tile-open-chat");
    expect(screen.getByTitle("Common:OpenChatWith|Legal Reviewer")).toBeInTheDocument();
    fireEvent.click(button);
    expect(thumbnailClick).toHaveBeenCalledTimes(1);
  });

  it("offers no chat on an agent the user is not a member of", () => {
    renderTile(vi.fn(), { inRoom: false });
    expect(screen.queryByTestId("ai-project-tile-open-chat")).not.toBeInTheDocument();
  });

  it("opens the project on a click on the tile, but not on its badges", () => {
    const thumbnailClick = renderTile();
    fireEvent.click(screen.getByTestId("badges"));
    expect(thumbnailClick).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("ai-project-tile-summary"));
    expect(thumbnailClick).toHaveBeenCalledTimes(1);
  });
});
