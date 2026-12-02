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

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FolderType } from "@docspace/shared/enums";

vi.mock("mobx-react", () => ({
  inject: () => (component: unknown) => component,
  observer: (component: unknown) => component,
}));

// The row's quick buttons, reduced to the mark of links they draw.
vi.mock("@docspace/shared/components/quick-buttons", () => ({
  QuickButtons: ({
    privateLinksCount,
    onOpenPrivateLinks,
  }: {
    privateLinksCount?: number;
    onOpenPrivateLinks?: () => void;
  }) =>
    onOpenPrivateLinks ? (
      <button type="button" onClick={onOpenPrivateLinks}>
        Links: {privateLinksCount}
      </button>
    ) : null,
}));

const { default: withQuickButtons } = await import("../withQuickButtons");

const Row = ({ quickButtonsComponent }: { quickButtonsComponent: React.ReactNode }) => (
  <div>{quickButtonsComponent}</div>
);
const RowWithQuickButtons = withQuickButtons(Row) as unknown as React.FC<
  Record<string, unknown>
>;

const renderRow = (item: Record<string, unknown>) =>
  render(
    <RowWithQuickButtons
      t={(key: string) => key}
      item={item}
      privateRoomLinks
      openFolder={{ id: null, title: "", roomType: null }}
    />,
  );

describe("withQuickButtons: the mark of links of a private item", () => {
  it("Item with links", () => {
    renderRow({
      id: 9,
      encrypted: true,
      externalLinksCount: 2,
      rootFolderType: FolderType.VirtualRooms,
    });
    expect(screen.getByRole("button")).toHaveTextContent("Links: 2");
  });

  it("File with a link in an archived room", () => {
    renderRow({
      id: 9,
      encrypted: true,
      externalLinksCount: 1,
      rootFolderType: FolderType.Archive,
    });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("Archived room with a link", () => {
    renderRow({
      id: 5,
      isRoom: true,
      private: true,
      externalLinksCount: 1,
      rootFolderType: FolderType.Archive,
    });
    expect(screen.getByRole("button")).toHaveTextContent("Links: 1");
  });
});
