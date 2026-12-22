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

import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";

export interface AiAgentsContentProps {
  /**
   * Opened after a new room while the limit is almost used up. Otherwise the
   * dialog refuses a new one: whatever count the client holds (a 402 may
   * come with an older or no count), it says the limit is reached.
   */
  almost?: boolean;
  isAIAgentsTariffLimit: boolean;
  maxCountAIAgentsByQuota: number;
  usedAIAgentsCount: number;
  isPaymentPageAvailable: boolean;
  isCommunity?: boolean;
}

/**
 * The plan's count of AI section rooms (agents, skill sets and knowledge
 * bases, the `aiagent` feature), as RoomsContent tells the rooms one: used
 * up, so a new one cannot be created, or almost used up after a new one.
 */
export const AiAgentsContent = ({
  almost,
  isAIAgentsTariffLimit,
  maxCountAIAgentsByQuota,
  usedAIAgentsCount,
  isPaymentPageAvailable,
  isCommunity,
}: AiAgentsContentProps) => {
  const { t } = useTranslation(["Common"]);

  // Community has no plan to switch to and nobody to ask for one, so the
  // dialog stops at the limit itself.
  const chooseNewPlan = isCommunity ? null : (
    <>
      <br />
      <Text>
        {isPaymentPageAvailable
          ? t("Common:ChooseNewPlan")
          : t("Common:ContactToUpgradeTariff")}
      </Text>
    </>
  );

  if (!almost || isAIAgentsTariffLimit)
    return (
      <>
        <Text fontWeight={600}>{t("Common:CannotCreateAIChatItem")}</Text>
        <br />
        <Text>{t("Common:AIChatItemsLimitReached")}</Text>
        {chooseNewPlan}
      </>
    );

  return (
    <>
      <Text fontWeight={600}>{t("Common:AIChatItemsQuotaAlmostExhausted")}</Text>
      <br />
      <Text>
        {t("Common:NumberOfAIChatItemsAccordingToTariff", {
          currentValue: usedAIAgentsCount,
          maxValue: maxCountAIAgentsByQuota,
        })}
      </Text>
      {chooseNewPlan}
    </>
  );
};

export default inject(
  ({ authStore, currentTariffStatusStore, currentQuotaStore }: TStore) => ({
    isAIAgentsTariffLimit: currentQuotaStore.isAIAgentsTariffLimit,
    maxCountAIAgentsByQuota: currentQuotaStore.maxCountAIAgentsByQuota,
    usedAIAgentsCount: currentQuotaStore.usedAIAgentsCount,
    isPaymentPageAvailable: authStore.isPaymentPageAvailable,
    isCommunity: currentTariffStatusStore.isCommunity,
  }),
)(observer(AiAgentsContent));
