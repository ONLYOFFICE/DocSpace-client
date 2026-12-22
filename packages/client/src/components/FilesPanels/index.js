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

import React, { useMemo, useState, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { inject, observer } from "mobx-react";

import {
  Events,
  FilesSelectorFilterTypes,
  FilterType,
  RoomsType,
} from "@docspace/shared/enums";

import { StopFillingDialog } from "@docspace/shared/dialogs/stop-filling";
import { Portal } from "@onlyoffice/apps-ui-kit/components/portal";

import {
  UploadPanel,
  VersionHistoryPanel,
  HotkeysPanel,
  InvitePanel,
  EditLinkPanel,
  EmbeddingPanel,
  ConversionPanel,
  ShareFormPanel,
  MetadataAIPanel,
} from "../panels";
import {
  ConnectDialog,
  EmptyTrashDialog,
  DeleteDialog,
  DownloadDialog,
  ConflictResolveDialog,
  ConvertDialog,
  InviteQuotaWarningDialog,
  CreateRoomConfirmDialog,
  SubmitToFormGallery,
  EditGroupMembersDialog,
  ChangeQuotaDialog,
  DeleteLinkDialog,
  MoveToPublicRoom,
  SettingsPluginDialog,
  PluginDialog,
  DeletePluginDialog,
  ShareFolderDialog,
  RoomLogoCoverDialog,
  DeleteVersionDialog,
  CancelOperationDialog,
  ReducedRightsDialog,
  EditRoomGroupsDialog,
  AddRoomToGroupDialog,
  PauseSubmissionsDialog,
} from "../dialogs";
import ConvertPasswordDialog from "../dialogs/ConvertPasswordDialog";
import ArchiveDialog from "../dialogs/ArchiveDialog";
import RestoreRoomDialog from "../dialogs/RestoreRoomDialog";
import PreparationPortalDialog from "../dialogs/PreparationPortalDialog";
import CreateRoomTemplateDialog from "../dialogs/CreateRoomTemplate/CreateRoomTemplate";
import FilesSelector from "../FilesSelector";

import LeaveRoomDialog from "../dialogs/LeaveRoomDialog";
import ChangeRoomOwnerPanel from "../panels/ChangeRoomOwnerPanel";
import ReorderIndexDialog from "../dialogs/ReorderIndexDialog";
import LifetimeDialog from "../dialogs/LifetimeDialog";
import { SharePDFFormDialog } from "../dialogs/SharePDFFormDialog";
import { FillPDFDialog } from "../dialogs/FillPDFDialog";
import { PasswordEntryDialog } from "../dialogs/PasswordEntryDialog";
import CloseEditIndexDialog from "../dialogs/CloseEditIndexDialog";
import FillingStatusPanel from "../panels/FillingStatusPanel";
import ExternalSyncDbPanel from "../panels/ExternalSyncDbPanel";
import TemplateAccessSettingsPanel from "../panels/TemplateAccessSettingsPanel";
import RemoveUserConfirmationDialog from "../dialogs/RemoveUserConfirmationDialog";
import AssignRoles from "../dialogs/AssignRoles";
import EncryptedTransferConfirmDialog from "../dialogs/EncryptedTransferConfirmDialog";
import ShareSelector from "../ShareSelector";

import TemplateGallery from "../TemplateGallery";
import InfoPanelTemplateGallery from "../TemplateGallery/InfoPanel";
import PluginSelector from "../PluginSelector";
import AiProjectDialog from "../dialogs/AiProjectDialog";
import CreateKnowledgeBaseFromRoomDialog from "../dialogs/CreateKnowledgeBaseFromRoomDialog";
import AddKnowledgeWebsiteDialog from "../dialogs/AddKnowledgeWebsiteDialog";
import AiProjectRoomsDialog from "../dialogs/AiProjectRoomsDialog";
import EditSkillDialog from "../dialogs/EditSkillDialog";

const Panels = (props) => {
  const {
    aiProjectDialogVisible,
    createKnowledgeBaseFromRoomRoomId,
    addKnowledgeWebsiteDialogVisible,
    aiProjectRoomsDialogVisible,
    editSkillDialogVisible,
    uploadPanelVisible,
    copyPanelVisible,
    moveToPanelVisible,
    restorePanelVisible,
    connectDialogVisible,
    versionHistoryPanelVisible,
    deleteDialogVisible,
    lifetimeDialogVisible,
    downloadDialogVisible,
    emptyTrashDialogVisible,
    conflictResolveDialogVisible,
    convertDialogVisible,
    createMasterForm,
    selectFileDialogVisible,
    setSelectFileDialogVisible,
    selectFileFormRoomDialogVisible,
    selectFileFormRoomFilterParam,
    setSelectFileFormRoomDialogVisible,
    copyFromTemplateForm,
    selectFileKnowledgeRoomDialogVisible,
    setSelectFileKnowledgeRoomDialogVisible,
    copyFilesToKnowledgeRoom,
    knowledgeSelectorFilter,
    isInstructionsRoom,
    hotkeyPanelVisible,
    invitePanelVisible,
    convertPasswordDialogVisible,
    createRoomConfirmDialogVisible,
    confirmDialogIsLoading,
    restoreAllPanelVisible,
    archiveDialogVisible,
    inviteQuotaWarningDialogVisible,
    preparationPortalDialogVisible,
    restoreRoomDialogVisible,
    submitToGalleryDialogVisible,
    editGroupMembersDialogVisible,
    changeQuotaDialogVisible,
    editLinkPanelIsVisible,
    deleteLinkDialogVisible,
    embeddingPanelData,
    metadataAIPanelData,
    moveToPublicRoomVisible,
    encryptedTransferConfirm,
    settingsPluginDialogVisible,
    pluginDialogVisible,
    pluginSelectorVisible,
    reactPluginModalState,
    leaveRoomDialogVisible,
    changeRoomOwnerIsVisible,
    deletePluginDialogVisible,
    shareFolderDialogVisible,
    selectFileFormRoomOpenRoot,
    reorderDialogVisible,
    fillPDFDialogData,
    createRoomTemplateDialogVisible,
    templateAccessSettingsVisible,

    setQuotaWarningDialogVisible,
    resetQuotaItem,
    isShowWarningDialog,
    isShowAIAgentsWarningDialog,
    roomLogoCoverDialogVisible,
    passwordEntryDialogDate,
    closeEditIndexDialogVisible,
    conversionVisible,
    deleteVersionDialogVisible,

    setStopFillingDialogVisible,
    stopFillingDialogData,
    operationCancelVisible,
    isShareFormData,
    reducedRightsVisible,
    removeUserConfirmation,
    assignRolesDialogVisible,
    templateGalleryVisible,
    isVisibleInfoPanelTemplateGallery,
    editRoomGroupsDialogVisible,
    getCovers,
    currentColorScheme,
    covers,
    setArrRoomGroups,
    setEditRoomGroupsDialogVisible,
    arrRoomGroups,
    addRoomToGroupDialogVisible,
    pauseSubmissionsDialogVisible,
  } = props;

  const [sharePDFForm, setSharePDFForm] = useState({
    visible: false,
    data: null,
    onClose: null,
  });

  const onCloseStopFillingDialog = () => {
    setStopFillingDialogVisible(false);
  };

  const { t } = useTranslation(["Translations", "Common", "PDFFormDialog"]);

  const onClose = () => {
    setSelectFileDialogVisible(false);
  };

  const onCloseFileFormRoomDialog = () => {
    setSelectFileFormRoomDialogVisible(false);
  };

  const onCloseFileKnowledgeRoomDialog = () => {
    setSelectFileKnowledgeRoomDialogVisible(false);
  };

  const descriptionTextFileFormRoomDialog = useMemo(() => {
    const text = {
      [FilesSelectorFilterTypes.DOCX]: t("Common:SelectDOCXFormat"),
      // [FilesSelectorFilterTypes.DOCXF]: t("Common:SelectDOCXFFormat"),
      [FilesSelectorFilterTypes.PDF]: t("Common:SelectPDFFormat"),
      [FilterType.PDFForm]: t("Common:SelectPDFFormat"),
    };

    return text[selectFileFormRoomFilterParam];
  }, [selectFileFormRoomFilterParam, t]);

  const handleSharePDFForm = useCallback(
    /**
     * @param {CustomEvent} event
     */
    (event) => {
      const { file } = event.detail;

      setSharePDFForm({
        visible: true,
        file,
        onClose: () => {
          setSharePDFForm({ visible: false, onClose: null, file: null });
        },
      });
    },
    [],
  );

  useEffect(() => {
    window.addEventListener(Events.Share_PDF_Form, handleSharePDFForm);

    return () => {
      window.removeEventListener(Events.Share_PDF_Form, handleSharePDFForm);
    };
  }, [handleSharePDFForm]);

  useEffect(() => {
    if (isShowWarningDialog) {
      setQuotaWarningDialogVisible(true);

      resetQuotaItem();
    }
    return () => {
      resetQuotaItem();
    };
  }, [isShowWarningDialog]);

  // The same for a new agent, skill set or knowledge base: the AI agents
  // limit, told apart from the rooms one.
  useEffect(() => {
    if (isShowAIAgentsWarningDialog) {
      setQuotaWarningDialogVisible(true, "aiAgentsAlmost");

      resetQuotaItem();
    }
  }, [isShowAIAgentsWarningDialog]);

  return [
    settingsPluginDialogVisible && (
      <SettingsPluginDialog
        isVisible={settingsPluginDialogVisible}
        key="settings-plugin-dialog"
      />
    ),
    deletePluginDialogVisible && (
      <DeletePluginDialog
        isVisible={deletePluginDialogVisible}
        key="delete-plugin-dialog"
      />
    ),
    (pluginDialogVisible || !!reactPluginModalState) && (
      <PluginDialog isVisible={pluginDialogVisible} key="plugin-dialog" />
    ),
    pluginSelectorVisible && (
      <Portal key="plugin-selector" element={<PluginSelector />} />
    ),
    uploadPanelVisible && <UploadPanel key="upload-panel" />,
    conversionVisible && <ConversionPanel key="conversion-panel" />,
    (moveToPanelVisible ||
      copyPanelVisible ||
      restorePanelVisible ||
      restoreAllPanelVisible) && (
      <FilesSelector
        key="files-selector"
        isMove={moveToPanelVisible}
        isCopy={copyPanelVisible}
        isRestore={restorePanelVisible}
        isRestoreAll={restoreAllPanelVisible}
        disableBySecurity="UseChat"
        isPortalView
      />
    ),
    connectDialogVisible && <ConnectDialog key="connect-dialog" />,
    versionHistoryPanelVisible && (
      <VersionHistoryPanel key="version-history-panel" />
    ),
    deleteDialogVisible && <DeleteDialog key="delete-dialog" />,
    lifetimeDialogVisible && <LifetimeDialog key="lifetime-dialog" />,
    emptyTrashDialogVisible && <EmptyTrashDialog key="empty-trash-dialog" />,
    downloadDialogVisible && <DownloadDialog key="download-dialog" />,
    conflictResolveDialogVisible && (
      <ConflictResolveDialog key="conflict-resolve-dialog" />
    ),
    convertDialogVisible && <ConvertDialog key="convert-dialog" />,
    (createRoomConfirmDialogVisible || confirmDialogIsLoading) && (
      <CreateRoomConfirmDialog key="create-room-confirm-dialog" />
    ),
    selectFileDialogVisible && (
      <FilesSelector
        key="select-file-dialog"
        filterParam={FilesSelectorFilterTypes.DOCX}
        isPanelVisible={selectFileDialogVisible}
        onSelectFile={createMasterForm}
        onClose={onClose}
        withRecentTreeFolder
        withFavoritesTreeFolder
        isPortalView
      />
    ),
    selectFileFormRoomDialogVisible && (
      <FilesSelector
        isFormRoom
        isPanelVisible
        key="select-file-form-room-dialog"
        onClose={onCloseFileFormRoomDialog}
        openRoot={selectFileFormRoomOpenRoot}
        onSelectFile={(file) => copyFromTemplateForm(file, t)}
        filterParam={selectFileFormRoomFilterParam}
        descriptionText={descriptionTextFileFormRoomDialog}
        withRecentTreeFolder
        withFavoritesTreeFolder
        isPortalView
      />
    ),
    selectFileKnowledgeRoomDialogVisible && (
      <FilesSelector
        isFormRoom
        isPanelVisible
        isMultiSelect
        key="select-file-knowledge-room-dialog"
        onClose={onCloseFileKnowledgeRoomDialog}
        openRoot
        onSelectFile={(files) => copyFilesToKnowledgeRoom(files)}
        filterParam={
          // An Instructions room takes Markdown skills only.
          isInstructionsRoom ? "md" : knowledgeSelectorFilter
        }
        descriptionText=""
        withRecentTreeFolder
        withFavoritesTreeFolder
        isPortalView
      />
    ),
    hotkeyPanelVisible && <HotkeysPanel key="hotkey-panel" />,
    invitePanelVisible && <InvitePanel key="invite-panel" />,
    convertPasswordDialogVisible && (
      <ConvertPasswordDialog key="convert-password-dialog" />
    ),
    archiveDialogVisible && <ArchiveDialog key="archive-dialog" />,
    restoreRoomDialogVisible && <RestoreRoomDialog key="archive-dialog" />,
    inviteQuotaWarningDialogVisible && (
      <InviteQuotaWarningDialog key="invite-users-warning-dialog" />
    ),
    preparationPortalDialogVisible && (
      <PreparationPortalDialog key="preparation-portal-dialog" />
    ),
    submitToGalleryDialogVisible && (
      <SubmitToFormGallery key="submit-to-form-gallery-dialog" />
    ),
    editGroupMembersDialogVisible && (
      <EditGroupMembersDialog key="edit-group-members-dialog" />
    ),
    changeQuotaDialogVisible && <ChangeQuotaDialog key="change-quota-dialog" />,
    editLinkPanelIsVisible && <EditLinkPanel key="edit-link-panel" />,
    deleteLinkDialogVisible && <DeleteLinkDialog key="delete-link-dialog" />,
    embeddingPanelData.visible && <EmbeddingPanel key="embedding-panel" />,
    metadataAIPanelData.visible && <MetadataAIPanel key="metadata-ai-panel" />,
    moveToPublicRoomVisible && (
      <MoveToPublicRoom key="move-to-public-room-panel" />
    ),
    encryptedTransferConfirm && (
      <EncryptedTransferConfirmDialog key="encrypted-transfer-confirm-dialog" />
    ),
    leaveRoomDialogVisible && <LeaveRoomDialog key="leave-room-dialog" />,
    changeRoomOwnerIsVisible && (
      <ChangeRoomOwnerPanel key="change-room-owner" />
    ),
    shareFolderDialogVisible && <ShareFolderDialog key="share-folder-dialog" />,
    reorderDialogVisible && <ReorderIndexDialog key="reorder-index-dialog" />,
    createRoomTemplateDialogVisible && (
      <CreateRoomTemplateDialog key="create-room-template-dialog" />
    ),
    templateAccessSettingsVisible && (
      <TemplateAccessSettingsPanel key="template-access-settings" />
    ),
    sharePDFForm.visible && (
      <SharePDFFormDialog key="share-pdf-form-dialog" {...sharePDFForm} />
    ),
    fillPDFDialogData.visible && (
      <FillPDFDialog key="fill-pdf-form-dialog" {...fillPDFDialogData} />
    ),
    roomLogoCoverDialogVisible && (
      <RoomLogoCoverDialog key="room-logo-cover-dialog" />
    ),
    passwordEntryDialogDate.visible && (
      <PasswordEntryDialog
        key="password-entry-dialog"
        item={passwordEntryDialogDate.item}
        isDownload={passwordEntryDialogDate.isDownload}
      />
    ),
    closeEditIndexDialogVisible && (
      <CloseEditIndexDialog key="close-edit-index-dialog-dialog" />
    ),
    <FillingStatusPanel key="filling-status-panel" />,
    <ExternalSyncDbPanel key="external-sync-db-panel" />,
    deleteVersionDialogVisible && (
      <DeleteVersionDialog key="delete-version-dialog" />
    ),
    stopFillingDialogData.visible && (
      <StopFillingDialog
        key="stop-filling-dialog"
        visible={stopFillingDialogData.visible}
        formId={stopFillingDialogData.formId}
        onClose={onCloseStopFillingDialog}
      />
    ),
    operationCancelVisible && (
      <CancelOperationDialog key="cancel-operation-dialog" />
    ),
    isShareFormData.visible && (
      <ShareFormPanel key="share-form-dialog" {...isShareFormData} />
    ),
    reducedRightsVisible ? (
      <ReducedRightsDialog key="reduced-rights-dialog" />
    ) : null,
    removeUserConfirmation && (
      <RemoveUserConfirmationDialog key="remove-user-confirmation-dialog" />
    ),
    assignRolesDialogVisible && <AssignRoles key="assign-roles-dialog" />,
    <ShareSelector key="share-selector" />,
    templateGalleryVisible && <TemplateGallery key="template-gallery" />,
    isVisibleInfoPanelTemplateGallery && (
      <InfoPanelTemplateGallery key="template-gallery-info-panel" />
    ),
    editRoomGroupsDialogVisible && (
      <EditRoomGroupsDialog
        key="edit-room-groups-dialog"
        currentColorScheme={currentColorScheme}
        getCovers={getCovers}
        covers={covers}
        setArrRoomGroups={setArrRoomGroups}
        setEditRoomGroupsDialogVisible={setEditRoomGroupsDialogVisible}
        arrRoomGroups={arrRoomGroups}
      />
    ),
    addRoomToGroupDialogVisible && (
      <AddRoomToGroupDialog key="add-room-to-group-dialog" />
    ),
    pauseSubmissionsDialogVisible && (
      <PauseSubmissionsDialog key="pause-submissions-dialog" />
    ),
    aiProjectDialogVisible && <AiProjectDialog key="ai-project-dialog" />,
    createKnowledgeBaseFromRoomRoomId != null && (
      <CreateKnowledgeBaseFromRoomDialog
        key={`create-knowledge-base-from-room-${createKnowledgeBaseFromRoomRoomId}`}
      />
    ),
    addKnowledgeWebsiteDialogVisible && (
      <AddKnowledgeWebsiteDialog key="add-knowledge-website-dialog" />
    ),
    aiProjectRoomsDialogVisible && (
      <AiProjectRoomsDialog key="ai-project-rooms-dialog" />
    ),
    editSkillDialogVisible && <EditSkillDialog key="edit-skill-dialog" />,
  ];
};

export default inject(
  ({
    settingsStore,
    dialogsStore,
    uploadDataStore,
    versionHistoryStore,
    backup,
    createEditRoomStore,
    pluginStore,
    currentQuotaStore,
    filesActionsStore,
    filesStore,
    oformsStore,
    filesSettingsStore,
    aiProjectsStore,
    selectedFolderStore,
  }) => {
    const {
      copyPanelVisible,
      moveToPanelVisible,
      restorePanelVisible,
      connectDialogVisible,
      deleteDialogVisible,
      lifetimeDialogVisible,
      downloadDialogVisible,
      emptyTrashDialogVisible,
      conflictResolveDialogVisible,
      convertDialogVisible,
      createRoomDialogVisible,
      createRoomConfirmDialogVisible,
      convertPasswordDialogVisible,
      connectItem,
      restoreAllPanelVisible,
      archiveDialogVisible,
      restoreRoomDialogVisible,

      createMasterForm,
      selectFileDialogVisible,
      setSelectFileDialogVisible,
      selectFileFormRoomDialogVisible,
      selectFileFormRoomFilterParam,
      setSelectFileFormRoomDialogVisible,
      selectFileKnowledgeRoomDialogVisible,
      setSelectFileKnowledgeRoomDialogVisible,
      invitePanelOptions,
      inviteQuotaWarningDialogVisible,
      changeQuotaDialogVisible,
      submitToGalleryDialogVisible,
      editGroupMembersDialogVisible,
      editLinkPanelIsVisible,
      deleteLinkDialogVisible,
      embeddingPanelData,
      metadataAIPanelData,
      moveToPublicRoomVisible,
      encryptedTransferConfirm,
      leaveRoomDialogVisible,
      changeRoomOwnerIsVisible,
      shareFolderDialogVisible,
      selectFileFormRoomOpenRoot,
      reorderDialogVisible,
      fillPDFDialogData,
      roomLogoCoverDialogVisible,
      createRoomTemplateDialogVisible,
      templateAccessSettingsVisible,

      setQuotaWarningDialogVisible,
      setIsNewRoomByCurrentUser,
      setIsNewUserByCurrentUser,
      isNewUserByCurrentUser,
      isNewRoomByCurrentUser,
      isNewAIAgentByCurrentUser,
      setIsNewAIAgentByCurrentUser,
      passwordEntryDialogDate,
      closeEditIndexDialogVisible,

      setStopFillingDialogVisible,
      stopFillingDialogData,
      operationCancelVisible,

      isShareFormData,
      reducedRightsData,
      removeUserConfirmation,
      assignRolesDialogData,

      editRoomGroupsDialogVisible,
      getCovers,
      covers,
      setEditRoomGroupsDialogVisible,
      addRoomToGroupDialogVisible,
      pauseSubmissionsDialogVisible,
    } = dialogsStore;

    const { setArrRoomGroups, arrRoomGroups } = filesStore;

    const { preparationPortalDialogVisible } = backup;
    const { copyFromTemplateForm, copyFilesToKnowledgeRoom } =
      filesActionsStore;

    const { uploadPanelVisible, conversionVisible } = uploadDataStore;
    const {
      isVisible: versionHistoryPanelVisible,
      deleteVersionDialogVisible,
    } = versionHistoryStore;

    const { hotkeyPanelVisible, currentColorScheme } = settingsStore;

    const { confirmDialogIsLoading } = createEditRoomStore;
    const {
      isRoomsTariffAlmostLimit,
      isUserTariffAlmostLimit,
      isAIAgentsTariffAlmostLimit,
    } = currentQuotaStore;

    const {
      settingsPluginDialogVisible,
      deletePluginDialogVisible,
      pluginDialogVisible,
      pluginSelectorVisible,
      reactPluginModalState,
    } = pluginStore;

    const { templateGalleryVisible, isVisibleInfoPanelTemplateGallery } =
      oformsStore;

    const isAccounts = window.location.href.indexOf("accounts/people") !== -1;
    const resetQuotaItem = () => {
      if (isNewUserByCurrentUser) setIsNewUserByCurrentUser(false);
      if (isNewRoomByCurrentUser) setIsNewRoomByCurrentUser(false);
      if (isNewAIAgentByCurrentUser) setIsNewAIAgentByCurrentUser(false);
    };

    const closeItems = JSON.parse(localStorage.getItem("warning-dialog")) || [];

    const isShowWarningDialog = isAccounts
      ? isUserTariffAlmostLimit &&
        !closeItems.includes("user-quota") &&
        isNewUserByCurrentUser
      : isRoomsTariffAlmostLimit &&
        !closeItems.includes("room-quota") &&
        isNewRoomByCurrentUser;

    const isShowAIAgentsWarningDialog =
      !isAccounts &&
      isAIAgentsTariffAlmostLimit &&
      !closeItems.includes("ai-agent-quota") &&
      isNewAIAgentByCurrentUser;

    return {
      aiProjectDialogVisible: aiProjectsStore.projectDialog !== null,
      createKnowledgeBaseFromRoomRoomId: dialogsStore
        .createKnowledgeBaseFromRoomDialog.visible
        ? (dialogsStore.createKnowledgeBaseFromRoomDialog.room?.id ?? null)
        : null,
      addKnowledgeWebsiteDialogVisible:
        dialogsStore.addKnowledgeWebsiteDialogVisible,
      aiProjectRoomsDialogVisible: aiProjectsStore.roomsSelector !== null,
      editSkillDialogVisible:
        dialogsStore.editSkillFile !== null ||
        dialogsStore.newSkillFolderId !== null ||
        dialogsStore.fixSkillFile !== null,
      preparationPortalDialogVisible,
      uploadPanelVisible,
      copyPanelVisible,
      moveToPanelVisible,
      restorePanelVisible,
      connectDialogVisible: connectDialogVisible || !!connectItem,
      versionHistoryPanelVisible,
      deleteDialogVisible,
      lifetimeDialogVisible,
      downloadDialogVisible,
      emptyTrashDialogVisible,
      conflictResolveDialogVisible,
      convertDialogVisible,
      createRoomDialogVisible,
      createRoomConfirmDialogVisible,
      convertPasswordDialogVisible,
      selectFileDialogVisible,
      createMasterForm,
      setSelectFileDialogVisible,
      selectFileFormRoomDialogVisible,
      selectFileFormRoomFilterParam,
      setSelectFileFormRoomDialogVisible,
      copyFromTemplateForm,
      selectFileKnowledgeRoomDialogVisible,
      setSelectFileKnowledgeRoomDialogVisible,
      copyFilesToKnowledgeRoom,
      knowledgeSelectorFilter: filesSettingsStore.knowledgeSelectorFilter,
      isInstructionsRoom:
        selectedFolderStore.roomType === RoomsType.InstructionsRoom,
      hotkeyPanelVisible,
      restoreAllPanelVisible,
      invitePanelVisible: invitePanelOptions.visible,
      archiveDialogVisible,
      inviteQuotaWarningDialogVisible,
      confirmDialogIsLoading,
      restoreRoomDialogVisible,
      submitToGalleryDialogVisible,
      editGroupMembersDialogVisible,
      changeQuotaDialogVisible,
      editLinkPanelIsVisible,
      deleteLinkDialogVisible,
      embeddingPanelData,
      metadataAIPanelData,
      moveToPublicRoomVisible,
      encryptedTransferConfirm,
      settingsPluginDialogVisible,
      pluginDialogVisible,
      pluginSelectorVisible,
      reactPluginModalState,
      leaveRoomDialogVisible,
      changeRoomOwnerIsVisible,
      deletePluginDialogVisible,
      shareFolderDialogVisible,
      selectFileFormRoomOpenRoot,
      reorderDialogVisible,
      fillPDFDialogData,
      roomLogoCoverDialogVisible,
      createRoomTemplateDialogVisible,
      templateAccessSettingsVisible,

      setQuotaWarningDialogVisible,
      resetQuotaItem,
      isShowWarningDialog,
      isShowAIAgentsWarningDialog,
      passwordEntryDialogDate,
      closeEditIndexDialogVisible,
      conversionVisible,
      deleteVersionDialogVisible,

      setStopFillingDialogVisible,
      stopFillingDialogData,
      operationCancelVisible,
      isShareFormData,
      reducedRightsVisible: reducedRightsData.visible,
      removeUserConfirmation: removeUserConfirmation.visible,
      assignRolesDialogVisible: assignRolesDialogData.visible,

      templateGalleryVisible,
      isVisibleInfoPanelTemplateGallery,
      editRoomGroupsDialogVisible,
      currentColorScheme,
      getCovers,
      covers,
      setArrRoomGroups,
      setEditRoomGroupsDialogVisible,
      arrRoomGroups,
      addRoomToGroupDialogVisible,
      pauseSubmissionsDialogVisible,
    };
  },
)(observer(Panels));
