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
  TFile,
  TFilesSettings,
  TGetReferenceData,
  TGetReferenceDataRequest,
  TOpenEditRequest,
  TSharedUsers,
} from "@docspace/shared/api/files/types";
import { TUser } from "@docspace/shared/api/people/types";
import type { TEncryptionKeyPair } from "@docspace/shared/api/privacy/types";
import { TSettings } from "@docspace/shared/api/settings/types";
import { HeaderProps, TBreadCrumb } from "@onlyoffice/apps-ui-kit/components/selector";
import type {
  TSelectedFileInfo,
  TFilesSelectorFile,
  TFilesSelectorLoadedFiles,
  FilesSettingsDto,
  FolderDtoInteger,
  SdkFolderType,
  FileEntryDtoIntegerAllOfSecurity,
} from "@onlyoffice/apps-ui-kit/selectors/Files/FilesSelector.types";
import type {
  ConflictResolveType,
  DeepLinkType,
  FilesSelectorFilterTypes,
  FolderType,
  StartFillingMode,
} from "@docspace/shared/enums";
import { TTranslation } from "@docspace/shared/types";
import { TFrameConfig } from "@docspace/shared/types/Frame";
import type { RoomsType } from "@onlyoffice/apps-ui-kit/enums";

export type TGoBack = {
  requestClose: boolean;
  text?: string;
  blank?: boolean;
  url?: string;
};

export type ActionType = "view" | "edit" | "fill";

export type TDocumentInfoSharingSettings = {
  user: string;
  permissions: string;
};

export type SdkSearchParams = {
  locale?: string | null | undefined;
  theme?: string | undefined;
  editorGoBack?: boolean | "event";
  returnUrl?: string;
  withoutGoBackText?: boolean;
  is_file?: boolean;
  isSDK?: boolean;
};

export type RootPageProps = {
  searchParams: Promise<
    Partial<{
      fileId: string;
      fileid: string;
      version: string;
      doc: string;
      action: ActionType;
      share: string;
      editorType: string;
      error?: string;
    }> &
      SdkSearchParams
  >;
};
export type TDocumentInfo = {
  favorite: boolean;
  folder: string;
  owner: string;
  sharingSettings: TDocumentInfoSharingSettings[];
  type: number;
  uploaded: string;
};

export type TDocumentPermissions = {
  changeHistory: boolean;
  comment: boolean;
  copy: boolean;
  download: boolean;
  edit: boolean;
  fillForms: boolean;
  modifyFilter: boolean;
  print: boolean;
  rename: boolean;
  review: boolean;
};

export type TDocument = {
  fileType: string;
  info: TDocumentInfo;
  isLinkedForMe: boolean;
  key: string;
  permissions: TDocumentPermissions;
  referenceData: {
    fileKey: string;
    instanceId: string;
    key: string;
    roomId: string;
    canEditRoom: boolean;
  };
  title: string;
  token: string;
  url: string;
};

export type TDocumentType = "word";

export type TEditorConfigCustomization = {
  about: boolean;
  customer: {
    address: string;
    logo: string;
    mail: string;
    name: string;
    www: string;
  };
  feedback: boolean;
  forcesave: boolean;
  goback: TGoBack;
  logo: {
    image: string;
    imageDark: string;
    url: string;
  };
  mentionShare: boolean;
  submitForm: boolean;
};

export type TEditorConfigMode = "edit" | "view";

export type TEditorConfigEmbedded = {
  fullscreenUrl: string;
  saveUrl: string;
  toolbarDocked: string;
  embedUrl?: string;
  shareUrl?: string;
};

export type TEditorConfig = {
  callbackUrl: string;
  canCoAuthoring: boolean;
  canHistoryClose: boolean;
  canHistoryRestore: boolean;
  canMakeActionLink: boolean;
  canRename: boolean;
  canRequestClose: boolean;
  canRequestCompareFile: boolean;
  canRequestCreateNew: boolean;
  canRequestEditRights: boolean;
  canRequestInsertImage: boolean;
  canRequestMailMergeRecipients: boolean;
  canRequestReferenceData: boolean;
  canRequestSaveAs: boolean;
  canRequestSendNotify: boolean;
  canRequestSharingSettings: boolean;
  canRequestUsers: boolean;
  canSendEmailAddresses: boolean;
  canUseHistory: boolean;
  createUrl: string;
  customization: TEditorConfigCustomization;
  embedded: TEditorConfigEmbedded;
  lang: string;
  mergeFolderUrl?: unknown;
  mode: TEditorConfigMode;
  modeWrite: boolean;
  plugins: {
    pluginsData: [];
  };
  recent: [];
  templates: [];
  user: { id: string; name: string };
  encryptionKeys?: TEncryptionKeyPair[];
};

export interface IInitialConfig {
  document: TDocument;
  documentType: TDocumentType;
  editorConfig: TEditorConfig;
  editorType: string;
  editorUrl: string;
  file: TFile;
  token: string;
  type: string;
  Error?: string;
  errorMessage?: string;
  message?: undefined;
  startFilling?: boolean;
  startFillingMode?: StartFillingMode;
  // True when the editor reports the fields renamed in the original form of a form-filling room. False with Document
  // Server Community Edition, whose editors cannot tell the fields of the open form.
  trackFormFieldChanges?: boolean;
  fillingSessionId?: string;
  fillingStatus?: boolean;
  quotaExceededScope?: number;
}

export type TError = {
  message?: "unauthorized" | "restore-backup" | string;
  status?: "not-found" | "access-denied" | number | string;
  type?: string;
  editorUrl?: string;
  /** What actually failed, for the error report only; never shown. */
  cause?: string;
};

export type TResponse =
  | {
      config: IInitialConfig;

      user?: TUser;
      settings?: TSettings;
      successAuth: boolean;
      isSharingAccess: boolean;
      error?: TError;
      doc?: string;
      fileId?: string;
      hash?: string;
      shareKey?: string;
      deepLinkSettings?: number;
      /** The signed-in user's own mode; set only on a phone while the portal mode is Choice. */
      userDeepLinkMode?: DeepLinkType;
      baseSdkConfig?: TFrameConfig;
      /** Whether the connected Document Server can edit encrypted files. */
      docServiceEncryptionSupported?: boolean;
    }
  | {
      error: TError;
      config?: undefined;

      user?: undefined;
      settings?: undefined;
      successAuth?: undefined;
      isSharingAccess?: undefined;
      doc?: undefined;
      fileId?: string;
      hash?: string;
      shareKey?: string;
      deepLinkSettings?: number;
      /** The signed-in user's own mode; set only on a phone while the portal mode is Choice. */
      userDeepLinkMode?: DeepLinkType;
      baseSdkConfig?: TFrameConfig;
      /** False when the server refused an encrypted file for that reason. */
      docServiceEncryptionSupported?: false;
    };

export type EditorProps = {
  config?: IInitialConfig;
  successAuth?: boolean;
  user?: TUser;
  doc?: string;
  documentServerUrl: string;
  fileInfo?: TFile;
  sdkConfig?: TFrameConfig | null;
  isSharingAccess?: boolean;
  errorMessage?: string;
  isSkipError?: boolean;
  filesSettings?: TFilesSettings;
  /** Whether the connected Document Server can edit encrypted files. */
  docServiceEncryptionSupported?: boolean;
  organizationName?: string;
  shareKey?: string;

  onDownloadAs?: (obj: object) => void;
  openShareFormDialog?: () => void;
  onSDKRequestSharingSettings?: () => void;
  onSDKRequestSaveAs?: (event: object) => void;
  onSDKRequestInsertImage?: (event: object) => void;
  onSDKRequestSelectSpreadsheet?: (event: object) => void;
  onSDKRequestSelectDocument?: (event: object) => void;
  onSDKRequestReferenceSource?: (event: object) => void;
  onAIRequestStorageFile?: () => Promise<TSelectedFileInfo | null>;
  onOpenRoleMappingPanel?: (roles: TFormRole[]) => void;
  setFillingStatusDialogVisible?: React.Dispatch<React.SetStateAction<boolean>>;
  disconnectUsers?: () => Promise<void>;
  onStartFilling?: VoidFunction;
};

export type TEventData = {
  title?: string;
  url?: string;
  fileType?: string;
  referenceData?: TGetReferenceData;
  windowName?: string;
  path?: string;
  actionLink?: string;
  message?: string;
  emails?: string[];
  c?: string;
  version?: number;
  link?: string;
};

export type TEvent = {
  data: TEventData;
};

export interface UseSelectFileDialogProps {
  instanceId: string;
}

export interface SelectFolderDialogProps {
  titleSelectorFolder: string;
  isVisible: boolean;
  getIsDisabled: (
    isFirstLoad: boolean,
    isSelectedParentFolder: boolean,
    selectedItemId: string | number | undefined,
    selectedItemType: "rooms" | "files" | undefined,
    isRoot: boolean,
    selectedItemSecurity:
      | FileEntryDtoIntegerAllOfSecurity
      | undefined,
    selectedFileInfo: TSelectedFileInfo,
    isDisabledFolder?: boolean,
    isInsideKnowledge?: boolean,
    isInsideResultStorage?: boolean,
  ) => boolean;
  onClose: () => void;
  onSubmit: (
    selectedItemId: string | number | undefined,
    folderTitle: string,
    isPublic: boolean,
    breadCrumbs: TBreadCrumb[],
    fileName: string,
    isChecked: boolean,
    selectedTreeNode: FolderDtoInteger,
    selectedFileInfo: TSelectedFileInfo,
    isInsideKnowledge?: boolean,
    isInsideResultStorage?: boolean,
  ) => void | Promise<void>;
  fileInfo: TFile;
  filesSettings: FilesSettingsDto;
  fileSaveAsExtension?: string;
  selectedFolderId?: string | number;
  disabledCreatePublicRoom?: boolean;
}

export interface SelectFileDialogProps {
  fileTypeDetection: {
    isSelect: boolean;
    filterParam: FilesSelectorFilterTypes;
  };
  shareKey?: string;
  getIsDisabled: (
    isFirstLoad: boolean,
    isSelectedParentFolder: boolean,
    selectedItemId: string | number | undefined,
    selectedItemType: "rooms" | "files" | undefined,
    isRoot: boolean,
    selectedItemSecurity:
      | FileEntryDtoIntegerAllOfSecurity
      | undefined,
    selectedFileInfo: TSelectedFileInfo,
    isDisabledFolder?: boolean,
    isInsideKnowledge?: boolean,
    isInsideResultStorage?: boolean,
    isInsidePrivateRoom?: boolean,
  ) => boolean;
  isVisible: boolean;
  onClose: () => void;
  onSubmit: (
    selectedItemId: string | number | undefined,
    folderTitle: string,
    isPublic: boolean,
    breadCrumbs: TBreadCrumb[],
    fileName: string,
    isChecked: boolean,
    selectedTreeNode: FolderDtoInteger,
    selectedFileInfo: TSelectedFileInfo,
    isInsideKnowledge?: boolean,
    isInsideResultStorage?: boolean,
    isInsidePrivateRoom?: boolean,
  ) => void | Promise<void>;
  onFilesLoaded?: (
    files: TFilesSelectorFile[],
    context: TFilesSelectorLoadedFiles,
  ) => void;
  disabledItems?: (string | number)[];
  fileInfo: TFile;
  filesSettings: FilesSettingsDto;
  selectedFolderId?: string | number;
}

export interface UseSocketHelperProps {
  socketUrl: string;
  user?: TUser;
  shareKey?: string;
  standalone?: boolean;
  folderId?: string | number;
  folderType?: FolderType;
}

export interface UseEventsProps {
  user?: TUser;
  successAuth?: boolean;
  fileInfo?: TFile;
  config?: IInitialConfig;
  doc?: string;
  errorMessage?: string;
  isSkipError?: boolean;
  openOnNewPage: boolean;
  t: TTranslation;

  sdkConfig?: TFrameConfig | null;
  organizationName: string;
  shareKey?: string;
  setFillingStatusDialogVisible?: React.Dispatch<React.SetStateAction<boolean>>;
  openShareFormDialog?: VoidFunction;
  onOpenRoleMappingPanel?: (roles: TFormRole[]) => void;
  disconnectUsers?: () => Promise<void>;
  takeFieldsSnapshot?: () => Promise<void>;
  reportFieldChanges?: () => Promise<void>;
  // modified: the document has changes not saved yet.
  scheduleFieldChanges?: (modified: boolean) => void;
  // Sends the renames as the editor is closed, after a short wait for a read on its way.
  closeFieldChanges?: () => Promise<void>;
}

export interface UseInitProps {
  config?: IInitialConfig;
  successAuth?: boolean;
  fileInfo?: TFile;
  user?: TUser;
  t: TTranslation;

  setDocTitle: (value: string) => void;
  documentReady: boolean;
  organizationName: string;
}

export type THistoryData =
  | {
      url: string;
      version: string | number;
      key: string;
      fileType: string;
      changesUrl?: string;
      previous?: { fileType: string; key: string; url: string };
      token?: string;
    }
  | { error: string; version: string | number };

export type TDocEditor = {
  setReferenceData?: (data: TGetReferenceDataRequest) => void;
  showMessage?: (data: string) => void;
  refreshHistory?: ({
    currentVersion,
    history,
  }: {
    currentVersion?: number;
    history?: object;
    error?: string;
  }) => void;
  setHistoryData?: (obj: THistoryData) => void;
  setActionLink: (link: string) => void;
  setUsers?: ({ c, users }: { c: string; users: TSharedUsers[] }) => void;
  startFilling?: (start?: boolean) => void;
  requestRoles?: VoidFunction;
  setFavorite?: (favorite: boolean) => void;
  createConnector?: () => TEditorConnector;
  // Called with the payload the editor sent in its own request event, extended
  // with the chosen file's url, type and token.
  insertImage: (data: object) => void;
  setRequestedSpreadsheet: (data: object) => void;
  setRequestedDocument: (data: object) => void;
  setReferenceSource: (data: TGetReferenceDataRequest) => void;
  refreshFile: (config: TOpenEditRequest) => void;
  denyEditingRights: (message?: string) => void;
  downloadAs: (format?: string) => void;
};

export type TEditorConnector = {
  attachEvent: (id: string, action: (...args: unknown[]) => void) => void;
  sendEvent: (name: string, data?: string | object | unknown[]) => void;
  executeMethod: (
    name: string,
    params: object[],
    callback: (response: object | { error: string }) => void,
  ) => void;
  // Runs the command inside the editor, where Api is the document builder API; isNoCalc skips recalculating the document.
  callCommand?: (
    command: () => unknown,
    callback: (result: unknown) => void,
    isNoCalc?: boolean,
  ) => void;
  disconnect?: () => void;
};

export type TCatchError =
  | {
      response: {
        data: {
          status?: number | string;
          statusCode?: number | string;
          error: {
            message: string;
          };
        };
      };
    }
  | { statusText: string }
  | { message: string }
  | string;

export type StartFillingSelectorDialogProps = {
  fileInfo: TFile;
  isVisible: boolean;
  onClose: VoidFunction;
  header: HeaderProps;

  getIsDisabled: (
    isFirstLoad: boolean,
    isSelectedParentFolder: boolean,
    selectedItemId: string | number | undefined,
    selectedItemType: "rooms" | "files" | undefined,
    isRoot: boolean,
    selectedItemSecurity:
      | FileEntryDtoIntegerAllOfSecurity
      | undefined,
    selectedFileInfo: TSelectedFileInfo,
    isDisabledFolder?: boolean,
    isInsideKnowledge?: boolean,
    isInsideResultStorage?: boolean,
  ) => boolean;

  onSubmit: (
    selectedItemId: string | number | undefined,
    folderTitle: string,
    isPublic: boolean,
    breadCrumbs: TBreadCrumb[],
    fileName: string,
    isChecked: boolean,
    selectedTreeNode: FolderDtoInteger,
    selectedFileInfo: TSelectedFileInfo,
    isInsideKnowledge?: boolean,
    isInsideResultStorage?: boolean,
  ) => void | Promise<void>;

  filesSettings: FilesSettingsDto;
  createDefineRoomType: RoomsType;
};

export type ConflictStateType = {
  visible: boolean;
  resolve: (
    value: ConflictResolveType | PromiseLike<ConflictResolveType>,
  ) => void;
  reject: (reason?: unknown) => void;
  fileName: string;
  folderName: string;
};

export type TFormRole = {
  name: string;
  color: string;
};

export type TEditorAIEvent = {
  id: string;
  type: string;
  url: string;
  streaming: boolean;
  options: RequestInit & { headers: Record<string, string> };
};
