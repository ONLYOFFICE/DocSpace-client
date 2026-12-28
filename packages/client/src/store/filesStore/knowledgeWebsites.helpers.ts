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

import { runInAction } from "mobx";

import api from "@docspace/shared/api";
import { getKnowledgeWebsites } from "@docspace/shared/api/rooms";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { SortByFieldName, VectorizationStatus } from "@docspace/shared/enums";
import { getWebsiteDisplayUrl } from "@docspace/shared/utils/website-url";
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

/**
 * The keys of a website's menu, in order; "vectorization" only while the
 * website may be indexed again, "delete" only for who may delete it.
 */
export const WEBSITE_CONTEXT_OPTIONS = [
  "open-website",
  "copy-website-address",
  "vectorization",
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

const withoutScheme = (url: string) => url.replace(/^https?:\/\//i, "");

/**
 * The address as the list shows it: without its scheme. The slash that closes
 * a bare host goes too; the one that closes a path stays, as the server holds
 * "example.com/docs" and "example.com/docs/" as two websites and their rows
 * must not read the same. A host stored in Punycode reads in Unicode.
 */
export const getWebsiteTitle = (url: string) =>
  withoutScheme(getWebsiteDisplayUrl(url)).replace(/^([^/?#]+)\/$/, "$1");

const getPageTitle = ({ title, url }: TKnowledgeWebsite) =>
  title && title !== url ? title : null;

/** The server's limit on the length of an address. */
export const MAX_WEBSITE_URL_LENGTH = 2048;

/**
 * The address as the server takes it: an absolute http or https URL with a
 * host and without a user name, at most 2048 characters. An address typed
 * without its scheme gets https. Otherwise the reason it is none of that:
 * `tooLong` when only its length is wrong — the parser may lengthen what was
 * typed (the scheme, percent-encoding, Punycode), so a typed address within
 * the input's limit can still be too long — and `invalid` for the rest.
 *
 * The address is sent in the form the URL parser gives it, so that one page
 * typed in two ways ("Example.com" and "example.com/") is one website to the
 * server, which compares addresses as text and answers 409 to the second.
 */
export const parseWebsiteUrl = (
  value: string,
): { url: string } | { error: "invalid" | "tooLong" } => {
  const trimmed = value.trim();
  if (!trimmed) return { error: "invalid" };

  const address = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const { protocol, hostname, username, password, href } = new URL(address);
    const isHttp = protocol === "http:" || protocol === "https:";

    if (!isHttp || !hostname || username || password) {
      return { error: "invalid" };
    }

    return href.length > MAX_WEBSITE_URL_LENGTH
      ? { error: "tooLong" }
      : { url: href };
  } catch {
    return { error: "invalid" };
  }
};

/**
 * Where a website goes among the loaded ones, in the order the server pages
 * them (`KnowledgeWebsiteQueries`): for Name by the page's title, or by the
 * stored address without its scheme while there is none, by the id of who
 * added it for Author, by creation for every other field, each with the id
 * as the tie-break. A field the server does not sort websites by falls back
 * to creation, so the newest website is first only while the order is
 * descending.
 */
export const getWebsiteInsertIndex = (
  websites: TKnowledgeWebsite[],
  website: TKnowledgeWebsite,
  sortBy?: string | null,
  sortOrder?: string | null,
): number => {
  const sign = sortOrder === "ascending" ? 1 : -1;
  const keyOf = (w: TKnowledgeWebsite): string | number =>
    sortBy === SortByFieldName.Name
      ? (getPageTitle(w) ?? withoutScheme(w.url)).toLowerCase()
      : sortBy === SortByFieldName.Author
        ? (w.createdBy?.id ?? "").toLowerCase()
        : // Creation: ids grow with it, and the id breaks ties anyway.
          (w.created ? Date.parse(w.created) : 0) || 0;

  const compare = (a: TKnowledgeWebsite, b: TKnowledgeWebsite) => {
    const ka = keyOf(a);
    const kb = keyOf(b);
    if (ka !== kb) return (ka < kb ? -1 : 1) * sign;
    return (a.id - b.id) * sign;
  };

  const index = websites.findIndex((w) => compare(website, w) < 0);
  return index === -1 ? websites.length : index;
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

    const canIndexAgain = !!website.security?.Vectorization;

    return {
      id: getWebsiteItemId(website.id),
      websiteId: website.id,
      isWebsite: true,
      url: website.url,
      title: getPageTitle(website) ?? getWebsiteTitle(website.url),
      href: website.url,
      created: website.created,
      createdBy: website.createdBy,
      isFolder: false,
      fileExst: "",
      folderId: typeof roomId === "number" ? roomId : undefined,
      vectorizationStatus: website.vectorizationStatus,
      security: { Read: true, Delete: canDelete, Vectorization: canIndexAgain },
      contextOptions: WEBSITE_CONTEXT_OPTIONS.filter(
        (option) =>
          (canIndexAgain || option !== "vectorization") &&
          (canDelete || (option !== "delete" && option !== "separator1")),
      ),
    } as TItem;
  });

/**
 * A website with the indexing state the server reports: an event carries no
 * rights, so whether it may be indexed again is judged here as the
 * server does, by who may add a website to the knowledge base and a failed
 * indexing.
 * An indexing that is reported running is held by a task.
 */
export const withVectorizationStatus = (
  website: TKnowledgeWebsite,
  vectorizationStatus: VectorizationStatus,
  canCreateWebsite: boolean,
  title?: string,
): TKnowledgeWebsite => ({
  ...website,
  title: title ?? website.title,
  vectorizationStatus,
  security: {
    ...website.security,
    Vectorization:
      canCreateWebsite && vectorizationStatus === VectorizationStatus.Failed,
  },
});

export type TKnowledgeWebsiteEvent = {
  cmd?: "create" | "delete" | "update";
  id?: number;
  roomId?: number;
  /** With `update`: the indexing of the website ended or started again. */
  vectorizationStatus?: VectorizationStatus;
  title?: string;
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
 * The websites the server reported deleted and the knowledge base they were
 * in, until their rows are removed together. Several websites are deleted by
 * a call each, and each call is reported on its own.
 */
const deletedWebsites = new WeakMap<
  FilesStore,
  { roomId: number; ids: Set<number> }
>();

/**
 * Removes the rows of the websites reported deleted since the last time, in
 * one step. The rest of the list is read from the number of loaded rows, and
 * that number is right only when every deletion is counted: read after each
 * event, the items between two answers were skipped, and the next page did
 * not hold them either.
 */
export function removeDeletedWebsitesImpl(self: FilesStore) {
  const deleted = deletedWebsites.get(self);
  if (!deleted) return;

  deletedWebsites.delete(self);

  if (String(deleted.roomId) !== String(self.selectedFolderStore.id)) return;

  const listed = self.websites
    .map((w) => w.id)
    .filter((id) => deleted.ids.has(id));

  // A website that is not loaded changes the total alone: one item is read
  // for the server to tell it.
  if (listed.length > 0) self.removeWebsites(listed);
  else if (self.hasMoreFiles) fetchShiftedItems(self, self.filesList.length, 1);
}

/**
 * `s:modify-knowledge-website`: a website was added to a knowledge base,
 * deleted from it, or its indexing ended or started again. Only the open
 * knowledge base is concerned; the websites this client added or deleted
 * itself are already in place.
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

  // The Details count the websites of the whole base, while the rows below
  // follow the loaded and filtered list: a website outside of it changes the
  // number too, so it is read again from the server.
  if (opt.cmd === "create" || opt.cmd === "delete")
    self.debounceSyncSelectedFolderCounts();

  if (opt.cmd === "delete") {
    const deleted = deletedWebsites.get(self);

    if (deleted && String(deleted.roomId) === String(roomId))
      deleted.ids.add(websiteId);
    else deletedWebsites.set(self, { roomId, ids: new Set([websiteId]) });

    self.debounceRemoveWebsites();
    return;
  }

  if (opt.cmd === "update") {
    if (opt.vectorizationStatus !== undefined)
      self.updateWebsiteVectorizationStatus(
        websiteId,
        opt.vectorizationStatus,
        opt.title,
      );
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

/** The read of the items the server moved up, while it is on its way. */
const shiftedReads = new WeakMap<FilesStore, Promise<void>>();

/** The last read of the items the server moved up that failed, and its list. */
const failedReads = new WeakMap<
  FilesStore,
  { startIndex: number; count: number; list: string }
>();

/**
 * What tells one list from another: the open folder and what the list is
 * searched, filtered and sorted by. The page and the total are left out, as
 * they change while the same list is read on.
 */
const listKey = (self: FilesStore) => {
  const filter = self.filter.clone();
  filter.page = 0;
  filter.startIndex = null;
  filter.total = 0;

  return `${self.selectedFolderStore.id}?${filter.toUrlParams()}`;
};

/**
 * Brings the list in line with the server before its next page is asked
 * for: removes the rows of the websites reported deleted without waiting
 * for the pause after the last event, and returns the read of the items
 * that moved up, if one is on its way. The next page starts at the number of
 * items the list had: asked for while the rows of deleted websites were
 * still listed, it skipped the items that moved into the loaded range, and
 * the read that followed did not hold them either. Returns null when there
 * is nothing to wait for.
 */
export function settleDeletedWebsitesImpl(
  self: FilesStore,
): Promise<void> | null {
  removeDeletedWebsitesImpl(self);

  // A read that failed left the items that moved up unread, and the
  // deletions it followed are no longer kept: it is tried again first.
  const failed = failedReads.get(self);
  if (failed) {
    failedReads.delete(self);
    if (failed.list === listKey(self))
      fetchShiftedItems(self, failed.startIndex, failed.count);
  }

  return shiftedReads.get(self) ?? null;
}

/**
 * Whether the read of the items that moved up has failed and was not made
 * up for: the next page would then start past them.
 */
export const hasFailedShiftedRead = (self: FilesStore) =>
  failedReads.get(self)?.list === listKey(self);

/** The most items the server gives in one answer (`ApiContext.MaxCount`). */
const MAX_READ_COUNT = 100;

type TListPart = {
  websites: TKnowledgeWebsite[];
  folders: FilesStore["folders"];
  files: FilesStore["files"];
  total: number;
};

/**
 * The items `from` to `to` of the open folder as the server lists them now,
 * read in answers of at most `MAX_READ_COUNT`. Shorter when the list ends.
 */
const readListRange = async (
  self: FilesStore,
  folderId: number | string,
  from: number,
  to: number,
): Promise<TListPart> => {
  const part: TListPart = { websites: [], folders: [], files: [], total: 0 };

  for (let start = from; start < to; start += MAX_READ_COUNT) {
    const requestFilter = self.filter.clone();
    // The filter sends the start of its own page in place of a start of 0
    // (`startIndex || page * pageCount`): past the first page, a read from
    // the start of the list would begin at that page.
    requestFilter.page = 0;
    requestFilter.startIndex = start;
    requestFilter.pageCount = Math.min(to - start, MAX_READ_COUNT);

    const res = await api.files.getFolder(folderId, requestFilter);
    const websites = res.websites ?? [];

    part.websites.push(...websites);
    part.folders.push(...res.folders);
    part.files.push(...res.files);
    part.total = res.total;

    const read = websites.length + res.folders.length + res.files.length;
    if (read < requestFilter.pageCount) break;
  }

  return part;
};

const loadedCount = (self: FilesStore) =>
  self.websites.length + self.folders.length + self.files.length;

/**
 * Whether the answer starts with the last loaded item, as it does while the
 * list is the server's: the server lists the websites, then the folders,
 * then the files. The item elsewhere in the answer, or missing from it, sits
 * at another place of the server's list than of this one.
 */
const startsWithLastLoaded = (self: FilesStore, part: TListPart) => {
  const last = <T extends { id: unknown }>(items: T[]) =>
    items[items.length - 1]?.id;

  if (self.files.length > 0)
    return (
      part.websites.length === 0 &&
      part.folders.length === 0 &&
      part.files[0]?.id === last(self.files)
    );

  if (self.folders.length > 0)
    return (
      part.websites.length === 0 && part.folders[0]?.id === last(self.folders)
    );

  return part.websites[0]?.id === last(self.websites);
};

/**
 * Reads `count` items from `startIndex` of the open folder and appends them
 * to the list: after websites are deleted, the server moves the rest of the
 * list up, and the items that moved into the loaded range would be skipped
 * by the next page.
 *
 * `startIndex` is the number of loaded items, and it is the server's only
 * while every item the server deleted has left the list. The deletions are
 * reported one by one and may still be on their way, or the server may still
 * be deleting, so the read starts one item earlier, at the last loaded one.
 * An answer without that item tells that the server's list has moved on:
 * the items between were skipped, in this read or in an earlier one, and the
 * list is read again from its start, as many items as it holds.
 */
export function fetchShiftedItems(
  self: FilesStore,
  startIndex: number,
  count: number,
) {
  const folderId = self.selectedFolderStore.id;
  if (folderId === null || folderId === undefined) return;

  // The same folder searched, filtered or sorted anew is another list: an
  // answer for the one before must not be put over it.
  const list = listKey(self);
  const isOpen = () => listKey(self) === list;

  const unique = <T extends { id: unknown }>(items: T[]) =>
    items.filter(
      (x, index, all) => index === all.findIndex((i) => i.id === x.id),
    );

  const setTotal = (total: number) => {
    const filter = self.filter.clone();
    filter.total = total;
    self.setFilter(filter);
  };

  // As many items as the list held before the deletions, and no fewer than
  // its pages count: the next page starts there.
  const end = Math.max(
    startIndex + count,
    (self.filter.page + 1) * self.filter.pageCount,
  );

  const readShifted = async () => {
    if (!isOpen()) return;

    // Counted now: an earlier read may have ended meanwhile.
    const loaded = loadedCount(self);
    const hasLoaded = loaded > 0;
    const from = hasLoaded ? loaded - 1 : 0;

    const part = await readListRange(
      self,
      folderId,
      from,
      Math.max(end, from + 1),
    );
    if (!isOpen()) return;

    if (!hasLoaded || startsWithLastLoaded(self, part)) {
      runInAction(() => {
        setTotal(part.total);
        self.setWebsites(unique([...self.websites, ...part.websites]));
        self.setFolders(unique([...self.folders, ...part.folders]));
        self.setFiles(unique([...self.files, ...part.files]));
      });
      return;
    }

    // A page that came meanwhile made the list longer: it is read as well.
    const whole = await readListRange(self, folderId, 0, end);
    let readTo = end;

    while (isOpen() && loadedCount(self) > readTo) {
      const to = loadedCount(self);
      const more = await readListRange(self, folderId, readTo, to);

      whole.websites.push(...more.websites);
      whole.folders.push(...more.folders);
      whole.files.push(...more.files);
      whole.total = more.total;

      const read =
        more.websites.length + more.folders.length + more.files.length;
      if (read < to - readTo) break;
      readTo = to;
    }
    if (!isOpen()) return;

    runInAction(() => {
      setTotal(whole.total);
      self.setWebsites(unique(whole.websites));
      self.setFolders(unique(whole.folders));
      self.setFiles(unique(whole.files));

      // The rows the server no longer lists are gone without their events:
      // they leave the selection as removed rows do, and a list with
      // nothing left shows its empty screen.
      const rowKey = (item: { id?: unknown; isFolder?: boolean }) =>
        `${!!item.isFolder}:${item.id}`;
      const listed = new Set(self.filesList.map(rowKey));

      if (self.selection.some((item) => !listed.has(rowKey(item))))
        self.setSelection(
          self.selection.filter((item) => listed.has(rowKey(item))),
        );

      if (self.bufferSelection && !listed.has(rowKey(self.bufferSelection)))
        self.setBufferSelection(null);

      if (!self.isFiltered && loadedCount(self) === 0)
        self.setIsEmptyPage(true);
    });
  };

  // One read at a time: each starts from the list the one before left.
  const earlier = shiftedReads.get(self);
  const read: Promise<void> = (earlier ? earlier.then(readShifted) : readShifted())
    .catch((err) => {
      // Kept to be tried again before the next page is asked for.
      if (isOpen()) failedReads.set(self, { startIndex, count, list });
      toastr.error(err);
    });

  shiftedReads.set(self, read);
  read.finally(() => {
    if (shiftedReads.get(self) === read) shiftedReads.delete(self);
  });

  return read;
}
