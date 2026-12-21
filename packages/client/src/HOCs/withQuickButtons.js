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
import { inject, observer } from "mobx-react";
import {
  now,
  parseToDateTime,
  addToDate,
  dateDiff,
} from "@onlyoffice/apps-ui-kit/utils/date";

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { QuickButtons } from "@docspace/shared/components/quick-buttons";
import { copyShareLink } from "@docspace/shared/components/share/Share.helpers";
import { LANGUAGE } from "@docspace/shared/constants";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";
import { getCookie } from "@onlyoffice/apps-ui-kit/utils/cookie";
import { ShareLinkService } from "@docspace/shared/services/share-link.service";
import { FolderType } from "@docspace/shared/enums";

import { openMembersTab, openShareTab } from "SRC_DIR/helpers/info-panel";
import {
  canManagePrivateLinks,
  canManagePrivateRoomLinks,
} from "@docspace/shared/services/private-room/private-links";
import { getUseInChatSkillSet } from "SRC_DIR/helpers/skillSetChat";
import { getUseInChatKnowledgeBase } from "SRC_DIR/helpers/knowledgeBaseChat";

export default function withQuickButtons(WrappedComponent) {
  class WithQuickButtons extends React.Component {
    constructor(props) {
      super(props);
      this.state = {
        isLoading: false,
      };
    }

    onClickLock = () => {
      const { item, lockFileAction, t } = this.props;
      const { locked, id, security } = item;
      const { isLoading } = this.state;
      if (!security?.Lock || isLoading) return;
      this.setState({ isLoading: true });
      return lockFileAction(id, !locked)
        .then(() => toastr.success(t("Common:FileUnlocked")))
        .catch((err) => toastr.error(err))
        .finally(() => this.setState({ isLoading: false }));
    };

    onClickDownload = () => {
      const { item } = this.props;
      window.open(item.viewUrl, "_self");
    };

    onClickFavorite = () => {
      const { t, item, setFavoriteAction } = this.props;

      if (item?.isFavorite) {
        setFavoriteAction("remove", [item])
          .then(() => toastr.success(t("Common:RemovedFromFavorites")))
          .catch((err) => toastr.error(err));
        return;
      }

      setFavoriteAction("mark", [item])
        .then(() => toastr.success(t("Common:MarkedAsFavorite")))
        .catch((err) => toastr.error(err));
    };

    onClickShare = async () => {
      const {
        t,
        item,
        setShareChanged,
        getManageLinkOptions,
        isLinkBlockedByAdmin,
      } = this.props;

      const primaryLink = await ShareLinkService.getPrimaryLink(item);

      if (primaryLink) {
        if (isLinkBlockedByAdmin(item, primaryLink)) {
          toastr.error(t("Common:LinkBlockedByAdminWarning"));
          return;
        }

        copyShareLink(item, primaryLink, t, getManageLinkOptions(item));
        setShareChanged(true);
      }
    };

    onCopyPrimaryLink = async () => {
      const { t, item, getManageLinkOptions, isLinkBlockedByAdmin } =
        this.props;

      const primaryLink = await ShareLinkService.getPrimaryLink(item);
      if (primaryLink) {
        if (isLinkBlockedByAdmin(item, primaryLink)) {
          toastr.error(t("Common:LinkBlockedByAdminWarning"));
          return;
        }

        copyShareLink(item, primaryLink, t, getManageLinkOptions(item));
      }
    };

    getStartDate = () => {
      const { roomLifetime, item } = this.props;
      const { period, value } = roomLifetime;
      const date = new Date(item.expired);

      switch (period) {
        case 0:
          return new Date(date.setDate(date.getDate() - value));
        case 1:
          return new Date(date.setMonth(date.getMonth() - value));
        case 2:
          return new Date(date.setFullYear(date.getFullYear() - value));
        default:
          break;
      }
    };

    getShowLifetimeIcon = () => {
      const { item } = this.props;

      const startDate = this.getStartDate();
      const startDateTime = parseToDateTime(startDate);
      const expiredDateTime = parseToDateTime(item.expired);
      const diffMs =
        dateDiff(startDateTime, expiredDateTime, "milliseconds") * 0.1;
      const showDate = addToDate(expiredDateTime, diffMs, "milliseconds");

      return now().toMillis() >= showDate.toMillis();
    };

    getItemExpiredDate = () => {
      const { culture, item } = this.props;

      const locale = getCookie(LANGUAGE) || culture;
      return getCorrectDate(locale, item.expired);
    };

    onCreateRoom = () => {
      const { item, onCreateRoomFromTemplate, setBufferSelection } = this.props;
      setBufferSelection(item);

      onCreateRoomFromTemplate(item);
    };

    onRetryVectorization = () => {
      const { item, retryVectorization } = this.props;

      retryVectorization([item]);
    };

    // A skill set, the set of a skill, or a knowledge base put to use in a
    // new chat.
    getUseInChatRoom = () => {
      const {
        item,
        isArchiveFolder,
        canUseAiChat,
        openFolder,
        vectorizationEnabled,
        getSkill,
      } = this.props;
      if (!canUseAiChat || isArchiveFolder) return null;
      return (
        getUseInChatSkillSet(item, openFolder, getSkill?.(item)?.name) ??
        getUseInChatKnowledgeBase(item, vectorizationEnabled)
      );
    };

    onUseInChat = () => {
      const { requestUseInChat } = this.props;
      const room = this.getUseInChatRoom();
      if (room) requestUseInChat(room);
    };

    openShareTab = () => {
      const {
        item,
        setBufferSelection,
        resetSelections,
        showForcedInfoPanelLoader,
      } = this.props;

      showForcedInfoPanelLoader(item.id);

      resetSelections();
      setBufferSelection(item);
      openShareTab();
    };

    // The links of a private room are in its Members tab, those of a file
    // or a folder in the Share tab.
    openPrivateLinks = () => {
      const {
        item,
        setBufferSelection,
        resetSelections,
        showForcedInfoPanelLoader,
      } = this.props;

      showForcedInfoPanelLoader(item.id);

      resetSelections();
      setBufferSelection(item);
      if (item.isRoom) openMembersTab();
      else openShareTab();
    };

    // Spec: private-rooms/room-membership, "A private item shows its active links".
    // The count comes only to who manages the links of the room, and counts
    // the links of the entry that still work.
    getPrivateLinksCount = () => {
      const { item, isPrivacyFolder, openRoom, privateRoomLinks } = this.props;
      if (!privateRoomLinks) return 0;
      // Spec: private-rooms/room-membership, "No link mark on a file or a folder of an archived private room"
      if (!item.isRoom && item.rootFolderType === FolderType.Archive) return 0;
      if (typeof item.externalLinksCount === "number") {
        return item.externalLinksCount;
      }
      // A server that answers no count: the entry tells only that it holds
      // a link, and the room who manages it.
      if (!item.shared) return 0;
      const manages = item.isRoom
        ? canManagePrivateRoomLinks(item)
        : (item.encrypted === true || isPrivacyFolder) &&
          canManagePrivateLinks(openRoom);
      return manages ? undefined : 0;
    };

    render() {
      const {
        t,
        theme,
        item,
        isAdmin,
        sectionWidth,
        viewAs,
        isPublicRoom,
        isPersonalRoom,
        isArchiveFolder,
        isIndexEditingMode,
        roomLifetime,
        isTemplatesFolder,
        isTrashFolder,
        isRecentFolder,
      } = this.props;

      const showLifetimeIcon =
        item.expired && roomLifetime ? this.getShowLifetimeIcon() : false;
      const expiredDate =
        item.expired && roomLifetime ? this.getItemExpiredDate() : null;

      const quickButtonsComponent = (
        <QuickButtons
          t={t}
          theme={theme}
          item={item}
          sectionWidth={sectionWidth}
          isAdmin={isAdmin}
          viewAs={viewAs}
          isPublicRoom={isPublicRoom}
          isPersonalRoom={isPersonalRoom}
          onClickDownload={this.onClickDownload}
          onClickFavorite={this.onClickFavorite}
          onClickShare={this.onClickShare}
          onClickLock={this.onClickLock}
          onCopyPrimaryLink={this.onCopyPrimaryLink}
          isArchiveFolder={isArchiveFolder}
          isIndexEditingMode={isIndexEditingMode}
          showLifetimeIcon={showLifetimeIcon}
          expiredDate={expiredDate}
          roomLifetime={roomLifetime}
          onCreateRoom={this.onCreateRoom}
          isTemplatesFolder={isTemplatesFolder}
          isRecentFolder={isRecentFolder}
          onRetryVectorization={this.onRetryVectorization}
          isTrashFolder={isTrashFolder}
          openShareTab={this.openShareTab}
          onOpenPrivateLinks={
            this.getPrivateLinksCount() === 0
              ? undefined
              : this.openPrivateLinks
          }
          privateLinksCount={this.getPrivateLinksCount()}
          onUseInChat={
            this.getUseInChatRoom() ? this.onUseInChat : undefined
          }
        />
      );

      return (
        <WrappedComponent
          quickButtonsComponent={quickButtonsComponent}
          {...this.props}
        />
      );
    }
  }

  return inject(
    ({
      authStore,
      settingsStore,
      filesActionsStore,
      dialogsStore,
      publicRoomStore,
      treeFoldersStore,
      filesStore,
      infoPanelStore,
      indexingStore,
      contextOptionsStore,
      selectedFolderStore,
      filesSettingsStore,
      aiPresetsStore,
      skillsStore,
      userStore,
      currentTariffStatusStore,
    }) => {
      const {
        setFavoriteAction,
        onSelectItem,
        onCreateRoomFromTemplate,
        lockFileAction,
        retryVectorization,
      } = filesActionsStore;
      const {
        isPersonalRoom,
        isArchiveFolder,
        isTemplatesFolder,
        isTrashFolder,
        isRecentFolder,
        isPrivacyFolder,
      } = treeFoldersStore;

      const { isIndexEditingMode } = indexingStore;

      const { setSharingPanelVisible } = dialogsStore;

      const { isPublicRoom } = publicRoomStore;

      const {
        setShareChanged,
        infoPanelRoomSelection,
        showForcedInfoPanelLoader,
      } = infoPanelStore;

      const { getManageLinkOptions } = contextOptionsStore;

      return {
        theme: settingsStore.theme,
        culture: settingsStore.culture,
        isAdmin: authStore.isAdmin,
        setFavoriteAction,
        onSelectItem,
        setSharingPanelVisible,
        isPublicRoom,
        isPersonalRoom,
        isArchiveFolder,
        setShareChanged,
        isIndexEditingMode,
        roomLifetime:
          infoPanelRoomSelection?.lifetime ?? selectedFolderStore?.lifetime,
        getManageLinkOptions,
        isTemplatesFolder,
        onCreateRoomFromTemplate,
        setBufferSelection: filesStore.setBufferSelection,
        resetSelections: filesStore.resetSelections,
        lockFileAction,
        isRecentFolder,
        retryVectorization,
        isTrashFolder,
        showForcedInfoPanelLoader,
        isLinkBlockedByAdmin: filesSettingsStore.isLinkBlockedByAdmin,
        privateRoomLinks: filesSettingsStore.privateRoomLinks,
        isPrivacyFolder,
        // The room that is open, whose right decides the links of its items.
        // shortcut: inside a subfolder the room is known only once the info
        // panel has read it, so the mark of a nested item appears then;
        // upgrade when the open folder carries the rights of its room.
        openRoom: selectedFolderStore.isRoom
          ? selectedFolderStore
          : infoPanelStore.infoPanelRoom,
        // Who may use the AI chat, as Shell decides it (`canUseAi`).
        canUseAiChat:
          authStore.isAuthenticated &&
          !userStore?.user?.isVisitor &&
          !currentTariffStatusStore?.isNotPaidPeriod &&
          !!settingsStore.aiServicesEnabled,
        // The open folder, which tells a skill of a skill set.
        openFolder: {
          id: selectedFolderStore.id,
          title: selectedFolderStore.title,
          roomType: selectedFolderStore.roomType,
          parentRoomType: selectedFolderStore.parentRoomType,
        },
        requestUseInChat: aiPresetsStore.requestUseInChat,
        // What a skill's file says of itself, read by its row: its name is
        // the command "Use in chat" puts in the composer.
        getSkill: skillsStore.get,
        // Knowledge bases are put to use only while vectorization is on.
        vectorizationEnabled:
          settingsStore.aiConfig?.vectorizationEnabled !== false,
      };
    },
  )(observer(WithQuickButtons));
}

