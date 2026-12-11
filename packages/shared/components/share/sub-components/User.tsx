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

import { decode } from "he";
import { useEffect, useId, useRef, useState } from "react";
import classNames from "classnames";
import { useTranslation } from "react-i18next";
import { isMobileOnly, isMobile } from "react-device-detect";

import AtReactSvgUrl from "PUBLIC_DIR/images/@.react.svg?url";
import EmailPlusReactSvgUrl from "PUBLIC_DIR/images/e-mail+.react.svg?url";
import EveryoneIconUrl from "PUBLIC_DIR/images/icons/16/departments.react.svg?url";

import DefaultUserPhotoUrl from "PUBLIC_DIR/images/default_user_photo_size_82-82.png";

import { getUserType, getUserTypeTranslation } from "../../../utils/common";
import { TUser } from "../../../api/people/types";
import { isNextImage } from "../../../utils/typeGuards";
import type { StaticImageData } from "../../../types";
import { createLoader } from "../../../utils/createLoader";

import {
	Avatar,
	AvatarRole,
	AvatarSize,
} from "@onlyoffice/apps-ui-kit/components/avatar";
import {
	ComboBoxSize,
	type TOption,
} from "@onlyoffice/apps-ui-kit/components/combobox";
import { AccessRightSelect } from "@onlyoffice/apps-ui-kit/components/access-right-select";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import { Link, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import { TooltipContainer } from "@onlyoffice/apps-ui-kit/components/tooltip";

import styles from "../Share.module.scss";
import type { UserProps } from "../Share.types";

export const User = ({
	user,
	currentUser,

	showInviteIcon,
	onRepeatInvitation,

	onClickGroup,

	options,
	hideCombobox,
	selectedOption,
	onSelectOption,

	isAccessPending,
	onRetryAccess,
	hasNoKey,
}: UserProps) => {
	const id = useId();
	const { t } = useTranslation(["Common"]);

	const [isLoading, setIsLoading] = useState(false);
	const [isRetrying, setIsRetrying] = useState(false);

	const handleSelectOption = async (option: TOption) => {
		if (!onSelectOption) return;

		const { endLoader, startLoader } = createLoader();

		startLoader(() => {
			setIsLoading(true);
		});

		onSelectOption(option).finally(() => {
			endLoader(() => {
				setIsLoading(false);
			});
		});
	};

	const rowRef = useRef<HTMLDivElement>(null);
	const retriedRef = useRef(false);

	const handleRetryAccess = () => {
		if (!onRetryAccess || isRetrying) return;

		setIsRetrying(true);
		retriedRef.current = true;
		onRetryAccess().finally(() => {
			setIsRetrying(false);
		});
	};

	// A retry that succeeds takes its button away: the row keeps the focus.
	useEffect(() => {
		if (isAccessPending || !retriedRef.current) return;
		retriedRef.current = false;
		rowRef.current?.focus();
	}, [isAccessPending]);

	const memberName = decode(
		("displayName" in user ? user.displayName : undefined) ||
			("name" in user ? user.name : undefined) ||
			("email" in user ? user.email : undefined) ||
			"",
	);

	if (
		"displayName" in user &&
		!user.displayName &&
		"name" in user &&
		!user.name &&
		"email" in user &&
		!user.email
	)
		return null;

	const isExpect = user.isExpect;
	const isSystem = "isSystem" in user && user.isSystem;
	const canChangeUserRole = "canEditAccess" in user && user.canEditAccess;

	const type = getUserType(user as unknown as TUser);
	const typeLabel = getUserTypeTranslation(type, t);

	const userPhotoUrl = isNextImage(DefaultUserPhotoUrl)
		? (DefaultUserPhotoUrl as StaticImageData).src
		: DefaultUserPhotoUrl;

	const userAvatar =
		"hasAvatar" in user && user.hasAvatar
			? user.avatar
			: "isGroup" in user && user.isGroup
				? ""
				: userPhotoUrl;

	const withTooltip = "isOwner" in user && (user.isOwner || user.isAdmin);

	const uniqueTooltipId = `userTooltip_${id}`;

	const tooltipContent = `${
		"isOwner" in user && user.isOwner
			? t("Common:PortalOwner")
			: t("Common:PortalAdmin")
	}. ${t("Common:HasFullAccess")}`;

	const itemAvatar = isSystem
		? EveryoneIconUrl
		: isExpect
			? AtReactSvgUrl
			: userAvatar || "";

	if ("isTitle" in user && user.isTitle) {
		return (
			<div
				className={classNames(styles.userTypeHeader, {
					[styles.isExpect]: isExpect,
				})}
				data-testid="info_panel_members_user_type_header"
			>
				<Text className="title">
					{"displayName" in user ? user.displayName : ""}
				</Text>

				{showInviteIcon ? (
					<IconButton
						className="icon"
						title={t("Common:RepeatInvitation")}
						iconName={EmailPlusReactSvgUrl}
						isFill
						onClick={onRepeatInvitation}
						size={16}
						data-testid="info_panel_members_repeat_invitation_button"
					/>
				) : null}
			</div>
		);
	}

	return (
		<div
			className={classNames(styles.user, {
				[styles.isExpect]: isExpect,
				[styles.isSystem]: isSystem,
			})}
			key={user.id}
			data-testid="info_panel_members_user"
			ref={rowRef}
			tabIndex={-1}
		>
			<Avatar
				role={type as unknown as AvatarRole}
				className="avatar"
				size={AvatarSize.min}
				source={itemAvatar}
				userName={
					isExpect ? "" : "displayName" in user ? user.displayName : user.name
				}
				withTooltip={withTooltip}
				tooltipContent={tooltipContent}
				hideRoleIcon={!withTooltip}
				isGroup={"isGroup" in user ? user.isGroup : false}
				dataTestId="info_panel_members_user_avatar"
			/>
			<div className="user_body-wrapper">
				<div className="name-wrapper">
					{"isGroup" in user && user.isGroup ? (
						<Link
							className="name"
							type={LinkType.action}
							onClick={() => onClickGroup?.(user)}
							title={decode(user.name)}
							noHover={isSystem}
							dataTestId="info_panel_members_user_group_link"
						>
							{decode(user.name)}
						</Link>
					) : (
						<Text className="name" data-tooltip-id={uniqueTooltipId}>
							{"displayName" in user && user.displayName
								? decode(user.displayName)
								: null}
						</Text>
					)}

					{currentUser?.id === user.id ? (
						<div className="me-label">&nbsp;{`(${t("Common:MeLabel")})`}</div>
					) : null}
				</div>
				{!("isGroup" in user && user.isGroup) ? (
					<div
						className="role-email"
						style={{ display: "flex", columnGap: "4px" }}
						data-testid={
							isAccessPending
								? "info_panel_members_user_access_pending"
								: undefined
						}
					>
						<Text
							className="label"
							fontWeight={400}
							fontSize="12px"
							truncate
							color="var(--info-panel-members-subtitle-color)"
							dir="auto"
						>
							{isAccessPending
								? t("Common:EncryptedAccessPending")
								: `${typeLabel} | ${(user as TUser).email}`}
						</Text>
						{/* Spec: private-rooms/room-membership, "A member without a key is marked in the members list" */}
						{hasNoKey && !isAccessPending ? (
							<>
								<Text
									as="span"
									className="label"
									fontWeight={400}
									fontSize="12px"
									color="var(--info-panel-members-subtitle-color)"
									aria-hidden="true"
								>
									|
								</Text>
								<Text
									as="span"
									className="label"
									fontWeight={600}
									fontSize="12px"
									color="var(--info-panel-members-subtitle-color)"
									title={t("Common:NoEncryptionKeyMarkHint")}
									dataTestId="info_panel_members_user_no_key"
								>
									{t("Common:NoKey")}
								</Text>
							</>
						) : null}
						{isAccessPending && onRetryAccess ? (
							<>
								<Text
									as="span"
									className="label"
									fontWeight={400}
									fontSize="12px"
									color="var(--info-panel-members-subtitle-color)"
									aria-hidden="true"
								>
									|
								</Text>
								<Link
									type={LinkType.action}
									fontSize="12px"
									isSemitransparent={isRetrying}
									onClick={handleRetryAccess}
									ariaLabel={t("Common:RetryAccessFor", { name: memberName })}
									aria-busy={isRetrying}
									dataTestId="info_panel_members_user_retry_access"
								>
									{t("Common:TryAgain")}
								</Link>
							</>
						) : null}
					</div>
				) : null}
			</div>

			{selectedOption && options && !hideCombobox ? (
				<div className="role-wrapper">
					{canChangeUserRole ? (
						<AccessRightSelect
							modernView
							className="role-combobox"
							selectedOption={selectedOption}
							usePortalBackdrop
							onSelect={handleSelectOption}
							accessOptions={options}
							noSelect={false}
							manualWidth="300px"
							directionY="both"
							size={ComboBoxSize.content}
							scaled={false}
							scaledOptions={false}
							isAside={isMobile}
							isLoading={isLoading}
							isMobileView={isMobileOnly}
							// fixedDirection={isMobile}
							shouldShowBackdrop={isMobile}
							dataTestId="info_panel_members_user_role_combobox"
							ariaLabel={t("Common:RoleOfUser", {
								name: memberName,
								role: selectedOption.label,
							})}
						/>
					) : (
						<TooltipContainer
							as="div"
							className="disabled-role-combobox"
							title={t("Common:Role")}
						>
							{selectedOption.label}
						</TooltipContainer>
					)}
				</div>
			) : null}
		</div>
	);
};
