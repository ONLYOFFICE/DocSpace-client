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

import { useEffect, useRef } from "react";
import type { TFilesSelectorSection } from "@onlyoffice/apps-ui-kit/selectors/Files/FilesSelector.types";

import type { TFile, TFolder } from "@docspace/shared/api/files/types";
import { isFile } from "@docspace/shared/utils/typeGuards";

import type PluginStore from "SRC_DIR/store/PluginStore";
import type { IFilesSelectorItemClient } from "SRC_DIR/helpers/plugins/types";

import toPluginSection from "./toPluginSection";

type UsePluginSectionsProps = {
  items?: IFilesSelectorItemClient[];
  selection: (TFile | TFolder)[];
  getPluginIconUrl: PluginStore["getPluginIconUrl"];
  dispatchMessage: PluginStore["dispatchMessage"];
  onCopied: () => void;
};

const usePluginSections = ({
  items = [],
  selection,
  getPluginIconUrl,
  dispatchMessage,
  onCopied,
}: UsePluginSectionsProps): TFilesSelectorSection[] => {
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
    };
  }, []);

  return items.map((item) => {
    const { pluginName, onCopy } = item;

    return {
      ...toPluginSection(item, (icon) => getPluginIconUrl(pluginName, icon)),
      onSubmit: async ({ folderId, folderTitle }) => {
        const message = await onCopy({
          items: selection.map((selected) => ({
            id: selected.id,
            itemType: isFile(selected) ? "file" : "folder",
          })),
          folderId,
          folderTitle,
        });

        if (isMounted.current) onCopied();
        dispatchMessage({ message, pluginName });
      },
    };
  });
};

export default usePluginSections;
