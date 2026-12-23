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

import type { TUploadFile } from "SRC_DIR/store/UploadDataStore";
import { getUploadErrorGroup } from "SRC_DIR/store/uploadDataStore/errorGroups.helpers";
import type { TUploadErrorGroupFiles } from "SRC_DIR/store/uploadDataStore/errorGroups.helpers";

export type TErrorRow = {
  file: TUploadFile;
  isLeaving: boolean;
  isEntering: boolean;
};

type TLeavingFile = {
  file: TUploadFile;
  previousId?: string;
};

export const LEAVE_DURATION = 200;

const getKey = (files: TUploadFile[]) =>
  files.map(({ uniqueId }) => uniqueId).join();

const getRows = (
  files: TUploadFile[],
  leaving: TLeavingFile[],
  entering: string[],
) => {
  const rows: TErrorRow[] = files.map((file) => ({
    file,
    isLeaving: false,
    isEntering: entering.includes(file.uniqueId),
  }));

  leaving.forEach(({ file, previousId }) => {
    const previousIndex = rows.findIndex(
      (row) => row.file.uniqueId === previousId,
    );

    rows.splice(previousIndex + 1, 0, {
      file,
      isLeaving: true,
      isEntering: false,
    });
  });

  return rows;
};

const getLeaving = (rows: TErrorRow[], files: TUploadFile[]) => {
  const ids = new Set(files.map(({ uniqueId }) => uniqueId));

  return rows.flatMap(({ file }, index): TLeavingFile[] =>
    ids.has(file.uniqueId) || getUploadErrorGroup(file)
      ? []
      : [{ file, previousId: rows[index - 1]?.file.uniqueId }],
  );
};

const getEntering = (files: TUploadFile[], previous: TErrorRow[]) => {
  const settled = new Set(
    previous
      .filter(({ isEntering }) => !isEntering)
      .map(({ file }) => file.uniqueId),
  );

  return files
    .map(({ uniqueId }) => uniqueId)
    .filter((uniqueId) => !settled.has(uniqueId));
};

export const useLeavingRows = ({ group, files }: TUploadErrorGroupFiles) => {
  const key = getKey(files);
  const [state, setState] = useState({
    key,
    files,
    leaving: new Array<TLeavingFile>(),
    entering: new Array<string>(),
  });

  let { leaving, entering } = state;

  if (state.key !== key) {
    const previous = getRows(state.files, leaving, entering);

    leaving = group === "password" ? getLeaving(previous, files) : [];
    entering = leaving.length > 0 ? getEntering(files, previous) : [];
    setState({ key, files, leaving, entering });
  }

  useEffect(() => {
    if (leaving.length === 0) return;

    const timer = setTimeout(
      () => setState((current) => ({ ...current, leaving: [], entering: [] })),
      LEAVE_DURATION,
    );

    return () => clearTimeout(timer);
  }, [leaving]);

  return getRows(files, leaving, entering);
};
