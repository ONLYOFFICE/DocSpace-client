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

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { FrameAccessDenied, FrameStub } from ".";

vi.mock("@onlyoffice/apps-ui-kit/components/portal-logo/PortalLogo", () => ({
  default: () => <div data-testid="portal-logo" />,
}));

describe("FrameStub", () => {
  it("shows the logo, the illustration, the title and the description", () => {
    render(
      <FrameStub
        illustration={<div data-testid="illustration" />}
        title="Title"
        description="Description"
      />,
    );

    expect(screen.getByTestId("frame-stub")).toBeInTheDocument();
    expect(screen.getByTestId("portal-logo")).toBeInTheDocument();
    expect(screen.getByTestId("illustration")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Title" })).toBeInTheDocument();
    expect(screen.getByText("Description")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows the button only with a handler", async () => {
    const onButtonClick = vi.fn();

    render(
      <FrameStub
        illustration={null}
        title="Title"
        description="Description"
        buttonLabel="Refresh"
        onButtonClick={onButtonClick}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));

    expect(onButtonClick).toHaveBeenCalledTimes(1);
  });
});

describe("FrameAccessDenied", () => {
  let postMessage: MockInstance<Window["postMessage"]>;

  beforeEach(() => {
    postMessage = vi
      .spyOn(window.parent, "postMessage")
      .mockImplementation(() => {});
  });

  afterEach(() => {
    postMessage.mockRestore();
  });

  const sentEvents = () =>
    postMessage.mock.calls.map(
      ([message]) => JSON.parse(String(message)).eventReturnData?.event,
    );

  it("shows Access denied with the permissions text", () => {
    render(<FrameAccessDenied />);

    expect(screen.getByTestId("frame-access-denied")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Common:AccessDenied" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Common:NoPermissionToViewContent"),
    ).toBeInTheDocument();
  });

  it("tells the host the frame is ready and has no access", () => {
    render(<FrameAccessDenied />);

    expect(sentEvents()).toEqual(["onAppReady", "onNoAccess"]);
  });

  it("tells only about the lost access when the frame was ready before", () => {
    render(<FrameAccessDenied isAppReadySent />);

    expect(sentEvents()).toEqual(["onNoAccess"]);
  });
});