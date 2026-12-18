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

import { getKnowledgeWebsites } from "@docspace/shared/api/rooms";
import type { TKnowledgeWebsite } from "@docspace/shared/api/files/types";

import type { default as FilesStore } from "../FilesStore";
import type { TItem } from "./types";

/**
 * The websites of a knowledge base are rows of its list, next to its files,
 * but they are no files: their ids come from a sequence of their own and may
 * repeat a file's. A website row therefore carries a string id no file or
 * folder has, and keeps the server's id in `websiteId`.
 */
const WEBSITE_ITEM_ID_PREFIX = "website-";

/** The keys of a website's menu, in order; "delete" only for who may delete it. */
export const WEBSITE_CONTEXT_OPTIONS = [
  "open-website",
  "copy-website-address",
  "separator0",
  "show-info",
  "separator1",
  "delete",
] as const;

export const getWebsiteItemId = (websiteId: number) =>
  `${WEBSITE_ITEM_ID_PREFIX}${websiteId}`;

// Any list item is accepted: the file types of the stores do not declare
// isWebsite, only the rows built by buildWebsiteItems carry it.
export const isWebsiteItem = (item?: object | null): boolean =>
  !!(item as { isWebsite?: boolean } | null | undefined)?.isWebsite;

/**
 * A selection without its websites. Download, copy and move work on files and
 * folders by id; a website's row id is neither, so every place that turns a
 * selection into ids for those operations goes through this first.
 */
export const withoutWebsites = <T extends object>(
  items: T[],
): T[] =>
  items.some((item) => isWebsiteItem(item))
    ? items.filter((item) => !isWebsiteItem(item))
    : items;

/**
 * Whether an action that skips websites (download, copy, move) may run on a
 * selection: every item but the websites must allow it. A selection of
 * websites only has nothing to act on; an empty one is judged as before, by
 * the callers' own selection checks.
 */
export const canActOnNonWebsites = <T extends object>(
  selection: T[],
  predicate: (item: T) => unknown,
): boolean => {
  const rest = withoutWebsites(selection);

  if (rest.length === 0 && selection.length > 0) return false;

  return rest.every((item) => !!predicate(item));
};

/**
 * The address as the list shows it: without its scheme. The slash that closes
 * a bare host goes too; the one that closes a path stays, as the server holds
 * "example.com/docs" and "example.com/docs/" as two websites and their rows
 * must not read the same.
 */
export const getWebsiteTitle = (url: string) =>
  url.replace(/^https?:\/\//i, "").replace(/^([^/?#]+)\/$/, "$1");

/** The server's limit on the length of an address. */
export const MAX_WEBSITE_URL_LENGTH = 2048;

/**
 * The address as the server takes it: an absolute http or https URL with a
 * host and without a user name, at most 2048 characters. An address typed without its scheme gets
 * https. `null` when it is none of that.
 *
 * The address is sent in the form the URL parser gives it, so that one page
 * typed in two ways ("Example.com" and "example.com/") is one website to the
 * server, which compares addresses as text and answers 409 to the second.
 */
export const normalizeWebsiteUrl = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const address = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const { protocol, hostname, username, password, href } = new URL(address);
    const isHttp = protocol === "http:" || protocol === "https:";

    if (!isHttp || !hostname || username || password) return null;

    return href.length > MAX_WEBSITE_URL_LENGTH ? null : href;
  } catch {
    return null;
  }
};

export type BuildWebsiteItemsDeps = {
  /** The open knowledge base. */
  roomId?: number | string | null;
  userId?: string;
  /** The caller manages the knowledge base, so may delete any website of it. */
  canEditRoom: boolean;
  /** The caller may add to the knowledge base, so may delete what they added. */
  canCreate: boolean;
};

/**
 * The list rows of the websites. A website is deleted by who manages the
 * knowledge base, and by who added it while they may still add to it; nothing else a file allows applies to it,
 * so every other right stays off and the bulk actions skip it.
 */
export const buildWebsiteItems = (
  websites: TKnowledgeWebsite[],
  { roomId, userId, canEditRoom, canCreate }: BuildWebsiteItemsDeps,
): TItem[] =>
  websites.map((website) => {
    const canDelete =
      canEditRoom ||
      (canCreate && !!userId && website.createdBy?.id === userId);

    return {
      id: getWebsiteItemId(website.id),
      websiteId: website.id,
      isWebsite: true,
      url: website.url,
      title: getWebsiteTitle(website.url),
      href: website.url,
      created: website.created,
      createdBy: website.createdBy,
      isFolder: false,
      fileExst: "",
      folderId: typeof roomId === "number" ? roomId : undefined,
      security: { Read: true, Delete: canDelete },
      contextOptions: WEBSITE_CONTEXT_OPTIONS.filter(
        (option) => canDelete || (option !== "delete" && option !== "separator1"),
      ),
    } as TItem;
  });

export type TKnowledgeWebsiteEvent = {
  cmd?: "create" | "delete";
  id?: number;
  roomId?: number;
};

/**
 * The added websites that are being read: the event names a website by id
 * alone. An id leaves the set when its website is read, or when the website is
 * deleted before that.
 */
const pendingWebsites = new WeakMap<FilesStore, Set<number>>();

const getPendingWebsites = (self: FilesStore) => {
  let pending = pendingWebsites.get(self);
  if (!pending) {
    pending = new Set<number>();
    pendingWebsites.set(self, pending);
  }
  return pending;
};

/**
 * `s:modify-knowledge-website`: a website was added to a knowledge base or
 * deleted from it. Only the open knowledge base is concerned; the websites
 * this client added or deleted itself are already in place.
 */
export async function wsModifyKnowledgeWebsiteImpl(
  self: FilesStore,
  opt?: TKnowledgeWebsiteEvent,
) {
  if (!opt || opt.id === undefined || opt.roomId === undefined) return;

  const { id: websiteId, roomId } = opt;
  const pending = getPendingWebsites(self);

  // Deleted before its row was added: the row is not added at all.
  if (opt.cmd === "delete") pending.delete(websiteId);

  const isOpen = () => String(roomId) === String(self.selectedFolderStore.id);
  const isListed = () => self.websites.some((w) => w.id === websiteId);

  if (!isOpen() || self.clientLoadingStore.isLoading) return;

  if (opt.cmd === "delete") {
    self.removeWebsites([websiteId]);
    return;
  }

  // A filtered list shows what the server matched: it is not guessed here.
  if (opt.cmd !== "create" || self.isFiltered) return;
  if (pending.has(websiteId) || isListed()) return;

  pending.add(websiteId);

  // The newest websites come first, so the added one is on the first page.
  // When they cannot be read, the row waits for the next load of the list.
  const websites = await getKnowledgeWebsites(roomId).catch(() => []);

  if (!pending.delete(websiteId)) return;
  if (!isOpen() || self.isFiltered || isListed()) return;

  const website = websites.find((w) => w.id === websiteId);
  if (website) self.addWebsite(website);
}
