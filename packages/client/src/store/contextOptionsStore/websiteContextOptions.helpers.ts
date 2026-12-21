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

import copy from "copy-to-clipboard";

import CopyReactSvgUrl from "PUBLIC_DIR/images/icons/16/copy.react.svg?url";
import TrashReactSvgUrl from "PUBLIC_DIR/images/icons/16/trash.react.svg?url";
import InfoOutlineReactSvgUrl from "PUBLIC_DIR/images/info.outline.react.svg?url";
import RefreshReactSvgUrl from "PUBLIC_DIR/images/icons/16/refresh.react.svg?url";
import UniverseReactSvgUrl from "PUBLIC_DIR/images/universe.react.svg?url";

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import type { ContextMenuModel } from "@onlyoffice/apps-ui-kit/components/context-menu";
import type { TTranslation } from "@docspace/shared/types";

import { WEBSITE_CONTEXT_OPTIONS } from "../filesStore/knowledgeWebsites.helpers";
import type ContextOptionsStore from "../ContextOptionsStore";
import type { TContextItem } from "./helpers";

/** Opens the website in a tab of its own, without handing it this window. */
export const openWebsite = (url?: string) => {
  if (!url) return;

  window.open(url, "_blank", "noopener,noreferrer");
};

/**
 * The menu of a website of a knowledge base: open it, copy its address, index
 * it again, show its info and delete it. Nothing else a file offers applies to
 * a website. Indexing again is offered while the website may be indexed again,
 * deleting to who added it and to who manages the knowledge base, as the
 * row's `contextOptions` say.
 */
export const getWebsiteContextOptionsImpl = (
  self: ContextOptionsStore,
  item: TContextItem,
  t: TTranslation,
  isInfoPanel?: boolean,
): ContextMenuModel[] => {
  const available = item.contextOptions ?? [...WEBSITE_CONTEXT_OPTIONS];
  const has = (key: string) => available.includes(key);

  const groups: ContextMenuModel[][] = [
    [
      {
        id: "option_open-website",
        key: "open-website",
        label: t("Common:Open"),
        icon: UniverseReactSvgUrl,
        onClick: () => openWebsite(item.url),
        disabled: false,
      },
      {
        id: "option_copy-website-address",
        key: "copy-website-address",
        label: t("Common:CopyLink"),
        icon: CopyReactSvgUrl,
        onClick: () => {
          if (!item.url) return;

          copy(item.url);
          toastr.success(t("Common:LinkCopySuccess"));
        },
        disabled: false,
      },
      {
        id: "option_vectorization",
        key: "vectorization",
        label: t("Common:Vectorization"),
        icon: RefreshReactSvgUrl,
        onClick: () => self.filesActionsStore.retryVectorization([item]),
        disabled: false,
      },
    ],
    isInfoPanel
      ? []
      : [
          {
            id: "option_show-info",
            key: "show-info",
            label: t("Common:Info"),
            icon: InfoOutlineReactSvgUrl,
            onClick: () => self.onShowInfoPanel(item),
            disabled: false,
          },
        ],
    [
      {
        id: "option_delete",
        key: "delete",
        label: t("Common:Delete"),
        icon: TrashReactSvgUrl,
        onClick: () => self.onClickDeleteWebsite(item),
        disabled: false,
      },
    ],
  ];

  const result: ContextMenuModel[] = [];

  groups
    .map((group) => group.filter((option) => has(String(option.key))))
    .filter((group) => group.length > 0)
    .forEach((group, index) => {
      if (index > 0) {
        result.push({ key: `separator${index}`, isSeparator: true });
      }

      result.push(...group);
    });

  return result;
};
