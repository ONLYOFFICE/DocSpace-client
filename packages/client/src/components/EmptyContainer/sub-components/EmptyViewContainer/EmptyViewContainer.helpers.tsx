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

import React, { type JSX } from "react";
import { P, match } from "ts-pattern";
import { isMobile } from "react-device-detect";

import {
  EmployeeType,
  FilesSelectorFilterTypes,
  FilterType,
  FolderType,
  RoomsType,
  ShareAccessRights,
} from "@docspace/shared/enums";

import CreateNewFormIcon from "PUBLIC_DIR/images/emptyview/create.new.form.svg";
import CreatePDFFormIcon from "PUBLIC_DIR/images/emptyview/create.pdf.form.svg";
import CreateNewSpreadsheetIcon from "PUBLIC_DIR/images/emptyview/create.new.spreadsheet.svg";
import CreateNewPresentation from "PUBLIC_DIR/images/emptyview/create.new.presentation.svg";
import CreateRoom from "PUBLIC_DIR/images/emptyview/create.room.svg";
import CreateFromTemplateIcon from "PUBLIC_DIR/images/emptyview/create.from.template.svg";
import CreateFromGalleryIcon from "PUBLIC_DIR/images/emptyview/create.from.gallery.svg";
import DefaultFolderUserDark from "PUBLIC_DIR/images/emptyview/empty.default.folder.user.dark.svg";
import DefaultFolderUserLight from "PUBLIC_DIR/images/emptyview/empty.default.folder.user.light.svg";
import InviteUserFormIcon from "PUBLIC_DIR/images/emptyview/invite.user.svg";
import UploadDevicePDFFormIcon from "PUBLIC_DIR/images/emptyview/upload.device.pdf.form.svg";
import PersonIcon from "PUBLIC_DIR/images/icons/12/person.svg";
import FolderIcon from "PUBLIC_DIR/images/icons/12/folder.svg";
import FormBlankIcon from "PUBLIC_DIR/images/form.blank.react.svg?url";
import CreateChatIcon from "PUBLIC_DIR/images/emptyview/create.chat.svg";
import CreateAiAgentIcon from "PUBLIC_DIR/images/emptyview/create.ai-agent.svg";
import SharedIcon from "PUBLIC_DIR/images/emptyview/share-view.svg";

import DocumentsReactSvgUrl from "PUBLIC_DIR/images/actions.documents.react.svg?url";
import SpreadsheetReactSvgUrl from "PUBLIC_DIR/images/spreadsheet.react.svg?url";
import PresentationReactSvgUrl from "PUBLIC_DIR/images/actions.presentation.react.svg?url";
import FormReactSvgUrl from "PUBLIC_DIR/images/access.form.react.svg?url";
import FolderReactSvgUrl from "PUBLIC_DIR/images/icons/16/catalog.folder.react.svg?url";

import type { Nullable, TTranslation } from "@docspace/shared/types";
import type { TRoomSecurity } from "@docspace/shared/api/rooms/types";
import type { TFolderSecurity } from "@docspace/shared/api/files/types";

import type {
  EmptyViewItemType,
  EmptyViewOptionsType,
} from "@docspace/shared/components/empty-view";
import type { AccessType, OptionActions } from "./EmptyViewContainer.types";
import { DefaultFolderType } from "./EmptyViewContainer.constants";
import {
  getFolderDescription,
  getFolderIcon,
  getFolderTitle,
  getRoomDescription,
  getRoomIcon,
  getRoomTitle,
  getRootDescription,
  getRootIcon,
  getRootTitle,
  helperOptions,
  isAdmin,
  isUser,
} from "./EmptyViewContainer.utils";
import { getBrandName } from "@docspace/shared/constants/brands";

export const getDescription = (
  type: RoomsType,
  t: TTranslation,
  access: AccessType,
  isFolder: boolean,
  folderType: Nullable<FolderType>,
  parentRoomType: Nullable<FolderType>,
  isArchiveFolderRoot: boolean,
  isRootEmptyPage: boolean,
  rootFolderType: Nullable<FolderType>,
  isPublicRoom: boolean,
  security: Nullable<
    TFolderSecurity | TRoomSecurity | Partial<TFolderSecurity & TRoomSecurity>
  >,
  isFormsScope: boolean = false,
  filterFolderType: Nullable<number[]> = null,
  isPrivateScope: boolean = false,
): React.ReactNode => {
  const isNotAdmin = isUser(access);

  if (isRootEmptyPage)
    return getRootDescription(
      t,
      access,
      rootFolderType,
      isPublicRoom,
      security,
      isFormsScope,
      filterFolderType,
      isPrivateScope,
    );

  if (isFolder)
    return getFolderDescription(
      t,
      access,
      isNotAdmin,
      isArchiveFolderRoot,
      folderType,
      parentRoomType,
    );

  return getRoomDescription(t, isNotAdmin, isArchiveFolderRoot, type);
};

export const getTitle = (
  type: RoomsType,
  t: TTranslation,
  access: AccessType,
  isFolder: boolean,
  folderType: Nullable<FolderType>,
  parentRoomType: Nullable<FolderType>,
  isArchiveFolderRoot: boolean,
  isRootEmptyPage: boolean,
  rootFolderType: Nullable<FolderType>,
  isFormsScope: boolean = false,
  isPublicRoom: boolean = false,
  isPrivateScope: boolean = false,
): string => {
  const isNotAdmin = isUser(access);

  if (isRootEmptyPage && isPublicRoom) return t("Common:EmptyScreenFolder");

  if (isRootEmptyPage)
    return getRootTitle(
      t,
      access,
      rootFolderType,
      isFormsScope,
      isPrivateScope,
    );

  if (isFolder)
    return getFolderTitle(
      t,
      isNotAdmin,
      isArchiveFolderRoot,
      access,
      folderType,
      parentRoomType,
    );

  return getRoomTitle(t, type, access, isNotAdmin, isArchiveFolderRoot);
};

export const getIcon = (
  type: RoomsType,
  isBaseTheme: boolean,
  access: AccessType,
  isFolder: boolean,
  folderType: Nullable<FolderType>,
  parentRoomType: Nullable<FolderType>,
  isRootEmptyPage: boolean,
  rootFolderType: Nullable<FolderType>,
  isPublicRoom: boolean = false,
  isPrivateScope: boolean = false,
): JSX.Element => {
  if (isRootEmptyPage && isPublicRoom)
    return isBaseTheme ? <DefaultFolderUserLight /> : <DefaultFolderUserDark />;

  if (isRootEmptyPage)
    return getRootIcon(rootFolderType, access, isBaseTheme, isPrivateScope);

  return isFolder
    ? getFolderIcon(parentRoomType, isBaseTheme, access, folderType)
    : getRoomIcon(type, isBaseTheme, access)!;
};

export const getOptions = (
  type: RoomsType,
  security: Nullable<
    TFolderSecurity | TRoomSecurity | Partial<TFolderSecurity & TRoomSecurity>
  >,
  t: TTranslation,
  access: AccessType,
  isFolder: boolean,
  folderType: Nullable<FolderType>,
  parentRoomType: Nullable<FolderType>,
  isArchiveFolderRoot: boolean,
  isRootEmptyPage: boolean,
  rootFolderType: Nullable<FolderType>,
  actions: OptionActions,
  logoText: string,
  isVisitor: boolean = true,
  isFrame: boolean = false,
  trashSection: "personal" | "rooms" | "forms" = "personal",
  isAiChatAvailable: boolean = false,
  isTemplateGalleryAvailable: boolean = false,
  isCreateSkillWithAIAvailable: boolean = true,
  isPrivateScope: boolean = false,
  isCreateMarkdownAvailable: boolean = false,
  isCreateSkillAvailable: boolean = false,
): EmptyViewOptionsType => {
  const isFormFiller = access === ShareAccessRights.FormFilling;
  const isCollaborator = access === ShareAccessRights.Collaborator;
  const isTemplateFolder = rootFolderType === FolderType.RoomTemplates;
  const isNotAdmin = isUser(access);

  const {
    createInviteOption,
    createTemplateAccessOption,
    // createCreateFileOption,
    createUploadFromDocSpace,
    createUploadFromDeviceOption,
  } = helperOptions(actions, security, isFrame);

  const templateAccess = createTemplateAccessOption(
    t("EmptyView:ManageAccess"),
    t("EmptyView:TemplateAccessDescription"),
  );

  const uploadPDFFromDocSpace = createUploadFromDocSpace(
    t("EmptyView:UploadFromPortalTitle"),
    t("EmptyView:UploadPDFFormOptionDescription"),
    FilterType.PDFForm,
  );

  const uploadAllFromDocSpace = createUploadFromDocSpace(
    t("EmptyView:UploadFromPortalTitle"),
    t("EmptyView:SectionsUploadDescription", {
      sectionNameFirst: t("Common:Files"),
      sectionNameSecond: t("Common:Rooms"),
    }),
    // TODO: need fix selector
    FilesSelectorFilterTypes.ALL,
  );

  const uploadFromDevicePDF = createUploadFromDeviceOption(
    t("EmptyView:UploadDeviceOptionTitle"),
    t("EmptyView:UploadDevicePDFFormOptionDescription"),
    "pdf",
  );

  const inviteUserOption = createInviteOption(
    t("Common:InviteContacts"),
    t("EmptyView:InviteUsersOptionDescription"),
  );

  const inviteUser = isTemplateFolder ? templateAccess : inviteUserOption;

  const shareFillingRoom = {
    title: t("EmptyView:ShareOptionTitle"),
    description: t("EmptyView:ShareOptionDescription"),
    icon: <SharedIcon />,
    key: "share-room",
    onClick: actions.createAndCopySharedLink,
    disabled: !security?.EditAccess || isFrame,
  };

  const sharePublicRoom = {
    title: t("EmptyView:SharePublicRoomOptionTitle"),
    description: t("EmptyView:SharePublicRoomOptionDescription"),
    icon: <SharedIcon />,
    key: "share-public-room",
    onClick: actions.createAndCopySharedLink,
    disabled: isFrame,
  };

  const createDoc = {
    title: t("EmptyView:CreateDocument"),
    description: t("EmptyView:CreateDocumentDescription"),
    icon: <CreateNewFormIcon />,
    key: "create-doc-option",
    onClick: () => actions.onCreate("docx"),
    disabled: !security?.Create,
  };
  const createSpreadsheet = {
    title: t("EmptyView:CreateSpreadsheet"),
    description: t("EmptyView:CreateSpreadsheetDescription"),
    icon: <CreateNewSpreadsheetIcon />,
    key: "create-spreadsheet-option",
    onClick: () => actions.onCreate("xlsx"),
    disabled: !security?.Create,
  };
  const createPresentation = {
    title: t("EmptyView:CreatePresentation"),
    description: t("EmptyView:CreatePresentationDescription"),
    icon: <CreateNewPresentation />,
    key: "create-presentation-option",
    onClick: () => actions.onCreate("pptx"),
    disabled: !security?.Create,
  };

  const createForm = {
    title: t("EmptyView:CreateForm"),
    description: t("EmptyView:CreateFormDescription"),
    icon: <CreatePDFFormIcon />,
    key: "create-form-option",
    onClick: () => actions.onCreate("pdf", undefined, t),
    disabled: !security?.Create,
  };

  const createRoom = {
    title: t("EmptyView:CreateRoomTitleOption"),
    description: t("EmptyView:CreateRoomDescriotionOption"),
    icon: <CreateRoom />,
    key: "create-room",
    onClick: actions.onCreateRoom,
    disabled: false,
  };

  const createFormSpace = {
    title: t("EmptyView:CreateFormSpaceTitleOption"),
    description: t("EmptyView:CreateFormSpaceDescriptionOption"),
    icon: <CreateRoom />,
    key: "create-form-space",
    onClick: actions.onCreateRoom,
    disabled: false,
  };

  // The same two ways in as the Forms quick actions, so a form space can still
  // be started from a template when those tiles are turned off.
  const createFormSpaceFromTemplate = {
    title: t("Common:FromTemplate"),
    description: t("Common:SetTemplateDescription"),
    icon: <CreateFromTemplateIcon />,
    key: "create-form-space-from-template",
    onClick: actions.onCreateRoomFromTemplate,
    disabled: false,
  };

  const createFormSpaceFromGallery = {
    title: t("Common:FromTemplateGallery"),
    description: t("Common:FromTemplateGalleryDescription"),
    icon: <CreateFromGalleryIcon />,
    key: "create-form-space-from-gallery",
    onClick: actions.onOpenTemplateGallery,
    disabled: false,
  };

  const templateGalleryOption = isTemplateGalleryAvailable
    ? [createFormSpaceFromGallery]
    : [];

  const createFormFromGallery = {
    title: t("Common:FromTemplateGallery"),
    description: t("EmptyView:FormFromGalleryOptionDescription"),
    icon: <CreateFromGalleryIcon />,
    key: "create-form-from-gallery",
    onClick: actions.onOpenFormGallery,
    disabled: !security?.Create,
  };

  const formGalleryOption = isTemplateGalleryAvailable
    ? [createFormFromGallery]
    : [];

  // Opens the AI chat panel — the same action the quick-action tiles and the
  // dashboard use. Only offered where the chat is actually reachable
  // (`isAiChatAvailable` already covers guests and portals without AI).
  const openAiChat = {
    title: t("Common:AIChat"),
    description: t("EmptyView:AIChatOptionDescription"),
    icon: <CreateChatIcon />,
    key: "open-ai-chat",
    onClick: actions.onOpenAiChat,
    disabled: false,
  };

  const aiChatOption = isAiChatAvailable ? [openAiChat] : [];

  const inviteRootRoom = {
    title: t("EmptyView:InviteNewUsers"),
    description: t("EmptyView:InviteRootRoomDescription"),
    icon: <InviteUserFormIcon />,
    key: "invite-root-room",
    onClick: () => actions.inviteRootUser(EmployeeType.User),
    disabled: false,
  };

  // const goToServices = {
  //   type: "button",
  //   title: t("Common:GoToSettings"),
  //   key: "go-to-services",
  //   onClick: actions.onGoToServices,
  // } as const;

  // const aiBenefits = {
  //   type: "button",
  //   title: t("Common:Benefits"),
  //   key: "ai-benefits",
  //   primary: false,
  //   onClick: actions.onShowAIBenefits,
  // } as const;

  const uploadFromDeviceAnyFile = isMobile
    ? createUploadFromDeviceOption(
        t("EmptyView:UploadDeviceOptionTitle"),
        t("EmptyView:UploadDeviceOptionDescription"),
        "file",
      )
    : {
        title: t("EmptyView:UploadDeviceOptionTitle"),
        description: t("EmptyView:UploadDeviceOptionDescription"),
        icon: <UploadDevicePDFFormIcon />,
        key: "uploads",
        disabled: !security?.Create,
        model: [
          {
            key: "upload-files",
            label: t("Common:Files"),
            icon: FormBlankIcon,
            onClick: () => actions.onUploadAction("file"),
          },
          {
            key: "upload-folder",
            label: t("Common:Folder"),
            icon: FolderReactSvgUrl,
            onClick: () => actions.onUploadAction("folder"),
          },
        ],
      };

  // The flat AI source rooms: an Instructions room holds Markdown skills,
  // a Knowledge room holds files to index. Neither takes a folder.
  // A skill is uploaded, written by AI, or created from the skill template
  // by the AI service: the server refuses a Markdown file without its
  // name / description.
  const createMarkdown: EmptyViewItemType = {
    title: t("Common:CreateSkill"),
    description: t("EmptyView:SkillSetMarkdownOnlyDescription"),
    icon: <CreateNewFormIcon />,
    key: "create-markdown",
    disabled: !security?.Create,
    onClick: () => actions.onCreate("md"),
  };

  const uploadMarkdownFromDevice = createUploadFromDeviceOption(
    t("EmptyView:UploadDeviceOptionTitle"),
    t("EmptyView:SkillSetMarkdownOnlyDescription"),
    "file",
  );

  // A knowledge base takes the formats vectorization reads, not any file.
  const uploadKnowledgeFromDevice = createUploadFromDeviceOption(
    t("EmptyView:UploadDeviceOptionTitle"),
    t("EmptyView:KnowledgeBaseUploadDeviceDescription"),
    "file",
  );

  // The members of a skill set or a knowledge base use it; they do not
  // "work together in the room".
  const inviteToSkillSet = createInviteOption(
    t("Common:InviteContacts"),
    t("EmptyView:SkillSetInviteDescription"),
  );
  const inviteToKnowledgeBase = createInviteOption(
    t("Common:InviteContacts"),
    t("EmptyView:KnowledgeBaseInviteDescription"),
  );

  // The workspace picker of a Knowledge or Instructions room copies several
  // files at once and lists only what the room holds: the formats
  // vectorization reads, or Markdown.
  const uploadKnowledgeFromStorage: EmptyViewItemType = {
    ...uploadAllFromDocSpace,
    description: t("EmptyView:KnowledgeBaseUploadStorageDescription"),
    key: "upload-knowledge-from-storage",
    onClick: () => actions.uploadFromDocspaceKnowledgeRoom(),
  };

  // A knowledge base also takes public websites: an address the AI chats
  // that use the base can open.
  const addKnowledgeWebsite: EmptyViewItemType = {
    title: t("Common:AddPublicWebsite"),
    description: t("EmptyView:KnowledgeBaseAddWebsiteDescription"),
    icon: <SharedIcon />,
    key: "add-knowledge-website",
    disabled: !security?.CreateWebsite,
    onClick: () => actions.addKnowledgeWebsite(),
  };

  const uploadMarkdownFromStorage: EmptyViewItemType = {
    ...uploadKnowledgeFromStorage,
    description: t("EmptyView:SkillSetUploadStorageDescription"),
    key: "upload-markdown-from-storage",
  };

  const createSkillWithAI: EmptyViewItemType = {
    title: t("Common:CreateSkillWithAI"),
    description: t("Common:CreateSkillWithAIDescription"),
    icon: <CreateAiAgentIcon />,
    key: "create-skill-with-ai",
    onClick: actions.createSkillWithAI,
    disabled: false,
  };

  const migrationData = {
    title: t("EmptyView:MigrationDataTitle"),
    description: t("EmptyView:MigrationDataDescription", {
      productName: getBrandName("ProductName"),
      organizationName: logoText,
    }),
    icon: <InviteUserFormIcon />,
    key: "migration-data",
    onClick: () => actions.navigate("/portal-settings/data-import"),
    disabled: false,
  };

  const createFile: EmptyViewItemType = {
    title: t("EmptyView:CreateNewFileTitle"),
    description: t("EmptyView:CreateNewFileDescription"),
    icon: <CreateNewFormIcon />,
    key: "create-form-form",
    disabled: !security?.Create,
    model: [
      {
        key: "create-Document",
        label: t("Common:Document"),
        icon: DocumentsReactSvgUrl,
        onClick: () => actions.onCreate("docx"),
      },
      {
        key: "create-spreadsheet",
        label: t("Common:Spreadsheet"),
        icon: SpreadsheetReactSvgUrl,
        onClick: () => actions.onCreate("xlsx"),
      },
      {
        key: "create-presentation",
        label: t("Common:Presentation"),
        icon: PresentationReactSvgUrl,
        onClick: () => actions.onCreate("pptx"),
      },
      {
        key: "create-pdf-form",
        label: t("Translations:NewForm"),
        icon: FormReactSvgUrl,
        onClick: () => actions.onCreate("pdf"),
      },
      ...(isCreateMarkdownAvailable
        ? [
            {
              key: "create-markdown",
              label: t("Common:MarkdownFile"),
              icon: DocumentsReactSvgUrl,
              onClick: () => actions.onCreate("md"),
            },
          ]
        : []),
      { isSeparator: true, key: "separator" },
      {
        key: "create-folder",
        label: t("Common:Folder"),
        icon: FolderReactSvgUrl,
        onClick: () => actions.onCreate(undefined),
      },
    ],
  };

  if (isRootEmptyPage) {
    return match([rootFolderType, access, isVisitor])
      .returnType<EmptyViewOptionsType>()
      // Spec: private-rooms/sidebar-section, "Section empty state"
      .with([FolderType.Rooms, P.when(() => isPrivateScope), P._], () =>
        access === ShareAccessRights.None
          ? [
              {
                ...createRoom,
                title: t("Common:CreatePrivateRoom"),
                description: t("Common:PrivateRoomDescription"),
              },
            ]
          : [],
      )
      .with([FolderType.Rooms, ShareAccessRights.None, P._], () => [
        createRoom,
        inviteRootRoom,
        migrationData,
        ...aiChatOption,
      ])
      .with([FolderType.Forms, P._, true], () => [])
      .with([FolderType.Forms, P.when(isUser), P._], () => [])
      .with([FolderType.Forms, P._, P._], () => [
        createFormSpace,
        createFormSpaceFromTemplate,
        ...templateGalleryOption,
        ...aiChatOption,
      ])
      .with([FolderType.USER, ShareAccessRights.None, P._], () => [
        createDoc,
        createSpreadsheet,
        createPresentation,
        createForm,
        ...aiChatOption,
      ])
      .with([FolderType.Archive, ShareAccessRights.None, P._], () => [
        {
          ...(isPrivateScope ? actions.onGoToPrivate() : actions.onGoToShared()),
          icon: <FolderIcon />,
          description: isPrivateScope
            ? t("Common:GoToSection", { sectionName: t("Common:Private") })
            : t("Common:GoToMyRooms"),
          key: "empty-view-goto-shared",
        },
      ])
      .with([FolderType.TRASH, P._, P.when((item) => !item)], () => {
        const trashOrigin = {
          rooms: {
            link: actions.onGoToShared(),
            icon: <FolderIcon />,
            sectionName: t("Common:Rooms"),
          },
          forms: {
            link: actions.onGoToForms(),
            icon: <FolderIcon />,
            sectionName: t("Common:Forms"),
          },
          personal: {
            link: actions.onGoToPersonal(),
            icon: <PersonIcon />,
            sectionName: t("Common:Files"),
          },
        }[trashSection];

        return [
          {
            ...trashOrigin.link,
            icon: trashOrigin.icon,
            description: t("Common:GoToSection", {
              sectionName: trashOrigin.sectionName,
            }),
            key: "empty-view-trash-goto-origin",
          },
        ];
      })
      .otherwise(() => []);
  }

  if (isArchiveFolderRoot) return [];

  if (isFolder) {
    return match([parentRoomType, folderType, access])
      .with(
        [
          P._,
          P.union(
            FolderType.Done,
            FolderType.InProgress,
            FolderType.SubFolderDone,
            FolderType.SubFolderInProgress,
          ),
          P._,
        ],
        () => [],
      )
      .with([FolderType.FormRoom, DefaultFolderType, P.when(isAdmin)], () => [
        uploadPDFFromDocSpace,
        uploadFromDevicePDF,
        ...formGalleryOption,
      ])
      .with([P._, DefaultFolderType, P.when(isAdmin)], () => [
        createDoc,
        createSpreadsheet,
        createPresentation,
        createForm,
      ])
      .otherwise(() => []);
  }

  switch (type) {
    case RoomsType.FormRoom:
      if (isFormFiller) return [];

      if (isTemplateFolder)
        return [templateAccess, uploadPDFFromDocSpace, uploadFromDevicePDF];

      return [
        uploadPDFFromDocSpace,
        uploadFromDevicePDF,
        ...formGalleryOption,
        shareFillingRoom,
      ];
    case RoomsType.EditingRoom:
      if (isNotAdmin) return [];

      if (isCollaborator)
        return [createFile, uploadAllFromDocSpace, uploadFromDeviceAnyFile];

      return [
        createFile,
        inviteUser,
        uploadAllFromDocSpace,
        uploadFromDeviceAnyFile,
      ];
    case RoomsType.PublicRoom:
      if (isNotAdmin) return [];

      if (isCollaborator)
        return [createFile, uploadAllFromDocSpace, uploadFromDeviceAnyFile];

      if (isTemplateFolder)
        return [
          createFile,
          templateAccess,
          uploadAllFromDocSpace,
          uploadFromDeviceAnyFile,
        ];

      return [
        createFile,
        sharePublicRoom,
        uploadAllFromDocSpace,
        uploadFromDeviceAnyFile,
      ];

    case RoomsType.VirtualDataRoom:
      if (isNotAdmin) return [];

      if (isCollaborator)
        return [createFile, uploadAllFromDocSpace, uploadFromDeviceAnyFile];

      return [
        createFile,
        inviteUser,
        uploadAllFromDocSpace,
        uploadFromDeviceAnyFile,
      ];

    case RoomsType.CustomRoom:
      if (isNotAdmin) return [];

      if (isCollaborator)
        return [createFile, uploadAllFromDocSpace, uploadFromDeviceAnyFile];

      return [
        createFile,
        inviteUser,
        uploadAllFromDocSpace,
        uploadFromDeviceAnyFile,
      ];

    // Markdown only: written by AI, created from the skill template, or
    // uploaded. The skills come first, the people to share them with last.
    case RoomsType.InstructionsRoom: {
      if (isNotAdmin) return [];

      const skillOptions = [
        ...(isCreateSkillWithAIAvailable ? [createSkillWithAI] : []),
        ...(isCreateSkillAvailable ? [createMarkdown] : []),
        uploadMarkdownFromStorage,
        uploadMarkdownFromDevice,
      ];

      return isCollaborator
        ? skillOptions
        : [...skillOptions, inviteToSkillSet];
    }

    // Files to index: uploaded, never created or edited. The files come
    // first, the people last. The room's rights hide what cannot be added:
    // everything while vectorization is off, websites while web search is.
    case RoomsType.KnowledgeRoom:
      if (isNotAdmin) return [];

      if (isCollaborator)
        return [
          addKnowledgeWebsite,
          uploadKnowledgeFromStorage,
          uploadKnowledgeFromDevice,
        ];

      return [
        addKnowledgeWebsite,
        uploadKnowledgeFromStorage,
        uploadKnowledgeFromDevice,
        inviteToKnowledgeBase,
      ];
    default:
      return [];
  }
};
