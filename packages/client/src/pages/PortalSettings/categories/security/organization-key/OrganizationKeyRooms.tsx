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
import { useTranslation } from "react-i18next";

import { getRecoveryKeyRooms } from "@docspace/shared/api/privacy";
import type { TRecoveryKeyCoverage, TRecoveryKeyRoom } from "@docspace/shared/api/privacy/types";
import type { PublishedRecoveryKey } from "@docspace/shared/services/encryption/recovery-key";
import { Badge } from "@onlyoffice/apps-ui-kit/components/badge";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { ContextMenuButton } from "@onlyoffice/apps-ui-kit/components/context-menu-button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import SocketHelper, { SocketEvents } from "@onlyoffice/apps-ui-kit/utils/socket";

import StyledSettingsSeparator from "SRC_DIR/pages/PortalSettings/StyledSettingsSeparator";

import { AddMemberDialog } from "./OrganizationKeyAddMember";
import { AssignOwnerDialog } from "./OrganizationKeyAssignOwner";
import styles from "./OrganizationKey.module.scss";
import { PersonCell, usePeople, useReportOpen } from "./OrganizationKeyCommon";
import { OrganizationKeyCoverage } from "./OrganizationKeyCoverage";
import { OrganizationKeyWrapsCheck } from "./OrganizationKeyWrapsCheck";

/** Announcements that come within this time lead to one read. */
const REREAD_DELAY_MS = 5000;

const StatusBadge = ({ label, testId }: { label: string; testId: string }) => (
  <Badge
    label={label}
    dataTestId={testId}
    isMutedBadge
    isVersionBadge
    noHover
    fontSize="9px"
    fontWeight={700}
    maxWidth="200px"
  />
);

// Spec: private-rooms/key-management, "The tab lists the private rooms of the portal to recovery administrators"
export const OrganizationKeyRooms = ({
  published,
  onCoverage,
  onVerifiedOn,
  onOpenChange,
}: {
  published: PublishedRecoveryKey;
  onCoverage?: (read: TRecoveryKeyCoverage | undefined) => void;
  /** Takes the time of the last full check of the key; undefined when there was none. */
  onVerifiedOn?: (verifiedOn: string | undefined) => void;
  /** Takes whether a dialog of the section is open. */
  onOpenChange?: (isOpen: boolean) => void;
}) => {
  const { t } = useTranslation(["Common"]);
  const [addTo, setAddTo] = useState<TRecoveryKeyRoom | null>(null);
  const [ownerOf, setOwnerOf] = useState<TRecoveryKeyRoom | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  useReportOpen(!!addTo || !!ownerOf || isChecking, onOpenChange);
  const [rooms, setRooms] = useState<TRecoveryKeyRoom[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [owners, loadOwners] = usePeople();
  const [verifiedOn, setVerifiedOn] = useState<string | undefined>();
  const [coverageReads, setCoverageReads] = useState(0);

  // A reload makes every answer read before it stale, a page of "Show more" included.
  const generation = useRef(0);

  /** Reads the pages from the first through the one that holds `throughRoomId`. */
  const load = useCallback(async (afterRoomId: number, throughRoomId = afterRoomId) => {
    const token = afterRoomId ? generation.current : ++generation.current;
    setIsLoading(true);
    try {
      const read: TRecoveryKeyRoom[] = [];
      let after = afterRoomId;
      let page;
      do {
        page = await getRecoveryKeyRooms(after);
        read.push(...page.rooms);
        after = page.rooms[page.rooms.length - 1]?.roomId ?? after;
      } while (page.hasMore && page.rooms.length > 0 && after < throughRoomId);
      if (token !== generation.current) return;
      setRooms((shown) => [...(afterRoomId && shown ? shown : []), ...read]);
      setHasMore(page.hasMore);
      setVerifiedOn(page.verifiedOn);
      onVerifiedOn?.(page.verifiedOn);
      loadOwners(read.map((room) => room.ownerId));
    } catch (error) {
      if (token === generation.current) toastr.error(error as Error);
    } finally {
      if (token === generation.current) setIsLoading(false);
    }
  }, [loadOwners]);

  useEffect(() => {
    void load(0);
    return () => {
      generation.current++;
    };
  }, [load]);

  const lastShown = useRef(0);
  lastShown.current = rooms?.[rooms.length - 1]?.roomId ?? 0;
  const reloadShown = useCallback(() => {
    setCoverageReads((count) => count + 1);
    return load(0, lastShown.current);
  }, [load]);

  // Spec: private-rooms/key-management, "Entries stored or deleted while the tab is open"
  useEffect(() => {
    // Not in ui-kit's SocketEvents; it carries nothing.
    const event = "s:change-recovery-key-coverage" as unknown as SocketEvents;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reread = () => {
      timer ??= setTimeout(() => {
        timer = undefined;
        void reloadShown();
      }, REREAD_DELAY_MS);
    };
    SocketHelper?.on(event, reread);
    return () => {
      clearTimeout(timer);
      SocketHelper?.off(event, reread);
    };
  }, [reloadShown]);

  const coverage = (
    <OrganizationKeyCoverage
      reads={coverageReads}
      people={owners}
      loadPeople={loadOwners}
      onCoverage={onCoverage}
    />
  );
  if (!rooms) return coverage;

  return (
    <>
      {coverage}
      <StyledSettingsSeparator />
      <section className={styles.section} data-testid="organization_key_rooms">
        <Text fontSize="16px" fontWeight={700}>
          {t("Common:Private")}
        </Text>
        <Text className={styles.description}>{t("Common:OrganizationKeyRoomsText")}</Text>
        {rooms.length === 0 ? (
          <Text className={styles.description} dataTestId="organization_key_rooms_empty">
            {t("Common:OrganizationKeyRoomsEmpty")}
          </Text>
        ) : (
          <div className={styles.list}>
            {rooms.map((room) => {
              const ownerGone = room.ownerDisabled || room.ownerRemoved;
              const actions = [
                {
                  key: "add",
                  label: room.archived
                    ? t("Common:RestoreAccess")
                    : t("Common:OrganizationKeyRoomAddMember"),
                  dataTestId: room.archived
                    ? "organization_key_room_restore"
                    : "organization_key_room_add",
                  onClick: () => setAddTo(room),
                },
                {
                  key: "owner",
                  label: t("Common:OrganizationKeyRoomAssignOwner"),
                  dataTestId: "organization_key_room_assign_owner",
                  onClick: () => setOwnerOf(room),
                },
              ];
              return (
                <div key={room.roomId} className={styles.row} data-testid="organization_key_room">
                  <div className={styles.roomTitle}>
                    <div className={styles.badges}>
                      <Text fontSize="14px" fontWeight={600} truncate title={room.title}>
                        {room.title}
                      </Text>
                      {room.archived ? (
                        <StatusBadge
                          label={t("Common:OrganizationKeyRoomArchived")}
                          testId="organization_key_room_archived"
                        />
                      ) : null}
                      {ownerGone ? (
                        <StatusBadge
                          label={t("Common:OrganizationKeyRoomOwnerGone")}
                          testId="organization_key_room_owner_gone"
                        />
                      ) : null}
                    </div>
                    {room.archived ? (
                      <Text
                        fontSize="12px"
                        className={styles.secondary}
                        dataTestId="organization_key_room_add_archived"
                      >
                        {t("Common:OrganizationKeyRoomArchivedRefused")}
                      </Text>
                    ) : null}
                  </div>
                  {/* A removed owner has no profile to read: the cell stays empty. */}
                  <PersonCell user={owners[room.ownerId]} />
                  <div>
                    <Text
                      fontSize="12px"
                      className={styles.secondary}
                      dataTestId="organization_key_room_files"
                    >
                      {t("Common:OrganizationKeyRoomFiles", {
                        covered: room.totalFiles - room.uncoveredFiles,
                        total: room.totalFiles,
                      })}
                    </Text>
                    <Text
                      fontSize="12px"
                      className={styles.secondary}
                      dataTestId="organization_key_room_unchecked"
                    >
                      {t("Common:OrganizationKeyCoverageUnchecked", {
                        count: room.uncheckedFiles,
                      })}
                    </Text>
                    {room.formerKeyFiles ? (
                      <Text
                        fontSize="12px"
                        className={styles.warning}
                        dataTestId="organization_key_room_former"
                      >
                        {t("Common:OrganizationKeyChangeLeft", { count: room.formerKeyFiles })}
                      </Text>
                    ) : null}
                  </div>
                  <ContextMenuButton
                    directionX="right"
                    directionY="both"
                    title={`${t("Common:Actions")}: ${room.title}`}
                    testId="organization_key_room_menu"
                    getData={() => actions}
                  />
                </div>
              );
            })}
          </div>
        )}
        {hasMore ? (
          <Button
            size={ButtonSize.small}
            label={t("Common:ShowMore")}
            scale={false}
            isLoading={isLoading}
            testId="organization_key_rooms_more"
            onClick={() => load(rooms[rooms.length - 1].roomId)}
          />
        ) : null}
        {rooms.length > 0 ? (
          <OrganizationKeyWrapsCheck
            published={published}
            verifiedOn={verifiedOn}
            onChanged={reloadShown}
            onOpenChange={setIsChecking}
          />
        ) : null}
      </section>
      {addTo ? (
        <AddMemberDialog
          room={addTo}
          published={published}
          onClose={() => {
            setAddTo(null);
            void reloadShown();
          }}
        />
      ) : null}
      {ownerOf ? (
        <AssignOwnerDialog
          room={ownerOf}
          owner={owners[ownerOf.ownerId]}
          published={published}
          onClose={() => {
            setOwnerOf(null);
            void reloadShown();
          }}
        />
      ) : null}
    </>
  );
};
