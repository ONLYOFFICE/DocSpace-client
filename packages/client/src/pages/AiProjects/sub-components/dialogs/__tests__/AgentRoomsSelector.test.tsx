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

import type React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  INSTRUCTIONS_ROOM_TYPE,
  KNOWLEDGE_ROOM_TYPE,
} from "@docspace/shared/api/ai/projects";

import AgentRoomsSelector from "../AgentRoomsSelector";

type TSelectorProps = {
  getRoomIcon?: (room: object) => React.ReactElement | undefined;
};

const selector = vi.hoisted(() => ({ props: [] as unknown[] }));

vi.mock("@onlyoffice/apps-ui-kit/selectors/Room", () => ({
  default: (props: unknown) => {
    selector.props.push(props);
    return null;
  },
}));

vi.mock("SRC_DIR/store/useStore", () => ({
  useStore: () => ({ aiConfig: { vectorizationEnabled: true } }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

/** The icon the selector is told to draw a room's row with. */
const rowIcon = (roomType: typeof INSTRUCTIONS_ROOM_TYPE | typeof KNOWLEDGE_ROOM_TYPE) => {
  selector.props = [];
  const view = render(
    <AgentRoomsSelector roomType={roomType} selected={[]} onSubmit={vi.fn()} onClose={vi.fn()} />,
  );
  const { getRoomIcon } = selector.props.at(-1) as TSelectorProps;
  // A room with a picture, a cover and a colour of its own.
  const room = { id: 1, logo: { medium: "/logo.png", color: "FF6680", cover: { id: "c", data: "" } } };
  const first = getRoomIcon?.(room);
  // Drawn again, the selector is handed the same function and the same icon.
  view.rerender(
    <AgentRoomsSelector roomType={roomType} selected={[]} onSubmit={vi.fn()} onClose={vi.fn()} />,
  );
  const again = selector.props.at(-1) as TSelectorProps;
  view.unmount();
  return { first, getRoomIcon, again };
};

describe("AgentRoomsSelector: the icon of a row", () => {
  it("is the skill set icon for every room of the Skill sets selector, whatever logo the room has", () => {
    const { first, getRoomIcon, again } = rowIcon(INSTRUCTIONS_ROOM_TYPE);

    render(first ?? <span />);
    const icon = screen.getByTestId("skill-icon-set");
    expect(icon.style.width).toBe("32px");
    expect(again.getRoomIcon).toBe(getRoomIcon);
    expect(again.getRoomIcon?.({ id: 2 })).toBe(first);
  });

  it("is the knowledge base icon for every room of the Knowledge bases selector", () => {
    const { first, getRoomIcon, again } = rowIcon(KNOWLEDGE_ROOM_TYPE);

    render(first ?? <span />);
    expect(screen.getByTestId("skill-icon-knowledge").style.width).toBe("32px");
    expect(again.getRoomIcon).toBe(getRoomIcon);
  });
});
