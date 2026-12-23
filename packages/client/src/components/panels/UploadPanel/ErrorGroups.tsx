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
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Link, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import { ProgressBar } from "@onlyoffice/apps-ui-kit/components/progress-bar";
import { Scrollbar } from "@onlyoffice/apps-ui-kit/components/scrollbar";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import CheckReactSvg from "PUBLIC_DIR/images/check.edit.react.svg";

import type { TUploadErrorGroupFiles } from "SRC_DIR/store/uploadDataStore/errorGroups.helpers";
import { useStores } from "SRC_DIR/store/useStore";

import ErrorFileRow from "./ErrorFileRow";
import { useErrorGroupActions } from "./useErrorGroupActions";
import { useErrorGroupTexts } from "./useErrorGroupTexts";
import { useLeavingRows } from "./useLeavingRows";
import styles from "./UploadPanel.module.scss";

const VISIBLE_FILES_COUNT = 3;

const Summary = observer(() => {
  const { t } = useTranslation(["UploadPanel", "Common"]);
  const { uploadDataStore } = useStores();
  const {
    uploadSummary,
    isUploadFinished: isFinished,
    setUploadPanelView,
  } = uploadDataStore;
  const { total, percent, inProgress, waiting, notUploaded } = uploadSummary;

  if (total === 0) return null;

  const progress = [
    inProgress > 0 ? t("FilesInProgress", { count: inProgress }) : "",
    waiting > 0 ? t("FilesWaiting", { count: waiting }) : "",
  ].filter(Boolean);
  const details = isFinished
    ? notUploaded > 0
      ? t("FilesNotUploaded", { count: notUploaded })
      : ""
    : progress.join(" \u00b7 ");

  return (
    <section className={styles.summary} data-testid="upload_summary">
      <div className={styles.row}>
        {isFinished ? <CheckReactSvg className={styles.checkIcon} /> : null}
        <Text
          className={styles.grow}
          fontSize="14px"
          lineHeight="20px"
          fontWeight={600}
        >
          {isFinished
            ? t("FilesUploaded", { count: uploadSummary.uploaded })
            : t("UploadedOfTotal", {
                uploaded: uploadSummary.uploaded,
                total,
              })}
        </Text>
        <Link
          type={LinkType.action}
          color="accent"
          fontSize="13px"
          fontWeight={600}
          dataTestId="upload_summary_show"
          onClick={() => setUploadPanelView("list")}
        >
          {t("Common:Show")}
        </Link>
      </div>
      {isFinished ? null : (
        <div className={styles.row}>
          <div className={styles.summaryProgress}>
            <ProgressBar percent={percent} />
          </div>
          <Text fontSize="13px" lineHeight="20px" fontWeight={600}>
            {percent}&#37;
          </Text>
        </div>
      )}
      {details ? (
        <Text className={styles.secondary} fontSize="12px" lineHeight="16px">
          {details}
        </Text>
      ) : null}
    </section>
  );
});

const ErrorGroup = observer(({ group, files }: TUploadErrorGroupFiles) => {
  const { t } = useTranslation(["UploadPanel", "Common"]);
  const { uploadDataStore } = useStores();
  const { setUploadPanelView } = uploadDataStore;
  const { title, description } = useErrorGroupTexts(group);
  const { retry, skip } = useErrorGroupActions({ group, files });

  const isLong = files.length > VISIBLE_FILES_COUNT;
  const isPassword = group === "password";
  const visibleFiles =
    isLong && !isPassword ? [] : files.slice(0, VISIBLE_FILES_COUNT);
  const rows = useLeavingRows({ group, files: visibleFiles });
  const hiddenCount = files.length - VISIBLE_FILES_COUNT;
  const withMoreLink =
    isPassword && (isLong || (hiddenCount === 0 && rows.some((r) => r.isLeaving)));
  const withDescription =
    description && !(group === "failed" && visibleFiles.length > 0);

  return (
    <section className={styles.group} data-testid={`upload_error_group_${group}`}>
      <div className={styles.row}>
        <Text
          as="h3"
          className={styles.groupTitle}
          fontSize="14px"
          lineHeight="20px"
          fontWeight={600}
        >
          {title}
        </Text>
        <Text
          className={`${styles.secondary} ${styles.count}`}
          fontSize="13px"
          lineHeight="20px"
        >
          {t("FilesCount", { count: files.length })}
        </Text>
        {isLong && !isPassword ? (
          <Link
            type={LinkType.action}
            color="accent"
            fontSize="13px"
            fontWeight={600}
            className={styles.nowrap}
            dataTestId={`upload_error_show_${group}`}
            onClick={() => setUploadPanelView(group)}
          >
            {t("Common:Show")}
          </Link>
        ) : null}
      </div>

      {withDescription ? (
        <Text className={styles.secondary} fontSize="13px" lineHeight="20px">
          {description}
        </Text>
      ) : null}

      {rows.map(({ file, isLeaving, isEntering }) => (
        <div
          key={file.uniqueId}
          className={classNames(styles.cardRow, {
            [styles.leavingCardRow]: isLeaving,
            [styles.enteringCardRow]: isEntering,
          })}
          aria-hidden={isLeaving || undefined}
        >
          <ErrorFileRow item={file} group={group} withSize={group === "size"} />
        </div>
      ))}

      {withMoreLink ? (
        <div
          className={classNames(styles.cardRow, {
            [styles.leavingCardRow]: !isLong,
          })}
          aria-hidden={!isLong || undefined}
        >
          <div>
            <Link
              type={LinkType.action}
              color="accent"
              fontSize="13px"
              fontWeight={600}
              className={styles.more}
              dataTestId={`upload_error_show_${group}`}
              onClick={() => setUploadPanelView(group)}
            >
              {t("AndMoreFiles", { count: Math.max(hiddenCount, 1) })}
            </Link>
          </div>
        </div>
      ) : null}

      <div className={styles.groupActions}>
        {retry ? (
          <Button
            size={ButtonSize.small}
            label={retry.label}
            isDisabled={retry.isDisabled}
            testId={`upload_error_retry_${group}`}
            onClick={retry.onClick}
          />
        ) : null}
        {skip ? (
          <Link
            type={LinkType.action}
            fontSize="13px"
            fontWeight={600}
            className={
              skip.isDisabled
                ? `${styles.secondary} ${styles.disabled}`
                : styles.secondary
            }
            dataTestId={`upload_error_skip_${group}`}
            onClick={skip.isDisabled ? undefined : skip.onClick}
          >
            {skip.label}
          </Link>
        ) : null}
      </div>
    </section>
  );
});

const ErrorGroups = observer(() => {
  const { t } = useTranslation("UploadPanel");
  const { uploadDataStore } = useStores();
  const { uploadErrorGroups, uploadErrorsCount } = uploadDataStore;

  return (
    <Scrollbar>
      <div className={styles.groups}>
        <Summary />
        <Text
          as="h2"
          className={styles.groupsTitle}
          fontSize="16px"
          lineHeight="22px"
          fontWeight={700}
        >
          {t("FilesNeedAttention", { count: uploadErrorsCount })}
        </Text>
        {uploadErrorGroups.map(({ group, files }) => (
          <ErrorGroup key={group} group={group} files={files} />
        ))}
      </div>
    </Scrollbar>
  );
});

export default ErrorGroups;
