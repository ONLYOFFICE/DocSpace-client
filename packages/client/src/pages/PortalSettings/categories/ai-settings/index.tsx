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

// (c) Copyright Ascensio System SIA 2009-2026
//
// This program is a free software product.
// You can redistribute it and/or modify it under the terms
// of the GNU Affero General Public License (AGPL) version 3 as published by the Free Software
// Foundation. In accordance with Section 7(a) of the GNU AGPL its Section 15 shall be amended
// to the effect that Ascensio System SIA expressly excludes the warranty of non-infringement of
// any third-party rights.
//
// This program is distributed WITHOUT ANY WARRANTY, without even the implied warranty
// of MERCHANTABILITY or FITNESS FOR A PARTICULAR  PURPOSE. For details, see
// the GNU AGPL at: http://www.gnu.org/licenses/agpl-3.0.html
//
// You can contact Ascensio System SIA at Lubanas st. 125a-25, Riga, Latvia, EU, LV-1021.
//
// The  interactive user interfaces in modified source and object code versions of the Program must
// display Appropriate Legal Notices, as required under Section 5 of the GNU AGPL version 3.
//
// Pursuant to Section 7(b) of the License you must retain the original Product logo when
// distributing the program. Pursuant to Section 7(e) we decline to grant you any rights under
// trademark law for use of our trademarks.
//
// All the Product's GUI elements, including illustrations and icon sets, as well as technical writing
// content are licensed under the terms of the Creative Commons Attribution-ShareAlike 4.0
// International. See the License terms at http://creativecommons.org/licenses/by-sa/4.0/legalcode

import React from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import { useNavigate, useLocation } from "react-router";

import { Tabs, TTabItem } from "@onlyoffice/apps-ui-kit/components/tabs";
import { SECTION_HEADER_HEIGHT } from "@onlyoffice/apps-ui-kit/components/section/Section.constants";
import { useStores } from "@onlyoffice/apps-ui-kit/ai-agent/providers";
import {
  AiModels,
  ModelAssignment,
  McpServers,
  WebSearch,
} from "@onlyoffice/apps-ui-kit/ai-agent/settings";

import { DeviceType } from "@docspace/shared/enums";

import { setDocumentTitle } from "SRC_DIR/helpers/utils";
import { SettingsSection } from "SRC_DIR/helpers/plugins/enums";
import { getPluginTabPath } from "SRC_DIR/helpers/plugins/tabs";

import type AISettingsStore from "SRC_DIR/store/portal-settings/AISettingsStore";
import type PaymentStore from "SRC_DIR/store/PaymentStore";

import { Knowledge } from "./knowledge";
import { DocumentAgent } from "./document-agent";
// SaaS variants (informational/pricing cards); the ui-kit WebSearch above and
// the local Knowledge are the functional components used on standalone.
import WebSearchSaas from "./search/WebSearchSaas";
import KnowledgeBaseSaas from "./knowledge/KnowledgeBaseSaas";
import AiModelsSaas from "./models/AiModelsSaas";
import AILimits from "./limits";
import ByokKeys from "./byok";
import AIFeaturesBanner from "./sub-components/AIFeaturesBanner";
import { usePluginSettingsTabs } from "../../utils/usePluginSettingsTabs";

const BASE_PATH = "/portal-settings/ai-settings";

const TAB_IDS = {
  AI_MODELS: "ai-models",
  BYOK: "byok",
  MODEL_ASSIGNMENT: "model-assignment",
  MCP_SERVERS: "mcp-servers",
  WEB_SEARCH: "web-search",
  KNOWLEDGE: "knowledge",
  LIMITS: "limits",
  DOCUMENT_AGENT: "document-agent",
} as const;

const detectTabFromPath = (pathname: string) => {
  if (pathname.includes("byok")) return TAB_IDS.BYOK;
  if (pathname.includes("model-assignment")) return TAB_IDS.MODEL_ASSIGNMENT;
  if (pathname.includes("mcp-servers")) return TAB_IDS.MCP_SERVERS;
  if (pathname.includes("web-search")) return TAB_IDS.WEB_SEARCH;
  if (pathname.includes("knowledge")) return TAB_IDS.KNOWLEDGE;
  if (pathname.includes("limits")) return TAB_IDS.LIMITS;
  if (pathname.includes("document-agent")) return TAB_IDS.DOCUMENT_AGENT;
  return TAB_IDS.AI_MODELS;
};

type TAISettingsProps = {
  fetchKnowledge?: AISettingsStore["fetchKnowledge"];
  fetchDocumentAgentSettings?: AISettingsStore["fetchDocumentAgentSettings"];
  currentDeviceType?: DeviceType;
  standalone?: boolean;
  isAiToolsServiceOn?: PaymentStore["isAiToolsServiceOn"];
  isAiSearchServiceOn?: PaymentStore["isAiSearchServiceOn"];
  isCardLinkedToPortal?: PaymentStore["isCardLinkedToPortal"];
  aiToolsFeePercent?: PaymentStore["aiToolsFeePercent"];
  aiSearchFeePercent?: PaymentStore["aiSearchFeePercent"];
};

const AISettings = ({
  fetchKnowledge,
  fetchDocumentAgentSettings,
  currentDeviceType,
  standalone,
  isAiToolsServiceOn,
  isAiSearchServiceOn,
  isCardLinkedToPortal,
  aiToolsFeePercent,
  aiSearchFeePercent,
}: TAISettingsProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, ready } = useTranslation(["Common", "Settings"]);

  const pluginTabs = usePluginSettingsTabs(SettingsSection.AI);

  React.useEffect(() => {
    if (ready && !pluginTabs.tabId) setDocumentTitle(t("Settings:AISettings"));
  }, [ready, t, pluginTabs.tabId]);

  const initKnowledge = React.useCallback(async () => {
    await fetchKnowledge?.();
  }, [fetchKnowledge]);

  const { useProfilesStore } = useStores();
  const hasProfiles = useProfilesStore((s) => s.hasProfiles);

  // The profile requirement only applies to standalone installations, whose
  // tabs render functional components that need an AI profile. On SaaS the
  // non-AI-Models tabs render informational/pricing cards, so they stay open.
  const gateNonAiModelsTabs = standalone && !hasProfiles;

  const [currentTabId, setCurrentTabId] = React.useState<string>(
    () => pluginTabs.tabId ?? detectTabFromPath(location.pathname),
  );

  React.useEffect(() => {
    setCurrentTabId(pluginTabs.tabId ?? detectTabFromPath(location.pathname));
  }, [location.pathname]);

  // If the user lands on a non-AI-Models tab while profiles are empty
  // (e.g. last profile was deleted), bounce back to AI Models.
  React.useEffect(() => {
    if (
      gateNonAiModelsTabs &&
      currentTabId !== TAB_IDS.AI_MODELS &&
      !pluginTabs.tabId
    ) {
      navigate(`${BASE_PATH}/${TAB_IDS.AI_MODELS}`, { replace: true });
    }
  }, [gateNonAiModelsTabs, currentTabId, navigate, pluginTabs.tabId]);

  // Load the data a tab needs when it becomes active. Standalone Knowledge is
  // the only tab fed from this package's store; the rest are chat-lib pages
  // that fetch their own data from the Node AI service.
  React.useEffect(() => {
    if (gateNonAiModelsTabs) return;

    if (standalone && currentTabId === TAB_IDS.KNOWLEDGE) initKnowledge();
    if (currentTabId === TAB_IDS.DOCUMENT_AGENT) fetchDocumentAgentSettings?.();
  }, [
    standalone,
    currentTabId,
    gateNonAiModelsTabs,
    initKnowledge,
    fetchDocumentAgentSettings,
  ]);

  const navigateToTab = (id: string) => {
    navigate(`${BASE_PATH}/${id}`);
  };

  const onSelect = (element: TTabItem) => {
    if (element.isDisabled) return;
    setCurrentTabId(element.id);
    navigate(`${BASE_PATH}/${getPluginTabPath(element.id)}`);
  };

  const makeOnClick = (id: string) => () => {
    if (gateNonAiModelsTabs && id !== TAB_IDS.AI_MODELS) return;
    navigateToTab(id);
  };

  const disableNonAiModels = gateNonAiModelsTabs;

  const data: TTabItem[] = [
    {
      id: TAB_IDS.AI_MODELS,
      name: t("Common:AIModels"),
      content: standalone ? <AiModels /> : <AiModelsSaas />,
      onClick: makeOnClick(TAB_IDS.AI_MODELS),
    },
    ...(standalone
      ? []
      : [
          {
            id: TAB_IDS.BYOK,
            name: t("Common:AIByok"),
            content: <ByokKeys />,
            onClick: makeOnClick(TAB_IDS.BYOK),
          },
        ]),
    {
      id: TAB_IDS.MODEL_ASSIGNMENT,
      name: t("Common:ModelAssignment"),
      content: <ModelAssignment />,
      onClick: makeOnClick(TAB_IDS.MODEL_ASSIGNMENT),
      isDisabled: disableNonAiModels,
    },
    {
      id: TAB_IDS.MCP_SERVERS,
      name: t("Common:MCPServers"),
      // Portal settings are an administrator page: a tool switched off here is
      // off for every user, so the page edits the tenant list (Bug 84381).
      content: <McpServers toolPrefsScope="tenant" />,
      onClick: makeOnClick(TAB_IDS.MCP_SERVERS),
      isDisabled: disableNonAiModels,
    },
    {
      id: TAB_IDS.WEB_SEARCH,
      name: t("Common:AISearch"),
      content: standalone ? <WebSearch /> : <WebSearchSaas />,
      onClick: makeOnClick(TAB_IDS.WEB_SEARCH),
      isDisabled: disableNonAiModels,
    },
    {
      id: TAB_IDS.KNOWLEDGE,
      name: t("Common:Knowledge"),
      content: standalone ? <Knowledge /> : <KnowledgeBaseSaas />,
      onClick: makeOnClick(TAB_IDS.KNOWLEDGE),
      isDisabled: disableNonAiModels,
    },
    ...(standalone
      ? []
      : [
          {
            id: TAB_IDS.LIMITS,
            name: t("Common:AILimits"),
            content: <AILimits />,
            onClick: makeOnClick(TAB_IDS.LIMITS),
          },
        ]),
    {
      id: TAB_IDS.DOCUMENT_AGENT,
      name: t("Common:DocumentAgent"),
      content: <DocumentAgent />,
      onClick: makeOnClick(TAB_IDS.DOCUMENT_AGENT),
      isDisabled: disableNonAiModels,
    },
    ...pluginTabs.tabs,
  ];

  if (pluginTabs.fallback) return pluginTabs.fallback;

  const tabsStickyTop = SECTION_HEADER_HEIGHT[currentDeviceType!];

  return (
    <div>
      <Tabs
        items={data}
        withAnimation
        selectedItemId={currentTabId}
        onSelect={onSelect}
        stickyTop={tabsStickyTop}
        stickyHeader={
          standalone ? undefined : (
            <AIFeaturesBanner
              currentDeviceType={currentDeviceType}
              isAiToolsServiceOn={isAiToolsServiceOn}
              isAiSearchServiceOn={isAiSearchServiceOn}
              isCardLinkedToPortal={isCardLinkedToPortal}
              isWebSearchTab={currentTabId === TAB_IDS.WEB_SEARCH}
              aiToolsFeePercent={aiToolsFeePercent}
              aiSearchFeePercent={aiSearchFeePercent}
            />
          )
        }
      />
    </div>
  );
};

export const Component = inject(
  ({ aiSettingsStore, settingsStore, paymentStore }: TStore) => {
    const { fetchKnowledge, fetchDocumentAgentSettings } = aiSettingsStore;
    const { currentDeviceType, standalone } = settingsStore;
    const {
      isAiToolsServiceOn,
      isAiSearchServiceOn,
      isCardLinkedToPortal,
      aiToolsFeePercent,
      aiSearchFeePercent,
    } = paymentStore;

    return {
      fetchKnowledge,
      fetchDocumentAgentSettings,
      currentDeviceType,
      standalone,
      isAiToolsServiceOn,
      isAiSearchServiceOn,
      isCardLinkedToPortal,
      aiToolsFeePercent,
      aiSearchFeePercent,
    };
  },
)(observer(AISettings));

