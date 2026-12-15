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

import React, { FC } from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { ScrollbarContext } from "@onlyoffice/apps-ui-kit/components/scrollbar";
import { AnimationEvents } from "@onlyoffice/apps-ui-kit/hooks/useAnimation";
import InfoPanelViewLoader from "@docspace/shared/skeletons/info-panel/body";
import ShareLoader from "@docspace/shared/skeletons/share";
import { isFolder, isRoom } from "@docspace/shared/utils/typeGuards";
import { isMetadataSupported } from "@docspace/shared/utils/metadata";
import { useEventCallback } from "@docspace/shared/hooks/useEventCallback";
import { ShareLinkService } from "@docspace/shared/services/share-link.service";
import { FolderType } from "@docspace/shared/enums";
import { LoaderWrapper } from "@onlyoffice/apps-ui-kit/components/loader-wrapper";
import { useEventListener } from "@onlyoffice/apps-ui-kit/hooks/useEventListener";
import { INFO_PANEL_LOADER_EVENT } from "@docspace/shared/constants";

import { InfoPanelView } from "SRC_DIR/helpers/info-panel";
import { toCurrentFile } from "SRC_DIR/helpers/plugins/react/utils";

import ItemTitle from "../../sub-components/ItemTitle";
import PluginWidgets from "../../sub-components/PluginWidgets";
import commonStyles from "../../helpers/Common.module.scss";

import Details from "../Details";
import History from "../History";
import HistoryToolbar from "../History/Toolbar";
import ThirdPartyComponent from "../History/HistoryBlockContent/ThirdParty";
import Members from "../Members";
import Share from "../Share";
import Metadata from "../Metadata";
import AiAgentContext from "../AiAgentContext";
import AiAgentContent from "../AiAgentContent";
import { getEntryKind } from "../Metadata/utils";
import Plugin from "../Plugin";

import { useHistory } from "./hooks/useHistory";
import { usePlugin } from "SRC_DIR/pages/Home/InfoPanel/hooks/usePlugin";
import { useMembers } from "./hooks/useMembers";
import { useShare } from "./hooks/useShare";
import { useDetails } from "./hooks/useDetails";

import type {
  FilesViewProps,
  ExternalFilesViewProps,
  InjectedFilesViewProps,
} from "./types";

const FilesView = ({
  currentView,
  selection,
  isArchive,
  setExternalLinks,

  infoPanelItemsList,

  setInfoPanelRoom,
  infoPanelRoomSelection,
  isMembersPanelUpdating,
  setIsMembersPanelUpdating,

  pathParts,
  getSelectedFolder,
}: FilesViewProps) => {
  const { t } = useTranslation(["Common"]);
  const isThirdParty = "providerId" in selection && selection?.providerId;
  const currentViewRef = React.useRef<FilesViewProps["currentView"] | null>(
    null,
  );

  const [value, setValue] = React.useState<string | null>(null);
  const [prevSelectionId, setPrevSelectionId] = React.useState<string | null>(
    null,
  );

  const [isLoadingSuspense, setIsLoadingSuspense] = React.useState(false);

  const [isFirstLoadingSuspense, setIsFirstLoadingSuspense] =
    React.useState(true);

  const generatePrimaryLink = useEventCallback(() => {
    if (
      !selection ||
      isRoom(selection) ||
      !selection.canShare ||
      selection.shared
    )
      return;

    const parentRoomType = selection.parentRoomType;

    if (
      parentRoomType === FolderType.FormRoom ||
      parentRoomType === FolderType.PublicRoom
    )
      return ShareLinkService.getPrimaryLink(selection);
  });

  const { fetchRoom } = useDetails({
    selection,
    infoPanelRoomSelection,
    pathParts,
    setInfoPanelRoom,
    getSelectedFolder,
  });

  const { isPlugin, infoPanelItem, isPluginHeaderVisible } = usePlugin(
    value,
    infoPanelItemsList,
  );

  const scrollContext = React.use(ScrollbarContext);

  const scrollToTop = React.useCallback(() => {
    scrollContext?.parentScrollbar?.scrollToTop();
  }, []);

  const {
    history,
    total: historyTotal,
    showLoading,
    isLoading,
    isFirstLoading: historyIsFirstLoading,
    fetchHistory,
    fetchMoreHistory,
    historyDay,
    selectHistoryDay,
    resetHistoryDay,
    abortController,
  } = useHistory({
    selection,
    setExternalLinks: setExternalLinks!,
    scrollToTop,
  });

  const {
    filesLink,
    shareMembers,
    fetchExternalLinks,
    abortController: shareAbortController,
  } = useShare({
    id: selection.id?.toString() || "",
    isFolder: isFolder(selection),
    generatePrimaryLink,
  });

  const {
    members,
    total: membersTotal,
    searchValue,
    isFirstLoading: membersIsFirstLoading,
    fetchMembers,
    fetchMoreMembers,
    changeUserRole,
    handleSearchMembers,
    abortController: membersAbortController,
  } = useMembers({
    room: infoPanelRoomSelection!,
    isMembersPanelUpdating: isMembersPanelUpdating!,
    setIsMembersPanelUpdating: setIsMembersPanelUpdating!,
    setExternalLinks: setExternalLinks!,
    scrollToTop,
  });

  useEventListener(INFO_PANEL_LOADER_EVENT, (event: CustomEvent<boolean>) => {
    setIsLoadingSuspense(event.detail);
  });

  const onEndAnimation = React.useCallback(() => {
    const event = new CustomEvent(AnimationEvents.END_ANIMATION);

    window.dispatchEvent(event);
  }, []);

  const fetchValue = React.useCallback(
    async (v: FilesViewProps["currentView"]) => {
      currentViewRef.current = v;

      abortController.current?.abort();
      membersAbortController.current?.abort();
      shareAbortController.current?.abort();

      setIsLoadingSuspense(true);

      if (v === InfoPanelView.infoDetails) {
        try {
          await fetchRoom();
        } catch (e) {
          console.log(e);
        }

        if (currentViewRef.current !== v) return undefined;

        onEndAnimation();
        setIsLoadingSuspense(false);
        setIsFirstLoadingSuspense(false);

        return v;
      }

      if (v === InfoPanelView.infoHistory) {
        if (isThirdParty) {
          if (currentViewRef.current !== v) return undefined;

          setIsLoadingSuspense(false);
          setIsFirstLoadingSuspense(false);
          onEndAnimation();

          return v;
        }

        try {
          await fetchHistory();

          if (currentViewRef.current !== v) return undefined;

          setIsLoadingSuspense(false);
          setIsFirstLoadingSuspense(false);

          return v;
        } catch (e) {
          if (e instanceof Error && e.name === "AbortError") {
            return undefined;
          }
          console.log(e);
          return undefined;
        }
      }

      if (v === InfoPanelView.infoMembers) {
        try {
          await fetchMembers();

          if (currentViewRef.current !== v) return undefined;

          scrollToTop();

          setIsLoadingSuspense(false);
          setIsFirstLoadingSuspense(false);

          return v;
        } catch (e) {
          if (e instanceof Error && e.name === "AbortError") {
            return undefined;
          }
          console.log(e);
          return undefined;
        }
      }

      if (v === InfoPanelView.infoShare) {
        try {
          await fetchExternalLinks();

          if (currentViewRef.current !== v) return undefined;

          setIsLoadingSuspense(false);
          setIsFirstLoadingSuspense(false);

          return v;
        } catch (e) {
          if (e instanceof Error && e.name === "AbortError") {
            return undefined;
          }
          console.log(e);
          return undefined;
        }
      }

      if (currentViewRef.current !== v) return undefined;

      setIsFirstLoadingSuspense(false);
      setIsLoadingSuspense(false);
      onEndAnimation();

      return v;
    },
    [
      abortController,
      membersAbortController,
      shareAbortController,
      fetchRoom,
      fetchHistory,
      fetchMembers,
      fetchExternalLinks,
      scrollToTop,
      onEndAnimation,
      isThirdParty,
    ],
  );

  React.useEffect(() => {
    if (!isLoadingSuspense) {
      onEndAnimation();
    }
  }, [isLoadingSuspense, onEndAnimation]);

  React.useEffect(() => {
    if (currentView !== InfoPanelView.infoHistory) resetHistoryDay();
  }, [currentView, resetHistoryDay]);

  React.useEffect(() => {
    if (currentView === value && selection.id?.toString() === prevSelectionId) {
      return;
    }

    fetchValue(currentView).then((v) => {
      if (!v || currentViewRef.current !== currentView) return;

      setPrevSelectionId(selection.id?.toString() || "");
      setValue(v);
    });
  }, [currentView, fetchValue, selection.id, prevSelectionId, value]);

  const getView = () => {
    if (value === InfoPanelView.infoDetails)
      return <Details selection={selection} isArchive={isArchive} />;

    if (value === InfoPanelView.infoHistory) {
      if (isThirdParty) return <ThirdPartyComponent />;

      return (
        <History
          infoPanelSelection={selection}
          history={history}
          total={historyTotal}
          showLoading={showLoading}
          isLoading={isLoading}
          isFirstLoading={historyIsFirstLoading}
          fetchHistory={fetchHistory}
          fetchMoreHistory={fetchMoreHistory}
          isDayFiltered={!!historyDay}
        />
      );
    }

    if (value === InfoPanelView.infoMembers) {
      return (
        <Members
          members={members}
          total={membersTotal}
          searchValue={searchValue}
          isFirstLoading={membersIsFirstLoading}
          fetchMoreMembers={fetchMoreMembers}
          changeUserRole={changeUserRole}
          scrollToTop={scrollToTop}
        />
      );
    }

    if (value === InfoPanelView.infoShare) {
      if (isRoom(selection)) return null;

      return (
        <Share
          members={shareMembers}
          fileLinkProps={filesLink}
          infoPanelSelection={selection}
        />
      );
    }

    if (value === InfoPanelView.infoContext)
      return <AiAgentContext id={Number(selection.id)} />;

    if (value === InfoPanelView.infoContent)
      return <AiAgentContent projectId={Number(selection.id)} />;

    if (value === InfoPanelView.infoMetadata) {
      if (!isMetadataSupported(selection)) return null;

      return (
        <Metadata
          key={`${getEntryKind(selection)}-${selection.id}`}
          selection={selection}
        />
      );
    }

    if (isPlugin)
      return (
        <Plugin
          key={infoPanelItem?.key}
          selection={selection}
          infoPanelItem={infoPanelItem}
          currentFile={toCurrentFile(selection)}
        />
      );

    return value;
  };

  const isRoomMembersPanel = value === InfoPanelView.infoMembers;

  const historyRoom =
    currentView === InfoPanelView.infoHistory &&
    isRoom(selection) &&
    !isThirdParty
      ? selection
      : null;

  const roomMembersProps = isRoomMembersPanel
    ? {
        isRoomMembersPanel,
        searchProps: {
          setSearchValue: handleSearchMembers,
          resetSearch: () => {
            handleSearchMembers("");
          },
        },
      }
    : {};

  const pluginProps = isPlugin
    ? {
        isPlugin,
        isPluginHeaderVisible,
      }
    : {};

  return (
    <div
      className={historyRoom ? commonStyles.withHistoryToolbar : undefined}
      data-testid="info_panel_files_view_container"
    >
      {historyRoom ? (
        <HistoryToolbar
          roomId={historyRoom.id}
          canExportHistory={historyRoom.security?.HistoryExport ?? false}
          roomCreationDate={historyRoom.created}
          selectedDay={historyDay}
          onSelectDay={selectHistoryDay}
        />
      ) : null}

      <ItemTitle
        infoPanelSelection={
          isRoomMembersPanel
            ? { ...infoPanelRoomSelection!, isRoom: true }!
            : selection
        }
        {...pluginProps}
        {...roomMembersProps}
      />
      <PluginWidgets selection={selection} view={currentView} />
      <LoaderWrapper
        isLoading={isLoadingSuspense}
        testId="info_panel_files_view_content"
      >
        {isFirstLoadingSuspense ? (
          currentView === InfoPanelView.infoShare ? (
            <ShareLoader t={t} />
          ) : (
            <InfoPanelViewLoader
              view={
                currentView === InfoPanelView.infoMembers
                  ? "members"
                  : currentView === InfoPanelView.infoHistory
                    ? "history"
                    : currentView === InfoPanelView.infoMetadata
                      ? "metadata"
                      : "details"
              }
              data-testid="info_panel_files_view_loader"
            />
          )
        ) : (
          <div
            data-testid={`info_panel_files_view_${value?.replace("info_", "")}`}
          >
            {getView()}
          </div>
        )}
      </LoaderWrapper>
    </div>
  );
};

FilesView.displayName = "FilesView";

export default inject<TStore, ExternalFilesViewProps, InjectedFilesViewProps>(
  ({
    publicRoomStore,
    infoPanelStore,
    pluginStore,
    selectedFolderStore,
  }: TStore) => {
    const { setExternalLinks } = publicRoomStore;

    const {
      infoPanelRoomSelection,
      isMembersPanelUpdating,
      setIsMembersPanelUpdating,
      setInfoPanelRoom,
    } = infoPanelStore;

    const { infoPanelItemsList } = pluginStore;
    const { pathParts, getSelectedFolder } = selectedFolderStore;

    return {
      infoPanelRoomSelection,

      infoPanelItemsList,

      setExternalLinks,

      isMembersPanelUpdating,
      setIsMembersPanelUpdating,

      pathParts,
      setInfoPanelRoom,
      getSelectedFolder,
    };
  },
)(observer(FilesView as FC<ExternalFilesViewProps>));
