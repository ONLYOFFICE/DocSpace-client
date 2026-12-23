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

import { useLayoutEffect, useRef } from "react";
import classNames from "classnames";
import { observer } from "mobx-react";
import AutoSizer from "react-virtualized-auto-sizer";
import {
  VariableSizeList as List,
  type ListChildComponentProps,
} from "react-window";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import type { TUploadFile } from "SRC_DIR/store/UploadDataStore";
import type {
  TUploadErrorGroup,
  TUploadErrorGroupFiles,
} from "SRC_DIR/store/uploadDataStore/errorGroups.helpers";

import ErrorFileRow from "./ErrorFileRow";
import { useErrorGroupTexts } from "./useErrorGroupTexts";
import { useLeavingRows, type TErrorRow } from "./useLeavingRows";
import { VirtualScroll } from "./VirtualScroll";
import styles from "./UploadPanel.module.scss";

const ROW_HEIGHT = 40;
const TALL_ROW_HEIGHT = 48;
const PASSWORD_ROW_HEIGHT = 80;
const WRONG_PASSWORD_ROW_HEIGHT = 100;

type TRowsData = {
  group: TUploadErrorGroup;
  rows: TErrorRow[];
  isMoving: boolean;
};

const getRowHeight = (item: TUploadFile, group: TUploadErrorGroup) => {
  if (group === "password") {
    if (!item.passwordInputVisible) return ROW_HEIGHT;

    return item.error && item.passwordTried
      ? WRONG_PASSWORD_ROW_HEIGHT
      : PASSWORD_ROW_HEIGHT;
  }

  return group === "failed" || !item.error ? TALL_ROW_HEIGHT : ROW_HEIGHT;
};

const Row = ({
  data,
  index,
  style,
}: ListChildComponentProps<TRowsData>) => {
  const { file, isLeaving } = data.rows[index];

  return (
    <div
      style={style}
      className={classNames(styles.virtualRow, {
        [styles.movingRow]: data.isMoving,
        [styles.leavingVirtualRow]: isLeaving,
      })}
      aria-hidden={isLeaving || undefined}
    >
      <ErrorFileRow
        item={file}
        group={data.group}
        withSize={data.group === "storage" || data.group === "size"}
      />
    </div>
  );
};

const ErrorGroupFiles = observer(({ group, files }: TUploadErrorGroupFiles) => {
  const listRef = useRef<List<TRowsData>>(null);
  const { description } = useErrorGroupTexts(group);

  const rows = useLeavingRows({ group, files });
  const isMoving = rows.some(({ isLeaving }) => isLeaving);
  const heights = rows.map(({ file, isLeaving }) =>
    isLeaving ? 0 : getRowHeight(file, group),
  );
  const heightsKey = heights.join();

  useLayoutEffect(() => {
    listRef.current?.resetAfterIndex(0);
  }, [heightsKey]);

  return (
    <div className={styles.groupFiles}>
      {description && group !== "failed" ? (
        <Text
          className={`${styles.secondary} ${styles.groupFilesDescription}`}
          fontSize="13px"
          lineHeight="20px"
        >
          {description}
        </Text>
      ) : null}
      <div className={styles.grow}>
        <AutoSizer>
          {({ height, width }) => (
            <List
              ref={listRef}
              height={height ?? 0}
              width={width ?? 0}
              itemSize={(index) => heights[index]}
              itemCount={rows.length}
              itemData={{ group, rows, isMoving }}
              itemKey={(index, data) => data.rows[index].file.uniqueId}
              outerElementType={VirtualScroll}
            >
              {Row}
            </List>
          )}
        </AutoSizer>
      </div>
    </div>
  );
});

export default ErrorGroupFiles;
