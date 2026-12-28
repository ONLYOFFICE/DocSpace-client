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

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import type { TRecoveryKey } from "@docspace/shared/api/files/types";
import {
  useRecoveryKeyOfSettings,
  useRecoveryKeyTrust,
} from "@docspace/shared/hooks/useRecoveryKeyTrust";
import { forgetReplacedKeyFiles } from "@docspace/shared/services/encryption/filename-cache";
import { formatFingerprint } from "@docspace/shared/services/encryption/fingerprint";
import { RecoveryKeyCoverageDialog } from "@docspace/shared/dialogs/recovery-key-coverage";
import { RecoveryKeyChangeDialog } from "@docspace/shared/dialogs/key-change-dialog";
import { OrganizationFileTrustDialog } from "@docspace/shared/dialogs/organization-file-trust";
import { useEncryption } from "@docspace/shared/context/encryption";
import {
  getRecoveryKeyTrustState,
  isRecoveryKeyConfirmed,
  onRecoveryKeyReview,
  onRecoveryKeySettingsStale,
  registerOrganizationKeyResolver,
  type SeenRecoveryKey,
  trustIssuedRecoveryKey,
} from "@docspace/shared/services/encryption/recovery-key-trust";
import { isPrivateRoomsRoute } from "@docspace/shared/utils/common";
import { registerIssuedEntryRewriter } from "@docspace/shared/services/private-room/recovery-key-rewrite";

import { runPassAsOperation, type SetOperation } from "SRC_DIR/helpers/recoveryKeyPass";

type RecoveryKeyTrustProps = {
  /** The key as the files settings give it, with the keys before it. */
  settingsKey?: TRecoveryKey;
  isSettingsRead?: boolean;
  activeRecoveryKey?: { id: string; publicKey: string; fingerprint: string } | null;
  /** Opens the files issued before; nothing is written for it. */
  disabledRecoveryKey?: { id: string; publicKey: string; fingerprint: string } | null;
  userId?: string;
  /** Reads the recovery key of the files settings again. */
  refreshRecoveryKey?: () => Promise<void>;
  /** A page of the Private section is open: its list, its archive or a private room. */
  isPrivateSection?: boolean;
  /** Private rooms are offered on this page: not in a frame without the opt-in, nor with their app off. */
  isOffered?: boolean;
  /** The panel of operations, as the re-wrap for invited members uses it. */
  getUserEncryptionKeys?: (unlocked?: Uint8Array) => {
    publicKey: string | null;
    userId: string | null;
    publicKeyId: string | null;
  };
  setSecondaryProgressBarData?: SetOperation;
  /** Reads the names the open list does not know yet. */
  readFileNames?: () => void;
};

/**
 * Trust of the recovery key in the client: the first-sight notice, the
 * coverage dialog and the change dialog.
 * Spec: private-rooms/key-management, "First sight of the recovery key is announced once"
 */
export const RecoveryKeyTrust = ({
  settingsKey,
  isSettingsRead = false,
  activeRecoveryKey,
  disabledRecoveryKey,
  userId,
  refreshRecoveryKey,
  isPrivateSection,
  isOffered = true,
  getUserEncryptionKeys,
  setSecondaryProgressBarData,
  readFileNames,
}: RecoveryKeyTrustProps) => {
  const { t } = useTranslation(["Common"]);
  const { isKeyChangePending, isUnlocked, getIdentity } = useEncryption();
  useRecoveryKeyOfSettings(settingsKey, userId, isSettingsRead);
  const recoveryKey = activeRecoveryKey ?? disabledRecoveryKey;
  const { state, markNoticeShown, setDecision, acceptChange, refuseChange } =
    useRecoveryKeyTrust(
      recoveryKey?.id,
      recoveryKey?.publicKey,
      userId,
      false,
      !activeRecoveryKey && !!disabledRecoveryKey,
    );
  // None for a key the settings no longer name.
  const fingerprintOf = (key: SeenRecoveryKey | null) =>
    key && key.id === recoveryKey?.id && key.publicKey === recoveryKey.publicKey
      ? recoveryKey.fingerprint
      : undefined;
  const fingerprint = fingerprintOf(state.key);

  // Spec: private-rooms/encryption-core, "A replaced recovery key stops being active at once"
  useEffect(
    () => onRecoveryKeySettingsStale(() => void refreshRecoveryKey?.()),
    [refreshRecoveryKey],
  );

  // Spec: private-rooms/key-management, "The recovery key is not mentioned where private rooms are not offered"
  useEffect(() => {
    if (!isOffered || !state.showNotice || !fingerprint) return;
    toastr.info(
      t("Common:RecoveryKeyFirstSeenNotice", {
        fingerprint: formatFingerprint(fingerprint),
      }),
    );
    void markNoticeShown();
  }, [isOffered, state.showNotice, fingerprint, markNoticeShown, t]);

  // Spec: private-rooms/key-management, "Coverage of existing files is asked in one dialog"
  const askedRef = useRef(false);
  // The dialogs hold the key they show: an answer counts for no other.
  const [asking, setAsking] = useState<SeenRecoveryKey | null>(null);
  // Outlives a lock of the personal key: once per page and key.
  const closedFor = useRef<string | null>(null);
  const raisedByPage = useRef(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!state.askDecision || !isPrivateSection || askedRef.current) return;
    if (closedFor.current === state.key?.id) return;
    askedRef.current = true;
    raisedByPage.current = true;
    setAsking(state.key);
  }, [state.askDecision, state.key, isPrivateSection]);
  // Answered in another tab: a dialog the user opened to review the answer stays.
  useEffect(() => {
    if (state.decision !== "none" && raisedByPage.current && !saving) setAsking(null);
  }, [state.decision, saving]);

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
  // Spec: private-rooms/key-management, "Recovery-key change dialog"
  const lastOutcome = useRef(state.outcome);
  useEffect(() => {
    if (lastOutcome.current === "changed" && state.outcome === "trusted") readFileNames?.();
    lastOutcome.current = state.outcome;
  }, [state.outcome, readFileNames]);
  // The block above the file list and Keys management ask for the dialog
  // again: the change dialog while a change waits, else the coverage dialog.
  useEffect(
    () =>
      onRecoveryKeyReview(() => {
        const { outcome, key } = getRecoveryKeyTrustState();
        if (outcome === "changed") setReviewing(key);
        else if (outcome === "trusted" && !key?.disabled) {
          raisedByPage.current = false;
          setAsking(key);
        }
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
  // Every record stored elsewhere has the trust decided anew, and so a new state.
  // Spec: private-rooms/encryption-core, "An issued file key waits for a confirmed pin of the recovery key"
  useEffect(() => {
    if (!issued || !userId) return;
    void isRecoveryKeyConfirmed(userId, issued.key.id).then((confirmed) => {
      if (!confirmed || issuedRef.current !== issued) return;
      issued.settle(true);
      setIssued(null);
    });
  }, [issued, state, userId]);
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
  const readNamesRef = useRef(readFileNames);
  readNamesRef.current = readFileNames;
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
      onRestored: (count) => {
        toastr.info(t("Common:RecoveryKeyAccessReturnedNotice", { count }));
        // Files marked before the access was returned are tried again.
        forgetReplacedKeyFiles();
        readNamesRef.current?.();
      },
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
  const passFor = useRef<string | null>(null);
  const passKeyId =
    isOffered &&
    isUnlocked &&
    state.outcome === "trusted" &&
    // Enabled again, the key is held as disabled until the trust is decided anew.
    !state.key?.disabled &&
    state.recordRead &&
    state.decision === "allowed"
      ? state.key?.id
      : undefined;
  useEffect(() => {
    // The trust state follows the settings a render later: without a key nothing starts.
    // Consent taken back: given again, it covers the files uploaded meanwhile.
    if (!isUnlocked || !hasRecoveryKey || state.decision === "declined") {
      passFor.current = null;
      return;
    }
    if (!passKeyId || !userId || passFor.current === passKeyId) return;
    passFor.current = passKeyId;
    // A run that failed waits for the next unlock; the server keeps the state.
    void runPassAsOperation(userId, setSecondaryProgressBarData).catch(() => undefined);
  }, [
    isUnlocked,
    hasRecoveryKey,
    state.decision,
    passKeyId,
    userId,
    setSecondaryProgressBarData,
  ]);

  const createdOnOf = (key: SeenRecoveryKey) =>
    key.id === settingsKey?.id ? settingsKey.createdOn : undefined;
  const issuedFingerprint = fingerprintOf(issued?.key ?? null);
  const askingFingerprint = fingerprintOf(asking);

  if (issued && issuedFingerprint && !reviewing && !isKeyChangePending) {
    return (
      <OrganizationFileTrustDialog
        visible
        fingerprint={issuedFingerprint}
        createdOn={createdOnOf(issued.key)}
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
        newCreatedOn={createdOnOf(reviewing)}
        returnedLastSeenAt={state.returnedLastSeenAt}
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
      onClose={() => {
        closedFor.current = asking.id;
        setAsking(null);
      }}
    />
  ) : null;
};

export default inject<TStore>(
  ({
    filesStore,
    filesSettingsStore,
    userStore,
    treeFoldersStore,
    selectedFolderStore,
    uploadDataStore,
    appsStore,
  }) => ({
    settingsKey: filesSettingsStore.recoveryKey,
    isSettingsRead: !!filesSettingsStore.filesSettings,
    activeRecoveryKey: filesSettingsStore.activeRecoveryKey,
    disabledRecoveryKey: filesSettingsStore.disabledRecoveryKey,
    refreshRecoveryKey: filesSettingsStore.refreshRecoveryKey,
    setSecondaryProgressBarData:
      uploadDataStore?.secondaryProgressDataStore?.setSecondaryProgressBarData,
    getUserEncryptionKeys: uploadDataStore?.getUserEncryptionKeys,
    readFileNames: filesStore?.recoverEncryptedFilenamesForCurrentView,
    userId: userStore.user?.id ? String(userStore.user.id) : undefined,
    // Until the list of the apps came, nobody knows whether they are offered.
    isOffered:
      (appsStore.isLoaded || appsStore.isLoadFailed) &&
      appsStore.isPrivateRoomsSectionAvailable,
    // The section's address, read again whenever the open folder changes.
    isPrivateSection:
      !!treeFoldersStore?.isPrivacyFolder ||
      (selectedFolderStore?.id !== undefined &&
        isPrivateRoomsRoute(window.location.pathname)),
  }),
)(observer(RecoveryKeyTrust));
