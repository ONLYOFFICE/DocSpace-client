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

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { getRecoveryKeyCoverage } from "@docspace/shared/api/privacy";
import type { TRecoveryKeyCoverage } from "@docspace/shared/api/privacy/types";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import StyledSettingsSeparator from "SRC_DIR/pages/PortalSettings/StyledSettingsSeparator";

import styles from "./OrganizationKey.module.scss";

const ROOMS_PAGE_SIZE = 100;

// Spec: private-rooms/key-management, "The tab shows how much of the portal is prepared for recovery"
export const OrganizationKeyCoverage = ({
  reads,
}: {
  /** Another number asks for the summary again. */
  reads: number;
}) => {
  const { t } = useTranslation(["Common"]);
  const [coverage, setCoverage] = useState<TRecoveryKeyCoverage | "failed" | null>(null);

  useEffect(() => {
    let stale = false;
    getRecoveryKeyCoverage(0, ROOMS_PAGE_SIZE)
      .then((read) => !stale && setCoverage(read))
      .catch(() => !stale && setCoverage("failed"));
    return () => {
      stale = true;
    };
  }, [reads]);

  if (!coverage) return null;

  return (
    <>
      <StyledSettingsSeparator />
      <section className={styles.section} data-testid="organization_key_coverage">
        <Text fontSize="16px" fontWeight={700}>
          {t("Common:OrganizationKeyCoverageTitle")}
        </Text>
        {coverage === "failed" ? (
          <Text className={styles.description} dataTestId="organization_key_coverage_failed">
            {t("Common:OrganizationKeyCoverageFailed")}
          </Text>
        ) : (
          <>
            <Text fontSize="14px" fontWeight={600} dataTestId="organization_key_coverage_files">
              {`${coverage.totalFiles - coverage.uncoveredFiles} / ${coverage.totalFiles}`}
            </Text>
            <Text className={styles.description} dataTestId="organization_key_coverage_unchecked">
              {coverage.uncoveredFiles === 0 && coverage.uncheckedFiles === 0
                ? t("Common:OrganizationKeyCoverageComplete")
                : t("Common:OrganizationKeyCoverageUnchecked", { count: coverage.uncheckedFiles })}
            </Text>
          </>
        )}
      </section>
    </>
  );
};
