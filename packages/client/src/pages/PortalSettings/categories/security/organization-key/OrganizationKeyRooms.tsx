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
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { getUserById } from "@docspace/shared/api/people";
import type { TUser } from "@docspace/shared/api/people/types";
import { getRecoveryKeyRooms } from "@docspace/shared/api/privacy";
import type { TRecoveryKeyRoom } from "@docspace/shared/api/privacy/types";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import SocketHelper, { SocketEvents } from "@onlyoffice/apps-ui-kit/utils/socket";

import { useStores } from "SRC_DIR/store/useStore";

import { AddMemberDialog } from "./OrganizationKeyAddMember";
import { AssignOwnerDialog } from "./OrganizationKeyAssignOwner";
import styles from "./OrganizationKey.module.scss";
import { OrganizationKeyWrapsCheck } from "./OrganizationKeyWrapsCheck";

// Spec: private-rooms/key-management, "The tab lists the private rooms of the portal to recovery administrators"
export const OrganizationKeyRooms = observer(() => {
  const { t } = useTranslation(["Common"]);
  const { filesSettingsStore } = useStores();
  const published = filesSettingsStore.activeRecoveryKey;
  const [addTo, setAddTo] = useState<TRecoveryKeyRoom | null>(null);
  const [ownerOf, setOwnerOf] = useState<TRecoveryKeyRoom | null>(null);
  const [rooms, setRooms] = useState<TRecoveryKeyRoom[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});
  const [verifiedOn, setVerifiedOn] = useState<string | undefined>();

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
      const ownerIds = Array.from(new Set(read.map((room) => room.ownerId)));
      ownerIds.forEach((id) => {
        // A removed owner has no profile to read: the row keeps its mark.
        getUserById(id)
          .then((user: TUser) =>
            setNames((known) => ({ ...known, [id]: user.displayName })),
          )
          .catch(() => {});
      });
    } catch (error) {
      if (token === generation.current) toastr.error(error as Error);
    } finally {
      if (token === generation.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(0);
  }, [load]);

  const lastShown = useRef(0);
  lastShown.current = rooms?.[rooms.length - 1]?.roomId ?? 0;
  const reloadShown = useCallback(() => load(0, lastShown.current), [load]);

  // Spec: private-rooms/key-management, "Entries stored or deleted while the tab is open"
  useEffect(() => {
    // Not in ui-kit's SocketEvents; it carries nothing.
    const event = "s:change-recovery-key-coverage" as unknown as SocketEvents;
    const reread = () => {
      void reloadShown();
    };
    SocketHelper?.on(event, reread);
    return () => {
      SocketHelper?.off(event, reread);
    };
  }, [reloadShown]);

  if (!rooms) return null;

  return (
    <div className={styles.admins} data-testid="organization_key_rooms">
      <Text fontSize="16px" fontWeight={700}>
        {t("Common:Private")}
      </Text>
      <Text as="p">{t("Common:OrganizationKeyRoomsText")}</Text>
      {rooms.length === 0 ? (
        <Text as="p" dataTestId="organization_key_rooms_empty">
          {t("Common:OrganizationKeyRoomsEmpty")}
        </Text>
      ) : (
        <ul className={styles.adminList}>
          {rooms.map((room) => (
            <li key={room.roomId} data-testid="organization_key_room">
              <Text fontWeight={600}>{room.title}</Text>
              <Text className={styles.adminNote}>{names[room.ownerId] ?? ""}</Text>
              {room.ownerDisabled || room.ownerRemoved ? (
                <Text className={styles.adminNote} dataTestId="organization_key_room_owner_gone">
                  {t("Common:OrganizationKeyRoomOwnerGone")}
                </Text>
              ) : null}
              {room.archived ? (
                <Text className={styles.adminNote} dataTestId="organization_key_room_archived">
                  {t("Common:OrganizationKeyRoomArchived")}
                </Text>
              ) : null}
              <Text className={styles.adminNote} dataTestId="organization_key_room_files">
                {t("Common:OrganizationKeyRoomFiles", {
                  covered: room.totalFiles - room.uncoveredFiles,
                  total: room.totalFiles,
                })}
              </Text>
              {room.archived ? (
                <Text className={styles.adminNote} dataTestId="organization_key_room_add_archived">
                  {t("Common:OrganizationKeyRoomArchivedRefused")}
                </Text>
              ) : (
                <Button
                  size={ButtonSize.extraSmall}
                  label={t("Common:OrganizationKeyRoomAddMember")}
                  scale={false}
                  testId="organization_key_room_add"
                  onClick={() => setAddTo(room)}
                />
              )}
              {room.ownerDisabled || room.ownerRemoved ? (
                <Button
                  size={ButtonSize.extraSmall}
                  label={t("Common:OrganizationKeyRoomAssignOwner")}
                  scale={false}
                  testId="organization_key_room_assign_owner"
                  onClick={() => setOwnerOf(room)}
                />
              ) : null}
            </li>
          ))}
        </ul>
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
        <OrganizationKeyWrapsCheck verifiedOn={verifiedOn} onDeleted={reloadShown} />
      ) : null}
      {addTo && published ? (
        <AddMemberDialog
          room={addTo}
          published={published}
          onClose={() => {
            setAddTo(null);
            void reloadShown();
          }}
        />
      ) : null}
      {ownerOf && published ? (
        <AssignOwnerDialog
          room={ownerOf}
          published={published}
          onClose={() => {
            setOwnerOf(null);
            void reloadShown();
          }}
        />
      ) : null}
    </div>
  );
});
