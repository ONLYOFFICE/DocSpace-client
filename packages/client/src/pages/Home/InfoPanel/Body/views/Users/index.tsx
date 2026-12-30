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

import React from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import classNames from "classnames";

import InfoPanelViewLoader from "@docspace/shared/skeletons/info-panel/body";
import { Link } from "@onlyoffice/apps-ui-kit/components/link";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import {
	ComboBox,
	ComboBoxSize,
	TOption,
} from "@onlyoffice/apps-ui-kit/components/combobox";
import { TContextMenuValueTypeOnClick } from "@onlyoffice/apps-ui-kit/components/context-menu";
import { getUserTypeTranslation } from "@docspace/shared/utils/common";
import { CurrentQuotasStore } from "@docspace/shared/store/CurrentQuotaStore";
import { SettingsStore } from "@docspace/shared/store/SettingsStore";
import { EmployeeStatus } from "@docspace/shared/enums";
import { Nullable } from "@docspace/shared/types";
import { UserStore } from "@docspace/shared/store/UserStore";

import SpaceQuota from "SRC_DIR/components/SpaceQuota";
import AILimit from "SRC_DIR/components/AILimit";
import { getUserStatus } from "SRC_DIR/helpers/people-helpers";
import {
	getContactsUrl,
	USER_TYPE_DROPDOWN_WIDTH,
	TPeopleListItem,
} from "SRC_DIR/helpers/contacts";
import { toCurrentPerson } from "SRC_DIR/helpers/plugins/react/utils";
import ContactsConextOptionsStore from "SRC_DIR/store/contacts/ContactsContextOptionsStore";
import UsersStore from "SRC_DIR/store/contacts/UsersStore";
import AccessRightsStore from "SRC_DIR/store/AccessRightsStore";

import SeveralItems from "../../sub-components/SeveralItems";
import NoItem from "../../sub-components/NoItem";
import ContactPluginWidgets from "../../sub-components/PluginWidgets/ContactPluginWidgets";

import ItemTitle from "./ItemTitle";

import styles from "./Users.module.scss";

type UsersProps = {
	canChangeUserType?: AccessRightsStore["canChangeUserType"];

	setUsersSelection?: UsersStore["setSelection"];
	setUsersBufferSelection?: UsersStore["setBufferSelection"];

	getUsersChangeTypeOptions?: ContactsConextOptionsStore["getUsersChangeTypeOptions"];
	getUserContextOptions?: ContactsConextOptionsStore["getUserContextOptions"];

	showStorageInfo?: CurrentQuotasStore["showStorageInfo"];
	showAISpendingInfo?: UsersStore["showAISpendingInfo"];

	standalone?: SettingsStore["standalone"];

	userSelection?: TPeopleListItem[] | Nullable<TPeopleListItem>;

	isGuests?: boolean;

	isMe?: UserStore["isMe"];
};

const Users = ({
	canChangeUserType,

	setUsersSelection,
	setUsersBufferSelection,

	getUsersChangeTypeOptions,
	getUserContextOptions,

	showStorageInfo,
	showAISpendingInfo,
	standalone,
	userSelection,
	isGuests,
	isMe,
}: UsersProps) => {
	const { t, ready } = useTranslation([
		"People",
		"InfoPanel",
		"Common",
		"PeopleTranslations",
		"People",
		"Settings",
		"SmartBanner",
		"DeleteProfileEverDialog",
		"Translations",
	]);

	const navigate = useNavigate();

	const [statusLabel, setStatusLabel] = React.useState("");
	const [isLoading, setIsLoading] = React.useState(false);

	const getStatusLabel = React.useCallback(() => {
		if (!userSelection || Array.isArray(userSelection)) return;

		let label = "";

		switch (userSelection.status) {
			case EmployeeStatus.Pending:
				label = t("PeopleTranslations:PendingInviteTitle");
				break;

			case EmployeeStatus.Disabled:
				label = t("PeopleTranslations:DisabledEmployeeStatus");
				break;

			case EmployeeStatus.Active:
			default:
				label = t("Common:Active");
				break;
		}

		setStatusLabel(label);
	}, [userSelection, t]);

	React.useEffect(() => {
		getStatusLabel();
	}, [userSelection, getStatusLabel]);

	const onAbort = () => {
		setIsLoading(false);
	};

	const onGroupClick = (groupId: string) => {
		const url = getContactsUrl("inside_group", groupId);
		navigate(url);
		setUsersSelection!([]);
		setUsersBufferSelection!(null);
	};

	const renderTypeData = () => {
		if (!userSelection || Array.isArray(userSelection)) return;
		const { role } = userSelection;

		const typesOptions = getUsersChangeTypeOptions!(t, userSelection);

		const typeLabel = getUserTypeTranslation(role, t);

		const selectedOption = typesOptions.find((option) => option.key === role);

		const text = (
			<Text
				title={typeLabel}
				fontSize="13px"
				fontWeight={600}
				truncate
			>
				{typeLabel}
			</Text>
		);

		const status = getUserStatus(userSelection);

		const canChange = canChangeUserType!({
			...userSelection,
			statusType: status,
		});

		if (!canChange || isGuests || !selectedOption) return text;

		const onSelect = (option: TOption) => {
			if (option.onClick)
				option.onClick(option as unknown as TContextMenuValueTypeOnClick);
		};

		const combobox = (
			<ComboBox
				id="info-account-type-select"
				className={styles.typeCombobox}
				selectedOption={selectedOption}
				onSelect={onSelect}
				options={typesOptions}
				scaled={false}
				size={ComboBoxSize.content}
				displaySelectedOption
				modernView
				fillIcon
				manualWidth={USER_TYPE_DROPDOWN_WIDTH}
				isLoading={isLoading}
			/>
		);

		return combobox;
	};

	if (
		!userSelection ||
		(Array.isArray(userSelection) && userSelection.length === 0)
	)
		return <NoItem isGuests={isGuests!} isUsers={!isGuests} />;

	if (Array.isArray(userSelection))
		return (
			<SeveralItems isUsers isGroups={false} selectedItems={userSelection} />
		);

	const typeData = renderTypeData();

	const { isVisitor, isCollaborator } = userSelection;

	const statusText =
		isVisitor || isCollaborator ? t("Common:Free") : t("Common:Paid");

	if (!ready) return <InfoPanelViewLoader view="users" />;

	return (
		<>
			<ItemTitle
				userSelection={userSelection}
				getUserContextOptions={getUserContextOptions!}
				isMe={isMe!}
			/>
			<ContactPluginWidgets contact={toCurrentPerson(userSelection)} />
			<div className={styles.userContent}>
				<div className={styles.header}>
					<Text
						title={t("Data")}
						fontSize="14px"
						fontWeight={600}
						lineHeight="16px"
					>
						{t("InfoPanel:Data")}
					</Text>
				</div>
				<div className={styles.body}>
					<Text
						className={classNames(styles.infoField, styles.firstRow)}
						title={t("Data")}
					>
						{t("Common:Account")}
					</Text>
					<Text
						className={classNames(styles.infoData, styles.firstRow)}
						fontSize="13px"
						fontWeight={600}
						title={statusLabel}
					>
						{statusLabel}
					</Text>

					<Text
						className={styles.infoField}
						title={t("Common:Type")}
					>
						{t("Common:Type")}
					</Text>
					{typeData}

					{userSelection.createdBy?.displayName ? (
						<>
							<Text
								className={styles.infoField}
								title={t("Common:Inviter")}
							>
								{t("Common:Inviter")}
							</Text>
							<Text
								fontSize="13px"
								fontWeight={600}
								title={userSelection.createdBy.displayName}
							>
								{userSelection.createdBy.displayName}
							</Text>
						</>
					) : null}

					{userSelection.status === EmployeeStatus.Active ? (
						<>
							<Text
								className={styles.infoField}
								title={t("PeopleTranslations:RegistrationDate")}
							>
								{t("PeopleTranslations:RegistrationDate")}
							</Text>
							<Text
								fontSize="13px"
								fontWeight={600}
								title={userSelection.registrationDate}
							>
								{userSelection.registrationDate}
							</Text>
						</>
					) : null}
					{!standalone ? (
						<>
							<Text
								className={styles.infoField}
								title={t("UserStatus")}
							>
								{t("UserStatus")}
							</Text>
							<Text
								fontSize="13px"
								fontWeight={600}
								title={statusLabel}
							>
								{statusText}
							</Text>
						</>
					) : null}
					{showStorageInfo && !isGuests ? (
						<>
							<Text
								className={styles.infoField}
								title={t("Common:Storage")}
							>
								{t("Common:Storage")}
							</Text>
							<SpaceQuota
								type="user"
								item={userSelection}
								className={styles.typeCombobox}
								onAbort={onAbort}
								dataTestId="info_panel_contacts_user_space_quota"
							/>
						</>
					) : null}
					{!isGuests &&
					showAISpendingInfo &&
					userSelection.aiServicesLimit ? (
						<>
							<Text
								className={styles.infoField}
								title={t("Common:AISpending")}
							>
								{t("Common:AISpending")}
							</Text>
							<AILimit
								item={userSelection}
								className={styles.typeCombobox}
								dataTestId="info_panel_contacts_user_ai_limit"
							/>
						</>
					) : null}

					{userSelection?.groups?.length && !isGuests ? (
						<>
							<Text
								className={styles.infoFieldGroups}
								title={t("Common:Group")}
							>
								{t("Common:Group")}
							</Text>

							<div className={styles.groups}>
								{userSelection.groups.map((group, index) => (
									<Link
										key={group.id}
										isHovered
										fontSize="13px"
										lineHeight="20px"
										fontWeight={600}
										title={group.name}
										onClick={() => onGroupClick(group.id)}
										isTextOverflow
										dataTestId={`info_panel_contacts_user_group_link_${index}`}
									>
										{group.name}
									</Link>
								))}
							</div>
						</>
					) : null}
				</div>
			</div>
		</>
	);
};

export default inject(
	({
		peopleStore,
		accessRightsStore,
		currentQuotaStore,
		settingsStore,
		userStore,
	}: TStore) => {
		const { usersStore, contextOptionsStore } = peopleStore;

		const { canChangeUserType } = accessRightsStore;

		const {
			setSelection: setUsersSelection,
			setBufferSelection: setUsersBufferSelection,

			selection,
			bufferSelection,
			showAISpendingInfo,
		} = usersStore!;

		const { getUsersChangeTypeOptions, getUserContextOptions } =
			contextOptionsStore!;

		const { showStorageInfo } = currentQuotaStore;
		const { standalone } = settingsStore;

		const userSelection = selection.length
			? selection.length > 1
				? selection
				: selection[0]
			: bufferSelection;

		return {
			canChangeUserType,

			setUsersSelection,
			setUsersBufferSelection,

			getUserContextOptions,
			getUsersChangeTypeOptions,

			showStorageInfo,
			showAISpendingInfo,
			standalone,

			userSelection,
			isMe: userStore!.isMe,
		};
	},
)(observer(Users));
