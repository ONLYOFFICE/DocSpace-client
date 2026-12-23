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

import { act, render } from "@testing-library/react";
import { makeAutoObservable, runInAction } from "mobx";
import { describe, expect, it, vi } from "vitest";

import type { TTranslation } from "@docspace/shared/types";
import type UploadDataStore from "SRC_DIR/store/UploadDataStore";
import type { TUploadFile } from "SRC_DIR/store/UploadDataStore";
import {
  getUploadSummary,
  splitUploadHistory,
} from "SRC_DIR/store/uploadDataStore/errorGroups.helpers";

const { trans } = vi.hoisted(() => ({ trans: vi.fn() }));

vi.mock("react-i18next", () => ({
  Trans: (props: unknown) => {
    trans(props);
    return null;
  },
}));

import QuotaExceededToast from "../QuotaExceededToast";

const t = ((key: string) => key) as unknown as TTranslation;

const uploaded = { action: "uploaded" };
const converting = { action: "convert" };
const outOfSpace = { action: "upload", error: "quota", isQuotaError: true };

const lastValues = () => trans.mock.lastCall?.[0].values;

describe("QuotaExceededToast", () => {
  it("counts the uploaded files as the summary of the panel does, also after a password is asked", () => {
    const store = makeAutoObservable({
      uploadedFilesHistory: [
        uploaded,
        converting,
        outOfSpace,
      ] as unknown as TUploadFile[],
      get uploadSummary() {
        return getUploadSummary(
          splitUploadHistory(this.uploadedFilesHistory),
          [],
        );
      },
      setUploadPanelVisible: () => {},
    });

    render(
      <QuotaExceededToast
        t={t}
        uploadDataStore={store as unknown as UploadDataStore}
      />,
    );
    expect(lastValues()).toEqual({ uploaded: 1, total: 3 });

    act(() =>
      runInAction(() => {
        Object.assign(store.uploadedFilesHistory[1], {
          error: "password",
          needPassword: true,
        });
      }),
    );
    expect(lastValues()).toEqual({ uploaded: 1, total: 3 });

    act(() =>
      runInAction(() => {
        Object.assign(store.uploadedFilesHistory[1], {
          action: "converted",
          error: "",
        });
      }),
    );
    expect(lastValues()).toEqual({ uploaded: 2, total: 3 });
  });
});

describe("QuotaExceededToast link", () => {
  it("opens the panel from the second tag of the text, view details", () => {
    const setUploadPanelVisible = vi.fn();
    render(
      <QuotaExceededToast
        t={t}
        uploadDataStore={
          {
            uploadedFilesHistory: [],
            uploadSummary: { uploaded: 0 },
            setUploadPanelVisible,
          } as unknown as UploadDataStore
        }
      />,
    );

    const [count, details] = trans.mock.lastCall?.[0].components ?? [];
    expect(count.props.onClick).toBeUndefined();
    details.props.onClick();

    expect(setUploadPanelVisible).toHaveBeenCalledWith(true);
  });
});
