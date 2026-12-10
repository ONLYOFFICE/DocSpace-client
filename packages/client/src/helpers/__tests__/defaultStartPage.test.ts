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

import { beforeEach, describe, expect, it, vi } from "vitest";

import { FolderType } from "@docspace/shared/enums";

import { isOAuthFrame } from "@docspace/shared/utils/oauthToken";

import {
  getDefaultStartPageUrl,
  getEffectiveDefaultFolderType,
  isStartPageAvailable,
} from "../defaultStartPage";

vi.mock("@docspace/shared/utils/oauthToken", () => ({
  isOAuthFrame: vi.fn(() => false),
}));

const mockedIsOAuthFrame = vi.mocked(isOAuthFrame);

beforeEach(() => {
  mockedIsOAuthFrame.mockReturnValue(false);
});

// FolderType.DEFAULT is 0, so every fallback has to be written with ?? rather
// than ||: Home is a real choice, not an absent one.
describe("getEffectiveDefaultFolderType", () => {
  it("falls back to Home when the portal has no stored value", () => {
    expect(getEffectiveDefaultFolderType(undefined)).toBe(FolderType.DEFAULT);
  });

  it("keeps Home when it is the stored value", () => {
    expect(getEffectiveDefaultFolderType(FolderType.DEFAULT)).toBe(
      FolderType.DEFAULT,
    );
  });

  it("keeps a section that is still available", () => {
    expect(getEffectiveDefaultFolderType(FolderType.Rooms)).toBe(
      FolderType.Rooms,
    );
  });

  it("falls back to Home for a guest whose value is the Files section", () => {
    expect(
      getEffectiveDefaultFolderType(FolderType.USER, { isGuest: true }),
    ).toBe(FolderType.DEFAULT);
  });
});

describe("getDefaultStartPageUrl", () => {
  it("opens the Overview when the value is Home", () => {
    expect(getDefaultStartPageUrl(FolderType.DEFAULT)).toBe("/dashboard");
  });

  it("opens the chosen section", () => {
    expect(getDefaultStartPageUrl(FolderType.Rooms)).toBe(
      "/rooms/shared/filter",
    );
  });

  it("does not route a guest to the Files section", () => {
    expect(getDefaultStartPageUrl(FolderType.USER, { isGuest: true })).toBe(
      "/dashboard",
    );
  });

  it("opens the AI rooms section while AI is on, and Home otherwise", () => {
    expect(
      getDefaultStartPageUrl(FolderType.AiHub, { aiServicesEnabled: true }),
    ).toBe("/ai-rooms/filter");
    expect(getDefaultStartPageUrl(FolderType.AiHub)).toBe("/dashboard");
    expect(
      getDefaultStartPageUrl(FolderType.AiHub, {
        aiServicesEnabled: true,
        isGuest: true,
      }),
    ).toBe("/dashboard");
  });

  it("Default page setting: opens the Private list while the section is available", () => {
    expect(
      getDefaultStartPageUrl(FolderType.PrivateRooms, {
        isPrivateRoomsSectionAvailable: true,
      }),
    ).toBe("/encrypted-rooms/filter");
  });

  it("Section not available: a start page set to Private opens Rooms", () => {
    expect(getDefaultStartPageUrl(FolderType.PrivateRooms)).toBe(
      "/rooms/shared/filter",
    );
    expect(isStartPageAvailable(FolderType.PrivateRooms)).toBe(false);
    expect(
      isStartPageAvailable(FolderType.PrivateRooms, {
        isPrivateRoomsSectionAvailable: true,
      }),
    ).toBe(true);
  });

  it("opens Rooms instead of the Overview inside an OAuth frame", () => {
    mockedIsOAuthFrame.mockReturnValue(true);

    expect(getDefaultStartPageUrl(undefined)).toBe("/rooms/shared/filter");
  });

  it("honours an explicit section inside an OAuth frame", () => {
    mockedIsOAuthFrame.mockReturnValue(true);

    expect(getDefaultStartPageUrl(FolderType.Forms)).toBe("/forms/filter");
  });
});

// Bug 84835: a section switched off in Settings -> Apps is no start page.
describe("sections switched off in Settings -> Apps", () => {
  it("offers Rooms and Forms while nothing says they are off", () => {
    expect(isStartPageAvailable(FolderType.Rooms)).toBe(true);
    expect(isStartPageAvailable(FolderType.Forms)).toBe(true);
  });

  it("does not offer Rooms or Forms once their app is off", () => {
    expect(
      isStartPageAvailable(FolderType.Rooms, {
        isRoomsSectionAvailable: false,
      }),
    ).toBe(false);
    expect(
      isStartPageAvailable(FolderType.Forms, {
        isFormsSectionAvailable: false,
      }),
    ).toBe(false);
  });

  it("opens Home when the saved section is switched off", () => {
    expect(
      getEffectiveDefaultFolderType(FolderType.Rooms, {
        isRoomsSectionAvailable: false,
      }),
    ).toBe(FolderType.DEFAULT);
    expect(
      getEffectiveDefaultFolderType(FolderType.Forms, {
        isFormsSectionAvailable: false,
      }),
    ).toBe(FolderType.DEFAULT);
  });

  it("opens Home for Private when Rooms is switched off too", () => {
    expect(
      getEffectiveDefaultFolderType(FolderType.PrivateRooms, {
        isRoomsSectionAvailable: false,
      }),
    ).toBe(FolderType.DEFAULT);
  });
});
