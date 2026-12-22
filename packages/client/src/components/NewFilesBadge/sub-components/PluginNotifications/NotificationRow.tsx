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

import classNames from "classnames";

import {
  Avatar,
  AvatarRole,
  AvatarSize,
} from "@onlyoffice/apps-ui-kit/components/avatar";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import { FileChip } from "../FileChip";

import type { NotificationRowProps } from "./PluginNotifications.types";

import styles from "./PluginNotifications.module.scss";

export const NotificationRow = ({
  notification,
  fallbackIcon,
  getIconUrl,
  onAction,
}: NotificationRowProps) => {
  const { id, title, text, icon, avatar, attachments, onClick } = notification;

  const message = (
    <>
      {avatar === undefined ? (
        <span className={styles.icon}>
          {icon ? <img src={getIconUrl(icon)} alt="" /> : fallbackIcon}
        </span>
      ) : (
        <Avatar
          className={styles.avatar}
          size={AvatarSize.extraSmall}
          role={AvatarRole.none}
          source={avatar}
          userName={title}
          isNotIcon
          noClick
        />
      )}
      <span className={styles.body}>
        <Text
          as="span"
          className={styles.title}
          fontSize="13px"
          fontWeight={600}
          lineHeight="18px"
          truncate
        >
          {title}
        </Text>
        {text ? (
          <Text
            as="span"
            className={styles.text}
            fontSize="12px"
            lineHeight="16px"
          >
            {text}
          </Text>
        ) : null}
      </span>
    </>
  );

  return (
    <div className={styles.row} data-testid={`plugin_notification_${id}`}>
      {onClick ? (
        <button
          type="button"
          className={classNames(styles.message, styles.clickable)}
          onClick={() => onAction(() => notification.onClick?.())}
        >
          {message}
        </button>
      ) : (
        <div className={styles.message}>{message}</div>
      )}
      {attachments?.length ? (
        <div className={styles.attachments}>
          {attachments.map((attachment, index) => (
            <FileChip
              key={`${attachment.title}-${index}`}
              icon={attachment.icon && getIconUrl(attachment.icon)}
              title={attachment.title}
              isIndented
              onClick={
                attachment.onClick &&
                (() => onAction(() => attachment.onClick?.()))
              }
              onOpenLocation={
                attachment.onLocationClick &&
                (() => onAction(() => attachment.onLocationClick?.()))
              }
            />
          ))}
        </div>
      ) : null}
    </div>
  );
};
