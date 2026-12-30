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

import {
  authStore,
  userStore,
  tfaStore,
  currentTariffStatusStore,
  currentQuotaStore,
  settingsStore,
} from "@docspace/shared/store";

import PaymentStore from "./PaymentStore";
import ServicesStore from "./ServicesStore";
import StorageManagement from "./StorageManagement";
import WizardStore from "./WizardStore";
import SettingsSetupStore from "./SettingsSetupStore";
import ConfirmStore from "./ConfirmStore";
import BackupStore from "./BackupStore";
import CommonStore from "./CommonStore";
import FilesTourStore from "./FilesTourStore";
import RoomsTourStore from "./RoomsTourStore";
import FormsTourStore from "./FormsTourStore";
import DashboardTourStore from "./DashboardTourStore";

import ProfileActionsStore from "./ProfileActionsStore";
import SsoFormStore from "./SsoFormStore";
import LdapFormStore from "./LdapFormStore";

import FilesStore from "./FilesStore";
import SelectedFolderStore from "./SelectedFolderStore";
import TreeFoldersStore from "./TreeFoldersStore";
import thirdPartyStore from "./ThirdPartyStore";
import FilesSettingsStore from "./FilesSettingsStore";
import FilesActionsStore from "./FilesActionsStore";
import MediaViewerDataStore from "./MediaViewerDataStore";
import UploadDataStore from "./UploadDataStore";
import SecondaryProgressDataStore from "./SecondaryProgressDataStore";
import PrimaryProgressDataStore from "./PrimaryProgressDataStore";

import VersionHistoryStore from "./VersionHistoryStore";
import DialogsStore from "./DialogsStore";
import filesSelectorInput from "./FilesSelectorInput";
import ContextOptionsStore from "./ContextOptionsStore";
import HotkeyStore from "./HotkeyStore";

import TagsStore from "./TagsStore";
import PeopleStore from "./contacts/PeopleStore";
import OformsStore from "./OformsStore";

import AccessRightsStore from "./AccessRightsStore";
import TableStore from "./TableStore";
import CreateEditRoomStore from "./CreateEditRoomStore";
import KnowledgeBaseFromRoomStore from "./KnowledgeBaseFromRoomStore";
import PublicRoomStore from "./PublicRoomStore";

import WebhooksStore from "./WebhooksStore";
import ClientLoadingStore from "./ClientLoadingStore";
import ImportAccountsStore from "./ImportAccountsStore";

import PluginStore from "./PluginStore";
import InfoPanelStore from "./InfoPanelStore";
import DocumentBuilderReportStore from "./DocumentBuilderReportStore";
import CampaignsStore from "./CampaignsStore";
import IndexingStore from "./IndexingStore";
import EditGroupStore from "./contacts/EditGroupStore";

import AvatarEditorDialogStore from "./AvatarEditorDialogStore";

import OAuthStore from "./OAuthStore";
import DocsConnectStore from "./DocsConnectStore";
import AiPresetsStore from "./AiPresetsStore";
import SkillsStore from "./SkillsStore";
import AiProjectsStore from "./AiProjectsStore";
import AiTemplatesStore from "./AiTemplatesStore";
import AppsStore from "./AppsStore";

import BrandingStore from "./portal-settings/BrandingStore";
import AISettingsStore from "./portal-settings/AISettingsStore";

import DefaultTemplatesStore from "./portal-settings/DefaultTemplatesStore";

import TelegramStore from "./TelegramStore";

const aiPresetsStore = new AiPresetsStore();
const skillsStore = new SkillsStore();

const aiProjectsStore = new AiProjectsStore(aiPresetsStore, userStore);
const aiTemplatesStore = new AiTemplatesStore();

const appsStore = new AppsStore(settingsStore);

const selectedFolderStore = new SelectedFolderStore(settingsStore);

const pluginStore = new PluginStore(
  settingsStore,
  selectedFolderStore,
  userStore,
  currentTariffStatusStore,
);

const paymentStore = new PaymentStore(
  userStore,
  currentTariffStatusStore,
  currentQuotaStore,
);
const servicesStore = new ServicesStore(currentTariffStatusStore, paymentStore);

const wizardStore = new WizardStore();
const confirmStore = new ConfirmStore();
const backupStore = new BackupStore(
  authStore,
  thirdPartyStore,
  currentQuotaStore,
  currentTariffStatusStore,
  settingsStore,
  paymentStore,
);
const commonStore = new CommonStore(settingsStore);

const ssoStore = new SsoFormStore(settingsStore);
const ldapStore = new LdapFormStore(currentQuotaStore, settingsStore);

const tagsStore = new TagsStore();

const clientLoadingStore = new ClientLoadingStore(settingsStore);
const publicRoomStore = new PublicRoomStore(clientLoadingStore);

const infoPanelStore = new InfoPanelStore(userStore);
const indexingStore = new IndexingStore(selectedFolderStore);

const treeFoldersStore = new TreeFoldersStore(
  selectedFolderStore,
  settingsStore,
  publicRoomStore,
);

const filesSettingsStore = new FilesSettingsStore(
  thirdPartyStore,
  treeFoldersStore,
  publicRoomStore,
  pluginStore,
  authStore,
  settingsStore,
);

const documentBuilderReportStore = new DocumentBuilderReportStore(
  filesSettingsStore,
);

const setupStore = new SettingsSetupStore(
  tfaStore,
  authStore,
  settingsStore,
  thirdPartyStore,
  documentBuilderReportStore,
);

const accessRightsStore = new AccessRightsStore(
  authStore,
  selectedFolderStore,
  userStore,
);

const filesStore = new FilesStore(
  authStore,
  selectedFolderStore,
  treeFoldersStore,
  filesSettingsStore,
  thirdPartyStore,
  accessRightsStore,
  clientLoadingStore,
  pluginStore,
  publicRoomStore,
  userStore,
  currentTariffStatusStore,
  settingsStore,
  indexingStore,
);

const filesTourStore = new FilesTourStore();
const roomsTourStore = new RoomsTourStore();
const formsTourStore = new FormsTourStore();
const dashboardTourStore = new DashboardTourStore();

const mediaViewerDataStore = new MediaViewerDataStore(
  filesStore,
  publicRoomStore,
  pluginStore,
);

const oformsStore = new OformsStore(settingsStore, treeFoldersStore);

const secondaryProgressDataStore = new SecondaryProgressDataStore(
  treeFoldersStore,
  mediaViewerDataStore,
);
const primaryProgressDataStore = new PrimaryProgressDataStore(
  filesStore,
  selectedFolderStore,
);
// filesActionsStore is attached post-construction below (mutual reference).
const versionHistoryStore = new VersionHistoryStore(filesStore);

const dialogsStore = new DialogsStore(
  authStore,
  treeFoldersStore,
  filesStore,
  selectedFolderStore,
  versionHistoryStore,
  infoPanelStore,
);

filesStore.dialogsStore = dialogsStore;
filesStore.aiProjectsStore = aiProjectsStore;
aiProjectsStore.treeFoldersStore = treeFoldersStore;
filesStore.watchPrivateRoomsSection(appsStore);

const profileActionsStore = new ProfileActionsStore(
  authStore,
  filesStore,
  treeFoldersStore,
  selectedFolderStore,
  pluginStore,
  userStore,
  settingsStore,
  currentTariffStatusStore,
  infoPanelStore,
  clientLoadingStore,
);

const peopleStore = new PeopleStore(
  accessRightsStore,
  userStore,
  tfaStore,
  settingsStore,
  clientLoadingStore,
  profileActionsStore,
  dialogsStore,
  currentQuotaStore,
  treeFoldersStore,
  setupStore,
  filesStore,
  selectedFolderStore,
  pluginStore,
);

const uploadDataStore = new UploadDataStore(
  settingsStore,
  treeFoldersStore,
  selectedFolderStore,
  filesStore,
  secondaryProgressDataStore,
  primaryProgressDataStore,
  dialogsStore,
  filesSettingsStore,
  userStore,
  currentQuotaStore,
);

// FilesActionsStore/ContextOptionsStore/HotkeyStore still
// describe FilesStore/FilesActionsStore through hand-written structural types
// (their internal member signatures predate the real .ts conversions).
// The casts below are type-only; unifying the signatures is Track C work.
const filesActionsStore = new FilesActionsStore(
  settingsStore,
  uploadDataStore,
  treeFoldersStore,
  filesStore as unknown as ConstructorParameters<typeof FilesActionsStore>[3],
  selectedFolderStore,
  filesSettingsStore,
  dialogsStore,
  mediaViewerDataStore,
  accessRightsStore,
  clientLoadingStore,
  publicRoomStore,
  pluginStore,
  userStore,
  currentTariffStatusStore,
  peopleStore,
  currentQuotaStore,
  indexingStore,
  versionHistoryStore,
);

versionHistoryStore.filesActionsStore = filesActionsStore;
filesActionsStore.aiPresetsStore = aiPresetsStore;

const contextOptionsStore = new ContextOptionsStore(
  settingsStore,
  dialogsStore,
  filesActionsStore as unknown as ConstructorParameters<
    typeof ContextOptionsStore
  >[2],
  filesStore as unknown as ConstructorParameters<typeof ContextOptionsStore>[3],
  mediaViewerDataStore,
  treeFoldersStore,
  uploadDataStore,
  versionHistoryStore,
  filesSettingsStore,
  selectedFolderStore,
  publicRoomStore,
  oformsStore,
  pluginStore,
  infoPanelStore,
  currentTariffStatusStore,
  currentQuotaStore,
  userStore,
  indexingStore,
  clientLoadingStore,
);

const hotkeyStore = new HotkeyStore(
  filesStore as unknown as ConstructorParameters<typeof HotkeyStore>[0],
  dialogsStore,
  filesSettingsStore,
  filesActionsStore as unknown as ConstructorParameters<typeof HotkeyStore>[3],
  treeFoldersStore,
  uploadDataStore as unknown as ConstructorParameters<typeof HotkeyStore>[5],
  selectedFolderStore,
  indexingStore,
);

const tableStore = new TableStore(
  authStore,
  treeFoldersStore,
  userStore,
  settingsStore,
  indexingStore,
  selectedFolderStore,
  peopleStore,
);

// Track F note: InfoPanelStore's five dependencies are attached
// post-construction because it is constructed before them (its fields are
// typed in InfoPanelStore.ts). Candidate for constructor injection once the
// construction order is revisited.
infoPanelStore.selectedFolderStore = selectedFolderStore;
tableStore.filesStore = filesStore;
infoPanelStore.filesStore = filesStore;
infoPanelStore.filesSettingsStore = filesSettingsStore;
infoPanelStore.peopleStore = peopleStore;
infoPanelStore.treeFoldersStore = treeFoldersStore;
infoPanelStore.documentBuilderReportStore = documentBuilderReportStore;

const avatarEditorDialogStore = new AvatarEditorDialogStore(
  filesStore,
  settingsStore,
);

const createEditRoomStore = new CreateEditRoomStore(
  filesStore,
  filesActionsStore,
  selectedFolderStore,
  tagsStore,
  thirdPartyStore,
  settingsStore,
  currentQuotaStore,
  clientLoadingStore,
  dialogsStore,
  avatarEditorDialogStore,
  oformsStore,
);

const knowledgeBaseFromRoomStore = new KnowledgeBaseFromRoomStore(
  secondaryProgressDataStore,
  dialogsStore,
  currentQuotaStore,
  settingsStore,
  userStore,
  createEditRoomStore,
);
contextOptionsStore.knowledgeBaseFromRoomStore = knowledgeBaseFromRoomStore;

const webhooksStore = new WebhooksStore(settingsStore);
// ImportAccountsStore takes two arguments; the dialogsStore historically
// passed third was silently ignored.
const importAccountsStore = new ImportAccountsStore(
  currentQuotaStore,
  settingsStore,
);
const storageManagement = new StorageManagement(
  filesStore,
  peopleStore,
  authStore,
  currentQuotaStore,
  settingsStore,
);

const oauthStore = new OAuthStore(userStore, settingsStore);

const docsConnectStore = new DocsConnectStore(
  settingsStore,
  currentTariffStatusStore,
  currentQuotaStore,
  documentBuilderReportStore,
);

const campaignsStore = new CampaignsStore(settingsStore, userStore);

const editGroupStore = new EditGroupStore(peopleStore);

const brandingStore = new BrandingStore(settingsStore);

const aiSettingsStore = new AISettingsStore();

const defaultTemplatesStore = new DefaultTemplatesStore();

const telegramStore = new TelegramStore();

const store = {
  authStore,
  userStore,
  tfaStore,
  currentTariffStatusStore,
  currentQuotaStore,
  settingsStore,

  paymentStore,
  servicesStore,
  wizardStore,
  setup: setupStore,
  documentBuilderReportStore,
  confirm: confirmStore,
  backup: backupStore,
  common: commonStore,
  infoPanelStore,
  ssoStore,
  ldapStore,

  profileActionsStore,

  filesStore,

  filesSettingsStore,
  mediaViewerDataStore,
  versionHistoryStore,
  uploadDataStore,
  dialogsStore,
  treeFoldersStore,
  selectedFolderStore,
  filesActionsStore,
  filesSelectorInput,
  contextOptionsStore,
  hotkeyStore,

  oformsStore,
  tableStore,

  tagsStore,

  peopleStore,

  accessRightsStore,
  createEditRoomStore,
  knowledgeBaseFromRoomStore,

  webhooksStore,
  importAccountsStore,
  clientLoadingStore,
  publicRoomStore,

  oauthStore,
  docsConnectStore,
  pluginStore,
  storageManagement,
  campaignsStore,
  indexingStore,
  editGroupStore,
  avatarEditorDialogStore,
  thirdPartyStore,

  brandingStore,

  filesTourStore,
  roomsTourStore,
  formsTourStore,
  dashboardTourStore,

  aiPresetsStore,
  skillsStore,
  aiProjectsStore,
  aiTemplatesStore,
  appsStore,
  aiSettingsStore,
  telegramStore,
  defaultTemplatesStore,
};

export type RootStore = typeof store;

export default store;
