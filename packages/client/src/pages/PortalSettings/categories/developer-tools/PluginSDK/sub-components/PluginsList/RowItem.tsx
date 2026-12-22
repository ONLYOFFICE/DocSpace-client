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

import { useTranslation } from "react-i18next";

import { Row, RowContent } from "@onlyoffice/apps-ui-kit/components/rows";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { ToggleButton } from "@onlyoffice/apps-ui-kit/components/toggle-button";

import PluginDefaultLogoUrl from "PUBLIC_DIR/images/plugin.default-logo.png";

import {
  canTogglePluginRow,
  isPluginRowChecked,
} from "SRC_DIR/helpers/plugins/rows";

import type { PluginRowProps } from "../../PluginSDK.types";
import { IncompatibleNote, RowNote } from "./cells";
import { getContextOptions } from "./getContextOptions";
import {
  getAuthorName,
  getPluginImageUrl,
  getPluginRowTestId,
} from "./utils";
import styles from "./PluginsList.module.scss";

const RowItem = ({ row, rights, isMe, ...actions }: PluginRowProps) => {
  const { t } = useTranslation(["WebPlugins", "Common"]);

  const authorName = getAuthorName(row);
  const toggleId = `plugin-toggle-${row.key}`;
  const testId = getPluginRowTestId(row);

  const details = [
    isMe ? `${authorName} (${t("Common:MeLabel")})` : authorName,
    row.owner === "workspace" ? t("AccessWorkspace") : t("AccessPersonal"),
    row.version,
  ].filter(Boolean);

  return (
    <Row
      element={
        <img
          className={styles.pluginLogo}
          src={getPluginImageUrl(row) || PluginDefaultLogoUrl}
          alt=""
        />
      }
      contextOptions={getContextOptions(t, row, rights, actions)}
      dataTestId={testId}
    >
      <RowContent className={styles.rowContent}>
        <div>
          <div className={styles.rowTitle}>
            <Text fontSize="14px" fontWeight={600} truncate>
              {row.title}
            </Text>
            <RowNote row={row} />
            <IncompatibleNote row={row} />
          </div>
          <Text
            className="row-content_text"
            fontSize="12px"
            fontWeight={600}
            truncate
          >
            {details.join(" | ")}
          </Text>
          {row.description ? (
            <Text
              className="row-content_text"
              fontSize="12px"
              fontWeight={400}
              truncate
            >
              {row.description}
            </Text>
          ) : null}
        </div>

        <div className={styles.toggleButtonWrapper}>
          <label className={styles.visuallyHidden} htmlFor={toggleId}>
            {`${row.title}, ${authorName}`}
          </label>
          <ToggleButton
            className="toggleButton"
            inputId={toggleId}
            isChecked={isPluginRowChecked(row)}
            isDisabled={!canTogglePluginRow(row, rights)}
            isLoading={actions.isSwitching(row)}
            onChange={() => actions.onToggle(row)}
            dataTestId="enable_plugin_toggle_button"
          />
        </div>
      </RowContent>
    </Row>
  );
};

export default RowItem;
