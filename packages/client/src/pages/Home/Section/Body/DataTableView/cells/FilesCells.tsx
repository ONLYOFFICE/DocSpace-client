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

import { useEffect, useMemo } from "react";
import type React from "react";
import { inject, observer } from "mobx-react";

import type { TFile } from "@docspace/shared/api/files/types";
import { VDRIndexingAction } from "@docspace/shared/enums";
import { classNames } from "@docspace/shared/utils";
import { createPluginFileHandlers } from "@docspace/shared/utils/plugin-file-utils";
import { DataTableRowCheckbox } from "@onlyoffice/apps-ui-kit/components/data-table";
import { IndexIconButtons } from "@onlyoffice/apps-ui-kit/components/rows";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import AccessLevelCell from "./AccessLevelCell";
import AuthorCell from "./AuthorCell";
import DateCell from "./DateCell";
import ErasureCell from "./ErasureCell";
import { FileName } from "./FileName/FileName";
import IndexCell from "./IndexCell";
import LocationCell from "./LocationCell";
import SharedByCell from "./SharedByCell";
import SizeCell from "./SizeCell";
import TagsCell from "./TagsCell";
import TypeCell from "./TypeCell";
import SpaceQuota from "SRC_DIR/components/SpaceQuota";
import KnowledgeBaseStatusBadge from "SRC_DIR/components/KnowledgeBaseStatusBadge";
import { getUsedByText } from "SRC_DIR/helpers/usedByAgents";

import styles from "../DataTableView.module.scss";
import cellStyles from "./FilesCells.module.scss";
import textStyles from "./CellStyles.module.scss";
import { type TFilesRowValue, useFilesRow } from "../row/FilesRowContext";
import { useFilesTable } from "../row/FilesTableContext";

type TCellProps = {
  /** The last rendered column carries the row's quick buttons. */
  isLast: boolean;
  sideColor: string;
};

// Pushed to the end of the name cell, which has no column of its own to fill.
const INDEX_BUTTONS_IN_NAME: React.CSSProperties = {
  justifyContent: "flex-end",
  flexGrow: "1",
};

/**
 * The quick buttons sit at the end of the last column rather than in a column
 * of their own, as in the old table, so they take no width while there is
 * room; while the rows are reordered, the arrows that move the row take their
 * place. `isLast` follows the visible columns, where the old table parsed it
 * out of `localStorage`.
 */
const QuickButtons = ({
  isLast,
  inName,
}: {
  isLast: boolean;
  inName: boolean;
}) => {
  const row = useFilesRow();
  if (!isLast || !row) return null;

  if (row.isIndexEditingMode)
    return (
      <IndexIconButtons
        containerClassName="index-arrows-container"
        style={inName ? INDEX_BUTTONS_IN_NAME : undefined}
        commonIconClassName="change-index_icon"
        onUpIndexClick={(e) =>
          row.onChangeIndex(e, VDRIndexingAction.HigherIndex)
        }
        onDownIndexClick={(e) =>
          row.onChangeIndex(e, VDRIndexingAction.LowerIndex)
        }
      />
    );

  return (
    <div className={cellStyles.quickButtons}>{row.quickButtonsComponent}</div>
  );
};

const withQuickButtons = (
  cell: React.ReactNode,
  isLast: boolean,
  inName = false,
) => (
  <>
    {cell}
    <QuickButtons isLast={isLast} inName={inName} />
  </>
);

type TNameCellProps = Pick<TCellProps, "isLast"> & {
  /** A knowledge base: its indexing status comes before the badges. */
  knowledgeStatus?: boolean;
  /** The name without its file's extension (a skill). */
  withoutExtension?: boolean;
};

export const NameCell = ({
  isLast,
  knowledgeStatus,
  withoutExtension,
}: TNameCellProps) => {
  const row = useFilesRow();
  if (!row) return null;

  const { vectorizationStatus } = row.item as {
    vectorizationStatus?: React.ComponentProps<
      typeof KnowledgeBaseStatusBadge
    >["status"];
  };

  return withQuickButtons(
    <>
      <NameContent row={row} withoutExtension={withoutExtension} />
      <div className={cellStyles.badges}>
        {knowledgeStatus ? (
          <KnowledgeBaseStatusBadge
            status={vectorizationStatus ?? null}
            themeIsBase={row.theme.isBase}
            className={textStyles.knowledgeStatus}
          />
        ) : null}
        {row.badgesComponent}
      </div>
    </>,
    isLast,
    true,
  );
};

/**
 * The old `FileNameCell` on the DataTable: the item's icon, which the table
 * turns into the row's checkbox, a loader while an operation runs, then the
 * name as a link. While the rows are reordered the icon stays and the name
 * is no link.
 */
const NameContent = ({
  row,
  withoutExtension,
}: {
  row: TFilesRowValue;
  withoutExtension?: boolean;
}) => {
  const { item, isIndexEditingMode, linkStyles } = row;

  const linkProps = useMemo(
    () =>
      createPluginFileHandlers(
        item,
        isIndexEditingMode ? undefined : { ...linkStyles },
      ),
    [item, isIndexEditingMode, linkStyles],
  );

  const fileExst = "fileExst" in item && item.fileExst ? item.fileExst : "";

  return (
    <>
      <DataTableRowCheckbox
        // The row's click handler and the selection frame leave this class
        // alone, as they did the old checkbox, so a click on it only ticks it.
        className={classNames(
          styles.selection,
          "table-container_row-checkbox",
          {
            [styles.indexedSelection]: row.isIndexing,
          },
        )}
        icon={row.element}
        checked={row.checked}
        loading={row.inProgress}
        disabled={isIndexEditingMode}
        label={row.t("Common:TitleSelectFile")}
        onChange={(checked) => row.onContentFileSelect?.(checked, item)}
        testId={`files-cell-checkbox-${row.index}`}
      />
      <FileName
        // A website is named by the title of its page, which pages may
        // share: hovering the name tells its address.
        title={
          "isWebsite" in item && item.isWebsite && "url" in item
            ? String(item.url)
            : item.title
        }
        color={row.theme.filesSection.tableView.fileName.linkColor}
        linkProps={linkProps}
        indexingClass={isIndexEditingMode ? "item-file-name-index" : ""}
        titleWithoutExt={row.titleWithoutExt}
        displayFileExtension={
          withoutExtension ? false : row.displayFileExtension
        }
        fileExst={fileExst}
      />
    </>
  );
};

/** The item's place in the room's order. */
export const IndexColumnCell = ({
  sideColor,
}: Pick<TCellProps, "sideColor">) => {
  const row = useFilesRow();
  if (!row) return null;

  return <IndexCell item={row.item} sideColor={sideColor} />;
};

export const AuthorColumnCell = ({ isLast, sideColor }: TCellProps) => {
  const row = useFilesRow();
  if (!row) return null;

  return withQuickButtons(
    <AuthorCell
      item={row.item}
      sideColor={sideColor}
      fileOwner={row.fileOwner}
    />,
    isLast,
  );
};

export const DateColumnCell = ({
  isLast,
  sideColor,
  create,
}: TCellProps & { create: boolean }) => {
  const row = useFilesRow();
  if (!row) return null;

  return withQuickButtons(
    <DateCell
      create={create}
      sideColor={sideColor}
      createdDate={row.createdDate}
      updatedDate={row.updatedDate}
      lastOpenedDate=""
      isRecentFolder={false}
    />,
    isLast,
  );
};

export const LastOpenedColumnCell = ({ isLast, sideColor }: TCellProps) => {
  const row = useFilesRow();
  if (!row) return null;

  return withQuickButtons(
    <DateCell
      create={false}
      sideColor={sideColor}
      createdDate={row.createdDate}
      updatedDate={row.updatedDate}
      lastOpenedDate={row.lastOpenedDate}
      isRecentFolder
    />,
    isLast,
  );
};

export const LocationColumnCell = ({ isLast, sideColor }: TCellProps) => {
  const row = useFilesRow();
  if (!row) return null;

  return withQuickButtons(
    <LocationCell item={row.item as TFile} sideColor={sideColor} />,
    isLast,
  );
};

export const SharedByColumnCell = ({ isLast, sideColor }: TCellProps) => {
  const row = useFilesRow();
  if (!row) return null;

  return withQuickButtons(
    <SharedByCell item={row.item} sideColor={sideColor} />,
    isLast,
  );
};

export const AccessLevelColumnCell = ({ isLast, sideColor }: TCellProps) => {
  const row = useFilesRow();
  if (!row) return null;

  return withQuickButtons(
    <AccessLevelCell t={row.t} item={row.item} sideColor={sideColor} />,
    isLast,
  );
};

export const ErasureColumnCell = ({ isLast, sideColor }: TCellProps) => {
  const row = useFilesRow();
  if (!row) return null;

  return withQuickButtons(
    <ErasureCell t={row.t} sideColor={sideColor} item={row.item} />,
    isLast,
  );
};

export const SizeColumnCell = ({ isLast, sideColor }: TCellProps) => {
  const row = useFilesRow();
  if (!row) return null;

  return withQuickButtons(
    <SizeCell item={row.item} sideColor={sideColor} />,
    isLast,
  );
};

export const TypeColumnCell = ({ isLast, sideColor }: TCellProps) => {
  const row = useFilesRow();
  const { isExternalShareRestricted, blockExistingLinksOnRestrict } =
    useFilesTable();
  if (!row) return null;

  return withQuickButtons(
    <TypeCell
      t={row.t}
      item={row.item}
      sideColor={sideColor}
      isExternalShareRestricted={isExternalShareRestricted}
      blockExistingLinksOnRestrict={blockExistingLinksOnRestrict}
    />,
    isLast,
  );
};

/** A room's tags; all of them while the row is hovered, selected or acted on. */
export const TagsColumnCell = ({ isLast }: TCellProps) => {
  const row = useFilesRow();
  const { tagCount } = useFilesTable();
  if (!row) return null;

  return withQuickButtons(
    <TagsCell
      item={row.item}
      tagCount={tagCount}
      isHovered={row.isHovered}
      isActive={row.isActive}
      checkedProps={row.checked}
    />,
    isLast,
  );
};

/** A room's storage, and its quota where one is set. */
export const QuotaColumnCell = ({ isLast }: TCellProps) => {
  const row = useFilesRow();
  if (!row) return null;

  // A room's rights, which the file and folder types do not list.
  const security = row.item.security as { EditRoom?: boolean } | undefined;

  return withQuickButtons(
    <SpaceQuota item={row.item} type="room" isReadOnly={!security?.EditRoom} />,
    isLast,
  );
};

/** A line of the row's side text, as the old rows drew counts and descriptions. */
const SideText = ({
  sideColor,
  title,
  children,
}: {
  sideColor: string;
  title?: string;
  children: React.ReactNode;
}) => (
  <Text
    title={title}
    fontSize="12px"
    fontWeight={600}
    color={sideColor}
    className={textStyles.styledText}
    truncate
  >
    {children}
  </Text>
);

/** How many skills a skill set holds: its Markdown files, as a set has no folders. */
export const SkillsCountColumnCell = ({ isLast, sideColor }: TCellProps) => {
  const row = useFilesRow();
  if (!row) return null;

  const { filesCount } = row.item as { filesCount?: number };

  return withQuickButtons(
    <SideText sideColor={sideColor}>{filesCount ?? 0}</SideText>,
    isLast,
  );
};

/** How many agents use a skill set or a knowledge base. */
export const UsedByColumnCell = ({ isLast, sideColor }: TCellProps) => {
  const row = useFilesRow();
  if (!row) return null;

  const { linkedProjectsCount } = row.item as {
    linkedProjectsCount?: number | null;
  };

  return withQuickButtons(
    <SideText sideColor={sideColor}>
      {getUsedByText(row.t, linkedProjectsCount)}
    </SideText>,
    isLast,
  );
};

type TSkillSource = { id: number | string; version?: number; viewUrl?: string };

type TSkillDescriptionProps = {
  item: TSkillSource;
  sideColor: string;
  description?: string;
  fetchSkill?: (file: TSkillSource) => void;
};

/**
 * What a skill's description says. It is in the file's text, which the
 * skills store reads once per version; a saved skill is dropped from the
 * store and read again.
 */
const SkillDescriptionBase = ({
  item,
  sideColor,
  description,
  fetchSkill,
}: TSkillDescriptionProps) => {
  const { id, version, viewUrl } = item;
  const hasSkill = description !== undefined;

  useEffect(() => {
    if (!hasSkill) fetchSkill?.({ id, version, viewUrl });
  }, [fetchSkill, id, version, viewUrl, hasSkill]);

  return (
    <SideText sideColor={sideColor} title={description ?? ""}>
      {description || null}
    </SideText>
  );
};

const SkillDescription = inject(
  ({ skillsStore }: TStore, { item }: Pick<TSkillDescriptionProps, "item">) => {
    const skill = skillsStore.get(item);
    return {
      description: skill ? (skill.description ?? "") : undefined,
      fetchSkill: skillsStore.fetch,
    };
  },
)(observer(SkillDescriptionBase));

export const SkillDescriptionColumnCell = ({
  isLast,
  sideColor,
}: TCellProps) => {
  const row = useFilesRow();
  if (!row) return null;

  return withQuickButtons(
    <SkillDescription item={row.item as TSkillSource} sideColor={sideColor} />,
    isLast,
  );
};
