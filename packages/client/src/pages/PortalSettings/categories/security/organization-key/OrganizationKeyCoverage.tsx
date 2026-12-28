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

import { observer } from "mobx-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { TUser } from "@docspace/shared/api/people/types";
import { getRecoveryKeyCoverage } from "@docspace/shared/api/privacy";
import type {
  TRecoveryKeyCoverage,
  TRecoveryKeyCoverageRoom,
} from "@docspace/shared/api/privacy/types";
import { useEncryption } from "@docspace/shared/context/encryption";
import { RecoveryKeyCoverageDialog } from "@docspace/shared/dialogs/recovery-key-coverage";
import { useRecoveryKeyTrustState } from "@docspace/shared/hooks/useRecoveryKeyTrust";
import {
  requestRecoveryKeyReview,
  type SeenRecoveryKey,
  setRecoveryKeyDecision,
} from "@docspace/shared/services/encryption/recovery-key-trust";
import {
  listRoomsToCover,
  type PassOutcome,
  type PassProgress,
} from "@docspace/shared/services/private-room/recovery-key-coverage";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";

import { runPassAsOperation } from "SRC_DIR/helpers/recoveryKeyPass";
import StyledSettingsSeparator from "SRC_DIR/pages/PortalSettings/StyledSettingsSeparator";
import { useStores } from "SRC_DIR/store/useStore";

import styles from "./OrganizationKey.module.scss";

const ROOMS_PAGE_SIZE = 100;
const OTHERS_SHOWN = 5;

/** The rooms with files not prepared that the caller cannot prepare; an archived one takes no entry from anybody. */
async function readRoomsOfOthers(first: TRecoveryKeyCoverage) {
  if (first.rooms.length === 0) return [];
  const rooms = first.rooms.slice();
  let page = first.rooms;
  while (page.length === ROOMS_PAGE_SIZE) {
    page = (await getRecoveryKeyCoverage(rooms.length, ROOMS_PAGE_SIZE)).rooms;
    rooms.push(...page);
  }
  const own = new Set(await listRoomsToCover());
  return rooms.filter((room) => !room.archived && !own.has(room.roomId));
}

// Spec: private-rooms/key-management, "A member covers all files of their rooms from the tab"
const CoverAll = observer(() => {
  const { t } = useTranslation(["Common"]);
  const { filesSettingsStore, uploadDataStore, userStore } = useStores();
  const { hasConfiguredKey, isUnlocked, getIdentity, requireIdentity } = useEncryption();
  const trust = useRecoveryKeyTrustState();
  // Trust is decided after the unlock: the wish waits for it, then the question holds the key it shows.
  const [isWanted, setIsWanted] = useState(false);
  const [asking, setAsking] = useState<SeenRecoveryKey | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [progress, setProgress] = useState<PassProgress | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [ended, setEnded] = useState<PassOutcome | null>(null);
  const { outcome, recordRead, key } = trust;

  useEffect(() => {
    if (outcome !== "trusted") setAsking(null);
    if (!isWanted || outcome === "none") return;
    setIsWanted(false);
    if (outcome === "trusted" && recordRead) setAsking(key);
    else if (outcome === "changed") requestRecoveryKeyReview();
    else if (outcome === "withdrawn") toastr.error(t("Common:RecoveryKeyWithdrawnText"));
    else toastr.error(t("Common:SomethingWentWrong"));
  }, [isWanted, outcome, recordRead, key, t]);

  const published = filesSettingsStore.activeRecoveryKey;
  const userId = userStore.user?.id;
  if (!published || !userId || !hasConfiguredKey) return null;

  const onStart = async () => {
    setEnded(null);
    if (await requireIdentity()) setIsWanted(true);
  };

  const onAllow = async (shown: SeenRecoveryKey) => {
    const keyPair = getIdentity();
    if (!keyPair) return;
    setIsSaving(true);
    await setRecoveryKeyDecision({ userId, keyPair }, shown, "allowed");
    setIsSaving(false);
    setAsking(null);
    setIsRunning(true);
    try {
      setEnded(
        await runPassAsOperation(
          userId,
          uploadDataStore.secondaryProgressDataStore.setSecondaryProgressBarData,
          setProgress,
        ),
      );
    } catch (error) {
      toastr.error(error as Error);
    } finally {
      setIsRunning(false);
      setProgress(null);
    }
  };

  // Spec: private-rooms/key-management, "The tab says why the preparation of files ended"
  const endedText = () => {
    const action = t("Common:OrganizationKeyCoverAll");
    switch (ended) {
      case "busy":
        return t("Common:OrganizationKeyCoverRunning");
      case "partly":
        return t("Common:OrganizationKeyCoverPartly");
      case "key-changed":
        return t("Common:OrganizationKeyCoverKeyChanged", { action });
      case "not-allowed":
        return t("Common:OrganizationKeyCoverNotAllowed", { action });
      case "write-refused":
        return t("Common:OrganizationKeyCoverNotStored");
      case "no-lock":
        return t("Common:OrganizationKeyCoverNoBrowser");
      case "locked":
        // The pass starts again by itself after the unlock.
        return isUnlocked ? null : t("Common:OrganizationKeyCoverLocked");
      default:
        return null;
    }
  };

  return (
    <>
      <div className={styles.actions}>
        <Button
          size={ButtonSize.small}
          label={t("Common:OrganizationKeyCoverAll")}
          scale={false}
          isLoading={isRunning}
          testId="organization_key_cover_all"
          onClick={onStart}
        />
        <Text
          fontSize="12px"
          className={styles.secondary}
          role="status"
          dataTestId="organization_key_cover_status"
        >
          {endedText()}
          {progress
            ? t("Common:OrganizationKeyCarryOverProgress", {
                done: progress.roomsDone,
                total: progress.roomsTotal,
              })
            : null}
        </Text>
      </div>
      {asking && asking.id === published.id ? (
        <RecoveryKeyCoverageDialog
          visible
          fingerprint={published.fingerprint}
          isLoading={isSaving}
          onAllow={() => onAllow(asking)}
          onDecline={() => setAsking(null)}
          onClose={() => setAsking(null)}
        />
      ) : null}
    </>
  );
});

// Spec: private-rooms/key-management, "The tab shows how much of the portal is prepared for recovery"
export const OrganizationKeyCoverage = ({
  reads,
  people,
  loadPeople,
  onCoverage,
}: {
  /** Another number asks for the summary again. */
  reads: number;
  people: Record<string, TUser | null>;
  loadPeople: (ids: string[]) => void;
  /** Takes the summary each time it is read; undefined when the read failed. */
  onCoverage?: (read: TRecoveryKeyCoverage | undefined) => void;
}) => {
  const { t } = useTranslation(["Common"]);
  const [coverage, setCoverage] = useState<TRecoveryKeyCoverage | "failed" | null>(null);
  const [others, setOthers] = useState<TRecoveryKeyCoverageRoom[]>([]);
  const [areAllShown, setAreAllShown] = useState(false);

  useEffect(() => {
    let stale = false;
    getRecoveryKeyCoverage(0, ROOMS_PAGE_SIZE)
      .then(async (read) => {
        if (stale) return;
        setCoverage(read);
        onCoverage?.(read);
        // Without the caller's own rooms nobody can be named.
        const rooms = await readRoomsOfOthers(read).catch(() => []);
        if (!stale) setOthers(rooms);
      })
      .catch(() => {
        if (stale) return;
        setCoverage("failed");
        onCoverage?.(undefined);
      });
    return () => {
      stale = true;
    };
  }, [reads]);

  const shown = areAllShown ? others : others.slice(0, OTHERS_SHOWN);
  const shownOwners = shown.map((room) => room.ownerId).join();
  useEffect(() => {
    if (shownOwners) loadPeople(shownOwners.split(","));
  }, [shownOwners, loadPeople]);

  if (!coverage) return null;

  return (
    <>
      <StyledSettingsSeparator />
      <section className={styles.section} data-testid="organization_key_coverage">
        <Text fontSize="16px" fontWeight={700}>
          {t("Common:OrganizationKeyCoverageTitle")}
        </Text>
        {coverage === "failed" ? (
          <Text className={styles.description} dataTestId="organization_key_coverage_failed">
            {t("Common:OrganizationKeyCoverageFailed")}
          </Text>
        ) : (
          <>
            <Text fontSize="14px" fontWeight={600} dataTestId="organization_key_coverage_files">
              {`${coverage.totalFiles - coverage.uncoveredFiles} / ${coverage.totalFiles}`}
            </Text>
            <Text className={styles.description} dataTestId="organization_key_coverage_unchecked">
              {t("Common:OrganizationKeyCoverageUnchecked", { count: coverage.uncheckedFiles })}
            </Text>
            {coverage.uncoveredFiles > 0 ? <CoverAll /> : null}
            {coverage.uncoveredFiles > 0 && others.length > 0 ? (
              <div data-testid="organization_key_cover_others">
                <Text className={styles.description}>{t("Common:OrganizationKeyCoverOthers")}</Text>
                {shown.map((room) => {
                  const owner = people[room.ownerId];
                  return (
                    <Text key={room.roomId} fontSize="13px" truncate>
                      {owner
                        ? `${room.title} (${Encoder.htmlDecode(owner.displayName)})`
                        : room.title}
                    </Text>
                  );
                })}
                {others.length > shown.length ? (
                  <Button
                    size={ButtonSize.small}
                    label={t("Common:ShowMore")}
                    scale={false}
                    testId="organization_key_cover_others_more"
                    onClick={() => setAreAllShown(true)}
                  />
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </section>
    </>
  );
};
