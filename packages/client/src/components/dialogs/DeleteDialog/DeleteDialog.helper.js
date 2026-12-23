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

import { Trans } from "react-i18next";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { isFile, isFolder } from "@docspace/shared/utils/typeGuards";

const separateItems = (selection) => {
  const files = selection.filter((item) => isFile(item));
  const folders = selection.filter((item) => isFolder(item));

  return { files, folders };
};

// What the dialog counts and names is what will really be deleted: the delete
// actions drop a file that is being edited and every item the user has no
// right to delete, so the dialog drops them too.
export const getDeletableSelection = (selection) =>
  selection.filter((item) => !item?.isEditing && !!item?.security?.Delete);

export const getDialogContent = (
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
  isFormSpace = false,
  isAgentDelete = false,
  aiRoomKind = null,
) => {
  if (!selection) return null;

  // The websites of a knowledge base have no Trash: they are deleted for
  // good. Alone, the note speaks of them; among files, it speaks of the
  // files as it always does and adds what happens to the websites.
  const websites = selection.filter((item) => item?.isWebsite);

  if (websites.length > 0 && websites.length === selection.length) {
    return (
      <>
        {websites.length === 1 ? (
          <Trans t={t} i18nKey="DeleteWebsiteConfirm" ns="Common">
            The website <strong>{{ name: websites[0]?.title }}</strong> will be
            permanently deleted from the knowledge base.
          </Trans>
        ) : (
          <Trans
            t={t}
            i18nKey="DeleteWebsites"
            ns="Common"
            values={{ count: websites.length }}
            components={{ 1: <strong /> }}
          />
        )}{" "}
        {t("Common:WantToContinue")}
      </>
    );
  }

  if (websites.length > 0) {
    return (
      <>
        {getDialogContent(
          t,
          selection.filter((item) => !item?.isWebsite),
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
        )}{" "}
        {websites.length === 1
          ? t("Common:WebsiteDeletedPermanently")
          : t("Common:WebsitesDeletedPermanently")}
      </>
    );
  }

  const isFolder = selection[0]?.isFolder || !!selection[0]?.parentId;
  const isSingle = selection.length === 1;
  const isThirdParty = selection[0]?.providerKey;

  if (unsubscribe) {
    return isSingle ? (
      <Trans
        i18nKey="removeFromListDescription"
        ns="DeleteDialog"
        t={t}
        values={{ title: selection[0]?.title }}
        components={{ 1: <Text fontWeight={600} as="span" /> }}
      />
    ) : (
      <Trans
        i18nKey="removeFromListDescriptionPlural"
        ns="DeleteDialog"
        t={t}
        values={{ count: selection.length }}
        components={{ 1: <Text fontWeight={600} as="span" /> }}
      />
    );
  }

  if (isTemplate) {
    return isSingle ? (
      <Trans
        i18nKey="DeleteTemplate"
        ns="DeleteDialog"
        t={t}
        values={{ templateName: selection[0]?.title }}
        components={{ 1: <Text fontWeight={600} as="span" /> }}
      />
    ) : (
      t("DeleteTemplates")
    );
  }

  // Every room deleted is an agent: the note speaks of agents.
  if (isRoomDelete && isAgentDelete) {
    return (
      <>
        {isSingle ? (
          <Trans
            t={t}
            i18nKey="DeleteAIAgentDescription"
            ns="Common"
            values={{ agentName: selection[0]?.title }}
            components={{ 1: <strong /> }}
          />
        ) : (
          <Trans
            t={t}
            i18nKey="DeleteAIAgents"
            ns="Common"
            values={{ count: selection.length }}
            components={{ 1: <strong /> }}
          />
        )}{" "}
        {t("Common:WantToContinue")}
      </>
    );
  }

  // Every room deleted is a knowledge base, or every one a skill set: the
  // note names them.
  if (isRoomDelete && aiRoomKind) {
    const isKnowledgeBase = aiRoomKind === "knowledgeBase";

    return (
      <>
        {isSingle ? (
          isKnowledgeBase ? (
            <Trans
              t={t}
              i18nKey="DeleteKnowledgeBaseConfirm"
              ns="Common"
              values={{ name: selection[0]?.title }}
              components={{ 1: <strong /> }}
            />
          ) : (
            <Trans
              t={t}
              i18nKey="DeleteSkillSetConfirm"
              ns="Common"
              values={{ name: selection[0]?.title }}
              components={{ 1: <strong /> }}
            />
          )
        ) : isKnowledgeBase ? (
          <Trans
            t={t}
            i18nKey="DeleteKnowledgeBases"
            ns="Common"
            values={{ count: selection.length }}
            components={{ 1: <strong /> }}
          />
        ) : (
          <Trans
            t={t}
            i18nKey="DeleteSkillSets"
            ns="Common"
            values={{ count: selection.length }}
            components={{ 1: <strong /> }}
          />
        )}{" "}
        {t("Common:WantToContinue")}
      </>
    );
  }

  if (isRoomDelete) {
    return isSingle ? (
      <>
        {isFormSpace ? (
          <Trans t={t} i18nKey="DeleteFormSpaceConfirm" ns="Common">
            The space <strong>\"{{ roomName: selection[0]?.title }}\"</strong>
            will be permanently deleted. All data and user accesses will be
            lost.
          </Trans>
        ) : (
          <Trans t={t} i18nKey="DeleteRoomConfirm" ns="Common">
            The room <strong>\"{{ roomName: selection[0]?.title }}\"</strong>
            will be permanently deleted. All data and user accesses will be
            lost.
          </Trans>
        )}{" "}
        {t("Common:WantToContinue")}
      </>
    ) : (
      <>
        <Trans
          i18nKey="DeleteRooms"
          ns="Common"
          t={t}
          values={{ count: selection.length }}
          components={{ 1: <Text fontWeight={600} as="span" /> }}
        />{" "}
        {t("Common:WantToContinue")}
      </>
    );
  }

  // A private room bypasses the recycle bin (see delete.helpers.ts), so the note
  // must not promise Trash or a 30-day grace period.
  if (isPrivacyFolder) {
    return isSingle ? (
      <>
        <Trans t={t} i18nKey="DeleteItemForeverConfirm" ns="DeleteDialog">
          You are about to delete{" "}
          <strong>{{ name: selection[0]?.title }}</strong>.
        </Trans>{" "}
        {t("Common:DeleteItemForever")}
      </>
    ) : (
      t("Common:DeleteItemsForever", { itemCount: selection.length })
    );
  }

  if (isRecycleBinFolder || isThirdParty) {
    if (isSingle) {
      return (
        <>
          <Trans t={t} i18nKey="DeleteItemForeverConfirm" ns="DeleteDialog">
            You are about to delete{" "}
            <strong>{{ name: selection[0]?.title }}</strong>.
          </Trans>{" "}
          {!isThirdParty
            ? isFolder
              ? t("FolderPermanentlyDeleted", {
                  trashSection: t("Common:TrashSection"),
                })
              : t("FilePermanentlyDeleted", {
                  trashSection: t("Common:TrashSection"),
                })
            : t("DeleteItemsSharedNote")}{" "}
          {t("Common:WantToContinue")}
        </>
      );
    }
    const items = separateItems(selection);
    const filesCount = items.files.length;
    const foldersCount = items.folders.length;

    if (filesCount && foldersCount) {
      return (
        <>
          <Trans t={t} i18nKey="DeleteFilesAndFoldersForever" ns="DeleteDialog">
            You are about to delete the{" "}
            <strong>files ({{ filesCount }})</strong> and{" "}
            <strong>folders ({{ foldersCount }})</strong>.
          </Trans>{" "}
          {!isThirdParty
            ? t("ItemsPermanentlyDeleted", {
                trashSection: t("Common:TrashSection"),
              })
            : t("DeleteItemsSharedNote")}{" "}
          {t("Common:WantToContinue")}
        </>
      );
    }

    if (filesCount) {
      return (
        <>
          <Trans t={t} i18nKey="DeleteFilesForever" ns="DeleteDialog">
            You are about to delete <strong>files ({{ filesCount }})</strong>.
          </Trans>{" "}
          {!isThirdParty
            ? t("FilesPermanentlyDeleted", {
                trashSection: t("Common:TrashSection"),
              })
            : t("DeleteItemsSharedNote")}{" "}
          {t("Common:WantToContinue")}
        </>
      );
    }

    if (foldersCount) {
      return (
        <>
          <Trans t={t} i18nKey="DeleteFoldersForever" ns="DeleteDialog">
            You are about to delete{" "}
            <strong>folders ({{ foldersCount }})</strong>.
          </Trans>{" "}
          {!isThirdParty
            ? t("FoldersPermanentlyDeleted", {
                trashSection: t("Common:TrashSection"),
              })
            : t("DeleteItemsSharedNote")}{" "}
          {t("Common:WantToContinue")}
        </>
      );
    }
  }

  // Moving to Trash: third-party items never get here (handled above), so the
  // 30-day restore period always applies.
  if (isPersonalRoom || isRoom || isTemplatesFolder || isSharedWithMeFolderRoot) {
    const bold = { 1: <strong /> };

    if (isSingle) {
      return (
        <Trans
          t={t}
          i18nKey="MoveItemToTrash"
          ns="DeleteDialog"
          values={{ name: selection[0]?.title }}
          components={bold}
        />
      );
    }

    const items = separateItems(selection);
    const filesCount = items.files.length;
    const foldersCount = items.folders.length;

    if (filesCount && foldersCount) {
      return (
        <Trans
          t={t}
          i18nKey="MoveFilesAndFoldersToTrash"
          ns="DeleteDialog"
          values={{ filesCount, foldersCount }}
          components={bold}
        />
      );
    }

    if (filesCount) {
      return (
        <Trans
          t={t}
          i18nKey="MoveFilesToTrash"
          ns="DeleteDialog"
          values={{ filesCount }}
          components={bold}
        />
      );
    }

    if (foldersCount) {
      return (
        <Trans
          t={t}
          i18nKey="MoveFoldersToTrash"
          ns="DeleteDialog"
          values={{ foldersCount }}
          components={bold}
        />
      );
    }
  }
};

