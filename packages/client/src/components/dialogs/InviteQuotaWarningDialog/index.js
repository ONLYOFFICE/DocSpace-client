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

import React, { useState, useEffect } from "react";
import { inject, observer } from "mobx-react";
import { withTranslation, Trans } from "react-i18next";
import { useNavigate, useLocation } from "react-router";
import {
  parseToDateTime,
  formatDateLocalized,
} from "@onlyoffice/apps-ui-kit/utils/date";
import { ModalDialog } from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Button } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { getDaysRemaining } from "@docspace/shared/utils/common";

import RoomsContent from "./sub-components/RoomsContent";
import UsersContent from "./sub-components/UsersContent";
import AiAgentsContent from "./sub-components/AiAgentsContent";

import styles from "./InviteQuotaWarningDialog.module.scss";

const InviteQuotaWarningDialog = (props) => {
  const {
    t,
    tReady,

    language,
    dueDate,
    delayDueDate,
    visible,
    setIsVisible,
    isGracePeriod,
    currentTariffPlanTitle,
    isPaymentPageAvailable,
    isCommunity,
    standalone,
    kind,
  } = props;

  const navigate = useNavigate();
  const location = useLocation();

  const isAccounts = location.pathname.includes("accounts/people");
  const isAIAgents = kind === "aiAgents" || kind === "aiAgentsAlmost";

  const [datesData, setDatesData] = useState({});

  const { fromDate, byDate, delayDaysCount } = datesData;

  const gracePeriodDays = () => {
    const fromDateDt = parseToDateTime(dueDate);
    const byDateDt = parseToDateTime(delayDueDate);

    setDatesData({
      fromDate: fromDateDt
        ? formatDateLocalized(fromDateDt, "DATE_MED", { locale: language })
        : "",
      byDate: byDateDt
        ? formatDateLocalized(byDateDt, "DATE_MED", { locale: language })
        : "",
      delayDaysCount: getDaysRemaining(byDateDt),
    });
  };

  useEffect(() => {
    gracePeriodDays();
  }, [language, dueDate, delayDueDate]);

  const onClose = () => {
    if (!isGracePeriod) {
      const closeItems =
        JSON.parse(localStorage.getItem("warning-dialog")) || [];

      // The AI agents warning is closed apart from the rooms one.
      const warningItem = isAccounts
        ? "user-quota"
        : isAIAgents
          ? "ai-agent-quota"
          : "room-quota";

      const closed =
        closeItems.length > 0 ? [...closeItems, warningItem] : [warningItem];
      console.log("closed", closed);
      localStorage.setItem("warning-dialog", JSON.stringify(closed));
    }

    setIsVisible(false);
  };

  // Community has no payments page to send anyone to: the button stays a
  // plain OK there, whoever is looking at the dialog.
  const canUpgrade = isPaymentPageAvailable && !isCommunity;

  const onUpgradePlan = () => {
    onClose();

    const paymentPageUrl = "/portal-settings/payments/portal-payments";

    navigate(paymentPageUrl);
  };

  const contentForGracePeriod = (
    <>
      <Text fontWeight={700}>
        {standalone
          ? t("Common:LicenseExpiredRestriction")
          : t("Common:PlanPaymentOverdue", {
              planName: currentTariffPlanTitle,
            })}
      </Text>
      <br />
      <Text as="div">
        {standalone ? (
          <Trans
            i18nKey="GracePeriodActive"
            ns="Common"
            t={t}
            values={{
              fromDate,
              byDate,
              delayDaysCount,
            }}
            components={{
              1: <Text as="span" />,
            }}
          />
        ) : (
          <Trans t={t} i18nKey="GracePeriodActivatedInfo" ns="Common">
            Grace period activated
            <strong>
              from {{ fromDate }} to {{ byDate }}
            </strong>
            (days remaining: {{ delayDaysCount }})
          </Trans>
        )}
      </Text>
      <br />
      <Text>
        {standalone
          ? t("Common:LicenseGracePeriodInfo")
          : t("Common:GracePeriodActivatedDescription")}
      </Text>
    </>
  );

  return (
    <ModalDialog
      className={styles.dialog}
      dataTestId="invite-quota-warning-dialog"
      isLarge={isGracePeriod}
      isLoading={!tReady}
      visible={visible}
      onClose={onClose}
      displayType="modal"
      autoMaxHeight
    >
      <ModalDialog.Header>{t("Common:Warning")}</ModalDialog.Header>
      <ModalDialog.Body>
        {isGracePeriod ? (
          contentForGracePeriod
        ) : isAccounts ? (
          <UsersContent />
        ) : isAIAgents ? (
          <AiAgentsContent almost={kind === "aiAgentsAlmost"} />
        ) : (
          <RoomsContent />
        )}
      </ModalDialog.Body>
      <ModalDialog.Footer>
        <Button
          key="OKButton"
          label={canUpgrade ? t("Common:UpgradePlan") : t("Common:OKButton")}
          size="normal"
          primary
          onClick={canUpgrade ? onUpgradePlan : onClose}
          scale
          testId="invite-quota-warning-primary"
        />

        <Button
          key="CancelButton"
          label={t("Common:CancelButton")}
          size="normal"
          onClick={onClose}
          scale
          testId="invite-quota-warning-cancel"
        />
      </ModalDialog.Footer>
    </ModalDialog>
  );
};

export default inject(
  ({
    authStore,
    dialogsStore,
    currentTariffStatusStore,
    currentQuotaStore,
    settingsStore,
  }) => {
    const { isPaymentPageAvailable } = authStore;
    const { dueDate, delayDueDate, isGracePeriodRestricted, isCommunity } =
      currentTariffStatusStore;
    const { currentTariffPlanTitle } = currentQuotaStore;

    const { inviteQuotaWarningDialogVisible, setQuotaWarningDialogVisible } =
      dialogsStore;
    const { standalone } = settingsStore;

    return {
      isPaymentPageAvailable,
      isCommunity,
      currentTariffPlanTitle,
      language: authStore.language,
      visible: inviteQuotaWarningDialogVisible,
      kind: dialogsStore.quotaWarningDialogKind,
      setIsVisible: setQuotaWarningDialogVisible,
      dueDate,
      delayDueDate,
      isGracePeriod: isGracePeriodRestricted,
      standalone,
    };
  },
)(observer(withTranslation(["Payments", "Common"])(InviteQuotaWarningDialog)));
