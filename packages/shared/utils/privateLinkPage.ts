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

/**
 * The page a visitor of an external link of a private item opens. The other
 * pages of a link send such a link here: they would ask for an ordinary
 * password, which the link does not take. The secret after `#` is not part
 * of the address built here; a redirect of the server keeps it, and a
 * navigation of the page adds it again.
 *
 * Spec: private-rooms/file-operations, "A visitor opens an external link without an account"
 */
export const PRIVATE_LINK_PAGE_PATH = "/share/encrypted";

/**
 * Whether the path is the page of a visitor, with or without a closing
 * slash. The first script of the client's index.html holds the same pattern,
 * since it runs before any module; private-link-policy.test.ts keeps the two
 * in step.
 *
 * Spec: private-rooms/encryption-core, "The page of a visitor is one page with and without a closing slash"
 */
// shortcut: `private` is the former path, redirected in 4.1; drop it with that redirect.
export const isPrivateLinkPage = (pathname: string): boolean =>
  /\/share\/(encrypted|private)\/?$/.test(pathname);

export const getPrivateLinkPagePath = (
  key: string,
  folderId?: string | number | null,
): string => {
  const params = new URLSearchParams({ key });
  if (folderId) params.set("folder", String(folderId));
  return `${PRIVATE_LINK_PAGE_PATH}?${params.toString()}`;
};
