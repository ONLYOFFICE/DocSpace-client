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
import { useTranslation } from "react-i18next";

import api from "@docspace/shared/api";
import type { TNewFiles } from "@docspace/shared/api/rooms/types";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import type { Nullable } from "@docspace/shared/types";
import { RoomsType } from "@docspace/shared/enums";

import { PluginErrorBoundary } from "SRC_DIR/components/plugins/PluginErrorBoundary";
import { useStore } from "SRC_DIR/store/useStore";

import PluginDefaultLogoUrl from "PUBLIC_DIR/images/plugin.default-logo.png";

import type {
  NewFilesPanelInjectStore,
  NewFilesPanelProps,
} from "../NewFilesBadge.types";

import { useMarkAsReadAction } from "../useMarkAsReadAction";

import { NewFilesPanelLoader } from "./NewFilesPanelLoader";
import { NewFilesPanelItem } from "./NewFilesPanelItem";
import { PanelFrame } from "./PanelFrame";
import { NotificationGroup } from "./PluginNotifications/NotificationGroup";
import { useNotificationGroups } from "./PluginNotifications/useNotificationGroups";

const MIN_LOADER_TIMER = 500;

type TRoomsSection = "rooms" | "forms" | "private";

/** The section a room of the rooms news belongs to: Forms by its type, Private by its setting. */
const sectionOfRoom = (room: {
  roomType?: RoomsType;
  private?: boolean;
}): TRoomsSection => {
  if (room.roomType === RoomsType.FormRoom) return "forms";
  return room.private ? "private" : "rooms";
};

/**
 * The rooms news has no listing per section: `rooms/news` answers every room
 * under the Rooms root, form and private rooms included, so each section's
 * panel keeps its own.
 * Spec: private-rooms/sidebar-section, "New-items counter on the section item"
 */
export const filterRoomGroups = (
  groups: TNewFiles[],
  section: TRoomsSection,
) =>
  groups
    .map(({ date, items }) => ({
      date,
      items: items.filter(
        (item) => !("room" in item) || sectionOfRoom(item.room) === section,
      ),
    }))
    .filter(({ items }) => items.length > 0);

const mergeFolderGroups = (folderGroups: TNewFiles[][]) => {
  if (folderGroups.length === 1) return folderGroups[0];

  const groupsByDay = new Map<number, TNewFiles>();

  folderGroups.flat().forEach(({ date, items }) => {
    const day = new Date(date).setHours(0, 0, 0, 0);
    const group = groupsByDay.get(day);

    if (group) {
      group.items = [...group.items, ...items];
      return;
    }

    groupsByDay.set(day, { date, items: [...items] });
  });

  return [...groupsByDay.entries()]
    .sort(([dayA], [dayB]) => dayB - dayA)
    .map(([, group]) => group);
};

export const NewFilesPanelComponent = ({
  position,
  folderId,
  folderIds,
  hasNewFiles = true,
  pluginItems = [],
  onClose,

  isRoom,

  culture,
  markAsRead,
  openRoomId,
}: NewFilesPanelProps) => {
  const { t } = useTranslation(["Files"]);
  const pluginStore = useStore("pluginStore");
  const [withFiles, setWithFiles] = React.useState(hasNewFiles);
  const [isLoading, setIsLoading] = React.useState(withFiles);
  const [data, setData] = React.useState<TNewFiles[]>([]);
  const [hasPlugins] = React.useState(pluginItems.length > 0);

  const requestRunning = React.useRef<boolean>(false);
  const dataFetched = React.useRef<boolean>(false);
  const timerRef = React.useRef<Nullable<NodeJS.Timeout>>(null);

  const roomsSection: TRoomsSection | null =
    folderId === "rooms" || folderId === "forms" || folderId === "private"
      ? folderId
      : null;
  const isRooms = roomsSection !== null;

  const fetchFolderIds = React.useMemo(
    () => (folderIds?.length ? folderIds : [folderId]),
    [folderIds, folderId],
  );

  const {
    groups: pluginGroups,
    markAsRead: markPluginsAsRead,
    hasMarkAsRead: hasPluginMarkAsRead,
    isMarkAsReadReady: isPluginMarkAsReadReady,
    runAction,
    leaveOut,
  } = useNotificationGroups(pluginItems, onClose, withFiles);

  const markFilesAsRead = async () => {
    const folderIDs: (string | number)[] = [];

    if (isRooms) {
      data.forEach(({ items }) => {
        items.forEach((item) => {
          if ("room" in item) folderIDs.push(item.room.id);
        });
      });
    } else {
      folderIDs.push(...fetchFolderIds);
    }

    await markAsRead?.(folderIDs, []);
  };

  const { isRunning: isMarkAsReadRunning, run: markAsReadAction } =
    useMarkAsReadAction(() => {
      const pluginsMarking = markPluginsAsRead();

      return withFiles ? markFilesAsRead() : pluginsMarking;
    }, onClose);

  const isMarkAsReadReady = withFiles
    ? !isRooms || !isLoading
    : isPluginMarkAsReadReady;

  React.useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  React.useEffect(() => {
    if (
      !withFiles ||
      !folderId ||
      dataFetched.current ||
      requestRunning.current
    )
      return;

    const getData = async () => {
      try {
        setIsLoading(true);
        const startLoaderTime = new Date();

        const newFiles = isRooms
          ? await api.files.getNewFiles("rooms")
          : mergeFolderGroups(
              await Promise.all(
                fetchFolderIds.map((id) => api.files.getNewFolderFiles(id)),
              ),
            );

        dataFetched.current = true;
        requestRunning.current = false;

        setData(
          roomsSection ? filterRoomGroups(newFiles, roomsSection) : newFiles,
        );
        const currentDate = new Date();

        const ms = currentDate.getTime() - startLoaderTime.getTime();
        if (ms < MIN_LOADER_TIMER) {
          timerRef.current = setTimeout(() => {
            setIsLoading(false);

            return;
          }, MIN_LOADER_TIMER - ms);
        }

        setIsLoading(false);
      } catch (e) {
        requestRunning.current = false;
        if (hasPlugins) setWithFiles(false);
        else onClose();
        setIsLoading(false);
        toastr.error(e as string);
      }
    };

    requestRunning.current = true;

    getData();
  }, [
    withFiles,
    folderId,
    fetchFolderIds,
    isRooms,
    roomsSection,
    hasPlugins,
    onClose,
    setIsLoading,
  ]);

  const isFilesFirst = pluginGroups.length === 0;

  const files = isLoading ? (
    <NewFilesPanelLoader isRooms={isRooms} isFirst={isFilesFirst} />
  ) : (
    data.map(({ date, items }, index) => {
      return (
        <NewFilesPanelItem
          key={date}
          date={date}
          items={items}
          isRooms={isRooms}
          isFirst={index === 0 && isFilesFirst}
          culture={culture}
          onClose={onClose}
          roomId={isRoom ? folderId : openRoomId}
        />
      );
    })
  );

  return (
    <PanelFrame
      position={position}
      onClose={onClose}
      title={
        isRooms ? t("NewInRooms") : isRoom ? t("NewInRoom") : t("NewInFolder")
      }
      onMarkAsRead={
        withFiles || hasPluginMarkAsRead ? markAsReadAction : undefined
      }
      isMarkAsReadRunning={isMarkAsReadRunning}
      isMarkAsReadDisabled={!isMarkAsReadReady}
    >
      {pluginGroups.map(({ source, notifications }, index) => (
        <PluginErrorBoundary
          key={source.key}
          pluginName={source.pluginName}
          onError={() => leaveOut(source)}
        >
          <NotificationGroup
            label={source.label}
            count={isRoom ? 1 : source.count}
            notifications={notifications}
            isFirst={index === 0}
            fallbackIcon={
              <img
                src={
                  pluginStore.getPluginImageUrl(source.pluginName) ||
                  PluginDefaultLogoUrl
                }
                alt=""
              />
            }
            getIconUrl={(icon) =>
              pluginStore.getPluginIconUrl(source.pluginName, icon)
            }
            onAction={(action) => runAction(source, action)}
          />
        </PluginErrorBoundary>
      ))}
      {files}
    </PanelFrame>
  );
};

export const NewFilesPanel = inject(
  ({
    settingsStore,
    filesActionsStore,
    selectedFolderStore,
  }: NewFilesPanelInjectStore) => {
    const { culture } = settingsStore;
    const { markAsRead } = filesActionsStore;
    const { navigationPath, isRoom, id } = selectedFolderStore;

    return {
      culture,
      markAsRead,
      openRoomId: navigationPath?.find((r) => r.isRoom)?.id ?? (isRoom ? id : null),
    };
  },
)(observer(NewFilesPanelComponent));

