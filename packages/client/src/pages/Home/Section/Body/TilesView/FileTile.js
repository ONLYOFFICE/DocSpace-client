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
import { use, useRef, useEffect, useState, useCallback, useMemo } from "react";
import { inject, observer } from "mobx-react";
import { withTranslation } from "react-i18next";
import { useNavigate } from "react-router";

import { DragAndDrop } from "@onlyoffice/apps-ui-kit/components/drag-and-drop";
import { RoomsType } from "@docspace/shared/enums";
import { isSkillFile } from "@docspace/shared/utils/skillFile";

import { FileTile as FileTileComponent } from "@onlyoffice/apps-ui-kit/components/tiles/file-tile";
import { FolderTile } from "@onlyoffice/apps-ui-kit/components/tiles/folder-tile";
import { RoomTile } from "@onlyoffice/apps-ui-kit/components/tiles/room-tile";
import { TemplateTile } from "@onlyoffice/apps-ui-kit/components/tiles/template-tile";
import AiProjectTile from "./AiProjectTile";
import AiSourceRoomTile from "./AiSourceRoomTile";
import SkillIcon from "SRC_DIR/components/SkillIcon";
import SkillTilePreview from "./SkillTilePreview";

import SpaceQuota from "SRC_DIR/components/SpaceQuota";
import { getRoomTypeLabel } from "SRC_DIR/helpers/filesUtils";
import { getFilesItemClassName } from "SRC_DIR/helpers/filesItemClassName";
import { TagManagement } from "SRC_DIR/components/TagManagement";

import FilesTileContent from "./FilesTileContent";
import { FileTileContext } from "./FileTile.provider";
import styles from "./FileTile.module.scss";

import withFileActions from "../../../../../HOCs/withFileActions";
import withQuickButtons from "../../../../../HOCs/withQuickButtons";
import ItemIcon from "../../../../../components/ItemIcon";
import withBadges from "../../../../../HOCs/withBadges";

const FileTile = (props) => {
  const {
    item,
    dragging,
    onContentFileSelect,
    fileContextClick,
    onDrop,
    onDropCapture,
    onMouseDown,
    className,
    isDragging,
    value,
    checkedProps,
    getIcon,
    onFilesClick,

    isActive,
    isEdit,
    inProgress,
    quickButtonsComponent,
    showHotkeyBorder,
    badgesComponent,
    t,
    getContextModel,
    onHideContextMenu,
    setSelection,
    id,
    onSelectTag,
    onSelectOption,
    withCtrlSelect,
    withShiftSelect,
    isHighlight,
    onDragOver,
    onDragLeave,
    badgeUrl,
    badgeIconColor,
    isExternalShareRestricted, // injected by withFileActions (accounts for blockExistingLinksOnRestrict)
    selectableRef,
    openUser,
    isBlockingOperation,
    showStorageInfo,
    dataTestId,
    setDropTargetPreview,
    selectedFolderTitle,
    disableDrag,
    canCreateSecurity,
    documentTitle,
    isSkill,
  } = props;

  const navigate = useNavigate();

  // const { sectionWidth } = useContext(Context);

  const tileRef = useRef(null);
  const [isDragActive, setIsDragActive] = useState(false);

  const { columnCount } = use(FileTileContext);

  const temporaryExtension =
    item.id === -1 ? `.${item.fileExst}` : item.fileExst;

  const temporaryIcon = useMemo(() => {
    return getIcon(
      96,
      temporaryExtension,
      item.providerKey,
      item.contentLength,
    );
  }, [getIcon, temporaryExtension, item.providerKey, item.contentLength]);

  const { thumbnailUrl, providerItem } = item;
  const isDragDisabled = dragging && !isDragging;

  useEffect(() => {
    if (dragging) {
      if (isDragging) {
        if (isDragActive) setDropTargetPreview(item.title);
      } else if (!disableDrag && canCreateSecurity) {
        setDropTargetPreview(selectedFolderTitle);
      } else {
        setDropTargetPreview(null);
      }
    }
  }, [
    dragging,
    isDragging,
    isDragActive,
    selectedFolderTitle,
    setDropTargetPreview,
  ]);

  const element = (
    <ItemIcon
      id={item.id}
      icon={item.icon}
      fileExst={item.fileExst}
      isRoom={item.isRoom}
      roomType={item.roomType}
      isPrivateRoom={item.isPrivateRoom}
      showDefault={
        !(!!item?.logo?.cover || !!item?.logo?.medium) ? item.isRoom : null
      }
      title={item.title}
      logo={item.logo}
      color={item.logo?.color}
      isArchive={item.isArchive}
      isTemplate={item.isTemplate}
      badgeUrl={badgeUrl}
      encrypted={item.encrypted}
      badgeIconColor={badgeIconColor}
      isWebsite={item.isWebsite}
    />
  );

  const activeClass = checkedProps || isActive ? "tile-selected" : "";

  const onDragOverEvent = useCallback(
    (dragActive, e) => {
      onDragOver && onDragOver(e);

      if (dragActive !== isDragActive) {
        setIsDragActive(dragActive);
      }
    },
    [onDragOver, isDragActive, setIsDragActive],
  );

  const onDragLeaveEvent = useCallback(
    (e) => {
      onDragLeave && onDragLeave(e);
      setDropTargetPreview(null);
      setIsDragActive(false);
    },
    [onDragLeave, setDropTargetPreview, setIsDragActive],
  );

  const onOpenUser = useCallback(() => {
    openUser(item.createdBy, navigate);
  }, [openUser, item.createdBy, navigate]);

  const tileContent = (
    <FilesTileContent t={t} item={item} onFilesClick={onFilesClick} />
  );

  const commonProps = {
    item,
    element,
    onSelect: onContentFileSelect,
    tileContextClick: fileContextClick,
    isDragging: dragging,
    dragging: dragging ? isDragging : null,
    checked: checkedProps,
    contextOptions: item.contextOptions,
    isActive,
    inProgress,
    isBlockingOperation,
    isEdit,
    getContextModel,
    hideContextMenu: onHideContextMenu,
    showHotkeyBorder,
    setSelection,
    withCtrlSelect,
    withShiftSelect,
    isHighlight,
    badges: badgesComponent,
    children: tileContent,
    forwardRef: tileRef,
    dataTestId,
  };

  const renderTile = () => {
    if (item.isTemplate)
      return (
        <TemplateTile
          {...commonProps}
          key={item.id}
          badgeUrl={badgeUrl}
          openUser={onOpenUser}
          showStorageInfo={showStorageInfo}
          SpaceQuotaComponent={SpaceQuota}
        />
      );
    if (item.isRoom && item.roomType === RoomsType.AiProjectRoom)
      return (
        <AiProjectTile
          {...commonProps}
          key={item.id}
          badgeUrl={badgeUrl}
          thumbnailClick={onFilesClick}
          openUser={onOpenUser}
        />
      );
    // A skill set and a knowledge base tell what their table rows tell.
    if (
      item.isRoom &&
      (item.roomType === RoomsType.InstructionsRoom ||
        item.roomType === RoomsType.KnowledgeRoom)
    )
      return (
        <AiSourceRoomTile
          {...commonProps}
          key={item.id}
          badgeUrl={badgeUrl}
          thumbnailClick={onFilesClick}
          openUser={onOpenUser}
        />
      );
    if (item.isRoom)
      return (
        <RoomTile
          {...commonProps}
          t={t}
          key={item.id}
          badgeUrl={badgeUrl}
          selectTag={onSelectTag}
          selectOption={onSelectOption}
          columnCount={columnCount}
          thumbnailClick={onFilesClick}
          getRoomTypeName={(_roomType, translate) =>
            getRoomTypeLabel(item, translate)
          }
          customBottomContent={(isHovered, tags) => {
            const isRestrictedPublicRoom =
              isExternalShareRestricted &&
              item.shared &&
              item.roomType === RoomsType.PublicRoom;

            const patchedTags = isRestrictedPublicRoom
              ? tags.map((tag) =>
                  typeof tag === "object" && tag.isDefault
                    ? {
                        ...tag,
                        labelSuffix: ` (${t("Common:Restricted")})`,
                        labelSuffixColor: "var(--info-panel-link-blocked)",
                      }
                    : tag,
                )
              : tags;

            return (
              <TagManagement
                tags={patchedTags}
                id={item.id}
                access={item.access}
                roomName={item.title}
                columnCount={columnCount}
                onSelectTag={onSelectTag}
                isActive={isActive || isHovered || checkedProps}
              />
            );
          }}
        />
      );
    if (item.isFolder)
      return <FolderTile {...commonProps} temporaryIcon={temporaryIcon} />;

    // A skill shows the command that calls it and its description, as its
    // table row and the Info panel do, instead of a Markdown thumbnail. The
    // text starts in the corner where a file keeps its quick buttons, so
    // they sit in the opposite one, after the badges.
    if (isSkill)
      return (
        <FileTileComponent
          {...commonProps}
          key={item.id}
          temporaryIcon={<SkillTilePreview file={item} />}
          thumbnail=""
          badges={
            <div className={styles.skillCorner}>
              {badgesComponent}
              {quickButtonsComponent}
            </div>
          }
          thumbnailClick={onFilesClick}
        />
      );

    // A website has no file type to take a picture from: its tile shows the
    // globe its row and the Info panel show. The quick buttons hold the mark
    // of an indexing that failed, as a file's tile does.
    if (item.isWebsite)
      return (
        <FileTileComponent
          {...commonProps}
          key={item.id}
          temporaryIcon={
            <div className={styles.websitePreview}>
              <SkillIcon kind="website" size={96} />
            </div>
          }
          thumbnail=""
          contentElement={quickButtonsComponent}
          thumbnailClick={onFilesClick}
        />
      );

    return (
      <FileTileComponent
        {...commonProps}
        key={item.id}
        temporaryIcon={temporaryIcon}
        thumbnail={!providerItem && thumbnailUrl ? thumbnailUrl : ""}
        contentElement={quickButtonsComponent}
        thumbnailClick={onFilesClick}
      />
    );
  };

  const droppableClassName = isDragging ? "droppable" : "";

  const classNameMemo = useMemo(() => {
    return classNames(
      "files-item",
      className,
      activeClass,
      getFilesItemClassName(item),
      droppableClassName,
    );
  }, [className, activeClass, item.id, item.fileExst, droppableClassName]);

  return (
    <div ref={selectableRef} id={id}>
      <DragAndDrop
        data-title={item.title}
        value={value}
        className={classNames(styles.dragAndDrop, classNameMemo)}
        onDrop={onDrop}
        onDropCapture={onDropCapture}
        onMouseDown={onMouseDown}
        dragging={dragging ? isDragging : null}
        onDragOver={onDragOverEvent}
        onDragLeave={onDragLeaveEvent}
        isDragDisabled={isDragDisabled}
        data-document-title={documentTitle}
      >
        {renderTile()}
      </DragAndDrop>
    </div>
  );
};

export default inject(
  (
    {
      filesSettingsStore,
      filesStore,
      treeFoldersStore,
      infoPanelStore,
      currentQuotaStore,
      selectedFolderStore,
    },
    { item },
  ) => {
    const { getIcon } = filesSettingsStore;
    const { setSelection, withCtrlSelect, withShiftSelect, highlightFile } =
      filesStore;

    const isHighlight =
      highlightFile.id == item?.id && highlightFile.isExst === !item?.fileExst;

    const { isRoomsFolder, isArchiveFolder, isTemplatesFolder, isFormsFolder, isAiSectionFolder } =
      treeFoldersStore;

    const { showStorageInfo } = currentQuotaStore;

    const isRooms =
      isRoomsFolder || isArchiveFolder || isTemplatesFolder || isFormsFolder || isAiSectionFolder;

    return {
      getIcon,
      setSelection,
      isRooms,
      withCtrlSelect,
      withShiftSelect,
      isHighlight,
      openUser: infoPanelStore.openUser,
      showStorageInfo,
      isSkill:
        !item?.isFolder &&
        !item?.isRoom &&
        isSkillFile(item ?? {}, {
          id: selectedFolderStore.id,
          roomType: selectedFolderStore.roomType,
          parentRoomType: selectedFolderStore.parentRoomType,
        }),
    };
  },
)(
  withTranslation([
    "Files",
    "InfoPanel",
    "Notifications",
    "Common",
    "GroupingRooms",
  ])(withFileActions(withBadges(withQuickButtons(observer(FileTile))))),
);

