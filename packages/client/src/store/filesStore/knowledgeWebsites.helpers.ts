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

import { getUserById } from "@docspace/shared/api/people";
import type { TKnowledgeWebsite } from "@docspace/shared/api/files/types";
import type { TCreatedBy } from "@docspace/shared/types";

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

export const isWebsiteItem = (
  item?: { isWebsite?: boolean } | null,
): boolean => !!item?.isWebsite;

/**
 * A selection without its websites. Download, copy and move work on files and
 * folders by id; a website's row id is neither, so every place that turns a
 * selection into ids for those operations goes through this first.
 */
export const withoutWebsites = <T extends { isWebsite?: boolean }>(
  items: T[],
): T[] =>
  items.some((item) => isWebsiteItem(item))
    ? items.filter((item) => !isWebsiteItem(item))
    : items;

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
 * host, at most 2048 characters. An address typed without its scheme gets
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
    const { protocol, hostname, href } = new URL(address);
    const isHttp = protocol === "http:" || protocol === "https:";

    if (!isHttp || !hostname) return null;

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
};

/**
 * The list rows of the websites. A website is deleted by who added it and by
 * who manages the knowledge base; nothing else a file allows applies to it,
 * so every other right stays off and the bulk actions skip it.
 */
export const buildWebsiteItems = (
  websites: TKnowledgeWebsite[],
  { roomId, userId, canEditRoom }: BuildWebsiteItemsDeps,
): TItem[] =>
  websites.map((website) => {
    const canDelete =
      canEditRoom || (!!userId && website.createdBy?.id === userId);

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

type TKnowledgeWebsiteEvent = {
  cmd?: "create" | "delete";
  id?: number;
  roomId?: number;
  /** The website as JSON for "create"; who added it comes as an id alone. */
  data?: string | null;
};

/**
 * The websites another member added, whose rows wait for that member's name:
 * the event names who added a website by id alone, and a row is not shown
 * without the name its "Added by" cell reads. An id leaves the set when its
 * row is added, or when the website is deleted before that.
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
export function wsModifyKnowledgeWebsiteImpl(
  self: FilesStore,
  opt?: TKnowledgeWebsiteEvent,
) {
  if (!opt || opt.id === undefined) return;

  const websiteId = opt.id;
  const pending = getPendingWebsites(self);

  // Deleted before its row was added: the row is not added at all.
  if (opt.cmd === "delete") pending.delete(websiteId);

  if (String(opt.roomId) !== String(self.selectedFolderStore.id)) return;
  if (self.clientLoadingStore.isLoading) return;

  if (opt.cmd === "delete") {
    self.removeWebsites([websiteId]);
    return;
  }

  if (opt.cmd !== "create" || !opt.data) return;
  if (pending.has(websiteId)) return;
  if (self.websites.some((w) => w.id === websiteId)) return;

  let website: TKnowledgeWebsite;
  try {
    website = JSON.parse(opt.data) as TKnowledgeWebsite;
  } catch {
    return;
  }

  // A filtered list shows what the server matched: it is not guessed here.
  if (self.isFiltered) return;

  const creatorId = website.createdBy?.id;
  const me = self.userStore.user;

  if (!creatorId || me?.id === creatorId) {
    if (creatorId && me) {
      website.createdBy = {
        ...website.createdBy,
        displayName: me.displayName,
        avatarSmall: me.avatarSmall,
        hasAvatar: me.hasAvatar,
        profileUrl: me.profileUrl,
      } as TCreatedBy;
    }

    self.addWebsite(website);
    return;
  }

  // Another member's website: the row is added once the name is known, or
  // without it when the member cannot be read.
  const roomId = opt.roomId;
  pending.add(websiteId);

  getUserById(creatorId, undefined, { skipForbidden: true })
    .then((user) => user ?? null)
    .catch(() => null)
    .then((user) => {
      if (!pending.delete(websiteId)) return;
      if (String(roomId) !== String(self.selectedFolderStore.id)) return;
      if (self.isFiltered) return;
      if (self.websites.some((w) => w.id === websiteId)) return;

      self.addWebsite({
        ...website,
        createdBy: {
          ...website.createdBy,
          id: creatorId,
          displayName: user?.displayName ?? "",
          avatarSmall: user?.avatarSmall,
          hasAvatar: user?.hasAvatar ?? false,
          profileUrl: user?.profileUrl,
        } as TCreatedBy,
      });
    });
}
