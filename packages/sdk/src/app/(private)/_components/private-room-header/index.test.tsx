// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import { HasRecoveryKeyContext } from "@docspace/shared/context/recovery-key";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const seen = vi.hoisted(() => ({ tooltip: undefined as unknown }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/app/(docspace)/_components/header", () => ({
  default: (props: { titleIconTooltip?: string }) => {
    seen.tooltip = props.titleIconTooltip;
    return null;
  },
}));

import PrivateRoomHeader from ".";

describe("Texts about who can open the files have a wording for a portal with a recovery key: the SDK room header", () => {
  const tooltipWith = (hasRecoveryKey: boolean) => {
    const root = createRoot(document.createElement("div"));
    act(() =>
      root.render(
        <HasRecoveryKeyContext.Provider value={hasRecoveryKey}>
          <PrivateRoomHeader
            {...({ current: { private: true } } as React.ComponentProps<
              typeof PrivateRoomHeader
            >)}
          />
        </HasRecoveryKeyContext.Provider>,
      ),
    );
    act(() => root.unmount());
    return seen.tooltip;
  };

  it("Without a recovery key the text is the former one", () => {
    expect(tooltipWith(false)).toBe("Common:PrivateRoomDescription");
  });

  it("With a recovery key the text is the new one", () => {
    expect(tooltipWith(true)).toBe(
      "Common:PrivateRoomDescriptionWithRecoveryKey",
    );
  });
});
