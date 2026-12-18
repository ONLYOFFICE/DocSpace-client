/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "mobx-react";
import { describe, expect, it } from "vitest";

import { FeedActionKeys } from "@docspace/shared/api/rooms/types";

import HistoryBlockContent from "../HistoryBlockContent";

const entry = (id: number, key: FeedActionKeys) => ({
  id,
  action: { id: 6132, key },
  date: "2026-12-17T10:00:00",
  initiator: { id: "user-1", displayName: "Me" },
  data: { id: 100 + id, url: `https://example.com/${id}` },
});

const renderFeed = (key: FeedActionKeys, count: number) => {
  const [first, ...related] = Array.from({ length: count }, (_, i) =>
    entry(i + 1, key),
  );

  render(
    <Provider infoPanelStore={{ historyWithFileList: false }}>
      <HistoryBlockContent feed={{ ...first, related } as never} />
    </Provider>,
  );
};

describe("History — websites of a knowledge base", () => {
  it.each([
    FeedActionKeys.KnowledgeWebsiteAdded,
    FeedActionKeys.KnowledgeWebsiteDeleted,
  ])("%s: shows the address", (key) => {
    renderFeed(key, 1);

    expect(screen.getByText("https://example.com/1")).toBeInTheDocument();
  });

  it("shows three addresses of a joined entry, and the rest on demand", () => {
    renderFeed(FeedActionKeys.KnowledgeWebsiteAdded, 5);

    expect(screen.getAllByText(/^https:/)).toHaveLength(3);

    fireEvent.click(screen.getByTestId("history_expand_more"));

    expect(screen.getAllByText(/^https:/)).toHaveLength(5);
  });

  it("shows a Punycode host in Unicode and keeps the stored address in the link", () => {
    render(
      <Provider infoPanelStore={{ historyWithFileList: false }}>
        <HistoryBlockContent
          feed={
            {
              ...entry(1, FeedActionKeys.KnowledgeWebsiteAdded),
              data: { id: 101, url: "https://xn--e1afmkfd.xn--p1ai/" },
              related: [],
            } as never
          }
        />
      </Provider>,
    );

    const link = screen.getByText("https://пример.рф/");
    expect(link.closest("a")).toHaveAttribute(
      "href",
      "https://xn--e1afmkfd.xn--p1ai/",
    );
  });
});
