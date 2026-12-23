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

import { useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import classNames from "classnames";

import {
  ContextMenu,
  type ContextMenuModel,
  type ContextMenuRefType,
} from "@onlyoffice/apps-ui-kit/components/context-menu";
import { useInterfaceDirection } from "@onlyoffice/apps-ui-kit/context/InterfaceDirectionContext";
import { consumeKey } from "@onlyoffice/apps-ui-kit/utils/consume-key";
import { keyboardClickAt } from "@onlyoffice/apps-ui-kit/utils/keyboard-activation";

import type { ItemBadgeView } from "../PluginItemBadges.types";

import { ItemBadgeIcon } from "./ItemBadgeIcon";

import styles from "../PluginItemBadges.module.scss";

export const MoreItemBadges = ({ badges }: { badges: ItemBadgeView[] }) => {
  const menuRef = useRef<ContextMenuRefType>(null);
  const [isOpen, setIsOpen] = useState(false);
  const { isRTL } = useInterfaceDirection();

  const counter = `+${badges.length}`;

  const model: ContextMenuModel[] = badges.map(
    ({ key, iconUrl, tooltip, onClick }) => ({
      key,
      label: tooltip,
      iconNode: <ItemBadgeIcon url={iconUrl} className={styles.menuIcon} />,
      onClick,
    }),
  );

  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();

    if (e.detail < 2)
      menuRef.current?.toggle(keyboardClickAt(e.currentTarget, isRTL));
  };

  const onMouseDown = (e: MouseEvent) => {
    if (isOpen) e.stopPropagation();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !isOpen) consumeKey(e);
  };

  return (
    <>
      <button
        type="button"
        className={classNames(styles.badge, styles.clickable)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={[counter, ...badges.map(({ tooltip }) => tooltip)].join(
          ", ",
        )}
        onClick={onClick}
        onMouseDown={onMouseDown}
        onKeyDown={onKeyDown}
        onDoubleClick={(e) => e.stopPropagation()}
        data-testid="plugin_item_badges_more"
      >
        {counter}
      </button>
      <ContextMenu
        ref={menuRef}
        model={model}
        onShow={() => setIsOpen(true)}
        onHide={() => setIsOpen(false)}
        withBackdrop
        dataTestId="plugin_item_badges_menu"
      />
    </>
  );
};
