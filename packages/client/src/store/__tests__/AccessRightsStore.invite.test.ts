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


import { describe, expect, it } from "vitest";

import {
  EmployeeActivationStatus,
  EmployeeStatus,
  EmployeeType,
} from "@docspace/shared/enums";
import type { UserStore } from "@docspace/shared/store/UserStore";

import AccessRightsStore from "../AccessRightsStore";
import type SelectedFolderStore from "../SelectedFolderStore";

type TCaller = "owner" | "admin" | "roomAdmin" | "user" | "guest";

const makeStore = (caller: TCaller) => {
  const user = {
    id: "me",
    isOwner: caller === "owner",
    isAdmin: caller === "owner" || caller === "admin",
    isRoomAdmin: caller === "roomAdmin",
    isCollaborator: caller === "user",
    isVisitor: caller === "guest",
  };

  return new AccessRightsStore(
    {} as ConstructorParameters<typeof AccessRightsStore>[0],
    {} as SelectedFolderStore,
    { user } as unknown as UserStore,
  );
};

const ROLES = [
  EmployeeType.Admin,
  EmployeeType.RoomAdmin,
  EmployeeType.User,
  EmployeeType.Guest,
] as const;

// What UserController.ResendUserInvites lets each caller resend (Bug 85582): a user or a guest
// gets 403 for anyone but themselves, the rest is HasAccessInviteAsync.
const ALLOWED: Record<TCaller, EmployeeType[]> = {
  owner: [...ROLES],
  admin: [EmployeeType.RoomAdmin, EmployeeType.User, EmployeeType.Guest],
  roomAdmin: [EmployeeType.User, EmployeeType.Guest],
  user: [],
  guest: [],
};

describe("AccessRightsStore.canResendInviteTo", () => {
  for (const caller of Object.keys(ALLOWED) as TCaller[]) {
    for (const role of ROLES) {
      const expected = ALLOWED[caller].includes(role);

      it(`${caller} ${expected ? "may" : "may not"} resend an invite to ${EmployeeType[role]}`, () => {
        expect(makeStore(caller).canResendInviteTo(role)).toBe(expected);
      });
    }
  }
});

describe("AccessRightsStore.canInviteUser", () => {
  it("leaves a pending room admin out of a room admin's bulk invite", () => {
    const store = makeStore("roomAdmin");
    const pending = {
      id: "x",
      activationStatus: EmployeeActivationStatus.Pending,
      status: EmployeeStatus.Pending,
    };

    expect(
      store.canInviteUser({
        ...pending,
        role: EmployeeType.RoomAdmin,
      } as Parameters<typeof store.canInviteUser>[0]),
    ).toBe(false);
    expect(
      store.canInviteUser({
        ...pending,
        role: EmployeeType.User,
      } as Parameters<typeof store.canInviteUser>[0]),
    ).toBe(true);
  });
});
