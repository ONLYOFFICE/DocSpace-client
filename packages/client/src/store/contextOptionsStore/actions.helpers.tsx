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
import { runInAction } from "mobx";
import copy from "copy-to-clipboard";
import { isMobile } from "react-device-detect";
import { Trans } from "react-i18next";
import type { TFunction } from "i18next";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import type { TTranslation } from "@docspace/shared/types";
import type {
  TFile,
  TFileLink,
  TFolder,
} from "@docspace/shared/api/files/types";
import type { TRoom } from "@docspace/shared/api/rooms/types";
import { copyShareLink as copyToBuffer } from "@docspace/shared/utils/copy";
import { copyShareLink } from "@docspace/shared/components/share/Share.helpers";
import { getExternalLinks } from "@docspace/shared/api/rooms";
import {
  createPrivateItemLink,
  PrivateLinkNotSavedError,
  isPrivateLinkReady,
  managesPrivateItemLinks,
  readPrivateLinkAddress,
  refreshPrivateLinksReadiness,
} from "@docspace/shared/services/private-room/private-links";
import { connectedCloudsTypeTitleTranslation } from "SRC_DIR/helpers/filesUtils";
import { showRoomGroupChangedToast } from "SRC_DIR/helpers/toast-helpers";
import { getOAuthToken } from "@onlyoffice/apps-ui-kit/utils/get-oauth-token";
import { OPERATIONS_NAME } from "@onlyoffice/apps-ui-kit/constants";
import {
  AnalyticsEvents,
  RoomSearchArea,
  RoomsType,
  Events,
  FolderType,
  FormFillingManageAction,
  ShareLinkType,
} from "@docspace/shared/enums";
import {
  formRoleMapping,
  getExternalFolderLinks,
  getExternalLinks as getExternalFileLinks,
  getFileLink,
  getFolderLink,
  manageFormFilling,
  removeSharedFolderOrFile,
} from "@docspace/shared/api/files";
import { createLoader } from "@docspace/shared/utils/createLoader";
import { FILLING_STATUS_ID } from "@docspace/shared/constants";
import {
  isFile as isFileUtil,
  isFolder,
  isFolder as isFolderUtil,
  isRoom as isRoomUtil,
} from "@docspace/shared/utils/typeGuards";
import { ShareLinkService } from "@docspace/shared/services/share-link.service";
import { XlsxUpdateService } from "@docspace/shared/services/xlsx-update.service";
import { TaskPollingError } from "@docspace/shared/utils/poll-task";
import { showCreatedPDFFormDialog } from "SRC_DIR/components/dialogs/CreatedPDFFormDialog";
import { systemFolders } from "./helpers";
import type { TContextItem, TStoreCustomEvent } from "./helpers";
import type DialogsStore from "../DialogsStore";
import type ContextOptionsStore from "../ContextOptionsStore";

export const onClickReconnectStorageImpl = async (
  self: ContextOptionsStore,
  item: TContextItem,
  t: TTranslation,
) => {
  const { thirdPartyStore } = self.filesSettingsStore;

  const { openConnectWindow, connectItems } = thirdPartyStore;

  const {
    setRoomCreation,
    setConnectItem,
    setConnectDialogVisible,
    setIsConnectDialogReconnect,
    setSaveAfterReconnectOAuth,
  } = self.dialogsStore;

  setIsConnectDialogReconnect(true);

  setRoomCreation(true);

  // the original .js assumed the provider is always found
  // (crashed otherwise) — the non-null assertion keeps that behavior.
  const provider = connectItems.find(
    (connectItem) => connectItem.providerName === item.providerKey,
  )!;

  const itemThirdParty = {
    title: connectedCloudsTypeTitleTranslation(provider.providerName, t),
    customer_title: "NOTITLE",
    provider_key: provider.providerName,
    link: provider.oauthHref,
    provider_id: item.providerId,
  };

  if (provider.isOauth) {
    const authModal = window.open(
      "",
      t("Common:Authorization"),
      "height=600, width=1020",
    );
    await openConnectWindow(provider.providerName, authModal)
      .then(getOAuthToken)
      .then((token) => {
        // the original .js assumed window.open succeeded
        // (crashed on null) — the non-null assertion keeps that behavior.
        authModal!.close();
        setConnectItem({
          ...itemThirdParty,
          token,
        });

        setSaveAfterReconnectOAuth(true);
      })
      .catch((err: unknown) => {
        if (!err) return;
        toastr.error(err as string);
      });
  } else {
    setConnectItem(itemThirdParty);
    setConnectDialogVisible(true);
  }
};

export const onClickMakeFormImpl = (
  self: ContextOptionsStore,
  item: TContextItem,
  t: TTranslation,
) => {
  const { setConvertPasswordDialogVisible, setFormCreationInfo } =
    self.dialogsStore;
  // the original .js assumed a file item (fileExst/folderId
  // always present) — the cast keeps identical runtime behavior.
  const { title, id, folderId, fileExst } = item as TContextItem & {
    fileExst: string;
    folderId: number;
  };

  const newTitle =
    title.substring(0, title.length - fileExst.length) +
    self.filesSettingsStore.extsWebRestrictedEditing[0];

  // copyAsAction rejections are untyped (axios error or
  // string) — the structural annotation mirrors the original .js handling.
  type TCopyAsError =
    | string
    | {
        response?: { data?: { error?: { message?: string } } };
        statusText?: string;
        message?: string;
      };

  self.uploadDataStore
    .copyAsAction(id, newTitle, folderId)
    .catch((err: TCopyAsError) => {
      let errorMessage = "";
      if (typeof err === "object") {
        errorMessage =
          err?.response?.data?.error?.message ||
          err?.statusText ||
          err?.message ||
          "";
      } else {
        errorMessage = err;
      }

      if (errorMessage.indexOf("password") == -1) {
        toastr.error(errorMessage, t("Common:Warning"));
        return;
      }

      toastr.error(t("Translations:FileProtected"), t("Common:Warning"));
      setFormCreationInfo({
        newTitle,
        fromExst: fileExst,
        toExst: self.filesSettingsStore.extsWebRestrictedEditing[0],
        fileInfo: item,
      });
      setConvertPasswordDialogVisible(true);
    });
};

export const onCopyLinkImpl = async (
  self: ContextOptionsStore,
  item: TContextItem,
  t: TTranslation,
) => {
  const { shared, navigationPath } = self.selectedFolderStore;

  const isArchive = item.rootFolderType === FolderType.Archive;

  const { href } = item;

  const sharedItem = navigationPath.find((r) => r.shared);

  const isShared = shared || sharedItem || item.shared;

  const isSystemFolder = systemFolders.includes(item.type as FolderType);

  // The server refuses external links in the AI rooms: the link for room
  // members is copied below.
  const isAiHub = item.rootFolderType === FolderType.AiHub;

  if (isShared && !isArchive && !isSystemFolder && !isAiHub && item.canShare) {
    try {
      const itemLink = item.isFolder
        ? await getFolderLink(item.id)
        : await getFileLink(item.id);

      if (
        self.filesSettingsStore.isLinkBlockedByAdmin(
          item as { rootFolderType: FolderType },
          itemLink,
        )
      ) {
        toastr.error(t("Common:LinkBlockedByAdminWarning"));
        return;
      }

      copyToBuffer(itemLink.sharedTo.shareLink);

      if (!item.isFolder && !item.isRoom) {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({
          event: AnalyticsEvents.FileShared,
          id: item.id,
          parentId: item.folderId,
        });
      }

      item.customFilterEnabled
        ? toastr.success(
            <Trans
              t={t as unknown as TFunction}
              i18nKey="Common:LinkCopySuccessWithCustomFilter"
            />,
          )
        : toastr.success(t("Common:LinkCopySuccess"));
    } catch (error) {
      toastr.error(error as string);
    }
    return;
  }

  if (item.shortWebUrl) {
    copyToBuffer(item.shortWebUrl);
    return toastr.success(t("Common:LinkCopySuccess"));
  }

  if (
    (item.rootFolderType === FolderType.Recent ||
      item.rootFolderType === FolderType.SHARE) &&
    item.webUrl
  ) {
    copy(item.webUrl);
    return toastr.success(t("Common:LinkCopySuccess"));
  }

  if (href) {
    copy(href);

    return toastr.success(t("Common:LinkCopySuccess"));
  }

  const { canConvert } = self.filesSettingsStore;

  const { getItemUrl } = self.filesStore;

  const needConvert = canConvert(item.fileExst as string);

  const canOpenPlayer =
    item.viewAccessibility?.ImageView || item.viewAccessibility?.MediaView;

  const url = getItemUrl(
    item.id,
    item.isRoom || item.isFolder,
    needConvert,
    canOpenPlayer,
  );

  copy(url);

  toastr.success(t("Common:LinkCopySuccess"));
};

export const onOpenEmbeddingSettingsImpl = async (
  self: ContextOptionsStore,
  item: TContextItem,
) => {
  const { setLinkParams, setEmbeddingPanelData } = self.dialogsStore;

  // the original .js sets linkParams without the `link`
  // field required by LinkParamsType — the cast keeps that runtime shape.
  setLinkParams({
    item,
  } as unknown as Parameters<DialogsStore["setLinkParams"]>[0]);

  setEmbeddingPanelData({ visible: true, item });
};

/**
 * The external link of a private room, from its menu: the address of its
 * primary link, read from the secret wrapped for the caller, or the settings
 * of a new link when the room has none, which ask for its password.
 *
 * Spec: private-rooms/room-membership, "No public sharing for private rooms"
 */
const copyPrivateRoomLink = async (
  self: ContextOptionsStore,
  item: TContextItem,
  t: TTranslation,
) => {
  const room = item as unknown as TRoom;
  const userId = self.userStore.user?.id ?? "";

  let links: TFileLink[];
  try {
    links = ((await getExternalLinks(room.id, ShareLinkType.External)) ??
      []) as TFileLink[];
  } catch (error) {
    toastr.error(error as string);
    return;
  }

  const link = links.find((entry) => entry.sharedTo.primary) ?? links[0];
  if (!link) {
    self.dialogsStore.setLinkParams({
      link: { sharedTo: { primary: true } } as TFileLink,
      item: room,
      privateLinkUserId: userId,
      updateLink: self.publicRoomStore.setExternalLink,
    } as unknown as Parameters<DialogsStore["setLinkParams"]>[0]);
    self.dialogsStore.setEditLinkPanelIsVisible(true);
    return;
  }

  await copyPrivateLinkAddress(self, room, link, t);
};

/**
 * Copies the address of a link of a private item, read on this page or from
 * the secret wrapped for the caller, once the portal allows it and every file
 * the link covers has its key.
 */
const copyPrivateLinkAddress = async (
  self: ContextOptionsStore,
  item: TFile | TFolder | TRoom,
  link: TFileLink,
  t: TTranslation,
) => {
  const userId = self.userStore.user?.id ?? "";

  if (
    self.filesSettingsStore.isLinkBlockedByAdmin(
      item as { rootFolderType: FolderType },
      link,
    )
  ) {
    toastr.error(t("Common:LinkBlockedByAdminWarning"));
    return;
  }
  await refreshPrivateLinksReadiness(item, [link]);
  if (!isPrivateLinkReady(link)) {
    toastr.warning(t("Common:PrivateLinkNotReady"));
    return;
  }

  const address = await readPrivateLinkAddress(item, link, userId).catch(() => {
    toastr.error(t("Common:PrivateLinkAddressUnavailable"));
    return null;
  });
  if (!address) return;

  copyShareLink(
    item,
    { ...link, sharedTo: { ...link.sharedTo, shareLink: address } },
    t as unknown as TFunction,
  );
};

/**
 * The shared link of a file or a folder of a private room, from its menu:
 * the address of its primary link, or a new link when it has none - made at
 * once for a file, from the settings that ask for the password for a folder.
 *
 * Spec: private-rooms/file-operations, "Link entries of private items are shown to those who manage links"
 */
const copyPrivateItemLink = async (
  self: ContextOptionsStore,
  item: TContextItem,
  t: TTranslation,
) => {
  const entry = item as unknown as TFile | TFolder;
  const userId = self.userStore.user?.id ?? "";

  let links: TFileLink[];
  try {
    const res = await (item.isFolder
      ? getExternalFolderLinks(entry.id)
      : getExternalFileLinks(entry.id));
    links = (res?.items ?? []) as TFileLink[];
  } catch (error) {
    toastr.error(error as string);
    return;
  }

  const link = links.find((one) => one.sharedTo.primary) ?? links[0];
  if (link) {
    await copyPrivateLinkAddress(self, entry, link, t);
    return;
  }

  if (item.isFolder) {
    self.dialogsStore.setLinkParams({
      link: { sharedTo: { primary: true } } as TFileLink,
      item: entry,
      privateLinkUserId: userId,
    } as unknown as Parameters<DialogsStore["setLinkParams"]>[0]);
    self.dialogsStore.setEditLinkPanelIsVisible(true);
    return;
  }

  try {
    const made = await createPrivateItemLink(entry, userId, { primary: true });
    if (made) await copyPrivateLinkAddress(self, entry, made.link, t);
  } catch (error) {
    if (error instanceof PrivateLinkNotSavedError) {
      toastr.error(t("Common:PrivateLinkNotSaved"));
      return;
    }
    toastr.error((error as { message?: string })?.message ?? (error as string));
  }
};

export const onCreateAndCopySharedLinkImpl = async (
  self: ContextOptionsStore,
  item: TContextItem,
  t: TTranslation,
) => {
  if (item.private) return copyPrivateRoomLink(self, item, t);

  const { isExpiredLinkAsync } = self.filesActionsStore;

  if (item.external && (item.isLinkExpired || (await isExpiredLinkAsync(item))))
    return toastr.error(
      t("Common:RoomLinkExpired"),
      t("Common:RoomNotAvailable"),
    );

  let primaryLink;

  try {
    primaryLink = await self.filesStore.getPrimaryLink(item.id);
  } catch (error) {
    toastr.error(error as string);
    return;
  }

  if (primaryLink) {
    if (
      self.filesSettingsStore.isLinkBlockedByAdmin(
        item as { rootFolderType: FolderType },
        primaryLink,
      )
    ) {
      toastr.error(t("Common:LinkBlockedByAdminWarning"));
      return;
    }

    copyShareLink(
      item as TFile | TFolder | TRoom,
      primaryLink,
      t as unknown as TFunction,
      self.getManageLinkOptions(item),
    );

    self.publicRoomStore.setExternalLink(primaryLink);

    if (item.isRoom || !item.isFolder) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: item.isRoom
          ? AnalyticsEvents.RoomShared
          : AnalyticsEvents.FileShared,
        id: item.id,
        parentId: item.isRoom ? item.parentId : item.folderId,
      });
    }
  }
};

export const onRemoveSharedFilesOrFolderImpl = async (
  self: ContextOptionsStore,
  items: TContextItem[],
) => {
  if (!Array.isArray(items) || items.length === 0) return;

  const { addActiveItems } = self.filesStore;
  const { setGroupMenuBlocked } = self.filesActionsStore;
  // const { clearActiveOperations } = self.uploadDataStore;

  const { folderIds, fileIds } = items.reduce<{
    folderIds: number[];
    fileIds: number[];
  }>(
    (acc, item) => {
      if (isFolderUtil(item) || isRoomUtil(item)) acc.folderIds.push(item.id);
      else if (isFileUtil(item)) acc.fileIds.push(item.id);

      return acc;
    },
    { folderIds: [], fileIds: [] },
  );

  try {
    runInAction(() => {
      setGroupMenuBlocked(true);
      addActiveItems(fileIds, folderIds);
    });

    await removeSharedFolderOrFile(folderIds, fileIds);
  } catch (error) {
    console.error(error);
    toastr.error(error as string);
  } finally {
    runInAction(() => {
      setGroupMenuBlocked(false);
    });
  }
};

export const startFillingInRoleBasedRoomImpl = (
  self: ContextOptionsStore,
  item: TContextItem,
  t: TTranslation,
) => {
  if (isMobile)
    return toastr.info(t("Common:MobileStartFillingPdfNotAvailableInfo"));

  const refPage = self.filesStore.openDocEditor(
    item.id,
    false,
    null,
    true,
    false,
  );

  if (refPage) refPage.sessionStorage.setItem(FILLING_STATUS_ID, "true");
};

export const startFillingInFormRoomImpl = async (
  self: ContextOptionsStore,
  item: TContextItem,
) => {
  try {
    await manageFormFilling(item.id, FormFillingManageAction.Start);

    // the original .js assumed a signed-in user and a file
    // item here — the assertions/casts keep identical runtime behavior.
    showCreatedPDFFormDialog(item as TFile, self.userStore.user!.id);
  } catch (error) {
    toastr.error(error as string);
  }
};

export const onClickResetAndStartFillingImpl = async (
  self: ContextOptionsStore,
  item: TContextItem,
) => {
  const { addActiveItems } = self.filesStore;
  const { clearActiveOperations } = self.uploadDataStore;
  const { setGroupMenuBlocked } = self.filesActionsStore;

  const { endLoader, startLoader } = createLoader();

  try {
    startLoader(() => {
      runInAction(() => {
        setGroupMenuBlocked(true);
        addActiveItems([item.id], null);
      });
    });

    await formRoleMapping({
      formId: item.id,
      roles: [],
    });
  } catch (error) {
    toastr.error(error as string);
    console.error(error);
  } finally {
    endLoader(() =>
      runInAction(() => {
        setGroupMenuBlocked(false);
        clearActiveOperations([item.id]);
      }),
    );
  }
};

export const onClickDeleteSelectedFolderImpl = (
  self: ContextOptionsStore,
  t: TTranslation,
  isRoom?: boolean,
) => {
  const { setIsFolderActions, setDeleteDialogVisible, setIsRoomDelete } =
    self.dialogsStore;
  const { isDeleteConfirmationForced, deleteAction, deleteRoomsAction } =
    self.filesActionsStore;
  const { id: selectedFolderId, getSelectedFolder } = self.selectedFolderStore;
  const { isThirdPartySelection, setBufferSelection } = self.filesStore;

  const selectedFolder = getSelectedFolder();

  setIsFolderActions(true);

  if (isDeleteConfirmationForced || isThirdPartySelection) {
    setBufferSelection(selectedFolder);
    // the original .js passes `undefined` through here when
    // the caller omits isRoom — the cast keeps the exact runtime value.
    setIsRoomDelete(isRoom as boolean);
    setDeleteDialogVisible(true);

    return;
  }

  let translations: Record<string, string>;

  if (isRoom) {
    translations = {
      successRemoveRoom: t("Common:RoomRemoved"),
      successRemoveRooms: t("Common:RoomsRemoved"),
    };

    deleteRoomsAction([selectedFolderId], translations).catch((err: unknown) =>
      toastr.error(err as string),
    );
  } else {
    translations = {
      deleteFromTrash: t("Translations:TrashItemsDeleteSuccess", {
        sectionName: t("Common:TrashSection"),
      }),
    };

    deleteAction(translations, [selectedFolder], true).catch((err: unknown) =>
      toastr.error(err as string),
    );
  }
};

export const onAddRoomsToGroupImpl = async (
  self: ContextOptionsStore,
  roomIds: number[],
  groupId: string,
  t: TTranslation,
  groupName: string,
) => {
  try {
    await self.dialogsStore.updateRoomGroup(groupId, {
      roomsToAdd: roomIds,
    });
    await self.dialogsStore.getAllRoomGroups();
    showRoomGroupChangedToast(
      t,
      "add",
      self.dialogsStore.roomGroupsArea === RoomSearchArea.Forms,
      roomIds.length,
      groupName,
    );
  } catch (error) {
    console.error("Error adding rooms to group:", error);
    toastr.error(t("Common:Error"));
  }
};

export const onRemoveRoomsFromGroupImpl = async (
  self: ContextOptionsStore,
  roomIds: number[],
  t: TTranslation,
) => {
  const currentGroupId = self.filesStore.roomsFilter?.groupId;
  if (!currentGroupId) return;

  const currentGroup = self.dialogsStore.roomGroups?.find(
    (g) => String(g.id) === String(currentGroupId),
  );
  const groupName = currentGroup?.name || "";

  try {
    await self.dialogsStore.updateRoomGroup(currentGroupId, {
      roomsToRemove: roomIds,
    });
    await self.dialogsStore.getAllRoomGroups();

    // Remove the rooms from the current view
    self.filesStore.removeFiles(null, roomIds);

    showRoomGroupChangedToast(
      t,
      "remove",
      self.dialogsStore.roomGroupsArea === RoomSearchArea.Forms,
      roomIds.length,
      groupName,
    );
  } catch (error) {
    console.error("Error removing rooms from group:", error);
    toastr.error(t("Common:Error"));
  }
};

// Forms root flow: there is no folder to create the form in, so the picked
// template becomes a Form Filling room built around it.
//
// 1. Picking a template requests nothing -- the choice is just recorded and the
//    create-room dialog opens immediately, preset to FormRoom and prefilled
//    with the template's name.
// 2. CreateEditRoomStore creates the form from that template directly inside
//    the room, once the room exists (see createFormFromTemplate there).
//
// Deliberately synchronous: an await here would delay the dialog behind a
// request, and creating the form up front would leave a stray file behind
// whenever the user cancels the dialog.
const onCreateRoomFromTemplateImpl = (self: ContextOptionsStore) => {
  const {
    gallerySelected,
    setTemplateGalleryVisible,
    setFormTemplateForNewRoom,
    setGallerySelected,
  } = self.templateGalleryStore;

  if (!gallerySelected) return;

  const extension = self.templateGalleryStore.currentExtensionGallery.replace(
    ".",
    "",
  );
  const title = gallerySelected.title;

  setFormTemplateForNewRoom({ id: gallerySelected.id, title, extension });

  // Consume the selection: it has been handed to the room flow, and leaving it
  // set would let a stray create fall through to the file-creation branch below
  // and pop the "new PDF form" naming dialog on top of the room.
  setGallerySelected(null);
  // Also clears createRoomFromTemplate.
  setTemplateGalleryVisible(false);

  const event: TStoreCustomEvent = new CustomEvent(Events.ROOM_CREATE, {
    detail: { parentId: self.selectedFolderStore.id, context: "template" },
  });
  // GlobalEvents.onCreateRoom reads `title` off the event itself (not the
  // payload) to prefill the room name -- the template's name is a better
  // starting point than an empty field, and stays editable.
  event.title = title;
  event.payload = { startRoomType: RoomsType.FormRoom };

  window.dispatchEvent(event);
};

export const onCreateTemplateImpl = async (
  self: ContextOptionsStore,
  _navigate?: unknown,
) => {
  self.templateGalleryStore.setIsVisibleInfoPanelTemplateGallery(false);

  if (self.templateGalleryStore.createRoomFromTemplate)
    return onCreateRoomFromTemplateImpl(self);

  // Nothing selected means the template was already consumed (the Forms-root
  // room flow clears it) or nothing was picked at all -- either way there is no
  // file to create, and going on would open an empty naming dialog.
  const { gallerySelected } = self.templateGalleryStore;
  if (!gallerySelected) return;

  const extension = self.templateGalleryStore.currentExtensionGallery.replace(
    ".",
    "",
  );

  const event: TStoreCustomEvent = new CustomEvent(Events.CREATE, {
    detail: {
      parentId: self.selectedFolderStore.id,
      context: "template",
      extension,
    },
  });

  const payload = {
    extension,
    id: -1,
    fromTemplate: true,
    title: gallerySelected.title,
    openEditor: true,
    edit: true,
  };

  event.payload = payload;

  window.dispatchEvent(event);
};

export const onSyncXlsxDataImpl = async (
  self: ContextOptionsStore,
  item: TContextItem,
  t: TTranslation,
) => {
  const { clearSecondaryProgressData, setSecondaryProgressBarData } =
    self.filesActionsStore.uploadDataStore.secondaryProgressDataStore;

  try {
    const response = await XlsxUpdateService.start(item.id, isFolder(item));

    if (!response) return;

    const { form, task, isNewFile } = response;

    if (task.isCompleted) {
      XlsxUpdateService.assertTaskSucceeded(task);
    } else {
      const basePayload = {
        operationId: task.id,
        operation: OPERATIONS_NAME.other,
      };

      setSecondaryProgressBarData({ ...basePayload, percent: 0 });

      await XlsxUpdateService.poll(form.id, (progress) => {
        setSecondaryProgressBarData({
          ...basePayload,
          percent: progress.percentage,
          completed: progress.isCompleted,
        });
      }).catch((error) => {
        clearSecondaryProgressData(task.id, OPERATIONS_NAME.other);
        throw error;
      });
    }

    const messageVar = { formName: form.title };

    toastr.success(
      isNewFile
        ? t("Common:SpreadsheetGenerated", messageVar)
        : t("Common:SpreadsheetUpdated", messageVar),
    );
  } catch (error) {
    // A failure the server reports for the task carries its own message; one
    // of the polling itself does not, and is not shown as is.
    toastr.error(
      error instanceof TaskPollingError
        ? t("Common:UnexpectedError")
        : (error as string),
    );
    console.error(error);
  }
};

export const handleCopyPrimaryLinkImpl = async (
  self: ContextOptionsStore,
  item: TContextItem,
  t: TTranslation,
) => {
  if (
    managesPrivateItemLinks(
      item as { externalLinksCount?: number; rootFolderType?: FolderType },
      self.filesSettingsStore.privateRoomLinks,
    )
  ) {
    return copyPrivateItemLink(self, item, t);
  }
  if (!item.canShare) return;

  const primaryLink = await ShareLinkService.getPrimaryLink(
    item as TFile | TFolder | TRoom,
  );

  if (primaryLink) {
    if (primaryLink.sharedTo?.isExpired) {
      toastr.error(t("Common:LinkExpired"));
      return;
    }

    if (
      self.filesSettingsStore.isLinkBlockedByAdmin(
        item as { rootFolderType: FolderType },
        primaryLink,
      )
    ) {
      toastr.error(t("Common:LinkBlockedByAdminWarning"));
      return;
    }

    copyShareLink(
      item as TFile | TFolder | TRoom,
      primaryLink,
      t as unknown as TFunction,
      self.getManageLinkOptions(item),
    );
    self.infoPanelStore?.setShareChanged(true);

    if (item.isRoom || !item.isFolder) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: item.isRoom
          ? AnalyticsEvents.RoomShared
          : AnalyticsEvents.FileShared,
        id: item.id,
        parentId: item.isRoom ? item.parentId : item.folderId,
      });
    }
  }
};

export const askAIImpl = (
  self: ContextOptionsStore,
  item: TContextItem,
  // The request is about the form's responses, not the document — see
  // `askAIActionImpl`.
  analyze = false,
) => {
  self.filesActionsStore.askAIAction(item, analyze);
};
