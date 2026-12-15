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

import {
  FileStatus,
  FolderType,
  RoomSearchArea,
  RoomsType,
} from "@docspace/shared/enums";
import { isLockedSharedRoom } from "@docspace/shared/utils";
import { isPrivateRoomsRoute } from "@docspace/shared/utils/common";
import { EMPTY_ARRAY } from "@docspace/shared/constants";

import { removeOptions, removeSeparator } from "SRC_DIR/helpers/filesUtils";
import {
  getAgentRights,
  type TAgentRightsSource,
} from "SRC_DIR/helpers/agentRights";
import { isSkillFile } from "@docspace/shared/utils/skillFile";

/** What the context menu of a skill (a skill file of a skill set) may offer. */
const SKILL_FILE_OPTIONS = new Set([
  "select",
  "edit",
  "edit-skill",
  "preview",
  "view",
  "link-for-room-members",
  "move",
  "move-to",
  "copy-to",
  "download",
  "delete",
]);
import { PluginFileType } from "SRC_DIR/helpers/plugins/enums";
import { isMarkdownFile } from "SRC_DIR/helpers/plugins/markdown";
import type { TMetadataAIItem } from "SRC_DIR/components/panels/MetadataAIPanel/types";
import {
  getMetadataAIOptions,
  METADATA_AI_OPTIONS,
} from "SRC_DIR/components/panels/MetadataAIPanel/utils";

import type { TRoom } from "@docspace/shared/api/rooms/types";

import type { default as FilesStore } from "../FilesStore";

import type { TClientConfigWithPdfViewer, TItem } from "./types";
import { isTooLargeToConvert } from "SRC_DIR/helpers/convertSizeLimit";
import { mayHoldEncryptionKey } from "@docspace/shared/services/encryption/select-user-key";
import {
  getEncryptedFileWithheld,
  getEncryptedOpenRefusal,
  PRIVATE_FOLDER_WITHHELD,
  PRIVATE_ROOM_WITHHELD,
  withheldMenuKeys,
  type TPrivateMenuIntent,
} from "@docspace/shared/services/private-room/private-menu-rules";
import {
  canManagePrivateRoomLinks,
  managesPrivateItemLinks,
} from "@docspace/shared/services/private-room/private-links";

type TPrivateMenuKeys = Partial<Record<TPrivateMenuIntent, readonly string[]>>;

// Spec: private-rooms/file-operations, "Link entries of private items are shown to those who manage links"
const PRIVATE_ITEM_LINK_KEYS = new Set([
  "sharing-settings",
  "copy-shared-link",
  "manage-links",
]);

/** The keys withheld for an entry of a private room, but its links for who manages them. */
const withheldForEntry = (
  keys: string[],
  item: { externalLinksCount?: number; rootFolderType?: FolderType },
  portalAllowsLinks: boolean | undefined,
) =>
  managesPrivateItemLinks(item, portalAllowsLinks)
    ? keys.filter((key) => !PRIVATE_ITEM_LINK_KEYS.has(key))
    : keys;

/** The file menu keys of the intents a private room withholds. */
const PRIVATE_FILE_MENU_KEYS: TPrivateMenuKeys = {
  share: [
    "link-for-room-members",
    "sharing-settings",
    "copy-shared-link",
    "manage-links",
    "copy-general-link",
    "send-by-email",
  ],
  "create-room": ["create-room", "create-room-separator"],
  ai: ["ask-ai", "separator6", "vectorization", "embedding-settings"],
  forms: [
    "make-form",
    "submit-to-gallery",
    "separator-SubmitToGallery",
    "fill-form",
    "filling-status",
    "start-filling",
    "reset-and-start-filling",
    "separate-stop-filling",
    "stop-filling",
  ],
  "docu-sign": ["docu-sign"],
  "custom-filter": ["custom-filter"],
  "spreadsheet-data": ["update-xlsx-data"],
  convert: ["convert"],
  "download-as": ["download-as"],
  favorites: ["mark-as-favorite"],
  rename: ["rename"],
  index: ["edit-index"],
  versions: [
    "show-version-history",
    "finalize-version",
    "version",
    "block-unblock-version",
  ],
  open: ["view", "pdf-view", "preview", "edit", "open-pdf", "edit-pdf"],
  download: ["download"],
};

/** The folder menu keys of the intents a private room withholds. */
const PRIVATE_FOLDER_MENU_KEYS: TPrivateMenuKeys = {
  share: [
    "sharing-settings",
    "copy-shared-link",
    "manage-links",
    "link-for-room-members",
  ],
  "create-room": ["create-room-separator", "create-room"],
  favorites: ["mark-as-favorite", "remove-from-favorites"],
  index: ["edit-index"],
  copy: ["copy-to"],
  duplicate: ["duplicate"],
};

/** The room menu keys of the intents a private room withholds. */
const PRIVATE_ROOM_MENU_KEYS: TPrivateMenuKeys = {
  share: ["link-for-room-members"],
  "external-link": ["external-link"],
  embedding: ["embedding-settings"],
  index: ["edit-index", "export-room-index"],
  "room-template": ["save-as-template"],
  duplicate: ["duplicate-room"],
};

// Everything getFilesContextOptions reads off `this`, passed as live store
// references so the branch logic is a pure function of (item, optionsToRemove,
// deps). The FilesStore method stays a thin facade — reading each store while
// building `deps` and the reads inside this function happen in the same
// reactive context, so MobX reactivity is unchanged. Indexed access types
// keep each dep exactly in sync with the FilesStore field it mirrors.
export type BuildContextOptionsDeps = {
  treeFoldersStore: FilesStore["treeFoldersStore"];
  selectedFolderStore: FilesStore["selectedFolderStore"];
  settingsStore: FilesStore["settingsStore"];
  accessRightsStore: FilesStore["accessRightsStore"];
  publicRoomStore: FilesStore["publicRoomStore"];
  pluginStore: FilesStore["pluginStore"];
  userStore: FilesStore["userStore"];
  filesSettingsStore: FilesStore["filesSettingsStore"];
  dialogsStore: FilesStore["dialogsStore"];
  roomsFilter: FilesStore["roomsFilter"];
  filterType: FilesStore["filterType"];
  filterSearch: FilesStore["filterSearch"];
  filter: FilesStore["filter"];
  isRoomsSectionOff: FilesStore["isRoomsSectionOff"];
};

export const buildContextOptions = (
  item: TItem,
  optionsToRemove: string[] = [],
  deps: BuildContextOptionsDeps,
) => {
  const isFile = !!item.fileExst || item.contentLength;
  const isRoom = !!item.roomType;
  const isTemplate =
    item.rootFolderType === FolderType.RoomTemplates && isRoom;

  // the non-null assertions in this method keep the old
  // unchecked reads of optional item fields (new/fileStatus/security/
  // viewAccessibility) — the original .js relied on them being present
  // (or on JS falsy/NaN semantics) for the item kinds that reach each
  // branch.
  const hasNew =
    item.new! > 0 ||
    (item.fileStatus! & FileStatus.IsNew) === FileStatus.IsNew;
  const canConvert = item.viewAccessibility?.CanConvert;
  const mustConvert = item.viewAccessibility?.MustConvert;
  const isEncrypted = item.encrypted;
  const metadataAIOptions = getMetadataAIOptions(
    item as unknown as TMetadataAIItem,
    {
      isAIEnabled: deps.settingsStore.aiServicesEnabled,
      isAIReady: !!deps.settingsStore.aiConfig?.aiReady,
      isGuest: !!deps.userStore.user?.isVisitor,
      isPublicRoom: deps.publicRoomStore.isPublicRoom,
      extsConvertible: deps.filesSettingsStore.extsConvertible,
    },
  );
  const hiddenMetadataAIOptions = METADATA_AI_OPTIONS.filter(
    (key) => !metadataAIOptions.includes(key),
  );
  const isDocuSign = false; // TODO: need this prop;
  const isEditing = false; // (item.fileStatus & FileStatus.IsEditing) === FileStatus.IsEditing;

  const {
    isRecycleBinFolder,
    isMy,
    isArchiveFolder,
    isRecentFolder,
    isFavoritesFolder,
    isPrivacyFolder,
    isFormRoomRoot,
  } = deps.treeFoldersStore;
  const { security } = deps.selectedFolderStore;

  const { enablePlugins } = deps.settingsStore;

  // Plugins receive only an item id and fetch the content themselves, so they
  // can neither decrypt it nor be trusted with it: nothing from an encrypted
  // room may be offered to them, whether it is a file, a folder or the room.
  const isFormRoomContent =
    isFormRoomRoot || item.parentRoomType === FolderType.FormRoom;

  const arePluginsAllowed =
    enablePlugins &&
    !isEncrypted &&
    !isPrivacyFolder &&
    !item.private &&
    !isFormRoomContent;

  const isThirdPartyFolder =
    item.providerKey && item.id === item.rootFolderId;

  const isMyFolder = isMy(item.rootFolderType!);

  const isRoomsSection =
    item.rootFolderType === FolderType.Rooms ||
    item.rootFolderType === FolderType.Archive;

  const { isDesktopClient } = deps.settingsStore;

  const canRenameItem = item.security?.Rename;

  const canMove = deps.accessRightsStore.canMoveItems({
    ...item,
    ...{ editing: isEditing },
  });

  const canDelete = !isEditing && item.security?.Delete;

  const canCopy = item.security?.Copy;
  const canCopyLink = item.security?.CopyLink;
  const canDuplicate = item.security?.Duplicate;
  const canDownload =
    item.security?.Download || isLockedSharedRoom(item as TRoom);
  const canEmbed = item.security?.Embed;
  const canSetUpCustomFilter = item.security?.CustomFilter;

  if (isFile) {
    const shouldFillForm = item.viewAccessibility!.WebRestrictedEditing;
    const canLockFile = item.security?.Lock;
    const canChangeVersionFileHistory =
      !isEditing && item.security?.EditHistory;

    const canViewVersionFileHistory = item.security?.ReadHistory;
    const canFillForm = item.security?.FillForms;

    const canSubmitToFormGallery = item.security?.SubmitToFormGallery;

    // A Markdown file is edited by the Markdown plugin, never by the
    // document editor: "Edit" is there only while the plugin is enabled.
    const canEditFile = isMarkdownFile(item.fileExst)
      ? !!item.security!.Edit &&
        !isEncrypted &&
        deps.pluginStore.isMarkdownEditorAvailable
      : item.security!.Edit && item.viewAccessibility!.WebEdit;
    const canOpenPlayer =
      item.viewAccessibility!.ImageView || item.viewAccessibility!.MediaView;
    const canViewFile = item.viewAccessibility!.WebView;

    const isOldForm =
      item.fileExst === ".docxf" || item.fileExst === ".oform"; // TODO: Remove after change security options
    const isPdf = item.fileExst === ".pdf";

    const extsCustomFilter =
      deps.filesSettingsStore?.extsWebCustomFilterEditing || EMPTY_ARRAY;
    const extsWebEdited =
      deps.filesSettingsStore?.extsWebEdited || EMPTY_ARRAY;
    const isExtsCustomFilter = extsCustomFilter.includes(item.fileExst!);
    const isExtsWebEdited = extsWebEdited.includes(item.fileExst!);
    const canShowCustomFilter =
      canSetUpCustomFilter && isExtsCustomFilter && isExtsWebEdited;

    const isSharedWithMeFolderSection =
      deps.treeFoldersStore.sharedWithMeFolderId === item.rootFolderId &&
      item.rootFolderType === FolderType.SHARE;

    let fileOptions = [
      // "open",
      "select",
      "fill-form",
      "edit",
      "open-pdf",
      "vectorization",
      "preview",
      "view",
      "pdf-view",
      "make-form",
      "edit-pdf",
      "update-xlsx-data",
      "separator0",
      "ask-ai",
      "analyze-responses",
      "fill-metadata-ai",
      "suggest-metadata-ai",
      "separator6",
      "filling-status",
      "start-filling",
      "reset-and-start-filling",
      "submit-to-gallery",
      "separator-SubmitToGallery",
      "link-for-room-members",
      "sharing-settings",
      "copy-shared-link",
      "manage-links",
      "create-room-separator",
      "create-room",
      "embedding-settings",
      // "external-link",
      // "owner-change",
      // "link-for-portal-users",
      "send-by-email",
      "docu-sign",
      "version", // category
      //   "finalize-version",
      "show-version-history",
      "custom-filter",
      "show-info",
      "block-unblock-version", // need split
      "separator1",

      "open-location",
      "mark-read",
      "mark-as-favorite",
      "remove-from-favorites",
      "download",
      "download-as",
      "convert",
      "move", // category
      "move-to",
      "copy-to",
      "duplicate",
      "restore",
      "edit-skill",
      "rename",
      "edit-index",
      "separator2",
      // "unsubscribe",
      "separator5",
      "delete",
      "remove-from-recent",
      "remove-shared-folder-or-file",
      "copy-general-link",
      "separate-stop-filling",
      "stop-filling",
    ];

    // Both AI entries are server-computed at fetch time, so an already-loaded
    // list keeps stale `true` values after an admin disables AI portal-wide —
    // check the live switch as well. Privacy and encryption rule the chat out
    // whatever the rights say.
    const noAi =
      !deps.settingsStore.aiServicesEnabled ||
      isPrivacyFolder ||
      item.private ||
      isEncrypted;

    // "Analyze responses" is the same chat, opened on the form's answers
    // rather than on the document, so the two are alternatives: where the
    // server offers it, it replaces the plain entry.
    const canAnalyzeResponses = !noAi && Boolean(item?.security?.AnalyzeResponses);
    const canAskAi = !noAi && !canAnalyzeResponses && Boolean(item?.security?.AskAi);

    if (!canAnalyzeResponses) {
      fileOptions = removeOptions(fileOptions, ["analyze-responses"]);
    }

    if (!canAskAi) {
      fileOptions = removeOptions(fileOptions, ["ask-ai"]);
    }

    fileOptions = removeOptions(fileOptions, hiddenMetadataAIOptions);

    // The server refuses external links to files in the AI rooms; the link
    // for room members stays.
    if (item.rootFolderType === FolderType.AiHub) {
      fileOptions = removeOptions(fileOptions, [
        "sharing-settings",
        "copy-shared-link",
        "manage-links",
      ]);
    }

    if (!canAskAi && !canAnalyzeResponses && !metadataAIOptions.length) {
      fileOptions = removeOptions(fileOptions, ["separator6"]);
    }

    if (item.external && item.isLinkExpired) {
      fileOptions = ["select", "separator0", "remove-shared-folder-or-file"];
    }

    if (optionsToRemove.length) {
      fileOptions = removeOptions(fileOptions, optionsToRemove);
    }

    if (!isSharedWithMeFolderSection) {
      fileOptions = removeOptions(fileOptions, [
        "remove-shared-folder-or-file",
      ]);
    }

    if (!item.security?.UpdateXlsx) {
      fileOptions = removeOptions(fileOptions, ["update-xlsx-data"]);
    }

    if (deps.isRoomsSectionOff) {
      fileOptions = removeOptions(fileOptions, [
        "create-room-separator",
        "create-room",
      ]);
    }

    if (deps.publicRoomStore.isPublicRoom) {
      fileOptions = removeOptions(fileOptions, [
        "separator0",
        "sharing-settings",
        "send-by-email",
        "show-info",
        "separator1",
        "create-room-separator",
        "create-room",
        "separator2",
        "remove-from-recent",
        "copy-general-link",
        "mark-as-favorite",
        "remove-from-favorites",
        "copy-to",
        // Both AI entries, because they are alternatives: a form the server
        // lets you analyze offers "analyze-responses" *instead of* "ask-ai",
        // so naming only the latter would leave the chat reachable in the one
        // place it is meant to be absent — and with `separator6` stripped
        // below it, hanging off the previous group.
        "ask-ai",
        "analyze-responses",
        "separator6",
      ]);

      if (!canMove && !canDuplicate) {
        fileOptions = removeOptions(fileOptions, ["move"]);
      }
    }

    if (!item.security?.FillingStatus) {
      fileOptions = removeOptions(fileOptions, ["filling-status"]);
    }

    if (!item.security?.StartFilling) {
      fileOptions = removeOptions(fileOptions, ["start-filling"]);
    }
    if (!item.security?.ResetFilling) {
      fileOptions = removeOptions(fileOptions, ["reset-and-start-filling"]);
    }

    if (!item.security?.StopFilling) {
      fileOptions = removeOptions(fileOptions, [
        "separate-stop-filling",
        "stop-filling",
      ]);
    }

    if (!canShowCustomFilter) {
      fileOptions = removeOptions(fileOptions, ["custom-filter"]);
    }

    if (!canDownload) {
      fileOptions = removeOptions(fileOptions, ["download"]);
    }

    if (
      !isPdf ||
      (shouldFillForm && canFillForm) ||
      isRecycleBinFolder ||
      !item.security?.OpenForm
    ) {
      fileOptions = removeOptions(fileOptions, ["open-pdf"]);
    }

    if (
      !isPdf ||
      !item.security!.EditForm ||
      item.startFilling ||
      !item.isForm
    ) {
      fileOptions = removeOptions(fileOptions, ["edit-pdf"]);
    }

    if (
      !isPdf ||
      !(window.ClientConfig as TClientConfigWithPdfViewer)?.pdfViewer ||
      isRecycleBinFolder
    ) {
      fileOptions = removeOptions(fileOptions, ["pdf-view"]);
    }

    if (!canLockFile) {
      fileOptions = removeOptions(fileOptions, ["block-unblock-version"]);
    }

    if (!canChangeVersionFileHistory) {
      fileOptions = removeOptions(fileOptions, ["finalize-version"]);
    }

    if (!canViewVersionFileHistory) {
      fileOptions = removeOptions(fileOptions, ["show-version-history"]);
    }

    if (!canChangeVersionFileHistory && !canViewVersionFileHistory) {
      fileOptions = removeOptions(fileOptions, ["version"]);
      if (item.rootFolderType === FolderType.Archive) {
        fileOptions = removeOptions(fileOptions, ["separator0"]);
      }
    }

    if (!canRenameItem) {
      fileOptions = removeOptions(fileOptions, ["rename"]);
    }

    // A skill is edited as a skill by those who may edit and rename its file.
    if (
      !isSkillFile(item, deps.selectedFolderStore) ||
      !canRenameItem ||
      !item.security?.Edit
    ) {
      fileOptions = removeOptions(fileOptions, ["edit-skill"]);
    }

    if (canOpenPlayer || !canEditFile) {
      fileOptions = removeOptions(fileOptions, ["edit"]);
    }

    if (!(shouldFillForm && canFillForm) || !item.isForm) {
      fileOptions = removeOptions(fileOptions, ["fill-form"]);
    }

    if (!canDelete) {
      fileOptions = removeOptions(fileOptions, ["delete"]);
    }

    if (!canMove) {
      fileOptions = removeOptions(fileOptions, ["move-to"]);
    }

    // Spec: private-rooms/file-operations, "An encrypted file in Shared with me offers no copy"
    const isLinkEntry =
      isEncrypted && !!deps.treeFoldersStore.isSharedWithMeFolder;

    if ((!canCopy && !isEncrypted) || isLinkEntry) {
      fileOptions = removeOptions(fileOptions, ["copy-to"]);
    }

    // Spec: private-rooms/file-operations, "Duplicate of an encrypted file follows the move right"
    if ((!canDuplicate && !(isEncrypted && canMove)) || isLinkEntry) {
      fileOptions = removeOptions(fileOptions, ["duplicate"]);
    }

    if (
      (!canMove && !canCopy && !canDuplicate && !isEncrypted) ||
      (isLinkEntry && !canMove)
    ) {
      fileOptions = removeOptions(fileOptions, ["move"]);
    }

    if (!(isOldForm && canDuplicate))
      fileOptions = removeOptions(fileOptions, ["make-form"]);

    if (!canSubmitToFormGallery || isOldForm) {
      fileOptions = removeOptions(fileOptions, [
        "submit-to-gallery",
        "separator-SubmitToGallery",
      ]);
    }

    if (item.rootFolderType === FolderType.Archive) {
      fileOptions = removeOptions(fileOptions, [
        "mark-read",
        "mark-as-favorite",
      ]);
    }

    if (!canConvert || isTooLargeToConvert(item)) {
      fileOptions = removeOptions(fileOptions, ["download-as"]);
    }

    if (!mustConvert || isEncrypted) {
      fileOptions = removeOptions(fileOptions, ["convert"]);
    }

    if (!canViewFile || isRecycleBinFolder) {
      fileOptions = removeOptions(fileOptions, ["preview"]);
    }

    if (!canOpenPlayer || isRecycleBinFolder) {
      fileOptions = removeOptions(fileOptions, ["view"]);
    }

    if (!isDocuSign) {
      fileOptions = removeOptions(fileOptions, ["docu-sign"]);
    }

    if (
      isEditing ||
      item.rootFolderType === FolderType.Archive ||
      (isFavoritesFolder && !item?.isFavorite) ||
      isFavoritesFolder ||
      isRecentFolder
    )
      fileOptions = removeOptions(fileOptions, ["separator2"]);

    if (item?.isFavorite) {
      fileOptions = removeOptions(fileOptions, ["mark-as-favorite"]);
    } else {
      fileOptions = removeOptions(fileOptions, ["remove-from-favorites"]);
    }

    if (isFavoritesFolder) {
      fileOptions = removeOptions(fileOptions, ["mark-as-favorite"]);
      fileOptions = removeOptions(fileOptions, ["delete"]);
    }

    if (isRecycleBinFolder) {
      fileOptions = removeOptions(fileOptions, [
        "mark-as-favorite",
        "remove-from-favorites",
      ]);
    }

    if (isEncrypted) {
      const userKeys = deps.userStore?.encryptionKeys;
      fileOptions = removeOptions(
        fileOptions,
        withheldForEntry(
          withheldMenuKeys(
            getEncryptedFileWithheld({
              notOpenable:
                getEncryptedOpenRefusal(
                  item,
                  deps.filesSettingsStore?.extsWebEncrypt,
                ) !== null,
              hasKeys: mayHoldEncryptionKey(userKeys),
            }),
            PRIVATE_FILE_MENU_KEYS,
          ),
          item,
          deps.filesSettingsStore?.privateRoomLinks,
        ),
      );

      fileOptions.push("download-encrypted");
    }

    // if (isFavoritesFolder || isRecentFolder) {
    //   fileOptions = removeOptions(fileOptions, [
    //     //"unsubscribe",
    //   ]);
    // }

    if (!isRecycleBinFolder) {
      fileOptions = removeOptions(fileOptions, ["restore"]);

      if (arePluginsAllowed) {
        if (
          !item.viewAccessibility!.MediaView &&
          !item.viewAccessibility!.ImageView
        ) {
          const pluginFilesKeys = deps.pluginStore.getContextMenuKeysByType(
            PluginFileType.file,
            item.fileExst,
            security,
            item.security,
            item.id,
          );

          pluginFilesKeys &&
            pluginFilesKeys.forEach((key) => fileOptions.push(key));
        }

        if (
          !item.viewAccessibility!.MediaView &&
          item.viewAccessibility!.ImageView
        ) {
          const pluginFilesKeys = deps.pluginStore.getContextMenuKeysByType(
            PluginFileType.image,
            item.fileExst,
            security,
            item.security,
            item.id,
          );

          pluginFilesKeys &&
            pluginFilesKeys.forEach((key) => fileOptions.push(key));
        }

        if (
          item.viewAccessibility!.MediaView &&
          !item.viewAccessibility!.ImageView
        ) {
          const pluginFilesKeys = deps.pluginStore.getContextMenuKeysByType(
            PluginFileType.video,
            item.fileExst,
            security,
            item.security,
            item.id,
          );

          pluginFilesKeys &&
            pluginFilesKeys.forEach((key) => fileOptions.push(key));
        }
      }
    }

    if (!hasNew) {
      fileOptions = removeOptions(fileOptions, ["mark-read"]);
    }

    if (
      !(
        isRecentFolder ||
        isFavoritesFolder ||
        ((isMyFolder || isRoomsSection) &&
          (deps.filterType ||
            deps.filterSearch ||
            deps.filter.hasMetadataFilter()))
      )
    ) {
      fileOptions = removeOptions(fileOptions, ["open-location"]);
    }

    if (isMyFolder || isRecycleBinFolder || !canCopyLink) {
      fileOptions = removeOptions(fileOptions, ["link-for-room-members"]);
    }

    if (deps.publicRoomStore.isPublicRoom || !canEmbed) {
      fileOptions = removeOptions(fileOptions, ["embedding-settings"]);
    }

    // A skill's menu offers only these, each still as its file's rights
    // allow it (the checks above); everything else, plugins' items
    // included, is left out.
    if (isSkillFile(item, deps.selectedFolderStore)) {
      fileOptions = fileOptions.filter(
        (key) => SKILL_FILE_OPTIONS.has(key) || key.startsWith("separator"),
      );
    }

    fileOptions = removeSeparator(fileOptions);

    return fileOptions;
  }
  if (isTemplate) {
    let templateOptions = [
      "select",
      "open",
      "separator0",
      "create-room-from-template",
      "edit-template",
      "access-settings",
      "link-for-room-members",
      "room-info",
      "separator1",
      "download",
      "delete",
    ];

    if (optionsToRemove.length) {
      templateOptions = removeOptions(templateOptions, optionsToRemove);
    }

    return templateOptions;
  }
  if (isRoom) {
    // An agent's actions are answered by its rights helper, as on every
    // other entry point of the agent (ai-agent-access).
    const agentRights =
      item.roomType === RoomsType.AiProjectRoom
        ? getAgentRights(item as TAgentRightsSource, deps.userStore.user?.id)
        : null;

    const canInviteUserInRoom = agentRights
      ? agentRights.share
      : item.private
        ? item.security?.EditRoom
        : item.security?.EditAccess;
    const canRemoveRoom = agentRights
      ? agentRights.delete
      : item.security?.Delete;

    const canArchiveRoom = item.security?.Move;
    const canPinRoom = agentRights ? agentRights.pin : item.security?.Pin;

    const canEditRoom = agentRights
      ? agentRights.edit
      : item.security?.EditRoom;

    const canViewRoomInfo = agentRights
      ? agentRights.info
      : item.security?.Read || isLockedSharedRoom(item as TRoom);
    const canMuteRoom = agentRights
      ? agentRights.mute
      : item.security?.Mute && item.inRoom;

    const canChangeOwner = agentRights
      ? agentRights.changeOwner
      : item.security?.ChangeOwner;

    const isPublicRoomType =
      item.roomType === RoomsType.PublicRoom ||
      item.roomType === RoomsType.FormRoom ||
      item.roomType === RoomsType.CustomRoom;

    let roomOptions = [
      "select",
      "open",
      "separator0",
      "link-for-room-members",
      "separator-metadata-ai",
      "fill-metadata-ai",
      "suggest-metadata-ai",
      "separator6",
      "reconnect-storage",
      "edit-room",
      "invite-users-to-room",
      "external-link",
      "embedding-settings",
      "room-info",
      "rename",
      "create-group",
      "add-to-group",
      "remove-from-group",
      "pin-room",
      "unpin-room",
      "mute-room",
      "unmute-room",
      "edit-index",
      "export-room-index",
      "save-as-template",
      "separator1",
      "duplicate-room",
      "create-knowledge-base",
      "download",
      "download-encrypted",
      "change-room-owner",
      "archive-room",
      "unarchive-room",
      "leave-room",
      "delete",
      "remove-shared-room",
    ];

    if (!item.private) {
      roomOptions = removeOptions(roomOptions, ["download-encrypted"]);
    }

    roomOptions = removeOptions(
      roomOptions,
      metadataAIOptions.length
        ? hiddenMetadataAIOptions
        : [...METADATA_AI_OPTIONS, "separator-metadata-ai", "separator6"],
    );

    if (!item.external) {
      roomOptions = removeOptions(roomOptions, ["remove-shared-room"]);
    }

    if (optionsToRemove.length) {
      roomOptions = removeOptions(roomOptions, optionsToRemove);
    }

    if (isArchiveFolder) {
      roomOptions = removeOptions(roomOptions, [
        "external-link",
        "link-for-room-members",
      ]);
    }

    if (!isPublicRoomType || deps.publicRoomStore.isPublicRoom) {
      roomOptions = removeOptions(roomOptions, ["external-link"]);
    }

    if (item.private) {
      // Spec: private-rooms/room-membership, "No public sharing for private rooms":
      // the external link of the room stays for who manages its links.
      const managesLinks = canManagePrivateRoomLinks(
        item as unknown as TRoom,
        deps.filesSettingsStore?.privateRoomLinks,
      );
      roomOptions = removeOptions(
        roomOptions,
        withheldMenuKeys(
          new Set(
            Array.from(PRIVATE_ROOM_WITHHELD).filter(
              (intent) => intent !== "external-link" || !managesLinks,
            ),
          ),
          PRIVATE_ROOM_MENU_KEYS,
        ),
      );
    }

    if (!canEditRoom) {
      roomOptions = removeOptions(roomOptions, [
        "edit-room",
        "save-as-template",
        "reconnect-storage",
      ]);
    }

    if (!canInviteUserInRoom) {
      roomOptions = removeOptions(roomOptions, ["invite-users-to-room"]);
    }

    if (!canChangeOwner) {
      roomOptions = removeOptions(roomOptions, ["change-room-owner"]);
    }

    if (!canArchiveRoom) {
      roomOptions = removeOptions(roomOptions, [
        "archive-room",
        "unarchive-room",
      ]);
    }

    // A form room is never archived. Neither is an AI room: the server keeps
    // Instructions and Knowledge rooms in their own root, never archives them
    // and makes no template of them, and refuses to move or duplicate an AI
    // project; a delete removes them outright.
    const isAiHubRoom =
      item.roomType === RoomsType.InstructionsRoom ||
      item.roomType === RoomsType.KnowledgeRoom;
    const isAiProject = item.roomType === RoomsType.AiProjectRoom;

    if (item.roomType === RoomsType.FormRoom || isAiHubRoom || isAiProject) {
      roomOptions = removeOptions(roomOptions, ["archive-room"]);
    }

    if (isAiHubRoom || isAiProject) {
      roomOptions = removeOptions(roomOptions, ["save-as-template"]);
    }

    // The agent's menu has no Download and no Edit agent (ai-agent-page,
    // "Actions menu of an agent"): its rooms are managed from its Info
    // panel's Context tab and its chat.
    if (isAiProject) {
      roomOptions = removeOptions(roomOptions, [
        "edit-room",
        "duplicate-room",
        "download",
        "download-encrypted",
      ]);
    }

    // Rename is the agent's own item, for whoever may edit it: a room is
    // renamed in its edit form, which an agent's menu does not offer.
    if (!isAiProject || !canEditRoom) {
      roomOptions = removeOptions(roomOptions, ["rename"]);
    }

    // The agent's owner hands the agent over through change owner before
    // leaving it: no Leave agent is offered to them, nor to an admin who is
    // not in the agent.
    if (agentRights && !agentRights.leave) {
      roomOptions = removeOptions(roomOptions, ["leave-room"]);
    }

    if (!canRemoveRoom) {
      roomOptions = removeOptions(roomOptions, ["delete"]);
    }

    if (!canDuplicate) {
      roomOptions = removeOptions(roomOptions, ["duplicate-room"]);
    }

    // Spec: knowledge-base-from-room, "Where the action is offered": the
    // server decides who may make a knowledge base from the room and reports
    // it as a right of the room. "Rooms that are never a source" are left
    // out whatever that right says.
    if (
      !item.security?.CreateKnowledgeBase ||
      item.private ||
      item.providerKey ||
      isArchiveFolder ||
      item.rootFolderType !== FolderType.Rooms ||
      isAiHubRoom ||
      isAiProject
    ) {
      roomOptions = removeOptions(roomOptions, ["create-knowledge-base"]);
    }

    if (!canDownload) {
      roomOptions = removeOptions(roomOptions, ["download"]);
    }

    if (!item.providerKey) {
      roomOptions = removeOptions(roomOptions, ["reconnect-storage"]);
    }

    if (!canPinRoom) {
      roomOptions = removeOptions(roomOptions, ["unpin-room", "pin-room"]);
    } else {
      item.pinned
        ? (roomOptions = removeOptions(roomOptions, ["pin-room"]))
        : (roomOptions = removeOptions(roomOptions, ["unpin-room"]));
    }

    if (!canMuteRoom) {
      roomOptions = removeOptions(roomOptions, ["unmute-room", "mute-room"]);
    } else {
      item.mute
        ? (roomOptions = removeOptions(roomOptions, ["mute-room"]))
        : (roomOptions = removeOptions(roomOptions, ["unmute-room"]));
    }

    if (deps.publicRoomStore.isPublicRoom || !canEmbed) {
      roomOptions = removeOptions(roomOptions, ["embedding-settings"]);
    }

    if (!canViewRoomInfo) {
      roomOptions = removeOptions(roomOptions, ["room-info"]);
    }

    const { organizeRoomsGrouping } = deps.filesSettingsStore;
    // dialogsStore is attached post-construction in
    // store/index.js; the non-null assertion keeps the old unchecked read.
    const { roomGroups } = deps.dialogsStore!;
    const currentGroupId = deps.roomsFilter?.groupId;
    // Spec: private-rooms/sidebar-section, "Room groups in the section"
    const itemGroupsArea =
      item.roomType === RoomsType.FormRoom
        ? RoomSearchArea.Forms
        : item.private
          ? RoomSearchArea.PrivateRooms
          : RoomSearchArea.Active;
    const sectionGroupsArea = deps.treeFoldersStore.roomGroupsArea;
    // Room groups are kept per Rooms / Forms / Private area; the AI sections
    // have none.
    if (
      !organizeRoomsGrouping ||
      isArchiveFolder ||
      item.rootFolderType === FolderType.Archive ||
      item.rootFolderType === FolderType.AiHub ||
      deps.treeFoldersStore.isAiSectionFolder ||
      itemGroupsArea !== sectionGroupsArea
    ) {
      roomOptions = removeOptions(roomOptions, [
        "create-group",
        "add-to-group",
        "remove-from-group",
      ]);
    } else if (!roomGroups || roomGroups.length === 0) {
      roomOptions = removeOptions(roomOptions, [
        "add-to-group",
        "remove-from-group",
      ]);
    } else if (!currentGroupId) {
      roomOptions = removeOptions(roomOptions, ["remove-from-group"]);
    }

    if (isArchiveFolder || item.rootFolderType === FolderType.Archive) {
      roomOptions = removeOptions(roomOptions, ["archive-room"]);
    } else {
      roomOptions = removeOptions(roomOptions, ["unarchive-room"]);

      if (arePluginsAllowed) {
        const pluginRoomsKeys = deps.pluginStore.getContextMenuKeysByType(
          PluginFileType.room,
          null,
          security,
          item.security,
          item.id,
          item.roomType,
        );

        pluginRoomsKeys &&
          pluginRoomsKeys.forEach((key) => roomOptions.push(key));
      }
    }

    roomOptions = removeSeparator(roomOptions);

    return roomOptions;
  }

  const isSharedWithMeFolderSection =
    deps.treeFoldersStore.sharedWithMeFolderId === item.rootFolderId &&
    item.rootFolderType === FolderType.SHARE;

  let folderOptions = [
    "select",
    "open",
    // "separator0",
    "fill-metadata-ai",
    "suggest-metadata-ai",
    "update-xlsx-data",
    "sharing-settings",
    "copy-shared-link",
    "manage-links",
    "create-room-separator",
    "create-room",
    "link-for-room-members",
    // "owner-change",
    "show-info",
    // "link-for-portal-users",
    "separator1",
    "open-location",
    "mark-as-favorite",
    "remove-from-favorites",
    "download",
    "move", // category
    "move-to",
    "copy-to",
    "duplicate",
    "mark-read",
    "restore",
    "edit-index",
    "rename",
    // "change-thirdparty-info",
    "separator2",
    // "unsubscribe",
    "remove-shared-folder-or-file",
    "delete",
  ];

  folderOptions = removeOptions(folderOptions, hiddenMetadataAIOptions);

  if (item.external && item.isLinkExpired) {
    folderOptions = ["select", "separator0", "remove-shared-folder-or-file"];
  }

  if (!item.security?.UpdateXlsx) {
    folderOptions = removeOptions(folderOptions, ["update-xlsx-data"]);
  }

  if (!isSharedWithMeFolderSection) {
    folderOptions = removeOptions(folderOptions, [
      "remove-shared-folder-or-file",
    ]);
  }

  if (optionsToRemove.length) {
    folderOptions = removeOptions(folderOptions, optionsToRemove);
  }

  if (deps.isRoomsSectionOff) {
    folderOptions = removeOptions(folderOptions, [
      "create-room-separator",
      "create-room",
    ]);
  }

  if (deps.publicRoomStore.isPublicRoom) {
    folderOptions = removeOptions(folderOptions, [
      "show-info",
      "sharing-settings",
      "copy-shared-link",
      "manage-links",
      "create-room-separator",
      "separator1",
      "create-room",
      "mark-as-favorite",
      "remove-from-favorites",
      "copy-to",
    ]);

    if (!canMove && !canDuplicate) {
      folderOptions = removeOptions(folderOptions, ["move"]);
    }
  }

  if (!canDownload) {
    folderOptions = removeOptions(folderOptions, ["download"]);
  }

  if (!canRenameItem) {
    folderOptions = removeOptions(folderOptions, ["rename"]);
  }

  if (!canDelete) {
    folderOptions = removeOptions(folderOptions, ["delete"]);
  }
  if (!canMove) {
    folderOptions = removeOptions(folderOptions, ["move-to"]);
  }

  if (!canCopy) {
    folderOptions = removeOptions(folderOptions, ["copy-to"]);
  }

  if (!canDuplicate) {
    folderOptions = removeOptions(folderOptions, ["duplicate"]);
  }

  if (!canMove && !canCopy && !canDuplicate) {
    folderOptions = removeOptions(folderOptions, ["move"]);
  }

  // if (item.rootFolderType === FolderType.Archive) {
  //   folderOptions = removeOptions(folderOptions, [
  //     "change-thirdparty-info",
  //     "separator2",
  //   ]);
  // }

  if (isPrivacyFolder || item.private) {
    folderOptions = removeOptions(
      folderOptions,
      withheldForEntry(
        withheldMenuKeys(PRIVATE_FOLDER_WITHHELD, PRIVATE_FOLDER_MENU_KEYS),
        item,
        deps.filesSettingsStore?.privateRoomLinks,
      ),
    );

    if (!canMove) {
      folderOptions = removeOptions(folderOptions, ["move", "move-to"]);
    }

    if (canDownload) {
      folderOptions.push("download-encrypted");
    }
  }

  if (isRecycleBinFolder) {
    folderOptions = removeOptions(folderOptions, [
      "open",
      "link-for-room-members",
      // "link-for-portal-users",
      // "sharing-settings",
      "mark-read",
      "separator0",
      "separator1",
      "mark-as-favorite",
      "remove-from-favorites",
    ]);
  } else {
    folderOptions = removeOptions(folderOptions, ["restore"]);

    if (arePluginsAllowed) {
      const pluginFoldersKeys = deps.pluginStore.getContextMenuKeysByType(
        PluginFileType.folder,
        null,
        security,
        item.security,
        item.id,
      );

      pluginFoldersKeys &&
        pluginFoldersKeys.forEach((key) => folderOptions.push(key));
    }
  }

  if (!hasNew) {
    folderOptions = removeOptions(folderOptions, ["mark-read"]);
  }

  if (isThirdPartyFolder && isDesktopClient)
    folderOptions = removeOptions(folderOptions, ["separator2"]);

  // if (!isThirdPartyFolder)
  //   folderOptions = removeOptions(folderOptions, [
  //     "change-thirdparty-info",
  //   ]);

  // if (isThirdPartyItem) {

  //   if (isSharedWithMeFolder) {
  //     folderOptions = removeOptions(folderOptions, [
  //       "change-thirdparty-info",
  //     ]);
  //   } else {
  //     if (isDesktopClient) {
  //       folderOptions = removeOptions(folderOptions, [
  //         "change-thirdparty-info",
  //       ]);
  //     }

  //     folderOptions = removeOptions(folderOptions, ["remove"]);

  //     if (!item) {
  //       //For damaged items
  //       folderOptions = removeOptions(folderOptions, [
  //         "open",
  //         "download",
  //       ]);
  //     }
  //   }
  // } else {
  //   folderOptions = removeOptions(folderOptions, [
  //     "change-thirdparty-info",
  //   ]);
  // }

  if (
    !(
      isRecentFolder ||
      isFavoritesFolder ||
      ((isMyFolder || isRoomsSection) &&
        (deps.filterType ||
          deps.filterSearch ||
          deps.filter.hasMetadataFilter()))
    )
  ) {
    folderOptions = removeOptions(folderOptions, ["open-location"]);
  }

  if (isMyFolder) {
    folderOptions = removeOptions(folderOptions, ["link-for-room-members"]);
  }

  if (item?.isFavorite) {
    folderOptions = removeOptions(folderOptions, ["mark-as-favorite"]);
  } else {
    folderOptions = removeOptions(folderOptions, ["remove-from-favorites"]);
  }

  if (isFavoritesFolder) {
    folderOptions = removeOptions(folderOptions, ["mark-as-favorite"]);
    folderOptions = removeOptions(folderOptions, ["delete"]);
  }

  folderOptions = removeSeparator(folderOptions);

  return folderOptions;
};
