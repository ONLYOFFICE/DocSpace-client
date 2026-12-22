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
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PanelFrame } from "../sub-components/PanelFrame";

const renderFrame = (isMarkAsReadDisabled = false) => {
  const onMarkAsRead = vi.fn();
  const onClose = vi.fn();
  const onOpen = vi.fn();

  render(
    <PanelFrame
      position={{ top: 0, left: 0, maxHeight: 400 }}
      title="New in rooms"
      onClose={onClose}
      onMarkAsRead={onMarkAsRead}
      isMarkAsReadDisabled={isMarkAsReadDisabled}
    >
      <button type="button" onClick={onOpen}>
        Report.docx
      </button>
    </PanelFrame>,
  );

  return { onMarkAsRead, onClose, onOpen };
};

describe("PanelFrame", () => {
  it("marks all as read on Enter", async () => {
    const { onMarkAsRead } = renderFrame();

    await userEvent.keyboard("{Enter}");

    expect(onMarkAsRead).toHaveBeenCalledOnce();
  });

  it("leaves Enter to the button in focus", async () => {
    const { onMarkAsRead, onOpen } = renderFrame();

    screen.getByRole("button", { name: "Report.docx" }).focus();
    await userEvent.keyboard("{Enter}");

    expect(onOpen).toHaveBeenCalledOnce();
    expect(onMarkAsRead).not.toHaveBeenCalled();
  });

  it("does not mark on Enter while the marking is disabled", async () => {
    const { onMarkAsRead } = renderFrame(true);

    await userEvent.keyboard("{Enter}");

    expect(onMarkAsRead).not.toHaveBeenCalled();
  });

  it("closes on Esc", async () => {
    const { onClose } = renderFrame();

    await userEvent.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledOnce();
  });
});
