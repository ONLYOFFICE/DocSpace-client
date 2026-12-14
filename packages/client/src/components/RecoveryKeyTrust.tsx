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
import { useRecoveryKeyTrust } from "@docspace/shared/hooks/useRecoveryKeyTrust";
import { formatFingerprint } from "@docspace/shared/services/encryption/fingerprint";
import { RecoveryKeyCoverageDialog } from "@docspace/shared/dialogs/recovery-key-coverage";
import { isPrivateRoomsRoute } from "@docspace/shared/utils/common";

type RecoveryKeyTrustProps = {
  activeRecoveryKey?: { id: string; publicKey: string; fingerprint: string } | null;
  userId?: string;
  /** A page of the Private section is open: its list, its archive or a private room. */
  isPrivateSection?: boolean;
};

/**
 * Trust of the recovery key in the client: the first-sight notice and the
 * coverage dialog; the change dialog of a later task hangs here too.
 * Spec: private-rooms/key-management, "First sight of the recovery key is announced once"
 */
export const RecoveryKeyTrust = ({
  activeRecoveryKey,
  userId,
  isPrivateSection,
}: RecoveryKeyTrustProps) => {
  const { t } = useTranslation(["Common"]);
  const { state, markNoticeShown, setDecision } = useRecoveryKeyTrust(
    activeRecoveryKey?.id,
    activeRecoveryKey?.publicKey,
    userId,
  );
  const fingerprint = activeRecoveryKey?.fingerprint;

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
  ({ filesSettingsStore, userStore, treeFoldersStore, selectedFolderStore }) => ({
    activeRecoveryKey: filesSettingsStore.activeRecoveryKey,
    userId: userStore.user?.id ? String(userStore.user.id) : undefined,
    // The section's address, read again whenever the open folder changes.
    isPrivateSection:
      !!treeFoldersStore?.isPrivacyFolder ||
      (selectedFolderStore?.id !== undefined &&
        isPrivateRoomsRoute(window.location.pathname)),
  }),
)(observer(RecoveryKeyTrust));
