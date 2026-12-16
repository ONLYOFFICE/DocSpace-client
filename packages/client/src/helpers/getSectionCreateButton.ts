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

import { DeviceType } from "@docspace/shared/enums";
import type { TTranslation } from "@docspace/shared/types";
import type { ContextMenuModel } from "@onlyoffice/apps-ui-kit/components/context-menu";
import type { MainButtonProps } from "@onlyoffice/apps-ui-kit/components/main-button/MainButton.types";
import { getNewRoomLabel } from "./newRoomLabel";
import { getAiWorkspaceCreateLabel } from "./aiWorkspace";

type TGetCreateModel = (
  t: TTranslation,
  isSectionMenu?: boolean,
) => ContextMenuModel[] | null;

export type GetSectionCreateButtonParams = {
  t: TTranslation;

  isContactsPage: boolean;
  isContactsGroupsPage: boolean;
  isContactsGuestsPage: boolean;
  isRoomsFolder: boolean;
  /**
   * The AI Chat section's lists; they create what they hold, as the Rooms
   * root creates rooms, and the button says what ("New agent" or "New").
   */
  isAiHubFolder?: boolean;
  /** The address query of the page: which AI Chat list is shown. */
  search?: string;
  isFormsSection: boolean;
  isFormsFolder: boolean;
  /** An open knowledge base (a Knowledge room): its button adds files and websites. */
  isKnowledgeBase?: boolean;

  selectedFolderId?: number | string;

  getFolderModel: TGetCreateModel;
  getContactsModel: TGetCreateModel;
  onCreateRoom: () => void;
  createGroup: (parentId?: number | string, context?: string) => void;
};

export type SectionCreateButtonResult = {
  showMainButton: boolean;
  mainButtonProps?: MainButtonProps;
};

const HIDDEN: SectionCreateButtonResult = { showMainButton: false };

/** Only a phone gets the floating Create button; a tablet and a desktop show it in the filter row. */
export const isCreateButtonFloating = (deviceType?: DeviceType) =>
  deviceType === DeviceType.mobile;

export const getSectionCreateButton = ({
  t,
  isContactsPage,
  isContactsGroupsPage,
  isContactsGuestsPage,
  isRoomsFolder,
  isAiHubFolder = false,
  search = "",
  isFormsSection,
  isFormsFolder,
  isKnowledgeBase = false,
  selectedFolderId,
  getFolderModel,
  getContactsModel,
  onCreateRoom,
  createGroup,
}: GetSectionCreateButtonParams): SectionCreateButtonResult => {
  if (isFormsSection && isFormsFolder) {
    const model = getFolderModel(t);
    if (!model || model.length === 0) return HIDDEN;

    return {
      showMainButton: true,
      mainButtonProps: {
        text: t("Common:CreateFormSpace"),
        isDropdown: false,
        model: [],
        onAction: () => onCreateRoom(),
      },
    };
  }

  // The AI Chat section's lists create rooms too: each the kind it lists
  // (it answers `onCreateRoom`).
  if (isRoomsFolder || isAiHubFolder) {
    const model = getFolderModel(t);
    if (!model || model.length === 0) return HIDDEN;

    return {
      showMainButton: true,
      mainButtonProps: {
        text: isAiHubFolder
          ? getAiWorkspaceCreateLabel(t, search)
          : getNewRoomLabel(t),
        isDropdown: false,
        model: [],
        onAction: () => onCreateRoom(),
      },
    };
  }

  if (isContactsPage) {
    if (isContactsGuestsPage) return HIDDEN;

    const model = getContactsModel(t);
    if (!model || model.length === 0) return HIDDEN;

    if (isContactsGroupsPage) {
      return {
        showMainButton: true,
        mainButtonProps: {
          text: t("Common:New"),
          isDropdown: false,
          model: [],
          onAction: () => createGroup(selectedFolderId, "sidebar"),
        },
      };
    }

    return {
      showMainButton: true,
      mainButtonProps: {
        text: t("Common:Invite"),
        isDropdown: true,
        model,
      },
    };
  }

  const model = getFolderModel(t);
  if (!model || model.length === 0) return HIDDEN;

  return {
    showMainButton: true,
    mainButtonProps: {
      // A knowledge base takes what exists already: files from the storage
      // or the device, and public websites.
      text: isKnowledgeBase ? t("Common:AddButton") : t("Common:New"),
      isDropdown: true,
      model,
    },
  };
};

