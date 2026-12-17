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

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const filesApi = vi.hoisted(() => ({
  getTemplateGalleryAvailable: vi.fn(),
}));

vi.mock("@docspace/shared/api/files", () => filesApi);

import { CATALOG_READY_TIMEOUT, useCatalogFrame } from "../useCatalogFrame";

const ORIGIN = "https://templates.onlyoffice.com";

let iframe: HTMLIFrameElement;

const post = (data: unknown, origin = ORIGIN) => {
  act(() => {
    window.dispatchEvent(
      new MessageEvent("message", {
        data,
        origin,
        source: iframe.contentWindow,
      }),
    );
  });
};

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

const renderFrame = (onPick = vi.fn(), origin: string | null = ORIGIN) =>
  renderHook(() =>
    useCatalogFrame({ origin, frameRef: { current: iframe }, onPick }),
  );

beforeEach(() => {
  vi.useFakeTimers();
  iframe = document.createElement("iframe");
  document.body.appendChild(iframe);
  filesApi.getTemplateGalleryAvailable.mockResolvedValue(true);
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("useCatalogFrame", () => {
  it("loads the catalog once the server says the gallery answers", async () => {
    const { result } = renderFrame();

    expect(result.current).toBe("checking");

    await flush();

    expect(result.current).toBe("loading");
  });

  it("Gallery the server cannot reach", async () => {
    filesApi.getTemplateGalleryAvailable.mockResolvedValue(false);

    const { result } = renderFrame();
    await flush();

    expect(result.current).toBe("unavailable");
  });

  it("loads the catalog when the check itself fails", async () => {
    filesApi.getTemplateGalleryAvailable.mockRejectedValue(new Error("500"));

    const { result } = renderFrame();
    await flush();

    expect(result.current).toBe("loading");
  });

  it("is unavailable without a gallery address", async () => {
    const { result } = renderFrame(vi.fn(), null);
    await flush();

    expect(result.current).toBe("unavailable");
    expect(filesApi.getTemplateGalleryAvailable).not.toHaveBeenCalled();
  });

  it("Catalog that does not load", async () => {
    const { result } = renderFrame();
    await flush();

    act(() => {
      vi.advanceTimersByTime(CATALOG_READY_TIMEOUT);
    });

    expect(result.current).toBe("networkError");
  });

  it("counts the timeout from the opening, the availability check included", async () => {
    let answer: (available: boolean) => void = () => {};
    filesApi.getTemplateGalleryAvailable.mockReturnValue(
      new Promise<boolean>((resolve) => {
        answer = resolve;
      }),
    );

    const { result } = renderFrame();

    act(() => {
      vi.advanceTimersByTime(CATALOG_READY_TIMEOUT);
    });

    expect(result.current).toBe("networkError");

    answer(true);
    await flush();

    expect(result.current).toBe("networkError");
  });

  it("is ready when the catalog reports it, and the timeout no longer fires", async () => {
    const { result } = renderFrame();
    await flush();

    post({ type: "ready" });

    expect(result.current).toBe("ready");

    act(() => {
      vi.advanceTimersByTime(CATALOG_READY_TIMEOUT);
    });

    expect(result.current).toBe("ready");
  });

  it("hands a pick of the catalog over", async () => {
    const onPick = vi.fn();
    renderFrame(onPick);
    await flush();

    post({
      type: "openTemplate",
      url: `${ORIGIN}/files/en/pdf/42.pdf`,
      name: "Lease.pdf",
    });

    expect(onPick).toHaveBeenCalledWith({
      url: `${ORIGIN}/files/en/pdf/42.pdf`,
      title: "Lease",
      ext: "pdf",
    });
  });

  it("Message from another origin", async () => {
    const onPick = vi.fn();
    renderFrame(onPick);
    await flush();

    post(
      {
        type: "openTemplate",
        url: `${ORIGIN}/files/en/pdf/42.pdf`,
        name: "Lease.pdf",
      },
      "https://evil.example",
    );

    expect(onPick).not.toHaveBeenCalled();
  });
});
