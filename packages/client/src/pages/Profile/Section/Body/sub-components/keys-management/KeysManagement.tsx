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

import { useCallback, useEffect, useState } from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Link, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { ToggleButton } from "@onlyoffice/apps-ui-kit/components/toggle-button";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { useEncryption } from "@docspace/shared/context/encryption";
import {
  useHasRecoveryKey,
  useRecoveryKeyOpensFiles,
} from "@docspace/shared/context/recovery-key";
import { activateAsButton } from "@docspace/shared/dialogs/key-dialog-keys";
import { KeyWarningBar } from "@docspace/shared/dialogs/key-warning-bar";
import {
  DEVICE_UNLOCK_MAX_AGE_MS,
  forgetDeviceUnlock,
  getDeviceUnlockWrittenAt,
} from "@docspace/shared/services/encryption/device-unlock-store";
import { broadcastLock } from "@docspace/shared/services/encryption/lock-broadcast";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";
import { getCookie } from "@onlyoffice/apps-ui-kit/utils/cookie";
import { LANGUAGE } from "@onlyoffice/apps-ui-kit/constants";
import {
  enrollPasskeyUnlock,
  hasPasskeyUnlock,
  isPasskeyUnlockAvailable,
  removePasskeyUnlock,
} from "@docspace/shared/services/encryption/passkey-unlock";
import { getBrandName } from "@docspace/shared/constants/brands";
import type { TEncryptionKeyPair } from "@docspace/shared/api/privacy/types";
import { getEncryptionKeys } from "@docspace/shared/api/privacy";

import { AutoLockSetting } from "SRC_DIR/components/AutoLockSetting/AutoLockSetting";
import { KeysList } from "./KeysList";
import RecoveryKeyBlock from "./RecoveryKeyBlock";
import { useGenerateKeyFlow } from "@docspace/shared/dialogs/key-generation";
import { useRecoverKeyFlow } from "@docspace/shared/dialogs/key-recovery";
import { useImportKeyFlow } from "./flows/useImportKeyFlow";
import { useDeleteKeyFlow } from "./flows/useDeleteKeyFlow";
import { useDeleteUnusedKeysFlow } from "./flows/useDeleteUnusedKeysFlow";
import { useExportKeyFlow } from "./flows/useExportKeyFlow";
import { useRotatePassphraseFlow } from "./flows/useRotatePassphraseFlow";
import { useResetKeysFlow } from "./flows/useResetKeysFlow";

import styles from "./KeysManagement.module.scss";

type KeysManagementProps = {
  encryptionKeys?: TEncryptionKeyPair[] | null;
  setUserEncryptionKeys?: (keys: TEncryptionKeyPair[]) => void;
  userId?: string;
  userEmail?: string;
};

const KeysManagement = ({
  encryptionKeys,
  setUserEncryptionKeys,
  userId,
  userEmail,
}: KeysManagementProps) => {
  const { t } = useTranslation(["Common"]);
  const {
    isUnlocked,
    lock,
    lockAfterKeyRemoval,
    lockAfterReseal,
    getIdentity,
    requireIdentity,
    publicKey,
  } = useEncryption();
  const hasRecoveryKey = useHasRecoveryKey();
  const recoveryKeyOpensFiles = useRecoveryKeyOpensFiles();
  /** Formatted date the remembered-device record expires, or null. */
  const [rememberedUntil, setRememberedUntil] = useState<string | null>(null);
  const [passkeyPlatformOk, setPasskeyPlatformOk] = useState(false);
  const [passkeyEnrolled, setPasskeyEnrolled] = useState(false);
  const [passkeyBusy, setPasskeyBusy] = useState(false);

  // A list that has not loaded is unknown, not empty: no key is offered
  // until the server has answered.
  // Spec: key-management, "Generate a new key"
  const keysKnown = Array.isArray(encryptionKeys);
  const hasKeys = keysKnown && encryptionKeys.length > 0;
  const offerNewKey = keysKnown && !hasKeys;
  const [keysLoadFailed, setKeysLoadFailed] = useState(false);

  useEffect(() => {
    if (!userId) {
      setRememberedUntil(null);
      return undefined;
    }
    let cancelled = false;
    void getDeviceUnlockWrittenAt(userId).then((writtenAt) => {
      if (cancelled) return;
      setRememberedUntil(
        writtenAt === null
          ? null
          : getCorrectDate(
              getCookie(LANGUAGE) || "",
              new Date(writtenAt + DEVICE_UNLOCK_MAX_AGE_MS).toISOString(),
            ),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [userId, isUnlocked]);

  const handleForgetDevice = useCallback(() => {
    if (!userId) return;
    void forgetDeviceUnlock(userId).then(() => {
      // Spec: private-rooms/key-management, "A lock reaches every tab of the user"
      broadcastLock(userId);
      setRememberedUntil(null);
      toastr.success(t("Common:DeviceUnlockForgotten"));
    });
  }, [userId, t]);

  useEffect(() => {
    let cancelled = false;
    void isPasskeyUnlockAvailable().then((ok) => {
      if (!cancelled) setPasskeyPlatformOk(ok);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setPasskeyEnrolled(false);
      return undefined;
    }
    let cancelled = false;
    void hasPasskeyUnlock(userId, publicKey ?? undefined).then((enrolled) => {
      if (!cancelled) setPasskeyEnrolled(enrolled);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, isUnlocked, publicKey]);

  const handleEnrollPasskey = useCallback(async () => {
    if (!userId || !publicKey) return;
    let identity = getIdentity();
    if (!identity) identity = await requireIdentity();
    if (!identity) return;
    setPasskeyBusy(true);
    try {
      const result = await enrollPasskeyUnlock(userId, publicKey, identity, {
        rpName: getBrandName("ProductName"),
        userName: userEmail || userId,
      });
      if (result === "ok") {
        setPasskeyEnrolled(true);
        toastr.success(t("Common:PasskeyEnabled"));
      } else if (result === "failed") {
        toastr.error(t("Common:PasskeyEnrollFailed"));
      }
    } finally {
      setPasskeyBusy(false);
    }
  }, [userId, publicKey, userEmail, getIdentity, requireIdentity, t]);

  const handleRemovePasskey = useCallback(() => {
    if (!userId) return;
    setPasskeyBusy(true);
    void removePasskeyUnlock(userId)
      .then(() => {
        setPasskeyEnrolled(false);
        toastr.success(t("Common:PasskeyDisabled"));
      })
      .finally(() => setPasskeyBusy(false));
  }, [userId, t]);

  const refreshKeysFromServer = useCallback(async () => {
    try {
      const fresh = await getEncryptionKeys();
      setUserEncryptionKeys?.(fresh ?? []);
    } catch (error) {
      console.error("Failed to refresh keys:", error);
    }
  }, [setUserEncryptionKeys]);

  const loadKeys = useCallback(async () => {
    setKeysLoadFailed(false);
    try {
      const fresh = await getEncryptionKeys();
      setUserEncryptionKeys?.(fresh ?? []);
    } catch (error) {
      console.error("Failed to load keys:", error);
      setKeysLoadFailed(true);
    }
  }, [setUserEncryptionKeys]);

  useEffect(() => {
    if (!keysKnown) void loadKeys();
    // Loaded once on mount; a failure is retried from the page.
  }, []);

  const generate = useGenerateKeyFlow({
    userId,
    accountLabel: userEmail,
    hasExistingKeys: !offerNewKey,
    refreshKeysFromServer,
  });
  const importFlow = useImportKeyFlow({
    userId,
    hasExistingKeys: !offerNewKey,
    refreshKeysFromServer,
  });
  const recover = useRecoverKeyFlow({
    userId,
    encryptionKeys,
    refreshKeysFromServer,
  });
  const reset = useResetKeysFlow({
    userId,
    encryptionKeys,
    refreshKeysFromServer,
    lockAfterKeyRemoval,
  });

  const handleForgotPassphrase = useCallback(
    (target?: TEncryptionKeyPair) => {
      if (recover.available) {
        recover.request(target);
      } else if (reset.available) {
        reset.request();
      }
    },
    [recover, reset],
  );

  const remove = useDeleteKeyFlow({
    userId,
    refreshKeysFromServer,
    lockAfterKeyRemoval,
    onForgotPassphrase: handleForgotPassphrase,
  });
  const deleteUnused = useDeleteUnusedKeysFlow({
    userId,
    encryptionKeys,
    refreshKeysFromServer,
    onForgotPassphrase: handleForgotPassphrase,
  });
  const exportFlow = useExportKeyFlow({
    onForgotPassphrase: handleForgotPassphrase,
  });
  const applyReplacedEnvelope = useCallback(
    (replaced: TEncryptionKeyPair) => {
      setUserEncryptionKeys?.(
        (encryptionKeys ?? []).map((key) =>
          key.id === replaced.id ? replaced : key,
        ),
      );
    },
    [encryptionKeys, setUserEncryptionKeys],
  );
  const rotate = useRotatePassphraseFlow({
    userId,
    refreshKeysFromServer,
    onEnvelopeReplaced: applyReplacedEnvelope,
    lockAfterReseal,
    onForgotPassphrase: handleForgotPassphrase,
  });

  const busy =
    generate.isPending ||
    importFlow.isPending ||
    remove.isPending ||
    deleteUnused.isPending ||
    exportFlow.isPending ||
    rotate.isPending ||
    recover.isPending ||
    reset.isPending;

  return (
    <div className={styles.sectionBody}>
      {/* Spec: private-rooms/key-management, "Keys management opens with an introduction" */}
      <Text as="p" className={styles.intro} dataTestId="keys_management_intro">
        {recoveryKeyOpensFiles
          ? t("Common:KeysManagementIntroWithRecoveryKey")
          : t("Common:KeysManagementIntro")}
      </Text>
      {/* A list that failed to load is reported by the block below. */}
      {!keysKnown && keysLoadFailed ? null : (
        <KeysList
          keyState={hasKeys ? (isUnlocked ? "unlocked" : "locked") : undefined}
          keys={keysKnown ? encryptionKeys : null}
          onDelete={remove.request}
          onExport={exportFlow.request}
          onRotate={rotate.request}
          isDeleting={remove.isPending}
          deletingKeyId={remove.pendingId}
          unlockAction={
            <Button
              primary
              size={ButtonSize.small}
              onClick={() => {
                void requireIdentity();
              }}
              label={t("Common:UnlockKey")}
              isDisabled={busy}
              testId="keys_unlock_button"
            />
          }
          noKeyActions={
            <>
              <Button
                primary
                size={ButtonSize.small}
                onClick={generate.request}
                label={t("Common:GenerateNewKey")}
                isLoading={generate.isPending}
                isDisabled={busy}
              />
              {importFlow.fileInput}
              <Link
                type={LinkType.action}
                fontWeight="600"
                fontSize="13px"
                isHovered
                onClick={() => {
                  if (!busy) importFlow.request();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={activateAsButton}
                dataTestId="import_key_link"
              >
                {t("Common:ImportKey")}
              </Link>
            </>
          }
        />
      )}
      {deleteUnused.unusedCount > 0 ? (
        <div className={styles.resetSection} data-testid="unused_keys_notice">
          <span className={styles.resetHint}>
            {hasRecoveryKey
              ? t("Common:UnusedEncryptionKeysNoticeWithRecoveryKey", {
                  count: deleteUnused.unusedCount,
                })
              : t("Common:UnusedEncryptionKeysNotice", {
                  count: deleteUnused.unusedCount,
                })}
          </span>
          <Button
            className={styles.resetButton}
            size={ButtonSize.small}
            onClick={deleteUnused.request}
            label={t("Common:DeleteUnusedEncryptionKeys")}
            isLoading={deleteUnused.isPending}
            isDisabled={busy}
          />
        </div>
      ) : null}
      {!keysKnown && keysLoadFailed ? (
        <div className={styles.resetSection} data-testid="keys_load_failed">
          <span className={styles.resetHint}>
            {t("Common:EncryptionKeysLoadFailed")}
          </span>
          <Button
            className={styles.resetButton}
            size={ButtonSize.small}
            onClick={loadKeys}
            label={t("Common:TryAgain")}
          />
        </div>
      ) : null}
      {/* Spec: private-rooms/key-management, "Recovery phrase has a block of its own in Keys management" */}
      {recover.available ? (
        <div className={styles.recoverySection} data-testid="recovery_section">
          <div className={styles.sectionHead}>
            <Text fontSize="16px" fontWeight={700} lineHeight="22px">
              {t("Common:RecoveryPhraseTitle")}
            </Text>
            <Text as="p" className={styles.recoveryText}>
              {t("Common:RecoveryPhraseSectionText")}
            </Text>
          </div>
          <Link
            type={LinkType.action}
            fontWeight="600"
            fontSize="13px"
            isHovered
            onClick={() => {
              if (!busy) recover.request();
            }}
            role="button"
            tabIndex={0}
            onKeyDown={activateAsButton}
            dataTestId="use_recovery_phrase_link"
          >
            {t("Common:UseRecoveryPhrase")}
          </Link>
        </div>
      ) : null}
      <RecoveryKeyBlock />
      {hasKeys ? (
        // Spec: private-rooms/key-management, "Key lock settings are grouped and explained"
        <div className={styles.deviceSection} data-testid="key_lock_section">
          <div className={styles.sectionHead}>
            <Text fontSize="16px" fontWeight={700} lineHeight="22px">
              {t("Common:KeyLock")}
            </Text>
            <Text as="p" className={styles.settingHint}>
              {t("Common:KeyLockBrowserNote")}
            </Text>
          </div>
          {/* Spec: private-rooms/key-management, "Key lock settings wait for the unlock" */}
          <div className={styles.setting}>
            <AutoLockSetting
              isDisabled={!isUnlocked}
              hint={
                <Text as="p" className={styles.settingHint}>
                  {t("Common:AutoLockHint")}
                </Text>
              }
            />
          </div>
          {passkeyPlatformOk || passkeyEnrolled ? (
            <div className={styles.setting}>
              <div className={styles.toggleRow}>
                <ToggleButton
                  className={styles.deviceToggle}
                  isChecked={passkeyEnrolled}
                  isLoading={passkeyBusy}
                  isDisabled={busy || !isUnlocked}
                  onChange={() => {
                    if (passkeyEnrolled) handleRemovePasskey();
                    else void handleEnrollPasskey();
                  }}
                  label={t("Common:PasskeyUnlockLabel")}
                  dataTestId="passkey_unlock_toggle"
                />
              </div>
              <Text as="p" className={styles.settingHint}>
                {t("Common:PasskeyUnlockHint")}
              </Text>
            </div>
          ) : null}
          {rememberedUntil ? (
            <div className={styles.deviceRow}>
              <Text fontSize="13px" dataTestId="device_remembered_until">
                {t("Common:DeviceUnlockRememberedUntil", {
                  date: rememberedUntil,
                })}
              </Text>
              {/* Spec: private-rooms/key-management, "Forget device and Lock now are offered one at a time" */}
              {isUnlocked ? null : (
                <Link
                  type={LinkType.action}
                  fontWeight="600"
                  fontSize="13px"
                  isHovered
                  onClick={() => {
                    if (!busy) handleForgetDevice();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={activateAsButton}
                  dataTestId="forget_device_link"
                >
                  {t("Common:ForgetDeviceButton")}
                </Link>
              )}
            </div>
          ) : null}
          {isUnlocked ? (
            <div className={styles.setting}>
              <Link
                type={LinkType.action}
                fontWeight="600"
                fontSize="13px"
                isHovered
                onClick={() => {
                  if (busy) return;
                  lock();
                  setRememberedUntil(null);
                  toastr.success(t("Common:EncryptionLocked"));
                }}
                role="button"
                tabIndex={0}
                onKeyDown={activateAsButton}
                dataTestId="lock_now_link"
              >
                {t("Common:LockNow")}
              </Link>
              <Text as="p" className={styles.settingHint}>
                {t("Common:LockNowHint")}
              </Text>
            </div>
          ) : null}
        </div>
      ) : null}
      {reset.available ? (
        // Spec: private-rooms/key-management, "Reset all keys with a typed token"
        <div className={styles.resetBlock} data-testid="reset_keys_block">
          <KeyWarningBar
            danger
            title={t("Common:ResetEncryptionKeysTitle")}
            text={
              hasRecoveryKey
                ? t("Common:ResetEncryptionKeysHintWithRecoveryKey")
                : t("Common:ResetEncryptionKeysHint")
            }
            action={
              <Button
                size={ButtonSize.small}
                onClick={reset.request}
                label={t("Common:ResetKey")}
                isLoading={reset.isPending}
                isDisabled={busy}
              />
            }
          />
        </div>
      ) : null}
      {generate.modals}
      {importFlow.modals}
      {recover.modals}
      {remove.modals}
      {deleteUnused.modals}
      {exportFlow.modals}
      {rotate.modals}
      {reset.modals}
    </div>
  );
};

export default inject(({ userStore }: TStore) => {
  const { encryptionKeys, setUserEncryptionKeys, user } = userStore;
  return {
    encryptionKeys,
    setUserEncryptionKeys,
    userId: user?.id ? String(user.id) : undefined,
    userEmail: user?.email,
  };
})(observer(KeysManagement));
