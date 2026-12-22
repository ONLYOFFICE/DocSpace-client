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
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const api = vi.hoisted(() => ({ getFolderInfo: vi.fn(), getFileInfo: vi.fn() }));
const toastr = vi.hoisted(() => ({ warning: vi.fn(), error: vi.fn(), clear: vi.fn() }));

vi.mock("@docspace/shared/api/files", () => api);
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({ toastr }));
vi.mock("@onlyoffice/apps-ui-kit/components/link", () => ({
  Link: ({ children, onClick }: { children?: React.ReactNode; onClick: () => void }) => (
    <button type="button" data-testid="fix" onClick={onClick}>
      {children}
    </button>
  ),
}));
vi.mock("../../../i18n", () => ({ default: { t: (key: string) => key } }));

import { RoomsType } from "@docspace/shared/enums";

import { getSkillFixAction } from "../skillFix.helpers";

const broken = "---\nname: pdf-review\ndescription: Use when asked: review\n---\n# Steps\n";
const valid = '---\nname: "pdf-review"\ndescription: "Reviews"\n---\n# Steps\n';

const files: Record<number, { id: number; title: string; viewUrl: string; text: string }> = {
  1: { id: 1, title: "Notes.txt", viewUrl: "/view/1", text: "" },
  2: { id: 2, title: "Good.md", viewUrl: "/view/2", text: valid },
  3: { id: 3, title: "PDF review.md", viewUrl: "/view/3", text: broken },
};

const dialogsStore = { setFixSkillFile: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  api.getFolderInfo.mockResolvedValue({ id: 12, roomType: RoomsType.InstructionsRoom });
  api.getFileInfo.mockImplementation(async (id: number) => files[id]);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => ({
      ok: true,
      text: async () => Object.values(files).find((f) => f.viewUrl === url)?.text ?? "",
    })),
  );
});

describe("getSkillFixAction", () => {
  it("gives the link that fixes the first Markdown file whose frontmatter a skill set refuses", async () => {
    const action = await getSkillFixAction(dialogsStore, 12, [1, 2, 3], []);

    render(action as React.ReactElement);
    expect(screen.getByTestId("fix")).toHaveTextContent("Common:FixInSkillEditor");
    fireEvent.click(screen.getByTestId("fix"));
    expect(toastr.clear).toHaveBeenCalled();
    expect(dialogsStore.setFixSkillFile).toHaveBeenCalledWith(files[3], 12);
  });

  it("shows no toast of its own: the link goes into the operation's error", async () => {
    await getSkillFixAction(dialogsStore, 12, [3], []);
    expect(toastr.warning).not.toHaveBeenCalled();
    expect(toastr.error).not.toHaveBeenCalled();
  });

  it("gives nothing when every file would be taken", async () => {
    expect(await getSkillFixAction(dialogsStore, 12, [2], [])).toBeNull();
  });

  it("gives nothing outside a skill set", async () => {
    api.getFolderInfo.mockResolvedValue({ id: 12, roomType: RoomsType.KnowledgeRoom });
    expect(await getSkillFixAction(dialogsStore, 12, [3], [])).toBeNull();
    expect(api.getFileInfo).not.toHaveBeenCalled();
  });

  it("gives nothing for a batch with a folder, which a skill set refuses as such", async () => {
    expect(await getSkillFixAction(dialogsStore, 12, [3], [5])).toBeNull();
    expect(api.getFolderInfo).not.toHaveBeenCalled();
  });

  it("gives nothing when the files cannot be read", async () => {
    api.getFileInfo.mockRejectedValue(new Error("403"));
    expect(await getSkillFixAction(dialogsStore, 12, [3], [])).toBeNull();
  });

  it("stops waiting for files that take too long to read", async () => {
    vi.useFakeTimers();
    api.getFolderInfo.mockReturnValue(new Promise(() => {}));
    const pending = getSkillFixAction(dialogsStore, 12, [3], []);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await pending).toBeNull();
    vi.useRealTimers();
  });
});
