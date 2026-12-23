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

import { useCallback, useEffect, useRef, useState } from "react";
import SocketHelper, { SocketEvents } from "@onlyoffice/apps-ui-kit/utils/socket";

import type { TRecoveryKey } from "../api/files/types";
import { useEncryption } from "../context/encryption";
import {
  keepFormerKeyMarks,
  noteRecoveryKeyOfSettings,
} from "../services/encryption/recovery-key-sender";
import { getTofuStore } from "../services/encryption/tofu-store";
import {
  acceptChangedRecoveryKey,
  endRecoveryKeyTrust,
  getRecoveryKeyTrustState,
  markRecoveryKeyNoticeShown,
  refuseChangedRecoveryKey,
  resetRecoveryKeyTrust,
  resolveRecoveryKeyTrust,
  type SeenRecoveryKey,
  setRecoveryKeyDecision,
  subscribeRecoveryKeyTrust,
} from "../services/encryption/recovery-key-trust";

/** The trust state of the page, for a part of it that only shows it. */
export function useRecoveryKeyTrustState() {
  const [state, setState] = useState(getRecoveryKeyTrustState);
  useEffect(() => subscribeRecoveryKeyTrust(setState), []);
  return state;
}

/** Tells the check of issued files which keys the files settings of the page name. */
// Spec: private-rooms/encryption-core, "A file key issued by the organization opens only with the pinned recovery key"
export function useRecoveryKeyOfSettings(
  key: TRecoveryKey | undefined,
  userId: string | undefined,
  isSettingsRead: boolean,
) {
  useEffect(() => {
    if (!isSettingsRead) return;
    noteRecoveryKeyOfSettings(key);
    if (userId) void keepFormerKeyMarks(getTofuStore(userId));
  }, [key, userId, isSettingsRead]);
}

/**
 * Decides the trust of the recovery key of the page's settings while the
 * personal key is unlocked, and keeps the trust module's state for the page.
 * The client shows what the state asks for; the SDK passes `silent`.
 */
export function useRecoveryKeyTrust(
  keyId: string | undefined,
  publicKey: string | undefined,
  userId: string | undefined,
  silent = false,
  disabled = false,
) {
  const { isUnlocked, getIdentity } = useEncryption();
  // Read when needed: a new function each render must not decide again.
  const identityRef = useRef(getIdentity);
  identityRef.current = getIdentity;
  const [state, setState] = useState(getRecoveryKeyTrustState);
  useEffect(() => subscribeRecoveryKeyTrust(setState), []);

  // Another user on the page starts from nothing.
  useEffect(() => {
    resetRecoveryKeyTrust();
    setState(getRecoveryKeyTrustState());
  }, [userId]);

  // The user's record was stored, by this page or elsewhere: decide again.
  // Not in ui-kit's SocketEvents; it carries nothing.
  // Spec: private-rooms/encryption-core, "A record stored elsewhere is read again"
  const [announced, setAnnounced] = useState(0);
  useEffect(() => {
    const event = "s:change-recovery-key-pin" as unknown as SocketEvents;
    const onStored = () => setAnnounced((count) => count + 1);
    SocketHelper?.on(event, onStored);
    return () => {
      SocketHelper?.off(event, onStored);
    };
  }, []);

  useEffect(() => {
    const keyPair = isUnlocked ? identityRef.current() : null;
    if (!keyId || !publicKey || !userId || !keyPair) {
      // No key, or a locked personal key: nothing is trusted from now on.
      endRecoveryKeyTrust();
      setState(getRecoveryKeyTrustState());
      return undefined;
    }
    let cancelled = false;
    void resolveRecoveryKeyTrust(
      disabled ? { id: keyId, publicKey, disabled } : { id: keyId, publicKey },
      { userId, keyPair },
      silent,
    ).then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [keyId, publicKey, userId, isUnlocked, silent, disabled, announced]);

  const markNoticeShown = useCallback(async () => {
    const keyPair = identityRef.current();
    if (!userId || !keyPair) return;
    await markRecoveryKeyNoticeShown({ userId, keyPair });
    setState(getRecoveryKeyTrustState());
  }, [userId]);

  // Each answer names the key the dialog showed.
  const setDecision = useCallback(
    async (shown: SeenRecoveryKey, decision: "allowed" | "declined") => {
      const keyPair = identityRef.current();
      if (!userId || !keyPair) return;
      await setRecoveryKeyDecision({ userId, keyPair }, shown, decision);
      setState(getRecoveryKeyTrustState());
    },
    [userId],
  );

  const acceptChange = useCallback(
    async (shown: SeenRecoveryKey) => {
      const keyPair = identityRef.current();
      if (!userId || !keyPair) return;
      await acceptChangedRecoveryKey({ userId, keyPair }, shown);
    },
    [userId],
  );

  const refuseChange = useCallback((shown: SeenRecoveryKey) => {
    refuseChangedRecoveryKey(shown);
  }, []);

  return { state, markNoticeShown, setDecision, acceptChange, refuseChange };
}
