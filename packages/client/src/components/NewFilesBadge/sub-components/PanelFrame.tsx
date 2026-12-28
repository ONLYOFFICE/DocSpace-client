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

import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import classNames from "classnames";

import { Backdrop } from "@onlyoffice/apps-ui-kit/components/backdrop";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Portal } from "@onlyoffice/apps-ui-kit/components/portal";
import { Scrollbar } from "@onlyoffice/apps-ui-kit/components/scrollbar";
import { ButtonKeys } from "@docspace/shared/enums";
import { isDesktop, isMobile } from "@docspace/shared/utils";

import type { PanelFrameProps } from "../NewFilesBadge.types";

import styles from "../new-files-panel.module.scss";

const isOnControl = (target: EventTarget | null) =>
  target instanceof Element && target.closest("button, a, [role=button]") !== null;

export const PanelFrame = ({
  position,
  onClose,
  title,
  children,

  onMarkAsRead,
  isMarkAsReadRunning,
  isMarkAsReadDisabled,
}: PanelFrameProps) => {
  const { t } = useTranslation(["Common"]);

  useEffect(() => {
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ButtonKeys.esc) {
        return onClose();
      }

      if (
        e.key === ButtonKeys.enter &&
        !isMarkAsReadDisabled &&
        !isOnControl(e.target)
      ) {
        return onMarkAsRead?.();
      }
    };

    window.addEventListener("keyup", onKeyUp);

    return () => {
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [onMarkAsRead, isMarkAsReadDisabled, onClose]);

  const markAsReadButton = onMarkAsRead ? (
    <Button
      className="mark-as-read-button"
      scale
      label={t("Common:MarkRead")}
      size={isDesktop() ? ButtonSize.small : ButtonSize.normal}
      onClick={onMarkAsRead}
      isLoading={isMarkAsReadRunning}
      isDisabled={isMarkAsReadDisabled}
      testId="mark_as_read_button"
    />
  ) : null;

  if (isMobile()) {
    return (
      <ModalDialog
        visible
        isCloseable
        onClose={onClose}
        displayType={ModalDialogType.aside}
        withFooterBorder={!!markAsReadButton}
        withBodyScroll
      >
        <ModalDialog.Header>{title}</ModalDialog.Header>
        <ModalDialog.Body>{children}</ModalDialog.Body>
        {markAsReadButton ? (
          <ModalDialog.Footer>{markAsReadButton}</ModalDialog.Footer>
        ) : null}
      </ModalDialog>
    );
  }

  const panelStyle = {
    height: `${position.maxHeight}px`,
    maxHeight: `${position.maxHeight}px`,
    top: `${position.top}px`,
    left: `${position.left}px`,
  };

  return (
    <Portal
      element={
        <>
          <div
            className={classNames(styles.panel, "new-files-panel")}
            style={panelStyle}
            onClick={(e) => e.stopPropagation()}
          >
            <Scrollbar autoFocus>{children}</Scrollbar>
            {markAsReadButton}
          </div>
          <Backdrop visible withoutBackground onClick={onClose} />
        </>
      }
    />
  );
};
