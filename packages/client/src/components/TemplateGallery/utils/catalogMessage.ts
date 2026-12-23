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

export const CATALOG_EXTENSIONS = ["docx", "xlsx", "pptx", "pdf"] as const;

export type TCatalogExtension = (typeof CATALOG_EXTENSIONS)[number];

export type TCatalogTemplate = {
  url: string;
  title: string;
  ext: TCatalogExtension;
};

export type TCatalogMessage =
  | { type: "ready" }
  | { type: "openTemplate"; template: TCatalogTemplate };

type TCatalogMessageEvent = Pick<MessageEvent, "origin" | "source" | "data">;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isCatalogExtension = (value: unknown): value is TCatalogExtension =>
  CATALOG_EXTENSIONS.some((ext) => ext === value);

export const getCatalogOrigin = (domain: string) => {
  try {
    return new URL(domain).origin;
  } catch {
    return null;
  }
};

export const getCatalogUrl = (
  domain: string,
  locale: string,
  isFormsOnly: boolean,
) => {
  const url = new URL(domain);

  url.searchParams.set("locale", locale);
  if (isFormsOnly) url.searchParams.set("only", "pdf");
  url.searchParams.set("host", "docspace");

  return url.toString();
};

const parseFileUrl = (value: unknown) => {
  if (typeof value !== "string") return null;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
};

const getPathExtension = (url: URL) => {
  const fileName = url.pathname.split("/").pop() ?? "";
  const dot = fileName.lastIndexOf(".");

  return dot > 0 ? fileName.slice(dot + 1).toLowerCase() : "";
};

const parseTemplate = (
  data: Record<string, unknown>,
): TCatalogTemplate | null => {
  const { url, ext, name } = data;

  const fileUrl = parseFileUrl(url);
  if (!fileUrl || typeof name !== "string") return null;

  const pathExt = getPathExtension(fileUrl);
  if (!isCatalogExtension(pathExt)) return null;
  if (ext !== undefined && ext !== pathExt) return null;

  const suffix = `.${pathExt}`;
  const title = (
    name.endsWith(suffix) ? name.slice(0, -suffix.length) : name
  ).trim();

  return title ? { url: fileUrl.toString(), title, ext: pathExt } : null;
};

export const parseCatalogMessage = (
  event: TCatalogMessageEvent,
  origin: string | null,
  frame: Window | null | undefined,
): TCatalogMessage | null => {
  if (!origin || !frame) return null;
  if (event.origin !== origin || event.source !== frame) return null;

  const { data } = event;
  if (!isRecord(data)) return null;

  if (data.type === "ready") return { type: "ready" };
  if (data.type !== "openTemplate") return null;

  const template = parseTemplate(data);

  return template ? { type: "openTemplate", template } : null;
};
