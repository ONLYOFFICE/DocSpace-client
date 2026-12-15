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

import { ScopeGroup, ScopeType } from "../../../enums";
import { TScope } from "../types";

export const mockScopes: TScope[] = [
  {
    name: "accounts.self:read",
    group: ScopeGroup.profiles,
    type: ScopeType.read,
  },
  {
    name: "accounts.self:write",
    group: ScopeGroup.profiles,
    type: ScopeType.write,
  },
  {
    name: "accounts:read",
    group: ScopeGroup.accounts,
    type: ScopeType.read,
  },
  {
    name: "accounts:write",
    group: ScopeGroup.accounts,
    type: ScopeType.write,
  },
  {
    name: "ai:read",
    group: ScopeGroup.ai,
    type: ScopeType.read,
  },
  {
    name: "ai:write",
    group: ScopeGroup.ai,
    type: ScopeType.write,
  },
  {
    name: "claudeai",
    group: ScopeGroup.rooms,
    type: ScopeType.write,
  },
  {
    name: "files:read",
    group: ScopeGroup.files,
    type: ScopeType.read,
  },
  {
    name: "files:write",
    group: ScopeGroup.files,
    type: ScopeType.write,
  },
  {
    name: "rooms:read",
    group: ScopeGroup.rooms,
    type: ScopeType.read,
  },
  {
    name: "rooms:write",
    group: ScopeGroup.rooms,
    type: ScopeType.write,
  },
  {
    name: "openid",
    group: ScopeGroup.openid,
    type: ScopeType.openid,
  },
];
