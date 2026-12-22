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

import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { inject, observer } from "mobx-react";

import { QuotaForm } from "@docspace/shared/components/quota-form";
import { TRoomParams } from "@docspace/shared/utils/rooms";
import { RoomsType } from "@docspace/shared/enums";
import type { TTranslation } from "@docspace/shared/types";

type RoomQuotaProps = {
  setRoomParams: (roomParams: TRoomParams) => void;
  roomParams: TRoomParams;
  defaultQuota?: number;
  isEdit?: boolean;
  isTemplate?: boolean;
  isLoading: boolean;
  isFormSpace?: boolean;
};

/** The quota copy names what is being created: a space, an agent, a skill set, a knowledge base or a room. */
const getQuotaTexts = (
  t: TTranslation,
  roomType: TRoomParams["type"],
  isFormSpace?: boolean,
) => {
  if (isFormSpace)
    return {
      description: t("StorageDescriptionFormSpace"),
      checkboxLabel: t("DisableRoomQuotaFormSpace"),
    };

  switch (roomType) {
    case RoomsType.AiProjectRoom:
      return {
        description: t("StorageDescriptionAgent"),
        checkboxLabel: t("DisableRoomQuotaAgent"),
      };
    case RoomsType.InstructionsRoom:
      return {
        description: t("StorageDescriptionSkillSet"),
        checkboxLabel: t("DisableRoomQuotaSkillSet"),
      };
    case RoomsType.KnowledgeRoom:
      return {
        description: t("StorageDescriptionKnowledgeBase"),
        checkboxLabel: t("DisableRoomQuotaKnowledgeBase"),
      };
    default:
      return {
        description: t("StorageDescription"),
        checkboxLabel: t("DisableRoomQuota"),
      };
  }
};

const RoomQuota = ({
  setRoomParams,
  roomParams,
  defaultQuota,
  isEdit,
  isTemplate,
  isLoading,
  isFormSpace,
}: RoomQuotaProps) => {
  const { t } = useTranslation(["CreateEditRoomDialog", "Common"]);

  const onSetQuotaBytesSize = (size: string) => {
    setRoomParams({ ...roomParams, quota: Number(size) });
  };

  const defaultValue = useRef(roomParams.quota!);

  const { description, checkboxLabel } = getQuotaTexts(
    t,
    roomParams.type,
    isFormSpace,
  );

  return (
    <QuotaForm
      label={t("Common:StorageQuota")}
      description={description}
      checkboxLabel={checkboxLabel}
      onSetQuotaBytesSize={onSetQuotaBytesSize}
      initialSize={isEdit || isTemplate ? defaultValue.current : defaultQuota!}
      isDisabled={
        isLoading ||
        ("storageLocation" in roomParams &&
          roomParams.storageLocation.isThirdparty)
      }
      isLoading={false}
      isError={false}
    />
  );
};

export default inject(
  (
    { currentQuotaStore }: TStore,
    { roomParams }: { roomParams: TRoomParams },
  ) => {
    // A room of the AI section starts from the AI Chat default quota.
    return {
      defaultQuota: currentQuotaStore.defaultQuotaForRoomType(roomParams.type),
    };
  },
)(observer(RoomQuota));
