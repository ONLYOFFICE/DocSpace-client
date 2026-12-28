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

import { useTranslation } from "react-i18next";
import classNames from "classnames";
import { match } from "ts-pattern";

import { FolderType } from "@docspace/shared/enums";
import { AsideHeader } from "@onlyoffice/apps-ui-kit/components/aside";
import { Tabs } from "@onlyoffice/apps-ui-kit/components/tabs";
import { isLockedSharedRoom } from "@docspace/shared/utils";
import type { TRoom } from "@docspace/shared/api/rooms/types";

import { InfoPanelView } from "SRC_DIR/helpers/info-panel";
import { getContactsView } from "SRC_DIR/helpers/contacts";
import { hideInfoPanel } from "SRC_DIR/helpers/info-panel";
import { getAvailableInfoPanelTabs } from "SRC_DIR/helpers/info-panel/tabs";
import { isAgent } from "SRC_DIR/helpers/aiWorkspace";

import styles from "./Header.module.scss";
import { HeaderProps } from "./Header.types";

const InfoPanelHeaderGeneral = ({
  selection,
  roomsView,
  fileView,
  setView,

  getIsTrash,
  infoPanelItemsList,
  enablePlugins,

  isRecentFolder,
  isPrivacyFolder,
  canManagePrivateLinks,
  aiChatProjectId,
  isAiTemplate,
}: HeaderProps) => {
  const { t } = useTranslation(["Common", "InfoPanel"]);

  const isContacts = getContactsView();
  const isTrash = getIsTrash();

  const isRoot =
    selection &&
    "isFolder" in selection &&
    "rootFolderId" in selection &&
    selection.isFolder &&
    selection.id === selection.rootFolderId;

  const isLinkExpired =
    selection && "isLinkExpired" in selection ? selection.isLinkExpired : false;
  const external =
    selection && "external" in selection ? selection.external : false;

  // A selected template has tabs of its own over the list's folder.
  // A website of a knowledge base has its properties alone: no tabs.
  const isWebsite =
    !!selection &&
    !Array.isArray(selection) &&
    "isWebsite" in selection &&
    !!selection.isWebsite;

  const withTabs =
    !!isAiTemplate ||
    (!isRoot &&
      !isWebsite &&
      !Array.isArray(selection) &&
      !isContacts &&
      !isTrash &&
      !isLockedSharedRoom(selection as TRoom) &&
      !(external && isLinkExpired));

  const isTemplate =
    selection &&
    "rootFolderType" in selection &&
    selection.rootFolderType === FolderType.RoomTemplates;

  const closeInfoPanel = () => {
    hideInfoPanel();
  };

  const { tabs: availableTabs, useRoomsView } = getAvailableInfoPanelTabs({
    selection,
    isTrash,
    isRecentFolder,
    isPrivacyFolder,
    canManagePrivateLinks,
    aiChatProjectId,
    enablePlugins,
    infoPanelItemsList,
    isAiTemplate,
  });

  const rawView = useRoomsView ? roomsView : fileView;
  const selectedTabId = availableTabs.includes(rawView)
    ? rawView
    : (availableTabs[0] ?? InfoPanelView.infoDetails);

  const tabItems = availableTabs.map((id) => {
    const name = match(id)
      .with(InfoPanelView.infoMembers, () =>
        isTemplate
          ? t("Common:Accesses")
          : // An agent's members, as its invite panel and roles call them.
            isAgent(selection)
            ? t("Common:Members")
            : t("Common:Contacts"),
      )
      .with(InfoPanelView.infoShare, () => t("Common:Share"))
      .with(InfoPanelView.infoHistory, () => t("Common:SubmenuHistory"))
      .with(InfoPanelView.infoDetails, () => t("Common:SubmenuDetails"))
      .with(InfoPanelView.infoMetadata, () => t("Common:SubmenuMetadata"))
      .with(InfoPanelView.infoContext, () => t("Common:Context"))
      .with(InfoPanelView.infoContent, () => t("Common:Content"))
      .otherwise(() => {
        const key = id.replace("info_plugin-", "");
        return (
          infoPanelItemsList.find((item) => item.key === key)?.value.subMenu
            .name ?? id
        );
      });

    return { id, name, onClick: () => setView(id), content: null };
  });

  return (
    <div
      className={classNames(styles.infoPanelHeader, {
        [styles.withTabs]: withTabs,
      })}
    >
      <AsideHeader
        header={t("Common:Info")}
        onCloseClick={closeInfoPanel}
        withoutBorder
        className="header-text"
        isCloseable
        dataTestId="info_panel_aside_header"
      />

      {withTabs ? (
        <div className="tabs">
          <Tabs
            style={{ width: "100%" }}
            items={tabItems}
            selectedItemId={selectedTabId}
            withAnimation
          />
        </div>
      ) : null}
    </div>
  );
};

export default InfoPanelHeaderGeneral;
