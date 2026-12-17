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

import { Section } from "./enums";

const PLUGIN_SECTION_SEGMENT = "p";

const SECTION_BASE_PATH: Record<Section, string> = {
  [Section.Files]: "",
  [Section.Accounts]: "/accounts",
  [Section.Settings]: "/portal-settings",
  [Section.DeveloperTools]: "/developer-tools",
};

export const appearsInSection = (
  appears: Section[] | undefined,
  section: Section,
) => (appears ? appears.includes(section) : section !== Section.DeveloperTools);

const getSectionBasePath = (section: Section) =>
  `${SECTION_BASE_PATH[section]}/${PLUGIN_SECTION_SEGMENT}`;

export const getPluginSectionPath = (section: Section, itemKey: string) =>
  `${getSectionBasePath(section)}/${encodeURIComponent(itemKey)}`;

const canonicalSegment = (segment: string) => {
  try {
    return encodeURIComponent(decodeURIComponent(segment));
  } catch {
    return segment;
  }
};

export const isPluginSectionPathActive = (
  pathname: string,
  section: Section,
  itemKey: string,
) => {
  const path = getPluginSectionPath(section, itemKey);
  const current = pathname.split("/").map(canonicalSegment).join("/");

  return current === path || current.startsWith(`${path}/`);
};

export const getPluginSectionRoute = (section: Section) =>
  `${getSectionBasePath(section)}/:itemKey`;

export const getPluginSectionByPath = (pathname: string) => {
  const sections = Object.keys(SECTION_BASE_PATH) as Section[];

  return (
    sections.find((section) =>
      pathname.startsWith(`${getSectionBasePath(section)}/`),
    ) ?? null
  );
};

export const isPluginSectionPath = (pathname: string) =>
  getPluginSectionByPath(pathname) !== null;
