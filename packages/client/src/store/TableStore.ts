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

import { makeAutoObservable } from "mobx";
import { FolderType, RoomsType } from "@docspace/shared/enums";
import type { AuthStore } from "@docspace/shared/store/AuthStore";
import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { UserStore } from "@docspace/shared/store/UserStore";
import {
  TableVersions,
  TABLE_ROOMS_COLUMNS,
  TABLE_PEOPLE_COLUMNS,
} from "SRC_DIR/helpers/constants";
import { getContactsView } from "SRC_DIR/helpers/contacts";

import type PeopleStore from "./contacts/PeopleStore";
import type IndexingStore from "./IndexingStore";
import type SelectedFolderStore from "./SelectedFolderStore";
import type TreeFoldersStore from "./TreeFoldersStore";
import { getPersistedString } from "./utils/persistence";

/** Minimal shape of a table-header column that `getColumns` reads/writes. */
type TTableColumn = { key: string; enable: boolean };

const GUEST_ID = "guest";

const TABLE_COLUMNS = `filesTableColumns_ver-${TableVersions.Files}`;
const TABLE_GUESTS_COLUMNS = `guestsTableColumns_ver-${TableVersions.Guests}`;
const TABLE_GROUPS_COLUMNS = `groupsTableColumns_ver-${TableVersions.Groups}`;
const TABLE_INSIDE_GROUP_COLUMNS = `insideGroupTableColumns_ver-${TableVersions.InsideGroup}`;
const TABLE_TRASH_COLUMNS = `trashTableColumns_ver-${TableVersions.Trash}`;
const TABLE_RECENT_COLUMNS = `recentTableColumns_ver-${TableVersions.Recent}`;
const TABLE_FAVORITES_COLUMNS = `favoritesTableColumns_ver-${TableVersions.Favorites}`;
const TABLE_VDR_INDEXING_COLUMNS = `vdrIndexingColumns_ver-${TableVersions.Rooms}`;
const TABLE_TEMPLATES_ROOM_COLUMNS = `templatesRoomsTableColumns_ver-${TableVersions.Rooms}`;
// The lists of the AI section (AI Workspace, Skills, Knowledge) are rooms
// tables without the Type column: every row of a list is of one type. Their
// column list and sizes are kept apart from the Rooms ones, which do have
// it, so neither table resets or rewrites the other's, under their own
// version (`TableVersions.AiRooms`): bump it when these columns change, and
// what the browsers stored for the old set is no longer read.
const TABLE_AI_ROOMS_COLUMNS = `aiRoomsTableColumns_ver-${TableVersions.AiRooms}`;
// The Skill sets list: the rooms of one type by the number of their skills,
// without tags. Kept apart from the other lists of the AI section.
const TABLE_SKILL_SETS_COLUMNS = `skillSetsTableColumns_ver-${TableVersions.SkillSets}`;
const COLUMNS_SKILL_SETS_SIZE = `skillSetsColumnsSize_ver-${TableVersions.SkillSets}`;
const COLUMNS_SKILL_SETS_SIZE_INFO_PANEL = `skillSetsColumnsSizeInfoPanel_ver-${TableVersions.SkillSets}`;
// The Knowledge bases list: the rooms of one type, without type or tags.
const TABLE_KNOWLEDGE_BASES_COLUMNS = `knowledgeBasesTableColumns_ver-${TableVersions.KnowledgeBases}`;
const COLUMNS_KNOWLEDGE_BASES_SIZE = `knowledgeBasesColumnsSize_ver-${TableVersions.KnowledgeBases}`;
const COLUMNS_KNOWLEDGE_BASES_SIZE_INFO_PANEL = `knowledgeBasesColumnsSizeInfoPanel_ver-${TableVersions.KnowledgeBases}`;
// An open knowledge base lists its files by size, who added them and when.
const TABLE_KNOWLEDGE_FILES_COLUMNS = `knowledgeFilesTableColumns_ver-${TableVersions.KnowledgeFiles}`;
const COLUMNS_KNOWLEDGE_FILES_SIZE = `knowledgeFilesColumnsSize_ver-${TableVersions.KnowledgeFiles}`;
const COLUMNS_KNOWLEDGE_FILES_SIZE_INFO_PANEL = `knowledgeFilesColumnsSizeInfoPanel_ver-${TableVersions.KnowledgeFiles}`;
// An open skill set lists skills, not files: its own columns and sizes.
const TABLE_SKILLS_COLUMNS = `skillsTableColumns_ver-${TableVersions.Skills}`;
const TABLE_SHARED_WITH_ME_COLUMNS = `sharedWithMeTableColumns_ver-${TableVersions.SharedWithMe}`;
const TABLE_IN_SHARED_FOLDER_COLUMNS = `inSharedFolderTableColumns_ver-${TableVersions.InSharedFolder}`;

const COLUMNS_SIZE = `filesColumnsSize_ver-${TableVersions.Files}`;
const COLUMNS_ROOMS_SIZE = `roomsColumnsSize_ver-${TableVersions.Rooms}`;
const COLUMNS_TRASH_SIZE = `trashColumnsSize_ver-${TableVersions.Trash}`;
const COLUMNS_RECENT_SIZE = `recentColumnsSize_ver-${TableVersions.Recent}`;
const COLUMNS_FAVORITES_SIZE = `favoritesColumnsSize_ver-${TableVersions.Favorites}`;
const COLUMNS_VDR_INDEXING_SIZE = `vdrIndexingColumnsSize_ver-${TableVersions.Rooms}`;
const COLUMNS_PEOPLE_SIZE = `peopleColumnsSize_ver-${TableVersions.People}`;
const COLUMNS_GUESTS_SIZE = `guestsColumnsSize_ver-${TableVersions.Guests}`;
const COLUMNS_GROUPS_SIZE = `groupsColumnsSize_ver-${TableVersions.Groups}`;
const COLUMNS_INSIDE_GROUPS_SIZE = `insideGroupColumnsSize_ver-${TableVersions.InsideGroup}`;
const COLUMNS_TEMPLATES_ROOM_SIZE = `templatesRoomsColumnsSize_ver-${TableVersions.Rooms}`;
const COLUMNS_AI_ROOMS_SIZE = `aiRoomsColumnsSize_ver-${TableVersions.AiRooms}`;
const COLUMNS_SKILLS_SIZE = `skillsColumnsSize_ver-${TableVersions.Skills}`;
const COLUMNS_SHARED_WITH_ME_SIZE = `sharedWithMeColumnsSize_ver-${TableVersions.SharedWithMe}`;
const COLUMNS_IN_SHARED_FOLDER_SIZE = `inSharedFolderColumnsSize_ver-${TableVersions.InSharedFolder}`;

const COLUMNS_SIZE_INFO_PANEL = `filesColumnsSizeInfoPanel_ver-${TableVersions.Files}`;
const COLUMNS_ROOMS_SIZE_INFO_PANEL = `roomsColumnsSizeInfoPanel_ver-${TableVersions.Rooms}`;
const COLUMNS_TRASH_SIZE_INFO_PANEL = `trashColumnsSizeInfoPanel_ver-${TableVersions.Trash}`;
const COLUMNS_RECENT_SIZE_INFO_PANEL = `recentColumnsSizeInfoPanel_ver-${TableVersions.Recent}`;
const COLUMNS_FAVORITES_SIZE_INFO_PANEL = `favoritesColumnsSizeInfoPanel_ver-${TableVersions.Favorites}`;
const COLUMNS_VDR_INDEXING_SIZE_INFO_PANEL = `vdrIndexingColumnsSizeInfoPanel_ver-${TableVersions.Rooms}`;
const COLUMNS_PEOPLE_INFO_PANEL_SIZE = `infoPanelPeopleColumnsSize_ver-${TableVersions.People}`;
const COLUMNS_GUESTS_INFO_PANEL_SIZE = `infoPanelGuestsColumnsSize_ver-${TableVersions.Guests}`;
const COLUMNS_GROUPS_INFO_PANEL_SIZE = `infoPanelGuestsColumnsSize_ver-${TableVersions.Groups}`;
const COLUMNS_INSIDE_GROUPS_INFO_PANEL_SIZE = `infoPanelInsideGroupPeopleColumnsSize_ver-${TableVersions.InsideGroup}`;
const COLUMNS_TEMPLATES_ROOM_SIZE_INFO_PANEL = `templatesRoomsColumnsSizeInfoPanel_ver-${TableVersions.Rooms}`;
const COLUMNS_AI_ROOMS_SIZE_INFO_PANEL = `aiRoomsColumnsSizeInfoPanel_ver-${TableVersions.AiRooms}`;
const COLUMNS_SKILLS_SIZE_INFO_PANEL = `skillsColumnsSizeInfoPanel_ver-${TableVersions.Skills}`;
const COLUMNS_SHARED_WITH_ME_INFO_PANEL_SIZE = `infoPanelSharedWithMeColumnsSize_ver-${TableVersions.SharedWithMe}`;
const COLUMNS_IN_SHARED_FOLDER_INFO_PANEL_SIZE = `infoPanelInSharedColumnsSize_ver-${TableVersions.InSharedFolder}`;

class TableStore {
  authStore: AuthStore;

  treeFoldersStore: TreeFoldersStore;

  userStore: UserStore;

  settingsStore: SettingsStore;

  selectedFolderStore: SelectedFolderStore;

  peopleStore: PeopleStore;

  // `declare` (no emitted field): in the original .js `indexingStore` was not
  // declared as a class field, so it did not exist yet when
  // makeAutoObservable ran — it is created by plain assignment in the
  // constructor body and is intentionally NOT observable (unlike the
  // declared deps above).
  declare indexingStore: IndexingStore;

  roomColumnNameIsEnabled = true; // always true

  roomColumnTypeIsEnabled = false;

  roomColumnTagsIsEnabled = true;

  roomColumnOwnerIsEnabled = false;

  roomColumnActivityIsEnabled = true;

  roomQuotaColumnIsEnable = false;

  nameColumnIsEnabled = true; // always true

  authorColumnIsEnabled = false;

  locationColumnIsEnabled = true;

  erasureColumnIsEnabled = true;

  createdColumnIsEnabled = false;

  modifiedColumnIsEnabled = true;

  sizeColumnIsEnabled = true;

  typeColumnIsEnabled = false;

  locationRecentColumnIsEnabled = true;

  authorRecentColumnIsEnabled = true;

  sizeRecentColumnIsEnabled = false;

  typeRecentColumnIsEnabled = false;

  lastOpenedRecentColumnIsEnabled = true;

  authorShareWithMeColumnIsEnabled = false;

  sharedByShareWithMeColumnIsEnabled = true;

  accessLevelShareWithMeColumnIsEnabled = true;

  modifiedShareWithMeColumnIsEnabled = true;

  sizeShareWithMeColumnIsEnabled = false;

  typeShareWithMeColumnIsEnabled = false;

  locationFavoritesColumnIsEnabled = true;

  authorFavoritesColumnIsEnabled = true;

  modifiedFavoritesColumnIsEnabled = true;

  sizeFavoritesColumnIsEnabled = true;

  typeFavoritesColumnIsEnabled = false;

  authorTrashColumnIsEnabled = true;

  createdTrashColumnIsEnabled = false;

  sizeTrashColumnIsEnabled = true;

  typeTrashColumnIsEnabled = false;

  peopleGroupsColumnIsEnabled = true;

  managerGroupsColumnIsEnabled = true;

  typePeopleColumnIsEnabled = true;

  groupPeopleColumnIsEnabled = true;

  emailPeopleColumnIsEnabled = true;

  storagePeopleColumnIsEnabled = true;

  aiSpendingPeopleColumnIsEnabled = false;

  inviterGuestsColumnIsEnabled = true;

  emailGuestsColumnIsEnabled = true;

  invitedDateGuestsColumnIsEnabled = true;

  typeInsideGroupColumnIsEnabled = true;

  groupInsideGroupColumnIsEnabled = true;

  emailInsideGroupColumnIsEnabled = true;

  storageInsideGroupColumnIsEnabled = true;

  aiSpendingInsideGroupColumnIsEnabled = false;

  indexVDRColumnIsEnabled = true; // always true

  authorVDRColumnIsEnabled = true;

  modifiedVDRColumnIsEnabled = true;

  createdVDRColumnIsEnabled = false;

  sizeVDRColumnIsEnabled = true;

  typeVDRColumnIsEnabled = false;

  templatesRoomColumnTypeIsEnabled = true;

  templatesRoomColumnOwnerIsEnabled = true;

  templateRoomColumnTagsIsEnabled = true;

  templateRoomColumnActivityIsEnabled = true;

  templateRoomQuotaColumnIsEnable = false;

  /**
   * The Files store, attached after construction: its rooms filter says
   * which list of the AI section is shown.
   */
  filesStore: { roomsFilter: { type?: string | string[] | null } } | null =
    null;

  skillsSkillSetsColumnIsEnabled = true;

  usedBySkillSetsColumnIsEnabled = true;

  ownerSkillSetsColumnIsEnabled = true;

  activitySkillSetsColumnIsEnabled = true;

  // The storage (and quota) of a skill set or a knowledge base, off by
  // default as the rooms' Storage column is.
  storageSkillSetsColumnIsEnabled = false;

  usedByKnowledgeBasesColumnIsEnabled = true;

  ownerKnowledgeBasesColumnIsEnabled = true;

  activityKnowledgeBasesColumnIsEnabled = true;

  storageKnowledgeBasesColumnIsEnabled = false;

  sizeKnowledgeFileColumnIsEnabled = true;

  authorKnowledgeFileColumnIsEnabled = true;

  createdKnowledgeFileColumnIsEnabled = true;

  descriptionSkillColumnIsEnabled = true;

  modifiedSkillColumnIsEnabled = true;

  constructor(
    authStore: AuthStore,
    treeFoldersStore: TreeFoldersStore,
    userStore: UserStore,
    settingsStore: SettingsStore,
    indexingStore: IndexingStore,
    selectedFolderStore: SelectedFolderStore,
    peopleStore: PeopleStore,
  ) {
    makeAutoObservable(this, { filesStore: false });

    this.authStore = authStore;
    this.treeFoldersStore = treeFoldersStore;
    this.userStore = userStore;
    this.settingsStore = settingsStore;
    this.indexingStore = indexingStore;
    this.selectedFolderStore = selectedFolderStore;
    this.peopleStore = peopleStore;
  }

  setRoomColumnType = (enable: boolean) => {
    this.roomColumnTypeIsEnabled = enable;
  };

  setRoomColumnTags = (enable: boolean) => {
    this.roomColumnTagsIsEnabled = enable;
  };

  setTemplateRoomColumnTags = (enable: boolean) => {
    this.templateRoomColumnTagsIsEnabled = enable;
  };

  setRoomColumnOwner = (enable: boolean) => {
    this.roomColumnOwnerIsEnabled = enable;
  };

  setRoomColumnActivity = (enable: boolean) => {
    this.roomColumnActivityIsEnabled = enable;
  };

  setTemplateRoomColumnActivity = (enable: boolean) => {
    this.templateRoomColumnActivityIsEnabled = enable;
  };

  setRoomColumnQuota = (enable: boolean) => {
    this.roomQuotaColumnIsEnable = enable;
  };

  setTemplateRoomColumnQuota = (enable: boolean) => {
    this.templateRoomQuotaColumnIsEnable = enable;
  };

  setAuthorColumn = (enable: boolean) => {
    this.authorColumnIsEnabled = enable;
  };

  setLocationRecentColumn = (enable: boolean) => {
    this.locationRecentColumnIsEnabled = enable;
  };

  setAuthorRecentColumn = (enable: boolean) => {
    this.authorRecentColumnIsEnabled = enable;
  };

  setLocationFavoritesColumn = (enable: boolean) => {
    this.locationFavoritesColumnIsEnabled = enable;
  };

  setAuthorFavoritesColumn = (enable: boolean) => {
    this.authorFavoritesColumnIsEnabled = enable;
  };

  setModifiedFavoritesColumn = (enable: boolean) => {
    this.modifiedFavoritesColumnIsEnabled = enable;
  };

  setSizeFavoritesColumn = (enable: boolean) => {
    this.sizeFavoritesColumnIsEnabled = enable;
  };

  setTypeFavoritesColumn = (enable: boolean) => {
    this.typeFavoritesColumnIsEnabled = enable;
  };

  setAuthorVDRColumn = (enable: boolean) => {
    this.authorVDRColumnIsEnabled = enable;
  };

  setOwnerTemplatesColumn = (enable: boolean) => {
    this.templatesRoomColumnOwnerIsEnabled = enable;
  };

  setCreatedColumn = (enable: boolean) => {
    this.createdColumnIsEnabled = enable;
  };

  setCreatedVDRColumn = (enable: boolean) => {
    this.createdVDRColumnIsEnabled = enable;
  };

  setModifiedColumn = (enable: boolean) => {
    this.modifiedColumnIsEnabled = enable;
  };

  setModifiedVDRColumn = (enable: boolean) => {
    this.modifiedVDRColumnIsEnabled = enable;
  };

  setLocationColumn = (enable: boolean) => {
    this.locationColumnIsEnabled = enable;
  };

  setErasureColumn = (enable: boolean) => {
    this.erasureColumnIsEnabled = enable;
  };

  setSizeColumn = (enable: boolean) => {
    this.sizeColumnIsEnabled = enable;
  };

  setSizeRecentColumn = (enable: boolean) => {
    this.sizeRecentColumnIsEnabled = enable;
  };

  setSizeVDRColumn = (enable: boolean) => {
    this.sizeVDRColumnIsEnabled = enable;
  };

  setTypeColumn = (enable: boolean) => {
    this.typeColumnIsEnabled = enable;
  };

  setTypeRecentColumn = (enable: boolean) => {
    this.typeRecentColumnIsEnabled = enable;
  };

  setTypeVDRColumn = (enable: boolean) => {
    this.typeVDRColumnIsEnabled = enable;
  };

  setTypeTemplatesColumn = (enable: boolean) => {
    this.templatesRoomColumnTypeIsEnabled = enable;
  };

  setAuthorTrashColumn = (enable: boolean) =>
    (this.authorTrashColumnIsEnabled = enable);

  setCreatedTrashColumn = (enable: boolean) =>
    (this.createdTrashColumnIsEnabled = enable);

  setSizeTrashColumn = (enable: boolean) =>
    (this.sizeTrashColumnIsEnabled = enable);

  setTypeTrashColumn = (enable: boolean) =>
    (this.typeTrashColumnIsEnabled = enable);

  setAuthorShareWithMeColumn = (enable: boolean) =>
    (this.authorShareWithMeColumnIsEnabled = enable);

  setAccessLevelShareWithMeColumn = (enable: boolean) => {
    this.accessLevelShareWithMeColumnIsEnabled = enable;
  };

  setSharedByShareWithMeColumn = (enable: boolean) => {
    this.sharedByShareWithMeColumnIsEnabled = enable;
  };

  setModifiedShareWithMeColumn = (enable: boolean) =>
    (this.modifiedShareWithMeColumnIsEnabled = enable);

  setSizeShareWithMeColumn = (enable: boolean) =>
    (this.sizeShareWithMeColumnIsEnabled = enable);

  setTypeShareWithMeColumn = (enable: boolean) =>
    (this.typeShareWithMeColumnIsEnabled = enable);

  setLastOpenedRecentColumn = (enable: boolean) =>
    (this.lastOpenedRecentColumnIsEnabled = enable);

  setGroupsColumnPeople = (enable: boolean) =>
    (this.peopleGroupsColumnIsEnabled = enable);

  setGroupsColumnManager = (enable: boolean) =>
    (this.managerGroupsColumnIsEnabled = enable);

  setPeopleColumnType = (enable: boolean) =>
    (this.typePeopleColumnIsEnabled = enable);

  setPeopleColumnEmail = (enable: boolean) =>
    (this.emailPeopleColumnIsEnabled = enable);

  setPeopleColumnGroup = (enable: boolean) =>
    (this.groupPeopleColumnIsEnabled = enable);

  setPeopleColumnStorage = (enable: boolean) =>
    (this.storagePeopleColumnIsEnabled = enable);

  setPeopleColumnAiSpending = (enable: boolean) =>
    (this.aiSpendingPeopleColumnIsEnabled = enable);

  setGuestsColumnInviter = (enable: boolean) =>
    (this.inviterGuestsColumnIsEnabled = enable);

  setGuestsColumnEmail = (enable: boolean) =>
    (this.emailGuestsColumnIsEnabled = enable);

  setGuestsColumnInvitedDate = (enable: boolean) =>
    (this.invitedDateGuestsColumnIsEnabled = enable);

  setInsideGroupColumnType = (enable: boolean) =>
    (this.typeInsideGroupColumnIsEnabled = enable);

  setInsideGroupColumnEmail = (enable: boolean) =>
    (this.emailInsideGroupColumnIsEnabled = enable);

  setInsideGroupColumnGroup = (enable: boolean) =>
    (this.groupInsideGroupColumnIsEnabled = enable);

  setInsideGroupColumnStorage = (enable: boolean) =>
    (this.storageInsideGroupColumnIsEnabled = enable);

  setInsideGroupColumnAiSpending = (enable: boolean) =>
    (this.aiSpendingInsideGroupColumnIsEnabled = enable);

  /** An open skill set: the table lists its skills by name, description and date. */
  get isSkillSet() {
    const { roomType, parentRoomType } = this.selectedFolderStore;
    return (
      !this.treeFoldersStore.isAiSectionFolder &&
      (roomType === RoomsType.InstructionsRoom ||
        parentRoomType === FolderType.InstructionsRoom)
    );
  }

  /** The one room type the AI section's list is narrowed to; `null` elsewhere. */
  private get aiSectionListType() {
    if (!this.treeFoldersStore.isAiSectionFolder) return null;
    const type = this.filesStore?.roomsFilter.type;
    const types = Array.isArray(type) ? type : type ? [type] : [];
    return types.length === 1 ? Number(types[0]) : null;
  }

  /** The Skill sets list of the AI section: the rooms list narrowed to the Instructions rooms. */
  get isSkillSetsList() {
    return this.aiSectionListType === RoomsType.InstructionsRoom;
  }

  /** The Knowledge bases list of the AI section: the rooms list narrowed to the Knowledge rooms. */
  get isKnowledgeBasesList() {
    return this.aiSectionListType === RoomsType.KnowledgeRoom;
  }

  /** An open knowledge base: the table lists its files by size, who added them and when. */
  get isKnowledgeBase() {
    const { roomType, parentRoomType } = this.selectedFolderStore;
    return (
      !this.treeFoldersStore.isAiSectionFolder &&
      (roomType === RoomsType.KnowledgeRoom ||
        parentRoomType === FolderType.KnowledgeRoom)
    );
  }

  setStorageKnowledgeBasesColumn = (enable: boolean) => {
    this.storageKnowledgeBasesColumnIsEnabled = enable;
  };

  setStorageSkillSetsColumn = (enable: boolean) => {
    this.storageSkillSetsColumnIsEnabled = enable;
  };

  setUsedByKnowledgeBasesColumn = (enable: boolean) => {
    this.usedByKnowledgeBasesColumnIsEnabled = enable;
  };

  setOwnerKnowledgeBasesColumn = (enable: boolean) => {
    this.ownerKnowledgeBasesColumnIsEnabled = enable;
  };

  setActivityKnowledgeBasesColumn = (enable: boolean) => {
    this.activityKnowledgeBasesColumnIsEnabled = enable;
  };

  setSizeKnowledgeFileColumn = (enable: boolean) => {
    this.sizeKnowledgeFileColumnIsEnabled = enable;
  };

  setAuthorKnowledgeFileColumn = (enable: boolean) => {
    this.authorKnowledgeFileColumnIsEnabled = enable;
  };

  setCreatedKnowledgeFileColumn = (enable: boolean) => {
    this.createdKnowledgeFileColumnIsEnabled = enable;
  };

  setSkillsSkillSetsColumn = (enable: boolean) => {
    this.skillsSkillSetsColumnIsEnabled = enable;
  };

  setUsedBySkillSetsColumn = (enable: boolean) => {
    this.usedBySkillSetsColumnIsEnabled = enable;
  };

  setOwnerSkillSetsColumn = (enable: boolean) => {
    this.ownerSkillSetsColumnIsEnabled = enable;
  };

  setActivitySkillSetsColumn = (enable: boolean) => {
    this.activitySkillSetsColumnIsEnabled = enable;
  };

  setDescriptionSkillColumn = (enable: boolean) => {
    this.descriptionSkillColumnIsEnabled = enable;
  };

  setModifiedSkillColumn = (enable: boolean) => {
    this.modifiedSkillColumnIsEnabled = enable;
  };

  setColumnsEnable = (frameTableColumns: string | null) => {
    const { contactsTab } = this.peopleStore.usersStore;
    const storageColumns = getPersistedString(this.tableStorageName);
    const splitColumns = storageColumns
      ? storageColumns.split(",")
      : frameTableColumns
        ? frameTableColumns.split(",")
        : null;

    if (splitColumns) {
      const {
        isRoomsFolder,
        isArchiveFolder,
        isTrashFolder,
        isTemplatesFolder,
        isPersonalReadOnly,
        isRecentFolder,
        isFavoritesFolder,
        isSharedWithMeFolder,
        isInSharedFolder,
        isFormsFolder,
        isAiSectionFolder,
      } = this.treeFoldersStore;

      const contactsView = getContactsView();

      const isContactsPeople = !contactsTab
        ? contactsView === "people"
        : contactsTab === "people";
      const isContactsGuests = !contactsTab
        ? contactsView === "guests"
        : contactsTab === "guests";
      const isContactsGroups = !contactsTab
        ? contactsView === "groups"
        : contactsTab === "groups";
      const isContactsInsideGroup = !contactsTab
        ? contactsView === "inside_group"
        : contactsTab === "inside_group";

      const isRooms = isRoomsFolder || isArchiveFolder || isFormsFolder || isAiSectionFolder;

      if (isTemplatesFolder) {
        this.setTypeTemplatesColumn(splitColumns.includes("TypeTemplates"));
        this.setTemplateRoomColumnTags(splitColumns.includes("TagsTemplates"));
        this.setOwnerTemplatesColumn(splitColumns.includes("OwnerTemplates"));
        this.setTemplateRoomColumnActivity(
          splitColumns.includes("ActivityTemplates"),
        );
        this.setTemplateRoomColumnQuota(
          splitColumns.includes("StorageTemplates"),
        );

        return;
      }

      if (isSharedWithMeFolder || isInSharedFolder) {
        const isPublicPage = this.treeFoldersStore.publicRoomStore.isPublicRoom;

        this.setSharedByShareWithMeColumn(
          !isInSharedFolder &&
            !isPublicPage &&
            splitColumns.includes("SharedByShareWithMe"),
        );

        this.setAuthorShareWithMeColumn(
          !isPublicPage && splitColumns.includes("AuthorShareWithMe"),
        );
        this.setAccessLevelShareWithMeColumn(
          splitColumns.includes("AccessLevelShareWithMe"),
        );
        this.setModifiedShareWithMeColumn(
          splitColumns.includes("ModifiedShareWithMe"),
        );
        this.setSizeShareWithMeColumn(splitColumns.includes("SizeShareWithMe"));
        this.setTypeShareWithMeColumn(splitColumns.includes("TypeShareWithMe"));

        return;
      }

      if (this.isSkillSetsList) {
        this.setSkillsSkillSetsColumn(splitColumns.includes("SkillsSkillSets"));
        this.setUsedBySkillSetsColumn(splitColumns.includes("UsedBySkillSets"));
        this.setOwnerSkillSetsColumn(splitColumns.includes("OwnerSkillSets"));
        this.setActivitySkillSetsColumn(
          splitColumns.includes("ActivitySkillSets"),
        );
        this.setStorageSkillSetsColumn(
          splitColumns.includes("StorageSkillSets"),
        );
        return;
      }

      if (this.isKnowledgeBasesList) {
        this.setUsedByKnowledgeBasesColumn(
          splitColumns.includes("UsedByKnowledgeBases"),
        );
        this.setOwnerKnowledgeBasesColumn(
          splitColumns.includes("OwnerKnowledgeBases"),
        );
        this.setActivityKnowledgeBasesColumn(
          splitColumns.includes("ActivityKnowledgeBases"),
        );
        this.setStorageKnowledgeBasesColumn(
          splitColumns.includes("StorageKnowledgeBases"),
        );
        return;
      }

      if (isRooms) {
        this.setRoomColumnType(splitColumns.includes("Type"));
        this.setRoomColumnTags(splitColumns.includes("Tags"));
        this.setRoomColumnOwner(splitColumns.includes("Owner"));
        this.setRoomColumnActivity(splitColumns.includes("Activity"));
        this.setRoomColumnQuota(splitColumns.includes("Storage"));
        return;
      }

      if (isContactsGroups) {
        this.setGroupsColumnPeople(splitColumns.includes("People"));
        this.setGroupsColumnManager(splitColumns.includes("Head of Group"));
        return;
      }

      if (isContactsPeople) {
        this.setPeopleColumnType(splitColumns.includes("Type"));
        this.setPeopleColumnEmail(splitColumns.includes("Mail"));
        this.setPeopleColumnGroup(splitColumns.includes("Department"));
        this.setPeopleColumnStorage(splitColumns.includes("Storage"));
        this.setPeopleColumnAiSpending(splitColumns.includes("AISpending"));
        return;
      }

      if (isContactsGuests) {
        this.setGuestsColumnEmail(splitColumns.includes("Mail"));
        this.setGuestsColumnInviter(splitColumns.includes("Inviter"));
        this.setGuestsColumnInvitedDate(splitColumns.includes("InvitedDate"));

        return;
      }

      if (isContactsInsideGroup) {
        this.setInsideGroupColumnType(splitColumns.includes("Type"));
        this.setInsideGroupColumnEmail(splitColumns.includes("Mail"));
        this.setInsideGroupColumnGroup(splitColumns.includes("Department"));
        this.setInsideGroupColumnStorage(splitColumns.includes("Storage"));
        this.setInsideGroupColumnAiSpending(
          splitColumns.includes("AISpending"),
        );
        return;
      }

      if (isTrashFolder) {
        this.setLocationColumn(splitColumns.includes("Location"));
        this.setAuthorTrashColumn(splitColumns.includes("AuthorTrash"));
        this.setCreatedTrashColumn(splitColumns.includes("CreatedTrash"));
        this.setErasureColumn(splitColumns.includes("Erasure"));
        this.setSizeTrashColumn(splitColumns.includes("SizeTrash"));
        this.setTypeTrashColumn(splitColumns.includes("TypeTrash"));
        return;
      }

      if (isRecentFolder) {
        this.setLocationRecentColumn(splitColumns.includes("LocationRecent"));
        this.setAuthorRecentColumn(splitColumns.includes("AuthorRecent"));
        this.setLastOpenedRecentColumn(
          splitColumns.includes("LastOpenedRecent"),
        );
        this.setSizeRecentColumn(splitColumns.includes("SizeRecent"));
        this.setTypeRecentColumn(splitColumns.includes("TypeRecent"));
        return;
      }

      if (isFavoritesFolder) {
        this.setLocationFavoritesColumn(
          splitColumns.includes("LocationFavorites"),
        );
        this.setAuthorFavoritesColumn(splitColumns.includes("AuthorFavorites"));
        this.setModifiedFavoritesColumn(
          splitColumns.includes("ModifiedFavorites"),
        );
        this.setSizeFavoritesColumn(splitColumns.includes("SizeFavorites"));
        this.setTypeFavoritesColumn(splitColumns.includes("TypeFavorites"));
        return;
      }

      if (this.isKnowledgeBase) {
        this.setSizeKnowledgeFileColumn(
          splitColumns.includes("SizeKnowledgeFile"),
        );
        this.setAuthorKnowledgeFileColumn(
          splitColumns.includes("AuthorKnowledgeFile"),
        );
        this.setCreatedKnowledgeFileColumn(
          splitColumns.includes("CreatedKnowledgeFile"),
        );
        return;
      }

      if (this.isSkillSet) {
        this.setDescriptionSkillColumn(
          splitColumns.includes("DescriptionSkill"),
        );
        this.setModifiedSkillColumn(splitColumns.includes("ModifiedSkill"));
        return;
      }

      if (this.selectedFolderStore.isIndexedFolder) {
        this.setAuthorVDRColumn(splitColumns.includes("AuthorIndexing"));
        this.setCreatedVDRColumn(splitColumns.includes("CreatedIndexing"));
        this.setModifiedVDRColumn(splitColumns.includes("ModifiedIndexing"));
        this.setSizeVDRColumn(splitColumns.includes("SizeIndexing"));
        this.setTypeVDRColumn(splitColumns.includes("TypeIndexing"));
      }

      this.setModifiedColumn(splitColumns.includes("Modified"));
      this.setAuthorColumn(splitColumns.includes("Author"));
      this.setCreatedColumn(splitColumns.includes("Created"));
      if (isPersonalReadOnly)
        this.setErasureColumn(splitColumns.includes("Erasure"));
      this.setSizeColumn(splitColumns.includes("Size"));
      this.setTypeColumn(splitColumns.includes("Type"));
    }
  };

  setColumnEnable = (key: string) => {
    const { isRoomsFolder, isArchiveFolder, isFormsFolder, isAiSectionFolder } =
      this.treeFoldersStore;

    const { contactsTab } = this.peopleStore.usersStore;

    const contactsView = getContactsView();

    const isContactsPeople = !contactsTab
      ? contactsView === "people"
      : contactsTab === "people";
    const isContactsInsideGroup = !contactsTab
      ? contactsView === "inside_group"
      : contactsTab === "inside_group";

    const isRooms = isRoomsFolder || isArchiveFolder || isFormsFolder || isAiSectionFolder;

    switch (key) {
      case "SkillsSkillSets":
        this.setSkillsSkillSetsColumn(!this.skillsSkillSetsColumnIsEnabled);
        return;
      case "UsedBySkillSets":
        this.setUsedBySkillSetsColumn(!this.usedBySkillSetsColumnIsEnabled);
        return;
      case "UsedByKnowledgeBases":
        this.setUsedByKnowledgeBasesColumn(
          !this.usedByKnowledgeBasesColumnIsEnabled,
        );
        return;
      case "OwnerSkillSets":
        this.setOwnerSkillSetsColumn(!this.ownerSkillSetsColumnIsEnabled);
        return;
      case "ActivitySkillSets":
        this.setActivitySkillSetsColumn(!this.activitySkillSetsColumnIsEnabled);
        return;
      case "StorageSkillSets":
        this.setStorageSkillSetsColumn(!this.storageSkillSetsColumnIsEnabled);
        return;
      case "StorageKnowledgeBases":
        this.setStorageKnowledgeBasesColumn(
          !this.storageKnowledgeBasesColumnIsEnabled,
        );
        return;
      case "OwnerKnowledgeBases":
        this.setOwnerKnowledgeBasesColumn(
          !this.ownerKnowledgeBasesColumnIsEnabled,
        );
        return;
      case "ActivityKnowledgeBases":
        this.setActivityKnowledgeBasesColumn(
          !this.activityKnowledgeBasesColumnIsEnabled,
        );
        return;
      case "SizeKnowledgeFile":
        this.setSizeKnowledgeFileColumn(!this.sizeKnowledgeFileColumnIsEnabled);
        return;
      case "AuthorKnowledgeFile":
        this.setAuthorKnowledgeFileColumn(
          !this.authorKnowledgeFileColumnIsEnabled,
        );
        return;
      case "CreatedKnowledgeFile":
        this.setCreatedKnowledgeFileColumn(
          !this.createdKnowledgeFileColumnIsEnabled,
        );
        return;
      case "DescriptionSkill":
        this.setDescriptionSkillColumn(!this.descriptionSkillColumnIsEnabled);
        return;
      case "ModifiedSkill":
        this.setModifiedSkillColumn(!this.modifiedSkillColumnIsEnabled);
        return;
      case "Location":
        this.setLocationColumn(!this.locationColumnIsEnabled);
        return;
      case "LocationRecent":
        this.setLocationRecentColumn(!this.locationRecentColumnIsEnabled);
        return;
      case "LocationFavorites":
        this.setLocationFavoritesColumn(!this.locationFavoritesColumnIsEnabled);
        return;
      case "Author":
        this.setAuthorColumn(!this.authorColumnIsEnabled);
        return;
      case "AuthorTrash":
        this.setAuthorTrashColumn(!this.authorTrashColumnIsEnabled);
        return;
      case "AuthorRecent":
        this.setAuthorRecentColumn(!this.authorRecentColumnIsEnabled);
        return;
      case "AuthorFavorites":
        this.setAuthorFavoritesColumn(!this.authorFavoritesColumnIsEnabled);
        return;
      case "AuthorIndexing":
        this.setAuthorVDRColumn(!this.authorVDRColumnIsEnabled);
        return;
      case "OwnerTemplates":
        this.setOwnerTemplatesColumn(!this.templatesRoomColumnOwnerIsEnabled);
        return;
      case "Created":
        this.setCreatedColumn(!this.createdColumnIsEnabled);
        return;
      case "CreatedTrash":
        this.setCreatedTrashColumn(!this.createdTrashColumnIsEnabled);
        return;
      case "CreatedIndexing":
        this.setCreatedVDRColumn(!this.createdVDRColumnIsEnabled);
        return;

      case "Department":
        if (isContactsPeople)
          this.setPeopleColumnGroup(!this.groupPeopleColumnIsEnabled);
        else
          this.setInsideGroupColumnGroup(!this.groupInsideGroupColumnIsEnabled);
        return;

      case "Modified":
        this.setModifiedColumn(!this.modifiedColumnIsEnabled);
        return;
      case "ModifiedIndexing":
        this.setModifiedVDRColumn(!this.modifiedVDRColumnIsEnabled);
        return;
      case "ModifiedFavorites":
        this.setModifiedFavoritesColumn(!this.modifiedFavoritesColumnIsEnabled);
        return;
      case "Erasure":
        this.setErasureColumn(!this.erasureColumnIsEnabled);
        return;

      case "Size":
        this.setSizeColumn(!this.sizeColumnIsEnabled);
        return;
      case "SizeTrash":
        this.setSizeTrashColumn(!this.sizeTrashColumnIsEnabled);
        return;
      case "SizeRecent":
        this.setSizeRecentColumn(!this.sizeRecentColumnIsEnabled);
        return;
      case "SizeFavorites":
        this.setSizeFavoritesColumn(!this.sizeFavoritesColumnIsEnabled);
        return;

      case "SizeIndexing":
        this.setSizeVDRColumn(!this.sizeVDRColumnIsEnabled);
        return;

      case "Type":
        isRooms
          ? this.setRoomColumnType(!this.roomColumnTypeIsEnabled)
          : isContactsPeople
            ? this.setPeopleColumnType(!this.typePeopleColumnIsEnabled)
            : isContactsInsideGroup
              ? this.setInsideGroupColumnType(
                  !this.typeInsideGroupColumnIsEnabled,
                )
              : this.setTypeColumn(!this.typeColumnIsEnabled);
        return;

      case "TypeTrash":
        this.setTypeTrashColumn(!this.typeTrashColumnIsEnabled);
        return;

      case "TypeRecent":
        this.setTypeRecentColumn(!this.typeRecentColumnIsEnabled);
        return;

      case "TypeFavorites":
        this.setTypeFavoritesColumn(!this.typeFavoritesColumnIsEnabled);
        return;

      case "TypeIndexing":
        this.setTypeVDRColumn(!this.typeVDRColumnIsEnabled);
        return;

      case "Owner":
        this.setRoomColumnOwner(!this.roomColumnOwnerIsEnabled);
        return;

      case "TypeTemplates":
        this.setTypeTemplatesColumn(!this.templatesRoomColumnTypeIsEnabled);
        return;

      case "Tags":
        this.setRoomColumnTags(!this.roomColumnTagsIsEnabled);
        return;

      case "TagsTemplates":
        this.setTemplateRoomColumnTags(!this.templateRoomColumnTagsIsEnabled);
        return;

      case "Activity":
        this.setRoomColumnActivity(!this.roomColumnActivityIsEnabled);
        return;

      case "AuthorShareWithMe":
        this.setAuthorShareWithMeColumn(!this.authorShareWithMeColumnIsEnabled);
        return;

      case "AccessLevelShareWithMe":
        this.setAccessLevelShareWithMeColumn(
          !this.accessLevelShareWithMeColumnIsEnabled,
        );
        return;

      case "SharedByShareWithMe":
        this.setSharedByShareWithMeColumn(
          !this.sharedByShareWithMeColumnIsEnabled,
        );
        return;

      case "ModifiedShareWithMe":
        this.setModifiedShareWithMeColumn(
          !this.modifiedShareWithMeColumnIsEnabled,
        );
        return;

      case "SizeShareWithMe":
        this.setSizeShareWithMeColumn(!this.sizeShareWithMeColumnIsEnabled);
        return;

      case "TypeShareWithMe":
        this.setTypeShareWithMeColumn(!this.typeShareWithMeColumnIsEnabled);
        return;

      case "ActivityTemplates":
        this.setTemplateRoomColumnActivity(
          !this.templateRoomColumnActivityIsEnabled,
        );
        return;

      case "LastOpenedRecent":
        this.setLastOpenedRecentColumn(!this.lastOpenedRecentColumnIsEnabled);
        return;

      case "Mail":
        if (isContactsPeople)
          this.setPeopleColumnEmail(!this.emailPeopleColumnIsEnabled);
        else if (isContactsInsideGroup)
          this.setInsideGroupColumnEmail(!this.emailInsideGroupColumnIsEnabled);
        else this.setGuestsColumnEmail(!this.emailGuestsColumnIsEnabled);

        return;

      case "InvitedDate":
        this.setGuestsColumnInvitedDate(!this.invitedDateGuestsColumnIsEnabled);
        return;

      case "Storage":
        isContactsPeople
          ? this.setPeopleColumnStorage(!this.storagePeopleColumnIsEnabled)
          : isContactsInsideGroup
            ? this.setInsideGroupColumnStorage(
                !this.storageInsideGroupColumnIsEnabled,
              )
            : this.setRoomColumnQuota(!this.roomQuotaColumnIsEnable);
        return;

      case "StorageTemplates":
        this.setTemplateRoomColumnQuota(!this.templateRoomQuotaColumnIsEnable);
        return;

      case "AISpending":
        if (isContactsPeople)
          this.setPeopleColumnAiSpending(!this.aiSpendingPeopleColumnIsEnabled);
        else if (isContactsInsideGroup)
          this.setInsideGroupColumnAiSpending(
            !this.aiSpendingInsideGroupColumnIsEnabled,
          );
        return;

      case "Inviter":
        this.setGuestsColumnInviter(!this.inviterGuestsColumnIsEnabled);
        return;

      case "People":
        this.setGroupsColumnPeople(!this.peopleGroupsColumnIsEnabled);
        return;

      case "Head of Group":
        this.setGroupsColumnManager(!this.managerGroupsColumnIsEnabled);

      default:
    }
  };

  getColumns = <T extends TTableColumn>(defaultColumns: T[]): T[] => {
    const { isFrame, frameConfig } = this.settingsStore;
    const storageColumns = getPersistedString(this.tableStorageName);
    const splitColumns = storageColumns && storageColumns.split(",");
    const frameTableColumns = frameConfig?.viewTableColumns;

    const columns: T[] = [];

    if (splitColumns) {
      this.setColumnsEnable(null);

      defaultColumns.forEach((col) => {
        const column = splitColumns.find((key) => key === col.key);
        column ? (col.enable = true) : (col.enable = false);

        columns.push(col);
      });
      return columns;
    }
    if (isFrame && frameTableColumns) {
      this.setColumnsEnable(frameTableColumns);

      const frameTableArray = frameTableColumns.split(",");
      return defaultColumns.map((col) => {
        col.enable = !!frameTableArray.includes(col.key);
        return col;
      });
    }
    return defaultColumns;
  };

  // Column names
  get tableStorageName() {
    const {
      isRoomsFolder,
      isArchiveFolder,
      isTrashFolder,
      isRecentFolder,
      isTemplatesFolder,
      isFavoritesFolder,
      isSharedWithMeFolder,
      isInSharedFolder,
      isFormsFolder,
      isAiSectionFolder,
    } = this.treeFoldersStore;

    const { contactsTab } = this.peopleStore.usersStore;
    const { isIndexedFolder } = this.selectedFolderStore;

    const contactsView = getContactsView();

    const isContactsPeople = !contactsTab
      ? contactsView === "people"
      : contactsTab === "people";
    const isContactsGuests = !contactsTab
      ? contactsView === "guests"
      : contactsTab === "guests";
    const isContactsGroups = !contactsTab
      ? contactsView === "groups"
      : contactsTab === "groups";
    const isContactsInsideGroup = !contactsTab
      ? contactsView === "inside_group"
      : contactsTab === "inside_group";

    const isRooms = isRoomsFolder || isArchiveFolder || isFormsFolder || isAiSectionFolder;
    const userId = this.userStore.user?.id ?? GUEST_ID;
    const isFrame = this.settingsStore.isFrame;
    const isDocumentsFolder = !isRooms;

    let tableStorageName: string;

    if (isTemplatesFolder)
      tableStorageName = `${TABLE_TEMPLATES_ROOM_COLUMNS}=${userId}`;
    else if (this.isKnowledgeBasesList)
      tableStorageName = `${TABLE_KNOWLEDGE_BASES_COLUMNS}=${userId}`;
    else if (this.isSkillSetsList)
      tableStorageName = `${TABLE_SKILL_SETS_COLUMNS}=${userId}`;
    else if (isAiSectionFolder)
      tableStorageName = `${TABLE_AI_ROOMS_COLUMNS}=${userId}`;
    else if (isRooms) tableStorageName = `${TABLE_ROOMS_COLUMNS}=${userId}`;
    else if (isContactsPeople)
      tableStorageName = `${TABLE_PEOPLE_COLUMNS}=${userId}`;
    else if (isContactsGuests)
      tableStorageName = `${TABLE_GUESTS_COLUMNS}=${userId}`;
    else if (isContactsGroups)
      tableStorageName = `${TABLE_GROUPS_COLUMNS}=${userId}`;
    else if (isContactsInsideGroup)
      tableStorageName = `${TABLE_INSIDE_GROUP_COLUMNS}=${userId}`;
    else if (isTrashFolder)
      tableStorageName = `${TABLE_TRASH_COLUMNS}=${userId}`;
    else if (isRecentFolder)
      tableStorageName = `${TABLE_RECENT_COLUMNS}=${userId}`;
    else if (isFavoritesFolder)
      tableStorageName = `${TABLE_FAVORITES_COLUMNS}=${userId}`;
    else if (isSharedWithMeFolder)
      tableStorageName = `${TABLE_SHARED_WITH_ME_COLUMNS}=${userId}`;
    else if (isInSharedFolder)
      tableStorageName = `${TABLE_IN_SHARED_FOLDER_COLUMNS}=${userId}`;
    else if (this.isKnowledgeBase)
      tableStorageName = `${TABLE_KNOWLEDGE_FILES_COLUMNS}=${userId}`;
    else if (this.isSkillSet)
      tableStorageName = `${TABLE_SKILLS_COLUMNS}=${userId}`;
    else if (isIndexedFolder)
      tableStorageName = `${TABLE_VDR_INDEXING_COLUMNS}=${userId}`;
    else if (isDocumentsFolder) tableStorageName = `${TABLE_COLUMNS}=${userId}`;
    else tableStorageName = "";

    return isFrame && tableStorageName
      ? `SDK_${tableStorageName}`
      : tableStorageName;
  }

  // Table column sizes
  get columnStorageName() {
    const {
      isRoomsFolder,
      isArchiveFolder,
      isTrashFolder,
      isRecentFolder,
      isTemplatesFolder,
      isFavoritesFolder,
      isSharedWithMeFolder,
      isInSharedFolder,
      isFormsFolder,
      isAiSectionFolder,
    } = this.treeFoldersStore;

    const { contactsTab } = this.peopleStore.usersStore;
    const { isIndexedFolder } = this.selectedFolderStore;

    const contactsView = getContactsView();

    const isContactsPeople = !contactsTab
      ? contactsView === "people"
      : contactsTab === "people";
    const isContactsGuests = !contactsTab
      ? contactsView === "guests"
      : contactsTab === "guests";
    const isContactsGroups = !contactsTab
      ? contactsView === "groups"
      : contactsTab === "groups";
    const isContactsInsideGroup = !contactsTab
      ? contactsView === "inside_group"
      : contactsTab === "inside_group";

    const isRooms = isRoomsFolder || isArchiveFolder || isFormsFolder || isAiSectionFolder;
    const userId = this.userStore.user?.id ?? GUEST_ID;
    const isFrame = this.settingsStore.isFrame;
    const isDocumentsFolder = !isRooms;

    let columnStorageName: string;

    if (isTemplatesFolder)
      columnStorageName = `${COLUMNS_TEMPLATES_ROOM_SIZE}=${userId}`;
    else if (this.isKnowledgeBasesList)
      columnStorageName = `${COLUMNS_KNOWLEDGE_BASES_SIZE}=${userId}`;
    else if (this.isSkillSetsList)
      columnStorageName = `${COLUMNS_SKILL_SETS_SIZE}=${userId}`;
    else if (isAiSectionFolder)
      columnStorageName = `${COLUMNS_AI_ROOMS_SIZE}=${userId}`;
    else if (isRooms) columnStorageName = `${COLUMNS_ROOMS_SIZE}=${userId}`;
    else if (isTrashFolder)
      columnStorageName = `${COLUMNS_TRASH_SIZE}=${userId}`;
    else if (isRecentFolder)
      columnStorageName = `${COLUMNS_RECENT_SIZE}=${userId}`;
    else if (isFavoritesFolder)
      columnStorageName = `${COLUMNS_FAVORITES_SIZE}=${userId}`;
    else if (this.isKnowledgeBase)
      columnStorageName = `${COLUMNS_KNOWLEDGE_FILES_SIZE}=${userId}`;
    else if (this.isSkillSet)
      columnStorageName = `${COLUMNS_SKILLS_SIZE}=${userId}`;
    else if (isIndexedFolder)
      columnStorageName = `${COLUMNS_VDR_INDEXING_SIZE}=${userId}`;
    else if (isContactsPeople)
      columnStorageName = `${COLUMNS_PEOPLE_SIZE}=${userId}`;
    else if (isContactsGuests)
      columnStorageName = `${COLUMNS_GUESTS_SIZE}=${userId}`;
    else if (isContactsInsideGroup)
      columnStorageName = `${COLUMNS_INSIDE_GROUPS_SIZE}=${userId}`;
    else if (isContactsGroups)
      columnStorageName = `${COLUMNS_GROUPS_SIZE}=${userId}`;
    else if (isSharedWithMeFolder)
      columnStorageName = `${COLUMNS_SHARED_WITH_ME_SIZE}=${userId}`;
    else if (isInSharedFolder)
      columnStorageName = `${COLUMNS_IN_SHARED_FOLDER_SIZE}=${userId}`;
    else if (isDocumentsFolder) columnStorageName = `${COLUMNS_SIZE}=${userId}`;
    else columnStorageName = "";

    return isFrame && columnStorageName
      ? `SDK_${columnStorageName}`
      : columnStorageName;
  }

  // Column names for info-panel
  get columnInfoPanelStorageName() {
    const {
      isRoomsFolder,
      isArchiveFolder,
      isTrashFolder,
      isRecentFolder,
      isTemplatesFolder,
      isFavoritesFolder,
      isSharedWithMeFolder,
      isInSharedFolder,
      isFormsFolder,
      isAiSectionFolder,
    } = this.treeFoldersStore;

    const { isIndexedFolder } = this.selectedFolderStore;
    const { contactsTab } = this.peopleStore.usersStore;

    const contactsView = getContactsView();

    const isContactsPeople = !contactsTab
      ? contactsView === "people"
      : contactsTab === "people";
    const isContactsGuests = !contactsTab
      ? contactsView === "guests"
      : contactsTab === "guests";
    const isContactsGroups = !contactsTab
      ? contactsView === "groups"
      : contactsTab === "groups";
    const isContactsInsideGroup = !contactsTab
      ? contactsView === "inside_group"
      : contactsTab === "inside_group";

    const isRooms = isRoomsFolder || isArchiveFolder || isFormsFolder || isAiSectionFolder;
    const userId = this.userStore.user?.id ?? GUEST_ID;
    const isFrame = this.settingsStore.isFrame;
    const isDocumentsFolder = !isRooms;

    let columnInfoPanelStorageName: string;

    if (isTemplatesFolder)
      columnInfoPanelStorageName = `${COLUMNS_TEMPLATES_ROOM_SIZE_INFO_PANEL}=${userId}`;
    else if (this.isKnowledgeBasesList)
      columnInfoPanelStorageName = `${COLUMNS_KNOWLEDGE_BASES_SIZE_INFO_PANEL}=${userId}`;
    else if (this.isSkillSetsList)
      columnInfoPanelStorageName = `${COLUMNS_SKILL_SETS_SIZE_INFO_PANEL}=${userId}`;
    else if (isAiSectionFolder)
      columnInfoPanelStorageName = `${COLUMNS_AI_ROOMS_SIZE_INFO_PANEL}=${userId}`;
    else if (isRooms)
      columnInfoPanelStorageName = `${COLUMNS_ROOMS_SIZE_INFO_PANEL}=${userId}`;
    else if (isTrashFolder)
      columnInfoPanelStorageName = `${COLUMNS_TRASH_SIZE_INFO_PANEL}=${userId}`;
    else if (isRecentFolder)
      columnInfoPanelStorageName = `${COLUMNS_RECENT_SIZE_INFO_PANEL}=${userId}`;
    else if (isFavoritesFolder)
      columnInfoPanelStorageName = `${COLUMNS_FAVORITES_SIZE_INFO_PANEL}=${userId}`;
    else if (this.isKnowledgeBase)
      columnInfoPanelStorageName = `${COLUMNS_KNOWLEDGE_FILES_SIZE_INFO_PANEL}=${userId}`;
    else if (this.isSkillSet)
      columnInfoPanelStorageName = `${COLUMNS_SKILLS_SIZE_INFO_PANEL}=${userId}`;
    else if (isIndexedFolder)
      columnInfoPanelStorageName = `${COLUMNS_VDR_INDEXING_SIZE_INFO_PANEL}=${userId}`;
    else if (isContactsPeople)
      columnInfoPanelStorageName = `${COLUMNS_PEOPLE_INFO_PANEL_SIZE}=${userId}`;
    else if (isContactsGuests)
      columnInfoPanelStorageName = `${COLUMNS_GUESTS_INFO_PANEL_SIZE}=${userId}`;
    else if (isContactsInsideGroup)
      columnInfoPanelStorageName = `${COLUMNS_INSIDE_GROUPS_INFO_PANEL_SIZE}=${userId}`;
    else if (isContactsGroups)
      columnInfoPanelStorageName = `${COLUMNS_GROUPS_INFO_PANEL_SIZE}=${userId}`;
    else if (isSharedWithMeFolder)
      columnInfoPanelStorageName = `${COLUMNS_SHARED_WITH_ME_INFO_PANEL_SIZE}=${userId}`;
    else if (isInSharedFolder)
      columnInfoPanelStorageName = `${COLUMNS_IN_SHARED_FOLDER_INFO_PANEL_SIZE}=${userId}`;
    else if (isDocumentsFolder)
      columnInfoPanelStorageName = `${COLUMNS_SIZE_INFO_PANEL}=${userId}`;
    else columnInfoPanelStorageName = "";

    return isFrame && columnInfoPanelStorageName
      ? `SDK_${columnInfoPanelStorageName}`
      : columnInfoPanelStorageName;
  }
}

export default TableStore;

