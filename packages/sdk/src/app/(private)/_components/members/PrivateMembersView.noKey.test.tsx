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

const member = (id: string) => ({
  access: 2,
  canEditAccess: false,
  isOwner: false,
  sharedTo: { id, displayName: id, email: `${id}@example.com` },
});

const mocks = vi.hoisted(() => ({
  getRoomMembers: vi.fn(),
  getRoomEncryptionKeys: vi.fn(),
  toastr: { error: vi.fn() },
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@docspace/shared/api", () => ({
  default: { rooms: { getRoomMembers: mocks.getRoomMembers } },
}));

vi.mock("@docspace/shared/api/privacy", () => ({
  getRoomEncryptionKeys: mocks.getRoomEncryptionKeys,
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: mocks.toastr,
}));

vi.mock(
  "@docspace/shared/services/private-room/room-member-flows",
  () => ({ loadPendingAccess: vi.fn(async () => undefined) }),
);

vi.mock("./PrivateMemberUser", () => ({
  default: ({ userId, hasNoKey }: { userId: string; hasNoKey?: boolean }) =>
    hasNoKey ? <span data-testid={`no_key_${userId}`} /> : null,
}));

vi.mock(
  "@/app/(docspace)/_components/info-panel/views/Members/sub-components/EmptyContainer",
  () => ({ default: () => null }),
);

import PrivateMembersView from "./PrivateMembersView";

// Spec: private-rooms/sdk-surface, "SDK marks a member without a key in the members list"
describe("PrivateMembersView: member without a key", () => {
  let root: Root | null = null;
  let container: HTMLDivElement;

  const show = async () => {
    container = document.createElement("div");
    root = createRoot(container);
    await act(async () => {
      root?.render(<PrivateMembersView roomId={9100} currentUserId="u-me" />);
    });
  };

  const marked = (id: string) =>
    container.querySelector(`[data-testid="no_key_${id}"]`) !== null;

  beforeEach(() => {
    mocks.getRoomMembers.mockImplementation(async () => ({
      items: [member("ann"), member("bob")],
      total: 2,
    }));
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
  });

  it("Member who reset the key, Member with a key", async () => {
    mocks.getRoomEncryptionKeys.mockImplementation(async () => [
      { userId: "ann", publicKey: "pk-ann" },
    ]);

    await show();

    expect(mocks.getRoomEncryptionKeys).toHaveBeenCalledWith(9100);
    expect(marked("bob")).toBe(true);
    expect(marked("ann")).toBe(false);
  });

  it("Key list not read", async () => {
    mocks.getRoomEncryptionKeys.mockImplementation(async () => {
      throw new Error("403");
    });

    await show();

    expect(marked("ann")).toBe(false);
    expect(marked("bob")).toBe(false);
    expect(mocks.toastr.error).not.toHaveBeenCalled();
  });

  it("Entry of a link in the key list", async () => {
    mocks.getRoomEncryptionKeys.mockImplementation(async () => [
      { userId: "ann", publicKey: "pk-ann" },
      { userId: "bob", publicKey: "pk-link", isLink: true },
    ]);

    await show();

    expect(marked("bob")).toBe(true);
  });
});
