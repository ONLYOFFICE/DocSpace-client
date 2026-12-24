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

import { ReactSVG } from "react-svg";
import type {
  TFilesSelectorEntry,
  TFilesSelectorSection as TPluginSection,
} from "@onlyoffice/docspace-plugin-sdk";
import type {
  TFilesSelectorSection,
  TFilesSelectorSectionEntry,
} from "@onlyoffice/apps-ui-kit/selectors/Files/FilesSelector.types";

import styles from "./PluginSections.module.scss";

type GetIconUrl = (icon: string) => string | undefined;

const getSectionIcon = (fileName: string, url = "") =>
  /\.svg$/i.test(fileName) ? (
    <ReactSVG className={styles.icon} src={url} aria-hidden="true" />
  ) : (
    <img className={styles.icon} src={url} alt="" />
  );

const toSectionEntry = (
  { id, label, itemType, isDisabled, icon }: TFilesSelectorEntry,
  getIconUrl: GetIconUrl,
): TFilesSelectorSectionEntry => ({
  id,
  label,
  isFile: itemType === "file",
  isDisabled,
  icon: icon && getIconUrl(icon),
});

const toPluginSection = (
  section: Omit<TPluginSection, "onSubmit">,
  getIconUrl: GetIconUrl,
): Omit<TFilesSelectorSection, "onSubmit"> => {
  const { key, label, icon, getItems, onCreateFolder } = section;

  return {
    id: key,
    label,
    icon: getSectionIcon(icon, getIconUrl(icon)),
    getItems: async (request) => {
      const page = await getItems(request);

      return {
        items: page.items.map((entry) => toSectionEntry(entry, getIconUrl)),
        hasNextPage: page.hasNextPage,
        isSubmitDisabled: page.isSubmitDisabled,
        isCreateDisabled: page.isCreateFolderDisabled,
      };
    },
    createFolder:
      onCreateFolder &&
      (async ({ folderId, title }) =>
        toSectionEntry(
          await onCreateFolder({ folderId, label: title }),
          getIconUrl,
        )),
  };
};

export default toPluginSection;
