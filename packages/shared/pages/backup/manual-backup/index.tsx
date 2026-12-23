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

"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import classNames from "classnames";
import { TFunction } from "i18next";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { Button } from "@onlyoffice/apps-ui-kit/components/button";
import { Link, LinkTarget } from "@onlyoffice/apps-ui-kit/components/link";
import { RadioButton } from "@onlyoffice/apps-ui-kit/components/radio-button";
import { startBackup } from "../../../api/portal";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { BackupStorageLocalKey, BackupStorageType } from "../../../enums";
import StatusMessage from "@onlyoffice/apps-ui-kit/components/status-message";
import SocketHelper, {
  SocketEvents,
  TSocketListener,
} from "@onlyoffice/apps-ui-kit/utils/socket";
import { OPERATIONS_NAME } from "../../../constants";
import OperationsProgressButton from "@onlyoffice/apps-ui-kit/components/operations-progress-button";
import DataBackupLoader from "../../../skeletons/backup/DataBackup";
import { getBackupProgressInfo, getErrorInfo } from "../../../utils/common";
import { getFromLocalStorage } from "../../../utils";
import {
  isUnconfirmedTopUp,
  localizeTopUpError,
  readWalletCredits,
  TopUpError,
  topUpWallet,
} from "../../../utils/topUpWallet";
import { useDidMount } from "../../../hooks/useDidMount";

import { ThirdPartyModule } from "./sub-components/ThirdPartyModule";
import { RoomsModule } from "./sub-components/RoomsModule";
import { ThirdPartyStorageModule } from "./sub-components/ThirdPartyStorageModule";

import type { ManualBackupProps, TStorageType } from "./ManualBackup.types";
import {
  DOCUMENTS,
  TEMPORARY_STORAGE,
  THIRD_PARTY_RESOURCE,
  THIRD_PARTY_STORAGE,
} from "./ManualBackup.constants";
import styles from "./ManualBackup.module.scss";
import { combineUrl } from "../../../utils/combineUrl";
import NoteComponent from "../sub-components/NoteComponent";
import PrivateRoomsBackupWarning from "../sub-components/PrivateRoomsBackupWarning";
import { cancelBackup } from "../../../api/backup";

const getPaymentError = (
  t: TFunction,
  isPayer: boolean | undefined,
  walletCustomerEmail: string | null,
  backupPrice: number,
) => {
  const onClickWalletUrl = () => {
    const walletPageUrl = combineUrl(
      "/portal-settings",
      `/payments/wallet?open=true&price=${Math.ceil(backupPrice).toString()}`,
    );

    window.DocSpace.navigate(walletPageUrl);
  };

  return isPayer ? (
    <Trans
      t={t}
      ns="Common"
      i18nKey="InsufficientFundsWithTopUp"
      components={{
        1: (
          <Link
            tag="a"
            onClick={onClickWalletUrl}
            color="accent"
            dataTestId="insufficient-funds-top-up-link"
          />
        ),
      }}
    />
  ) : (
    <Trans
      t={t}
      ns="Common"
      i18nKey="InsufficientFundsWithContact"
      values={{ email: walletCustomerEmail }}
      components={{
        1: (
          <Link
            key="contact-payer-link"
            tag="a"
            color="accent"
            href={`mailto:${walletCustomerEmail}`}
            dataTestId="insufficient-funds-contact-link"
          />
        ),
      }}
    />
  );
};

const ManualBackup = ({
  isInitialLoading,
  buttonSize,
  temporaryLink,
  dataBackupUrl,
  pageIsDisabled,
  isNotPaidPeriod,
  currentColorScheme,
  downloadingProgress,
  isBackupProgressVisible,
  basePath,
  isEmptyContentBeforeLoader,
  isErrorPath,
  newPath,
  providers,
  accounts,
  selectedThirdPartyAccount,
  setBasePath,
  setNewPath,
  settingsFileSelector,
  toDefault,
  isFormReady,
  currentDeviceType,
  maxWidth,
  removeItem,
  isValidForm = false,
  deleteThirdPartyDialogVisible,
  connectDialogVisible,
  isTheSameThirdPartyAccount,
  connectedThirdPartyAccount,
  isNeedFilePath = false,
  thirdPartyStorage,
  formSettings,
  errorsFieldsBeforeSafe,
  defaultRegion,
  storageRegions,
  setThirdPartyProviders,
  deleteThirdParty,
  setThirdPartyAccountsInfo,
  setSelectedThirdPartyAccount,
  setDeleteThirdPartyDialogVisible,
  openConnectWindow,
  deleteValueFormSetting,
  setRequiredFormSettings,
  addValueInFormSettings,
  setCompletedFormFields,
  setTemporaryLink,
  getStorageParams,
  clearLocalStorage,
  saveToLocalStorage,
  setDownloadingProgress,
  setConnectedThirdPartyAccount,
  setConnectDialogVisible,
  setIsThirdStorageChanged,

  errorInformation,
  isManagement = false,
  showPrivateRoomsWarning = false,

  backupProgressError,
  setBackupProgressError,
  setIsBackupProgressVisible,
  isPayer,
  walletCustomerEmail,
  isThirdPartyAvailable,
  backupServicePrice,
  isBackupPricedInWalletCurrency = true,
  isBackupPaid = false,
  isFreeBackupsLimitReached = false,
  disabledCreatePublicRoom = false,
  setBackupProgressWarning,
  backupProgressWarning,
  walletBalance = 0,
  walletCodeCurrency,
  isCardLinked = false,
  isDelayedPaymentMethod = false,
  fetchWalletBalance,
  onOpenTopUpDialog,
}: ManualBackupProps) => {
  const { t } = useTranslation(["Common"]);

  const [storageType, setStorageType] =
    useState<TStorageType>(TEMPORARY_STORAGE);

  const [errorMessage, setErrorMessage] = useState<string | React.ReactNode>(
    "",
  );

  const [showCancelOperation, setShowCancelOperation] = useState(false);
  const [isCancelOperation, setIsCancelOperation] = useState(false);
  const [isToppingUp, setIsToppingUp] = useState(false);
  const isTopUpUnconfirmedRef = useRef(false);

  const isChargeableBackup = isBackupPaid && isFreeBackupsLimitReached;
  const isBalanceInsufficient =
    isChargeableBackup &&
    !!backupServicePrice &&
    isBackupPricedInWalletCurrency &&
    walletBalance < backupServicePrice;

  const isDelayedPaymentTopUp =
    isBalanceInsufficient &&
    isPayer &&
    isDelayedPaymentMethod &&
    !!onOpenTopUpDialog;

  const isTopUpBeforeCopy =
    isBalanceInsufficient && isPayer && isCardLinked && !isDelayedPaymentTopUp;

  const isTopUpDialogBeforeCopy =
    isBalanceInsufficient && !isCardLinked && !!onOpenTopUpDialog;

  const isCopyBlocked = isBalanceInsufficient && isCardLinked && !isPayer;

  // Memoized: StatusMessage replays its show animation whenever the message
  // identity changes, so a fresh element on every render makes it blink.
  const insufficientFundsMessage = useMemo(
    () =>
      isCopyBlocked
        ? getPaymentError(
            t,
            false,
            walletCustomerEmail ?? "",
            backupServicePrice ?? 0,
          )
        : "",
    [isCopyBlocked, t, walletCustomerEmail, backupServicePrice],
  );

  const topUpAmount = Math.ceil((backupServicePrice ?? 0) - walletBalance);

  const getCopyButtonLabel = () => {
    if (isDelayedPaymentTopUp) return t("Common:TopUpWallet");
    if (isTopUpBeforeCopy || isTopUpDialogBeforeCopy)
      return t("Common:TopUpAndMakeCopy");
    return undefined;
  };

  const copyButtonLabel = getCopyButtonLabel();

  const refreshWalletBalance = async () => {
    try {
      await fetchWalletBalance?.(true);
    } catch (error) {
      console.error(error);
    }
  };

  // After a payment nobody confirmed the balance on the page cannot be trusted:
  // it keeps the old value when its refresh fails. So the wallet is read again
  // before the next charge, and nothing is charged until that read succeeds. A
  // balance still too low does not prove that the payment failed: it can arrive
  // later, so a decline of the next one keeps the mark.
  const getMissingAmount = async () => {
    if (!isTopUpUnconfirmedRef.current) return topUpAmount;

    const credits = await readWalletCredits();
    if (credits === null) throw new TopUpError("unconfirmed");

    return Math.ceil((backupServicePrice ?? 0) - credits);
  };

  const topUpIfNeeded = async () => {
    if (isDelayedPaymentTopUp || isTopUpDialogBeforeCopy) {
      onOpenTopUpDialog?.();
      return false;
    }

    if (!isTopUpBeforeCopy) {
      // The balance was too low when the mark was set, so the money has arrived.
      if (backupServicePrice && walletBalance >= backupServicePrice)
        isTopUpUnconfirmedRef.current = false;

      return true;
    }

    setIsToppingUp(true);

    try {
      const amount = await getMissingAmount();
      if (amount > 0) await topUpWallet(amount, walletCodeCurrency || "USD");

      isTopUpUnconfirmedRef.current = false;
      // The button stays locked until the balance is refreshed: with the old one
      // it would offer the same top-up again.
      await refreshWalletBalance();

      return true;
    } catch (error) {
      if (isUnconfirmedTopUp(error)) isTopUpUnconfirmedRef.current = true;

      toastr.error(localizeTopUpError(error, t) as Error);
      await refreshWalletBalance();

      return false;
    } finally {
      setIsToppingUp(false);
    }
  };

  const isCheckedTemporaryStorage = storageType === TEMPORARY_STORAGE;
  const isCheckedDocuments = storageType === DOCUMENTS;
  const isCheckedThirdParty = storageType === THIRD_PARTY_RESOURCE;
  const isCheckedThirdPartyStorage = storageType === THIRD_PARTY_STORAGE;

  useDidMount(() => {
    const saveStorageType = getFromLocalStorage<TStorageType>(
      BackupStorageLocalKey.StorageType,
    );

    if (pageIsDisabled) {
      clearLocalStorage();
      return;
    }

    if (saveStorageType && !isNotPaidPeriod) setStorageType(saveStorageType);
  });

  useEffect(() => {
    const onBackupProgress: TSocketListener<SocketEvents.BackupProgress> = (
      opt,
    ) => {
      const options = getBackupProgressInfo(
        opt,
        t,
        setDownloadingProgress,
        setTemporaryLink,
        setShowCancelOperation,
        showCancelOperation,
      );

      if (!options) return;

      const { error, success, warning } = options;

      if (error) {
        toastr.error(error);
        setBackupProgressError(error);
      }

      if (warning) {
        setBackupProgressWarning(warning);
      }

      if (success) toastr.success(success);
    };

    SocketHelper?.on(SocketEvents.BackupProgress, onBackupProgress);

    return () => {
      SocketHelper?.off(SocketEvents.BackupProgress, onBackupProgress);
    };
  }, [
    setDownloadingProgress,
    setTemporaryLink,
    setBackupProgressError,
    setBackupProgressWarning,
    t,
  ]);

  const onMakeTemporaryBackup = async () => {
    if (!(await topUpIfNeeded())) return;

    setErrorMessage("");
    setBackupProgressError("");
    setBackupProgressWarning("");
    clearLocalStorage();
    localStorage.setItem(
      BackupStorageLocalKey.StorageType,
      JSON.stringify(TEMPORARY_STORAGE),
    );

    setDownloadingProgress(0);
    setIsBackupProgressVisible(true);
    setIsCancelOperation(false);
    setShowCancelOperation(false);

    try {
      await startBackup(
        `${BackupStorageType.TemporaryModuleType}`,
        null,
        false,
        isManagement,
      );
      setShowCancelOperation(true);
    } catch (err) {
      let customText;

      const knownError = err as {
        response?: { status: number; data: { error: { message: string } } };
        statusText?: string;
        message?: string;
      };

      if (knownError?.response?.status === 402 && backupServicePrice) {
        customText = getPaymentError(
          t,
          isPayer ?? false,
          walletCustomerEmail ?? "",
          backupServicePrice,
        );
      }

      const message = getErrorInfo(err, t, customText);
      setErrorMessage(message);
      setBackupProgressError("error");
      setDownloadingProgress(100);
      console.error(err);
    }
  };

  const onClickDownloadBackup = () => {
    const url = window.location.origin;
    const downloadUrl = `${url}${temporaryLink}`;
    window.open(downloadUrl, "_self");
  };

  const onClickShowStorage = (
    e: React.MouseEvent<HTMLInputElement> | React.ChangeEvent<HTMLInputElement>,
  ) => {
    const name = e.currentTarget.name as TStorageType;

    setStorageType(name);
  };

  const onMakeCopy = async (
    selectedFolder: string | number,
    moduleName: string,
    moduleType: string,
    selectedStorageId?: string,
    selectedStorageTitle?: string,
  ) => {
    if (!(await topUpIfNeeded())) return;

    clearLocalStorage();

    setErrorMessage("");
    setBackupProgressError("");
    setBackupProgressWarning("");

    const storageParams = getStorageParams(
      isCheckedThirdPartyStorage,
      selectedFolder,
      selectedStorageId,
    );

    const folderId = isCheckedThirdPartyStorage
      ? selectedStorageId
      : selectedFolder;

    saveToLocalStorage(
      isCheckedThirdPartyStorage,
      moduleName,
      folderId,
      selectedStorageTitle,
    );

    setDownloadingProgress(0);
    setIsBackupProgressVisible(true);
    setIsCancelOperation(false);
    setShowCancelOperation(false);

    try {
      await startBackup(moduleType, storageParams, false, isManagement);

      setShowCancelOperation(true);
      setTemporaryLink("");
    } catch (err) {
      let customText;

      const knownError = err as {
        response?: { status: number; data: { error: { message: string } } };
        statusText?: string;
        message?: string;
      };

      if (knownError?.response?.status === 402 && backupServicePrice) {
        customText = getPaymentError(
          t,
          isPayer ?? false,
          walletCustomerEmail ?? "",
          backupServicePrice,
        );
      }

      const message = getErrorInfo(err, t, customText);
      setErrorMessage(message);
      setBackupProgressError("error");
      setDownloadingProgress(100);
      console.error(err);
    }
  };

  const isMaxProgress = downloadingProgress === 100;

  const commonRadioButtonProps = {
    fontSize: "13px",
    fontWeight: 600,
    value: "value",
    className: classNames(styles.backupRadioButton, "backup_radio-button"),
    onClick: onClickShowStorage,
  };

  const commonModulesProps = {
    isMaxProgress,
    onMakeCopy,
    buttonSize,
    copyButtonLabel,
    isToppingUp,
    isCopyBlocked,
  };

  const onCancelOperation = async () => {
    setShowCancelOperation(false);
    setIsCancelOperation(true);
    const res = await cancelBackup();

    if (!res) {
      setIsCancelOperation(false);
      setShowCancelOperation(true);
    }
  };

  if (isEmptyContentBeforeLoader && !isInitialLoading) return null;

  if (isInitialLoading) return <DataBackupLoader />;

  const mainDisabled = !isMaxProgress || pageIsDisabled || isCopyBlocked;
  const additionalDisabled =
    !isMaxProgress || isNotPaidPeriod || pageIsDisabled || isCopyBlocked;
  const isDownloadButton =
    temporaryLink && temporaryLink.length > 0 && isMaxProgress;
  const isCreateButtonDisabled = mainDisabled && !isDownloadButton;

  return (
    <div className={styles.manualBackup} data-testid="manual-backup-wrapper">
      <StatusMessage
        message={
          errorMessage ||
          insufficientFundsMessage ||
          errorInformation ||
          backupProgressWarning
        }
        isWarning={!!backupProgressWarning && !insufficientFundsMessage}
      />
      <div
        className={classNames(
          styles.backupModulesHeaderWrapper,
          "backup_modules-header_wrapper",
        )}
      >
        <Text
          className={classNames(
            styles.backupModulesDescription,
            "backup_modules-description",
          )}
        >
          {t("Common:ManualBackupDescription")}
        </Text>
        {!isManagement ? (
          <Link
            className={classNames(styles.linkLearnMore, "link-learn-more")}
            href={dataBackupUrl}
            target={LinkTarget.blank}
            fontSize="13px"
            color={currentColorScheme?.main?.accent ?? undefined}
            isHovered
            dataTestId="creating_backup_learn_link"
          >
            {t("Common:LearnMore")}
          </Link>
        ) : null}
      </div>
      <PrivateRoomsBackupWarning
        isVisible={showPrivateRoomsWarning}
        className={styles.privateRoomsNotice}
      />

      <div className={styles.modules}>
        <div
          className={classNames(styles.modules, {
            [styles.isDisabled]: mainDisabled,
          })}
        >
          <RadioButton
            key={0}
            id="temporary-storage"
            label={t("Common:TemporaryStorage")}
            name={TEMPORARY_STORAGE}
            isChecked={isCheckedTemporaryStorage}
            isDisabled={isCreateButtonDisabled}
            {...commonRadioButtonProps}
            testId="temporary_storage_radio_button"
          />
          <Text
            className={classNames(
              styles.backupDescription,
              "backup-description",
            )}
          >
            {t("Common:TemporaryStorageDescription")}
          </Text>
          {isCheckedTemporaryStorage ? (
            <>
              <div
                className={classNames(
                  styles.manualBackupButtons,
                  "manual-backup_buttons",
                )}
              >
                <Button
                  id="create-button"
                  label={copyButtonLabel ?? t("Common:Create")}
                  onClick={onMakeTemporaryBackup}
                  primary
                  isDisabled={mainDisabled || isToppingUp}
                  isLoading={isToppingUp}
                  size={buttonSize}
                  testId="create_temporary_backup_button"
                />
                {isDownloadButton ? (
                  <Button
                    id="download-copy"
                    label={t("Common:DownloadCopy")}
                    onClick={onClickDownloadBackup}
                    // isDisabled={pageIsDisabled}
                    size={buttonSize}
                    style={{ marginInlineStart: "8px" }}
                    testId="download_temporary_copy_button"
                  />
                ) : null}
                {!isMaxProgress ? (
                  <Button
                    label={`${t("Common:CopyOperation")} ...`}
                    isDisabled
                    size={buttonSize}
                    style={{ marginInlineStart: "8px" }}
                    testId="copy_temporary_operation_button"
                  />
                ) : null}
              </div>
              <NoteComponent
                isVisible={Boolean(isBackupPaid && isFreeBackupsLimitReached)}
              />
            </>
          ) : null}
        </div>
      </div>
      <div
        className={classNames(styles.modules, {
          [styles.isDisabled]: additionalDisabled,
        })}
      >
        <RadioButton
          id="backup-room"
          label={t("Common:RoomsModule")}
          name={DOCUMENTS}
          key={1}
          isChecked={isCheckedDocuments}
          isDisabled={additionalDisabled}
          {...commonRadioButtonProps}
          testId="backup_room_radio_button"
        />
        <Text
          className={classNames(
            styles.backupDescription,
            "backup-description module-documents",
            { [styles.disabled]: additionalDisabled },
          )}
        >
          {t("Common:RoomsModuleDescription", {
            roomName: t("Common:Files"),
          })}
        </Text>
        {isCheckedDocuments ? (
          <RoomsModule
            newPath={newPath}
            basePath={basePath}
            isErrorPath={isErrorPath}
            toDefault={toDefault}
            setBasePath={setBasePath}
            setNewPath={setNewPath}
            settingsFileSelector={settingsFileSelector}
            {...commonModulesProps}
            currentDeviceType={currentDeviceType}
            maxWidth={maxWidth}
            isBackupPaid={isBackupPaid}
            isFreeBackupsLimitReached={isFreeBackupsLimitReached}
            disabledCreatePublicRoom={disabledCreatePublicRoom}
          />
        ) : null}
      </div>

      <div
        className={classNames(styles.modules, {
          [styles.isDisabled]: additionalDisabled,
        })}
      >
        <RadioButton
          id="third-party-resource"
          label={t("Common:ThirdPartyResource")}
          name={THIRD_PARTY_RESOURCE}
          key={2}
          isChecked={isCheckedThirdParty}
          isDisabled={additionalDisabled}
          {...commonRadioButtonProps}
          testId="third_party_resource_radio_button"
        />
        <Text
          className={classNames(styles.backupDescription, "backup-description")}
        >
          {t("Common:ThirdPartyResourceDescription")}
        </Text>
        {isCheckedThirdParty ? (
          <ThirdPartyModule
            newPath={newPath}
            accounts={accounts}
            basePath={basePath}
            providers={providers}
            removeItem={removeItem}
            isErrorPath={isErrorPath}
            connectDialogVisible={connectDialogVisible}
            filesSelectorSettings={settingsFileSelector}
            selectedThirdPartyAccount={selectedThirdPartyAccount}
            connectedThirdPartyAccount={connectedThirdPartyAccount}
            isTheSameThirdPartyAccount={isTheSameThirdPartyAccount}
            deleteThirdPartyDialogVisible={deleteThirdPartyDialogVisible}
            setBasePath={setBasePath}
            toDefault={toDefault}
            setNewPath={setNewPath}
            deleteThirdParty={deleteThirdParty}
            openConnectWindow={openConnectWindow}
            clearLocalStorage={clearLocalStorage}
            setThirdPartyProviders={setThirdPartyProviders}
            setConnectDialogVisible={setConnectDialogVisible}
            setThirdPartyAccountsInfo={setThirdPartyAccountsInfo}
            setSelectedThirdPartyAccount={setSelectedThirdPartyAccount}
            setConnectedThirdPartyAccount={setConnectedThirdPartyAccount}
            setDeleteThirdPartyDialogVisible={setDeleteThirdPartyDialogVisible}
            isBackupPaid={isBackupPaid}
            isFreeBackupsLimitReached={isFreeBackupsLimitReached}
            {...commonModulesProps}
          />
        ) : null}
      </div>
      <div
        className={classNames(styles.modules, {
          [styles.isDisabled]: additionalDisabled,
        })}
      >
        <RadioButton
          id="third-party-storage"
          label={t("Common:ThirdPartyStorage")}
          name={THIRD_PARTY_STORAGE}
          key={3}
          isChecked={isCheckedThirdPartyStorage}
          isDisabled={additionalDisabled}
          {...commonRadioButtonProps}
          testId="third_party_storage_radio_button"
        />
        <Text
          className={classNames(styles.backupDescription, "backup-description")}
        >
          {t("Common:ThirdPartyStorageDescription")}
        </Text>
        {isCheckedThirdPartyStorage ? (
          <ThirdPartyStorageModule
            isValidForm={isValidForm}
            formSettings={formSettings}
            defaultRegion={defaultRegion}
            storageRegions={storageRegions}
            isNeedFilePath={isNeedFilePath}
            thirdPartyStorage={thirdPartyStorage}
            errorsFieldsBeforeSafe={errorsFieldsBeforeSafe}
            isFormReady={isFormReady}
            deleteValueFormSetting={deleteValueFormSetting}
            setCompletedFormFields={setCompletedFormFields}
            addValueInFormSettings={addValueInFormSettings}
            setRequiredFormSettings={setRequiredFormSettings}
            setIsThirdStorageChanged={setIsThirdStorageChanged}
            isMaxProgress={isMaxProgress}
            onMakeCopy={onMakeCopy}
            buttonSize={buttonSize}
            isThirdPartyAvailable={isThirdPartyAvailable ?? true}
            isBackupPaid={isBackupPaid}
            isFreeBackupsLimitReached={isFreeBackupsLimitReached}
          />
        ) : null}
      </div>

      {isBackupProgressVisible ? (
        <OperationsProgressButton
          operationsAlert={Boolean(backupProgressError)}
          operationsCompleted={downloadingProgress === 100}
          operationsCanceled={isCancelOperation}
          operations={[
            {
              label: isCancelOperation
                ? t("Common:CanceledOperation", {
                    operationName: t("Common:Backup"),
                  })
                : downloadingProgress === 100
                  ? t("Common:Backup")
                  : downloadingProgress === 0
                    ? t("Common:PreparingBackup")
                    : t("Common:BackupProgress", {
                        progress: downloadingProgress,
                      }),
              percent: downloadingProgress,
              operation: OPERATIONS_NAME.backup,
              alert: false,
              completed: false,
            },
          ]}
          cancelUpload={onCancelOperation}
          showCancelButton={!isCancelOperation && showCancelOperation}
          clearOperationsData={() => setIsBackupProgressVisible(false)}
        />
      ) : null}
    </div>
  );
};

export default ManualBackup;

