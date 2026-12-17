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
import { useId, useState } from "react";
import { isMobile } from "react-device-detect";
import { useTranslation } from "react-i18next";

import {
  Avatar,
  AvatarRole,
  AvatarSize,
} from "@onlyoffice/apps-ui-kit/components/avatar";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { Tooltip } from "@onlyoffice/apps-ui-kit/components/tooltip";
import { useTheme } from "@onlyoffice/apps-ui-kit/context/ThemeContext";
import { WhiteLabelLogoType } from "@onlyoffice/apps-ui-kit/enums";
import { getLogoUrl } from "@onlyoffice/apps-ui-kit/utils/getLogoUrl";
import { getBrandName } from "@docspace/shared/constants/brands";

import PluginIncompatibleSvg from "PUBLIC_DIR/images/plugin.incompatible.react.svg";

import type { TPluginRow } from "SRC_DIR/helpers/plugins/rows";

import { getAuthorAvatarRole, getAuthorName, getPluginRowNote } from "./utils";
import styles from "./PluginsList.module.scss";

const NOTE_TEST_IDS = {
  load: "load_error",
  init: "init_error",
  shadowed: "shadowed",
  notLoaded: "not_loaded",
} as const;

export const Author = ({ row, isMe }: { row: TPluginRow; isMe: boolean }) => {
  const { t } = useTranslation(["Common"]);
  const { isBase } = useTheme();

  const name = getAuthorName(row);

  return (
    <>
      {row.system ? (
        <img
          className={styles.authorLogo}
          src={getLogoUrl(WhiteLabelLogoType.Favicon, !isBase, true)}
          alt=""
        />
      ) : (
        <Avatar
          size={AvatarSize.min}
          role={getAuthorAvatarRole(row) ?? AvatarRole.none}
          dataTestId={`member_avatar_${getAuthorAvatarRole(row) ?? "none"}`}
          userName={name}
          source={row.createBy?.avatarSmall ?? ""}
          noClick
        />
      )}
      <Text className={styles.secondaryText} fontWeight={600} truncate>
        {name}
      </Text>
      {isMe ? (
        <Text
          className={classNames(styles.secondaryText, styles.meLabel)}
          fontWeight={600}
        >
          ({t("Common:MeLabel")})
        </Text>
      ) : null}
    </>
  );
};

const NoteIcon = ({
  className,
  title,
  text,
  testId,
}: {
  className: string;
  title?: string;
  text: string;
  testId: string;
}) => {
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);
  const tooltipId = useId();

  return (
    <>
      <div
        className={className}
        tabIndex={0}
        data-tooltip-id={tooltipId}
        aria-describedby={isTooltipOpen ? tooltipId : undefined}
        data-testid={testId}
        onFocus={() => setIsTooltipOpen(true)}
        onBlur={() => setIsTooltipOpen(false)}
        onMouseEnter={() => setIsTooltipOpen(true)}
        onMouseLeave={() => setIsTooltipOpen(false)}
        onClick={isMobile ? () => setIsTooltipOpen((open) => !open) : undefined}
      >
        <PluginIncompatibleSvg />
      </div>
      {isTooltipOpen ? (
        <Tooltip
          id={tooltipId}
          isOpen
          setIsOpen={setIsTooltipOpen}
          place="bottom"
          maxWidth="302px"
          openOnClick={isMobile}
          getContent={() => (
            <div>
              {title ? (
                <Text fontSize="12px" lineHeight="16px" fontWeight={600}>
                  {title}
                </Text>
              ) : null}
              <Text fontSize="12px" lineHeight="16px">
                {text}
              </Text>
            </div>
          )}
        />
      ) : null}
    </>
  );
};

export const RowNote = ({ row }: { row: TPluginRow }) => {
  const { t } = useTranslation(["WebPlugins", "Common"]);

  const note = getPluginRowNote(t, row);

  if (!note) return null;

  return (
    <NoteIcon
      className={classNames(styles.note, {
        [styles.warning]: note.kind !== "load",
      })}
      title={note.title}
      text={note.text}
      testId={`plugin_${NOTE_TEST_IDS[note.kind]}_${row.name}_icon`}
    />
  );
};

export const IncompatibleNote = ({ row }: { row: TPluginRow }) => {
  const { t } = useTranslation(["WebPlugins"]);

  if (row.compatible) return null;

  return (
    <NoteIcon
      className={styles.note}
      text={t("PluginIsNotCompatible", {
        organizationName: getBrandName("OrganizationName"),
        productName: getBrandName("ProductName"),
      })}
      testId={`plugin_incompatible_${row.name}_icon`}
    />
  );
};

export const VersionText = ({
  row,
  isSecondary = true,
}: {
  row: TPluginRow;
  isSecondary?: boolean;
}) => (
  <div className={styles.version}>
    <Text
      className={isSecondary ? styles.secondaryText : undefined}
      fontSize={isSecondary ? undefined : "13px"}
      lineHeight={isSecondary ? undefined : "20px"}
      fontWeight={600}
      truncate
    >
      {row.version}
    </Text>
    <IncompatibleNote row={row} />
  </div>
);
