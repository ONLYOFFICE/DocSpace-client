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

import { render } from "@testing-library/react";
import i18next from "i18next";
import { I18nextProvider } from "react-i18next";
import { beforeAll, describe, expect, it, vi } from "vitest";

import commonEn from "PUBLIC_DIR/locales/en/Common.json";

vi.mock("react-i18next", () =>
  vi.importActual("../../../../../node_modules/react-i18next/dist/es/index.js"),
);

import { getDialogContent } from "../DeleteDialog.helper";

describe("getDialogContent - the title of a deleted website", () => {
  const i18n = i18next.createInstance();

  beforeAll(async () => {
    await i18n.init({
      lng: "en",
      ns: ["Common"],
      defaultNS: "Common",
      resources: { en: { Common: commonEn } },
      interpolation: { escapeValue: false },
    });
  });

  it.each([
    "Help Center",
    "The <canvas> element | MDN",
    "a <1>b</1> c",
    "x </1> y",
    "<img src=x onerror=alert(1)>",
    "Tom &amp; Jerry",
    "{{name}} $t(Delete)",
  ])("shows %s as plain text", (title) => {
    const { container } = render(
      <I18nextProvider i18n={i18n}>
        {getDialogContent(i18n.t, [{ id: "website-1", isWebsite: true, title }])}
      </I18nextProvider>,
    );

    expect(container.querySelector("strong")?.textContent).toBe(title);
    expect(container.querySelector("strong")?.children).toHaveLength(0);
    expect(container.textContent).toBe(
      `The website ${title} will be permanently deleted from the knowledge base. ${commonEn.WantToContinue}`,
    );
  });
});
