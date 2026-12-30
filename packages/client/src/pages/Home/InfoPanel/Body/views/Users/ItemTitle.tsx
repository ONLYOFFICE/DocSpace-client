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

import { useRef, useMemo } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import { useTheme } from "@onlyoffice/apps-ui-kit/context/ThemeContext";
import { decode } from "he";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import {
	ContextMenuButton,
	ContextMenuButtonDisplayType,
} from "@onlyoffice/apps-ui-kit/components/context-menu-button";
import {
	ContextMenu,
	ContextMenuRefType,
	HeaderType,
} from "@onlyoffice/apps-ui-kit/components";
import { Avatar, AvatarSize } from "@onlyoffice/apps-ui-kit/components/avatar";
import { Badge } from "@onlyoffice/apps-ui-kit/components/badge";
import { isMobile } from "@docspace/shared/utils";
import { getUserAvatarRoleByType } from "@docspace/shared/utils/common";
import { globalColors } from "@onlyoffice/apps-ui-kit/providers/theme/themes";
import { UserStore } from "@docspace/shared/store/UserStore";

import DefaultUserPhoto from "PUBLIC_DIR/images/default_user_photo_size_82-82.png";

import Badges from "SRC_DIR/pages/Home/Section/ContactsBody/Badges";
import ContactsConextOptionsStore from "SRC_DIR/store/contacts/ContactsContextOptionsStore";
import { TPeopleListItem } from "SRC_DIR/helpers/contacts";

import styles from "./Users.module.scss";
import { getConstName } from "@docspace/shared/constants/consts";

type ItemTitleProps = {
	userSelection: TPeopleListItem;
	getUserContextOptions: ContactsConextOptionsStore["getUserContextOptions"];
	isMe: UserStore["isMe"];
};

const ItemTitle = ({
	userSelection,
	getUserContextOptions,
	isMe,
}: ItemTitleProps) => {
	const { t } = useTranslation([
		"People",
		"PeopleTranslations",
		"InfoPanel",
		"Common",
		"Translations",
		"DeleteProfileEverDialog",
	]);

	const theme = useTheme();

	const itemTitleRef = useRef<HTMLDivElement | null>(null);
	const contextMenuRef = useRef<ContextMenuRefType>(null);

	const onClickContextMenu = (e: React.MouseEvent) => {
		if (contextMenuRef.current && !contextMenuRef.current.menuRef.current) {
			itemTitleRef.current?.click();
		}
		if (contextMenuRef.current) contextMenuRef.current.show(e);
	};

	const isPending =
		userSelection.statusType === "pending" ||
		userSelection.statusType === "disabled";

	const getData = () => {
		const newOptions = userSelection.options?.filter(
			(option) => option !== "details",
		);
		return getUserContextOptions(
			t,
			newOptions || [],
			userSelection,
		) as unknown as ContextMenuModel[];
	};

	const contextOptions = getData();

	const userAvatar = userSelection.hasAvatar
		? userSelection.avatarMax
		: DefaultUserPhoto;
	const isSSO = userSelection.isSSO || false;
	const isLDAP = userSelection.isLDAP || false;
	const displayName = userSelection.displayName
		? decode(userSelection.displayName).trim()
		: "";

	const role = getUserAvatarRoleByType(userSelection.role);

	const contextMenuHeader = useMemo((): HeaderType | undefined => {
		if (!userSelection) return undefined;

		return {
			title: displayName || userSelection.email || "",
			avatar: userAvatar || DefaultUserPhoto,
			logo: "",
			icon: "",
		};
	}, [userSelection, displayName, userAvatar]);

	return (
		<div className={styles.userTitle} ref={itemTitleRef}>
			<Avatar
				className={styles.avatar}
				role={role}
				size={AvatarSize.big}
				source={userAvatar}
				noClick
				dataTestId="info_panel_contacts_user_avatar"
			/>
			<div className={styles.infoText}>
				<div className={styles.infoWrapper}>
					<Text
						className={styles.infoTextName}
						title={displayName}
						truncate
						fontSize="16px"
						fontWeight={700}
						lineHeight="22px"
					>
						{isPending || !displayName ? userSelection.email : displayName}
					</Text>
					{isMe?.(userSelection.id) ? (
						<Text
							className={styles.isMeLabel}
							fontWeight={700}
							fontSize="16px"
							lineHeight="22px"
						>
							({t("Common:MeLabel")})
						</Text>
					) : null}
					{isPending ? (
						<Badges withoutPaid statusType={userSelection.statusType} />
					) : null}
				</div>
				{!isPending && displayName ? (
					<Text
						className={styles.infoTextEmail}
						title={userSelection.email}
						fontSize="13px"
						fontWeight={600}
						lineHeight="20px"
					>
						{userSelection.email}
					</Text>
				) : null}
				{isSSO ? (
					<div
						data-tooltip-id="system-tooltip"
						data-tooltip-content={t("PeopleTranslations:SSOAccountTooltip")}
						data-tooltip-place="bottom"
					>
						<Badge
							className={styles.ssoBadge}
							label={getConstName("SSO")}
							color={globalColors.white}
							backgroundColor={
								theme.isBase
									? globalColors.secondGreen
									: globalColors.secondGreenDark
							}
							fontSize="9px"
							fontWeight={800}
							noHover
						/>
					</div>
				) : null}

				{isLDAP ? (
					<div
						data-tooltip-id="system-tooltip"
						data-tooltip-content={t("PeopleTranslations:LDAPAccountTooltip")}
						data-tooltip-place="bottom"
					>
						<Badge
							className={styles.ldapBadge}
							label={getConstName("LDAP")}
							color={globalColors.white}
							backgroundColor={
								theme.isBase
									? globalColors.secondPurple
									: globalColors.secondPurpleDark
							}
							fontSize="9px"
							fontWeight={800}
							noHover
						/>
					</div>
				) : null}
			</div>

			<ContextMenu
				ref={contextMenuRef}
				model={contextOptions || []}
				getContextModel={getData}
				withBackdrop
				baseZIndex={310}
				headerOnlyMobile
				ignoreChangeView={isMobile()}
				header={contextMenuHeader}
			/>
			{contextOptions.length ? (
				<ContextMenuButton
					id="info-accounts-options"
					className={styles.contextButton}
					onClick={onClickContextMenu}
					getData={getData}
					displayType={ContextMenuButtonDisplayType.toggle}
				/>
			) : null}
		</div>
	);
};

export default observer(ItemTitle);
