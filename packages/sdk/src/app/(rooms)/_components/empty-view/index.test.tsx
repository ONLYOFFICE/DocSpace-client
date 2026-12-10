/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file.
 *
 * This program is distributed WITHOUT ANY WARRANTY; without even the implied
 * warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. For
 * details, see the GNU AGPL at: https://www.gnu.org/licenses/agpl-3.0.html
 *
 * You can contact Ascensio System SIA by email at info@onlyoffice.com
 * or by postal mail at 20A-6 Ernesta Birznieka-Upisha Street, Riga,
 * LV-1050, Latvia, European Union.
 *
 * The interactive user interfaces in modified versions of the Program
 * are required to display Appropriate Legal Notices in accordance with
 * Section 5 of the GNU AGPL version 3.
 *
 * No trademark rights are granted under this License.
 *
 * All non-code elements of the Product, including illustrations,
 * icon sets, and technical writing content, are licensed under the
 * Creative Commons Attribution-ShareAlike 4.0 International License:
 * https://creativecommons.org/licenses/by-sa/4.0/legalcode
 *
 * This license applies only to such non-code elements and does not
 * modify or replace the licensing terms applicable to the Program's
 * source code, which remains licensed under the GNU Affero General
 * Public License v3.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const env = vi.hoisted(() => ({
  push: vi.fn(),
  view: null as null | {
    title: string;
    options: { onClick: (e: { preventDefault: () => void }) => void }[];
  },
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: env.push }) }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@onlyoffice/apps-ui-kit/context/ThemeContext", () => ({
  useTheme: () => ({ isBase: true }),
}));

vi.mock("@docspace/shared/components/empty-view", () => ({
  EmptyView: (props: NonNullable<typeof env.view>) => {
    env.view = props;
    return null;
  },
}));

import RoomsEmptyView from "./index";

const renderView = (element: React.ReactElement) => {
  const root = createRoot(document.createElement("div"));
  act(() => root.render(element));
  act(() => root.unmount());
};

describe("RoomsEmptyView in the archive", () => {
  beforeEach(() => {
    env.push.mockClear();
    env.view = null;
  });

  it("No archived rooms", () => {
    renderView(
      <RoomsEmptyView
        isFiltered={false}
        isArchive
        roomsPath="/encrypted-rooms?privateRooms=true"
      />,
    );

    expect(env.view?.title).toBe("Common:ArchiveEmptyScreenHeader");
    env.view?.options[0].onClick({ preventDefault: () => {} });
    expect(env.push).toHaveBeenCalledWith("/encrypted-rooms?privateRooms=true");
  });

  it("leads to the rooms by default", () => {
    renderView(<RoomsEmptyView isFiltered={false} isArchive />);

    env.view?.options[0].onClick({ preventDefault: () => {} });
    expect(env.push).toHaveBeenCalledWith("/rooms");
  });
});

describe("RoomsEmptyView of a filtered private list", () => {
  it("Frame reloaded after a filter change", () => {
    window.history.replaceState(
      null,
      "",
      "/encrypted-rooms?privateRooms=true&filterValue=report",
    );
    renderView(<RoomsEmptyView isFiltered roomsPath="/encrypted-rooms" />);

    env.view?.options[0].onClick({ preventDefault: () => {} });

    const params = new URLSearchParams(window.location.search);
    expect(params.get("privateRooms")).toBe("true");
    expect(params.has("filterValue")).toBe(false);
  });
});
