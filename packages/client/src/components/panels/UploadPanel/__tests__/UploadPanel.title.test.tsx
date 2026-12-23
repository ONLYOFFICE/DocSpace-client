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

import type { ComponentType, ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { Provider } from "mobx-react";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  withTranslation: () =>
    (Component: ComponentType<{ t: unknown }>) =>
    (props: object) => <Component {...props} t={(key: string) => key} />,
}));
vi.mock("SRC_DIR/HOCs/withLoader", () => ({
  default: (Component: ComponentType) => () => Component,
}));
vi.mock("@onlyoffice/apps-ui-kit/components/modal-dialog", () => {
  const Slot = ({ children }: { children?: ReactNode }) => <>{children}</>;
  const Header = ({ children }: { children?: ReactNode }) => (
    <h1>{children}</h1>
  );

  return {
    ModalDialog: Object.assign(Slot, { Header, Body: Slot, Footer: Slot }),
    ModalDialogType: { aside: "aside" },
    DialogAsideSkeleton: () => null,
  };
});
vi.mock("../FileList", () => ({ default: () => null }));
vi.mock("../ErrorGroups", () => ({ default: () => null }));
vi.mock("../ErrorGroupFiles", () => ({ default: () => null }));
vi.mock("../ErrorGroupFooter", () => ({ default: () => null }));

import UploadPanel from "../index";

const renderPanel = (state: Record<string, unknown>) =>
  render(
    <Provider
      settingsStore={{ theme: {} }}
      uploadDataStore={{
        uploadPanelVisible: true,
        uploadedFilesHistory: [],
        uploadErrorGroups: [],
        uploadErrorsCount: 0,
        uploadPanelView: "list",
        setUploadPanelView: vi.fn(),
        primaryProgressDataStore: {
          primaryOperationsArray: [],
          setNeedErrorChecking: vi.fn(),
        },
        ...state,
      }}
    >
      <UploadPanel />
    </Provider>,
  );

describe("UploadPanel title", () => {
  it.each([
    ["an upload in progress", { isUploading: true }, "Common:Uploading"],
    [
      "an upload with a conversion in progress",
      { isUploadingAndConversion: true },
      "UploadingAndConversion",
    ],
    [
      "a finished upload",
      { isUploading: true, isUploadFinished: true },
      "Uploads",
    ],
    [
      "a finished upload with a conversion",
      { isUploadingAndConversion: true, isUploadFinished: true },
      "Uploads",
    ],
    [
      "the open list of a finished upload with errors",
      { isUploading: true, isUploadFinished: true, uploadErrorsCount: 1 },
      "Uploaded",
    ],
  ])("of %s", (_, state, title) => {
    renderPanel(state);

    expect(screen.getByRole("heading")).toHaveTextContent(title);
  });
});
