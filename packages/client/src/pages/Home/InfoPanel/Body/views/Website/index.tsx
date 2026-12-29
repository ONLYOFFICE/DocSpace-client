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

import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import classNames from "classnames";
import { decode } from "he";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { Link, LinkTarget } from "@onlyoffice/apps-ui-kit/components/link";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";
import { getCookie } from "@onlyoffice/apps-ui-kit/utils/cookie";
import { LANGUAGE } from "@docspace/shared/constants";
import { VectorizationStatus } from "@docspace/shared/enums";
import type { TCreatedBy } from "@docspace/shared/types";

import { useStore } from "SRC_DIR/store/useStore";
import SkillIcon from "SRC_DIR/components/SkillIcon";

import commonStyles from "../../helpers/Common.module.scss";
import RoomsContextBtn, {
  type TSelection,
} from "../../sub-components/ItemTitle/ContextButton";

import styles from "./Website.module.scss";

/** A website of a knowledge base, as the list's row holds it. */
export type TWebsiteSelection = {
  id: number | string;
  isWebsite: true;
  title: string;
  url: string;
  created?: string;
  createdBy?: TCreatedBy;
  vectorizationStatus?: VectorizationStatus;
};

type WebsiteProps = {
  selection: TWebsiteSelection;
};

/**
 * The Info panel of a website of a knowledge base. A website is only an
 * address with who added it and when: no tabs, no history and no sharing,
 * so the panel shows its properties alone.
 */
const Website = ({ selection }: WebsiteProps) => {
  const { t } = useTranslation(["Common"]);

  const settingsStore = useStore("settingsStore");
  const infoPanelStore = useStore("infoPanelStore");

  const locale = getCookie(LANGUAGE) || settingsStore.culture;
  const { createdBy, created, url, title, vectorizationStatus } = selection;

  const authorName = createdBy?.displayName
    ? decode(createdBy.displayName)
    : "";

  return (
    <>
      <div
        className={classNames(commonStyles.title, styles.title)}
        data-testid="info_panel_website_title"
      >
        <div className="item-icon">
          <SkillIcon kind="website" size={32} />
        </div>
        <Text
          fontWeight={600}
          fontSize="16px"
          className="info-panel_header-text"
          title={title}
          dir="auto"
        >
          {title}
        </Text>
        <div className="info_title-icons">
          <RoomsContextBtn selection={selection as unknown as TSelection} />
        </div>
      </div>

      <div className={styles.icon}>
        <SkillIcon
          kind="website"
          size={96}
          dataTestId="info_panel_website_icon"
        />
      </div>

      {vectorizationStatus === VectorizationStatus.Failed ? (
        <Text
          as="div"
          fontSize="13px"
          lineHeight="20px"
          className={commonStyles.indexingError}
          dataTestId="info_panel_website_indexing_error"
        >
          {t("Common:WebsitePreparationForAIFailedInfo")}
        </Text>
      ) : null}

      {vectorizationStatus === VectorizationStatus.InProgress ? (
        <Text
          as="div"
          fontSize="13px"
          lineHeight="20px"
          className={styles.indexing}
          dataTestId="info_panel_website_indexing"
        >
          {t("Common:WebsitePreparingForAIInfo")}
        </Text>
      ) : null}

      <div className={commonStyles.subtitle}>
        <Text fontWeight="600" fontSize="14px">
          {t("Common:Properties")}
        </Text>
      </div>
      <div
        className={classNames(commonStyles.properties, styles.properties)}
        data-testid="info_panel_website_properties"
      >
        {authorName && createdBy ? (
          <div
            className="property"
            data-testid="info_panel_website_property_added_by"
          >
            <Text className="property-title">{t("Common:AddedBy")}</Text>
            <Link
              isTextOverflow
              className="property-content"
              isHovered
              onClick={() => infoPanelStore.openUser(createdBy)}
              dataTestId="info_panel_website_author_link"
            >
              {authorName}
            </Link>
          </div>
        ) : null}
        <div className="property" data-testid="info_panel_website_property_type">
          <Text className="property-title">{t("Common:Type")}</Text>
          <Text truncate className="property-content">
            {t("Common:Website")}
          </Text>
        </div>
        <div
          className="property"
          data-testid="info_panel_website_property_address"
        >
          <Text className="property-title">{t("Common:Address")}</Text>
          <Link
            className={classNames("property-content", styles.address)}
            isHovered
            href={url}
            target={LinkTarget.blank}
            rel="noopener noreferrer"
            dataTestId="info_panel_website_address_link"
          >
            {url}
          </Link>
        </div>
        {created ? (
          <div
            className="property"
            data-testid="info_panel_website_property_created"
          >
            <Text className="property-title">{t("Common:Added")}</Text>
            <Text truncate className="property-content">
              {getCorrectDate(locale, created)}
            </Text>
          </div>
        ) : null}
      </div>
    </>
  );
};

export default observer(Website);
