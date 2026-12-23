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

import React, { useEffect, useLayoutEffect, useState } from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { isManagement } from "@docspace/shared/utils/common";
import ManualBackup from "@docspace/shared/pages/backup/manual-backup";
import type { ThirdPartyAccountType } from "@docspace/shared/types";
import { getBackupsCount } from "@docspace/shared/api/backup";
import { BACKUP_SERVICE } from "@onlyoffice/apps-ui-kit/billing/constants";

import ClientSimpleTopUpDialog from "SRC_DIR/components/EmptyContainer/sub-components/EmptyViewContainer/ClientSimpleTopUpDialog";
import { setDocumentTitle } from "SRC_DIR/helpers/utils";

import type {
  ExternalManualBackupProps,
  ManualBackupWrapperProps,
} from "./ManualBackup.types";

const ManualBackupWrapper = ({
  isNotPaidPeriod,
  resetDownloadingProgress,
  setConnectedThirdPartyAccount,
  setBackupsCount,
  setIsInited,
  isBackupPaid,
  setDownloadingProgress,
  isEmptyContentBeforeLoader,
  isInitialLoading,
  setIsEmptyContentBeforeLoader,
  fetchWalletBalance,
  language,
  refreshPayerInfo,
  refreshBackupService,
  ensureAppsLoaded,
  ...props
}: ManualBackupWrapperProps) => {
  const { t } = useTranslation(["Settings", "Common"]);

  const [isTopUpVisible, setIsTopUpVisible] = useState(false);

  useLayoutEffect(() => {
    setDocumentTitle(t("Common:DataBackup"));
  }, [setDocumentTitle, t]);

  // The apps decide which folders the room selector offers; an unpaid portal
  // can only download a backup, so it never opens that selector.
  useEffect(() => {
    if (isNotPaidPeriod) return;
    ensureAppsLoaded();
  }, [ensureAppsLoaded, isNotPaidPeriod]);

  useEffect(() => {
    if (isNotPaidPeriod) return setIsEmptyContentBeforeLoader(false);
  }, []);

  useEffect(() => {
    return () => {
      resetDownloadingProgress();
      setIsInited(false);
    };
  }, []);

  const updateDownloadingProgress = async (progress: number) => {
    if (progress === 100 && isBackupPaid) {
      const backupsCount = await getBackupsCount();
      setBackupsCount(backupsCount);
      await fetchWalletBalance?.(true);
    }

    setDownloadingProgress(progress);
  };

  return (
    <>
      <ManualBackup
        isNotPaidPeriod={isNotPaidPeriod}
        isInitialLoading={isInitialLoading}
        isEmptyContentBeforeLoader={isEmptyContentBeforeLoader}
        setConnectedThirdPartyAccount={setConnectedThirdPartyAccount}
        setDownloadingProgress={updateDownloadingProgress}
        isBackupPaid={isBackupPaid}
        fetchWalletBalance={fetchWalletBalance}
        onOpenTopUpDialog={() => setIsTopUpVisible(true)}
        {...props}
      />
      {isTopUpVisible ? (
        <ClientSimpleTopUpDialog
          visible={isTopUpVisible}
          onClose={() => setIsTopUpVisible(false)}
          onConfirm={async () => {
            await Promise.all([
              refreshPayerInfo?.(true),
              refreshBackupService?.(),
            ]);
          }}
          service={BACKUP_SERVICE}
          language={language}
        />
      ) : null}
    </>
  );
};

export default inject(
  ({
    backup,
    filesSelectorInput,
    settingsStore,
    dialogsStore,
    currentTariffStatusStore,
    thirdPartyStore,
    filesSettingsStore,
    currentQuotaStore,
    paymentStore,
    clientLoadingStore,
    authStore,
    appsStore,
  }: TStore) => {
    const {
      accounts,
      isValidForm,
      formSettings,
      temporaryLink,
      storageRegions,
      errorInformation,
      thirdPartyStorage,
      defaultFormSettings,
      downloadingProgress,
      errorsFieldsBeforeSafe,
      isBackupProgressVisible,
      selectedThirdPartyAccount,
      isTheSameThirdPartyAccount,
      connectedThirdPartyAccount,

      backupProgressError,
      backupProgressWarning,
      setIsBackupProgressVisible,
      setBackupProgressError,
      setBackupProgressWarning,
      isFormReady,
      setTemporaryLink,
      getStorageParams,
      clearLocalStorage,
      saveToLocalStorage,

      resetDownloadingProgress,
      setCompletedFormFields,
      addValueInFormSettings,
      setDownloadingProgress,
      deleteValueFormSetting,
      setRequiredFormSettings,
      setIsThirdStorageChanged,
      setThirdPartyAccountsInfo,
      setSelectedThirdPartyAccount,
      setConnectedThirdPartyAccount,
      setBackupsCount,
      setIsInited,

      backupPageEnable,
      backupsCount,

      isEmptyContentBeforeLoader,
      setIsEmptyContentBeforeLoader,
      isInitialError,
    } = backup;

    const {
      isPayer,
      backupServicePrice,
      isBackupPricedInWalletCurrency,
      walletBalance,
      walletCodeCurrency,
      isCardLinkedToPortal,
      handleServiceQuota,
    } = paymentStore;
    const {
      newPath,
      basePath,
      isErrorPath,
      toDefault,
      setBasePath,
      setNewPath,
    } = filesSelectorInput;

    const { dataBackupUrl, currentDeviceType, currentColorScheme, portals } =
      settingsStore;

    const {
      removeItem: storeItem,
      connectDialogVisible,
      deleteThirdPartyDialogVisible,
      setConnectDialogVisible,
      setDeleteThirdPartyDialogVisible,
    } = dialogsStore;

    const {
      isNotPaidPeriod,
      walletCustomerEmail,
      fetchPayerInfo,
      isDelayedPaymentMethod,
    } = currentTariffStatusStore;

    const {
      providers,
      deleteThirdParty,
      setThirdPartyProviders,
      openConnectWindow,
    } = thirdPartyStore;
    const { isBackupPaid, isThirdPartyAvailable, maxFreeBackups } =
      currentQuotaStore;

    const {
      getIcon,
      filesSettings,
      isExternalShareRestricted,
      externalShareApplyToRooms,
    } = filesSettingsStore;
    const { language } = authStore;

    const { showPortalSettingsLoader } = clientLoadingStore;

    const pageIsDisabled = isManagement()
      ? portals?.length === 1 || !backupPageEnable
      : false;

    // TODO: fix may be an empty object!!!
    const removeItem = (selectedThirdPartyAccount ??
      storeItem ??
      {}) as ThirdPartyAccountType;

    const settingsFileSelector = {
      getIcon,
      filesSettings,
      withRoomsTreeFolder: appsStore.isInstalled("ai-rooms"),
      withFormsTreeFolder: appsStore.isInstalled("ai-forms"),
    };

    const defaultRegion =
      defaultFormSettings && "region" in defaultFormSettings
        ? (defaultFormSettings.region as string)
        : "";

    const colorScheme = currentColorScheme ?? undefined;

    const backupCount = backupsCount ?? 0;
    const isFreeBackupsLimitReached =
      maxFreeBackups > 0 ? backupCount >= maxFreeBackups : true;
    return {
      ensureAppsLoaded: appsStore.ensureLoaded,
      showPrivateRoomsWarning: appsStore.isPrivateRoomsSectionAvailable,

      // backup
      accounts,
      isValidForm,
      formSettings,
      temporaryLink,
      storageRegions,
      thirdPartyStorage,
      defaultRegion,
      errorInformation,
      downloadingProgress,
      errorsFieldsBeforeSafe,
      isBackupProgressVisible,
      selectedThirdPartyAccount,
      isTheSameThirdPartyAccount,
      connectedThirdPartyAccount,

      removeItem,
      backupProgressError,
      backupProgressWarning,
      setIsBackupProgressVisible,
      setBackupProgressError,
      setBackupProgressWarning,

      isFormReady,
      setTemporaryLink,
      getStorageParams,
      clearLocalStorage,
      saveToLocalStorage,

      resetDownloadingProgress,
      setCompletedFormFields,
      addValueInFormSettings,
      setDownloadingProgress,
      deleteValueFormSetting,
      setRequiredFormSettings,
      setIsThirdStorageChanged,
      setThirdPartyAccountsInfo,
      setSelectedThirdPartyAccount,
      setConnectedThirdPartyAccount,

      isEmptyContentBeforeLoader,
      setIsEmptyContentBeforeLoader,
      isInitialError,

      // filesSelectorInput
      newPath,
      basePath,
      isErrorPath,
      toDefault,
      setBasePath,
      setNewPath,

      // settingsStore
      dataBackupUrl: dataBackupUrl ?? "",
      pageIsDisabled,
      currentDeviceType,
      currentColorScheme: colorScheme,

      // dialogsStore
      connectDialogVisible,
      deleteThirdPartyDialogVisible,
      setConnectDialogVisible,
      setDeleteThirdPartyDialogVisible,

      // currentTariffStatusStore
      isNotPaidPeriod,

      // currentQuotaStore
      isBackupPaid,

      // thirdPartyStore
      providers,
      deleteThirdParty,
      setThirdPartyProviders,
      openConnectWindow,
      // filesSettingsStore
      settingsFileSelector,
      disabledCreatePublicRoom:
        isExternalShareRestricted && externalShareApplyToRooms,

      setBackupsCount,

      setIsInited,

      isPayer,
      walletCustomerEmail,
      isThirdPartyAvailable,

      backupServicePrice,
      isBackupPricedInWalletCurrency,
      isFreeBackupsLimitReached,

      walletBalance,
      walletCodeCurrency,
      isCardLinked: isCardLinkedToPortal,
      isDelayedPaymentMethod,
      fetchWalletBalance: paymentStore.fetchWalletBalance,

      language,
      refreshPayerInfo: fetchPayerInfo,
      refreshBackupService: handleServiceQuota,

      // clientLoadingStore
      isInitialLoading: showPortalSettingsLoader,
    };
  },
)(observer(ManualBackupWrapper as React.FC<ExternalManualBackupProps>));

