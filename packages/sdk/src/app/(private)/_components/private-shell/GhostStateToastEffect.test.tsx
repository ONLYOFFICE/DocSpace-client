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
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const env = vi.hoisted(() => ({
  handler: null as null | (() => void),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  Trans: () => null,
}));

vi.mock("@docspace/shared/services/encryption/ghost-state-notifier", () => ({
  registerGhostStateHandler: (handler: () => void) => {
    env.handler = handler;
  },
  clearGhostStateHandler: () => {
    env.handler = null;
  },
}));

vi.mock("@onlyoffice/apps-ui-kit/components/link", () => ({
  Link: () => null,
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { warning: vi.fn(), clear: vi.fn(), info: vi.fn() },
}));

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { HasRecoveryKeyContext } from "@docspace/shared/context/recovery-key";

import GhostStateToastEffect from "./GhostStateToastEffect";

describe("GhostStateToastEffect", () => {
  let root: Root | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    root = createRoot(document.createElement("div"));
    act(() => root?.render(<GhostStateToastEffect />));
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    vi.restoreAllMocks();
  });

  const clickReset = () => {
    act(() => env.handler?.());
    const toast = vi.mocked(toastr.warning).mock.calls[0][0] as React.ReactElement<{
      components: React.ReactElement<{ onClick: () => void }>[];
    }>;
    act(() => toast.props.components[0].props.onClick());
  };

  it("Unreadable file", () => {
    act(() => env.handler?.());

    expect(toastr.warning).toHaveBeenCalledTimes(1);
    const toast = vi.mocked(toastr.warning).mock.calls[0][0] as React.ReactElement<{
      i18nKey: string;
    }>;
    expect(toast.props.i18nKey).toBe("Common:GhostStateDetected");
  });

  it("Unreadable file: unmount clears the handler", () => {
    expect(env.handler).not.toBeNull();

    act(() => root?.unmount());
    root = null;

    expect(env.handler).toBeNull();
  });

  it("Reset link of the ghost-state toast", () => {
    const open = vi.spyOn(window, "open").mockReturnValue({} as Window);

    clickReset();

    expect(toastr.clear).toHaveBeenCalled();
    expect(open).toHaveBeenCalledWith(
      `${window.location.origin}/profile/encryption`,
      "_blank",
    );
    expect(toastr.info).not.toHaveBeenCalled();
  });

  it("Reset link of the ghost-state toast: the new tab is refused", () => {
    vi.spyOn(window, "open").mockReturnValue(null);

    clickReset();

    expect(toastr.info).toHaveBeenCalledWith(
      "Common:EncryptionKeysManagedInProfile",
    );
  });
});

describe("Texts that say access cannot be restored have a wording for a portal with a recovery key: SDK ghost-state toast", () => {
  const keyWith = (hasRecoveryKey: boolean) => {
    vi.clearAllMocks();
    const root = createRoot(document.createElement("div"));
    act(() =>
      root.render(
        <HasRecoveryKeyContext.Provider value={hasRecoveryKey}>
          <GhostStateToastEffect />
        </HasRecoveryKeyContext.Provider>,
      ),
    );
    act(() => env.handler?.());
    act(() => root.unmount());
    return (
      vi.mocked(toastr.warning).mock.calls[0][0] as React.ReactElement<{
        i18nKey: string;
      }>
    ).props.i18nKey;
  };

  it("Without a recovery key the text is the former one", () => {
    expect(keyWith(false)).toBe("Common:GhostStateDetected");
  });

  it("With a recovery key the text is the new one", () => {
    expect(keyWith(true)).toBe("Common:GhostStateDetectedWithRecoveryKey");
  });
});
