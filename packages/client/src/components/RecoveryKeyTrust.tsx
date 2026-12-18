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

import { useEffect, useRef, useState } from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import uniqueid from "lodash/uniqueId";

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { useRecoveryKeyTrust } from "@docspace/shared/hooks/useRecoveryKeyTrust";
import { formatFingerprint } from "@docspace/shared/services/encryption/fingerprint";
import { RecoveryKeyCoverageDialog } from "@docspace/shared/dialogs/recovery-key-coverage";
import { RecoveryKeyChangeDialog } from "@docspace/shared/dialogs/key-change-dialog";
import { OrganizationFileTrustDialog } from "@docspace/shared/dialogs/organization-file-trust";
import { useEncryption } from "@docspace/shared/context/encryption";
import {
  getRecoveryKeyTrustState,
  onRecoveryKeyReview,
  onRecoveryKeySettingsStale,
  registerOrganizationKeyResolver,
  trustIssuedRecoveryKey,
} from "@docspace/shared/services/encryption/recovery-key-trust";
import { isPrivateRoomsRoute } from "@docspace/shared/utils/common";
import { OPERATIONS_NAME } from "@docspace/shared/constants";
import { runRecoveryKeyPass } from "@docspace/shared/services/private-room/recovery-key-coverage";
import { registerIssuedEntryRewriter } from "@docspace/shared/services/private-room/recovery-key-rewrite";
import { registerOwnEntryRemoval } from "@docspace/shared/services/private-room/own-entry-removal";

type RecoveryKeyTrustProps = {
  activeRecoveryKey?: { id: string; publicKey: string; fingerprint: string } | null;
  userId?: string;
  /** Reads the recovery key of the files settings again. */
  refreshRecoveryKey?: () => Promise<void>;
  /** A page of the Private section is open: its list, its archive or a private room. */
  isPrivateSection?: boolean;
  /** The panel of operations, as the re-wrap for invited members uses it. */
  getUserEncryptionKeys?: (unlocked?: Uint8Array) => {
    publicKey: string | null;
    userId: string | null;
    publicKeyId: string | null;
  };
  setSecondaryProgressBarData?: (data: {
    operation: string;
    operationId: string;
    percent: number;
    completed?: boolean;
  }) => void;
};

/**
 * Trust of the recovery key in the client: the first-sight notice, the
 * coverage dialog and the change dialog.
 * Spec: private-rooms/key-management, "First sight of the recovery key is announced once"
 */
export const RecoveryKeyTrust = ({
  activeRecoveryKey,
  userId,
  refreshRecoveryKey,
  isPrivateSection,
  getUserEncryptionKeys,
  setSecondaryProgressBarData,
}: RecoveryKeyTrustProps) => {
  const { t } = useTranslation(["Common"]);
  const { isKeyChangePending, isUnlocked, getIdentity } = useEncryption();
  const { state, markNoticeShown, setDecision, acceptChange, refuseChange } =
    useRecoveryKeyTrust(activeRecoveryKey?.id, activeRecoveryKey?.publicKey, userId);
  const fingerprint = activeRecoveryKey?.fingerprint;

  // Spec: private-rooms/encryption-core, "A replaced recovery key stops being active at once"
  useEffect(
    () => onRecoveryKeySettingsStale(() => void refreshRecoveryKey?.()),
    [refreshRecoveryKey],
  );

  useEffect(() => {
    if (!state.showNotice || !fingerprint) return;
    toastr.info(
      t("Common:RecoveryKeyFirstSeenNotice", {
        fingerprint: formatFingerprint(fingerprint),
      }),
    );
    void markNoticeShown();
  }, [state.showNotice, fingerprint, markNoticeShown, t]);

  // Spec: private-rooms/key-management, "Coverage of existing files is asked in one dialog"
  const askedRef = useRef(false);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!state.askDecision || !isPrivateSection || askedRef.current) return;
    askedRef.current = true;
    setAsking(true);
  }, [state.askDecision, isPrivateSection]);

  const answer = async (decision: "allowed" | "declined") => {
    setSaving(true);
    await setDecision(decision);
    setSaving(false);
    setAsking(false);
    if (decision === "declined") {
      toastr.info(
        t("Common:RecoveryKeyCoverageDeclinedHint", {
          sectionName: t("Common:KeysManagement"),
        }),
      );
    }
  };

  // Spec: private-rooms/key-management, "Recovery-key change dialog"
  const changeShownFor = useRef<string | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const changedKeyId = state.raiseChangeDialog ? state.key?.id : undefined;
  useEffect(() => {
    // A peer's key-change dialog is answered first.
    if (!changedKeyId || !isPrivateSection || isKeyChangePending) return;
    if (changeShownFor.current === changedKeyId) return;
    changeShownFor.current = changedKeyId;
    setReviewing(true);
  }, [changedKeyId, isPrivateSection, isKeyChangePending]);
  // The block above the file list and Keys management ask for the dialog
  // again: the change dialog while a change waits, else the coverage dialog.
  useEffect(
    () =>
      onRecoveryKeyReview(() => {
        const { outcome } = getRecoveryKeyTrustState();
        if (outcome === "changed") setReviewing(true);
        else if (outcome === "trusted") setAsking(true);
      }),
    [],
  );

  // Spec: private-rooms/key-management, "An issued file on a device without a pin is settled in one dialog"
  const identityRef = useRef(getIdentity);
  identityRef.current = getIdentity;
  const [issued, setIssued] = useState<((trusted: boolean) => void) | null>(null);
  useEffect(() => {
    if (!userId) return undefined;
    return registerOrganizationKeyResolver(async (keyId) => {
      const keyPair = identityRef.current();
      if (!keyPair) return false;
      return trustIssuedRecoveryKey(
        { userId, keyPair },
        keyId,
        () => new Promise<boolean>((resolve) => setIssued(() => resolve)),
      );
    });
  }, [userId]);
  // Spec: private-rooms/key-management, "Returned access is announced once"
  const ownKeysRef = useRef(getUserEncryptionKeys);
  ownKeysRef.current = getUserEncryptionKeys;
  const hasRecoveryKey = !!activeRecoveryKey;
  useEffect(() => {
    if (!hasRecoveryKey) return undefined;
    return registerIssuedEntryRewriter({
      ownKey: (identity) => {
        const own = ownKeysRef.current?.(identity?.publicKey);
        return own?.userId && own.publicKey && own.publicKeyId
          ? { userId: own.userId, publicKey: own.publicKey, publicKeyId: own.publicKeyId }
          : null;
      },
      onRestored: (count) =>
        toastr.info(t("Common:RecoveryKeyAccessReturnedNotice", { count })),
    });
  }, [hasRecoveryKey, t]);
  // Spec: private-rooms/encryption-core, "An own entry for the current key that does not open is removed"
  useEffect(() => {
    if (!hasRecoveryKey || !userId) return undefined;
    return registerOwnEntryRemoval(
      userId,
      () => ownKeysRef.current?.(identityRef.current()?.publicKey)?.publicKeyId,
    );
  }, [hasRecoveryKey, userId]);

  const settleIssued = (trusted: boolean) => {
    issued?.(trusted);
    setIssued(null);
  };

  const settleChange = async (trusted: boolean) => {
    if (trusted) {
      setSaving(true);
      await acceptChange();
      setSaving(false);
    } else {
      refuseChange();
    }
    setReviewing(false);
  };

  // The pass over existing files: once per unlock and key, when the user
  // allows, and again for a changed key the user trusted.
  // Spec: private-rooms/encryption-core, "The client shows a pass that writes as an operation"
  const passFor = useRef<string | null>(null);
  const passKeyId =
    isUnlocked &&
    state.outcome === "trusted" &&
    state.recordRead &&
    state.decision === "allowed"
      ? state.key?.id
      : undefined;
  useEffect(() => {
    if (!isUnlocked) passFor.current = null;
    if (!passKeyId || !userId || passFor.current === passKeyId) return;
    passFor.current = passKeyId;
    const operation = OPERATIONS_NAME.roomReencryption;
    const operationId = uniqueid("operation_");
    let shown = false;
    void runRecoveryKeyPass(userId, ({ roomsDone, roomsTotal, covered }) => {
      if (covered === 0) return;
      shown = true;
      setSecondaryProgressBarData?.({
        operation,
        operationId,
        percent: Math.floor((roomsDone / roomsTotal) * 100),
      });
    })
      // A run that failed waits for the next unlock; the server keeps the state.
      .catch(() => undefined)
      .finally(() => {
        if (shown) {
          setSecondaryProgressBarData?.({
            operation,
            operationId,
            percent: 100,
            completed: true,
          });
        }
      });
  }, [isUnlocked, passKeyId, userId, setSecondaryProgressBarData]);

  if (issued && fingerprint && !reviewing && !isKeyChangePending) {
    return (
      <OrganizationFileTrustDialog
        visible
        fingerprint={fingerprint}
        onAccept={() => settleIssued(true)}
        onRefuse={() => settleIssued(false)}
      />
    );
  }

  if (reviewing && state.outcome === "changed" && state.key) {
    return (
      <RecoveryKeyChangeDialog
        visible
        knownPublicKey={state.formerKey?.publicKey ?? null}
        knownFirstSeenAt={state.formerKey?.firstSeenAt}
        knownLastSeenAt={state.formerKey?.lastSeenAt}
        newPublicKey={state.key.publicKey}
        coversExisting={state.decision === "allowed"}
        isLoading={saving}
        onAccept={() => settleChange(true)}
        onRefuse={() => settleChange(false)}
      />
    );
  }

  return asking && fingerprint ? (
    <RecoveryKeyCoverageDialog
      visible
      fingerprint={fingerprint}
      isLoading={saving}
      onAllow={() => answer("allowed")}
      onDecline={() => answer("declined")}
      onClose={() => setAsking(false)}
    />
  ) : null;
};

export default inject<TStore>(
  ({
    filesSettingsStore,
    userStore,
    treeFoldersStore,
    selectedFolderStore,
    uploadDataStore,
  }) => ({
    activeRecoveryKey: filesSettingsStore.activeRecoveryKey,
    refreshRecoveryKey: filesSettingsStore.refreshRecoveryKey,
    setSecondaryProgressBarData:
      uploadDataStore?.secondaryProgressDataStore?.setSecondaryProgressBarData,
    getUserEncryptionKeys: uploadDataStore?.getUserEncryptionKeys,
    userId: userStore.user?.id ? String(userStore.user.id) : undefined,
    // The section's address, read again whenever the open folder changes.
    isPrivateSection:
      !!treeFoldersStore?.isPrivacyFolder ||
      (selectedFolderStore?.id !== undefined &&
        isPrivateRoomsRoute(window.location.pathname)),
  }),
)(observer(RecoveryKeyTrust));
