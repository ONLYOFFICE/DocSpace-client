// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it, expect } from "vitest";

import { showsNavigationButton } from "../navigationButton";

const ownRoomWithLink = {
  canCopySharedLink: true,
  canRead: true,
  isShared: true,
  isRootRooms: true,
};

// Spec: private-rooms/room-membership, "The header button of a private room follows the portal's setting of links"
describe("showsNavigationButton", () => {
  it("Portal forbids the links", () => {
    expect(
      showsNavigationButton({
        ...ownRoomWithLink,
        isPrivate: true,
        privateRoomLinks: false,
      }),
    ).toBe(false);
  });

  it("Portal allows the links", () => {
    expect(
      showsNavigationButton({
        ...ownRoomWithLink,
        isPrivate: true,
        privateRoomLinks: true,
      }),
    ).toBe(true);
  });

  it("Room that is not private: the setting does not hide the button", () => {
    expect(
      showsNavigationButton({ ...ownRoomWithLink, privateRoomLinks: false }),
    ).toBe(true);
  });

  it("Room without a link, archived room or no right to copy: no button", () => {
    expect(showsNavigationButton({ ...ownRoomWithLink, isShared: false })).toBe(
      false,
    );
    expect(showsNavigationButton({ ...ownRoomWithLink, isArchive: true })).toBe(
      false,
    );
    expect(
      showsNavigationButton({ ...ownRoomWithLink, canCopySharedLink: false }),
    ).toBe(false);
  });
});
