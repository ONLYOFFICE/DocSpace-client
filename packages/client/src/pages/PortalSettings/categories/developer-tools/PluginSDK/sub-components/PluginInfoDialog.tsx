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

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Heading, HeadingLevel } from "@onlyoffice/apps-ui-kit/components/heading";
import { Link, LinkTarget, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { useTheme } from "@onlyoffice/apps-ui-kit/context/ThemeContext";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";

import GithubLight from "PUBLIC_DIR/images/thirdparties/github.light.react.svg";
import GithubDark from "PUBLIC_DIR/images/thirdparties/github.dark.react.svg";
import PluginDefaultLogoUrl from "PUBLIC_DIR/images/plugin.default-logo.png";

import { PluginStatus } from "SRC_DIR/helpers/plugins/enums";
import type { TPluginRow } from "SRC_DIR/helpers/plugins/rows";

import { VersionText } from "./PluginsList/cells";
import {
  getAuthorName,
  getHomePageUrl,
  getPluginImageUrl,
  getPluginRowNote,
} from "./PluginsList/utils";
import styles from "../PluginSDK.module.scss";

type PluginInfoDialogProps = {
  row: TPluginRow;
  language: string;
  onClose: () => void;
};

const PluginInfoDialog = ({ row, language, onClose }: PluginInfoDialogProps) => {
  const { t } = useTranslation(["WebPlugins", "Common", "OAuth"]);
  const { isBase } = useTheme();

  const note = getPluginRowNote(t, row);

  const getStatus = () => {
    if (note?.kind === "load") return t("PluginLoadFailed");
    if (note?.kind === "init") return t("PluginInitFailed");
    if (note) return note.text;
    if (!row.plugin) return null;

    return row.plugin.status === PluginStatus.active
      ? t("NotNeedSettings")
      : t("NeedSettings");
  };

  const status = getStatus();
  const failure = note?.kind === "load" || note?.kind === "init" ? note.text : null;
  const homePage = getHomePageUrl(row.homePage);
  const domains = row.cspDomains
    ?.split(",")
    .map((domain) => domain.trim())
    .filter(Boolean);

  const property = (label: string, value: React.ReactNode, testId: string) => (
    <>
      <Text className={styles.infoLabel} fontSize="13px" lineHeight="20px">
        {label}
      </Text>
      <div className={styles.infoValue} data-testid={testId}>
        {typeof value === "string" ? (
          <Text fontSize="13px" lineHeight="20px" fontWeight={600}>
            {value}
          </Text>
        ) : (
          value
        )}
      </div>
    </>
  );

  return (
    <ModalDialog
      visible
      displayType={ModalDialogType.aside}
      onClose={onClose}
      withBodyScroll
      dataTestId="plugin-info-dialog"
    >
      <ModalDialog.Header>{`${t("Common:Info")} (${row.title})`}</ModalDialog.Header>
      <ModalDialog.Body>
        <div className={styles.info}>
          <img
            className={styles.infoLogo}
            src={getPluginImageUrl(row) || PluginDefaultLogoUrl}
            alt=""
          />

          {row.description ? (
            <section className={styles.infoSection}>
              <Heading level={HeadingLevel.h3} fontSize="16px" isBold>
                {t("Common:DescriptionLabel")}
              </Heading>
              <Text
                fontSize="13px"
                lineHeight="20px"
                dataTestId="plugin_info_description"
              >
                {row.description}
              </Text>
            </section>
          ) : null}

          <section className={styles.infoSection}>
            <Heading level={HeadingLevel.h3} fontSize="16px" isBold>
              {t("Common:Properties")}
            </Heading>
            <div className={styles.infoProperties}>
              {property(
                t("Common:ByAuthor"),
                getAuthorName(row),
                "plugin_info_author",
              )}
              {property(
                t("PluginAccess"),
                row.owner === "workspace"
                  ? t("AccessWorkspace")
                  : t("AccessPersonal"),
                "plugin_info_access",
              )}
              {row.scopes.length
                ? property(
                    t("PluginScopes"),
                    <div className={styles.infoList}>
                      {row.scopes.map((scope) => (
                        <Text
                          key={scope}
                          fontSize="13px"
                          lineHeight="20px"
                          fontWeight={600}
                        >
                          {scope}
                        </Text>
                      ))}
                    </div>,
                    "plugin_info_scopes",
                  )
                : null}
              {property(
                t("Common:Version"),
                <VersionText row={row} isSecondary={false} />,
                "plugin_info_version",
              )}
              {row.createOn
                ? property(
                    t("Common:LastModified"),
                    getCorrectDate(language, row.createOn),
                    "plugin_info_modified",
                  )
                : null}
              {status
                ? property(
                    t("Common:Status"),
                    <>
                      <Text
                        fontSize="13px"
                        lineHeight="20px"
                        fontWeight={600}
                        dataTestId="plugin_info_status_text"
                      >
                        {status}
                      </Text>
                      {failure ? (
                        <Text
                          className={styles.infoLabel}
                          fontSize="12px"
                          lineHeight="16px"
                          dataTestId="plugin_info_status_reason"
                        >
                          {failure}
                        </Text>
                      ) : null}
                    </>,
                    "plugin_info_status",
                  )
                : null}
              {homePage
                ? property(
                    t("Common:Homepage"),
                    <Link
                      className={styles.infoLink}
                      fontSize="13px"
                      fontWeight={600}
                      lineHeight="20px"
                      type={LinkType.page}
                      href={homePage}
                      target={LinkTarget.blank}
                      isHovered
                      dataTestId="plugin_info_homepage"
                    >
                      {homePage}
                    </Link>,
                    "plugin_info_homepage_value",
                  )
                : null}
              {domains?.length
                ? property(
                    t("OAuth:AllowedOrigins"),
                    <div className={styles.infoList}>
                      {domains.map((domain) => (
                        <Text
                          key={domain}
                          fontSize="13px"
                          lineHeight="20px"
                          fontWeight={600}
                        >
                          {domain}
                        </Text>
                      ))}
                    </div>,
                    "plugin_info_domains",
                  )
                : null}
            </div>
          </section>

          {row.system && row.homePage ? (
            <Button
              icon={isBase ? <GithubLight /> : <GithubDark />}
              label={t("GoToRepo")}
              size={ButtonSize.small}
              scale
              onClick={() => window.open(row.homePage, "_blank", "noopener")}
              testId="plugin_info_go_to_repo_button"
            />
          ) : null}
        </div>
      </ModalDialog.Body>
    </ModalDialog>
  );
};

export default PluginInfoDialog;
