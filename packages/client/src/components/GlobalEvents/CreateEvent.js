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

import React, { useCallback } from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import api from "@docspace/shared/api";
import { AnalyticsEvents, RoomsType } from "@docspace/shared/enums";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { combineUrl } from "@docspace/shared/utils/combineUrl";

import { showSuccessCreateFolder } from "SRC_DIR/helpers/toast-helpers";
import config from "PACKAGE_FILE";

import {
  getDefaultFileName,
  getDefaultFileTestIdPrefix,
} from "SRC_DIR/helpers/filesUtils";
import { runEncryptedFileCreation } from "SRC_DIR/helpers/encryptedFileCreation";
import {
  getDisplayFileNames,
  getUniqueFileTitle,
} from "@docspace/shared/services/private-room/encrypted-create-rules";

import { getTitleWithoutExtension } from "@docspace/shared/utils";
import { frameCallEvent } from "@docspace/shared/utils/common";
import { CryptoError } from "@docspace/shared/services/encryption/errors";
import {
  requireUnlock,
  SecretStorage,
} from "@docspace/shared/services/encryption/secret-storage";
import { getEncryptionErrorMessage } from "@docspace/shared/services/encryption/error-i18n";
import Dialog from "./sub-components/Dialog";

const CreateEvent = ({
  id,
  type,
  extension,
  title,
  templateId,
  fromTemplate,
  onClose,

  addActiveItems,

  gallerySelected,
  setGallerySelected,
  setCreatedItem,

  parentId,
  isIndexing,

  completeAction,
  openItemAction,

  clearActiveOperations,

  setEventDialogVisible,
  eventDialogVisible,
  keepNewFileName,
  setPortalTariff,
  withoutDialog,
  preview,
  toForm,
  publicRoomKey,
  actionEdit,
  openOnNewPage,
  openEditor,
  createFile,

  isFrame,
  frameConfig,

  isPrivacy,
  getUserEncryptionKeys,
  isKeyListUnreadable,
  encryptionRoomId,
  filesList,
  fetchFiles,
  openDocEditor,
  isInstructionsRoom,
  setNewSkillFolderId,
  openMarkdownFile,
  isMarkdownEditorAvailable,
}) => {
  const [headerTitle, setHeaderTitle] = React.useState(null);
  const [startValue, setStartValue] = React.useState("");

  const { t } = useTranslation(["Translations", "Common"]);

  const onCloseAction = useCallback(
    (e) => {
      if (gallerySelected) {
        setGallerySelected && setGallerySelected(null);
      }

      setEventDialogVisible(false);
      onClose && onClose(e);
    },
    [setGallerySelected, gallerySelected, setEventDialogVisible, onClose],
  );

  const onSave = useCallback(
    async (e, value, open = true) => {
      let item;
      let createdFolderId;

      const isMakeFormFromFile = !!templateId;

      let newValue = value;

      if (value.trim() === "") {
        newValue =
          templateId === null
            ? getDefaultFileName(extension)
            : getTitleWithoutExtension({ fileExst: extension });

        setStartValue(newValue);
      }

      const isPaymentRequiredError = (err) => {
        if (err?.response?.status === 402) setPortalTariff();
      };

      if (!extension) {
        await api.files
          .createFolder(parentId, newValue.trimEnd())
          .then((folder) => {
            item = folder;
            createdFolderId = folder.id;
            addActiveItems(null, [folder.id]);
            setCreatedItem({ id: createdFolderId, type: "folder" });
            window.dispatchEvent(
              new CustomEvent("folder_created", {
                detail: {
                  id: folder.id,
                  parentId: folder.parentId,
                },
              }),
            );
          })
          .then(() => completeAction(item, type, true))
          .then(() => {
            if (isIndexing) showSuccessCreateFolder(t, item, openItemAction);
          })
          .catch((err) => {
            isPaymentRequiredError(err);
            toastr.error(err);
          })
          .finally(() => {
            const folderIds = [+id];
            createdFolderId && folderIds.push(createdFolderId);

            clearActiveOperations(null, folderIds);
            onCloseAction();
          });
      } else if (extension === "md" && !isPrivacy) {
        // Markdown is edited by the Markdown plugin, not by the document
        // editor: the file is created here and opened in the plugin, when
        // it is enabled. A skill in an Instructions room never gets here:
        // the skill dialog creates it (see the effect below).
        const fileTitle = `${newValue.trimEnd()}.${extension}`;
        // Without the plugin the new file opens view-only in the document
        // editor, as any Markdown file does. A new tab is opened before the
        // request: the browser blocks one opened after it.
        const viewerWindow =
          open && !isMarkdownEditorAvailable && openOnNewPage
            ? window.open("", "_blank")
            : null;

        try {
          const file = await createFile(parentId, fileTitle);

          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({
            event: AnalyticsEvents.FileCreated,
            id: file.id,
            parentId: file.folderId,
            file_type: extension,
          });

          onCloseAction();

          if (open) {
            if (isMarkdownEditorAvailable) await openMarkdownFile(file);
            else openDocEditor(file.id, true, null, false, false, viewerWindow);
          }
        } catch (error) {
          viewerWindow?.close();
          isPaymentRequiredError(error);
          toastr.error(error);
          onCloseAction();
        }
      } else if (isPrivacy) {
        const withEditor =
          openEditor && !(isFrame && frameConfig?.events?.onEditorOpen);
        const editorWindow =
          withEditor && openOnNewPage ? window.open("", "_blank") : null;

        try {
          // Spec: private-rooms/file-operations, "An unknown key list is read again before an action is refused"
          if (await isKeyListUnreadable()) {
            editorWindow?.close();
            toastr.error(t("Common:EncryptionKeysLoadFailed"));
            return;
          }

          const keys = getUserEncryptionKeys();

          const created = await runEncryptedFileCreation({
            extension,
            title: newValue.trimEnd(),
            parentId,
            roomId: encryptionRoomId,
            userId: keys.userId,
            publicKey: keys.publicKey,
            publicKeyId: keys.publicKeyId,
          });

          if (!created) {
            editorWindow?.close();
            return;
          }

          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({
            event: AnalyticsEvents.FileCreated,
            id: created.fileId,
            parentId,
            file_type: extension,
          });

          if (withEditor) {
            openDocEditor(created.fileId, preview, null, actionEdit, false, editorWindow);
          } else if (isFrame && frameConfig?.events?.onEditorOpen) {
            const file = await api.files.getFileInfo(created.fileId);
            frameCallEvent({
              event: "onEditorOpen",
              data: { ...file, action: "edit" },
            });
          }

          fetchFiles(parentId).catch(() => {});
        } catch (error) {
          editorWindow?.close();
          isPaymentRequiredError(error);
          toastr.error(
            error instanceof CryptoError
              ? getEncryptionErrorMessage(t, error)
              : error,
          );
        } finally {
          onCloseAction();
        }
      } else {
        try {
          if (openEditor && !(isFrame && frameConfig?.events?.onEditorOpen)) {
            const searchParams = new URLSearchParams();

            searchParams.append("parentId", parentId);
            searchParams.append("fileTitle", `${newValue}.${extension}`);
            searchParams.append("open", open);
            searchParams.append("id", id);

            if (preview) {
              searchParams.append("action", "view");
            }

            if (actionEdit) {
              searchParams.append("action", "edit");
            }

            if (toForm) searchParams.append("toForm", "true");

            if (publicRoomKey) {
              searchParams.append("share", publicRoomKey);
            }

            if (isMakeFormFromFile) {
              searchParams.append("fromFile", isMakeFormFromFile);
              searchParams.append("templateId", templateId);
            } else if (fromTemplate) {
              searchParams.append("fromTemplate", fromTemplate);
              searchParams.append("formId", gallerySelected.id);
            }

            searchParams.append("hash", new Date().getTime());

            const url = combineUrl(
              window.location.origin,
              window.ClientConfig?.proxy?.url,
              config.homepage,
              `/doceditor/create?${searchParams.toString()}`,
            );

            window.open(url, openOnNewPage ? "_blank" : "_self");

            return;
          }

          await createFile(
            parentId,
            `${newValue}.${extension}`,
            templateId,
            gallerySelected?.id,
          )
            .then((data) => {
              window.dataLayer = window.dataLayer || [];
              window.dataLayer.push({
                event: AnalyticsEvents.FileCreated,
                id: data.id,
                parentId: data.folderId,
                file_type: extension,
              });
              if (isFrame && frameConfig?.events?.onEditorOpen) {
                frameCallEvent({
                  event: "onEditorOpen",
                  data: { ...data, action: "edit" },
                });
              }
            })
            .catch((error) => {
              toastr.error(error);
            });
        } catch (error) {
          toastr.error(error);
        } finally {
          onCloseAction();
        }
      }
    },
    [
      parentId,
      extension,
      templateId,
      fromTemplate,
      gallerySelected?.id,
      openOnNewPage,
      openEditor,
      preview,
      actionEdit,
      toForm,
      publicRoomKey,
      createFile,
      onCloseAction,
      isPrivacy,
      getUserEncryptionKeys,
      encryptionRoomId,
      fetchFiles,
      openDocEditor,
      openMarkdownFile,
      isMarkdownEditorAvailable,
    ],
  );

  const onSaveRef = React.useRef(onSave);
  onSaveRef.current = onSave;

  // Spec: private-rooms/file-operations, "One create action makes one file"
  React.useEffect(() => {
    const defaultName = getDefaultFileName(extension);
    const suggestedName =
      isPrivacy && extension
        ? getUniqueFileTitle(
            defaultName,
            extension,
            getDisplayFileNames(filesList ?? []),
          )
        : defaultName;

    if (title) {
      const item = { fileExst: extension, title };

      setStartValue(getTitleWithoutExtension(item, fromTemplate));
    } else {
      setStartValue(suggestedName);
    }

    // A skill is not named in this dialog and filled in elsewhere: "New
    // skill" opens the skill dialog, which takes its name, description and
    // instructions and creates the file on Save.
    if (extension === "md" && isInstructionsRoom && !isPrivacy) {
      setNewSkillFolderId(parentId);
      onCloseAction();
      return undefined;
    }

    setHeaderTitle(defaultName);

    if (!extension) return setEventDialogVisible(true);

    const start = () => {
      if (!keepNewFileName && !withoutDialog) {
        setEventDialogVisible(true);
      } else {
        onSaveRef.current(null, title || suggestedName);
      }
    };

    // Spec: private-rooms/file-operations, "Create new file in a private room"
    // The key is unlocked before the name dialog, so Create opens the editor
    // tab within its own click and no popup blocker stops it.
    const userId = isPrivacy ? getUserEncryptionKeys().userId : null;
    let active = true;

    if (userId && !SecretStorage.getCached(userId)) {
      requireUnlock(userId)
        .catch(() => null)
        .then((identity) => {
          if (!active) return;
          if (identity) start();
          else onCloseAction();
        });
    } else {
      start();
    }

    return () => {
      active = false;
      setEventDialogVisible(false);
    };
  }, [extension, title, fromTemplate, withoutDialog]);

  return (
    <Dialog
      t={t}
      withForm
      visible={eventDialogVisible}
      title={headerTitle}
      testIdPrefix={getDefaultFileTestIdPrefix(extension)}
      startValue={startValue}
      onSave={onSave}
      onCancel={onCloseAction}
      onClose={onCloseAction}
      isCreateDialog
      extension={extension}
    />
  );
};

export default inject(
  ({
    settingsStore,
    filesStore,
    filesActionsStore,
    selectedFolderStore,
    treeFoldersStore,
    uploadDataStore,
    dialogsStore,
    oformsStore,
    filesSettingsStore,
    currentTariffStatusStore,
    publicRoomStore,
    pluginStore,
  }) => {
    const publicRoomKey = publicRoomStore.publicRoomKey;

    const {
      createFile,
      addActiveItems,

      setIsUpdatingRowItem,
      setCreatedItem,
      files,
      fetchFiles,
      openDocEditor,
    } = filesStore;

    const { gallerySelected, setGallerySelected } = oformsStore;

    const { completeAction, openItemAction } = filesActionsStore;

    const {
      clearActiveOperations,
      fileCopyAs,
      getUserEncryptionKeys,
      isKeyListUnreadable,
    } = uploadDataStore;

    const { isRecycleBinFolder, isPrivacyFolder } = treeFoldersStore;

    const { id: parentId, isIndexedFolder, roomType } = selectedFolderStore;

    const encryptionRoomId =
      selectedFolderStore.navigationPath?.find((r) => r.isRoom)?.id ??
      (selectedFolderStore.isRoom ? selectedFolderStore.id : null);

    const { isDesktopClient, isFrame, frameConfig } = settingsStore;

    const { setPortalTariff } = currentTariffStatusStore;

    const {
      setConvertPasswordDialogVisible,
      setEventDialogVisible,
      setFormCreationInfo,
      eventDialogVisible,
    } = dialogsStore;

    const { keepNewFileName, openOnNewPage } = filesSettingsStore;

    return {
      setPortalTariff,
      setEventDialogVisible,
      eventDialogVisible,
      createFile,

      addActiveItems,

      setIsUpdatingRowItem,
      gallerySelected,
      setGallerySelected,
      setCreatedItem,

      parentId,
      isIndexing: isIndexedFolder,

      isDesktop: isDesktopClient,
      isPrivacy: isPrivacyFolder,
      isTrashFolder: isRecycleBinFolder,
      completeAction,
      openItemAction,

      clearActiveOperations,
      fileCopyAs,

      setConvertPasswordDialogVisible,
      setFormCreationInfo,

      keepNewFileName,
      publicRoomKey,
      openOnNewPage,

      isFrame,
      frameConfig,

      getUserEncryptionKeys,
      isKeyListUnreadable,
      encryptionRoomId,
      filesList: files,
      fetchFiles,
      openDocEditor,
      isInstructionsRoom: roomType === RoomsType.InstructionsRoom,
      setNewSkillFolderId: dialogsStore.setNewSkillFolderId,
      openMarkdownFile: pluginStore.openMarkdownFile,
      isMarkdownEditorAvailable: pluginStore.isMarkdownEditorAvailable,
    };
  },
)(observer(CreateEvent));
