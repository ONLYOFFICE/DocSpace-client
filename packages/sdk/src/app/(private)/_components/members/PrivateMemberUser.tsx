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

// PARITY-SOURCE: packages/client/src/pages/Home/InfoPanel/Body/views/Members/sub-components/User.tsx
// PARITY-REVIEW: Required when source changes. Last reviewed: 2026-06-05 by Ilya Oleshko

"use client";

import React from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import { isMobileOnly, isMobile } from "react-device-detect";

import api from "@docspace/shared/api";
import { RoomsType } from "@docspace/shared/enums";
import { getEncryptionErrorMessage } from "@docspace/shared/services/encryption/error-i18n";
import { Avatar, AvatarRole, AvatarSize } from "@onlyoffice/apps-ui-kit/components/avatar";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { Link, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import {
  ComboBoxSize,
  type TOption,
} from "@onlyoffice/apps-ui-kit/components/combobox";
import { AccessRightSelect } from "@onlyoffice/apps-ui-kit/components/access-right-select";
import { TooltipContainer } from "@onlyoffice/apps-ui-kit/components/tooltip";
import { filterPaidRoleOptions } from "@docspace/shared/utils/filterPaidRoleOptions";
import { pendingAccessStore } from "@docspace/shared/services/private-room/pending-access";

import RemoveSvgUrl from "PUBLIC_DIR/images/remove.react.svg?url";
import EmailPlusSvgUrl from "PUBLIC_DIR/images/e-mail+.react.svg?url";

import MembersHelper from "../../../(docspace)/_components/info-panel/views/Members/Members.utils";
import { usePrivateRemoveMemberFlow } from "../../_hooks/usePrivateRemoveMemberFlow";
import { usePrivateAccessRetryFlow } from "../../_hooks/usePrivateAccessRetryFlow";
import { usePrivateDialogsStore } from "../../_store/PrivateDialogsStore";
import styles from "./PrivateMembersView.module.scss";

export type PrivateMemberUserProps = {
  roomId: number;
  userId: string;
  displayName: string;
  avatar?: string;
  /** Numeric access level (ShareAccessRights) for this member. */
  access: number;
  email?: string;
  /** Localized user-type label for the subtitle ("Room admin", etc.). Omit for groups. */
  typeLabel?: string;
  /** True when this row is the current user; renders a "(Me)" marker. */
  isMe?: boolean;
  /** Whether the current user may change the role of this member. */
  canChangeRole: boolean;
  canRemove: boolean;
  /** Whether this member has a pending invitation (activationStatus=Pending). */
  isExpect?: boolean;
  /** Whether the current user has permission to invite/re-invite members. */
  canInvite?: boolean;
  isOwner: boolean;
  /** True when this row represents a group; remove flow expands group members. */
  isGroup?: boolean;
  /** The room's key list holds no key of this member. */
  hasNoKey?: boolean;
  /** Disable paid roles (FullAccess/RoomManager) for groups and plain users. */
  restrictPaidRoles?: boolean;
  onRemoved?: () => void;
  /** Called after a successful role change so the parent can refresh. */
  onRoleChanged?: () => void;
};

const PrivateMemberUser: React.FC<PrivateMemberUserProps> = ({
  roomId,
  userId,
  displayName,
  avatar,
  access,
  email,
  typeLabel,
  isMe = false,
  canChangeRole,
  canRemove,
  isExpect = false,
  canInvite = false,
  isOwner,
  isGroup = false,
  hasNoKey = false,
  restrictPaidRoles = false,
  onRemoved,
  onRoleChanged,
}) => {
  const { t } = useTranslation(["Common"]);
  const { remove, guardReason, isLoading } = usePrivateRemoveMemberFlow(roomId);
  const dialogs = usePrivateDialogsStore();
  const [isRoleChanging, setIsRoleChanging] = React.useState(false);
  const retryAccess = usePrivateAccessRetryFlow(roomId);
  const [isRetrying, setIsRetrying] = React.useState(false);
  const isAccessPending =
    !isGroup && !!pendingAccessStore.get(roomId, userId);

  // Build role options for CustomRoom (private rooms are always CustomRoom).
  // Mirrors: packages/client/.../Members/sub-components/User.tsx:107-128
  const membersHelper = React.useMemo(
    () => new MembersHelper({ t }),
    // MembersHelper only depends on `t`; rebuild when language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  );

  const fullRoleOptions = membersHelper.getOptionsByRoomType(
    RoomsType.CustomRoom,
    // Never include the remove option in the role combobox — removal is
    // handled by the dedicated remove button below.
    false,
  );

  const roleOptions = (
    restrictPaidRoles
      ? filterPaidRoleOptions(fullRoleOptions)
      : fullRoleOptions
  ) as TOption[];

  const selectedRole = membersHelper.getOptionByUserAccess(access) as
    | TOption
    | undefined;

  // Re-invite icon is shown only for pending members when the current user
  // has invite permission — mirrors User.tsx:101-103 in the reference.
  const showInviteIcon = canInvite && isExpect;

  const onRepeatInvitation = React.useCallback(() => {
    api.rooms
      .resendEmailInvitations(roomId, true)
      .then(() =>
        toastr.success(
          t("Common:RoomSuccessSentMultipleInvitatios"),
        ),
      )
      .catch((err) => toastr.error(err));
  }, [roomId, t]);

  // Role change — mirrors User.tsx:139-160 in the reference.
  // CRYPTO NOTE: role change does NOT touch DEK wraps (content access is
  // controlled by wrap presence, not by the role flag). No re-encryption needed.
  const onSelectRole = React.useCallback(
    async (option: TOption) => {
      if (!option.access || option.access === access) return;

      setIsRoleChanging(true);
      try {
        await api.rooms.updateRoomMemberRole(roomId, {
          invitations: [{ id: userId, access: option.access }],
          notify: true,
          sharingMessage: "",
          force: false,
        });
        toastr.success(t("Common:AccessRightsChanged"));
        onRoleChanged?.();
      } catch (error) {
        toastr.error(getEncryptionErrorMessage(t, error));
      } finally {
        setIsRoleChanging(false);
      }
    },
    [access, roomId, userId, t, onRoleChanged],
  );

  const rowRef = React.useRef<HTMLDivElement>(null);
  const retriedRef = React.useRef(false);

  const onRetryAccess = React.useCallback(() => {
    if (isRetrying) return;
    setIsRetrying(true);
    retriedRef.current = true;
    retryAccess({ id: userId, displayName }).finally(() => {
      setIsRetrying(false);
    });
  }, [isRetrying, retryAccess, userId, displayName]);

  // A retry that succeeds takes its button away: the row keeps the focus.
  React.useEffect(() => {
    if (isAccessPending || !retriedRef.current) return;
    retriedRef.current = false;
    rowRef.current?.focus();
  }, [isAccessPending]);

  const handleRemoveClick = React.useCallback(() => {
    // Spec: private-rooms/sdk-surface, "Member removal is blocked during active uploads"
    if (guardReason) {
      toastr.warning(guardReason);
      return;
    }
    if (isLoading) return;
    dialogs.openRemoveUser({
      roomId,
      userId,
      displayName,
      onConfirm: async () => {
        if (await remove({ roomId, userId })) onRemoved?.();
      },
    });
  }, [
    guardReason,
    isLoading,
    roomId,
    userId,
    displayName,
    remove,
    onRemoved,
    dialogs,
  ]);

  return (
    <div className={styles.userRow} ref={rowRef} tabIndex={-1}>
      <Avatar
        size={AvatarSize.min}
        role={isOwner ? AvatarRole.owner : AvatarRole.user}
        source={avatar || ""}
        userName={displayName}
      />
      <div className={styles.userBody}>
        <div className={styles.nameWrapper}>
          <Text className={styles.userName}>{displayName}</Text>
          {isMe ? (
            <span className={styles.meLabel}>
              &nbsp;{`(${t("Common:MeLabel")})`}
            </span>
          ) : null}
        </div>
        {isAccessPending ? (
          <div
            className={styles.pendingAccess}
            data-testid="private_member_access_pending"
          >
            <Text className={styles.userSubtitle} truncate>
              {t("Common:EncryptedAccessPending")}
            </Text>
            {canInvite ? (
              <>
                <Text
                  as="span"
                  className={styles.userSubtitle}
                  aria-hidden="true"
                >
                  |
                </Text>
                <Link
                  type={LinkType.action}
                  fontSize="12px"
                  isSemitransparent={isRetrying}
                  onClick={onRetryAccess}
                  ariaLabel={t("Common:RetryAccessFor", { name: displayName })}
                  aria-busy={isRetrying}
                  dataTestId="private_member_retry_access"
                >
                  {t("Common:TryAgain")}
                </Link>
              </>
            ) : null}
          </div>
        ) : typeLabel ? (
          <div className={styles.pendingAccess}>
            <Text className={styles.userSubtitle} truncate>
              {`${typeLabel} | ${email ?? ""}`}
            </Text>
            {hasNoKey ? (
              <>
                <Text
                  as="span"
                  className={styles.userSubtitle}
                  aria-hidden="true"
                >
                  |
                </Text>
                <Text
                  as="span"
                  className={styles.userSubtitle}
                  fontWeight={600}
                  title={t("Common:NoEncryptionKeyMarkHint")}
                  dataTestId="private_member_no_key"
                >
                  {t("Common:NoKey")}
                </Text>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
      {showInviteIcon ? (
        <IconButton
          iconName={EmailPlusSvgUrl}
          size={16}
          isClickable
          onClick={onRepeatInvitation}
          title={t("Common:RepeatInvitation")}
          data-testid="member_repeat_invitation_button"
        />
      ) : null}
      {/* Role combobox — shown for all non-owner members. */}
      {selectedRole && !isOwner ? (
        <div className={styles.roleWrapper}>
          {canChangeRole ? (
            <AccessRightSelect
              modernView
              className={styles.roleCombobox}
              selectedOption={selectedRole}
              usePortalBackdrop
              onSelect={onSelectRole}
              accessOptions={roleOptions}
              noSelect={false}
              manualWidth="300px"
              directionY="both"
              size={ComboBoxSize.content}
              scaled={false}
              scaledOptions={false}
              isAside={isMobile}
              isLoading={isRoleChanging}
              isMobileView={isMobileOnly}
              shouldShowBackdrop={isMobile}
              dataTestId="private_member_role_combobox"
              ariaLabel={t("Common:RoleOfUser", {
                name: displayName,
                role: String(selectedRole.label ?? ""),
              })}
            />
          ) : (
            <TooltipContainer
              as="div"
              className={styles.roleLabel}
              title={t("Common:Role")}
            >
              {selectedRole.label}
            </TooltipContainer>
          )}
        </div>
      ) : null}
      {canRemove && !isOwner ? (
        <IconButton
          iconName={RemoveSvgUrl}
          size={16}
          isClickable={!isLoading}
          isDisabled={isLoading}
          onClick={handleRemoveClick}
          title={t("Common:RoomMembersRemoveUser")}
          dataTestId="private_member_remove_button"
        />
      ) : null}
    </div>
  );
};

export default observer(PrivateMemberUser);
