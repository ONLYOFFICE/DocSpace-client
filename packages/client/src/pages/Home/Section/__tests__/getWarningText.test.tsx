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

import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";

import { getWarningText } from "../getWarningText";

const t = ((key: string) => key) as never;

// The i18n key of the <Trans> the warning is.
const exceeded = (aiHubRoomKind?: "skillSet" | "knowledgeBase" | "agent" | null) =>
  (
    getWarningText({
      t,
      isRecycleBinFolder: false,
      isPersonalReadOnly: false,
      isRoomStorageQuotaExceeded: true,
      roomUsedSpace: 2048,
      roomQuotaLimit: 1024,
      aiHubRoomKind,
    }) as ReactElement<{ i18nKey: string }>
  ).props.i18nKey;

describe("getWarningText: storage limit exceeded", () => {
  it("names a room outside AI Chat", () => {
    expect(exceeded()).toBe("Common:RoomStorageLimitExceeded");
  });

  it("names a knowledge base and a skill set, not a room, inside AI Chat", () => {
    expect(exceeded("knowledgeBase")).toBe(
      "Common:KnowledgeBaseStorageLimitExceeded",
    );
    expect(exceeded("skillSet")).toBe("Common:SkillSetStorageLimitExceeded");
  });

  it("names an agent, not a room, inside AI Chat", () => {
    expect(exceeded("agent")).toBe("Common:AgentStorageLimitExceeded");
  });
});
