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

import MoveReactSvgUrl from "PUBLIC_DIR/images/icons/16/move.react.svg?url";
import FormFileReactSvgUrl from "PUBLIC_DIR/images/form.file.react.svg?url";
import PinReactSvgUrl from "PUBLIC_DIR/images/pin.react.svg?url";
import UnpinReactSvgUrl from "PUBLIC_DIR/images/unpin.react.svg?url";
import UnmuteReactSvgUrl from "PUBLIC_DIR/images/unmute.react.svg?url";
import MuteReactSvgUrl from "PUBLIC_DIR/images/icons/16/mute.react.svg?url";
import CatalogRoomsReactSvgUrl from "PUBLIC_DIR/images/icons/16/catalog.rooms.react.svg?url";
import ActionsDocumentsReactSvgUrl from "PUBLIC_DIR/images/actions.documents.react.svg?url";
import SpreadsheetReactSvgUrl from "PUBLIC_DIR/images/spreadsheet.react.svg?url";
import ActionsPresentationReactSvgUrl from "PUBLIC_DIR/images/actions.presentation.react.svg?url";
import FormReactSvgUrl from "PUBLIC_DIR/images/access.form.react.svg?url";
import FormBlankReactSvgUrl from "PUBLIC_DIR/images/form.blank.react.svg?url";
import CatalogFolderReactSvgUrl from "PUBLIC_DIR/images/icons/16/catalog.folder.react.svg?url";
import ActionsUploadReactSvgUrl from "PUBLIC_DIR/images/actions.upload.react.svg?url";
import PluginMoreReactSvgUrl from "PUBLIC_DIR/images/plugin.more.react.svg?url";
import TemplateGalleryReactSvgUrl from "PUBLIC_DIR/images/icons/16/catalog.template.react.svg?url";
import AIReactSvgUrl from "PUBLIC_DIR/images/icons/16/AI.svg?url";
import UniverseReactSvgUrl from "PUBLIC_DIR/images/universe.react.svg?url";
import { isMobile, isTablet } from "react-device-detect";
import type { ContextMenuModel } from "@onlyoffice/apps-ui-kit/components/context-menu";
import type { TTranslation } from "@docspace/shared/types";
import type { TOformFile } from "@docspace/shared/api/oforms/types";
import {
  RoomsType,
  FolderType,
  FilterType,
  SearchArea,
} from "@docspace/shared/enums";
import { checkDialogsOpen } from "@docspace/shared/utils/checkDialogsOpen";
import { hasOwnProperty } from "@docspace/shared/utils/object";
import { isFolder } from "@docspace/shared/utils/typeGuards";
import { getAiWorkspaceCreateLabel } from "SRC_DIR/helpers/aiWorkspace";
import { onSuggestOformChanges, onUploadAction } from "./helpers";
import type { TContextItem, TContextOption } from "./helpers";
import type ContextOptionsStore from "../ContextOptionsStore";
import { getNewRoomLabel } from "SRC_DIR/helpers/newRoomLabel";

export const getFormGalleryContextOptionsImpl = (
  self: ContextOptionsStore,
  item: TOformFile | null,
  t: TTranslation,
  navigate?: unknown,
): ContextMenuModel[] => {
  return [
    {
      key: "create",
      label: t("Common:Create"),
      onClick: () => self.onCreateTemplate(navigate),
    },
    {
      key: "template-info",
      label: t("FormGallery:TemplateInfo"),
      onClick: () => item && self.onShowOformTemplateInfo(item),
    },
    {
      key: "separator",
      isSeparator: true,
    },
    {
      key: "suggest-changes",
      label: t("FormGallery:SuggestChanges"),
      onClick: () => onSuggestOformChanges(item),
    },
  ];
};

export const getRoomsRootContextOptionsImpl = (
  self: ContextOptionsStore,
  item: TContextItem,
  t: TTranslation,
): { pinOptions: TContextOption[]; muteOptions: TContextOption[] } => {
  const { id, rootFolderId } = self.selectedFolderStore;
  const isRootRoom = item.isRoom && rootFolderId === id;

  if (!isRootRoom) return { pinOptions: [], muteOptions: [] };

  const pinOptions = [
    {
      id: "option_pin-room",
      key: "pin-room",
      label: t("Common:PinToTop"),
      icon: PinReactSvgUrl,
      onClick: () => self.onClickPin("pin", item.id, t),
      disabled:
        self.publicRoomStore.isPublicRoom ||
        Boolean(item.external && item.isLinkExpired),
    },
    {
      id: "option_unpin-room",
      key: "unpin-room",
      label: t("Common:Unpin"),
      icon: UnpinReactSvgUrl,
      onClick: () => self.onClickPin("unpin", item.id, t),
      disabled:
        self.publicRoomStore.isPublicRoom ||
        Boolean(item.external && item.isLinkExpired),
    },
  ];

  const canMute =
    item.security?.Mute && !self.publicRoomStore.isPublicRoom && item.inRoom;

  const muteOptions = [
    {
      id: "option_unmute-room",
      key: "unmute-room",
      label: t("Common:EnableNotifications"),
      icon: UnmuteReactSvgUrl,
      onClick: () => self.onClickMute("unmute", item, t),
      disabled: !canMute,
    },
    {
      id: "option_mute-room",
      key: "mute-room",
      label: t("Common:DisableNotifications"),
      icon: MuteReactSvgUrl,
      onClick: () => self.onClickMute("mute", item, t),
      disabled: !canMute,
    },
  ];

  return { pinOptions, muteOptions };
};

export const getContextOptionsPlusFormRoomImpl = (
  self: ContextOptionsStore,
  t: TTranslation,
  {
    formActions,
    templateGallery,
    createNewFolder,
  }: {
    formActions: TContextOption[];
    templateGallery: TContextOption[];
    createNewFolder: TContextOption;
  },
) => {
  const uploadReadyPDFFrom: TContextOption = {
    id: "personal_upload-ready-Pdf-from",
    className: "main-button_drop-down_sub",
    icon: ActionsUploadReactSvgUrl,
    label: t("Common:UploadPDFForm"),
    key: "personal_upload-ready-Pdf-from",
    items: [
      {
        id: "personal_upload-from-docspace",
        className: "main-button_drop-down",
        icon: ActionsUploadReactSvgUrl,
        label: t("Common:FromPortal"),
        key: "personal_upload-from-docspace",
        onClick: () => self.onShowFormRoomSelectFileDialog(FilterType.PDFForm),
      },
      {
        id: "personal_upload-from-device",
        className: "main-button_drop-down",
        icon: ActionsUploadReactSvgUrl,
        label: t("Common:FromDevice"),
        key: "personal_upload-from-device",
        onClick: () => onUploadAction("pdf"),
      },
    ],
  };

  return [
    ...formActions,
    createNewFolder,
    ...templateGallery,
    {
      isSeparator: true,
      key: "separator-1",
    },
    uploadReadyPDFFrom,
  ];
};

export const getFolderModelImpl = (
  self: ContextOptionsStore,
  t: TTranslation,
  isSectionMenu?: boolean,
) => {
  const { isLoading } = self.clientLoadingStore;
  const { security, roomType, parentRoomType, isFolder } =
    self.selectedFolderStore;
  const { isPublicRoom } = self.publicRoomStore;

  // Window["DocSpace"]["location"]["state"] is declared as
  // `unknown` in shared types — the cast mirrors the original .js access.
  const stateCanCreate = (
    window?.DocSpace?.location?.state as { canCreate?: boolean } | undefined
  )?.canCreate;
  const isSettingsPage =
    window?.DocSpace?.location.pathname.includes("/settings");

  const currentCanCreate =
    isLoading && hasOwnProperty(window?.DocSpace?.location?.state, "canCreate")
      ? stateCanCreate
      : security?.Create;

  const canCreate = currentCanCreate && !isSettingsPage && !isPublicRoom;

  const someDialogIsOpen = checkDialogsOpen();

  if (!canCreate || (isSectionMenu && (isMobile || someDialogIsOpen)))
    return null;

  const {
    isRoomsFolder,
    isPrivacyFolder,
    isFlowsFolder,
    isFormsFolder,
    isAiHubFolder,
  } = self.treeFoldersStore;
  const { mainButtonItemsList } = self.pluginStore;
  const { enablePlugins, templateGalleryAvailable } = self.settingsStore;
  const isFormRoomType =
    roomType === RoomsType.FormRoom ||
    (parentRoomType === FolderType.FormRoom && isFolder);

  const createNewDoc: TContextOption = {
    id: "personal_new-document",
    key: "new-document",
    label: t("Common:Document"),
    onClick: () => self.onCreate("docx"),
    icon: ActionsDocumentsReactSvgUrl,
  };

  const createNewSpreadsheet = {
    id: "personal_new-spreadsheet",
    key: "new-spreadsheet",
    label: t("Common:Spreadsheet"),
    onClick: () => self.onCreate("xlsx"),
    icon: SpreadsheetReactSvgUrl,
  };

  const createNewPresentation = {
    id: "personal_new-presentation",
    key: "new-presentation",
    label: t("Common:Presentation"),
    onClick: () => self.onCreate("pptx"),
    icon: ActionsPresentationReactSvgUrl,
  };

  // Markdown is created and edited through the Markdown plugin, so it is
  // offered only while the plugin is enabled.
  const createNewMarkdown: TContextOption = {
    id: "personal_new-markdown",
    key: "new-markdown",
    label: t("Common:MarkdownFile"),
    icon: ActionsDocumentsReactSvgUrl,
    onClick: () => self.onCreate("md", t),
  };
  const markdownActions = self.isCreateMarkdownAvailable
    ? [createNewMarkdown]
    : [];

  const createTemplateForm = {
    id: "personal_template_black",
    key: "new-form",
    label: t("Translations:SubNewForm"),
    icon: FormBlankReactSvgUrl,
    onClick: () => self.onCreate("pdf", t),
  };

  const createTemplateNewFormFile = {
    id: "personal_template_new-form-file",
    key: "new-form-file",
    label: t("Translations:SubNewFormFile"),
    icon: FormFileReactSvgUrl,
    onClick: () => self.onCreateFormFromFile(t),
    disabled: isPrivacyFolder,
  };

  // const createTemplateSelectFormFile = {
  //   id: "personal_template_new-form-file",
  //   key: "new-form-file",
  //   label: t("Translations:SubNewFormFile"),
  //   icon: FormFileReactSvgUrl,
  //   onClick: () => self.onCreateFormFromFile(t),
  //   disabled: isPrivacyFolder,
  // };

  const createNewFolder: TContextOption = {
    id: "personal_new-folder",
    key: "new-folder",
    label: t("Common:Folder"),
    onClick: () => self.onCreate(),
    icon: CatalogFolderReactSvgUrl,
  };

  const uploadFiles = {
    key: "upload-files",
    label: t("Common:UploadFiles"),
    onClick: () => onUploadAction("file"),
    icon: ActionsUploadReactSvgUrl,
  };

  const uploadFolder = {
    key: "upload-folder",
    label: t("Common:UploadFolder"),
    onClick: () => onUploadAction("folder"),
    icon: ActionsUploadReactSvgUrl,
  };

  const templateGallery: TContextOption[] = templateGalleryAvailable
    ? [
        { key: "separator-template-gallery", isSeparator: true },
        {
          key: "template-gallery",
          label: t("Common:TemplateGallery"),
          onClick: () => self.onShowTemplateGallery(),
          icon: TemplateGalleryReactSvgUrl,
        },
      ]
    : [];

  const formActions = [
    {
      id: "personal_form-template",
      icon: FormReactSvgUrl,
      label: t("Translations:NewForm"),
      key: "new-form-base",
      items: [createTemplateForm, createTemplateNewFormFile],
    },
  ];

  if (isFormRoomType) {
    return self.getContextOptionsPlusFormRoom(t, {
      formActions,
      templateGallery,
      createNewFolder,
    });
  }

  // Instructions and Knowledge rooms are flat and hold one kind of file: no
  // folders and no folder upload. An Instructions room takes Markdown
  // skills: uploaded, or created with their frontmatter while the Markdown
  // plugin is enabled (the server refuses a skill without it); a Knowledge
  // room uploads files to index, never edited, and adds public websites;
  // neither while vectorization is off.
  if (
    roomType === RoomsType.InstructionsRoom ||
    roomType === RoomsType.KnowledgeRoom
  ) {
    const vectorizationEnabled =
      self.settingsStore.aiConfig?.vectorizationEnabled !== false;
    // Both take files from the workspace (copied in, filtered to what the
    // room holds) or from the device, in the order the empty view offers.
    const uploadFromStorage: TContextOption = {
      id: "personal_upload-from-storage",
      key: "upload-from-storage",
      label: t("EmptyView:UploadFromPortalTitle"),
      icon: MoveReactSvgUrl,
      onClick: () => self.onShowKnowledgeRoomSelectFileDialog(),
    };
    const uploadFromDevice: TContextOption = {
      id: "personal_upload-from-device",
      key: "upload-from-device",
      label: t("EmptyView:UploadDeviceOptionTitle"),
      icon: ActionsUploadReactSvgUrl,
      onClick: () => onUploadAction("file"),
    };
    // A knowledge base also takes public websites: an address the AI chats
    // that use the base can open. It comes first, as the mockup has it.
    const addPublicWebsite: TContextOption = {
      id: "personal_add-public-website",
      key: "add-public-website",
      label: t("Common:AddPublicWebsite"),
      icon: UniverseReactSvgUrl,
      onClick: () => self.onShowAddKnowledgeWebsiteDialog(),
    };
    // An Instructions room can also have a skill written for it: the AI
    // chat opens to talk the skill through and saves it into the room.
    const createSkillWithAI: TContextOption = {
      id: "personal_create-skill-with-ai",
      key: "create-skill-with-ai",
      label: t("Common:CreateSkillWithAI"),
      icon: AIReactSvgUrl,
      onClick: () => self.onCreateSkillWithAI(),
    };
    // A new skill is created from the skill template by the AI service,
    // whether or not the Markdown plugin is there to open it. Writing one
    // with AI comes first, then the form, then the uploads, as in the
    // empty view.
    const createSkillOptions: TContextOption[] = [
      ...(self.isCreateSkillWithAIAvailable ? [createSkillWithAI] : []),
      ...(self.isCreateSkillAvailable
        ? [{ ...createNewMarkdown, label: t("Common:CreateSkill") }]
        : []),
    ];
    const skillSetOptions: TContextOption[] =
      createSkillOptions.length > 0
        ? [
            ...createSkillOptions,
            { key: "separator", isSeparator: true },
            uploadFromStorage,
            uploadFromDevice,
          ]
        : [uploadFromStorage, uploadFromDevice];
    const sourceRoomOptions: TContextOption[] =
      roomType === RoomsType.KnowledgeRoom
        ? vectorizationEnabled
          ? [addPublicWebsite, uploadFromStorage, uploadFromDevice]
          : []
        : skillSetOptions;

    return sourceRoomOptions.length > 0 ? sourceRoomOptions : null;
  }

  const showUploadFolder = !(isMobile || isTablet);

  const canCreateEncrypted = self.uploadDataStore.shouldEncryptCurrentUpload();

  const createNewPdfForm: TContextOption = {
    id: "personal_new-pdf-form",
    key: "new-pdf-form",
    label: t("Translations:NewForm"),
    icon: FormReactSvgUrl,
    onClick: () => self.onCreate("pdf", t),
  };

  const privateFolderActions = [
    ...(canCreateEncrypted
      ? [
          createNewDoc,
          createNewSpreadsheet,
          createNewPresentation,
          createNewPdfForm,
        ]
      : []),
    createNewFolder,
    { key: "separator", isSeparator: true },
    uploadFiles,
  ];

  const options: TContextOption[] = isFormsFolder
      ? [
          {
            key: "create-form-set",
            label: t("Common:CreateFormSet"),
            onClick: self.onCreateRoom,
            icon: CatalogRoomsReactSvgUrl,
          },
          {
            key: "template-gallery",
            // The Forms root has no folder to hold a form, so the picked
            // template creates a form space around it -- same flow as the
            // Forms quick-action tile.
            label: t("Common:TemplateGallery"),
            onClick: () => self.onShowTemplateGallery(true),
            icon: TemplateGalleryReactSvgUrl,
          },
        ]
      : isRoomsFolder || isAiHubFolder
        ? // Nothing is created in "AI rooms" until AI is set up on the portal.
          isFlowsFolder || (isAiHubFolder && self.settingsStore.aiReady === false)
          ? []
          : [
              {
                key: "new-room",
                // An AI Chat list creates what it holds: an agent, a skill
                // set or a knowledge base.
                label: isAiHubFolder
                  ? getAiWorkspaceCreateLabel(t, window.location.search)
                  : getNewRoomLabel(t),
                onClick: self.onCreateRoom,
                icon: CatalogRoomsReactSvgUrl,
              },
            ]
        : isPrivacyFolder
          ? privateFolderActions
          : [
              createNewDoc,
              createNewSpreadsheet,
              createNewPresentation,
              ...formActions,
              ...markdownActions,
              createNewFolder,
              ...templateGallery,
              { key: "separator", isSeparator: true },
              uploadFiles,
              ...(showUploadFolder ? [uploadFolder] : []),
            ];
  if (
    mainButtonItemsList &&
    enablePlugins &&
    !isRoomsFolder &&
    !isFormsFolder &&
    !isAiHubFolder &&
    !isPrivacyFolder
  ) {
    const pluginItems: TContextOption[] = [];

    mainButtonItemsList.forEach((option) => {
      // identical to the original `{ key, ...value }` spread
      // (value.key wins) — Object.assign avoids TS2783 on the literal.
      pluginItems.push(
        Object.assign({ key: option.key }, option.value) as TContextOption,
      );
    });

    // right after "Folder", wherever the file types before it end
    options.splice(options.indexOf(createNewFolder) + 1, 0, {
      id: "actions_more-plugins",
      className: "main-button_drop-down",
      icon: PluginMoreReactSvgUrl,
      label: t("Common:More"),
      disabled: false,
      key: "more-plugins",
      items: pluginItems,
    });
  }

  return options;
};

