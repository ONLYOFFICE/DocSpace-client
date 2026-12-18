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

import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";

import { Link, LinkTarget } from "@onlyoffice/apps-ui-kit/components/link";

import { getWebsiteDisplayUrl } from "../../utils/website-url";

import styles from "./HistoryWebsiteList.module.scss";

/** Addresses shown before the list folds into "and N more". */
export const WEBSITE_LIST_EXPANSION_THRESHOLD = 3;

export type HistoryWebsiteListProps = {
  /** The addresses of the entry, the entry's own first. */
  urls: { id: string | number; url: string }[];
};

/**
 * The addresses of the websites that were added to a knowledge base or deleted
 * from it, in a history entry of the web client and of the SDK alike. An entry
 * may hold several (the server joins those of one minute): past three, the
 * list folds into "and N more".
 */
export const HistoryWebsiteList = ({ urls }: HistoryWebsiteListProps) => {
  const { t } = useTranslation(["Common"]);

  const [isExpanded, setIsExpanded] = useState(
    urls.length <= WEBSITE_LIST_EXPANSION_THRESHOLD,
  );

  const visible = isExpanded
    ? urls
    : urls.slice(0, WEBSITE_LIST_EXPANSION_THRESHOLD);

  return (
    <div className={styles.list} data-testid="history_website_list">
      {visible.map(({ id, url }, index) => (
        <Link
          key={id}
          className={styles.website}
          href={url}
          target={LinkTarget.blank}
          rel="noopener noreferrer"
          title={url}
          fontSize="13px"
          fontWeight={600}
          isHovered
          isTextOverflow
          dataTestId={`history_website_${index}`}
        >
          {getWebsiteDisplayUrl(url)}
        </Link>
      ))}
      {!isExpanded ? (
        <button
          type="button"
          className={styles.expandLink}
          onClick={() => setIsExpanded(true)}
          data-testid="history_expand_more"
        >
          <Trans
            t={t}
            ns="Common"
            i18nKey="AndMore"
            values={{
              count: urls.length - WEBSITE_LIST_EXPANSION_THRESHOLD,
            }}
            components={{ 1: <strong key="count-more" /> }}
          />
        </button>
      ) : null}
    </div>
  );
};
