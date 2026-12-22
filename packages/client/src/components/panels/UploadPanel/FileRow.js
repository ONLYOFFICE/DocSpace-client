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

import React, { Component } from "react";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { Link } from "@onlyoffice/apps-ui-kit/components/link";
import { inject, observer } from "mobx-react";
import { withTranslation } from "react-i18next";
import { HelpButton } from "@onlyoffice/apps-ui-kit/components/help-button";
import InfoReactSvgUrl from "PUBLIC_DIR/images/info.react.svg?url";

import { ProgressBar } from "@onlyoffice/apps-ui-kit/components/progress-bar";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";

import CloseSvgUrl from "PUBLIC_DIR/images/icons/16/cross.react.svg?url";

import {
	StyledFileRow,
	FileActions,
} from "SRC_DIR/components/PanelComponents";

import { getUploadFileName } from "./uploadFileName";

class FileRow extends Component {
	constructor(props) {
		super(props);

		this.state = {
			showFinalProgress: false,
		};
		this.lastPercentRef = React.createRef();
		this.lastPercentRef.current = props.item.percent;
		this.progressTimeout = null;
	}

	componentDidUpdate() {
		const { item } = this.props;
		const lastPercent = this.lastPercentRef.current;

		if (item.percent === 100 && lastPercent !== 100) {
			this.setState({ showFinalProgress: true });

			this.progressTimeout = setTimeout(() => {
				this.setState({ showFinalProgress: false });
			}, 200);
		}

		this.lastPercentRef.current = item.percent;
	}

	componentWillUnmount() {
		if (this.progressTimeout) {
			clearTimeout(this.progressTimeout);
		}
	}

	onCancelCurrentUpload = (e) => {
		// console.log("cancel upload ", e);
		const { id, action, fileId } = e.currentTarget.dataset;
		const { t, cancelCurrentUpload, cancelCurrentFileConversion } = this.props;

		return action === "convert"
			? cancelCurrentFileConversion(fileId)
			: cancelCurrentUpload(id, t);
	};

	onMediaClick = (id) => {
		const {
			setMediaViewerData,
			setUploadPanelVisible,

			isMediaActive,
			setCurrentItem,
			item,
		} = this.props;
		if (!isMediaActive) setCurrentItem(item);

		const data = { visible: true, id };
		setMediaViewerData(data);
		setUploadPanelVisible(false);
	};

	render() {
		const {
			t,
			item,
			fileIcon,
			isMedia,
			ext,
			name,
			isMediaActive,
			downloadInCurrentTab,
			isPlugin,
			onPluginClick,
		} = this.props;

		const fileExtension = ext ? (
			<Text as="span" fontWeight="600" className="file-exst">
				{ext}
			</Text>
		) : null;

		const onMediaClick = () => this.onMediaClick(item.fileId);

		const onFileClick = (url) => {
			if (!url) return;
			window.open(url, downloadInCurrentTab ? "_self" : "_blank");
		};
		return (
			<StyledFileRow
				className="download-row"
				key={item.uniqueId}
				checkbox={false}
				element={<img src={fileIcon} alt="" />}
				isMediaActive={isMediaActive}
				withoutBorder
			>
				<>
					{item.fileId ? (
						isMedia || (isPlugin && onPluginClick) ? (
							<Link
								className="upload-panel_file-row-link upload-panel-file-error_text"
								fontWeight="600"
								truncate
								onClick={isMedia ? onMediaClick : onPluginClick}
							>
								{name}
								{fileExtension}
							</Link>
						) : (
							<div className="upload-panel_file-name">
								<Link
									className="upload-panel-file-error_text"
									onClick={() =>
										onFileClick(item.fileInfo ? item.fileInfo.webUrl : "")
									}
									fontWeight="600"
									truncate
									// href={item.fileInfo ? item.fileInfo.webUrl : ""}
									// target={downloadInCurrentTab ? "_self" : "_blank"}
								>
									{name}
									{fileExtension}
								</Link>
								{item.skippedMembers?.length ? (
									<HelpButton
										className="upload-panel_not-shared"
										size={12}
										tooltipContent={t("Common:EncryptedUploadNotSharedWith", {
											names: item.skippedMembers
												.map((m) => m.displayName || m.userId)
												.join(", "),
										})}
									/>
								) : null}
							</div>
						)
					) : (
						<div className="upload-panel_file-name">
							<Text
								fontWeight="600"
								truncate
								className="upload-panel-file-error_text"
							>
								{name}
								{fileExtension}
							</Text>
						</div>
					)}

					{item.fileId && !this.state.showFinalProgress ? (
						<FileActions item={item} />
					) : (
						<>
							<div className="actions-wrapper">
								{item.percent >= 0 ? (
									<Text className="upload-panel_percent-text">
										{Math.trunc(item.percent)}&#37;
									</Text>
								) : null}
								<IconButton
									data-id={item.uniqueId}
									data-action={item.action}
									data-file-id={item.fileId}
									iconName={CloseSvgUrl}
									size={16}
									className="upload-panel_close-button"
									onClick={this.onCancelCurrentUpload}
								/>
							</div>
							{item.action !== "convert" ? (
								<div className="password-input">
									<ProgressBar
										style={{ width: "100%" }}
										percent={item.percent}
									/>
								</div>
							) : null}
						</>
					)}
				</>
			</StyledFileRow>
		);
	}
}
export default inject(
	(
		{
			filesSettingsStore,
			uploadDataStore,
			mediaViewerDataStore,
			settingsStore,
			pluginStore,
		},
		{ item },
	) => {
		const { name, ext } = getUploadFileName(item);

		const { fileItemsList } = pluginStore;
		const { enablePlugins, currentDeviceType } = settingsStore;

		let isPlugin = false;
		let onPluginClick = null;

		if (fileItemsList && enablePlugins) {
			let currPluginItem = null;

			fileItemsList.forEach((i) => {
				if (i.key === item?.fileInfo?.fileExst) currPluginItem = i.value;
			});

			if (currPluginItem) {
				const correctDevice = currPluginItem.devices
					? currPluginItem.devices.includes(currentDeviceType)
					: true;
				if (correctDevice) {
					isPlugin = true;
					onPluginClick = () =>
						currPluginItem.onClick({ ...item, ...item.fileInfo });
				}
			}
		}

		const { canViewedDocs, getIconSrc, isArchive, openOnNewPage } =
			filesSettingsStore;
		const {
			cancelCurrentUpload,
			cancelCurrentFileConversion,
			setUploadPanelVisible,
		} = uploadDataStore;
		const { playlist, setMediaViewerData, setCurrentItem } =
			mediaViewerDataStore;

		const isMedia =
			item.fileInfo?.viewAccessibility?.ImageView ||
			item.fileInfo?.viewAccessibility?.MediaView;

		const isMediaActive =
			playlist.findIndex((el) => el.fileId === item.fileId) !== -1;

		const fileIcon = getIconSrc(ext, 32);

		const downloadInCurrentTab =
			!openOnNewPage || isArchive(ext) || !canViewedDocs(ext);

		return {
			isMedia: !!isMedia,
			fileIcon,
			ext,
			name,
			isMediaActive,
			downloadInCurrentTab,

			cancelCurrentUpload,
			cancelCurrentFileConversion,
			setMediaViewerData,
			setUploadPanelVisible,

			setCurrentItem,

			isPlugin,
			onPluginClick,
		};
	},
)(withTranslation("UploadPanel")(observer(FileRow)));
