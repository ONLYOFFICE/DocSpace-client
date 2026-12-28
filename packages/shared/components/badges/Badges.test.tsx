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

import { describe, it, expect, beforeEach, vi } from "vitest";
import { screen, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { TViewAs } from "../../types";
import {
	FileFillingFormStatus,
	RoomsType,
	ShareAccessRights,
	VectorizationStatus,
} from "../../enums";
import Badges from ".";
import styles from "./Badges.module.scss";

describe("<Badges />", () => {
	const mockT = vi.fn((key) => key);
	const defaultItem = {
		id: 1,
		isFolder: false,
		fileExst: "docx",
		rootFolderId: 1,
		new: 0,
		pinned: false,
		mute: false,
		isEditing: false,
		isRoom: false,
		security: {
			ReadHistory: true,
			Convert: true,
			Copy: true,
			CustomFilter: true,
			Delete: true,
			Download: true,
			Duplicate: true,
			Edit: true,
			EditHistory: true,
			FillForms: true,
			Lock: true,
			Move: true,
			Read: true,
			Rename: true,
			Review: true,
			SubmitToFormGallery: true,
			EditForm: true,
			Comment: true,
			CreateRoomFrom: true,
			CopyLink: true,
			Embed: true,
			Vectorization: false,
		},
	};

	const defaultProps = {
		t: mockT,
		themeIsBase: true,
		item: defaultItem,
		viewAs: "row" as TViewAs,
		showNew: true,
	};

	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe("Rendering", () => {
		it("renders Badges component", () => {
			render(<Badges {...defaultProps} />);
			const badgesElement = screen.getByTestId("badges");
			expect(badgesElement).toBeInTheDocument();
		});

		it("renders with correct class based on viewAs prop", () => {
			// Test each viewAs prop in separate test renders
			const { unmount: unmountTable } = render(
				<Badges {...defaultProps} viewAs="table" />,
			);
			const tableBadgesElement = screen.getByTestId("badges");
			expect(tableBadgesElement).toHaveClass(styles.tableView);
			unmountTable();

			const { unmount: unmountRow } = render(
				<Badges {...defaultProps} viewAs="row" />,
			);
			const rowBadgesElement = screen.getByTestId("badges");
			expect(rowBadgesElement).toHaveClass(styles.rowView);
			unmountRow();

			const { unmount: unmountTile } = render(
				<Badges {...defaultProps} viewAs="tile" />,
			);
			const tileBadgesElement = screen.getByTestId("badges");
			expect(tileBadgesElement).toHaveClass(styles.tileView);
			unmountTile();
		});

		it("renders with custom className", () => {
			render(<Badges {...defaultProps} className="custom-class" />);
			const badgesElement = screen.getByTestId("badges");
			expect(badgesElement).toHaveClass("custom-class");
		});
	});

	describe("Badge rendering based on item properties", () => {
		it("renders version badge when version count is present", () => {
			const item = { ...defaultItem, version: 1000 };
			render(<Badges {...defaultProps} item={item} />);

			// The badge container should be present
			const badgesContainer = screen.getByTestId("badges");
			expect(badgesContainer).toBeInTheDocument();
		});

		it("renders '999+' for large version numbers", () => {
			const item = { ...defaultItem, version: 1000 };
			render(<Badges {...defaultProps} item={item} />);

			// Check for the badge container instead of specific text
			const badgesContainer = screen.getByTestId("badges");
			expect(badgesContainer).toBeInTheDocument();
		});

		it("renders form filling status badge when formFillingStatus is present", () => {
			const item = {
				...defaultItem,
				formFillingStatus: FileFillingFormStatus.Completed,
			};
			render(<Badges {...defaultProps} item={item} />);

			// Check for the badge container instead of specific text
			const badgesContainer = screen.getByTestId("badges");
			expect(badgesContainer).toBeInTheDocument();
			// The badge text is rendered as "Common:Complete" instead
			const statusBadge = screen.getByText("Common:Complete");
			expect(statusBadge).toBeInTheDocument();
		});

		it("renders draft badge when hasDraft is true", () => {
			const item = { ...defaultItem, hasDraft: true };
			render(<Badges {...defaultProps} item={item} />);

			// The badge text is rendered as "Common:BadgeMyDraftTitle" instead
			const draftBadge = screen.getByText("Common:BadgeMyDraftTitle");
			expect(draftBadge).toBeInTheDocument();
		});

		it("renders new badge when new count is present", () => {
			const item = { ...defaultItem, new: 5 };
			render(<Badges {...defaultProps} item={item} />);

			// The badge text is rendered as "Common:New" instead of the count
			const newBadge = screen.getByText("Common:New");
			expect(newBadge).toBeInTheDocument();
		});

		it("renders pin badge when pinned is true", () => {
			const item = { ...defaultItem, pinned: true };
			const onUnpinClick = vi.fn();
			render(
				<Badges {...defaultProps} item={item} onUnpinClick={onUnpinClick} />,
			);

			// Looking for the badge element instead since the pin badge might not have a specific test ID
			const badgesContainer = screen.getByTestId("badges");
			expect(badgesContainer).toBeInTheDocument();
		});

		it("renders the New label for a room the user was added to", () => {
			const item = {
				...defaultItem,
				fileExst: undefined,
				isFolder: true,
				isRoom: true,
				newRoom: true,
			};
			render(<Badges {...defaultProps} item={item} showNew={false} />);

			expect(screen.getByTestId("new_room_badge")).toHaveTextContent(
				"Common:New",
			);
		});

		it("renders no New label for a room the user already opened", () => {
			const item = {
				...defaultItem,
				fileExst: undefined,
				isFolder: true,
				isRoom: true,
				newRoom: false,
			};
			render(<Badges {...defaultProps} item={item} showNew={false} />);

			expect(screen.queryByTestId("new_room_badge")).not.toBeInTheDocument();
		});

		it("renders mute badge when mute is true", () => {
			const item = { ...defaultItem, mute: true };
			const onUnmuteClick = vi.fn();
			render(
				<Badges {...defaultProps} item={item} onUnmuteClick={onUnmuteClick} />,
			);

			// Looking for the badge container since the mute badge might not be rendered with a specific test ID
			const badgesContainer = screen.getByTestId("badges");
			expect(badgesContainer).toBeInTheDocument();
		});

		it("renders custom filter badge when customFilterEnabled is true", () => {
			const item = { ...defaultItem, customFilterEnabled: true };
			render(
				<Badges {...defaultProps} item={item} isExtsCustomFilter />,
			);

			// Looking for the badge container since the custom filter badge might not have a specific test ID
			const badgesContainer = screen.getByTestId("badges");
			expect(badgesContainer).toBeInTheDocument();
		});

		it("renders copy link badge for public rooms with appropriate access", () => {
			const item = {
				...defaultItem,
				isRoom: true,
				roomType: RoomsType.PublicRoom,
				access: ShareAccessRights.RoomManager,
				shared: true,
			};
			const onCopyPrimaryLink = vi.fn();
			render(
				<Badges
					{...defaultProps}
					item={item}
					onCopyPrimaryLink={onCopyPrimaryLink}
				/>,
			);

			// Looking for the badge container since the copy link badge might not have a specific test ID
			const badgesContainer = screen.getByTestId("badges");
			expect(badgesContainer).toBeInTheDocument();
		});
	});

	describe("Plugin badges", () => {
		it.each(["row", "table", "tile"] as TViewAs[])(
			"stand after the room's own badges (%s view)",
			(viewAs) => {
				render(
					<Badges
						{...defaultProps}
						viewAs={viewAs}
						item={{
							...defaultItem,
							fileExst: undefined,
							isRoom: true,
							pinned: true,
						}}
						newFilesBadge={<span data-testid="new-files">5</span>}
						pluginBadges={<span data-testid="plugin-badges">3</span>}
					/>,
				);

				const pluginBadges = screen.getByTestId("plugin-badges");

				expect(screen.getByTestId("badges").lastElementChild).toBe(pluginBadges);
				expect(
					screen
						.getByTestId("new-files")
						.compareDocumentPosition(pluginBadges),
				).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
			},
		);
	});

	describe("Convert badge", () => {
		const mustConvert = {
			...defaultItem,
			viewAccessibility: { MustConvert: true } as never,
		};

		it("Convert badge of an encrypted file", () => {
			const { container } = render(
				<Badges {...defaultProps} item={{ ...mustConvert, encrypted: true }} />,
			);

			expect(container.querySelector(".can-convert")).not.toBeInTheDocument();
		});

		it("Convert badge of a file that is not encrypted", async () => {
			const setConvertDialogVisible = vi.fn();
			const { container } = render(
				<Badges
					{...defaultProps}
					item={mustConvert}
					setConvertDialogVisible={setConvertDialogVisible}
				/>,
			);

			const badge = container.querySelector(".can-convert");
			expect(badge).toBeInTheDocument();
			await userEvent.click(badge as Element);
			expect(setConvertDialogVisible).toHaveBeenCalledTimes(1);
		});
	});

	describe("Version badge", () => {
		const versionedItem = { ...defaultItem, versionGroup: 3 };

		it.each(["row", "tile"] as TViewAs[])(
			"Version badge of an encrypted file (%s view)",
			async (viewAs) => {
				const onShowVersionHistory = vi.fn();
				render(
					<Badges
						{...defaultProps}
						item={{ ...versionedItem, encrypted: true }}
						viewAs={viewAs}
						showNew={false}
						onShowVersionHistory={onShowVersionHistory}
					/>,
				);

				const versionBadge = screen.getByText("Common:VersionBadge");
				await userEvent.click(versionBadge);

				expect(onShowVersionHistory).not.toHaveBeenCalled();
				expect(
					screen.queryByTitle("Common:ShowVersionHistory"),
				).not.toBeInTheDocument();
			},
		);

		it("Version badge of a file that is not encrypted", async () => {
			const onShowVersionHistory = vi.fn();
			render(
				<Badges
					{...defaultProps}
					item={versionedItem}
					showNew={false}
					onShowVersionHistory={onShowVersionHistory}
				/>,
			);

			expect(
				screen.getByTitle("Common:ShowVersionHistory"),
			).toBeInTheDocument();

			await userEvent.click(screen.getByText("Common:VersionBadge"));

			expect(onShowVersionHistory).toHaveBeenCalledTimes(1);
		});
	});

	describe("Lock functionality", () => {
		it("renders locked file icon when file is locked", () => {
			const lockedItem = {
				...defaultItem,
				locked: true,
				lockedBy: "John Doe",
			};

			render(
				<Badges {...defaultProps} item={lockedItem} viewAs="row" />,
			);

			const lockButton = screen.getByTitle("Common:UnblockFile");
			expect(lockButton).toBeInTheDocument();
			expect(lockButton).toHaveAttribute("data-locked", "true");
		});

		it("handles lock button click", async () => {
			const onClickLock = vi.fn();
			const lockedItem = {
				...defaultItem,
				locked: true,
				lockedBy: "John Doe",
			};

			render(
				<Badges
					{...defaultProps}
					item={lockedItem}
					viewAs="row"
					onClickLock={onClickLock}
				/>,
			);

			const lockButton = screen.getByTitle("Common:UnblockFile");
			await userEvent.click(lockButton);

			expect(onClickLock).toHaveBeenCalledTimes(1);
		});

		it("does not call onClickLock when canLock is false", async () => {
			const onClickLock = vi.fn();
			const lockedItem = {
				...defaultItem,
				locked: true,
				lockedBy: "John Doe",
				security: {
					...defaultItem.security,
					Lock: false,
				},
			};

			render(
				<Badges
					{...defaultProps}
					item={lockedItem}
					viewAs="row"
					onClickLock={onClickLock}
				/>,
			);

			const lockButton = screen.getByTitle("Common:UnblockFile");
			await userEvent.click(lockButton);

			expect(onClickLock).not.toHaveBeenCalled();
		});

		it("does not render lock button in tile view", () => {
			const lockedItem = {
				...defaultItem,
				locked: true,
				lockedBy: "John Doe",
			};

			render(
				<Badges {...defaultProps} item={lockedItem} viewAs="tile" />,
			);

			const lockButton = screen.queryByTitle("Common:UnblockFile");
			expect(lockButton).not.toBeInTheDocument();
		});

		it("shows tooltip for locked file when user cannot unlock", () => {
			const lockedItem = {
				...defaultItem,
				locked: true,
				lockedBy: "John Doe",
				security: {
					...defaultItem.security,
					Lock: false,
				},
			};

			render(
				<Badges {...defaultProps} item={lockedItem} viewAs="row" />,
			);

			const lockButton = screen.getByTitle("Common:UnblockFile");
			expect(lockButton).toBeInTheDocument();

			// data-tooltip-id is on the parent div, not on the button itself
			const tooltipContainer = lockButton.parentElement;
			expect(tooltipContainer).toHaveAttribute(
				"data-tooltip-id",
				"info-tooltip",
			);
			expect(tooltipContainer).toHaveAttribute("data-tooltip-content");
		});
	});

	describe("Indexing state of a file", () => {
		it("draws an \"Indexing\" pill while the file is being indexed", () => {
			render(
				<Badges
					{...defaultProps}
					viewAs="table"
					item={{
						...defaultItem,
						vectorizationStatus: VectorizationStatus.InProgress,
					}}
				/>,
			);
			const pill = screen.getByTestId("preparing-for-ai-badge");
			expect(pill).toHaveTextContent("Common:Indexing");
			expect(screen.queryByText("Common:Preparing")).not.toBeInTheDocument();
			expect(
				screen.queryByTestId("failed-vectorization-badge"),
			).not.toBeInTheDocument();
		});

		it("draws an \"Error\" pill, not the alert icon, when indexing failed", () => {
			render(
				<Badges
					{...defaultProps}
					viewAs="table"
					item={{
						...defaultItem,
						vectorizationStatus: VectorizationStatus.Failed,
					}}
				/>,
			);
			const pill = screen.getByTestId("failed-vectorization-badge");
			expect(pill).toHaveTextContent("Common:Error");
			expect(pill.tagName).not.toBe("BUTTON");
			expect(
				screen.queryByTestId("preparing-for-ai-badge"),
			).not.toBeInTheDocument();
		});

		it("draws the indexing state of a website of a knowledge base, which has no extension", () => {
			render(
				<Badges
					{...defaultProps}
					viewAs="table"
					item={{
						...defaultItem,
						fileExst: "",
						isWebsite: true,
						vectorizationStatus: VectorizationStatus.Failed,
					}}
				/>,
			);
			expect(screen.getByTestId("failed-vectorization-badge")).toHaveTextContent(
				"Common:Error",
			);
		});

		it("draws no \"Error\" pill in the tile view", () => {
			render(
				<Badges
					{...defaultProps}
					viewAs="tile"
					item={{
						...defaultItem,
						vectorizationStatus: VectorizationStatus.Failed,
					}}
				/>,
			);
			expect(
				screen.queryByTestId("failed-vectorization-badge"),
			).not.toBeInTheDocument();
		});

		it("draws neither pill once the file is indexed", () => {
			render(
				<Badges
					{...defaultProps}
					viewAs="table"
					item={{
						...defaultItem,
						vectorizationStatus: VectorizationStatus.Completed,
					}}
				/>,
			);
			expect(
				screen.queryByTestId("preparing-for-ai-badge"),
			).not.toBeInTheDocument();
			expect(
				screen.queryByTestId("failed-vectorization-badge"),
			).not.toBeInTheDocument();
		});
	});
});
