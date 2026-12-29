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

import { useCallback, useEffect, useMemo, useState } from "react";
import { withTranslation } from "react-i18next";
import { inject, observer } from "mobx-react";

import { Button } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { ModalDialog } from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Checkbox } from "@onlyoffice/apps-ui-kit/components/checkbox";
import { HelpButton } from "@onlyoffice/apps-ui-kit/components/help-button";
import { RoomsType } from "@docspace/shared/enums";
import { isAgent } from "SRC_DIR/helpers/aiWorkspace";

import { getDeletableSelection, getDialogContent } from "./DeleteDialog.helper";
import styles from "./DeleteDialog.module.scss";

const DeleteDialogComponent = (props) => {
  const {
    t,
    deleteAction,
    setBufferSelection,
    setSelected,
    setRemoveMediaItem,
    setDeleteDialogVisible,
    visible,
    tReady,
    isLoading,
    unsubscribe,
    isPrivacyFolder,
    isRecycleBinFolder,
    isRoomDelete,

    setIsRoomDelete,
    deleteRoomsAction,
    isPersonalRoom,
    isSharedWithMeFolderRoot,
    isRoom,
    isTemplatesFolder,
    selection: selectionProps,
    onRemoveSharedFilesOrFolder,
    setUnsubscribe,
    confirmDelete,
    setConfirmDelete,
  } = props;

  const [isChecked, setIsChecked] = useState(false);
  const [dontAskAgain, setDontAskAgain] = useState(false);

  const selection = useMemo(
    () =>
      unsubscribe
        ? selectionProps
        : getDeletableSelection(selectionProps),
    [selectionProps, unsubscribe],
  );

  const isTemplate = selection[0]?.isTemplate;
  const isFormSpace = selection[0]?.roomType === RoomsType.FormRoom;
  // Every room deleted is an agent: the dialog and its notice speak of agents.
  const isAgentDelete =
    !!isRoomDelete &&
    selection.length > 0 &&
    selection.every((item) => isAgent(item));
  // Every room deleted is a knowledge base, or every one a skill set: the
  // dialog and its notice name them, not rooms.
  const isEveryRoomOfType = (roomType) =>
    !!isRoomDelete &&
    selection.length > 0 &&
    selection.every((item) => item?.roomType === roomType);
  const aiRoomKind = isEveryRoomOfType(RoomsType.KnowledgeRoom)
    ? "knowledgeBase"
    : isEveryRoomOfType(RoomsType.InstructionsRoom)
      ? "skillSet"
      : null;

  // The websites of a knowledge base among what is deleted: they have no
  // Trash, so their deletion is always confirmed.
  const websitesCount = selection.filter((item) => item?.isWebsite).length;
  const isWebsitesOnly =
    websitesCount > 0 && websitesCount === selection.length;

  // Only a plain move to Trash is gated by the "confirm delete" profile setting;
  // every other case (permanent, third-party, private room, rooms, templates,
  // unsubscribe) always asks, so "Don't ask again" would be a lie there.
  const canSkipConfirmation =
    !!confirmDelete &&
    websitesCount === 0 &&
    !isTemplate &&
    !isRoomDelete &&
    !unsubscribe &&
    !isRecycleBinFolder &&
    !isPrivacyFolder &&
    !selection[0]?.providerKey &&
    !!(isPersonalRoom || isRoom || isTemplatesFolder || isSharedWithMeFolderRoot);

  const onClose = () => {
    if (
      selection.length === 1 &&
      selection[0]?.isArchive &&
      selection[0]?.isRootFolder === false
    ) {
      setSelected("none");
    }
    setBufferSelection(null);
    setRemoveMediaItem(null);
    setIsRoomDelete(false);
    setDeleteDialogVisible(false);
    setUnsubscribe(false);
  };

  const onDelete = () => {
    if (canSkipConfirmation && dontAskAgain) {
      setConfirmDelete(false, "confirmDelete");
    }

    setSelected("none");
    onClose();

    const translations = {
      deleteFromTrash: t("Translations:TrashItemsDeleteSuccess", {
        sectionName: t("Common:TrashSection"),
      }),
    };

    if (!selection.length) return;

    deleteAction(translations, selection);
  };

  const onUnsubscribe = () => {
    setSelected("none");
    onClose();

    if (!selection.length) return;

    onRemoveSharedFilesOrFolder(selection);
  };

  const onDeleteRoom = async () => {
    const translations = {
      successRemoveRoom: isAgentDelete
        ? t("Common:AgentRemoved")
        : aiRoomKind === "knowledgeBase"
          ? t("Common:KnowledgeBaseRemoved")
          : aiRoomKind === "skillSet"
            ? t("Common:SkillSetRemoved")
            : isFormSpace
              ? t("Common:SpaceRemoved")
              : t("Common:RoomRemoved"),
      successRemoveRooms: isAgentDelete
        ? t("Common:AgentsRemoved")
        : aiRoomKind === "knowledgeBase"
          ? t("Common:KnowledgeBasesRemoved")
          : aiRoomKind === "skillSet"
            ? t("Common:SkillSetsRemoved")
            : isFormSpace
              ? t("Common:SpacesRemoved")
              : t("Common:RoomsRemoved"),
    };

    if (isTemplate) {
      translations.successRemoveTemplate = t("Files:TemplateRemoved");
    }

    setSelected("none");
    onClose();

    const itemsIdDeleteHaveRights = selection
      .filter((select) => select.security.Delete === true)
      .map((select) => select.id);

    await deleteRoomsAction(itemsIdDeleteHaveRights, translations);
  };

  const onDeleteAction = useCallback(() => {
    if (isRoomDelete || isTemplate) {
      if (!isChecked) return;
      onDeleteRoom();
      return;
    }

    if (unsubscribe) {
      onUnsubscribe();
      return;
    }

    onDelete();
  }, [
    isRoomDelete,
    isTemplate,
    isChecked,
    onDeleteRoom,
    unsubscribe,
    onUnsubscribe,
    onDelete,
  ]);

  const onKeyUp = useCallback(
    (e) => {
      if (e.keyCode === 13 || e.which === 13) onDeleteAction();
    },
    [onDeleteAction],
  );

  useEffect(() => {
    document.addEventListener("keyup", onKeyUp, false);

    return () => {
      document.removeEventListener("keyup", onKeyUp, false);
    };
  }, [onKeyUp]);

  const getAccessButtonLabel = () => {
    if (isTemplate) {
      return t("Common:Delete");
    }

    if (isRoomDelete) {
      return t("Common:DeletePermanently");
    }

    if (isWebsitesOnly) return t("Common:Delete");

    if (isRecycleBinFolder) return t("Common:DeleteForeverButton");

    if (isPrivacyFolder || selection[0]?.providerKey)
      return t("Common:OKButton");

    if (unsubscribe) return t("Common:Remove");

    return t("Common:Move");
  };

  const getDialogTitle = () => {
    if (isTemplate) {
      return `${t("Files:DeleteTemplateAction")}?`;
    }

    if (isAgentDelete) {
      return selection.length > 1
        ? t("Common:DeleteAIAgentsTitle")
        : t("Common:DeleteAIAgentTitle");
    }

    if (aiRoomKind === "knowledgeBase") {
      return selection.length > 1
        ? t("Common:DeleteKnowledgeBasesTitle")
        : t("Common:DeleteKnowledgeBaseTitle");
    }

    if (aiRoomKind === "skillSet") {
      return selection.length > 1
        ? t("Common:DeleteSkillSetsTitle")
        : t("Common:DeleteSkillSetTitle");
    }

    if (isRoomDelete) {
      if (selection.length > 1) return t("Common:DeleteRoomsTitle");
      if (isFormSpace) return t("Common:DeleteFormSpaceTitle");
      return t("Common:DeleteRoomTitle");
    }

    if (isWebsitesOnly) {
      return websitesCount > 1
        ? t("Common:DeleteWebsitesTitle")
        : t("Common:DeleteWebsiteTitle");
    }

    if (isRecycleBinFolder) return t("Common:DeleteForeverTitle");

    if (isPrivacyFolder || selection[0]?.providerKey)
      return t("Common:Confirmation");

    if (unsubscribe) return t("Common:RemoveFromList");

    return t("Common:SectionMoveConfirmation", {
      sectionName: t("Common:TrashSection"),
    });
  };

  const noteText = getDialogContent(
    t,
    selection,
    isTemplate,
    isRoomDelete,
    isRecycleBinFolder,
    isPersonalRoom,
    isRoom,
    isTemplatesFolder,
    isSharedWithMeFolderRoot,
    unsubscribe,
    isPrivacyFolder,
    isFormSpace,
    isAgentDelete,
    aiRoomKind,
  );

  const title = getDialogTitle();
  const accessButtonLabel = getAccessButtonLabel();

  const isDisabledAccessButton =
    isRoomDelete || isTemplate ? !isChecked : !selection.length;

  return (
    <ModalDialog
      className={styles.modalWrapper}
      isLoading={!tReady}
      visible={visible}
      onClose={onClose}
      dataTestId="delete-dialog"
    >
      <ModalDialog.Header>{title}</ModalDialog.Header>
      <ModalDialog.Body>
        <Text>{noteText}</Text>
        {isRoomDelete || isTemplate ? (
          <Checkbox
            style={{ marginTop: "16px" }}
            label={
              isTemplate
                ? t("DeleteTemplateWarning")
                : isAgentDelete
                  ? t("Common:DeleteAgentWarning")
                  : isFormSpace
                    ? t("Common:DeleteFormSpaceWarning")
                    : t("Common:DeleteRoomWarning")
            }
            dataTestId="delete_warning_checkbox"
            isChecked={isChecked}
            onChange={() => setIsChecked(!isChecked)}
          />
        ) : null}
        {canSkipConfirmation ? (
          <div className={styles.dontAskAgain}>
            <Checkbox
              label={t("DontAskAgainCheckbox")}
              dataTestId="delete_dialog_dont_ask_again_checkbox"
              isChecked={dontAskAgain}
              onChange={() => setDontAskAgain(!dontAskAgain)}
            />
            <HelpButton
              tooltipContent={<Text fontSize="12px">{t("DontAskAgainHint")}</Text>}
              dataTestId="delete_dialog_dont_ask_again_help"
            />
          </div>
        ) : null}
      </ModalDialog.Body>
      <ModalDialog.Footer>
        <Button
          id="delete-file-modal_submit"
          key="OKButton"
          label={accessButtonLabel}
          size="normal"
          primary
          scale
          onClick={onDeleteAction}
          isLoading={isLoading}
          isDisabled={isDisabledAccessButton}
          testId="delete_dialog_modal_submit"
        />
        <Button
          id="delete-file-modal_cancel"
          key="CancelButton"
          label={t("Common:CancelButton")}
          size="normal"
          scale
          onClick={onClose}
          isLoading={isLoading}
          testId="delete_dialog_modal_cancel"
        />
      </ModalDialog.Footer>
    </ModalDialog>
  );
};

const DeleteDialog = withTranslation([
  "DeleteDialog",
  "Common",
  "Translations",
  "Files",
])(DeleteDialogComponent);

export default inject(
  ({
    filesStore,
    dialogsStore,
    filesActionsStore,
    treeFoldersStore,
    contextOptionsStore,
    filesSettingsStore,
  }) => {
    const {
      selection,
      isLoading,
      bufferSelection,
      setBufferSelection,
      setSelected,
    } = filesStore;
    const { deleteAction, deleteRoomsAction } = filesActionsStore;
    const {
      isPrivacyFolder,
      isRecycleBinFolder,
      isPersonalRoom,
      isRoom,
      isAiHubFolderRoot,
      isTemplatesFolderRoot,
      isSharedWithMeFolderRoot,
    } = treeFoldersStore;

    const {
      deleteDialogVisible: visible,
      setDeleteDialogVisible,
      removeMediaItem,
      setRemoveMediaItem,
      unsubscribe,
      isRoomDelete,
      setIsRoomDelete,
      setUnsubscribe,
    } = dialogsStore;

    const { onRemoveSharedFilesOrFolder } = contextOptionsStore;
    const { confirmDelete, setConfirmDelete } = filesSettingsStore;

    return {
      selection: removeMediaItem
        ? [removeMediaItem]
        : selection.length
          ? selection
          : [bufferSelection],
      isLoading,
      visible,
      isPrivacyFolder,
      isRecycleBinFolder,
      isSharedWithMeFolderRoot,

      setDeleteDialogVisible,
      deleteAction,
      unsubscribe,

      setRemoveMediaItem,
      setBufferSelection,
      setSelected,

      isRoomDelete,
      setIsRoomDelete,
      deleteRoomsAction,
      isPersonalRoom,
      // Instructions and Knowledge rooms live under the "AI rooms" root, not
      // under Rooms, but their files go to Trash the same way, so the room
      // wording applies (without it the dialog had no text at all).
      isRoom: isRoom || isAiHubFolderRoot,
      isTemplatesFolder: isTemplatesFolderRoot,
      onRemoveSharedFilesOrFolder,
      setUnsubscribe,
      confirmDelete,
      setConfirmDelete,
    };
  },
)(observer(DeleteDialog));

