/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { render, screen } from "@testing-library/react";
import { Provider } from "mobx-react";
import { describe, expect, it, vi } from "vitest";

import { FeedActionKeys } from "@docspace/shared/api/rooms/types";

import { getFeedInfo } from "../FeedInfo";
import HistoryTitleBlock from "../HistoryBlockContent/HistoryTitleBlock";
import HistoryBlockContent from "../HistoryBlockContent";

vi.mock("react-i18next", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  withTranslation: () => (component: unknown) => component,
}));

const keysIssuedFeed = {
  id: 7,
  action: { id: 5164, key: FeedActionKeys.FileKeysSet },
  date: "2026-11-05T10:00:00",
  initiator: { id: "user-1" },
  data: { id: 701, title: "a1b2c3.docx", parentId: 10 },
  related: [],
} as never;

// Spec: private-rooms/file-operations, "Key writes are left out of the History tab"
describe("History — key writes", () => {
  it("Key write listed: no feed info", () => {
    expect(getFeedInfo(keysIssuedFeed)).toBeUndefined();
  });

  it("Key write listed: nothing rendered", () => {
    const { container } = render(
      <Provider infoPanelStore={{ historyWithFileList: true }}>
        <HistoryBlockContent feed={keysIssuedFeed} />
      </Provider>,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

const addedByOrganizationFeed = {
  id: 8,
  action: { id: 5181, key: FeedActionKeys.RoomUserAddedByOrganization },
  date: "2026-12-21T10:00:00",
  initiator: { id: "admin-1", displayName: "Recovery Admin" },
  data: { user: { id: "user-2", displayName: "Bob Member" }, access: "2" },
  related: [],
} as never;

// RoomUserAddedByOrganizationInterpreter, ../server at 7334b44752
describe("A recovery administrator adds a member to a private room from the tab", () => {
  it("Addition in the history of the room", () => {
    render(
      <Provider
        infoPanelStore={{ historyWithFileList: false, openUser: () => {} }}
        userStore={{ user: {} }}
      >
        <HistoryTitleBlock feed={addedByOrganizationFeed} />
      </Provider>,
    );

    expect(getFeedInfo(addedByOrganizationFeed)).toMatchObject({ targetType: "user", actionType: "create" });
    expect(screen.getByText("Common:RoomUserAddedByOrganization")).toBeInTheDocument();
    expect(screen.getByTestId("history_user_link_0")).toHaveTextContent("Bob Member");
  });
});
