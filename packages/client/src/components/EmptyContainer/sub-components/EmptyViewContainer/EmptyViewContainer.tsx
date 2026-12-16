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
import { useTranslation } from "react-i18next";

import { EmptyView } from "@docspace/shared/components/empty-view";
import AIFeaturesDialog from "@onlyoffice/apps-ui-kit/billing/services/panels/ai-service/AIFeaturesDialog";
import { getFolderInfo } from "@docspace/shared/api/files";
import { FolderType } from "@docspace/shared/enums";
import ClientSimpleTopUpDialog from "./ClientSimpleTopUpDialog";

import EmptyPrivateRoomView from "../../EmptyPrivateRoomView";
import EmptyEncryptedRoomsNoKey, {
  showsNoKeyEmptyState,
} from "../../EmptyEncryptedRoomsNoKey";

import { useEmptyView, useOptions } from "./EmptyViewContainer.hooks";
import type {
  EmptyViewContainerProps,
  InjectedEmptyViewContainerProps,
  OutEmptyViewContainerProps,
} from "./EmptyViewContainer.types";

const EmptyViewContainer = observer((props: EmptyViewContainerProps) => {
  const { t } = useTranslation([
    "EmptyView",
    "Files",
    "Common",
    "Translations",
  ]);

  const { isCardLinkedToPortal } = props;

  const {
    options,
    aiFeaturesDialogVisible,
    onCloseAIFeaturesDialog,
    onDialogActivate,
    simpleTopUpDialogVisible,
    onCloseSimpleTopUpDialog,
    onAIActivated,
    isActivating,
  } = useOptions(props, t);
  const emptyViewOptions = useEmptyView(props, t);

  const { description, title, icon } = emptyViewOptions;

  if (props.isPrivacyFolder) {
    return (
      <EmptyPrivateRoomView
        folderView={props.isFolder ? { title, icon } : undefined}
      />
    );
  }

  if (
    showsNoKeyEmptyState({
      isPrivateRoomsRoot: props.isPrivateRoomsRoot,
      isRootEmptyPage: props.isRootEmptyPage,
      encryptionKeys: props.encryptionKeys,
      isGuest: props.isVisitor,
    })
  ) {
    return (
      <EmptyEncryptedRoomsNoKey
        userId={props.userId ? String(props.userId) : undefined}
        userEmail={props.userEmail}
        setUserEncryptionKeys={props.setUserEncryptionKeys}
      />
    );
  }

  return (
    <>
      <EmptyView
        icon={icon}
        title={title}
        options={options}
        description={description}
      />
      <AIFeaturesDialog
        visible={aiFeaturesDialogVisible}
        onClose={onCloseAIFeaturesDialog}
        onActivate={onDialogActivate}
        isCardLinkedToPortal={isCardLinkedToPortal ?? false}
        isActivating={isActivating}
      />
      <ClientSimpleTopUpDialog
        visible={simpleTopUpDialogVisible}
        onClose={onCloseSimpleTopUpDialog}
        onConfirm={onAIActivated}
        language={props.language}
      />
    </>
  );
});

const InjectedEmptyViewContainer = inject<
  TStore,
  OutEmptyViewContainerProps,
  InjectedEmptyViewContainerProps
>(
  ({
    contextOptionsStore,
    selectedFolderStore,
    dialogsStore,
    infoPanelStore,
    treeFoldersStore,
    clientLoadingStore,
    userStore,
    currentQuotaStore,
    publicRoomStore,
    peopleStore,
    paymentStore,
    settingsStore,
    authStore,
    filesStore,
    aiPresetsStore,
  }): InjectedEmptyViewContainerProps => {
    const { isWarningRoomsDialog, isWarningAIAgentsDialog } =
      currentQuotaStore;

    const { isPublicRoom } = publicRoomStore;
    const { isFrame, logoText } = settingsStore;
    const language = authStore.language ?? "en";

    const { myFolderId, myFolder, roomsFolder, isPrivacyFolder } =
      treeFoldersStore;

    const { setIsSectionFilterLoading } = clientLoadingStore;

    const { onClickInviteUsers, onCreateAndCopySharedLink } =
      contextOptionsStore;

    const { inviteUser } = peopleStore.contextOptionsStore!;

    const {
      setIsVisible: setVisibleInfoPanel,
      isVisible: isVisibleInfoPanel,
      setView: setViewInfoPanel,
    } = infoPanelStore;

    const {
      setSelectFileFormRoomDialogVisible,
      setSelectFileKnowledgeRoomDialogVisible,
      setAddKnowledgeWebsiteDialogVisible,
      setQuotaWarningDialogVisible,
      setTemplateAccessSettingsVisible,
    } = dialogsStore;

    const { security, access } = selectedFolderStore;
    // The Private list is a rooms list under a root of its own. Its empty
    // view is the rooms one, with the texts the Private address picks.
    const rootFolderType =
      selectedFolderStore.rootFolderType === FolderType.PrivateRooms
        ? FolderType.Rooms
        : selectedFolderStore.rootFolderType;

    const selectedFolder = selectedFolderStore.getSelectedFolder();

    const userId = userStore?.user?.id;

    const refreshCurrentFolder = async () => {
      if (!selectedFolder?.id) return;
      const updated = await getFolderInfo(selectedFolder.id);
      if (updated.security) selectedFolderStore.setSecurity(updated.security);
    };

    return {
      access,
      security,
      selectedFolder,
      isVisibleInfoPanel,
      rootFolderType,
      myFolderId,
      myFolder,
      roomsFolder,
      isPrivacyFolder,
      userId,
      isPublicRoom,
      isWarningRoomsDialog,
      isWarningAIAgentsDialog,
      inviteUser,
      setViewInfoPanel,
      onClickInviteUsers,
      setVisibleInfoPanel,
      setIsSectionFilterLoading,
      onCreateAndCopySharedLink,
      setSelectFileFormRoomDialogVisible,
      setSelectFileKnowledgeRoomDialogVisible,
      setAddKnowledgeWebsiteDialogVisible,
      requestCreateSkill: aiPresetsStore.requestCreateSkill,
      setQuotaWarningDialogVisible,
      setTemplateAccessSettingsVisible,
      isVisitor: userStore?.user?.isVisitor,
      isPrivateRoomsRoot:
        selectedFolderStore.rootFolderType === FolderType.PrivateRooms,
      encryptionKeys: userStore?.encryptionKeys,
      setUserEncryptionKeys: userStore?.setUserEncryptionKeys,
      userEmail: userStore?.user?.email,
      isFrame,
      logoText,
      filterFolderType: filesStore.filter.folderType,
      roomsFilterSearchArea: filesStore.roomsFilter.searchArea,
      isCardLinkedToPortal: paymentStore.isCardLinkedToPortal,
      enableAIService: paymentStore.enableAIService,
      getAIConfig: settingsStore.getAIConfig,
      refreshCurrentFolder,
      refreshPaymentInfo: authStore.getPaymentInfo,
      language,
      templateGalleryAvailable: settingsStore.templateGalleryAvailable,
      vectorizationEnabled: settingsStore.aiConfig?.vectorizationEnabled !== false,
      isCreateSkillWithAIAvailable:
        contextOptionsStore.isCreateSkillWithAIAvailable,
      isCreateSkillAvailable: contextOptionsStore.isCreateSkillAvailable,
      isCreateMarkdownAvailable: contextOptionsStore.isCreateMarkdownAvailable,
      onShowTemplateGallery: contextOptionsStore.onShowTemplateGallery,
      createRoom: contextOptionsStore.onCreateRoom,
    };
  },
)(EmptyViewContainer as React.FC<OutEmptyViewContainerProps>);

export default InjectedEmptyViewContainer;
