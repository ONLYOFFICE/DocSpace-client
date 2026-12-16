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

import type React from "react";
import copy from "copy-to-clipboard";
import config from "PACKAGE_FILE";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import type { TTranslation } from "@docspace/shared/types";
import type {
  TFileSecurity,
  TFileViewAccessibility,
  TFolderSecurity,
} from "@docspace/shared/api/files/types";
import type { TRoom, TRoomSecurity } from "@docspace/shared/api/rooms/types";
import {
  Events,
  FolderType,
  RoomsType,
  ShareAccessRights,
} from "@docspace/shared/enums";

import {
  setView,
  showInfoPanel,
} from "SRC_DIR/helpers/info-panel";

export const systemFolders = [
  FolderType.InProgress,
  FolderType.Done,
  FolderType.SubFolderDone,
  FolderType.SubFolderInProgress,
];

export type TContextItemSecurity = Partial<
  TFileSecurity & TFolderSecurity & TRoomSecurity
>;

export type TContextItem = {
  id: number;
  title: string;
  /** A website of a knowledge base, with its address. */
  isWebsite?: boolean;
  url?: string;
  access?: ShareAccessRights;
  security?: TContextItemSecurity;
  viewAccessibility?: TFileViewAccessibility;
  contextOptions?: string[];
  fileExst?: string;
  exst?: string | null;
  folderId?: number;
  parentId?: number;
  rootFolderId?: number;
  rootFolderType?: FolderType;
  parentRoomType?: FolderType;
  roomType?: RoomsType;
  type?: FolderType;
  providerKey?: string;
  providerId?: number;
  external?: boolean;
  isLinkExpired?: boolean;
  passwordProtected?: boolean;
  shared?: boolean;
  canShare?: boolean;
  href?: string;
  webUrl?: string;
  viewUrl?: string;
  shortWebUrl?: string;
  canOpenPlayer?: boolean;
  locked?: boolean;
  encrypted?: boolean;
  private?: boolean;
  isFolder?: boolean;
  isRoom?: boolean;
  isTemplate?: boolean;
  isEdit?: boolean;
  isEditing?: boolean;
  isPDFForm?: boolean;
  startFilling?: boolean;
  inRoom?: boolean;
  pinned?: boolean;
  requestToken?: string;
  customFilterEnabled?: boolean;
  customFilterEnabledBy?: string;
  indexing?: boolean;
  sendFormToExternalDB?: boolean;
};

// the option shape this store builds is looser than ui-kit's
// ContextMenuModel (store-specific onClick signatures, string-keyed
// separators); results are cast to ContextMenuModel[] at the public
// boundaries. Align with ContextMenuModel once the .js consumers are typed.
export type TContextOption = {
  id?: string;
  key: string;
  label?: React.ReactNode;
  icon?: string;
  iconNode?: React.ReactNode;
  disabled?: boolean | string;
  isSeparator?: boolean;
  onClick?: (...args: never[]) => unknown;
  items?: TContextOption[];
  className?: string;
  placement?: "top" | "topLast";
};

type TMenuGroupKey = string | { key: string };

export type TMenuGroupConfig = {
  groupKey: string;
  groupLabel: React.ReactNode;
  groupIcon?: string;
  itemKeys: TMenuGroupKey[] | { key: string }[][];
  needsGrouping?: boolean;
  minItemsCount?: number;
};

type TCreateEventPayload = {
  extension?: string;
  id?: number;
  fromTemplate?: boolean;
  title?: string;
  openEditor?: boolean;
  edit?: boolean;
  isFormsCreate?: boolean;
  /** The "AI rooms" section's chooser: Instructions, Knowledge, AI project. */
  isAiRoomsCreate?: boolean;
  /** "New project" in the "AI Projects" section: the project form, no chooser. */
  isAiProjectCreate?: boolean;
  // ROOM_CREATE only: opens the create-room dialog on this preset type and
  // locks the type chooser (read by GlobalEvents / CreateRoomEvent).
  startRoomType?: RoomsType;
};

// the still-.js GlobalEvents component reads these extra
// fields off the dispatched CustomEvent.
export type TStoreCustomEvent = CustomEvent & {
  item?: TContextItem;
  cb?: (room: TRoom) => void;
  payload?: TCreateEventPayload;
  title?: string;
};

export const onClickLinkForPortal = (item: TContextItem, t: TTranslation) => {
  const { fileExst, canOpenPlayer, webUrl, id } = item;

  const isFile = !!fileExst;
  // the original .js passed a possibly-undefined webUrl
  // through to copy() unchecked — the cast keeps that behavior.
  copy(
    isFile
      ? canOpenPlayer
        ? `${window.location.href}&preview=${id}`
        : (webUrl as string)
      : `${window.location.origin + config.homepage}/filter?folder=${id}`, // TODO: Change url by category
  );

  toastr.success(t("Common:LinkCopySuccess"));
};

export const filterModel = (model: TContextOption[], filter: string[]) => {
  const options: TContextOption[] = [];
  let index = 0;
  const last = model.length;

  // Keys that should preserve their items without filtering
  const preserveItemsKeys = ["add-to-group"];

  for (index; index < last; index++) {
    if (filter.includes(model[index].key)) {
      options[index] = model[index];
      if (model[index].items) {
        // Skip filtering items for keys that need to preserve dynamic items
        if (!preserveItemsKeys.includes(model[index].key)) {
          options[index].items = model[index].items!.filter((item) =>
            filter.includes(item.key),
          );

          if (options[index].items!.length === 1) {
            options[index] = options[index].items![0];
          }
        }
      }
    }
  }

  return options.filter((o) => !!o);
};

// every current call site passes only `item`, so `view` is
// undefined at runtime; the cast preserves that pre-existing behavior of
// calling setView(undefined).
export const onShowInfoPanel = (item?: TContextItem, view?: string) => {
  showInfoPanel();

  if (item) {
    setView(view as string);
  }
};

export const onClickEditRoom = (item: TContextItem) => {
  const event: TStoreCustomEvent = new CustomEvent(Events.ROOM_EDIT, {
    detail: { context: "context_menu" },
  });
  event.item = item;
  window.dispatchEvent(event);
};

export const onEditRoomTemplate = (
  item: TContextItem,
  cb?: (room: TRoom) => void,
) => {
  const event: TStoreCustomEvent = new CustomEvent(Events.ROOM_EDIT, {
    detail: { context: "context_menu" },
  });
  event.item = { ...item, isEdit: true };
  event.cb = cb;
  window.dispatchEvent(event);
};

export function placePlugins(
  result: TContextOption[],
  pluginItems: TContextOption[],
) {
  const newResult = [...result];
  const placementPlugins = pluginItems.filter((p) => p.placement);

  placementPlugins.forEach((option) => {
    if (option.placement === "top") {
      newResult.splice(0, 0, option);
    }

    if (option.placement === "topLast") {
      const firstSepIdx = newResult.findIndex((o) => o.isSeparator);
      const insertAt = firstSepIdx !== -1 ? firstSepIdx : newResult.length;
      newResult.splice(insertAt, 0, option);
    }
  });
  return newResult;
}

const ROOM_EXIT_KEYS = [
  "remove-shared-room",
  "leave-room",
  "archive-room",
  "unarchive-room",
  "delete",
];

export const layoutRoomOptions = (
  options: TContextOption[],
  customActions: TContextOption[],
): TContextOption[] => {
  const isExitOption = (option: TContextOption) =>
    ROOM_EXIT_KEYS.includes(option.key);

  const mainOptions = options.filter(
    (option) =>
      !option.disabled &&
      !isExitOption(option) &&
      option.key !== "more-options",
  );
  while (mainOptions[mainOptions.length - 1]?.isSeparator) mainOptions.pop();

  return [
    ...mainOptions,
    ...options.filter((option) => option.key === "more-options"),
    { key: "separator-custom-actions", isSeparator: true },
    ...customActions,
    { key: "separator-after-custom-actions", isSeparator: true },
    ...options.filter(isExitOption),
  ];
};

// An agent's menu (ai-agent-page, "Actions menu of an agent" and "Actions
// menu on a card"): select and open on a card, then Share agent and Agent
// info, Rename, pin and notifications, copy link, change owner and Leave
// agent, and Delete agent last after a separator. It offers no Edit agent.
const AGENT_HEAD_KEYS = ["select", "open"];
const AGENT_OMITTED_KEYS = new Set(["edit-room"]);
const AGENT_MAIN_KEYS = [
  "invite-users-to-room",
  "room-info",
  "rename",
  "pin-room",
  "unpin-room",
  "mute-room",
  "unmute-room",
  "link-for-room-members",
  "change-room-owner",
  "leave-room",
];
const AGENT_LAST_KEYS = ["delete"];
const AGENT_PLACED_KEYS = new Set([
  ...AGENT_HEAD_KEYS,
  ...AGENT_MAIN_KEYS,
  ...AGENT_LAST_KEYS,
]);

export const layoutAgentOptions = (
  options: TContextOption[],
  customActions: TContextOption[],
): TContextOption[] => {
  const shown = options.filter(
    (option) =>
      !option.isSeparator &&
      !option.disabled &&
      !AGENT_OMITTED_KEYS.has(option.key),
  );
  const pick = (keys: string[]) =>
    keys.flatMap((key) => shown.filter((option) => option.key === key));

  return [
    ...pick(AGENT_HEAD_KEYS),
    { key: "separator-agent-head", isSeparator: true },
    ...pick(AGENT_MAIN_KEYS),
    // Anything else the agent is offered (a plugin's More options) stays in
    // the main block.
    ...shown.filter((option) => !AGENT_PLACED_KEYS.has(option.key)),
    { key: "separator-custom-actions", isSeparator: true },
    ...customActions,
    { key: "separator-agent-delete", isSeparator: true },
    ...pick(AGENT_LAST_KEYS),
  ];
};

export const onShowEditingToast = (t: TTranslation) => {
  toastr.error(t("Files:DocumentEdited"));
};

export const onShowWaitOperationToast = (t: TTranslation) => {
  toastr.warning(t("Files:WaitOperation"));
};

export const onSuggestOformChanges = (item: { title?: string } | null) => {
  const formTitle = item?.title;

  // Without a template to name, the subject stays generic: interpolating an
  // absent title used to mail out "Suggesting changes for undefined".
  const subject = formTitle
    ? `Suggesting changes for ${formTitle}`
    : "Suggesting changes";

  // The query is encoded and kept on one line: the newlines and indentation
  // of a multi-line literal are part of the URL, and mail clients carry them
  // into the subject.
  const mailto = `mailto:marketing@onlyoffice.com?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(`${subject}.`)}`;

  // assigning a string to window.location is valid at
  // runtime (navigates) but lib.dom types the setter stricter — the cast
  // keeps the original statement.
  window.location = mailto as unknown as string & Location;
};

export const createMenuGroup = (
  options: TContextOption[],
  groupConfig: TMenuGroupConfig,
) => {
  const {
    groupKey,
    groupLabel,
    groupIcon,
    itemKeys,
    needsGrouping = false,
    minItemsCount = 1,
  } = groupConfig;

  let groupItems: TContextOption[] = [];

  if (needsGrouping) {
    let lastNonEmptyGroupIndex = -1;

    // needsGrouping callers always pass nested
    // { key }[][] itemKeys — the cast reflects that contract.
    (itemKeys as { key: string }[][]).forEach((group, groupIndex) => {
      const groupSubItems = group
        .map((groupItem) =>
          options.find((option) => option.key === groupItem.key),
        )
        .filter((menuItem): menuItem is TContextOption =>
          Boolean(menuItem && menuItem.disabled !== true),
        );

      if (groupSubItems.length > 0) {
        if (lastNonEmptyGroupIndex !== -1) {
          groupItems.push({
            key: `separator-after-group-${lastNonEmptyGroupIndex}`,
            isSeparator: true,
          });
        }

        groupSubItems.forEach((menuItem) => groupItems.push(menuItem));
        lastNonEmptyGroupIndex = groupIndex;
      }
    });
  } else {
    groupItems = (itemKeys as TMenuGroupKey[])
      .map((item) =>
        options.find(
          (option) =>
            option.key === (typeof item === "object" ? item.key : item),
        ),
      )
      .filter((option): option is TContextOption =>
        Boolean(option && option.disabled !== true),
      );
  }

  const itemsCount = groupItems.filter(
    (menuItem) => !menuItem.isSeparator && menuItem.disabled !== true,
  ).length;

  const shouldAddGroup = itemsCount > minItemsCount;

  return {
    group: shouldAddGroup
      ? {
          id: `option_${groupKey}`,
          key: groupKey,
          label: groupLabel,
          icon: groupIcon,
          items: groupItems,
        }
      : null,
    keysToRemove: shouldAddGroup
      ? needsGrouping
        ? (itemKeys as { key: string }[][]).flat().map((item) => item.key)
        : (itemKeys as TMenuGroupKey[]).map((item) =>
            typeof item === "object" ? item.key : item,
          )
      : [],
  };
};

export const onUploadAction = (type: "file" | "pdf" | "folder") => {
  const element =
    type === "file"
      ? document.getElementById("customFileInput")
      : type === "pdf"
        ? document.getElementById("customPDFInput")
        : document.getElementById("customFolderInput");

  element?.click();
};
