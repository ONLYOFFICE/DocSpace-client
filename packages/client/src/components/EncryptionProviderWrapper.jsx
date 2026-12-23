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

import React from "react";
import { inject, observer } from "mobx-react";
import { Trans, useTranslation } from "react-i18next";

import {
  EncryptionProvider,
  useEncryption,
} from "@docspace/shared/context/encryption";
import { selectUserKey } from "@docspace/shared/services/encryption/select-user-key";
import {
  registerGhostStateHandler,
  clearGhostStateHandler,
} from "@docspace/shared/services/encryption/ghost-state-notifier";
import {
  registerDeviceSetupHintHandler,
  clearDeviceSetupHintHandler,
} from "@docspace/shared/services/encryption/device-setup-hint-notifier";
import { getEncryptionKeys } from "@docspace/shared/api/privacy";
import { useDeviceRecordPruning } from "@docspace/shared/hooks/useDeviceRecordPruning";
import {
  PassphraseModal,
  usePasskeyUnlock,
} from "@docspace/shared/dialogs/passphrase-modal";
import { KeyChangeDialog } from "@docspace/shared/dialogs/key-change-dialog";
import {
  HasRecoveryKeyProvider,
  useHasRecoveryKey,
} from "@docspace/shared/context/recovery-key";
import { isPrivateLinkPage } from "@docspace/shared/utils/privateLinkPage";
import RecoveryKeyTrust from "./RecoveryKeyTrust";
import { useRecoverKeyFlow } from "@docspace/shared/dialogs/key-recovery";
import { Link } from "@onlyoffice/apps-ui-kit/components/link";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import {
  getOpenRoomId,
  roomUnlockRequest,
} from "SRC_DIR/helpers/roomUnlockRequest";

const FilenameRecoveryEffect = inject(({ filesStore }) => ({
  recover: filesStore?.recoverEncryptedFilenamesForCurrentView,
}))(
  observer(({ recover }) => {
    const { isUnlocked } = useEncryption();
    React.useEffect(() => {
      if (isUnlocked && recover) recover();
    }, [isUnlocked, recover]);
    return null;
  }),
);

// Spec: private-rooms/key-management, "The unlock dialog on entry is raised once per private room"
export const RoomUnlockEffect = inject(
  ({ selectedFolderStore, filesStore, treeFoldersStore }) => ({
  // A folder inside a private room is not private itself; its room is.
  isPrivate: treeFoldersStore?.isPrivacyFolder,
  roomId: getOpenRoomId(selectedFolderStore),
  sync: filesStore?.syncEncryptedRoom,
}),
)(
  observer(({ isPrivate, roomId, sync }) => {
    const { isUnlocked, hasConfiguredKey, requireIdentity } = useEncryption();
    const promptedIdRef = React.useRef(null);

    React.useEffect(() => {
      if (!isPrivate) {
        promptedIdRef.current = null;
        roomUnlockRequest.reset();
        return undefined;
      }
      if (!hasConfiguredKey || roomId == null) return undefined;
      if (isUnlocked) {
        // A key that locks later brings the bar, not a new prompt.
        promptedIdRef.current = roomId;
        roomUnlockRequest.settle(roomId);
        return undefined;
      }
      if (promptedIdRef.current === roomId) return undefined;
      promptedIdRef.current = roomId;

      let cancelled = false;
      requireIdentity().then((identity) => {
        roomUnlockRequest.settle(roomId);
        if (!cancelled && identity) sync?.();
      });
      return () => {
        cancelled = true;
      };
    }, [isPrivate, isUnlocked, hasConfiguredKey, roomId, requireIdentity, sync]);

    return null;
  }),
);

export const GhostStateToastEffect = () => {
  const { t } = useTranslation(["Common"]);
  const hasRecoveryKey = useHasRecoveryKey();
  React.useEffect(() => {
    registerGhostStateHandler(() => {
      const components = [
        <Link
          key="reset"
          tag="a"
          isHovered
          color="accent"
          onClick={() => {
            toastr.clear();
            window.location.href = "/profile/encryption";
          }}
        />,
      ];
      toastr.warning(
        hasRecoveryKey ? (
          <Trans
            i18nKey="Common:GhostStateDetectedWithRecoveryKey"
            t={t}
            components={components}
          />
        ) : (
          <Trans
            i18nKey="Common:GhostStateDetected"
            t={t}
            components={components}
          />
        ),
        null,
        60000,
        true,
      );
    });
    return () => clearGhostStateHandler();
  }, [t, hasRecoveryKey]);
  return null;
};

const DEVICE_SETUP_HINT_SESSION_KEY = "encryption-device-setup-hint-shown";

const showDeviceSetupHint = (t) => {
  const setupLink = (
    <Link
      key="setup"
      tag="a"
      isHovered
      color="accent"
      onClick={() => {
        toastr.clear();
        window.location.href = "/profile/encryption";
      }}
    />
  );

  toastr.info(
    <Trans
      i18nKey="Common:EncryptionDeviceSetupHint"
      t={t}
      components={[setupLink]}
    />,
    null,
    30000,
    true,
  );
};

// Spec: private-rooms/key-management, "Device setup hint on entering a private room without keys"
export const DeviceSetupHintEffect = inject(({ selectedFolderStore }) => ({
  isPrivate: selectedFolderStore?.private,
}))(
  observer(({ isPrivate }) => {
    const { hasConfiguredKey, keysLoaded } = useEncryption();
    const { t } = useTranslation(["Common"]);

    React.useEffect(() => {
      registerDeviceSetupHintHandler(() => showDeviceSetupHint(t));
      return () => clearDeviceSetupHintHandler();
    }, [t]);

    React.useEffect(() => {
      if (!isPrivate || !keysLoaded || hasConfiguredKey) return;
      try {
        if (sessionStorage.getItem(DEVICE_SETUP_HINT_SESSION_KEY) === "1")
          return;
        sessionStorage.setItem(DEVICE_SETUP_HINT_SESSION_KEY, "1");
      } catch {}

      showDeviceSetupHint(t);
    }, [isPrivate, keysLoaded, hasConfiguredKey, t]);

    return null;
  }),
);

const PassphraseUnlockAdapter = inject(({ userStore }) => ({
  userId: userStore?.user?.id ? String(userStore.user.id) : undefined,
  encryptionKeys: userStore?.encryptionKeys,
  setUserEncryptionKeys: userStore?.setUserEncryptionKeys,
}))(
  observer(
    ({
      visible,
      isLoading,
      error,
      onSubmit,
      onCancel,
      onUnlocked,
      userId,
      encryptionKeys,
      setUserEncryptionKeys,
    }) => {
      const [isRecovering, setIsRecovering] = React.useState(false);

      const refreshKeysFromServer = React.useCallback(async () => {
        try {
          const fresh = await getEncryptionKeys();
          setUserEncryptionKeys?.(fresh ?? []);
        } catch (e) {
          console.error("Failed to refresh keys:", e);
        }
      }, [setUserEncryptionKeys]);

      const handleRecoveryClosed = React.useCallback(
        (recovered) => {
          setIsRecovering(false);
          if (recovered) onUnlocked?.(recovered);
        },
        [onUnlocked],
      );

      const recover = useRecoverKeyFlow({
        userId,
        encryptionKeys,
        refreshKeysFromServer,
        onClosed: handleRecoveryClosed,
      });

      const passkey = usePasskeyUnlock(userId, onUnlocked);

      const handleForgotPassphrase = () => {
        passkey.abort();
        if (recover.available) {
          setIsRecovering(true);
          recover.request();
          return;
        }
        onCancel();
        window.location.href = "/profile/encryption";
      };

      if (isRecovering) return recover.modals;

      return (
        <PassphraseModal
          visible={visible}
          isNew={false}
          isLoading={isLoading}
          externalError={error}
          onSubmit={onSubmit}
          onCancel={onCancel}
          onForgotPassphrase={handleForgotPassphrase}
          showRememberDevice
          onPasskeyUnlock={passkey.available ? passkey.unlock : undefined}
          isPasskeyUnlocking={passkey.isUnlocking}
        />
      );
    },
  ),
);

// Read encryptionKeys in render (observer), not the inject mapper, so userKeys
// tracks the async keys load — otherwise it stays a stale null.
const EncryptionProviderWrapper = observer(
  ({ userStore, filesSettingsStore, children }) => {
  const keys = userStore?.encryptionKeys;
  const ownerId = userStore?.user?.id;
  const ownerIdStr = ownerId ? String(ownerId) : undefined;

  useDeviceRecordPruning(ownerIdStr, Array.isArray(keys) ? keys : null);

  // Spec: private-rooms/key-management, "Other tabs read the key list again after a key change"
  const handleKeysChanged = React.useCallback(() => {
    userStore?.clearEncryptionKeys?.();
    void userStore?.ensureEncryptionKeys?.();
  }, [userStore]);

  const chosen = selectUserKey(keys);

  const userKeys =
    chosen && ownerIdStr
      ? {
          publicKey: chosen.publicKey,
          privateKeyEnc: chosen.privateKeyEnc,
          userId: ownerIdStr,
        }
      : null;

  return (
    <HasRecoveryKeyProvider
      value={!!filesSettingsStore?.activeRecoveryKey}
      isDisabled={!!filesSettingsStore?.disabledRecoveryKey}
    >
      <EncryptionProvider
        userKeys={userKeys}
        keysLoaded={Array.isArray(keys)}
        PassphraseDialog={PassphraseUnlockAdapter}
        KeyChangeDialog={KeyChangeDialog}
        onKeysChanged={handleKeysChanged}
      >
        <FilenameRecoveryEffect />
        <RoomUnlockEffect />
        <DeviceSetupHintEffect />
        <GhostStateToastEffect />
        {/* Spec: private-rooms/encryption-core, "The editor and the link visitor page take no part in recovery-key trust" */}
        {isPrivateLinkPage(window.location.pathname) ? null : <RecoveryKeyTrust />}
        {children}
      </EncryptionProvider>
    </HasRecoveryKeyProvider>
  );
});

export default inject(({ userStore, filesSettingsStore }) => ({
  userStore,
  filesSettingsStore,
}))(EncryptionProviderWrapper);
