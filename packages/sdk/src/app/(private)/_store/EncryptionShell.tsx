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

import React from "react";
import { observer } from "mobx-react";

import {
  EncryptionProvider,
  type PassphraseDialogProps,
} from "@docspace/shared/context/encryption";
import { PassphraseModal } from "@docspace/shared/dialogs/passphrase-modal";
import { KeyChangeDialog } from "@docspace/shared/dialogs/key-change-dialog";
import { useDeviceRecordPruning } from "@docspace/shared/hooks/useDeviceRecordPruning";
import { RequestAccessAgain } from "@docspace/shared/dialogs/request-access-again";
import { getSettingsFiles } from "@docspace/shared/api/files";
import {
  createSettingsReadOrder,
  onRecoveryKeyAnnounced,
} from "@docspace/shared/services/encryption/recovery-key-announcement";
import { onRecoveryKeySettingsStale } from "@docspace/shared/services/encryption/recovery-key-trust";
import { HasRecoveryKeyProvider } from "@docspace/shared/context/recovery-key";
import {
  useRecoveryKeyOfSettings,
  useRecoveryKeyTrust,
} from "@docspace/shared/hooks/useRecoveryKeyTrust";

import { useFilesListStore } from "@/app/(docspace)/_store/FilesListStore";
import { useFilesSettingsStore } from "@/app/(docspace)/_store/FilesSettingsStore";

import { useEncryptionIdentityStore } from "./EncryptionIdentityStore";
import { usePrivateRoomFilesStoreOptional } from "./PrivateRoomFilesStore";
import { useKeysManagementLink } from "../_hooks/useKeysManagementLink";
import GhostStateToastEffect from "../_components/private-shell/GhostStateToastEffect";
import DeviceSetupHintEffect from "../_components/private-shell/DeviceSetupHintEffect";
import AbortOnLockEffect from "../_components/private-shell/AbortOnLockEffect";
import FilenameRecoveryEffect from "../_components/private-shell/FilenameRecoveryEffect";
import BackfillEncryptedRoomEffect from "../_components/private-shell/BackfillEncryptedRoomEffect";
import RecoveryKeyCoverageEffect from "../_components/private-shell/RecoveryKeyCoverageEffect";
import PostUnlockGateResetEffect from "../_components/private-shell/PostUnlockGateResetEffect";
import { DisclosureBanner } from "../_components/private-shell/DisclosureBanner";

export const PassphraseDialogAdapter: React.FC<PassphraseDialogProps> = ({
  visible,
  isLoading,
  error,
  onSubmit,
  onCancel,
}) => {
  const { open: openKeysManagement } = useKeysManagementLink();
  const handleForgotPassphrase = React.useCallback(() => {
    onCancel();
    openKeysManagement();
  }, [onCancel, openKeysManagement]);

  return (
    <PassphraseModal
      visible={visible}
      isNew={false}
      isLoading={isLoading}
      externalError={error}
      onSubmit={onSubmit}
      onCancel={onCancel}
      onForgotPassphrase={handleForgotPassphrase}
    />
  );
};

// Spec: private-rooms/sdk-surface, "SDK shows nothing about the recovery key"
/** Trust of the recovery key in the SDK: decided as in the client, shown nowhere. */
export const RecoveryKeyTrustEffect = observer(() => {
  const identityStore = useEncryptionIdentityStore();
  const settingsStore = useFilesSettingsStore();
  const recoveryKey = settingsStore?.filesSettings?.recoveryKey;
  useRecoveryKeyOfSettings(
    recoveryKey,
    identityStore.ownerId ?? undefined,
    !!settingsStore?.filesSettings,
  );
  React.useEffect(() => {
    const startRead = createSettingsReadOrder();
    const readKey = async () => {
      const isLatest = startRead();
      const read = await getSettingsFiles();
      if (isLatest() && settingsStore?.filesSettings) {
        settingsStore.setFilesSettings({
          ...settingsStore.filesSettings,
          recoveryKey: read.recoveryKey,
        });
      }
      return read;
    };
    const stopAnnounced = onRecoveryKeyAnnounced(
      readKey,
      () => settingsStore?.filesSettings?.recoveryKey?.id,
    );
    // Spec: private-rooms/sdk-surface, "The SDK follows the state of the recovery key while a room is open"
    const stopStale = onRecoveryKeySettingsStale(
      () => void readKey().catch(() => undefined),
    );
    return () => {
      stopAnnounced();
      stopStale();
    };
  }, [settingsStore]);
  const disabled = recoveryKey?.state === "disabled";
  const seen = disabled || recoveryKey?.state === "active" ? recoveryKey : undefined;
  useRecoveryKeyTrust(
    seen?.id,
    seen?.publicKey,
    identityStore.ownerId ?? undefined,
    true,
    disabled,
  );
  return null;
});

// Spec: private-rooms/sdk-surface, "A user of the SDK asks for access to a file again"
export const RequestAccessAgainEffect = observer(() => {
  const { items } = useFilesListStore();
  const filesStore = usePrivateRoomFilesStoreOptional();
  if (!filesStore?.roomId) return null;
  return <RequestAccessAgain items={items} isArchived={filesStore.isArchive} />;
});

type EncryptionShellProps = { children: React.ReactNode };

const EncryptionShellInner: React.FC<EncryptionShellProps> = ({ children }) => {
  const identityStore = useEncryptionIdentityStore();
  const userKeys = identityStore.userKeys;
  const recoveryKeyState = useFilesSettingsStore()?.filesSettings?.recoveryKey?.state;

  useDeviceRecordPruning(identityStore.ownerId, identityStore.keys);

  // Spec: private-rooms/key-management, "Other tabs read the key list again after a key change"
  const handleKeysChanged = React.useCallback(() => {
    identityStore.setKeys(null);
    void identityStore.loadKeys();
  }, [identityStore]);

  return (
    <HasRecoveryKeyProvider
      value={recoveryKeyState === "active"}
      isDisabled={recoveryKeyState === "disabled"}
    >
      <EncryptionProvider
        userKeys={userKeys}
        keysLoaded={identityStore.keys !== null}
        PassphraseDialog={PassphraseDialogAdapter}
        KeyChangeDialog={KeyChangeDialog}
        onKeysChanged={handleKeysChanged}
      >
        <GhostStateToastEffect />
        <DeviceSetupHintEffect />
        <AbortOnLockEffect />
        <FilenameRecoveryEffect />
        <BackfillEncryptedRoomEffect />
        <RecoveryKeyCoverageEffect />
        <PostUnlockGateResetEffect />
        <RecoveryKeyTrustEffect />
        <DisclosureBanner />
        <RequestAccessAgainEffect />
        {children}
      </EncryptionProvider>
    </HasRecoveryKeyProvider>
  );
};

export const EncryptionShell = observer(EncryptionShellInner);

export default EncryptionShell;
