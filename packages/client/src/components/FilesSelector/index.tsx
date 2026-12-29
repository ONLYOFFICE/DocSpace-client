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

import React, { useMemo } from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { FilterType, FolderType } from "@docspace/shared/enums";
import FilesSelector from "@onlyoffice/apps-ui-kit/selectors/Files";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { UserStore } from "@docspace/shared/store/UserStore";
import {
  TFile,
  TFileSecurity,
  TFolder,
  TFolderSecurity,
} from "@docspace/shared/api/files/types";
import {
  TBreadCrumb,
  TSelectorItem,
} from "@onlyoffice/apps-ui-kit/components/selector";
import { type TData } from "@onlyoffice/apps-ui-kit/components/toast";
import type {
  TSelectedFileInfo,
  FolderDtoInteger,
  SdkFolderType,
  FilesSettingsDto,
} from "@onlyoffice/apps-ui-kit/selectors/Files/FilesSelector.types";
import { TRoom, TRoomSecurity } from "@docspace/shared/api/rooms/types";
import { TTranslation } from "@docspace/shared/types";

import SelectedFolderStore from "SRC_DIR/store/SelectedFolderStore";
import FilesActionStore from "SRC_DIR/store/FilesActionsStore";
import UploadDataStore from "SRC_DIR/store/UploadDataStore";
import TreeFoldersStore from "SRC_DIR/store/TreeFoldersStore";
import DialogsStore from "SRC_DIR/store/DialogsStore";
import FilesStore from "SRC_DIR/store/FilesStore";
import InfoPanelStore from "SRC_DIR/store/InfoPanelStore";
import type AppsStore from "SRC_DIR/store/AppsStore";
import type PluginStore from "SRC_DIR/store/PluginStore";

import { isWebsiteItem } from "SRC_DIR/store/filesStore/knowledgeWebsites.helpers";
import { FilesSelectorProps } from "./FilesSelector.types";
import usePluginSections from "./usePluginSections";
import { usePickerFileTitles } from "@docspace/shared/hooks/usePickerFileTitles";
import {
  getAcceptButtonLabel,
  getCopyTargetRoomTypes,
  getRoomSectionTreeFolders,
  offersPluginSections,
  offersPrivateSection,
} from "./utils";
import { getIsDisabled } from "@docspace/shared/utils/filesSelector";
import {
  getPickedRoomId,
  getSelectorTransfer,
  getShowEncryptedTransferBanner,
} from "@docspace/shared/services/private-room/private-transfer";
import { getBrandName } from "@docspace/shared/constants/brands";

let disabledItems: (string | number)[] = [];

const FilesSelectorWrapper = ({
  isPanelVisible = false,
  // withoutImmediatelyClose = false,
  isThirdParty = false,
  isRoomsOnly = false,
  isUserOnly = false,
  isEditorDialog = false,
  isSelectFolder = false,
  rootThirdPartyId,
  filterParam,
  withSubFolders,

  onClose,

  withSearch = true,
  withBreadCrumbs = true,
  withSubtitle = true,
  withPadding,

  isMove,
  isCopy,
  isRestore,
  isRestoreAll,
  isSelect,
  isFormRoom,

  currentFolderId,
  fromFolderId,
  parentId,
  rootFolderType,

  treeFolders,
  withRecentTreeFolder,
  withFavoritesTreeFolder,
  withRoomsTreeFolder,
  withFormsTreeFolder,

  selection,
  pluginSectionItems,
  getPluginIconUrl,
  dispatchPluginMessage,
  extsFilesVectorized,
  vectorizationEnabled,
  // disabledItems,
  setConflictDialogData,
  checkFileConflicts,
  itemOperationToFolder,
  copyEncryptedFilesToFolder,
  planPrivateTransfer,
  runPrivateTransferPlan,
  sourceInPrivateRoom,
  isPrivateRoomsSectionAvailable,
  privateRoomId,
  userId,
  clearActiveOperations,
  setSelected,
  setMoveToPanelVisible,
  setRestorePanelVisible,
  setCopyPanelVisible,
  setRestoreAllPanelVisible,

  onSelectFolder,
  onSetBaseFolderPath,
  // onSetNewFolderPath,
  setIsDataReady,
  onSelectTreeNode,
  onSave,
  onSelectFile,

  withFooterInput,
  withFooterCheckbox,
  footerInputHeader,
  currentFooterInputValue,
  footerCheckboxLabel,

  descriptionText,
  setSelectedItems,

  includeFolder,

  setMoveToPublicRoomVisible,
  setBackupToPublicRoomVisible,
  setInfoPanelIsMobileHidden,
  currentDeviceType,
  isExternalShareEnabled,

  embedded,
  withHeader = true,
  withCancelButton = true,
  cancelButtonLabel,
  acceptButtonLabel,
  getIcon,
  isRoomBackup,

  roomsFolderId,
  openRoot,

  filesSettings,
  headerProps,

  withCreate,
  disabledCreatePublicRoom,
  folderIsShared,
  checkCreating,
  isMultiSelect,
  disableBySecurity,
  isPortalView = false,
  withoutDescriptionText = false,
}: FilesSelectorProps) => {
  const { t }: { t: TTranslation } = useTranslation([
    "Files",
    "Common",
    "Translations",
  ]);

  const [isRequestRunning, setIsRequestRunning] =
    React.useState<boolean>(false);

  const [selectedFiles, setSelectedFiles] = React.useState<TSelectorItem[]>([]);

  const onSelectAction = (file: TSelectorItem) => {
    if (file.isFolder) return;

    if (selectedFiles.find((f) => f.id === file.id)) {
      setSelectedFiles(selectedFiles.filter((f) => f.id !== file.id));
    } else {
      setSelectedFiles((prev) => [...prev, file]);
    }
  };

  const onCloseAction = () => {
    setInfoPanelIsMobileHidden(false);

    if (onClose) {
      onClose();
      return;
    }

    if (isCopy) {
      setCopyPanelVisible(false);
    } else if (isRestoreAll) {
      setRestoreAllPanelVisible(false);
    } else if (isRestore) {
      setRestorePanelVisible(false);
    } else {
      setMoveToPanelVisible(false);
    }
  };

  const onCloseAndDeselectAction = () => {
    setSelected("none");
    onCloseAction();
  };

  const pluginSections = usePluginSections({
    items: pluginSectionItems,
    selection,
    getPluginIconUrl,
    dispatchMessage: dispatchPluginMessage,
    onCopied: onCloseAndDeselectAction,
  });

  const getFilesArchiveError = React.useCallback(
    (name: string) => t("Common:ArchivedRoomAction", { name }),
    [t],
  );

  React.useEffect(() => {
    return () => {
      disabledItems = [];
    };
  }, []);

  const formProps = useMemo(() => {
    let isRoomFormAccessible = true;

    if (isSelect || isFormRoom) return;

    if (isCopy || isMove)
      isRoomFormAccessible = selection.every(
        (item) => "isPDFForm" in item && item.isPDFForm,
      );

    // for backup
    if (!selection.length) {
      isRoomFormAccessible = false;
    }

    const getMessage = () => {
      const several = selection.length > 1;

      // for backup
      if (!selection.length) return t("Common:BackupNotAllowedInFormRoom");

      const option = { organizationName: getBrandName("OrganizationName") };

      if (isCopy)
        return several
          ? t("Files:WarningCopyToFormRoomServal", option)
          : t("Common:WarningCopyToFormRoom", option);

      if (isMove)
        return several
          ? t("Files:WarningMoveToFormRoomServal", option)
          : t("Files:WarningMoveToFormRoom", option);

      return "";
    };

    const message = getMessage();

    return {
      message,
      isRoomFormAccessible,
    };
  }, [selection, isCopy, isMove, isFormRoom, t]);

  const pickerFileTitles = usePickerFileTitles(userId);

  // Instructions and Knowledge rooms appear among the copy and move targets
  // only when the whole selection can land in them.
  const roomsSectionTypes = React.useMemo(
    () =>
      isCopy || isMove
        ? getCopyTargetRoomTypes(
            selection,
            extsFilesVectorized,
            vectorizationEnabled,
          )
        : undefined,
    [isCopy, isMove, selection, extsFilesVectorized, vectorizationEnabled],
  );

  const showEncryptedTransferBanner = getShowEncryptedTransferBanner({
    selection: selection as Array<TFile | TFolder>,
    sourceInPrivateRoom,
    isCopy,
  });

  const onAccept = async (
    selectedItemId: string | number | undefined,
    folderTitle: string,
    showMoveToPublicDialog: boolean,
    breadCrumbs: TBreadCrumb[],
    fileName: string,
    isChecked: boolean,
    selectedTreeNode: TFolder,
    selectedFileInfo: TSelectedFileInfo,
    _isInsideKnowledge?: boolean,
    _isInsideResultStorage?: boolean,
    isInsidePrivateRoom?: boolean,
  ) => {
    if ((isMove || isCopy || isRestore || isRestoreAll) && !isEditorDialog) {
      const destInPrivateRoom =
        (selectedTreeNode as unknown as { private?: boolean })?.private ===
          true || isInsidePrivateRoom === true;
      const destInfo = {
        private: destInPrivateRoom,
        insidePrivateRoom: destInPrivateRoom,
        // Spec: private-rooms/file-operations, "Move into another private room is refused", "Copy into another private room needs access to it".
        roomId:
          getPickedRoomId(breadCrumbs) ??
          (isMove && sourceInPrivateRoom ? privateRoomId : undefined),
        rootFolderId: (selectedTreeNode as unknown as { rootFolderId?: number })
          ?.rootFolderId,
        roomType: (selectedTreeNode as unknown as { roomType?: number })
          ?.roomType,
      };

      const plan = planPrivateTransfer({
        items: selection as unknown as Parameters<
          typeof planPrivateTransfer
        >[0]["items"],
        sourceInPrivateRoom: !!sourceInPrivateRoom,
        sourceRoomId: privateRoomId,
        move: !!isMove,
        dest: destInfo,
      });
      const transfer = getSelectorTransfer({
        plan,
        selection,
        selectedItemId,
        isCopy,
        isMove,
      });

      if (transfer.kind === "refuse") {
        runPrivateTransferPlan(plan, selectedItemId!, destInfo, {
          move: !!isMove,
        });
        setIsRequestRunning(false);
        return;
      }

      if (transfer.kind === "encrypted") {
        if (transfer.movesIntoItself) {
          toastr.error(t("Common:MoveToFolderMessage"));
        }
        if (transfer.refusedFolders) {
          toastr.error(t("Common:CannotTransferFolderFromPrivateRoom"));
        }

        if (selectedItemId != null && transfer.encryptedFiles.length) {
          await copyEncryptedFilesToFolder(
            transfer.encryptedFiles,
            selectedItemId,
            {
              private: destInfo.private,
              rootFolderId: destInfo.rootFolderId,
              rootFolderType: (
                selectedTreeNode as unknown as { rootFolderType?: FolderType }
              )?.rootFolderType,
              roomType: destInfo.roomType,
              deleteSourceOnSuccess: transfer.deleteSourceOnSuccess,
              sourceRoomId: privateRoomId,
            },
          );
        }

        if (transfer.fileIds.length || transfer.folderIds.length) {
          const operationData = {
            destFolderId: selectedItemId,
            destFolderInfo: selectedTreeNode,
            folderIds: transfer.folderIds,
            fileIds: transfer.fileIds,
            deleteAfter: false,
            isCopy,
            folderTitle,
            itemsCount: transfer.fileIds.length + transfer.folderIds.length,
          };
          try {
            await itemOperationToFolder(operationData);
          } catch (error) {
            console.error(error);
          }
        }

        setIsRequestRunning(false);
        onCloseAndDeselectAction();
        return;
      }

      const fileIds: number[] = [];
      const folderIds: number[] = [];

      for (const item of selection) {
        if (
          ("fileExst" in item && item.fileExst) ||
          ("contentLength" in item && item.contentLength)
        ) {
          fileIds.push(item.id);
        } else if (item.id === selectedItemId) {
          toastr.error(t("Common:MoveToFolderMessage"));
        } else {
          folderIds.push(item.id);
        }
      }

      if (folderIds.length || fileIds.length) {
        const operationData = {
          destFolderId: selectedItemId,
          destFolderInfo: selectedTreeNode,
          folderIds,
          fileIds,
          deleteAfter: false,
          isCopy,
          folderTitle,
          itemsCount: selection.length,
          ...(selection.length === 1 && {
            title: selection[0].title,
            isFolder: selection[0].isFolder,
          }),
        };

        if (showMoveToPublicDialog && isExternalShareEnabled) {
          setMoveToPublicRoomVisible(true, operationData);
          return;
        }

        setSelectedItems();
        try {
          const conflicts = (await checkFileConflicts(
            selectedItemId,
            folderIds,
            fileIds,
          )) as [];

          if (conflicts.length) {
            setConflictDialogData(conflicts, operationData);
            setIsRequestRunning(false);
          } else {
            setIsRequestRunning(false);
            onCloseAndDeselectAction();
            sessionStorage.setItem("filesSelectorPath", `${selectedItemId}`);

            try {
              await itemOperationToFolder(operationData);
            } catch (error) {
              console.error(error);
            }
          }
        } catch (e: unknown) {
          toastr.error(e as TData);
          setIsRequestRunning(false);
          clearActiveOperations(fileIds, folderIds);
        }
      } else {
        toastr.error(t("Common:ErrorEmptyList"));
      }
    } else {
      if (isRoomBackup && showMoveToPublicDialog) {
        setBackupToPublicRoomVisible(true, {
          selectedItemId,
          breadCrumbs,
          onSelectFolder,
          onClose,
        });

        return;
      }

      if (onSelectFolder) onSelectFolder(selectedItemId, breadCrumbs);
      if (onSave && selectedItemId)
        onSave(null, selectedItemId, fileName, isChecked);
      if (onSelectTreeNode) onSelectTreeNode(selectedTreeNode);
      if (onSelectFile && selectedFiles.length && isMultiSelect) {
        onSelectFile(selectedFiles);

        if (!embedded) onCloseAndDeselectAction();

        return;
      }
      if (onSelectFile && selectedFileInfo)
        onSelectFile(selectedFileInfo, breadCrumbs);
      if (!embedded) onCloseAndDeselectAction();
    }
  };

  // const headerLabel = getHeaderLabel(
  //   t,
  //   isEditorDialog,
  //   isCopy,
  //   isRestoreAll,
  //   isMove,
  //   isSelect,
  //   filterParam,
  //   isRestore,
  //   isFormRoom,
  //   isThirdParty,
  //   isSelectFolder,
  // );

  const defaultAcceptButtonLabel = getAcceptButtonLabel(
    t,
    isEditorDialog,
    isCopy,
    isRestoreAll,
    isMove,
    isSelect,
    filterParam,
    isRestore,
    isFormRoom,
    isSelectFolder,
  );

  const getIsDisabledAction = (
    isFirstLoad: boolean,
    isSelectedParentFolder: boolean,
    selectedItemId: string | number | undefined,
    selectedItemType: "rooms" | "files" | undefined,
    isRoot: boolean,
    selectedItemSecurity:
      | TFileSecurity
      | TFolderSecurity
      | TRoomSecurity
      | undefined,
    selectedFileInfo: TSelectedFileInfo,
    isDisabledFolder?: boolean,
    _isInsideKnowledge?: boolean,
    _isInsideResultStorage?: boolean,
    isInsidePrivateRoom?: boolean,
  ) => {
    return getIsDisabled(
      isFirstLoad,
      isSelectedParentFolder,
      fromFolderId === Number(selectedItemId),
      selectedItemType === "rooms",
      isRoot,
      isCopy,
      isMove,
      isRestoreAll,
      isRequestRunning,
      selectedItemSecurity,
      filterParam,
      !!selectedFileInfo,
      includeFolder,
      isRestore,
      isDisabledFolder,
      isInsidePrivateRoom,
      sourceInPrivateRoom,
    );
  };

  const openRootVar = openRoot || isRestore || isRestoreAll;

  const isRoomDisabled = React.useMemo(
    () =>
      (isMove || isCopy || isRestore || isRestoreAll) && !sourceInPrivateRoom
        ? (room: FolderDtoInteger) => room?.private === true
        : undefined,
    [isMove, isCopy, isRestore, isRestoreAll, sourceInPrivateRoom],
  );

  return (
    <FilesSelector
      {...pickerFileTitles}
      openRoot={openRootVar}
      disabledItems={disabledItems}
      isRoomDisabled={isRoomDisabled}
      pinnedRootId={
        isMove && sourceInPrivateRoom ? privateRoomId : undefined
      }
      filterParam={filterParam}
      roomsSectionTypes={roomsSectionTypes}
      withSubFolders={withSubFolders}
      getIcon={getIcon}
      setIsDataReady={setIsDataReady}
      treeFolders={treeFolders as unknown as FolderDtoInteger[]}
      withRecentTreeFolder={withRecentTreeFolder}
      withFavoritesTreeFolder={withFavoritesTreeFolder}
      withRoomsTreeFolder={withRoomsTreeFolder}
      withFormsTreeFolder={withFormsTreeFolder}
      withPrivateTreeFolder={offersPrivateSection({
        isCopy,
        sourceInPrivateRoom,
        isPrivateRoomsSectionAvailable,
      })}
      extraSections={pluginSections}
      onSetBaseFolderPath={onSetBaseFolderPath}
      isUserOnly={isUserOnly}
      isRoomsOnly={isRoomsOnly}
      isThirdParty={isThirdParty}
      rootThirdPartyId={rootThirdPartyId}
      roomsFolderId={roomsFolderId}
      currentFolderId={isFormRoom && openRootVar ? "" : currentFolderId}
      parentId={parentId}
      rootFolderType={
        (rootFolderType || FolderType.Rooms) as unknown as SdkFolderType
      }
      folderIsShared={folderIsShared}
      currentDeviceType={currentDeviceType}
      onCancel={onCloseAction}
      onSubmit={
        onAccept as unknown as Parameters<typeof FilesSelector>[0]["onSubmit"]
      }
      getIsDisabled={
        getIsDisabledAction as unknown as Parameters<
          typeof FilesSelector
        >[0]["getIsDisabled"]
      }
      onSelectItem={onSelectAction}
      withHeader={withHeader}
      submitButtonLabel={acceptButtonLabel || defaultAcceptButtonLabel}
      withCancelButton={withCancelButton}
      isPanelVisible={isPanelVisible}
      embedded={embedded}
      withFooterInput={withFooterInput || false}
      withFooterCheckbox={withFooterCheckbox || false}
      footerInputHeader={footerInputHeader || ""}
      currentFooterInputValue={currentFooterInputValue || ""}
      footerCheckboxLabel={footerCheckboxLabel || ""}
      withoutBackButton
      cancelButtonLabel={cancelButtonLabel}
      withBreadCrumbs={withBreadCrumbs}
      withSearch={withSearch}
      withPadding={withPadding}
      descriptionText={
        !withSubtitle ||
        !filterParam ||
        filterParam === "ALL" ||
        (filterParam as unknown as FilterType) !== FilterType.DocumentsOnly ||
        !descriptionText ||
        withoutDescriptionText
          ? ""
          : (descriptionText ?? t("Common:SelectDOCXFormat"))
      }
      submitButtonId={
        isMove || isCopy || isRestore ? "select-file-modal-submit" : ""
      }
      cancelButtonId={
        isMove || isCopy || isRestore ? "select-file-modal-cancel" : ""
      }
      getFilesArchiveError={getFilesArchiveError}
      withCreate={
        (isMove || isCopy || isRestore || isRestoreAll) ?? withCreate ?? false
      }
      disabledCreatePublicRoom={disabledCreatePublicRoom}
      filesSettings={filesSettings as unknown as FilesSettingsDto}
      headerProps={headerProps}
      formProps={formProps}
      checkCreating={checkCreating}
      isMultiSelect={isMultiSelect}
      disableBySecurity={disableBySecurity}
      isPortalView={isPortalView}
      withInfoBar={showEncryptedTransferBanner}
      infoBarData={
        showEncryptedTransferBanner
          ? {
              title: t("Common:EncryptedTransferBannerTitle"),
              description: t("Common:EncryptedTransferBannerDescription"),
            }
          : undefined
      }
    />
  );
};

export default inject(
  (
    {
      settingsStore,
      selectedFolderStore,
      filesActionsStore,
      uploadDataStore,
      treeFoldersStore,
      dialogsStore,
      filesStore,
      infoPanelStore,
      userStore,
      appsStore,
      pluginStore,
    }: {
      settingsStore: SettingsStore;
      selectedFolderStore: SelectedFolderStore;
      filesActionsStore: FilesActionStore;
      uploadDataStore: UploadDataStore;
      treeFoldersStore: TreeFoldersStore;
      dialogsStore: DialogsStore;
      filesStore: FilesStore;
      infoPanelStore: InfoPanelStore;
      userStore: UserStore;
      appsStore: AppsStore;
      pluginStore: PluginStore;
    },
    {
      isCopy,
      isRestoreAll,
      isMove,
      isRestore,
      isPanelVisible,
      id,
      currentFolderId: currentFolderIdProp,
      isThirdParty,
      openRoot: openRootProp,
      withRoomsTreeFolder,
      withFormsTreeFolder,
    }: FilesSelectorProps,
  ) => {
    const {
      id: selectedId,
      parentId,
      rootFolderType,
      shared,
      navigationPath,
      isRoom,
    } = selectedFolderStore;

    const privateRoomId = treeFoldersStore.isPrivacyFolder
      ? (navigationPath?.find((p) => p.isRoom)?.id ??
        (isRoom ? selectedId : undefined))
      : undefined;

    const {
      setConflictDialogData,
      checkFileConflicts,
      setSelectedItems,
      copyEncryptedFilesToFolder,
      planPrivateTransfer,
      runPrivateTransferPlan,
    } = filesActionsStore;
    const { itemOperationToFolder, clearActiveOperations } = uploadDataStore;

    const { treeFolders, roomsFolderId } = treeFoldersStore;

    const {
      restorePanelVisible,
      setRestorePanelVisible,
      moveToPanelVisible,
      setMoveToPanelVisible,
      copyPanelVisible,
      setCopyPanelVisible,
      restoreAllPanelVisible,
      setRestoreAllPanelVisible,
      conflictResolveDialogVisible,
      setMoveToPublicRoomVisible,
      setBackupToPublicRoomVisible,
    } = dialogsStore;

    const { setIsMobileHidden: setInfoPanelIsMobileHidden } = infoPanelStore;

    const { currentDeviceType } = settingsStore;

    const {
      selection,
      bufferSelection,
      filesList,
      setSelected,
      filesSettingsStore,
    } = filesStore;
    const {
      getIcon,
      filesSettings,
      externalShare,
      isExternalShareRestricted,
      externalShareApplyToRooms,
    } = filesSettingsStore;
    const { isVisible: infoPanelIsVisible, infoPanelSelection } =
      infoPanelStore;

    // FilesStore selection/filesList entries are view-model
    // items (TItem); the erased cast keeps this component's raw-entity
    // annotation unchanged (type-only).
    // A website of a knowledge base is no file and no folder: it is neither
    // copied nor moved, and its row id must not reach the operation as one.
    const selections: (TFile | TFolder | TRoom) & { isEditing: boolean }[] = (
      isMove || isCopy || isRestoreAll || isRestore
        ? isRestoreAll
          ? filesList
          : selection.length > 0 && selection?.[0] != null
            ? selection
            : bufferSelection != null
              ? [bufferSelection]
              : infoPanelIsVisible && infoPanelSelection != null
                ? [infoPanelSelection]
                : []
        : []
    ).filter(
      (entry) => !isWebsiteItem(entry as { isWebsite?: boolean }),
    ) as unknown as (TFile | TFolder | TRoom) & { isEditing: boolean }[];

    // const sessionPath = window.sessionStorage.getItem("filesSelectorPath");

    const selectionsWithoutEditing: (TFile | TFolder | TRoom)[] = (
      isRestoreAll
        ? filesList
        : isCopy
          ? selections
          : selections.filter((f) => f && !f?.isEditing)
    ) as unknown as (TFile | TFolder | TRoom)[];

    selectionsWithoutEditing.forEach((item: TFile | TFolder | TRoom) => {
      if (
        (("isFolder" in item && item?.isFolder) ||
          ("parentId" in item && item?.parentId)) &&
        item?.id &&
        !disabledItems.includes(item.id)
      ) {
        disabledItems.push(item.id);
      }
    });

    const includeFolder =
      selectionsWithoutEditing.filter((i) => "isFolder" in i && i.isFolder)
        .length > 0;

    const getFolderIdForRecent = () => {
      // Don't know which folder should be selected. Can be files from different folders
      if (selectionsWithoutEditing.length !== 1) {
        return undefined;
      }

      const [selectedFile] = selectionsWithoutEditing;

      // File is shared via link
      if ("requestToken" in selectedFile && selectedFile.requestToken) {
        return undefined;
      }

      return "folderId" in selectedFile ? selectedFile?.folderId : undefined;
    };

    const fromFolderId =
      id ||
      (rootFolderType === FolderType.Archive ||
      rootFolderType === FolderType.TRASH
        ? undefined
        : rootFolderType === FolderType.Recent
          ? getFolderIdForRecent()
          : selectedId === selectionsWithoutEditing[0]?.id &&
              "isFolder" in selectionsWithoutEditing[0] &&
              selectionsWithoutEditing[0]?.isFolder
            ? parentId
            : selectedId);

    const folderId = fromFolderId;
    const openRoot =
      openRootProp || (rootFolderType === FolderType.Recent && !fromFolderId);

    return {
      fromFolderId,
      parentId,
      rootFolderType,
      treeFolders,
      isPanelVisible:
        isPanelVisible ||
        ((moveToPanelVisible ||
          copyPanelVisible ||
          restorePanelVisible ||
          restoreAllPanelVisible) &&
          !conflictResolveDialogVisible),
      setMoveToPanelVisible,
      setRestorePanelVisible,

      selection: selectionsWithoutEditing,
      pluginSectionItems: offersPluginSections({
        isCopy,
        sourceInPrivateRoom: treeFoldersStore.isPrivacyFolder,
        selection: selectionsWithoutEditing,
      })
        ? pluginStore.filesSelectorItemsList
        : undefined,
      getPluginIconUrl: pluginStore.getPluginIconUrl,
      dispatchPluginMessage: pluginStore.dispatchMessage,
      extsFilesVectorized: filesSettingsStore.extsFilesVectorized,
      vectorizationEnabled:
        settingsStore.aiConfig?.vectorizationEnabled !== false,
      disabledItems,
      setConflictDialogData,
      checkFileConflicts,
      itemOperationToFolder,
      clearActiveOperations,
      setSelected,
      setCopyPanelVisible,
      setRestoreAllPanelVisible,
      setSelectedItems,
      setInfoPanelIsMobileHidden,
      includeFolder,
      copyEncryptedFilesToFolder,
      planPrivateTransfer,
      runPrivateTransferPlan,
      sourceInPrivateRoom: treeFoldersStore.isPrivacyFolder,
      isPrivateRoomsSectionAvailable: appsStore.isPrivateRoomsSectionAvailable,
      privateRoomId,
      userId: userStore.user?.id,

      setMoveToPublicRoomVisible,
      setBackupToPublicRoomVisible,
      currentDeviceType,
      isExternalShareEnabled: externalShare,
      disabledCreatePublicRoom:
        isExternalShareRestricted && externalShareApplyToRooms,
      getIcon,

      roomsFolderId,
      ...getRoomSectionTreeFolders(appsStore.isInstalled, {
        withRoomsTreeFolder,
        withFormsTreeFolder,
      }),
      currentFolderId:
        isThirdParty && currentFolderIdProp
          ? currentFolderIdProp
          : folderId || currentFolderIdProp,
      filesSettings,
      folderIsShared: shared,
      openRoot,
    };
  },
)(observer(FilesSelectorWrapper));