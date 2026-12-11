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

import debounce from "lodash.debounce";
import { inject, observer } from "mobx-react";
import { withTranslation } from "react-i18next";
import { useMemo, useState, useCallback, useEffect, useRef } from "react";
import classNames from "classnames";

import { Avatar } from "@onlyoffice/apps-ui-kit/components/avatar";
import { Link } from "@onlyoffice/apps-ui-kit/components/link";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { TextInput } from "@onlyoffice/apps-ui-kit/components/text-input";
import { DropDownItem } from "@docspace/shared/components/drop-down-item";
import { Heading } from "@onlyoffice/apps-ui-kit/components/heading";
import { DropDown } from "@onlyoffice/apps-ui-kit/components/drop-down";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import {
  parseAddresses,
  getParts,
  isBetaLanguage,
} from "@docspace/shared/utils";
import { ComboBox } from "@onlyoffice/apps-ui-kit/components/combobox";

import Filter from "@docspace/shared/api/people/filter";
import { getMembersList, getUserList } from "@docspace/shared/api/people";
import {
  AccountsSearchArea,
  EmployeeStatus,
  EmployeeType,
  RoomsType,
} from "@docspace/shared/enums";
import { checkIfAccessPaid } from "@docspace/shared/utils/filterPaidRoleOptions";
import { isInviteeOffered } from "@docspace/shared/utils/inviteRoles";
import withCultureNames from "SRC_DIR/HOCs/withCultureNames";

import AtReactSvgUrl from "PUBLIC_DIR/images/@.react.svg?url";
import ArrowIcon from "PUBLIC_DIR/images/arrow.right.react.svg";
import BackupIcon from "PUBLIC_DIR/images/icons/16/backup.svg?url";
import CrossIcon from "PUBLIC_DIR/images/cross.edit.react.svg";
import EveryoneIconUrl from "PUBLIC_DIR/images/icons/16/departments.react.svg?url";
import PaidQuotaLimitError from "SRC_DIR/components/PaidQuotaLimitError";
import { StyledSendClockIcon } from "SRC_DIR/components/Icons";
import { getUserType } from "@docspace/shared/utils/common";
import { offersGuestInvitation } from "@docspace/shared/services/private-room/invite-panel-rules";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";

import styles from "../InvitePanel.module.scss";

import AccessSelector from "../../../AccessSelector";
import {
  fixAccess,
  getTopFreeRole,
  isPaidUserRole,
  makeFreeRole,
} from "../utils";

const minSearchValue = 2;
const filterSeparator = ";";
const regex =
  /^(([^<>()[\]\.,;:\s@\"]+(\.[^<>()[\]\.,;:\s@\"]+)*)|(\".+\"))@(([^<>()[\]\.,;:\s@\"]+\.)+[^<>()[\]\.,;:\s@\"]{2,})$/i;

const InviteInput = ({
  defaultAccess,
  setInviteLanguage,
  hideSelector,
  inviteItems,
  roomId,
  roomType,
  setInviteItems,
  t,
  culture,
  language,
  isOwner,
  isAdmin,
  inputsRef,
  setAddUsersPanelVisible,
  isMobileView,
  cultureNames,
  setCultureKey,
  isPaidUserAccess,
  isUserTariffLimit,
  removeExist,
  inputValue,
  setInputValue,
  usersList,
  missingKeyIds,
  setUsersList,
  allowInvitingGuests: portalAllowsGuests,
  isPrivateRoom,
}) => {
  const allowInvitingGuests = offersGuestInvitation(
    portalAllowsGuests,
    isPrivateRoom,
  );
  const [isChangeLangMail, setIsChangeLangMail] = useState(false);
  const [isAddEmailPanelBlocked, setIsAddEmailPanelBlocked] = useState(true);

  const [selectedAccess, setSelectedAccess] = useState(defaultAccess);
  const [dropDownWidth, setDropDownWidth] = useState(0);
  const [searchRequestRunning, setSearchRequestRunning] = useState(false);

  const searchRef = useRef();
  const prevDropDownContent = useRef(null);
  // The debounced search keeps its first closure; the room loads later.
  const roomTypeRef = useRef(roomType);
  roomTypeRef.current = roomType;

  useEffect(() => {
    setTimeout(() => {
      const width = searchRef?.current?.offsetWidth ?? 0;
      if (width !== dropDownWidth) setDropDownWidth(width);
    }, 0);
  });

  const selectedLanguage = useMemo(
    () =>
      cultureNames.find((item) => item.key === language) || {
        key: language,
        label: "",
        isBeta: isBetaLanguage(language),
      },
    [cultureNames, language],
  );

  const cultureNamesNew = useMemo(
    () =>
      cultureNames.map((item) => ({
        label: item.label,
        key: item.key,
      })),
    [cultureNames],
  );

  useEffect(() => {
    if (!culture.key) {
      setInviteLanguage({
        key: language,
        label: selectedLanguage.label,
        isBeta: isBetaLanguage(language),
      });
    }
  }, []);

  const onLanguageSelect = (newLanguage) => {
    setInviteLanguage(newLanguage);
    setCultureKey(newLanguage.key);
    if (newLanguage.key !== selectedLanguage.key) setIsChangeLangMail(true);
    else setIsChangeLangMail(false);
  };

  const onResetLangMail = () => {
    setInviteLanguage({
      key: selectedLanguage.key,
      label: selectedLanguage.label,
      isBeta: selectedLanguage.isBeta,
    });
    setIsChangeLangMail(false);
  };

  const toUserItems = (query) => {
    const addresses = parseAddresses(query);
    const uid = () => Math.random().toString(36).slice(-6);
    let userAccess = selectedAccess;

    const isContacts = roomId === -1;

    const isPaidAccess = isContacts
      ? isPaidUserAccess(userAccess)
      : isPaidUserRole(userAccess);

    if (addresses.length > 1) {
      let isShowErrorToast = false;

      const itemsArray = addresses.map((address) => {
        if (isPaidAccess) {
          if (isUserTariffLimit) {
            const FreeUser = isContacts
              ? EmployeeType.User
              : getTopFreeRole(t, roomType)?.access;

            if (FreeUser) {
              userAccess = FreeUser;
              isShowErrorToast = true;
            }
          }
        }

        return {
          email: address.email,
          id: uid(),
          access: userAccess,
          displayName: address.email,
          errors: address.parseErrors,
          isEmailInvite: true,
          userType: roomId === -1 ? selectedAccess : EmployeeType.Guest,
        };
      });

      if (isShowErrorToast) toastr.error(<PaidQuotaLimitError />);

      return itemsArray;
    }

    if (isPaidAccess) {
      if (isUserTariffLimit) {
        const FreeUser = isContacts
          ? EmployeeType.User
          : getTopFreeRole(t, roomType)?.access;

        if (FreeUser) {
          userAccess = FreeUser;
          toastr.error(<PaidQuotaLimitError />);
        }
      }
    }

    return [
      {
        email: addresses[0].email,
        id: uid(),
        access: userAccess,
        displayName: addresses[0].email,
        errors: addresses[0].parseErrors,
        isEmailInvite: true,
        userType: roomId === -1 ? selectedAccess : EmployeeType.Guest,
      },
    ];
  };

  const searchByQuery = async (value) => {
    const query = getParts(value.trim()).join(filterSeparator);

    if (!query) {
      setInputValue("");
      setUsersList([]);
      setIsAddEmailPanelBlocked(true);
      setSearchRequestRunning(false);

      return;
    }

    let isBlocked = true;

    if (query.length >= minSearchValue) {
      const filter = Filter.getDefault();

      filter.search = query;
      filter.filterSeparator = filterSeparator;

      const users =
        roomId === -1
          ? await getUserList(filter)
          : await getMembersList(
              isPrivateRoom
                ? AccountsSearchArea.People
                : AccountsSearchArea.Any,
              roomId,
              filter,
            );

      // A project takes no guests, neither new nor existing ones, and no
      // groups, which join as Member only.
      const items = users.items.filter((u) =>
        isInviteeOffered(roomTypeRef.current, u),
      );

      setUsersList(
        roomId === -1 ? items.map((u) => ({ ...u, shared: true })) : items,
      );

      if (items.length) isBlocked = false;
    }

    const parts = getParts(value);

    parts.forEach((part) => {
      isBlocked = regex.test(part) ? false : isBlocked;
    });

    setIsAddEmailPanelBlocked(isBlocked);

    setSearchRequestRunning(false);
  };

  const debouncedSearch = useCallback(
    debounce((value) => searchByQuery(value), 300),
    [],
  );

  const onChangeInput = (value) => {
    const clearValue = value.trim();

    setInputValue(value);

    if (clearValue.length < minSearchValue) {
      setUsersList([]);
      setIsAddEmailPanelBlocked(true);
      return;
    }

    setSearchRequestRunning(true);
    debouncedSearch(clearValue);
  };

  const onChange = (e) => {
    const value = e.target.value;
    onChangeInput(value);
  };

  const addUser = (item) => {
    // The roles are those of the panel's room: a user or a group carries no room type.
    const { shared, status, access, isGroup = false } = item;
    const isDisabled = status === EmployeeStatus.Disabled;

    if (isDisabled) {
      toastr.warning(t("Common:UsersCannotBeAdded"));
    } else if (shared) {
      toastr.warning(t("Common:UsersAlreadyAdded"));
    } else {
      if (isGroup && checkIfAccessPaid(access)) {
        item = fixAccess(item, t, roomType);
      }

      if (isPaidUserRole(access) && (item.isVisitor || item.isCollaborator)) {
        const topFreeRole = getTopFreeRole(t, roomType);

        if (access !== topFreeRole?.access) {
          item = makeFreeRole(item, t, topFreeRole, roomType);

          if (isUserTariffLimit) {
            toastr.error(<PaidQuotaLimitError />);
          }
        }
      }
      const items = removeExist([item, ...inviteItems]);
      setInviteItems(items);
    }

    setInputValue("");
    setUsersList([]);
    setIsAddEmailPanelBlocked(true);
  };

  const getItemContent = (item) => {
    const {
      displayName,
      name: groupName,
      email,
      id,
      shared,
      isGroup = false,
      status,
      isSystem,
    } = item;

    const isDisabled = status === EmployeeStatus.Disabled;

    item.access = selectedAccess;

    const avatar = item.avatar
      ? item.avatar
      : isSystem
        ? EveryoneIconUrl
        : null;

    return (
      <DropDownItem
        key={id}
        onClick={() => addUser(item)}
        height={48}
        heightTablet={48}
        className={styles.listItem}
      >
        <Avatar
          size="min"
          role="user"
          source={avatar}
          userName={groupName}
          isGroup={isGroup}
          className={isDisabled ? styles.avatarDisabled : styles.itemAvatar}
        />
        <div className={styles.listItemContent}>
          <div className={styles.listItemContentBox}>
            <Text
              className={classNames(styles.searchItemText, {
                [styles.isPrimary]: true,
                [styles.isDisabled]: shared || isDisabled,
              })}
            >
              {displayName || groupName}
            </Text>
            {status === EmployeeStatus.Pending ? <StyledSendClockIcon /> : null}
          </div>
          <Text lineHeight="16px">{email}</Text>
        </div>
        {shared ? (
          <Text
            className={classNames(styles.searchItemText, {
              [styles.isInfo]: true,
            })}
          >
            {t("Common:Invited")}
          </Text>
        ) : null}
        {isDisabled ? (
          <Text
            className={classNames(styles.searchItemText, {
              [styles.isInfo]: true,
            })}
          >
            {t("Common:Disabled")}
          </Text>
        ) : null}
        {!isGroup && missingKeyIds?.has(String(id)) ? (
          <Text
            className={classNames(styles.searchItemText, {
              [styles.isInfo]: true,
            })}
            title={t("Common:NoEncryptionKeyMarkHint")}
            dataTestId="invite_search_item_no_key"
          >
            {t("Common:NoKey")}
          </Text>
        ) : null}
      </DropDownItem>
    );
  };

  const addEmail = () => {
    if (!inputValue.trim() || searchRequestRunning) return;

    const existUser = usersList.find((u) => u.email === inputValue);
    if (existUser) {
      addUser(existUser);
      return;
    }

    // An e-mail invitation joins as a guest, which a project does not take.
    if (isPrivateRoom || roomType === RoomsType.AiProjectRoom) return;

    const items = toUserItems(inputValue);

    const filteredItems = items
      .filter(
        (item) =>
          !usersList.find((value) => value.email === item.email)?.shared,
      )
      .map((item) => {
        let userItem = usersList.find((value) => value.email === item.email);

        if (!userItem) {
          const isRolePaid =
            roomId === -1
              ? isPaidUserAccess(item.access)
              : isPaidUserRole(item.access);

          if (isRolePaid && item.isEmailInvite) {
            const topFreeRole =
              roomId === -1 ? EmployeeType.User : getTopFreeRole(t, roomType);

            if (roomId !== -1 && item.access !== topFreeRole?.access) {
              item = makeFreeRole(item, t, topFreeRole, roomType);
            }
          }

          return item;
        }

        userItem.access = selectedAccess;
        userItem.userType = getUserType(item);

        const shouldMakeFreeRole =
          checkIfAccessPaid(userItem.access) &&
          (userItem.isGroup || userItem.isVisitor || userItem.isCollaborator);

        if (shouldMakeFreeRole) {
          userItem = fixAccess(userItem, t, roomType);

          if (isUserTariffLimit) {
            toastr.error(<PaidQuotaLimitError />);
          }
        }

        return userItem;
      });

    if (filteredItems.length !== items.length) {
      toastr.warning(t("Common:UsersAlreadyAdded"));
    }

    if (!filteredItems.length) {
      setInputValue("");
      setIsAddEmailPanelBlocked(true);
      setUsersList([]);

      return;
    }

    const newItems = [...filteredItems, ...inviteItems];

    const filtered = removeExist(newItems);

    setInviteItems(filtered);
    setInputValue("");
    setIsAddEmailPanelBlocked(true);
    setUsersList([]);
  };

  const dropDownMaxHeight = usersList.length > 5 ? { maxHeight: 240 } : {};

  const openUsersPanel = () => {
    setInputValue("");
    setAddUsersPanelVisible(true);
    setIsAddEmailPanelBlocked(true);
  };

  const dropDownContent = useMemo(() => {
    const partsLength = getParts(inputValue).length;

    if (searchRequestRunning && prevDropDownContent.current) {
      return prevDropDownContent.current;
    }

    if (partsLength === 1 && usersList.length) {
      prevDropDownContent.current = usersList.map((user) =>
        getItemContent(user),
      );
    } else if (roomId !== -1 && (!allowInvitingGuests || isPrivateRoom))
      prevDropDownContent.current = (
        <DropDownItem disabled className={styles.noUsersList}>
          <Text truncate fontSize="13px" fontWeight={400} lineHeight="20px">
            {t("Common:NotFoundUsers")}
          </Text>
        </DropDownItem>
      );
    else {
      prevDropDownContent.current = (
        <DropDownItem
          className={styles.listItem}
          style={{
            width: "inherit",
          }}
          textOverflow
          onClick={addEmail}
          height={53}
        >
          <div className={styles.emailListAvatar}>
            <Avatar size="min" role="user" source={AtReactSvgUrl} />
            {roomId == -1 ? (
              <Text truncate fontSize="14px" fontWeight={600}>
                {inputValue}
              </Text>
            ) : (
              <div className={styles.emailListContainer}>
                <Text truncate fontSize="14px" fontWeight={600}>
                  {inputValue}
                </Text>
                <Text
                  truncate
                  fontSize="12px"
                  fontWeight={400}
                  className={styles.emailListInviteAsGuest}
                >
                  {t("Common:InviteAsGuest")}
                </Text>
              </div>
            )}
          </div>{" "}
          <div className={styles.emailListAddButton}>
            <ArrowIcon />
          </div>
        </DropDownItem>
      );
    }
    return prevDropDownContent.current;
  }, [usersList, inputValue, selectedAccess, isPrivateRoom]);

  const onSelectAccess = (item) => {
    setSelectedAccess(item.access);
  };

  const onKeyPress = (e) => {
    if (e.key === "Enter") {
      addEmail();
    }
  };

  const onKeyDown = (event) => {
    const keyCode = event.code;

    const isAcceptableEvents =
      keyCode === "ArrowUp" || keyCode === "ArrowDown" || keyCode === "Enter";

    if (isAcceptableEvents && inputValue.length > 2) return;

    event.stopPropagation();
  };

  useEffect(() => {
    document.addEventListener("keyup", onKeyPress);
    return () => document.removeEventListener("keyup", onKeyPress);
  });

  return (
    <>
      <Heading className={styles.subHeader}>
        {t("Common:AddManually")}
        {!hideSelector ? (
          <Link
            className={classNames(styles.styledLink, "link-list")}
            fontWeight="600"
            type="action"
            isHovered
            onClick={openUsersPanel}
            dataTestId="invite_panel_choose_from_list_link"
          >
            {t("Common:ChooseFromList")}
          </Link>
        ) : null}
      </Heading>
      <Text
        className={classNames(styles.description, {
          [styles.noAllowInvitingGuests]:
            roomId !== -1 ? !allowInvitingGuests : null,
        })}
      >
        {roomId === -1
          ? t("InviteMembersManuallyDescription")
          : roomType === RoomsType.AiProjectRoom
            ? t("Common:InviteToAgentManuallyInfoMembers")
            : !allowInvitingGuests
              ? t("Common:InviteToRoomManuallyInfoMembers")
              : t("Common:InviteToRoomManuallyInfoGuest")}
      </Text>
      {roomId === -1 || allowInvitingGuests ? (
        <div className={styles.inviteLanguage}>
          <Text className={styles.invitationLanguage}>
            {t("InvitationLanguage")}:
          </Text>
          <div className={styles.languageComboBoxWrapper}>
            <ComboBox
              className={styles.languageComboBox}
              directionY="both"
              options={cultureNamesNew}
              selectedOption={culture}
              onSelect={onLanguageSelect}
              isDisabled={false}
              scaled={isMobileView}
              scaledOptions={false}
              size="content"
              manualWidth="280px"
              dropDownMaxHeight={364}
              isDefaultMode={!isMobileView}
              fillIcon={false}
              modernView
              withBackdrop={isMobileView}
              withBackground={isMobileView}
              shouldShowBackdrop={isMobileView}
              dataTestId="invite_panel_language_combobox"
            />
          </div>
          {isChangeLangMail ? (
            <IconButton
              className={styles.linkList}
              iconName={BackupIcon}
              onClick={onResetLangMail}
              size={12}
              dataTestId="invite_panel_reset_language_button"
            />
          ) : null}
        </div>
      ) : null}

      <div className={styles.inviteInputContainer} ref={inputsRef}>
        <div
          className={classNames(styles.inviteInput, {
            [styles.isShowCross]: !!inputValue,
          })}
          ref={searchRef}
        >
          <TextInput
            className="invite-input"
            scale
            onChange={onChange}
            placeholder={
              roomId === -1
                ? t("InviteMembersSearchPlaceholder")
                : !allowInvitingGuests
                  ? t("Common:InviteToRoomAddPlaceholder")
                  : t("Common:InviteToRoomSearchPlaceholder")
            }
            value={inputValue}
            onKeyDown={onKeyDown}
            type="search"
            withBorder={false}
            testId="invite_panel_search_input"
          />

          <div className={styles.append} onClick={() => onChangeInput("")}>
            <CrossIcon className={styles.rowIcons} />
          </div>
        </div>
        {isAddEmailPanelBlocked ? null : (
          <DropDown
            isDefaultMode={false}
            open
            manualX="16px"
            showDisabledItems
            eventTypes="click"
            withBackdrop={false}
            zIndex={399}
            style={{ "--custom-width": `${dropDownWidth}px` }}
            className={classNames(
              styles.addManuallyDropdown,
              styles.emailDropdown,
              {
                [styles.isRequestRunning]: searchRequestRunning,
                [styles.customWidth]: !!dropDownWidth,
              },
            )}
            {...dropDownMaxHeight}
          >
            {dropDownContent}
          </DropDown>
        )}

        {roomId !== -1 ? (
          <AccessSelector
            className="add-manually-access"
            t={t}
            roomType={roomType}
            defaultAccess={selectedAccess}
            onSelectAccess={onSelectAccess}
            containerRef={inputsRef}
            isOwner={isOwner}
            isAdmin={isAdmin}
            isMobileView={isMobileView}
            dataTestId="invite_panel_access_selector"
          />
        ) : null}
      </div>
    </>
  );
};

export default inject(
  ({ settingsStore, dialogsStore, userStore, currentQuotaStore }, { roomType }) => {
    const { isOwner, isAdmin } = userStore.user;
    const {
      invitePanelOptions,
      setInviteItems,
      inviteItems,
      setInviteLanguage,
      culture,

      isPaidUserAccess,
    } = dialogsStore;

    const { culture: language, allowInvitingGuests } = settingsStore;
    const { isUserTariffLimit } = currentQuotaStore;
    return {
      language,
      setInviteLanguage,
      setInviteItems,
      inviteItems,
      culture,
      roomId: invitePanelOptions.roomId,
      hideSelector: invitePanelOptions.hideSelector,
      defaultAccess: invitePanelOptions.defaultAccess,
      isOwner,
      isAdmin,
      isPaidUserAccess,
      isUserTariffLimit,
      // A project takes no guests: no e-mail invitation, which joins as one.
      allowInvitingGuests:
        allowInvitingGuests && roomType !== RoomsType.AiProjectRoom,
    };
  },
)(
  withCultureNames(
    withTranslation(["InviteDialog", "Common", "Translations"])(
      observer(InviteInput),
    ),
  ),
);

