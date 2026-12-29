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
import React from "react";
import { useNavigate, useLocation } from "react-router";
import { withTranslation } from "react-i18next";
import { inject, observer } from "mobx-react";

import ClearEmptyFilterSvg from "PUBLIC_DIR/images/clear.empty.filter.svg";

import EmptyFilterRoomsLightIcon from "PUBLIC_DIR/images/emptyFilter/empty.filter.rooms.light.svg";
import EmptyFilterRoomsDarkIcon from "PUBLIC_DIR/images/emptyFilter/empty.filter.rooms.dark.svg";

import EmptyFilterFilesLightIcon from "PUBLIC_DIR/images/emptyFilter/empty.filter.files.light.svg";
import EmptyFilterFilesDarkIcon from "PUBLIC_DIR/images/emptyFilter/empty.filter.files.dark.svg";

import EmptyFilterAiLightIcon from "PUBLIC_DIR/images/emptyFilter/empty.filter.ai.agents.light.svg";
import EmptyFilterAiDarkIcon from "PUBLIC_DIR/images/emptyFilter/empty.filter.ai.agents.dark.svg";

import RoomsFilter from "@docspace/shared/api/rooms/filter";
import FilesFilter from "@docspace/shared/api/files/filter";
import { EmptyView } from "@docspace/shared/components/empty-view";
import { RoomsType } from "@docspace/shared/enums";

import {
  getAiEmptyFilterDescription,
  getAiWorkspaceListType,
  getAiWorkspaceTabUrl,
} from "SRC_DIR/helpers/aiWorkspace";
import { setKnowledgeBaseSort } from "SRC_DIR/helpers/knowledgeBaseSort";

// import EmptyContainer from "./EmptyContainer";

const EmptyFilterContainer = ({
  t,
  selectedFolderId,
  setIsLoading,

  isRooms,
  isArchiveFolder,
  isRoomsFolder,
  isFormsFolder,
  isTemplatesFolder,
  isRecentFolder,
  setClearSearch,
  clientSearchActive,
  clearClientSearch,
  theme,
  isPublicRoom,
  publicRoomKey,
  userId,
  folderType,
  roomsFilterSearchArea,
  isAiHubFolder,
  roomType,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const aiListType = getAiWorkspaceListType(location.search);

  const descriptionText =
    getAiEmptyFilterDescription(t, {
      isAiHubFolder,
      listType: aiListType,
      roomType,
    }) ??
    (isRooms
      ? t("Common:EmptyFilterRoomsDescription")
      : t("Common:EmptyFilterFilesDescription"));

  const getIconURL = () => {
    if (isAiHubFolder)
      return theme.isBase ? (
        <EmptyFilterAiLightIcon />
      ) : (
        <EmptyFilterAiDarkIcon />
      );

    if (isRooms)
      return theme.isBase ? (
        <EmptyFilterRoomsLightIcon />
      ) : (
        <EmptyFilterRoomsDarkIcon />
      );

    return theme.isBase ? (
      <EmptyFilterFilesLightIcon />
    ) : (
      <EmptyFilterFilesDarkIcon />
    );
  };

  /**
   * @param {React.MouseEvent<HTMLAnchorElement, MouseEvent>} event
   * @returns {void}
   */
  const onResetFilter = (event) => {
    event.preventDefault();

    setIsLoading(true);

    // Client-side search (private rooms) lives outside FilesFilter and must
    // be dropped explicitly.
    if (clientSearchActive) {
      clearClientSearch();
      setClearSearch(true);
    }

    if (isArchiveFolder) {
      setClearSearch(true);
      return;
    }
    // A list of the AI Chat section is the section's rooms narrowed to one
    // room type: clearing the filter keeps that type, or the Skill sets would
    // turn into every room of the section under the Agents title.
    if (isAiHubFolder) {
      setClearSearch(true);
      navigate(getAiWorkspaceTabUrl(false, aiListType, userId));
      return;
    }
    if (isRoomsFolder || isFormsFolder || isTemplatesFolder) {
      const newFilter = RoomsFilter.clean();
      newFilter.searchArea = roomsFilterSearchArea;

      navigate(`${location.pathname}?${newFilter.toUrlParams(userId)}`);
    } else {
      const newFilter = FilesFilter.getDefault({ isRecentFolder });

      // A knowledge base returns to its own sort, not to the last
      // modification, which it does not offer.
      if (roomType === RoomsType.KnowledgeRoom) setKnowledgeBaseSort(newFilter);

      newFilter.folder = selectedFolderId;

      // Preserve the section scope (Recent/Favorites/Trash are aggregate
      // roots scoped to a set of FolderTypes). Without this, clearing the
      // filter drops the scope and leaks entries from other sections
      // (e.g. room files showing up under Favorites).
      newFilter.folderType = folderType;

      if (isPublicRoom) {
        navigate(
          `${location.pathname}?key=${publicRoomKey}&${newFilter.toUrlParams()}`,
        );
      } else {
        navigate(`${location.pathname}?${newFilter.toUrlParams()}`);
      }
    }
  };

  const options = [
    {
      key: "empty-view-filter",
      to: "",
      description: t("Common:ClearFilter"),
      icon: <ClearEmptyFilterSvg />,
      onClick: onResetFilter,
    },
  ];

  const imageSrc = getIconURL();

  return (
    <EmptyView
      icon={imageSrc}
      title={t("Common:NoFindingsFound")}
      options={options}
      description={descriptionText}
    />
  );
};

export default inject(
  ({
    settingsStore,
    filesStore,
    selectedFolderStore,
    treeFoldersStore,
    clientLoadingStore,
    publicRoomStore,
    userStore,
  }) => {
    const {
      isRoomsFolder,
      isArchiveFolder,
      isRecentFolder,
      isFormsFolder,
      isTemplatesFolder,
      isAiHubFolder,
    } = treeFoldersStore;

    const isRooms =
      isRoomsFolder || isArchiveFolder || isFormsFolder || isTemplatesFolder;
    const { isPublicRoom, publicRoomKey } = publicRoomStore;
    const { user } = userStore;

    return {
      selectedFolderId: selectedFolderStore.id,
      setIsLoading: clientLoadingStore.setIsSectionBodyLoading,
      isRooms,
      isArchiveFolder,
      isRoomsFolder,
      isFormsFolder,
      isTemplatesFolder,
      isRecentFolder,
      setClearSearch: filesStore.setClearSearch,
      clientSearchActive: !!filesStore.clientSearchQuery,
      clearClientSearch: filesStore.clearClientSearch,
      theme: settingsStore.theme,
      userId: user?.id,
      folderType: filesStore.filter.folderType,
      roomsFilterSearchArea: filesStore.roomsFilter.searchArea,
      isAiHubFolder,
      roomType: selectedFolderStore.roomType,

      isPublicRoom,
      publicRoomKey,
    };
  },
)(withTranslation(["Files", "Common"])(observer(EmptyFilterContainer)));
