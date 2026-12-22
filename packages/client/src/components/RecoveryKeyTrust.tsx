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
  type SeenRecoveryKey,
  trustIssuedRecoveryKey,
} from "@docspace/shared/services/encryption/recovery-key-trust";
import { isPrivateRoomsRoute } from "@docspace/shared/utils/common";
import { OPERATIONS_NAME } from "@docspace/shared/constants";
import { runRecoveryKeyPass } from "@docspace/shared/services/private-room/recovery-key-coverage";
import { registerIssuedEntryRewriter } from "@docspace/shared/services/private-room/recovery-key-rewrite";

type RecoveryKeyTrustProps = {
  activeRecoveryKey?: { id: string; publicKey: string; fingerprint: string } | null;
  /** Opens the files issued before; nothing is written for it. */
  disabledRecoveryKey?: { id: string; publicKey: string; fingerprint: string } | null;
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
  disabledRecoveryKey,
  userId,
  refreshRecoveryKey,
  isPrivateSection,
  getUserEncryptionKeys,
  setSecondaryProgressBarData,
}: RecoveryKeyTrustProps) => {
  const { t } = useTranslation(["Common"]);
  const { isKeyChangePending, isUnlocked, getIdentity } = useEncryption();
  const recoveryKey = activeRecoveryKey ?? disabledRecoveryKey;
  const { state, markNoticeShown, setDecision, acceptChange, refuseChange } =
    useRecoveryKeyTrust(
      recoveryKey?.id,
      recoveryKey?.publicKey,
      userId,
      false,
      !activeRecoveryKey && !!disabledRecoveryKey,
    );
  const fingerprint = recoveryKey?.fingerprint;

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
  // The dialogs hold the key they show: an answer counts for no other.
  const [asking, setAsking] = useState<SeenRecoveryKey | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!state.askDecision || !isPrivateSection || askedRef.current) return;
    askedRef.current = true;
    setAsking(state.key);
  }, [state.askDecision, state.key, isPrivateSection]);

  const answer = async (shown: SeenRecoveryKey, decision: "allowed" | "declined") => {
    setSaving(true);
    await setDecision(shown, decision);
    setSaving(false);
    setAsking(null);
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
  const [reviewing, setReviewing] = useState<SeenRecoveryKey | null>(null);
  const changedKey = state.raiseChangeDialog ? state.key : null;
  useEffect(() => {
    // A peer's key-change dialog is answered first.
    if (!changedKey || !isPrivateSection || isKeyChangePending) return;
    if (changeShownFor.current === changedKey.id) return;
    changeShownFor.current = changedKey.id;
    setReviewing(changedKey);
  }, [changedKey, isPrivateSection, isKeyChangePending]);
  // The block above the file list and Keys management ask for the dialog
  // again: the change dialog while a change waits, else the coverage dialog.
  useEffect(
    () =>
      onRecoveryKeyReview(() => {
        const { outcome, key } = getRecoveryKeyTrustState();
        if (outcome === "changed") setReviewing(key);
        else if (outcome === "trusted" && !key?.disabled) setAsking(key);
      }),
    [],
  );

  // Spec: private-rooms/key-management, "An issued file on a device without a pin is settled in one dialog"
  const identityRef = useRef(getIdentity);
  identityRef.current = getIdentity;
  const [issued, setIssued] = useState<{
    key: SeenRecoveryKey;
    settle: (trusted: boolean | null) => void;
  } | null>(null);
  const issuedRef = useRef(issued);
  issuedRef.current = issued;
  useEffect(() => {
    if (!userId) return undefined;
    return registerOrganizationKeyResolver(async (keyId) => {
      const keyPair = identityRef.current();
      if (!keyPair) return false;
      return trustIssuedRecoveryKey(
        { userId, keyPair },
        keyId,
        (key) => new Promise((settle) => setIssued({ key, settle })),
      );
    });
  }, [userId]);
  // The key changed or the personal key locked: no open dialog is answered any more.
  // Spec: private-rooms/encryption-core, "The dialog for an issued file accepts no changed recovery key"
  const heldKeyId = state.key?.id;
  const heldPublicKey = state.key?.publicKey;
  const heldDisabled = !!state.key?.disabled;
  useEffect(
    () => () => {
      askedRef.current = false;
      changeShownFor.current = null;
      setAsking(null);
      setReviewing(null);
      issuedRef.current?.settle(null);
      setIssued(null);
    },
    [heldKeyId, heldPublicKey, heldDisabled],
  );
  // Spec: private-rooms/key-management, "Returned access is announced once"
  const ownKeysRef = useRef(getUserEncryptionKeys);
  ownKeysRef.current = getUserEncryptionKeys;
  const hasRecoveryKey = !!activeRecoveryKey;
  const hasAnyRecoveryKey = !!recoveryKey;
  useEffect(() => {
    if (!hasAnyRecoveryKey) return undefined;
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
  }, [hasAnyRecoveryKey, t]);

  const settleIssued = (trusted: boolean) => {
    issued?.settle(trusted);
    setIssued(null);
  };

  const settleChange = async (shown: SeenRecoveryKey, trusted: boolean) => {
    if (trusted) {
      setSaving(true);
      await acceptChange(shown);
      setSaving(false);
    } else {
      refuseChange(shown);
    }
    setReviewing(null);
  };

  // The pass over existing files: once per unlock and key, when the user
  // allows, and again for a changed key the user trusted or a key enabled again.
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
    // The trust state follows the settings a render later: without a key nothing starts.
    if (!isUnlocked || !hasRecoveryKey) {
      passFor.current = null;
      return;
    }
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
  }, [isUnlocked, hasRecoveryKey, passKeyId, userId, setSecondaryProgressBarData]);

  const fingerprintOf = (key: SeenRecoveryKey | null) =>
    key && key.id === recoveryKey?.id && key.publicKey === recoveryKey.publicKey
      ? fingerprint
      : undefined;
  const issuedFingerprint = fingerprintOf(issued?.key ?? null);
  const askingFingerprint = fingerprintOf(asking);

  if (issuedFingerprint && !reviewing && !isKeyChangePending) {
    return (
      <OrganizationFileTrustDialog
        visible
        fingerprint={issuedFingerprint}
        onAccept={() => settleIssued(true)}
        onRefuse={() => settleIssued(false)}
      />
    );
  }

  if (reviewing && state.outcome === "changed") {
    return (
      <RecoveryKeyChangeDialog
        visible
        knownPublicKey={state.formerKey?.publicKey ?? null}
        knownFirstSeenAt={state.formerKey?.firstSeenAt}
        knownLastSeenAt={state.formerKey?.lastSeenAt}
        newPublicKey={reviewing.publicKey}
        coversExisting={state.decision === "allowed"}
        isLoading={saving}
        onAccept={() => settleChange(reviewing, true)}
        onRefuse={() => settleChange(reviewing, false)}
      />
    );
  }

  return asking && askingFingerprint ? (
    <RecoveryKeyCoverageDialog
      visible
      fingerprint={askingFingerprint}
      isLoading={saving}
      onAllow={() => answer(asking, "allowed")}
      onDecline={() => answer(asking, "declined")}
      onClose={() => setAsking(null)}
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
    disabledRecoveryKey: filesSettingsStore.disabledRecoveryKey,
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
