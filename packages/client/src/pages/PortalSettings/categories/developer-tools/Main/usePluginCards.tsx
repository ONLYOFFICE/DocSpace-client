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
import { useTranslation } from "react-i18next";

import { globalColors } from "@onlyoffice/apps-ui-kit/providers";

import { Section } from "SRC_DIR/helpers/plugins/enums";
import {
  appearsInSection,
  getPluginSectionPath,
} from "SRC_DIR/helpers/plugins/navigation";
import { useStore } from "SRC_DIR/store/useStore";

import type { CardProps } from "./card";

export const usePluginCards = (): (CardProps & { id: string })[] => {
  const { t } = useTranslation(["Common"]);
  const { articleNavigationItemsList, pluginList, dispatchMessage } =
    useStore("pluginStore");

  return (articleNavigationItemsList ?? []).flatMap(({ key, value }) => {
    const { developerToolsCard, label, icon, appears, pluginName } = value;

    if (
      !developerToolsCard ||
      !appearsInSection(appears, Section.DeveloperTools)
    )
      return [];

    const { description, buttonLabel, onClick } = developerToolsCard;

    return {
      id: `plugin-${key}`,
      icon: <ReactSVG src={icon} />,
      title: label,
      description:
        description ??
        pluginList.find((plugin) => plugin.name === pluginName)
          ?.descriptionLocale ??
        "",
      url: getPluginSectionPath(Section.DeveloperTools, key),
      color: globalColors.lightBlueMain,
      linkTitle: buttonLabel ?? t("Common:Open"),
      onClick: onClick
        ? async () => dispatchMessage({ message: await onClick(), pluginName })
        : undefined,
    };
  });
};
