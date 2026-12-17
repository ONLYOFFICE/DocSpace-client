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
import classNames from "classnames";
import type { TFunction } from "i18next";

import { Link, LinkTarget } from "@onlyoffice/apps-ui-kit/components/link";
import type { TFeedAction, TFeedData } from "@docspace/shared/api/rooms/types";

import styles from "../History.module.scss";

const EXPANSION_THRESHOLD = 3;

type HistoryWebsiteListProps = {
  feed: TFeedAction<TFeedData>;
};

/**
 * The addresses of the websites that were added to a knowledge base or deleted
 * from it. An entry may hold several: the server joins those of one minute.
 */
const HistoryWebsiteList = ({ feed }: HistoryWebsiteListProps) => {
  const { t } = useTranslation(["InfoPanel"]);

  const websites = [feed, ...feed.related];
  const [isExpanded, setIsExpanded] = useState(
    websites.length <= EXPANSION_THRESHOLD,
  );

  const visible = isExpanded
    ? websites
    : websites.slice(0, EXPANSION_THRESHOLD);

  return (
    <div
      className={styles.historyBlockWebsiteList}
      data-testid="history_website_list"
    >
      {visible.map(({ id, data }, index) => (
        <Link
          key={id}
          className={styles.historyBlockWebsite}
          href={data.url}
          target={LinkTarget.blank}
          rel="noopener noreferrer"
          title={data.url}
          fontSize="13px"
          fontWeight={600}
          isHovered
          isTextOverflow
          dataTestId={`history_website_${index}`}
        >
          {data.url}
        </Link>
      ))}
      {!isExpanded ? (
        <div
          className={classNames(
            styles.historyBlockExpandLink,
            styles.filesListExpandLink,
          )}
          onClick={() => setIsExpanded(true)}
          data-testid="history_expand_more"
        >
          <Trans
            t={t as TFunction}
            ns="InfoPanel"
            i18nKey="AndMoreLabel"
            values={{ count: websites.length - EXPANSION_THRESHOLD }}
            components={{ 1: <strong key="count-more" /> }}
          />
        </div>
      ) : null}
    </div>
  );
};

export default HistoryWebsiteList;
