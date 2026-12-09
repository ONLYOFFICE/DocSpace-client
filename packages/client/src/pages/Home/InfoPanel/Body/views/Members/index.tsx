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

import React, { useEffect } from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import className from "classnames";

import {
  FolderType,
  RoomsType,
  ShareAccessRights,
} from "@docspace/shared/enums";
import { isDesktop } from "@docspace/shared/utils";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { Link, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { copyShareLink } from "@docspace/shared/utils/copy";
import { Tooltip } from "@onlyoffice/apps-ui-kit/components/tooltip";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import PublicRoomBar from "@onlyoffice/apps-ui-kit/components/public-room-bar";
import InfoPanelViewLoader from "@docspace/shared/skeletons/info-panel/body";
import { GENERAL_LINK_HEADER_KEY } from "@docspace/shared/constants";
import { createExternalLink } from "@docspace/shared/api/rooms";
import { getRoomEncryptionKeys } from "@docspace/shared/api/privacy";
import {
  PRIVATE_ROOM_ADDITIONAL_LINKS_LIMIT,
  canManagePrivateRoomLinks,
  refreshPrivateLinksReadiness,
  shareLinkSecretsWithManagers,
  showsArchivedPrivateRoomLinks,
} from "@docspace/shared/services/private-room/private-links";
import type { TFileLink } from "@docspace/shared/api/files/types";
import MembersList from "@docspace/shared/components/share/sub-components/List";

import PlusIcon from "PUBLIC_DIR/images/plus.react.svg?url";
import LinksToViewingIconUrl from "PUBLIC_DIR/images/links-to-viewing.react.svg?url";

import { useLoader } from "../../helpers/useLoader";

import User from "./sub-components/User";
import EmptyContainer from "./sub-components/EmptyContainer";
import LinkRow from "./sub-components/LinkRow";

import { MembersProps } from "./Members.types";
import styles from "./Members.module.scss";

const TooltipContent = ({ content }: { content: React.ReactNode }) => (
  <Text fontSize="12px">{content}</Text>
);

const Members = ({
  members,
  total,
  searchValue,
  isFirstLoading,

  fetchMoreMembers,
  changeUserRole,
  scrollToTop,

  infoPanelSelection,
  selfId,
  isPublicRoomType,
  isFormRoom,
  isArchiveFolder,
  isPublicRoom,
  isCustomRoom,

  primaryLink,

  additionalLinks,
  getPrimaryLink,
  setExternalLink,

  isMembersPanelUpdating,
  setAccessSettingsIsVisible,
  templateAvailable,
  isExternalShareRestricted,
  defaultShareLinkInternal,
  hasExternalLinks,
  setLinkParams,
  setEditLinkPanelIsVisible,
}: MembersProps) => {
  const { t } = useTranslation([
    "InfoPanel",
    "Common",
    "Translations",
    "People",
    "PeopleTranslations",
    "Settings",
    "CreateEditRoomDialog",
  ]);

  const { showLoading } = useLoader({
    isFirstLoading,
  });

  useEffect(() => {
    if (isMembersPanelUpdating) return;
    scrollToTop();
  }, [isMembersPanelUpdating, scrollToTop]);

  const isPrivateRoom = infoPanelSelection?.private === true;
  const privateRoomId = isPrivateRoom ? infoPanelSelection?.id : undefined;
  // The users the room's key list holds a key of; null while it is not read.
  const [keyHolders, setKeyHolders] = React.useState<Set<string> | null>(null);
  useEffect(() => {
    setKeyHolders(null);
    if (privateRoomId === undefined) return;
    let cancelled = false;
    getRoomEncryptionKeys(privateRoomId)
      .then((keys) => {
        if (cancelled) return;
        setKeyHolders(
          new Set(keys.filter((k) => !k.isLink).map((k) => k.userId)),
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // A member invited or removed while the list is open changes the count.
  }, [privateRoomId, total]);
  const [, setLinksReadiness] = React.useState(0);

  // Spec: private-rooms/encryption-core, "The secret of a link is wrapped for those who manage links"
  useEffect(() => {
    if (!isPrivateRoom || !isPublicRoomType || !infoPanelSelection) return;
    const links = [primaryLink, ...(additionalLinks ?? [])].filter(
      (link): link is TFileLink => !!link,
    );
    void shareLinkSecretsWithManagers(infoPanelSelection, links, selfId ?? "");
    // The rows read whether a link is ready when they render.
    void refreshPrivateLinksReadiness(infoPanelSelection, links).then(() =>
      setLinksReadiness((version) => version + 1),
    );
  }, [
    isPrivateRoom,
    isPublicRoomType,
    infoPanelSelection,
    primaryLink,
    additionalLinks,
    selfId,
  ]);

  const onAddNewLink = async () => {
    const roomId = infoPanelSelection!.id;

    // A link to a private room needs a password, which the settings of the
    // link ask for before it is made.
    // Spec: private-rooms/room-membership, "A link without a password is limited to one file to view"
    if (isPrivateRoom) {
      setEditLinkPanelIsVisible!(true);
      setLinkParams!({
        link: { sharedTo: { primary: !primaryLink } } as TFileLink,
        item: infoPanelSelection!,
        privateLinkUserId: selfId,
        updateLink: setExternalLink,
      });
      return;
    }

    try {
      if (isPublicRoom || primaryLink) {
        const link = await createExternalLink(roomId, {
          internal:
            !isPublicRoom &&
            (isExternalShareRestricted || defaultShareLinkInternal),
        });
        setExternalLink!(link);
      } else {
        const link = isExternalShareRestricted
          ? await createExternalLink(roomId, {
              internal: defaultShareLinkInternal,
            })
          : await getPrimaryLink!(roomId);

        setExternalLink!(link);
        copyShareLink(link.sharedTo.shareLink);
        toastr.success(t("Files:LinkSuccessfullyCreatedAndCopied"));
      }
    } catch (error) {
      toastr.error(error as Error);
      console.error(error);
    }
  };

  const onOpenAccessSettings = () => {
    setAccessSettingsIsVisible!(true);
  };

  const isTemplate =
    infoPanelSelection?.rootFolderType === FolderType.RoomTemplates;

  const getPublicRoomItems = () => {
    const publicRoomItems = [];

    // A private room reports no link settings of its own.
    const countCanCreateLink = isPrivateRoom
      ? PRIVATE_ROOM_ADDITIONAL_LINKS_LIMIT
      : Math.max(
          0,
          (infoPanelSelection?.shareSettings?.ExternalLink ?? 0) +
            (infoPanelSelection?.shareSettings?.PrimaryExternalLink ?? 0) -
            1,
        );

    const canAddLink =
      isPrivateRoom ||
      (infoPanelSelection?.shareSettings?.ExternalLink ?? 0) > 0;

    // An archived private room reports no right to change its access, and
    // its links are not primary ones.
    const isArchivedPrivateRoom =
      isPrivateRoom && showsArchivedPrivateRoomLinks(infoPanelSelection);

    if (
      isPublicRoomType &&
      (infoPanelSelection?.security.EditAccess || isArchivedPrivateRoom) &&
      !searchValue &&
      !isTemplate
    ) {
      if (
        !isArchiveFolder ||
        primaryLink ||
        (isArchivedPrivateRoom && additionalLinks?.length)
      ) {
        publicRoomItems.push(
          <div
            className={styles.linksBlock}
            key={GENERAL_LINK_HEADER_KEY}
            data-testid="info_panel_members_links_block"
          >
            <Text fontSize="14px" fontWeight={600} lineHeight="16px">
              {isFormRoom ? t("Common:PublicLink") : t("Common:SharedLinks")}
            </Text>

            {!isArchiveFolder &&
            canAddLink &&
            !(isPublicRoom && isExternalShareRestricted) ? (
              <div
                data-tooltip-id="emailTooltip"
                data-tooltip-content={t(
                  "Common:MaximumNumberOfExternalLinksCreated",
                )}
              >
                <IconButton
                  className="link-to-viewing-icon"
                  iconName={LinksToViewingIconUrl}
                  onClick={onAddNewLink}
                  size={16}
                  isDisabled={
                    additionalLinks
                      ? additionalLinks.length >= countCanCreateLink
                      : false
                  }
                  title={t("Files:AddNewLink")}
                  dataTestId="info_panel_members_add_new_link_button"
                />

                {additionalLinks &&
                additionalLinks.length >= countCanCreateLink ? (
                  <Tooltip
                    float={isDesktop()}
                    id="emailTooltip"
                    getContent={TooltipContent}
                    place="bottom"
                  />
                ) : null}
              </div>
            ) : null}
          </div>,
        );

        if (isExternalShareRestricted && hasExternalLinks && !isArchiveFolder) {
          publicRoomItems.push(
            <div
              key="restricted-bar"
              data-restricted-bar
              className={styles.restrictedBarItem}
              data-testid="info_panel_members_restricted_bar"
            >
              <PublicRoomBar
                hideHeader
                headerText=""
                bodyText={t("Common:ExternalLinksDisabledForGuests")}
              />
            </div>,
          );
        }
      }

      if (primaryLink && !searchValue) {
        publicRoomItems.push(
          <LinkRow
            key="general-link"
            link={primaryLink}
            isShareLink
            roomId={infoPanelSelection!.id}
            isPublicRoomType={isPublicRoom!}
            isFormRoom={isFormRoom!}
            isCustomRoom={isCustomRoom!}
            item={infoPanelSelection}
          />,
        );
      }

      if (additionalLinks && additionalLinks.length && !searchValue) {
        additionalLinks.forEach((link) => {
          publicRoomItems.push(
            <LinkRow
              link={link}
              key={link?.sharedTo?.id}
              isShareLink
              roomId={infoPanelSelection!.id}
              isPublicRoomType={isPublicRoom!}
              isFormRoom={isFormRoom!}
              isCustomRoom={isCustomRoom!}
              item={infoPanelSelection}
            />,
          );
        });
      } else if (!isArchiveFolder && !primaryLink && !searchValue) {
        publicRoomItems.push(
          <div
            key="create-additional-link"
            className={className("additional-link", styles.linkRow)}
            onClick={onAddNewLink}
            data-share
            data-testid="info_panel_members_create_additional_link"
          >
            <div className="create-link-icon">
              <IconButton size={12} iconName={PlusIcon} isDisabled />
            </div>

            <Link
              noHover
              type={LinkType.action}
              fontSize="14px"
              fontWeight={600}
              className="external-row-link"
              dataTestId="info_panel_members_create_new_link_text"
            >
              {t("Files:CreateNewLink")}
            </Link>
          </div>,
        );
      }
    }

    return publicRoomItems;
  };

  const getContent = () => {
    if (showLoading) return <InfoPanelViewLoader view="members" />;

    if (!members || !infoPanelSelection) return null;

    const [currentMember] = members.administrators.filter(
      (member) => member.id === selfId,
    );

    const { administrators, users, expected, groups, guests } = members;

    const membersList = [
      ...administrators,
      ...groups,
      ...users,
      ...guests,
      ...expected,
    ];

    const adminsTitleCount = administrators.length ? 1 : 0;
    const usersTitleCount = users.length ? 1 : 0;
    const expectedTitleCount = expected.length ? 1 : 0;
    const groupsTitleCount = groups.length ? 1 : 0;
    const guestsTitleCount = guests.length ? 1 : 0;

    const headersCount = searchValue
      ? 0
      : adminsTitleCount +
        usersTitleCount +
        expectedTitleCount +
        groupsTitleCount +
        guestsTitleCount;

    const publicRoomItems = getPublicRoomItems();

    const showPublicRoomBar =
      ((primaryLink && !isArchiveFolder) || isPublicRoom) &&
      infoPanelSelection?.security?.EditAccess &&
      !searchValue &&
      !isTemplate &&
      !isExternalShareRestricted;

    const showRestrictedBar =
      isExternalShareRestricted &&
      hasExternalLinks &&
      isPublicRoomType &&
      infoPanelSelection?.security?.EditAccess &&
      !searchValue &&
      !isTemplate &&
      !isArchiveFolder;

    const publicRoomItemsLength = publicRoomItems.length;

    const isTemplateOwner =
      infoPanelSelection?.access === ShareAccessRights.None ||
      infoPanelSelection?.access === ShareAccessRights.FullAccess;

    if (isTemplate && templateAvailable) {
      return (
        <PublicRoomBar
          headerText={t("Files:TemplateAvailable")}
          bodyText={
            <>
              <div className="template-access_description">
                {t("Files:TemplateAvailableDescription")}
              </div>
              {isTemplateOwner ? (
                <Link
                  className="template-access_link"
                  isHovered
                  type={LinkType.action}
                  fontWeight={600}
                  fontSize="13px"
                  onClick={onOpenAccessSettings}
                  dataTestId="info_panel_members_template_access_settings_link"
                >
                  {t("Files:AccessSettingsTitle")}
                </Link>
              ) : null}
            </>
          }
        />
      );
    }

    if (!membersList.length) {
      return <EmptyContainer />;
    }

    return (
      <>
        {showPublicRoomBar ? (
          <div
            className={styles.publicRoomBarContainer}
            data-testid="info_panel_members_public_room_bar_container"
          >
            <PublicRoomBar
              headerText={
                isFormRoom
                  ? t("Files:RoomAvailableViaSharedLink")
                  : t("Files:RoomAvailableViaExternalLink")
              }
              bodyText={
                isFormRoom
                  ? t("CreateEditRoomDialog:FormRoomBarDescription")
                  : t("CreateEditRoomDialog:PublicRoomBarDescription")
              }
            />
          </div>
        ) : null}

        <MembersList
          loadNextPage={fetchMoreMembers}
          hasNextPage={
            !isMembersPanelUpdating
              ? membersList.length - headersCount < total
              : false
          }
          itemCount={total + headersCount + publicRoomItemsLength}
          linksBlockLength={publicRoomItemsLength}
          withoutTitlesAndLinks={!!searchValue}
          restrictedBarVisible={showRestrictedBar}
        >
          {publicRoomItems}
          {membersList.map((user, index) => {
            return (
              <User
                user={user}
                key={
                  user.id ||
                  ("email" in user && user.email) ||
                  ("name" in user && user.name) ||
                  ""
                }
                currentUser={currentMember}
                hasNextPage={
                  !isMembersPanelUpdating
                    ? membersList.length - headersCount < total
                    : false
                }
                searchValue={searchValue}
                room={infoPanelSelection}
                hasNoKey={
                  keyHolders !== null &&
                  !!user.id &&
                  !keyHolders.has(String(user.id))
                }
                changeUserRole={changeUserRole}
                index={index + publicRoomItemsLength}
              />
            );
          })}
        </MembersList>
      </>
    );
  };

  if (!infoPanelSelection) return null;

  return getContent();
};

export default inject(
  ({
    userStore,
    filesStore,
    selectedFolderStore,
    publicRoomStore,
    treeFoldersStore,
    dialogsStore,
    infoPanelStore,
    filesSettingsStore,
  }: TStore) => {
    const {
      infoPanelRoomSelection,

      templateAvailableToEveryone,

      isMembersPanelUpdating,
      setIsMembersPanelUpdating,
      updateInfoPanelMembers,
    } = infoPanelStore;

    const { id: selfId } = userStore.user!;

    const { primaryLink, additionalLinks, setExternalLink, hasExternalLinks } =
      publicRoomStore;

    const { isArchiveFolderRoot } = treeFoldersStore;
    const {
      setTemplateAccessSettingsVisible: setAccessSettingsIsVisible,
      setLinkParams,
      setEditLinkPanelIsVisible,
    } = dialogsStore;

    const { id } = selectedFolderStore;

    const roomType = infoPanelRoomSelection?.roomType;

    const isFormRoom = roomType === RoomsType.FormRoom;
    const isPublicRoom = roomType === RoomsType.PublicRoom;
    const isCustomRoom = roomType === RoomsType.CustomRoom;
    const isPrivateRoom = !!infoPanelRoomSelection?.private;

    // Spec: private-rooms/room-membership, "No public sharing for private rooms":
    // a private room shows its links to who manages them, and only a Custom
    // room has links to itself.
    const isPublicRoomType = isPrivateRoom
      ? canManagePrivateRoomLinks(
          infoPanelRoomSelection,
          filesSettingsStore.privateRoomLinks,
        ) ||
        showsArchivedPrivateRoomLinks(
          infoPanelRoomSelection,
          filesSettingsStore.privateRoomLinks,
        )
      : isPublicRoom || isCustomRoom || isFormRoom;

    const { isRootFolder } = selectedFolderStore;
    const {
      isExternalShareRestricted: isExternalShareRestrictedRaw,
      externalShareApplyToRooms,
      defaultShareLinkInternal,
    } = filesStore.filesSettingsStore;
    const isExternalShareRestricted =
      isExternalShareRestrictedRaw && externalShareApplyToRooms;

    return {
      infoPanelSelection: { ...infoPanelRoomSelection, isRoom: true },
      selfId,
      isPublicRoomType,
      isFormRoom,
      isCustomRoom,

      updateInfoPanelMembers,
      roomType,
      primaryLink,
      isArchiveFolder: isArchiveFolderRoot,
      isPublicRoom,
      additionalLinks,
      hasExternalLinks,
      getPrimaryLink: filesStore.getPrimaryLink,
      setExternalLink,

      isMembersPanelUpdating,
      setIsMembersPanelUpdating,
      currentId: id,
      setAccessSettingsIsVisible,
      templateAvailable: templateAvailableToEveryone,
      isRootFolder,
      isExternalShareRestricted,
      defaultShareLinkInternal,
      setLinkParams,
      setEditLinkPanelIsVisible,
    };
  },
)(observer(Members));
