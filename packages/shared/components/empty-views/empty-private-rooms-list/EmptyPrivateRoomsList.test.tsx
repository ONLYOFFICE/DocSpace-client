// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HasRecoveryKeyContext } from "../../../context/recovery-key";
import EmptyPrivateRoomsList from "./index";

describe("Texts about who can open the files have a wording for a portal with a recovery key: the empty list of private rooms", () => {
  const renderList = (hasRecoveryKey: boolean) =>
    render(
      <HasRecoveryKeyContext.Provider value={hasRecoveryKey}>
        <EmptyPrivateRoomsList />
      </HasRecoveryKeyContext.Provider>,
    );

  it("Without a recovery key the text is the former one", () => {
    renderList(false);

    expect(
      screen.getByText("Common:PrivateRoomsListEmptyDescription"),
    ).toBeInTheDocument();
  });

  it("With a recovery key the text is the new one", () => {
    renderList(true);

    expect(
      screen.getByText("Common:PrivateRoomsListEmptyDescriptionWithRecoveryKey"),
    ).toBeInTheDocument();
  });
});
