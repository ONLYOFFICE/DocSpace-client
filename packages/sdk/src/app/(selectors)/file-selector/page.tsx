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

import { cookies } from "next/headers";

import { FrameAccessDenied } from "@docspace/shared/components/frame-stub";

import {
  getFilesSettings,
  getFolder,
  getFolderPath,
  getFoldersTree,
} from "@/api/files";
import { getRooms } from "@/api/rooms";
import { getSettings } from "@/api/settings";
import PrivateTargetNotAvailable from "@/components/PrivateTargetNotAvailable";

import FilesSelectorClient from "./page.client";
import FilesSelectorOAuth from "./page.oauth.client";
import {
  loadFilesSelectorProps,
  type FilesSelectorBaseConfig,
  type FilesSelectorDeps,
} from "./loadData";
import { logger } from "../../../../logger.mjs";

const ssrDeps = {
  getFoldersTree,
  getFolderPath,
  getFilesSettings,
  getSettings,
  getRooms,
  getFolder,
} as unknown as FilesSelectorDeps;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string }>;
}) {
  logger.info("File-selector page");

  const rawParams = await searchParams;

  const baseConfig = Object.fromEntries(
    Object.entries(rawParams).map(([k, v]) => {
      if (v === "true") return [k, true];
      if (v === "false") return [k, false];
      if (k === "filter") return [k, Number.isNaN(+v) ? v : +v];

      return [k, v];
    }),
  ) as FilesSelectorBaseConfig;

  if (rawParams.auth === "oauth") {
    return <FilesSelectorOAuth baseConfig={baseConfig} />;
  }

  const cookieStore = await cookies();

  if (!cookieStore.get("asc_auth_key")?.value) return <FrameAccessDenied />;

  const clientProps = await loadFilesSelectorProps(ssrDeps, baseConfig);
  if ("privateTarget" in clientProps) return <PrivateTargetNotAvailable />;

  return <FilesSelectorClient {...clientProps} />;
}
