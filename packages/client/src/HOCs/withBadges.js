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
import { ShareAccessRights, FileStatus } from "@docspace/shared/enums";

import config from "PACKAGE_FILE";
import { copyShareLink } from "@docspace/shared/utils/copy";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import Badges from "@docspace/shared/components/badges";
import { ShareLinkService } from "@docspace/shared/services/share-link.service";

import NewFilesBadge from "SRC_DIR/components/NewFilesBadge";
import PluginItemBadges from "SRC_DIR/components/PluginItemBadges";
import { canRoomHaveBadges } from "SRC_DIR/helpers/plugins/itemBadges";
import { getRoomBadgeItems } from "SRC_DIR/helpers/plugins/articleBadges";
import EditorsTooltip from "SRC_DIR/components/EditorsTooltip";

export default function withBadges(WrappedComponent) {
  class WithBadges extends React.Component {
    constructor(props) {
      super(props);

      this.state = {
        disableBadgeClick: false,
        disableUnpinClick: false,
        isLoading: false,
      };
    }

    onShowVersionHistory = () => {
      const {
        item,
        setIsVerHistoryPanel,
        fetchFileVersions,

        isTrashFolder,
      } = this.props;
      if (isTrashFolder) return;
      fetchFileVersions(`${item.id}`, item.security);
      setIsVerHistoryPanel(true);
    };

    onBadgeClick = (e) => {
      e?.stopPropagation?.();

      const { disableBadgeClick } = this.state;
      if (disableBadgeClick) return;

      const { item, markAsRead } = this.props;
      this.setState(() => ({
        disableBadgeClick: true,
      }));

      const enableBadgeClick = () => {
        this.setState({ disableBadgeClick: false });
      };

      if (item.fileExst) {
        markAsRead([], [item.id], item).then(() => {
          enableBadgeClick();
        });
      }
    };

    onUnpinClick = (e) => {
      const { disableUnpinClick } = this.state;
      if (disableUnpinClick) return;

      this.setState({ disableUnpinClick: true });

      const { t, setPinAction } = this.props;

      const {
        action,
        id,
        isaiagent = false,
      } = e.target.closest(".is-pinned").dataset;

      if (!action && !id) return;

      setPinAction(action, id, t, isaiagent).then(() => {
        this.setState({ disableUnpinClick: false });
      });
    };

    onUnmuteClick = (e) => {
      const { t, setMuteAction } = this.props;
      const elem = e.target.closest(".is-mute");
      const data = elem.dataset;
      const { id, rootfolderid } = data;

      setMuteAction(
        "unmute",
        { id, rootFolderId: rootfolderid, new: data.new },
        t,
      );
    };

    setConvertDialogVisible = () => {
      const {
        setConvertItem,
        setConvertDialogVisible,
        setConvertDialogData,
        item,
      } = this.props;

      setConvertItem(item);
      setConvertDialogVisible(true);
      setConvertDialogData({
        files: item,
      });
    };

    onCopyPrimaryLink = async () => {
      const { t, item } = this.props;
      const primaryLink = await ShareLinkService.getPrimaryLink(item);
      if (primaryLink) {
        copyShareLink(primaryLink.sharedTo.shareLink);
        toastr.success(t("Common:LinkSuccessfullyCopied"));
      }
    };

    openLocationFile = () => {
      const { checkAndOpenLocationAction, item } = this.props;

      const { draftLocation, ...options } = item;

      const file = {
        ...options,
        parentId: draftLocation.folderId,
        parentTitle: draftLocation.folderTitle,
        id: draftLocation.fileId,
        title: draftLocation.fileTitle,
      };

      checkAndOpenLocationAction?.(file);
    };

    onCreateRoom = () => {
      const { item, onCreateRoomFromTemplate } = this.props;

      onCreateRoomFromTemplate(item, true);
    };

    onRetryVectorization = () => {
      const { item, retryVectorization } = this.props;

      retryVectorization([item]);
    };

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

    getEditingUsersTooltip = () => {
      const { t, item, currentUserId } = this.props;
      const { editingBy, activeEditors } = item;

      const currentEditingBy = activeEditors || editingBy;

      if (!currentEditingBy) return undefined;

      const userNames = Object.entries(currentEditingBy)
        .map(([userId, user]) => {
          if (currentUserId && userId === currentUserId) {
            return t("Common:MeLabel");
          }
          return user;
        })
        .join(", ");

      return userNames
        ? t("Common:EditingBy", { users: userNames })
        : undefined;
    };

    render() {
      const {
        t,
        theme,
        item,
        isTrashFolder,
        isPrivacyFolder,
        onFilesClick,
        isAdmin,
        isVisitor,
        isDesktopClient,
        viewAs,
        isMutedBadge,
        isArchiveFolderRoot,
        isArchiveFolder,
        isPublicRoom,
        isTemplatesFolder,
        isExtsCustomFilter,
        customFilterHelpUrl,
        isRecentFolder,
        currentUserId,
        articleBadgeItems,
      } = this.props;
      const { fileStatus, access, mute } = item;

      const newItems =
        item.new ||
        (!mute && (fileStatus & FileStatus.IsNew) === FileStatus.IsNew);
      const canHavePluginBadges = item.isRoom && canRoomHaveBadges(item);
      const pluginItems = canHavePluginBadges
        ? getRoomBadgeItems(articleBadgeItems, item.id)
        : [];
      const showNew =
        (!!newItems || pluginItems.length > 0) && !isPublicRoom;

      const accessToEdit =
        access === ShareAccessRights.FullAccess ||
        access === ShareAccessRights.None; // TODO: fix access type for owner (now - None)

      const badgesComponent = (
        <Badges
          t={t}
          themeIsBase={theme?.isBase}
          item={item}
          isAdmin={isAdmin}
          isVisitor={isVisitor}
          showNew={showNew}
          newItems={newItems}
          isTrashFolder={isTrashFolder}
          isPrivacyFolder={isPrivacyFolder}
          isArchiveFolderRoot={isArchiveFolderRoot}
          isDesktopClient={isDesktopClient}
          accessToEdit={accessToEdit}
          onShowVersionHistory={this.onShowVersionHistory}
          onBadgeClick={this.onBadgeClick}
          onUnpinClick={this.onUnpinClick}
          onUnmuteClick={this.onUnmuteClick}
          onRetryVectorization={this.onRetryVectorization}
          openLocationFile={this.openLocationFile}
          setConvertDialogVisible={this.setConvertDialogVisible}
          onClickLock={this.onClickLock}
          onFilesClick={onFilesClick}
          viewAs={viewAs}
          isMutedBadge={isMutedBadge}
          onCopyPrimaryLink={this.onCopyPrimaryLink}
          isArchiveFolder={isArchiveFolder}
          onCreateRoom={this.onCreateRoom}
          isTemplatesFolder={isTemplatesFolder}
          isExtsCustomFilter={isExtsCustomFilter}
          customFilterExternalLink={customFilterHelpUrl}
          newFilesBadge={
            <NewFilesBadge
              className="tablet-badge"
              newFilesCount={newItems || 0}
              pluginItems={pluginItems}
              folderId={item.id}
              mute={mute}
              isRoom={item.isRoom}
            />
          }
          pluginBadges={
            canHavePluginBadges ? (
              <PluginItemBadges roomId={item.id} isTile={viewAs === "tile"} />
            ) : null
          }
          isRecentFolder={isRecentFolder}
          isPublicRoom={isPublicRoom}
          onClickFavorite={this.onClickFavorite}
          editorsTooltip={
            <EditorsTooltip item={item} currentUserId={currentUserId} />
          }
        />
      );

      return (
        <WrappedComponent badgesComponent={badgesComponent} {...this.props} />
      );
    }
  }

  return inject(
    (
      {
        authStore,
        treeFoldersStore,
        filesActionsStore,
        versionHistoryStore,
        dialogsStore,
        filesStore,
        publicRoomStore,
        userStore,
        settingsStore,
        filesSettingsStore,
        pluginStore,
      },
      { item },
    ) => {
      const {
        isRecycleBinFolder,
        isPrivacyFolder,
        isArchiveFolderRoot,
        isArchiveFolder,
        isTemplatesFolder,
        isRecentFolder,
      } = treeFoldersStore;
      const {
        markAsRead,
        setPinAction,
        setMuteAction,
        checkAndOpenLocationAction,
        onCreateRoomFromTemplate,
        retryVectorization,
        setFavoriteAction,
      } = filesActionsStore;
      const {
        isTabletView,
        isDesktopClient,
        theme,
        customFilterHelpUrl,
      } = settingsStore;
      const { setIsVerHistoryPanel, fetchFileVersions } = versionHistoryStore;
      const { setConvertDialogVisible, setConvertItem, setConvertDialogData } =
        dialogsStore;
      const { setIsLoading, isMuteCurrentRoomNotifications } = filesStore;
      const { roomType, mute } = item;

      const isRoom = !!roomType;
      const isMutedBadge = isRoom ? mute : isMuteCurrentRoomNotifications;

      const extsCustomFilter =
        filesSettingsStore?.extsWebCustomFilterEditing || [];
      const isExtsCustomFilter = extsCustomFilter.includes(item.fileExst);

      return {
        isArchiveFolderRoot,
        theme,
        isAdmin: authStore.isAdmin,
        isVisitor: userStore?.user?.isVisitor || !userStore?.user,
        isTrashFolder: isRecycleBinFolder,
        isPrivacyFolder,
        homepage: config.homepage,
        isTabletView,
        setIsVerHistoryPanel,
        fetchFileVersions,
        markAsRead,
        setIsLoading,
        setConvertDialogVisible,
        setConvertDialogData,
        setConvertItem,
        isDesktopClient,
        setPinAction,
        setMuteAction,
        isMutedBadge,
        isArchiveFolder,
        isPublicRoom: publicRoomStore.isPublicRoom,
        checkAndOpenLocationAction,
        isTemplatesFolder,
        onCreateRoomFromTemplate,
        isExtsCustomFilter,
        customFilterHelpUrl,
        retryVectorization,
        setFavoriteAction,
        isRecentFolder,
        currentUserId: userStore?.user?.id,
        articleBadgeItems: pluginStore.articleBadgeItemsList,
      };
    },
  )(observer(WithBadges));
}

