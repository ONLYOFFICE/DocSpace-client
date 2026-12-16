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

import type { TEncryptionKeyPair } from "@docspace/shared/api/privacy/types";
import type { NavigateFunction, LinkProps } from "react-router";

import type {
  FilesSelectorFilterTypes,
  FilterType,
  FolderType,
  RoomSearchArea,
  RoomsType,
  ShareAccessRights,
} from "@docspace/shared/enums";
import type { Nullable, TTranslation } from "@docspace/shared/types";
import ContactsConextOptionsStore from "SRC_DIR/store/contacts/ContactsContextOptionsStore";

export type UploadType = "pdf" | "file" | "folder";

export type FolderExtensionType = undefined;

export type ExtensionType =
  | "docx"
  | "xlsx"
  | "pptx"
  | "pdf"
  | "md"
  | FolderExtensionType;

export type CreateEvent = Event & {
  payload?: {
    extension: ExtensionType;
    id: number;
    withoutDialog?: boolean;
  };
};

export type AccessType = Nullable<ShareAccessRights> | undefined;

export interface OutEmptyViewContainerProps {
  type: RoomsType;
  folderId: number;

  parentRoomType: Nullable<FolderType>;
  folderType: Nullable<FolderType>;
  isFolder: boolean;
  isArchiveFolderRoot: boolean;
  isRootEmptyPage: boolean;
  logoText: string;
}

export interface InjectedEmptyViewContainerProps
  extends Pick<
      TStore["contextOptionsStore"],
      "onCreateAndCopySharedLink" | "onClickInviteUsers"
    >,
    Pick<ContactsConextOptionsStore, "inviteUser">,
    Pick<
      TStore["dialogsStore"],
      | "setSelectFileFormRoomDialogVisible"
      | "setSelectFileKnowledgeRoomDialogVisible"
      | "setAddKnowledgeWebsiteDialogVisible"
      | "setQuotaWarningDialogVisible"
      | "setTemplateAccessSettingsVisible"
    >,
    Pick<
      TStore["selectedFolderStore"],
      "access" | "security" | "rootFolderType"
    >,
    Pick<
      TStore["treeFoldersStore"],
      "myFolder" | "myFolderId" | "roomsFolder" | "isPrivacyFolder"
    >,
    Pick<TStore["clientLoadingStore"], "setIsSectionFilterLoading">,
    Pick<TStore["aiPresetsStore"], "requestCreateSkill"> {
  selectedFolder: ReturnType<
    TStore["selectedFolderStore"]["getSelectedFolder"]
  >;
  userId: string | undefined;
  isVisibleInfoPanel: boolean;
  isWarningRoomsDialog: boolean;
  /** The plan's count of AI section rooms is used up, or the portal is unpaid. */
  isWarningAIAgentsDialog: boolean;
  setVisibleInfoPanel: (arg: boolean) => void;
  setViewInfoPanel: TStore["infoPanelStore"]["setView"];
  isPublicRoom: boolean;
  isVisitor?: boolean;
  /** The Private list itself, not Rooms and not a room. */
  isPrivateRoomsRoot: boolean;
  encryptionKeys?: TEncryptionKeyPair[] | null;
  setUserEncryptionKeys?: (keys: TEncryptionKeyPair[]) => void;
  userEmail?: string;
  isFrame?: boolean;
  logoText: string;
  filterFolderType: Nullable<number[]>;
  roomsFilterSearchArea: RoomSearchArea | string;
  isCardLinkedToPortal?: boolean;
  enableAIService?: (onSuccess?: () => void | Promise<void>) => Promise<void>;
  getAIConfig?: () => Promise<void>;
  refreshCurrentFolder?: () => Promise<void>;
  refreshPaymentInfo?: () => Promise<void>;
  language?: string;
  templateGalleryAvailable: boolean;
  onShowTemplateGallery: TStore["contextOptionsStore"]["onShowTemplateGallery"];
  createRoom: TStore["contextOptionsStore"]["onCreateRoom"];
  /** Vectorization is on for the portal: a Knowledge room takes uploads. */
  vectorizationEnabled?: boolean;
  /** The AI can write a skill: an Instructions room offers it. */
  isCreateSkillWithAIAvailable?: boolean;
  /** The Markdown plugin is enabled: a Markdown file can be created. */
  isCreateMarkdownAvailable?: boolean;
  /** The AI service is on: an Instructions room creates a skill from the template. */
  isCreateSkillAvailable?: boolean;
}

export type EmptyViewContainerProps = OutEmptyViewContainerProps &
  InjectedEmptyViewContainerProps;

export type OptionActions = {
  navigate: NavigateFunction;
  inviteUser: VoidFunction;
  onOpenAccessSettings: VoidFunction;
  onCreate: (
    extension: ExtensionType,
    withoutDialog?: boolean,
    t?: TTranslation,
  ) => void;
  uploadFromDocspace: (
    filterParam: FilesSelectorFilterTypes | FilterType | string,
    openRoot?: boolean,
  ) => void;
  uploadFromDocspaceKnowledgeRoom: VoidFunction;
  /** Opens the dialog that adds a public website to the knowledge base. */
  addKnowledgeWebsite: VoidFunction;
  createSkillWithAI: VoidFunction;
  onUploadAction: (type: UploadType) => void;
  createAndCopySharedLink: VoidFunction;
  openInfoPanel: VoidFunction;
  onCreateRoom: VoidFunction;
  onCreateRoomFromTemplate: VoidFunction;
  onOpenTemplateGallery: VoidFunction;
  inviteRootUser: ContactsConextOptionsStore["inviteUser"];
  onGoToPersonal: () => LinkProps;
  onGoToShared: () => LinkProps;
  onGoToPrivate: () => LinkProps;
  onGoToForms: () => LinkProps;
  onOpenAiChat: VoidFunction;
  onGoToServices: VoidFunction;
  onGoToAIProviderSettings: VoidFunction;
  onTopUpAndActivateAI: VoidFunction;
  onActivateAI: VoidFunction;
  onShowAIBenefits: VoidFunction;
};
