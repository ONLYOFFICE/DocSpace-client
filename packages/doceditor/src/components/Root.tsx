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

"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useTranslation } from "react-i18next";

import type { TResponse, SelectFolderDialogProps, SelectFileDialogProps, StartFillingSelectorDialogProps } from "@/types";

import useError from "@/hooks/useError";
import useRootInit from "@/hooks/useRootInit";
import useDeepLink from "@/hooks/useDeepLink";
import useSelectFileDialog from "@/hooks/useSelectFileDialog";
import useSelectFolderDialog from "@/hooks/useSelectFolderDialog";
import useSocketHelper from "@/hooks/useSocketHelper";
import useSessionLifetime from "@/hooks/useSessionLifetime";
import useShareDialog from "@/hooks/useShareDialog";
import useFilesSettings from "@/hooks/useFilesSettings";
import useUpdateSearchParamId from "@/hooks/useUpdateSearchParamId";
import { useRoleMappingPanel } from "@/hooks/useRoleMappingPanel";
import useSDK from "@/hooks/useSDK";

import { calculateAsideHeight } from "@/utils";
import { useFillingStatusDialog } from "@/hooks/userFillingStatusDialog";
import { useStopFillingDialog } from "@/hooks/useStopFillingDialog";
import { StopFillingDialog } from "@docspace/shared/dialogs/stop-filling";
import { useShareFormDialog } from "@/hooks/useShareFormDialog";
import useAssignRolesDialog from "@/hooks/useAssignRolesDialog";
import useChangeLinkTypeDialog from "@/hooks/useChangeLinkTypeDialog";
import { FolderType } from "@docspace/shared/enums";
import { useDisconnectUsers } from "@/hooks/useDisconnectUsers";
import { getPersonalFolderTree } from "@docspace/shared/api/files";
import FillingStatusDialog from "./filling-status-dialog";
import Editor from "./Editor";
import { getBrandName } from "@docspace/shared/constants/brands";
import { FrameAccessDenied } from "@docspace/shared/components/frame-stub";

const ErrorContainer = dynamic(
  () => import("@onlyoffice/apps-ui-kit/components/error-container/ErrorContainer"),
  {
    ssr: false,
  },
);

const DeepLink = dynamic(() => import("./deep-link"), {
  ssr: false,
});
const SelectFileDialog = dynamic(() => import("./SelectFileDialog"), {
  ssr: false,
});
const SelectFolderDialog = dynamic(() => import("./SelectFolderDialog"), {
  ssr: false,
});
const SharingDialog = dynamic(() => import("./ShareDialog"), {
  ssr: false,
});

const RoleMappingPanel = dynamic(
  async () =>
    (await import("@docspace/shared/dialogs/role-mapping")).RoleMappingPanel,
  {
    ssr: false,
  },
);

const ShareFormDialog = dynamic(() => import("./ShareFormDialog"), {
  ssr: false,
});

const AssignRolesDialog = dynamic(
  async () =>
    (await import("@docspace/shared/dialogs/assign-roles-dialog"))
      .AssignRolesDialog,
  {
    ssr: false,
  },
);

const ChangeLinkTypeDialog = dynamic(() => import("./ChangeLinkTypeDialog"), {
  ssr: false,
});

const Root = ({
  settings,
  config,
  successAuth,
  user,
  error,
  isSharingAccess,

  doc,
  fileId,
  hash,
  shareKey,

  deepLinkSettings,
  userDeepLinkMode,
  baseSdkConfig,
  docServiceEncryptionSupported,
}: TResponse) => {
  const editorRef = React.useRef<null | HTMLElement>(null);

  const documentServerUrl = config?.editorUrl ?? error?.editorUrl;
  const fileInfo = config?.file;
  const instanceId = config?.document?.referenceData.instanceId;
  const roomId = config?.document?.referenceData.roomId;
  const canEditRoom = config?.document?.referenceData.canEditRoom;

  const [selectedFolderId, setSelectedFolderId] = React.useState<
    string | number | undefined
  >(fileInfo?.folderId);

  const isSkipError =
    error?.status === "not-found" ||
    (error?.status === "access-denied" && !!error.editorUrl) ||
    error?.status === "not-supported" ||
    error?.status === "quota-exception";

  const isSDK = !!baseSdkConfig?.isSDK;

  const isSdkNoAccess =
    isSDK &&
    (error?.message === "unauthorized" || error?.status === "access-denied");

  const { t } = useTranslation(["Editor", "Common"]);

  useRootInit({
    documentType: config?.documentType,
  });

  const { sdkConfig } = useSDK(baseSdkConfig);

  const { getErrorMessage } = useError({
    error,
    editorUrl: documentServerUrl,
    isSDK,
  });

  const { isShowDeepLink, setIsShowDeepLink } = useDeepLink({
    settings,
    fileInfo,
    email: user?.email,
    deepLinkSettings,
    isAuthenticated: !!user,
    userDeepLinkMode,
  });

  const { filesSettings } = useFilesSettings();

  useSocketHelper({
    socketUrl: user ? (settings?.socketUrl ?? "") : "",
    user,
    shareKey,
    standalone: settings?.standalone,
    folderId: config?.file?.folderId,
    folderType: config?.file?.rootFolderType,
  });

  const isSessionEnded = useSessionLifetime(user, isSDK);

  const {
    changeLinkTypeDialogVisible,
    onCloseChangeLinkTypeDialog,
    onSubmitChangeLinkType,
    openChangeLinkTypeDialog,
  } = useChangeLinkTypeDialog();

  const {
    onSDKRequestSaveAs,
    onCloseSelectFolderDialog,
    onSubmitSelectFolderDialog,
    getIsDisabledSelectFolderDialog,

    isVisibleSelectFolderDialog,
    titleSelectorFolderDialog,
    extensionSelectorFolderDialog,
  } = useSelectFolderDialog();

  const {
    onSDKRequestInsertImage,
    onSDKRequestReferenceSource,
    onSDKRequestSelectDocument,
    onSDKRequestSelectSpreadsheet,
    onAIRequestStorageFile,
    onCloseSelectFileDialog,
    onSubmitSelectFileDialog,
    getIsDisabledSelectFileDialog,
    onFilesLoadedSelectFileDialog,
    selectFileDialogDisabledItems,

    selectFileDialogFileTypeDetection,
    selectFileDialogVisible,
  } = useSelectFileDialog({ instanceId: instanceId ?? "" });

  const {
    assignRolesDialogData,
    onCloseAssignRolesDialog,
    openAssignRolesDialog,
    onSubmitAssignRoles,
  } = useAssignRolesDialog();

  const {
    onCloseShareFormDialog,
    openShareFormDialog,
    shareFormDialogVisible,
    onClickFormRoom,
    onClickVirtualDataRoom,

    getIsDisabledStartFillingSelectDialog,
    isVisibleStartFillingSelectDialog,
    onCloseStartFillingSelectDialog,
    onSubmitStartFillingSelectDialog,
    headerLabelSFSDialog,
    onDownloadAs,
    createDefineRoomType,
  } = useShareFormDialog(fileInfo, openAssignRolesDialog);

  const {
    isSharingDialogVisible,

    onCloseSharingDialog,
    onSDKRequestSharingSettings,
  } = useShareDialog(config, openShareFormDialog, fileInfo?.rootFolderType);

  const { disconnectUsers, onStartFilling } = useDisconnectUsers();

  const {
    roles,
    inviteUserToRoom,
    roleMappingPanelVisible,
    setRoleMappingPanelVisible,
    onOpenRoleMappingPanel,
    onSubmitFormRoleMapping,
  } = useRoleMappingPanel(fileInfo, roomId, disconnectUsers);

  useUpdateSearchParamId(fileId, hash);
  const {
    stopFillingDialogVisible,
    formId,
    onCloseStopFillingDialog,
    openStopFillingDialog,
    onSubmitStopFilling,
  } = useStopFillingDialog();

  const {
    fillingStatusDialogVisible,
    setFillingStatusDialogVisible,
    onCloseFillingStatusDialog,
    onStopFilling,
    onResetFilling,
  } = useFillingStatusDialog({
    openStopFillingDialog,
  });

  React.useEffect(() => {
    if (
      error &&
      error.message !== "restore-backup" &&
      error.message !== "unauthorized" &&
      error.message !== "unavailable" &&
      !isSkipError &&
      !isSdkNoAccess
    ) {
      throw new Error(
        error.message,
        error.cause ? { cause: error.cause } : undefined,
      );
    }
  }, [error, isSkipError, isSdkNoAccess]);

  React.useEffect(() => {
    if (
      isSharingDialogVisible ||
      isVisibleSelectFolderDialog ||
      selectFileDialogVisible ||
      roleMappingPanelVisible ||
      fillingStatusDialogVisible ||
      shareFormDialogVisible
    ) {
      setTimeout(() => calculateAsideHeight(calculateAsideHeight), 10);

      const activeElement = document.activeElement as HTMLElement | null;

      if (activeElement && activeElement.tagName === "IFRAME") {
        editorRef.current = activeElement;
        activeElement.blur();
      }
    } else if (editorRef.current) {
      editorRef.current.focus();
    }
  }, [
    isSharingDialogVisible,
    isVisibleSelectFolderDialog,
    selectFileDialogVisible,
    roleMappingPanelVisible,
    fillingStatusDialogVisible,
    shareFormDialogVisible,
  ]);

  const organizationName = settings?.logoText || getBrandName("OrganizationName");

  React.useEffect(() => {
    if (user?.isVisitor) return;

    const getMy = async () => {
      const res = await getPersonalFolderTree();

      const folderId = res[0].id;

      setSelectedFolderId(folderId);
    };
    if (fileInfo?.rootFolderType === FolderType.Recent) {
      getMy();
    }

    if (fileInfo?.rootFolderType === FolderType.RoomTemplates) {
      setSelectedFolderId(undefined);
    }
  }, [fileInfo?.rootFolderType, user?.isVisitor]);

  if (isSdkNoAccess) return <FrameAccessDenied />;

  if (isSessionEnded) return <FrameAccessDenied isAppReadySent />;

  return isShowDeepLink ? (
    <DeepLink
      fileInfo={fileInfo}
      userEmail={user?.email}
      isAuthenticated={!!user}
      deepLinkConfig={settings?.deepLink}
      setIsShowDeepLink={setIsShowDeepLink}
      deepLinkSettings={deepLinkSettings ?? 0}
    />
  ) : error && error.message === "restore-backup" && !isSkipError ? (
    <ErrorContainer
      headerText={t("Common:Error")}
      customizedBodyText={getErrorMessage()}
      isEditor
    />
  ) : (
    <div style={{ width: "100%", height: "100%" }}>
      {documentServerUrl ? (
        <Editor
          config={config}
          user={user}
          successAuth={successAuth}
          doc={doc}
          isSharingAccess={isSharingAccess}
          documentServerUrl={documentServerUrl}
          fileInfo={fileInfo}
          sdkConfig={sdkConfig}
          errorMessage={error?.message}
          isSkipError={!!isSkipError}
          onDownloadAs={onDownloadAs}
          filesSettings={filesSettings}
          docServiceEncryptionSupported={docServiceEncryptionSupported}
          shareKey={shareKey}
          onSDKRequestSharingSettings={onSDKRequestSharingSettings}
          onSDKRequestSaveAs={onSDKRequestSaveAs}
          onSDKRequestInsertImage={onSDKRequestInsertImage}
          onSDKRequestReferenceSource={onSDKRequestReferenceSource}
          onSDKRequestSelectDocument={onSDKRequestSelectDocument}
          onSDKRequestSelectSpreadsheet={onSDKRequestSelectSpreadsheet}
          onAIRequestStorageFile={onAIRequestStorageFile}
          organizationName={organizationName}
          onOpenRoleMappingPanel={onOpenRoleMappingPanel}
          setFillingStatusDialogVisible={setFillingStatusDialogVisible}
          openShareFormDialog={openShareFormDialog}
          disconnectUsers={disconnectUsers}
          onStartFilling={onStartFilling}
        />
      ) : null}

      {isVisibleSelectFolderDialog && fileInfo ? (
        <SelectFolderDialog
          isVisible={isVisibleSelectFolderDialog}
          onSubmit={onSubmitSelectFolderDialog as SelectFolderDialogProps["onSubmit"]}
          onClose={onCloseSelectFolderDialog}
          titleSelectorFolder={titleSelectorFolderDialog}
          fileInfo={fileInfo}
          getIsDisabled={getIsDisabledSelectFolderDialog as SelectFolderDialogProps["getIsDisabled"]}
          filesSettings={filesSettings as SelectFolderDialogProps["filesSettings"]}
          fileSaveAsExtension={extensionSelectorFolderDialog}
          selectedFolderId={selectedFolderId}
          disabledCreatePublicRoom={
            !filesSettings.externalShare &&
            filesSettings.externalShareApplyToRooms
          }
        />
      ) : null}
      {selectFileDialogVisible && fileInfo ? (
        <SelectFileDialog
          filesSettings={filesSettings as SelectFileDialogProps["filesSettings"]}
          isVisible={selectFileDialogVisible}
          onSubmit={onSubmitSelectFileDialog as SelectFileDialogProps["onSubmit"]}
          onClose={onCloseSelectFileDialog}
          getIsDisabled={getIsDisabledSelectFileDialog as SelectFileDialogProps["getIsDisabled"]}
          onFilesLoaded={onFilesLoadedSelectFileDialog}
          disabledItems={selectFileDialogDisabledItems}
          fileTypeDetection={selectFileDialogFileTypeDetection}
          fileInfo={fileInfo}
          shareKey={shareKey}
          selectedFolderId={selectedFolderId}
        />
      ) : null}
      {isSharingDialogVisible && fileInfo ? (
        <SharingDialog
          isVisible={isSharingDialogVisible}
          fileInfo={fileInfo}
          selfId={user?.id}
          onCancel={onCloseSharingDialog}
          filesSettings={filesSettings}
          onOpenPanel={openShareFormDialog}
        />
      ) : null}

      {user && settings && fileInfo && roleMappingPanelVisible && roomId ? (
        <RoleMappingPanel
          withBorder
          user={user}
          roles={roles}
          roomId={roomId}
          settings={settings}
          fileId={fileInfo.id}
          canEditRoom={canEditRoom}
          onSubmit={onSubmitFormRoleMapping}
          inviteUserToRoom={inviteUserToRoom}
          setRoleMappingPanelVisible={setRoleMappingPanelVisible}
        />
      ) : null}
      {fillingStatusDialogVisible && fileInfo && user ? (
        <FillingStatusDialog
          file={fileInfo}
          user={user}
          visible={fillingStatusDialogVisible}
          onClose={onCloseFillingStatusDialog}
          onStopFilling={onStopFilling}
          onResetFilling={onResetFilling}
        />
      ) : null}
      {stopFillingDialogVisible ? (
        <StopFillingDialog
          formId={formId}
          visible={stopFillingDialogVisible}
          onClose={onCloseStopFillingDialog}
          onSubmit={onSubmitStopFilling}
        />
      ) : null}

      {shareFormDialogVisible && fileInfo ? (
        <ShareFormDialog
          file={fileInfo}
          filesSettings={filesSettings as unknown as StartFillingSelectorDialogProps["filesSettings"]}
          createDefineRoomType={createDefineRoomType}
          headerLabelSFSDialog={headerLabelSFSDialog}
          onClose={onCloseShareFormDialog}
          onClickFormRoom={onClickFormRoom}
          onClickVirtualDataRoom={onClickVirtualDataRoom}
          getIsDisabledStartFillingSelectDialog={
            getIsDisabledStartFillingSelectDialog as unknown as StartFillingSelectorDialogProps["getIsDisabled"]
          }
          onCloseStartFillingSelectDialog={onCloseStartFillingSelectDialog}
          onSubmitStartFillingSelectDialog={onSubmitStartFillingSelectDialog as unknown as StartFillingSelectorDialogProps["onSubmit"]}
          isVisibleStartFillingSelectDialog={isVisibleStartFillingSelectDialog}
          openChangeLinkTypeDialog={openChangeLinkTypeDialog}
        />
      ) : null}

      {assignRolesDialogData.visible ? (
        <AssignRolesDialog
          visible={assignRolesDialogData.visible}
          onClose={onCloseAssignRolesDialog}
          onSubmit={onSubmitAssignRoles}
          roomName={assignRolesDialogData.roomName}
        />
      ) : null}

      {changeLinkTypeDialogVisible ? (
        <ChangeLinkTypeDialog
          visible={changeLinkTypeDialogVisible}
          onClose={onCloseChangeLinkTypeDialog}
          onSubmit={onSubmitChangeLinkType}
        />
      ) : null}
    </div>
  );
};

export default Root;
