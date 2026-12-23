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
import { useTranslation } from "react-i18next";

import { EmptyView } from "../../empty-view";
import { useTheme } from "@onlyoffice/apps-ui-kit/context/ThemeContext";

import { useRecoveryKeyOpensFiles } from "../../../context/recovery-key";

import EmptyPrivateRoomLightIcon from "PUBLIC_DIR/images/emptyview/empty.private.room.light.svg";
import EmptyPrivateRoomDarkIcon from "PUBLIC_DIR/images/emptyview/empty.private.room.dark.svg";

// Empty state for the rooms-LIST view (zero private rooms in the tenant).
// Matches the SDK rooms-list empty pattern — illustration + title +
// description, no inline CTAs. Room creation lives in the section header
// "New room" quick-action; surfacing a second CTA here would be redundant
// and breaks parity with (rooms)/RoomsEmptyView.

export const EmptyPrivateRoomsList: React.FC = () => {
  const { t } = useTranslation(["Common"]);
  const { isBase } = useTheme();
  const hasRecoveryKey = useRecoveryKeyOpensFiles();

  const icon = isBase ? (
    <EmptyPrivateRoomLightIcon />
  ) : (
    <EmptyPrivateRoomDarkIcon />
  );

  return (
    <EmptyView
      icon={icon}
      title={t("Common:PrivateRoomsListEmptyTitle")}
      description={
        hasRecoveryKey
          ? t("Common:PrivateRoomsListEmptyDescriptionWithRecoveryKey")
          : t("Common:PrivateRoomsListEmptyDescription")
      }
      options={[]}
    />
  );
};

export default EmptyPrivateRoomsList;
