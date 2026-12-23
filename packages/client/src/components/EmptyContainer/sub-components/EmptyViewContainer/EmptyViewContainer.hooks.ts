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

import { useMemo, useCallback, useRef } from "react";
import { useNavigate, useLocation, LinkProps } from "react-router";
import { isMobile } from "react-device-detect";

import { useTheme } from "@onlyoffice/apps-ui-kit/context/ThemeContext";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { useOpenAiChat } from "@onlyoffice/apps-ui-kit/ai-agent/ai-chat-panel/hooks/useOpenAiChat";
import { useIsAiChatAvailable } from "@onlyoffice/apps-ui-kit/ai-agent/providers/availability";
import {
  Events,
  FileExtensions,
  FilesSelectorFilterTypes,
  FilterType,
  FolderType,
  RoomSearchArea,
  RoomsType,
} from "@docspace/shared/enums";
import RoomsFilter from "@docspace/shared/api/rooms/filter";
import FilesFilter from "@docspace/shared/api/files/filter";
import type { TTranslation } from "@docspace/shared/types";
import { CategoryType } from "@docspace/shared/constants";
import { isPrivateRoomsRoute } from "@docspace/shared/utils/common";
import { useRecoveryKeyOpensFiles } from "@docspace/shared/context/recovery-key";

import { getCategoryUrl } from "SRC_DIR/helpers/utils";
import { InfoPanelView } from "SRC_DIR/helpers/info-panel";
import {
  getAiWorkspaceCreatePayload,
  isAiWorkspacePath,
} from "SRC_DIR/helpers/aiWorkspace";
import { useAIActivation } from "SRC_DIR/Hooks/useAIActivation";
import { AI_SETTINGS_URL } from "SRC_DIR/helpers/constants";

import {
  getDescription,
  getIcon,
  getOptions,
  getTitle,
} from "./EmptyViewContainer.helpers";
import { isFormsSectionScope } from "./EmptyViewContainer.utils";

import type {
  CreateEvent,
  EmptyViewContainerProps,
  ExtensionType,
  UploadType,
} from "./EmptyViewContainer.types";

export const useEmptyView = (
  {
    type,
    access,
    isFolder,
    folderType,
    parentRoomType,
    isRootEmptyPage,
    isArchiveFolderRoot,
    rootFolderType,
    isPublicRoom,
    security,
    filterFolderType,
    roomsFilterSearchArea,
  }: EmptyViewContainerProps,

  t: TTranslation,
) => {
  const { isBase } = useTheme();
  const { pathname } = useLocation();

  const isFormsScope =
    rootFolderType === FolderType.RoomTemplates
      ? roomsFilterSearchArea === RoomSearchArea.FormTemplates
      : isFormsSectionScope(filterFolderType);

  const isPrivateScope = isPrivateRoomsRoute(pathname);
  const hasRecoveryKey = useRecoveryKeyOpensFiles();

  const emptyViewOptions = useMemo(() => {
    const description = getDescription(
      type,
      t,
      access,
      isFolder,
      folderType,
      parentRoomType,
      isArchiveFolderRoot,
      isRootEmptyPage,
      rootFolderType,
      isPublicRoom,
      security,
      isFormsScope,
      filterFolderType,
      isPrivateScope,
      hasRecoveryKey,
    );
    const title = getTitle(
      type,
      t,
      access,
      isFolder,
      folderType,
      parentRoomType,
      isArchiveFolderRoot,
      isRootEmptyPage,
      rootFolderType,
      isFormsScope,
      isPublicRoom,
      isPrivateScope,
    );
    const icon = getIcon(
      type,
      isBase,
      access,
      isFolder,
      folderType,
      parentRoomType,
      isRootEmptyPage,
      rootFolderType,
      isPublicRoom,
      isPrivateScope,
    );

    return { description, title, icon };
  }, [
    type,
    t,
    isBase,
    access,
    isFolder,
    folderType,
    parentRoomType,
    isRootEmptyPage,
    isArchiveFolderRoot,
    rootFolderType,
    isPublicRoom,
    security,
    isFormsScope,
    filterFolderType,
    isPrivateScope,
    hasRecoveryKey,
  ]);

  return emptyViewOptions;
};

export const useOptions = (
  {
    type,
    access,
    folderId,
    isFolder,
    security,
    folderType,
    selectedFolder,
    parentRoomType,
    isRootEmptyPage,
    isVisibleInfoPanel,
    isArchiveFolderRoot,
    rootFolderType,
    myFolderId,
    myFolder,
    roomsFolder,
    userId,
    isWarningRoomsDialog,
    isWarningAIAgentsDialog,
    setViewInfoPanel,
    onClickInviteUsers,
    setVisibleInfoPanel,
    onCreateAndCopySharedLink,
    setQuotaWarningDialogVisible,
    setSelectFileFormRoomDialogVisible,
    setSelectFileKnowledgeRoomDialogVisible,
    requestCreateSkill,
    inviteUser: inviteRootUser,
    setTemplateAccessSettingsVisible,

    isVisitor,
    isFrame,
    logoText,
    isCardLinkedToPortal,
    enableAIService,
    getAIConfig,
    refreshCurrentFolder,
    refreshPaymentInfo,
    templateGalleryAvailable,
    onShowTemplateGallery,
    vectorizationEnabled = true,
    isCreateSkillWithAIAvailable = true,
    isCreateMarkdownAvailable = false,
    isCreateSkillAvailable = false,
    createRoom,
  }: EmptyViewContainerProps,
  t: TTranslation,
) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const hasRecoveryKey = useRecoveryKeyOpensFiles();

  const getTrashSection = () => {
    if (pathname.includes("/forms/trash")) return "forms";
    if (pathname.includes("/rooms/trash")) return "rooms";
    return "personal";
  };

  const trashSectionRef = useRef<"personal" | "rooms" | "forms">("personal");
  if (pathname.includes("/trash")) trashSectionRef.current = getTrashSection();
  const trashSection = trashSectionRef.current;

  const onOpenAiChat = useOpenAiChat();
  const isAiChatAvailable = useIsAiChatAvailable();

  const onGoToShared = useCallback(() => {
    const newFilter = RoomsFilter.getDefault(userId, RoomSearchArea.Active);

    newFilter.searchArea = RoomSearchArea.Active;

    const state = {
      title: roomsFolder?.title,
      isRoot: true,
      rootFolderType: roomsFolder?.rootFolderType,
    };

    const path = getCategoryUrl(CategoryType.Shared);
    return {
      to: {
        pathname: path,
        search: newFilter.toUrlParams(),
      },
      state,
    };
  }, [roomsFolder?.rootFolderType, roomsFolder?.title, userId]);

  const onGoToPrivate = useCallback((): LinkProps => {
    const newFilter = RoomsFilter.getDefault(
      userId,
      RoomSearchArea.PrivateRooms,
    );
    newFilter.searchArea = RoomSearchArea.PrivateRooms;

    return {
      to: {
        pathname: getCategoryUrl(CategoryType.PrivateRooms),
        search: newFilter.toUrlParams(userId, false),
      },
    };
  }, [userId]);

  const onGoToForms = useCallback((): LinkProps => {
    const newFilter = RoomsFilter.getDefault(userId, RoomSearchArea.Forms);
    newFilter.searchArea = RoomSearchArea.Forms;

    return {
      to: {
        pathname: "/forms/filter",
        search: newFilter.toUrlParams(userId, false),
      },
    };
  }, [userId]);

  const onGoToServices = useCallback(() => {
    return navigate("/portal-settings/payments/services");
  }, []);

  const onGoToAIProviderSettings = useCallback(() => {
    return navigate(AI_SETTINGS_URL);
  }, []);

  const {
    onActivateAI,
    onTopUpAndActivateAI,
    onShowAIBenefits,
    onDialogActivate,
    onAIActivated,
    isActivating,
    aiFeaturesDialogVisible,
    onCloseAIFeaturesDialog,
    simpleTopUpDialogVisible,
    onCloseSimpleTopUpDialog,
  } = useAIActivation({
    enableAIService,
    getAIConfig,
    refreshCurrentFolder,
    refreshPaymentInfo,
    isCardLinkedToPortal,
  });

  const onGoToPersonal = useCallback((): LinkProps => {
    const newFilter = FilesFilter.getDefault();

    newFilter.folder = myFolderId?.toString() ?? "";

    const state = {
      title: myFolder?.title,
      isRoot: true,
      rootFolderType: myFolder?.rootFolderType,
    };

    const path = getCategoryUrl(CategoryType.Personal);

    return {
      to: {
        pathname: path,
        search: newFilter.toUrlParams(),
      },
      state,
    };
  }, [myFolder?.rootFolderType, myFolder?.title, myFolderId]);

  const onCreateRoom = useCallback(() => {
    if (isPrivateRoomsRoute(window.location.pathname)) {
      createRoom(null, false, "empty_state");
      return;
    }

    // The AI section rooms have a plan limit of their own (`aiagent`).
    const isAiWorkspace = isAiWorkspacePath();
    if (isAiWorkspace ? isWarningAIAgentsDialog : isWarningRoomsDialog) {
      setQuotaWarningDialogVisible(true, isAiWorkspace ? "aiAgents" : "rooms");
      return;
    }

    const event = new CustomEvent(Events.ROOM_CREATE, {
      detail: { parentId: selectedFolder?.id, context: "empty_state" },
    }) as CustomEvent & {
      payload?: {
        startRoomType?: RoomsType;
        isAiRoomsCreate?: boolean;
        isAiProjectCreate?: boolean;
      };
    };
    // In the "Forms" section only Form Filling Rooms can be created; the AI
    // Workspace list creates what it holds.
    if (window.location.pathname.startsWith("/forms")) {
      event.payload = { startRoomType: RoomsType.FormRoom };
    } else if (window.location.pathname.startsWith("/ai-rooms/")) {
      event.payload = getAiWorkspaceCreatePayload(window.location.search);
    }
    window.dispatchEvent(event);
  }, [
    isWarningRoomsDialog,
    isWarningAIAgentsDialog,
    setQuotaWarningDialogVisible,
    selectedFolder?.id,
    createRoom,
  ]);

  // Opens the create dialog straight on its template picker, scoped to form
  // templates -- the Forms "Space template" quick action.
  const onCreateRoomFromTemplate = useCallback(() => {
    if (isWarningRoomsDialog) {
      setQuotaWarningDialogVisible(true);
      return;
    }

    const event = new CustomEvent(Events.ROOM_CREATE, {
      detail: { parentId: selectedFolder?.id, context: "empty_state" },
    }) as CustomEvent & {
      payload?: { withTemplateSelector: boolean; isFormsCreate: boolean };
    };
    event.payload = { withTemplateSelector: true, isFormsCreate: true };
    window.dispatchEvent(event);
  }, [isWarningRoomsDialog, setQuotaWarningDialogVisible, selectedFolder?.id]);

  // The picked gallery template becomes the first form of a new form space
  // (see onCreateRoomFromTemplateImpl) -- the Forms "Template gallery" tile.
  const onOpenTemplateGallery = useCallback(() => {
    if (isWarningRoomsDialog) {
      setQuotaWarningDialogVisible(true);
      return;
    }

    onShowTemplateGallery(true);
  }, [
    isWarningRoomsDialog,
    setQuotaWarningDialogVisible,
    onShowTemplateGallery,
  ]);

  const onOpenFormGallery = useCallback(
    () => onShowTemplateGallery(),
    [onShowTemplateGallery],
  );

  const openInfoPanel = useCallback(() => {
    if (!isVisibleInfoPanel) setVisibleInfoPanel?.(true);

    setViewInfoPanel?.(InfoPanelView.infoMembers);
  }, [setViewInfoPanel, setVisibleInfoPanel, isVisibleInfoPanel]);

  const onUploadAction = useCallback((uploadType: UploadType) => {
    const element =
      uploadType === "file"
        ? (document.querySelector(".custom-file-input-article") as HTMLElement)
        : uploadType === "pdf"
          ? document.getElementById("customPDFInput")
          : document.getElementById("customFolderInput");

    element?.click();
  }, []);

  const inviteUser = useCallback(() => {
    onClickInviteUsers?.(folderId, type);
  }, [onClickInviteUsers, folderId, type]);

  const uploadFromDocspace = useCallback(
    (
      filterParam: FilesSelectorFilterTypes | FilterType | string,
      openRoot: boolean = true,
    ) => {
      // type-only cast — this hook's signature also accepts a
      // plain string; every actual caller passes a FilesSelectorFilterTypes /
      // FilterType value, which is what the store expects.
      setSelectFileFormRoomDialogVisible?.(
        true,
        filterParam as FilesSelectorFilterTypes | FilterType,
        openRoot,
      );
    },
    [setSelectFileFormRoomDialogVisible],
  );

  const uploadFromDocspaceKnowledgeRoom = useCallback(() => {
    setSelectFileKnowledgeRoomDialogVisible?.(true);
  }, [setSelectFileKnowledgeRoomDialogVisible]);

  const createSkillWithAI = useCallback(() => {
    requestCreateSkill?.();
  }, [requestCreateSkill]);

  const onCreate = useCallback(
    (extension: ExtensionType, withoutDialog?: boolean) => {
      const event: CreateEvent = new Event(Events.CREATE);

      const edit = extension === FileExtensions.PDF;

      if (isMobile && edit && t) {
        toastr.info(t("Common:MobileEditPdfNotAvailableInfo"));
        return;
      }

      const payload = {
        id: -1,
        extension,
        withoutDialog,
        edit,
      };
      event.payload = payload;

      window.dispatchEvent(event);
    },
    [],
  );

  const createAndCopySharedLink = useCallback(() => {
    if (!selectedFolder) return;

    // TSelectedFolder (id: number | null) is consumed by the
    // ContextOptionsStore item view-model type — the cast keeps the original
    // unchecked call from the .js era.
    onCreateAndCopySharedLink?.(
      selectedFolder as unknown as Parameters<
        NonNullable<typeof onCreateAndCopySharedLink>
      >[0],
      t,
    );
  }, [selectedFolder, onCreateAndCopySharedLink, t]);

  const onOpenAccessSettings = () => {
    setTemplateAccessSettingsVisible(true);
  };

  const options = useMemo(
    () =>
      getOptions(
        type,
        security!,
        t,
        access,
        isFolder,
        folderType,
        parentRoomType,
        isArchiveFolderRoot,
        isRootEmptyPage,
        rootFolderType,
        {
          inviteUser,
          onCreate,
          uploadFromDocspace,
          uploadFromDocspaceKnowledgeRoom,
          createSkillWithAI,
          onUploadAction,
          createAndCopySharedLink,
          openInfoPanel,
          onCreateRoom,
          onCreateRoomFromTemplate,
          onOpenTemplateGallery,
          onOpenFormGallery,
          inviteRootUser,
          navigate,
          onGoToPersonal,
          onGoToShared,
          onGoToPrivate,
          onGoToForms,
          onOpenAccessSettings,
          onOpenAiChat,
          onGoToServices,
          onGoToAIProviderSettings,
          onTopUpAndActivateAI,
          onActivateAI,
          onShowAIBenefits,
        },
        logoText,
        isVisitor,
        isFrame,
        trashSection,
        isAiChatAvailable,
        templateGalleryAvailable,
        vectorizationEnabled,
        isCreateSkillWithAIAvailable,
        isPrivateRoomsRoute(pathname),
        isCreateMarkdownAvailable,
        isCreateSkillAvailable,
        hasRecoveryKey,
      ),
    [
      type,
      access,
      security,
      isFolder,
      folderType,
      parentRoomType,
      isArchiveFolderRoot,
      isRootEmptyPage,
      rootFolderType,
      t,
      inviteUser,
      onOpenAccessSettings,
      uploadFromDocspace,
      uploadFromDocspaceKnowledgeRoom,
      createSkillWithAI,
      onUploadAction,
      createAndCopySharedLink,
      onCreate,
      openInfoPanel,
      onCreateRoom,
      onCreateRoomFromTemplate,
      onOpenTemplateGallery,
      onOpenFormGallery,
      inviteRootUser,
      navigate,
      onGoToPersonal,
      onGoToShared,
      onGoToPrivate,
      onGoToForms,
      trashSection,
      isVisitor,
      isFrame,
      logoText,
      onOpenAiChat,
      isAiChatAvailable,
      templateGalleryAvailable,
      vectorizationEnabled,
      isCreateSkillWithAIAvailable,
      isCreateMarkdownAvailable,
      isCreateSkillAvailable,
      pathname,
      hasRecoveryKey,
    ],
  );

  return {
    options,
    aiFeaturesDialogVisible,
    onCloseAIFeaturesDialog,
    onDialogActivate,
    simpleTopUpDialogVisible,
    onCloseSimpleTopUpDialog,
    onAIActivated,
    isActivating,
  };
};
