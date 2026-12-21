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

import { act, fireEvent, render, screen } from "@testing-library/react";
import { MobXProviderContext } from "mobx-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "de" },
  }),
}));

const filesApi = vi.hoisted(() => ({
  getTemplateGalleryAvailable: vi.fn(),
}));

vi.mock("@docspace/shared/api/files", () => filesApi);

const toast = vi.hoisted(() => ({ error: vi.fn() }));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: toast,
}));

import OformsStore from "SRC_DIR/store/OformsStore";

import TemplateGallery from "..";

const DOMAIN = "https://templates.onlyoffice.com";

const formGallery = {
  domain: DOMAIN,
  path: "/dashboard/v2/api/oforms/",
  ext: ".pdf",
  uploadPath: "",
  uploadDomain: "",
  uploadExt: "",
};

let oformsStore: OformsStore;
let onCreateTemplate: ReturnType<typeof vi.fn>;

const renderGallery = async ({ isFormRoomRoot = false } = {}) => {
  oformsStore = new OformsStore({ formGallery }, { isFormRoomRoot });
  oformsStore.setTemplateGalleryVisible(true);
  onCreateTemplate = vi.fn();

  render(
    <MobXProviderContext.Provider
      value={{ oformsStore, contextOptionsStore: { onCreateTemplate } }}
    >
      <TemplateGallery />
    </MobXProviderContext.Provider>,
  );

  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

const getFrame = () => screen.getByTestId("template_gallery_frame");

const fileUrl = (ext: string) =>
  `https://static-oforms.onlyoffice.com/files/en/${ext}/42.${ext}`;

const pick = (name: string, ext: string) => {
  const frame = getFrame();
  if (!(frame instanceof HTMLIFrameElement)) throw new Error("no frame");

  act(() => {
    window.dispatchEvent(
      new MessageEvent("message", {
        origin: DOMAIN,
        source: frame.contentWindow,
        data: { type: "openTemplate", url: fileUrl(ext), name },
      }),
    );
  });
};

beforeEach(() => {
  filesApi.getTemplateGalleryAvailable.mockResolvedValue(true);
});

describe("TemplateGallery", () => {
  it("shows the catalog of the gallery address in the user's language", async () => {
    await renderGallery();

    expect(getFrame()).toHaveAttribute(
      "src",
      `${DOMAIN}/?locale=de&host=docspace`,
    );
  });

  it("keeps the catalog from navigating the portal", async () => {
    await renderGallery();

    const sandbox = getFrame().getAttribute("sandbox")?.split(" ");
    expect(sandbox).toEqual(
      expect.arrayContaining([
        "allow-scripts",
        "allow-same-origin",
        "allow-popups",
        "allow-popups-to-escape-sandbox",
        "allow-downloads",
      ]),
    );
    expect(sandbox).not.toContain("allow-top-navigation");
    expect(sandbox).not.toContain("allow-top-navigation-by-user-activation");
  });

  it("Forms section", async () => {
    await renderGallery({ isFormRoomRoot: true });

    expect(getFrame()).toHaveAttribute(
      "src",
      `${DOMAIN}/?locale=de&type=pdf&host=docspace`,
    );
  });

  it("Template in a folder", async () => {
    await renderGallery();

    pick("Invoice.docx", "docx");

    expect(oformsStore.gallerySelected).toEqual({
      url: fileUrl("docx"),
      title: "Invoice",
      ext: "docx",
    });
    expect(onCreateTemplate).toHaveBeenCalledTimes(1);
  });

  it("Template in the Forms section", async () => {
    await renderGallery({ isFormRoomRoot: true });

    pick("Lease.pdf", "pdf");

    expect(onCreateTemplate).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("Spreadsheet in the Forms section", async () => {
    await renderGallery({ isFormRoomRoot: true });

    pick("Budget.xlsx", "xlsx");

    expect(toast.error).toHaveBeenCalledWith("FormGallery:OnlyPdfFormTemplates");
    expect(onCreateTemplate).not.toHaveBeenCalled();
    expect(oformsStore.gallerySelected).toBeNull();
    expect(oformsStore.templateGalleryVisible).toBe(true);
  });

  it("Esc outside the catalog", async () => {
    await renderGallery();

    fireEvent.keyDown(screen.getByTestId("template_gallery_close_button"), {
      key: "Escape",
    });

    expect(oformsStore.templateGalleryVisible).toBe(false);
  });

  it("leaves Esc to the name dialog opened over the gallery", async () => {
    await renderGallery();

    pick("Invoice.docx", "docx");
    fireEvent.keyDown(document.body, { key: "Escape" });

    expect(oformsStore.templateGalleryVisible).toBe(true);
  });
});
