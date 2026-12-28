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

import equal from "fast-deep-equal";
import React, { useMemo, useState } from "react";
import { isMobile as isMobileDevice } from "react-device-detect";
import { useIsomorphicLayoutEffect } from "@onlyoffice/apps-ui-kit/hooks/useIsomorphicLayoutEffect";

import UnpinReactSvgUrl from "PUBLIC_DIR/images/unpin.react.svg?url";
import RefreshReactSvgUrl from "PUBLIC_DIR/images/icons/16/refresh.react.svg?url";
// import LinkReactSvgUrl from "PUBLIC_DIR/images/link.react.svg?url";
// import TabletLinkReactSvgUrl from "PUBLIC_DIR/images/tablet-link.react.svg?url";
import Refresh12ReactSvgUrl from "PUBLIC_DIR/images/icons/12/refresh.react.svg?url";
import Mute12ReactSvgUrl from "PUBLIC_DIR/images/icons/12/mute.react.svg?url";
import Mute16ReactSvgUrl from "PUBLIC_DIR/images/icons/16/mute.react.svg?url";
import CreateRoomReactSvgUrl from "PUBLIC_DIR/images/create.room.react.svg?url";
import CustomFilter12ReactSvgUrl from "PUBLIC_DIR/images/icons/12/custom-filter.react.svg?url";
import CustomFilter16ReactSvgUrl from "PUBLIC_DIR/images/icons/16/custom-filter.react.svg?url";
import LockedIconReactSvg from "PUBLIC_DIR/images/file.actions.locked.react.svg?url";
import LockedIconReact12Svg from "PUBLIC_DIR/images/icons/12/lock.react.svg?url";
import FavoriteFillReactSvgUrl from "PUBLIC_DIR/images/favorite.fill.react.svg?url";
import FormFillIcon from "PUBLIC_DIR/images/form.fill.rect.svg?url";

import { FILLING_FORM_STATUS_COLORS } from "../../constants";

import { Tooltip } from "@onlyoffice/apps-ui-kit/components/tooltip";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { Link, LinkTarget, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import { Badge } from "@onlyoffice/apps-ui-kit/components/badge";

import {
  // RoomsType,
  // ShareAccessRights,
  VectorizationStatus,
} from "../../enums";
import { globalColors } from "@onlyoffice/apps-ui-kit/providers/theme";

import {
  classNames,
  getFillingStatusLabel,
  getFillingStatusTitle,
  IconSizeType,
  isDesktop,
  isTablet,
  size,
} from "../../utils";

import styles from "./Badges.module.scss";
import type { BadgesProps, BadgeWrapperProps } from "./Badges.type";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import { FailedVectorizationBadge } from "../failed-vectorization-badge";

const BadgeWrapper = ({
  onClick,
  isTile,
  children: badge,
}: BadgeWrapperProps) => {
  const [isHovered, setIsHovered] = useState(false);

  if (!isTile) return badge;

  const onMouseEnter = () => {
    setIsHovered(true);
  };

  const onMouseLeave = () => {
    setIsHovered(false);
  };

  const badgeProps = { isHovered };

  const newBadge = React.cloneElement(badge, badgeProps);

  return (
    <div
      className={styles.badgeWrapper}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {newBadge}
    </div>
  );
};

const Badges = ({
  t,
  themeIsBase,
  item,
  isTrashFolder,
  showNew,
  onFilesClick,
  onShowVersionHistory,
  onBadgeClick,
  openLocationFile,
  setConvertDialogVisible,
  viewAs,
  onUnpinClick,
  onUnmuteClick,
  isMutedBadge,
  isArchiveFolderRoot,
  // onCopyPrimaryLink,
  // isArchiveFolder,
  isTemplatesFolder,
  onCreateRoom,
  newFilesBadge,
  pluginBadges,
  className,
  isExtsCustomFilter,
  customFilterExternalLink,
  onRetryVectorization,
  onClickLock,
  onClickFavorite,
  isPublicRoom,
  editorsTooltip,
}: BadgesProps) => {
  const {
    id,
    versionGroup,
    fileExst,
    isEditing,
    isRoom,
    pinned,
    newRoom,
    isFolder,
    mute,
    rootFolderId,
    new: newCount,
    hasDraft,
    security,
    vectorizationStatus,
    lockedBy,
    locked,
    isFavorite,
    startFilling,
    encrypted,
    isWebsite,
  } = item;

  const isTile = viewAs === "tile";

  const customFilterEnabled = item.customFilterEnabled;

  const countVersions =
    versionGroup && versionGroup > 999 ? "999+" : versionGroup;

  const [mounted, setMounted] = useState(false);
  useIsomorphicLayoutEffect(() => setMounted(true), []);

  const isLargeTabletDevice =
    mounted && isMobileDevice && window.innerWidth >= size.desktop;

  const tabletViewBadge =
    mounted && !isTile && (isTablet() || isLargeTabletDevice);
  const desktopView = mounted && !isTile && isDesktop();

  const sizeBadge =
    isTile || tabletViewBadge ? IconSizeType.medium : IconSizeType.small;

  const paddingBadge = isTile || tabletViewBadge ? "0 5px" : "0 5px";

  const fontSizeBadge = isTile || tabletViewBadge ? "11px" : "9px";

  const iconRefresh = desktopView ? Refresh12ReactSvgUrl : RefreshReactSvgUrl;
  const iconLock = desktopView ? LockedIconReact12Svg : LockedIconReactSvg;

  const iconPin = UnpinReactSvgUrl;
  const iconMute =
    sizeBadge === "medium" ? Mute16ReactSvgUrl : Mute12ReactSvgUrl;
  const iconCustomFilter =
    sizeBadge === "medium"
      ? CustomFilter16ReactSvgUrl
      : CustomFilter12ReactSvgUrl;

  const unpinIconProps = {
    "data-id": id,
    "data-action": "unpin",
  };

  const commonBadgeProps = {
    borderRadius: "11px",
    fontSize: fontSizeBadge,
    fontWeight: 800,
    maxWidth: "50px",
    padding: paddingBadge,
    "data-id": id,
    isMutedBadge,
  };

  const versionBadgeProps = {
    borderRadius: "50px",
    color: globalColors.white,
    fontSize: "9px",
    fontWeight: 800,
    maxWidth: "60px",
    "data-id": id,
  };
  const unmuteIconProps = {
    "data-id": id,
    "data-rootfolderid": rootFolderId,
    "data-new": newCount,
  };
  // Spec: private-rooms/file-operations, "Version operations withheld"
  const versionBadgeTitle = encrypted
    ? undefined
    : t("Common:ShowVersionHistory");
  const onShowVersionHistoryProp =
    !encrypted &&
    security &&
    "ReadHistory" in security &&
    security?.ReadHistory
      ? { onClick: onShowVersionHistory }
      : {};

  // const isPublicRoomType =
  //   item.roomType === RoomsType.PublicRoom ||
  //   item.roomType === RoomsType.FormRoom ||
  //   item.roomType === RoomsType.CustomRoom;

  // const haveLinksRight =
  //   item?.access === ShareAccessRights.RoomManager ||
  //   item?.access === ShareAccessRights.None;

  // const showCopyLinkIcon =
  //   isPublicRoomType &&
  //   haveLinksRight &&
  //   item.shared &&
  //   !isArchiveFolder &&
  //   !isTile;

  const hasRetryVectorizationAccess =
    security && "Vectorization" in security && security.Vectorization;
  const lockedByUser = lockedBy ?? "";

  const canLock = security && "Lock" in security ? security.Lock : undefined;

  const onDraftClick = () => {
    if (!isTrashFolder) openLocationFile?.();
  };

  const { fillingStatusLabel, fillingStatusTitle } = useMemo(
    () => ({
      fillingStatusLabel: getFillingStatusLabel(item.formFillingStatus, t),
      fillingStatusTitle: getFillingStatusTitle(item.formFillingStatus, t),
    }),
    [item.formFillingStatus, t],
  );

  const getTooltipContent = () => (
    <>
      <Text fontSize="12px" fontWeight={400} noSelect>
        {t("Common:CustomFilterEnableDiscription")}
      </Text>
      {customFilterExternalLink ? (
        <Link
          type={LinkType.action}
          target={LinkTarget.blank}
          className="custom-filter-tooltip-link"
          fontSize="13px"
          fontWeight={600}
          href={customFilterExternalLink}
          isHovered
        >
          {t("Common:LearnMore")}
        </Link>
      ) : null}
    </>
  );

  const preparingForAITooltipId = `preparing-for-ai-tooltip-${id}`;

  const getPreparingForAITooltipContent = () => {
    return (
      <div>
        <Text fontWeight={600} fontSize="12px" lineHeight="16px">
          {t("Common:Indexing")}
        </Text>
        <Text fontSize="12px" lineHeight="16px">
          {isWebsite
            ? t("Common:WebsitePreparingForAIInfo")
            : t("Common:PreparingForAIInfo")}
        </Text>
      </div>
    );
  };

  const wrapperCommonClasses = classNames(styles.badges, className, "badges", {
    [styles.tableView]: viewAs === "table",
    [styles.rowView]: viewAs === "row",
    [styles.tileView]: viewAs === "tile",
  });

  const getLockTooltip = () => {
    return t("Common:LockedBy", { userName: lockedByUser });
  };

  const onIconLockClick = () => {
    if (!canLock) {
      return;
    }

    if (onClickLock) onClickLock();
  };

  return fileExst || isWebsite ? (
    <div
      data-testid="badges"
      className={classNames(
        wrapperCommonClasses,
        "additional-badges file__badges",
      )}
    >
      {startFilling && (
        <IconButton
          size={sizeBadge}
          iconName={FormFillIcon}
          onClick={onFilesClick}
          title={t("Common:ReadyToFillOut")}
          color="accent"
          hoverColor="accent"
          className="badge icons-group is-editing tablet-badge tablet-edit"
        />
      )}

      {item.isFillingPreparing ? (
        <BadgeWrapper isTile={isTile}>
          <Badge
            noHover
            isVersionBadge
            className={classNames(
              styles.versionBadge,
              "badge-version badge-version-current tablet-badge icons-group",
            )}
            backgroundColor={
              themeIsBase ? globalColors.gray : globalColors.grayDark
            }
            label={t("Common:Preparing")}
            title={t("Common:Preparing")}
            {...versionBadgeProps}
            style={{ width: "max-content" }}
          />
        </BadgeWrapper>
      ) : null}

      {item.formFillingStatus && !item.isFillingPreparing ? (
        <BadgeWrapper isTile={isTile}>
          <Badge
            noHover
            isVersionBadge
            className="badge tablet-badge icons-group"
            backgroundColor={FILLING_FORM_STATUS_COLORS[item.formFillingStatus]}
            label={fillingStatusLabel}
            title={fillingStatusTitle}
            {...versionBadgeProps}
            maxWidth="max-content"
          />
        </BadgeWrapper>
      ) : null}

      {hasDraft ? (
        <BadgeWrapper isTile={isTile}>
          <Badge
            isVersionBadge
            className={classNames(
              styles.versionBadge,
              "badge-version badge-version-current tablet-badge icons-group",
            )}
            backgroundColor={
              themeIsBase ? globalColors.gray : globalColors.grayDark
            }
            label={t("Common:BadgeMyDraftTitle")}
            title={t("Common:BadgeMyDraftTitle")}
            {...versionBadgeProps}
            style={{
              width: "max-content",
            }}
            onClick={onDraftClick}
          />
        </BadgeWrapper>
      ) : null}

      {isEditing ? <>{editorsTooltip}</> : null}

      {locked && !isTile ? (
        <div
          data-tooltip-id={
            lockedByUser && !canLock ? "info-tooltip" : undefined
          }
          data-tooltip-content={
            lockedByUser && !canLock ? getLockTooltip() : undefined
          }
          data-tooltip-place="bottom"
        >
          <IconButton
            iconName={iconLock}
            className={classNames(
              styles.iconBadge,
              "badge tablet-badge icons-group",
            )}
            data-id={id}
            data-locked={!!locked}
            onClick={onIconLockClick}
            color={themeIsBase ? globalColors.lightIcons : globalColors.white}
            hoverColor="accent"
            title={t("Common:UnblockFile")}
          />
        </div>
      ) : null}

      {/* Spec: private-rooms/file-operations, "Favorites, conversion and download-as withheld" */}
      {item.viewAccessibility?.MustConvert &&
      !encrypted &&
      security &&
      "Convert" in security &&
      security?.Convert &&
      !isTrashFolder &&
      !isArchiveFolderRoot ? (
        <IconButton
          onClick={setConvertDialogVisible}
          iconName={iconRefresh}
          className={classNames(
            styles.iconBadge,
            "badge tablet-badge icons-group can-convert",
          )}
          hoverColor="accent"
        />
      ) : null}
      {versionGroup && versionGroup > 1 ? (
        <BadgeWrapper {...onShowVersionHistoryProp} isTile={isTile}>
          <Badge
            {...versionBadgeProps}
            className={classNames(
              styles.versionBadge,
              "badge-version badge-version-current tablet-badge icons-group",
            )}
            backgroundColor={
              themeIsBase ? globalColors.gray : globalColors.grayDark
            }
            label={t("Common:VersionBadge", {
              version: countVersions as string,
            })}
            {...onShowVersionHistoryProp}
            isVersionBadge
            title={versionBadgeTitle}
          />
        </BadgeWrapper>
      ) : null}

      {showNew ? (
        <BadgeWrapper onClick={onBadgeClick} isTile={isTile}>
          <Badge
            {...commonBadgeProps}
            className="badge-version badge-new-version tablet-badge icons-group"
            label={t("Common:New")}
            onClick={onBadgeClick}
          />
        </BadgeWrapper>
      ) : null}
      {/* {isForm  && (
        <BadgeWrapper isTile={isTile}>
          <HelpButton
            place="bottom"
            size={isViewTable ? 12 : 16}
            className="bagde_alert icons-group"
            tooltipContent={t("Common:BadgeAlertDescription")}
          />
        </BadgeWrapper>
      )} */}

      {customFilterEnabled && !isRoom && isExtsCustomFilter ? (
        <>
          <IconButton
            id="customFilterTooltip"
            iconName={iconCustomFilter}
            size={sizeBadge}
            data-tooltip-id="customFilterTooltip"
            className="badge is-custom-filter tablet-badge"
            color={globalColors.mainGreen}
            hoverColor={globalColors.mainGreen}
          />

          <Tooltip
            id="customFilterTooltip"
            place="bottom-start"
            getContent={getTooltipContent}
            clickable
            maxWidth="238px"
            className={styles.customFilterTooltip}
            noUserSelect
          />
        </>
      ) : null}

      {vectorizationStatus === VectorizationStatus.InProgress ? (
        <>
          <BadgeWrapper isTile={isTile}>
            <Badge
              noHover
              isVersionBadge
              className={classNames(
                styles.versionBadge,
                "badge-version badge-version-current tablet-badge icons-group",
              )}
              backgroundColor={
                themeIsBase ? globalColors.gray : globalColors.grayDark
              }
              label={t("Common:Indexing")}
              // A word, not a version number: the default width cuts it.
              maxWidth="none"
              borderRadius="50px"
              color={globalColors.white}
              fontSize="9px"
              fontWeight={700}
              data-tooltip-id={preparingForAITooltipId}
              dataTestId="preparing-for-ai-badge"
            />
          </BadgeWrapper>
          <Tooltip
            id={preparingForAITooltipId}
            className="not-selectable"
            getContent={getPreparingForAITooltipContent}
            place="bottom-start"
            clickable
            maxWidth="302px"
            openOnClick={isMobileDevice}
          />
        </>
      ) : null}

      {!isTile && vectorizationStatus === VectorizationStatus.Failed ? (
        <FailedVectorizationBadge
          className={classNames(
            styles.versionBadge,
            "badge-version badge-version-current tablet-badge icons-group",
          )}
          label={t("Common:Error")}
          info={
            isWebsite
              ? t("Common:WebsitePreparationForAIFailedInfo")
              : undefined
          }
          themeIsBase={themeIsBase}
          onRetryVectorization={onRetryVectorization}
          withRetryVectorization={hasRetryVectorizationAccess}
        />
      ) : null}
    </div>
  ) : (
    <div
      data-testid="badges"
      className={classNames(wrapperCommonClasses, {
        folder__badges: isFolder && !isRoom,
        room__badges: isRoom,
      })}
    >
      {/* {showCopyLinkIcon ? (
        <IconButton
          iconName={LinkReactSvgUrl}
          className={classNames(
            styles.iconBadge,
            "badge row-copy-link icons-group tablet-badge",
          )}
          onClick={onCopyPrimaryLink}
          title={t("Common:CopySharedLink")}
          hoverColor="accent"
        />
      ) : null} */}

      {/* {showCopyLinkIcon ? (
        <IconButton
          iconName={TabletLinkReactSvgUrl}
          className={classNames(
            styles.iconBadge,
            "badge tablet-row-copy-link icons-group tablet-badge",
          )}
          onClick={onCopyPrimaryLink}
          title={t("Common:CopySharedLink")}
          hoverColor="accent"
        />
      ) : null} */}

      {isRoom && mute && !isTile ? (
        <IconButton
          onClick={onUnmuteClick}
          iconName={iconMute}
          className={classNames(
            styles.iconBadge,
            styles.muteBadge,
            "badge  is-mute tablet-badge",
          )}
          {...unmuteIconProps}
        />
      ) : null}
      {isRoom && pinned ? (
        <IconButton
          onClick={onUnpinClick}
          className={classNames(
            styles.iconBadge,
            styles.pinBadge,
            "badge icons-group is-pinned tablet-badge tablet-pinned",
          )}
          iconName={iconPin}
          {...unpinIconProps}
        />
      ) : null}
      {isRoom && newRoom ? (
        <BadgeWrapper isTile={isTile}>
          <Badge
            {...commonBadgeProps}
            noHover
            className="badge-version badge-new-room tablet-badge icons-group"
            label={t("Common:New")}
            dataTestId="new_room_badge"
          />
        </BadgeWrapper>
      ) : null}
      {isTemplatesFolder && isTile ? (
        <IconButton
          iconName={CreateRoomReactSvgUrl}
          className={classNames(
            styles.iconBadge,
            "badge tablet-row-create-room icons-group  tablet-badge",
          )}
          size={IconSizeType.medium}
          onClick={onCreateRoom}
          title={t("Common:CreateRoom")}
          hoverColor="accent"
        />
      ) : null}
      {showNew && !isTile ? newFilesBadge : null}
      {showNew && isTile && isRoom ? (
        <div className={styles.badgeWrapperNewBadge}>{newFilesBadge}</div>
      ) : null}
      {showNew && isTile && !isRoom ? newFilesBadge : null}
      {pluginBadges}

      {isFolder && isTile && isFavorite && !isPublicRoom && !isTrashFolder ? (
        <IconButton
          iconName={FavoriteFillReactSvgUrl}
          className={classNames("badge icons-group")}
          size={IconSizeType.medium}
          onClick={onClickFavorite}
          color="accent"
          title={t("Common:Favorites")}
        />
      ) : null}
    </div>
  );
};

export default React.memo(Badges, equal);

