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

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import classNames from "classnames";

import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import { RoomIcon } from "@onlyoffice/apps-ui-kit/components/room-icon";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import FolderLocationIconSvgUrl from "PUBLIC_DIR/images/folder.location.react.svg?url";

import styles from "../new-files-panel.module.scss";

type FileChipProps = {
  icon?: string;
  title: string;
  children?: ReactNode;
  isIndented: boolean;
  onClick?: VoidFunction;
  onOpenLocation?: VoidFunction;
};

export const FileChip = ({
  icon,
  title,
  children = title,
  isIndented,
  onClick,
  onOpenLocation,
}: FileChipProps) => {
  const { t } = useTranslation(["Common"]);

  const content = (
    <>
      {icon ? (
        <RoomIcon
          className="file-icon"
          logo={icon}
          showDefault={false}
          title={title}
        />
      ) : null}
      <Text
        as="span"
        noSelect
        truncate
        fontSize="12px"
        fontWeight={600}
        lineHeight="16px"
      >
        {children}
      </Text>
    </>
  );

  return (
    <div
      className={classNames(styles.fileItem, {
        [styles.isRooms]: isIndented,
        [styles.isStatic]: !onClick,
        [styles.withoutIcon]: !icon,
      })}
    >
      {onClick ? (
        <button
          type="button"
          className="info-container"
          aria-label={title}
          onClick={onClick}
        >
          {content}
        </button>
      ) : (
        <div className="info-container">{content}</div>
      )}
      {onOpenLocation ? (
        <IconButton
          className="open-location-button"
          iconName={FolderLocationIconSvgUrl}
          size={16}
          onClick={onOpenLocation}
          ariaLabel={t("Common:OpenLocation")}
        />
      ) : null}
    </div>
  );
};
