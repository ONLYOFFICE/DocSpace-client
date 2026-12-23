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

import { useEffect, useId, type KeyboardEvent, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";

import {
  Avatar,
  AvatarRole,
  AvatarSize,
} from "@onlyoffice/apps-ui-kit/components/avatar";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { consumeKey } from "@onlyoffice/apps-ui-kit/utils/consume-key";
import { ButtonKeys } from "@docspace/shared/enums";
import { useEventCallback } from "@docspace/shared/hooks/useEventCallback";

import CrossReactSvgUrl from "PUBLIC_DIR/images/icons/16/cross.react.svg?url";

import type { NotificationCardProps } from "../PluginNotificationCards.types";
import {
  getCardTimeout,
  MAX_CARD_BUTTONS,
  stopEnterRepeat,
} from "../PluginNotificationCards.utils";

import styles from "../PluginNotificationCards.module.scss";

export const NotificationCard = ({
  card,
  hidden,
  icon,
  onClose,
}: NotificationCardProps) => {
  const { t } = useTranslation(["Common"]);
  const titleId = useId();
  const textId = useId();

  const { pluginName, title, text, avatar, buttons, timeout } = card;

  const dismiss = useEventCallback(() => onClose(() => card.onClose?.()));

  useEffect(() => {
    const delay = getCardTimeout(timeout);

    if (!delay) return undefined;

    const timer = setTimeout(dismiss, delay);

    return () => clearTimeout(timer);
  }, [card, timeout, dismiss]);

  const skipDoubleClick = (e: MouseEvent) => {
    if (e.detail > 1) e.stopPropagation();
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key !== ButtonKeys.esc) return;

    e.stopPropagation();
    dismiss();
  };

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      aria-describedby={text ? textId : undefined}
      className={styles.card}
      hidden={hidden}
      onClickCapture={skipDoubleClick}
      onKeyDownCapture={stopEnterRepeat}
      onKeyDown={(e) =>
        e.key === ButtonKeys.enter ? consumeKey(e) : e.stopPropagation()
      }
      onKeyUp={onKeyUp}
      data-testid={`plugin_notification_card_${pluginName}`}
    >
      <div className={styles.header}>
        {avatar === undefined ? (
          <span className={styles.icon}>{icon}</span>
        ) : (
          <Avatar
            className={styles.avatar}
            size={AvatarSize.base}
            role={AvatarRole.none}
            source={avatar}
            userName={title}
            isNotIcon
            noClick
          />
        )}
        <div className={styles.body}>
          <Text
            id={titleId}
            className={styles.line}
            fontSize="15px"
            fontWeight={600}
            lineHeight="20px"
          >
            {title}
          </Text>
          {text ? (
            <Text
              id={textId}
              className={styles.line}
              fontSize="13px"
              lineHeight="18px"
            >
              {text}
            </Text>
          ) : null}
        </div>
        <IconButton
          className={styles.close}
          iconName={CrossReactSvgUrl}
          size={16}
          onClick={dismiss}
          ariaLabel={t("Common:CloseButton")}
          dataTestId="plugin_notification_card_close"
        />
      </div>
      {buttons?.length ? (
        <div className={styles.buttons}>
          {buttons.slice(0, MAX_CARD_BUTTONS).map((button, index) => (
            <Button
              key={`${button.label}-${index}`}
              scale
              size={ButtonSize.normal}
              label={button.label}
              primary={button.primary}
              onClick={() => onClose(() => button.onClick?.())}
              testId={`plugin_notification_card_button_${index}`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
};
