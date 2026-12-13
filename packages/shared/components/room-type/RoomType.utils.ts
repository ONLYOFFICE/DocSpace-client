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

import { TTranslation } from "../../types";
import { RoomsType, RoomsTypePrivate } from "../../enums";

export const getRoomTypeTitleTranslation = (
  t: TTranslation,
  roomType: RoomsType = 1,
  isTemplate: boolean = false,
  isFormSection: boolean = false,
) => {
  if (isFormSection)
    return isTemplate ? t("Common:FromTemplate") : t("Common:FormSetTitle");

  if (isTemplate) return t("Common:FromTemplate");

  switch (roomType) {
    case RoomsType.EditingRoom:
      return t("Common:CollaborationRoomTitle");
    case RoomsType.VirtualDataRoom:
      return t("Common:VirtualDataRoom");
    case RoomsType.CustomRoom:
      return t("Common:CustomRoomTitle");
    case RoomsType.AIRoom:
      return t("Common:AIRoomTitle");
    case RoomsType.PublicRoom:
      return t("Common:PublicRoom");
    case RoomsType.FormRoom:
      return t("Common:FormFilingRoomTitle");
    case RoomsTypePrivate:
      return t("Common:PrivateRoomTitle");
    case RoomsType.InstructionsRoom:
      return t("Common:InstructionsRoomTitle");
    case RoomsType.KnowledgeRoom:
      return t("Common:KnowledgeRoomTitle");
    case RoomsType.AiProjectRoom:
      return t("Common:AIAgent");
    default:
      return "";
  }
};

/**
 * The AI Chat section's word for a room of type 10 or 11, which it lists as
 * a skill set or a knowledge base; `null` for any other type. The type
 * chooser and the type filter keep the room type's own name.
 */
export const getAiSourceTitleTranslation = (
  t: TTranslation,
  roomType?: RoomsType,
): string | null => {
  switch (roomType) {
    case RoomsType.InstructionsRoom:
      return t("Common:SkillSet");
    case RoomsType.KnowledgeRoom:
      return t("Common:Knowledge");
    default:
      return null;
  }
};

export const getRoomTypeDescriptionTranslation = (
  t: TTranslation,
  roomType: RoomsType = 1,
  isTemplate: boolean = false,
  isFormSection: boolean = false,
  hasRecoveryKey: boolean = false,
) => {
  if (isFormSection)
    return isTemplate
      ? t("Common:SetTemplateDescription")
      : t("Common:FormSetDescription");

  if (isTemplate) return t("Common:FromTemplateRoomInfo");

  switch (roomType) {
    case RoomsType.EditingRoom:
      return t("Common:CollaborationRoomDescription");
    case RoomsType.VirtualDataRoom:
      return t("Common:VirtualDataRoomDescription");
    case RoomsType.CustomRoom:
      return t("Common:CustomRoomDescription");
    case RoomsType.AIRoom:
      return t("Common:AIRoomDescription");
    case RoomsType.PublicRoom:
      return t("Common:PublicRoomInfo");
    case RoomsType.FormRoom:
      return t("Common:FormFilingRoomInfo");
    case RoomsTypePrivate:
      return hasRecoveryKey
        ? t("Common:PrivateRoomPanelDescriptionWithRecoveryKey")
        : t("Common:PrivateRoomPanelDescription");
    case RoomsType.InstructionsRoom:
      return t("Common:InstructionsRoomDescription");
    case RoomsType.KnowledgeRoom:
      return t("Common:KnowledgeRoomDescription");
    case RoomsType.AiProjectRoom:
      return t("Common:AIProjectRoomDescription");
    default:
      return "";
  }
};
