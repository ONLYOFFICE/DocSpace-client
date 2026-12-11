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

import { useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { inject, observer } from "mobx-react";

import { EmptyView } from "@onlyoffice/apps-ui-kit/components/empty-view";
import type { EmptyViewOptionsType } from "@onlyoffice/apps-ui-kit/components/empty-view";
import type DialogsStore from "SRC_DIR/store/DialogsStore";
import { useTheme } from "@onlyoffice/apps-ui-kit/context/ThemeContext";
import { Events } from "@docspace/shared/enums";

import EmptyAiRoomsLightIcon from "PUBLIC_DIR/images/emptyview/empty.ai-agents.icon.light.svg";
import EmptyAiRoomsDarkIcon from "PUBLIC_DIR/images/emptyview/empty.ai-agents.icon.dark.svg";
import CreateRoomIcon from "PUBLIC_DIR/images/emptyview/create.room.svg";

import {
  mapChatNoAccessStores,
  useChatNoAccess,
  type ChatNoAccessStoreProps,
} from "SRC_DIR/Hooks/useChatNoAccess";
import { AI_SETTINGS_URL } from "SRC_DIR/helpers/constants";
import {
  getAiListEmptyTexts,
  getAiWorkspaceCreatePayload,
  getAiWorkspaceListType,
  isAiWorkspaceCreateRefused,
  type TAiWorkspaceCreatePayload,
} from "SRC_DIR/helpers/aiWorkspace";
import { canManageProjects } from "SRC_DIR/pages/AiProjects/utils";

import {
  getAiRoomsAIOffDescription,
  getAiRoomsAIOffTitle,
} from "./sub-components/EmptyViewContainer/EmptyViewContainer.utils";

/** The AI settings tab the embeddings provider is configured on. */
const VECTORIZATION_SETTINGS_URL = `${AI_SETTINGS_URL}/knowledge`;

type EmptyAiRoomsContainerProps = {
  aiNoAccessStores: ChatNoAccessStoreProps;
  /** AI is not set up on the portal (`settingsStore.aiReady === false`). */
  isAiOff: boolean;
  /** Vectorization is on: a Knowledge room can be created. */
  vectorizationEnabled: boolean;
  canManage: boolean;
  isAdmin: boolean;
  isWarningAIAgentsDialog: boolean;
  setQuotaWarningDialogVisible: DialogsStore["setQuotaWarningDialogVisible"];
  selectedFolderId?: number | string | null;
};

/**
 * A list of the AI Chat section - the Agents, the Skill sets or the
 * Knowledge bases - when it shows no list. With AI not set up on the
 * portal it is the AI chat's "AI is off" view, list or not: the settings
 * link on standalone, activation on SaaS, "contact an admin" for everyone
 * else, and nothing can be created. Otherwise it is the empty state of that
 * list: a room admin can create what the list holds, a user or guest only
 * waits for an invitation. The Knowledge bases list with vectorization off
 * creates nothing either: in place of the create option an admin gets the
 * button to the knowledge base settings, as with AI off, and a room admin
 * is told to contact one.
 */
export const EmptyAiRoomsContainer = ({
  aiNoAccessStores,
  isAiOff,
  vectorizationEnabled,
  canManage,
  isAdmin,
  isWarningAIAgentsDialog,
  setQuotaWarningDialogVisible,
  selectedFolderId,
}: EmptyAiRoomsContainerProps) => {
  const { t } = useTranslation(["EmptyView", "Common"]);
  const { isBase } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  // The chat's activation flow (SaaS) and top-up dialog.
  const { activation, topUpDialog } = useChatNoAccess(aiNoAccessStores);
  const standalone = !!aiNoAccessStores.standalone;

  const onCreate = () => {
    // The AI section rooms have a plan limit of their own (`aiagent`).
    if (isWarningAIAgentsDialog) {
      setQuotaWarningDialogVisible(true, "aiAgents");
      return;
    }
    const event = new CustomEvent(Events.ROOM_CREATE, {
      detail: { parentId: selectedFolderId, context: "empty_state" },
    }) as CustomEvent & { payload?: TAiWorkspaceCreatePayload };
    // The list creates what it holds: the entry's room type, or an agent.
    event.payload = getAiWorkspaceCreatePayload(window.location.search);
    window.dispatchEvent(event);
  };

  const icon = isBase ? <EmptyAiRoomsLightIcon /> : <EmptyAiRoomsDarkIcon />;

  if (isAiOff) {
    let aiOffOptions: EmptyViewOptionsType | null = null;
    if (isAdmin && standalone) {
      aiOffOptions = [
        {
          key: "go-to-ai-provider-settings",
          type: "button",
          title: t("Common:GoToSettings"),
          onClick: () => navigate(AI_SETTINGS_URL),
        },
      ];
    } else if (isAdmin) {
      aiOffOptions = aiNoAccessStores.isCardLinkedToPortal
        ? [
            {
              key: "activate-ai",
              type: "button",
              title: t("Common:Activate"),
              onClick: activation.onActivateAI,
              isLoading: activation.isActivating,
            },
          ]
        : [
            {
              key: "top-up-and-activate-ai",
              type: "button",
              title: t("Common:TopUpAndActivate"),
              onClick: activation.onTopUpAndActivateAI,
              isLoading: activation.isActivating,
            },
          ];
    }
    return (
      <>
        <EmptyView
          icon={icon}
          title={getAiRoomsAIOffTitle(t, standalone, isAdmin)}
          description={getAiRoomsAIOffDescription(t, standalone, isAdmin)}
          options={aiOffOptions}
        />
        {topUpDialog}
      </>
    );
  }

  const texts = getAiListEmptyTexts(
    t,
    getAiWorkspaceListType(location.search),
  );

  // The Knowledge bases list creates nothing while vectorization is off: it
  // says why, as the room type list does, and sends an admin to the settings
  // where the embeddings provider is configured.
  const isCreateRefused =
    canManage && isAiWorkspaceCreateRefused(location.search, vectorizationEnabled);

  let options: EmptyViewOptionsType = [];
  if (isCreateRefused) {
    if (isAdmin)
      options = [
        {
          key: "go-to-vectorization-settings",
          type: "button",
          title: t("Common:GoToSettings"),
          onClick: () => navigate(VECTORIZATION_SETTINGS_URL),
        },
      ];
  } else if (canManage) {
    options = [
      {
        key: "create-ai-room",
        title: texts.createTitle,
        description: texts.createDescription,
        icon: <CreateRoomIcon />,
        onClick: onCreate,
      },
    ];
  }

  return (
    <EmptyView
      icon={icon}
      title={canManage ? texts.title : texts.userTitle}
      description={
        isCreateRefused
          ? isAdmin
            ? t("EmptyView:KnowledgeBasesNeedVectorizationAdmin")
            : t("EmptyView:KnowledgeBasesNeedVectorizationUser")
          : canManage
            ? texts.description
            : texts.userDescription
      }
      options={options}
    />
  );
};

export default inject(
  ({
    settingsStore,
    userStore,
    paymentStore,
    authStore,
    currentQuotaStore,
    dialogsStore,
    selectedFolderStore,
  }: TStore) => ({
    aiNoAccessStores: mapChatNoAccessStores({
      settingsStore,
      userStore,
      paymentStore,
      authStore,
    } as TStore),
    isAiOff: settingsStore.aiReady === false,
    vectorizationEnabled: settingsStore.aiConfig?.vectorizationEnabled !== false,
    canManage: canManageProjects(userStore.user),
    isAdmin: !!(userStore.user?.isOwner || userStore.user?.isAdmin),
    isWarningAIAgentsDialog: currentQuotaStore.isWarningAIAgentsDialog,
    setQuotaWarningDialogVisible: dialogsStore.setQuotaWarningDialogVisible,
    selectedFolderId: selectedFolderStore.id,
  }),
)(observer(EmptyAiRoomsContainer));
